import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import ts from 'typescript'

/*
 * D-68 P8 a: the topic page asks for a topic and for its replies at the same time.
 *
 * The replies used to be asked for only after the topic had answered, so opening a topic cost two
 * requests one after the other. Both now go out once the block list is ready. What the replies
 * answer is used only under a topic that is there to show them under, it passes the same epoch
 * checks as before, and a failure nobody will look at must not be left unhandled.
 *
 * The page's own loadPostForCurrentAccount runs here. A test decides when each request is answered.
 */
const require = createRequire(import.meta.url)
const compiler = require('@vue/compiler-sfc')
const Vue = require('vue')
const source = path => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8')
const compile = input => ts.transpileModule(input, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 },
}).outputText
const deferred = () => {
  let resolve, reject
  const promise = new Promise((done, fail) => { resolve = done; reject = fail })
  return { promise, resolve, reject }
}
const LIMIT = 2000
// Waits, for a bounded time, for something the page has to do.
async function within(promise, otherwise) {
  let timer
  const late = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${otherwise} (waited ${LIMIT} ms)`)), LIMIT)
  })
  try { return await Promise.race([promise, late]) } finally { clearTimeout(timer) }
}
// One turn of the event loop. Node reports a rejection that nothing handled when the turn that
// left it unhandled is over, so once this resolves any such report has been made.
const turn = () => new Promise(resolve => setImmediate(resolve))
async function unhandledDuring(run) {
  const seen = []
  const note = reason => { seen.push(reason) }
  process.on('unhandledRejection', note)
  try {
    await run()
    await turn()
  } finally {
    process.off('unhandledRejection', note)
  }
  return seen
}

const TOPIC = { id: 'topic-1', user_id: 'author', title: 'A topic', content: 'Body', comment_count: 1 }
const REPLY = { id: 'reply-1', post_id: TOPIC.id, user_id: 'author', content: 'A reply', parent_comment_id: null }
const down = Object.assign(new Error('canceling statement due to statement timeout'), { code: '57014' })

function topicPage() {
  const path = 'pages/post/index.vue'
  const script = compiler.parse(source(path), { filename: path }).descriptor.scriptSetup.content
  const ast = ts.createSourceFile(path, script, ts.ScriptTarget.Latest, true)
  const load = ast.statements.find(node => ts.isFunctionDeclaration(node) && node.name?.text === 'loadPostForCurrentAccount')
  assert.ok(load, `${path}: missing loadPostForCurrentAccount`)
  // `asked` settles when the page sends the request; `answer` is what the request resolves to.
  const request = () => ({ asked: deferred(), answer: deferred() })
  const h = { topic: request(), replies: request(), topicShown: deferred(), toasts: [] }
  const send = which => () => { h[which].asked.resolve(); return h[which].answer.promise }
  const scope = {
    postId: Vue.ref(TOPIC.id), post: Vue.ref(null), comments: Vue.ref([]),
    loading: Vue.ref(true), loadingComments: Vue.ref(false),
    loadError: Vue.ref(false), commentsError: Vue.ref(false),
    goneState: Vue.ref(null), ownHidden: Vue.ref(null),
    postLoadEpoch: 0, commentsLoadEpoch: 0, pageMounted: true,
    currentUser: Vue.ref({ id: 'reader' }), lang: Vue.ref('en'),
    awaitAuthReady: async () => {}, ensureBlockedLoaded: async () => ({ ok: true }),
    fetchPost: send('topic'), fetchComments: send('replies'),
    fetchGoneTopic: async () => ({ state: 'missing', own: null }),
    addPostToHistory() {}, loadAttachPending: async () => {}, loadMarks: async () => {}, reopenEditor() {},
    // The last thing the page does with a topic before it turns to the replies.
    loadTopicEvent: () => { h.topicShown.resolve() },
    // What the page does with the replies it has read: it shows them (fewer than a page here, so
    // the whole list), and then looks for the reply a link or a returned draft names.
    earlierComments: Vue.ref('end'), showNewestComments: (list, rows) => { list.comments.value = rows },
    findNamedReplies: async () => {},
    // What the page does about a draft that came back with a sign-in, once it knows the topic (D-71 W6 f).
    offerReturnedDraft() {},
    // A reply kept in this browser (D-75 item 2): nothing is kept here, and the box is empty.
    commentText: Vue.ref(''), returnedReplyToId: Vue.ref(''), captureAccountRequest: () => null,
    keepToken: null, keptReplyId: () => '', readKept: () => null, writeKept() {},
    friendlyErrorMessage: error => String(error?.message),
    uni: { showToast: toast => { h.toasts.push(toast) } },
  }
  const page = new Function(...Object.keys(scope), `${compile(load.getText(ast))}
return {
  load: loadPostForCurrentAccount,
  // What an account change does to the page's two epochs.
  supersede() { postLoadEpoch += 1; commentsLoadEpoch += 1 },
}`)(...Object.values(scope))
  // Answers a request once the page has sent it. A request that is never sent is never answered,
  // so a failure prepared for it cannot go unhandled on the test's own account.
  h.answer = (which, outcome) => {
    h[which].asked.promise.then(() => {
      if (outcome instanceof Error) h[which].answer.reject(outcome)
      else h[which].answer.resolve(outcome)
    })
  }
  return Object.assign(h, scope, page)
}

test('the replies are asked for while the topic is still on its way, and shown under it', async () => {
  const h = topicPage()
  const loaded = h.load()
  // The topic's answer is held back; both requests have to be out before it arrives.
  await within(h.topic.asked.promise, 'the topic was not asked for')
  await within(h.replies.asked.promise, 'the replies were not asked for while the topic was still on its way')
  assert.equal(h.post.value, null)
  h.answer('replies', [REPLY])
  h.answer('topic', TOPIC)
  await loaded
  assert.equal(h.post.value?.id, TOPIC.id)
  assert.deepEqual(h.comments.value.map(reply => reply.id), [REPLY.id])
  assert.deepEqual(
    [h.loading.value, h.loadingComments.value, h.loadError.value, h.commentsError.value],
    [false, false, false, false],
  )
  assert.deepEqual(h.toasts, [])
})

for (const [what, topicAnswer, how, repliesAnswer, topicFailed] of [
  ['is not there', null, 'fail', down, false],
  ['is not there', null, 'answer', [REPLY], false],
  ['cannot be read', down, 'fail', down, true],
]) {
  test(`when the topic ${what}, replies that ${how} are ignored and leave nothing unhandled`, async () => {
    const h = topicPage()
    const unhandled = await unhandledDuring(async () => {
      const loaded = h.load()
      h.answer('replies', repliesAnswer)
      await within(h.topic.asked.promise, 'the topic was not asked for')
      // The replies have their answer, and its turn is over, before the topic has its own.
      await turn()
      h.answer('topic', topicAnswer)
      await loaded
    })
    assert.deepEqual(unhandled, [])
    assert.equal(h.post.value, null)
    assert.deepEqual(h.comments.value, [])
    assert.equal(h.commentsError.value, false)
    // Only the topic's own failure is reported.
    assert.deepEqual([h.loadError.value, h.toasts.length], topicFailed ? [true, 1] : [false, 0])
  })
}

test('replies that fail before the topic arrives are reported once it is shown, and are not left unhandled', async () => {
  const h = topicPage()
  const unhandled = await unhandledDuring(async () => {
    const loaded = h.load()
    h.answer('replies', down)
    await within(h.topic.asked.promise, 'the topic was not asked for')
    await turn()
    h.answer('topic', TOPIC)
    await loaded
  })
  assert.deepEqual(unhandled, [])
  assert.equal(h.post.value?.id, TOPIC.id)
  assert.deepEqual(h.comments.value, [])
  assert.deepEqual([h.commentsError.value, h.loadError.value, h.loadingComments.value], [true, false, false])
  assert.equal(h.toasts.length, 1)
})

test('replies that answer after the load was superseded are not shown', async () => {
  const h = topicPage()
  const loaded = h.load()
  h.answer('topic', TOPIC)
  await within(h.topicShown.promise, 'the topic was not shown')
  h.supersede()
  h.answer('replies', [REPLY])
  await loaded
  assert.deepEqual(h.comments.value, [])
  assert.equal(h.commentsError.value, false)
  assert.deepEqual(h.toasts, [])
})
