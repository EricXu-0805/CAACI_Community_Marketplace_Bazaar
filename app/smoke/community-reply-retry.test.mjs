import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import ts from 'typescript'
import { postgrestDouble } from './postgrest-double.mjs'

/*
 * D-69 U5: a reply whose send got no answer, on the topic page and in the reply sheet of the
 * community list.
 *
 * The write may have happened with its answer lost on the way back, so createComment keeps its hold
 * on the text and sending it again within thirty seconds is refused as a duplicate. The topic page
 * knows this case: the text stays in the box, a line under the box offers to try again, and trying
 * again first reads the thread. A reply that is there is shown; only one that is not is sent again.
 * The reply sheet used to treat it as any other failure and offered only its send button.
 *
 * Each page's own handlers run here with the real usePlaza, the real duplicate hold and the real
 * commit-state rules, against a PostgREST double.
 */
const require = createRequire(import.meta.url)
const compiler = require('@vue/compiler-sfc')
const Vue = require('vue')
const source = path => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8')
const compile = input => ts.transpileModule(input, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 },
}).outputText
const run = (input, names, mocks = {}) => new Function(...Object.keys(mocks),
  `${compile(input).replace(/\bexport /g, '')}; return { ${names} }`)(...Object.values(mocks))

// What says whether a failed write may have been committed.
const mutation = run(source('api/mutationCommit.ts'),
  'mutationCommitState, mutationOutcomeError, isDefinitiveMutationRejection, shouldCompensateMutationFailure')

// The shipped hold on a text that was just sent, with the normalization it keys on, cut out of
// contentSafety.ts the way frontend-account-race-regression.test.mjs cuts it. One per page under test.
function duplicateHold() {
  const input = source('utils/contentSafety.ts')
  const start = input.indexOf('function normalize')
  const end = input.indexOf('const SENSITIVE_WORDS_ZH', start)
  const hold = input.indexOf('const recentSubmissions')
  assert.ok(start >= 0 && end > start && hold > end, 'contentSafety.ts keeps its normalization and its duplicate hold')
  return run(`${input.slice(start, end)}\n${input.slice(hold)}`, 'isLocalDuplicate, clearLocalDuplicate')
}

// Everything usePlaza.ts exports, as shipped: what usePlaza() returns and the functions beside it.
function plaza(supabase, currentUser, deps) {
  const mocks = {
    ref: Vue.ref, shallowRef: Vue.shallowRef, useSupabase: () => ({ supabase }), useAuth: () => ({ currentUser }),
    useI18n: () => ({ t: key => key, lang: Vue.ref('en') }),
    onAccountTransition: () => {}, sanitizePostResources: post => post, ...mutation, ...deps,
    // The other checks a reply goes through before it is written: each lets it pass.
    checkContent: () => ({ ok: true }), assertWritesAllowed() {},
    remoteModerate: async () => ({ flagged: false, categories: [] }), mpTextGate: async () => {},
  }
  const input = source('composables/usePlaza.ts').replace(/^import[\s\S]*?from ['"][^'"]+['"]\n/gm, '')
  const beside = [...input.matchAll(/^export (?:async )?function (\w+)/gm)].map(match => match[1])
    .filter(name => name !== 'usePlaza')
  return run(input, `...usePlaza(), ${beside.join(', ')}`, mocks)
}

function pageParts(path) {
  const { scriptSetup, template } = compiler.parse(source(path), { filename: path }).descriptor
  const ast = ts.createSourceFile(path, scriptSetup.content, ts.ScriptTarget.Latest, true)
  // The line a page draws under its reply box for a reply that did not go out, if it draws one:
  // when it is drawn, what a tap on it calls, and what it says.
  const line = (function find(node) {
    const classes = node.props?.find(prop => prop.type === 6 && prop.name === 'class')?.value?.content || ''
    if (classes.split(/\s+/).includes('reply-failed')) return node
    return node.children?.map(find).find(Boolean)
  })(template.ast)
  const directive = name => line.props.find(prop => prop.type === 7 && prop.name === name)?.exp?.content
  return {
    fn(name) {
      const node = ast.statements.find(node => ts.isFunctionDeclaration(node) && node.name?.text === name)
      assert.ok(node, `${path}: missing ${name}`)
      return node.getText(ast)
    },
    initializer(name) {
      const declaration = ast.statements.filter(ts.isVariableStatement)
        .flatMap(node => [...node.declarationList.declarations])
        .find(node => node.name.getText(ast) === name)
      assert.ok(declaration, `${path}: missing ${name}`)
      return declaration.initializer.getText(ast)
    },
    retryLine: line && {
      shownWhen: directive('if'),
      tap: directive('on'),
      says: line.children.flatMap(child => child.children || []).find(child => child.type === 5)?.content?.content,
    },
  }
}

const READER = 'reader'
const POST = 'post-1'
const row = (id, content, extra = {}) => ({
  id, post_id: POST, user_id: READER, content, content_i18n: null, parent_comment_id: null,
  like_count: 0, created_at: '2026-12-01T00:01:00Z', profile: { id: READER, nickname: READER }, ...extra,
})
const post = (id = POST) => ({
  id, user_id: 'author', title: 'A topic', content: 'Body', comment_count: 0, locked_at: null, post_items: [],
})
const ok = data => ({ data, error: null })
// The request went out and its answer never arrived.
const lost = () => ({ then: (_, reject) => reject(new TypeError('Failed to fetch')) })
// The server refused the write and said why.
const refused = { data: null, error: { code: 'P0001', message: 'comment_rate_limited' } }
// The thread cannot be read.
const down = { data: null, error: { code: '57014', message: 'canceling statement due to statement timeout' } }
// An answer the test gives when it chooses to. `asked` settles once the page has made the request.
function held() {
  let give, noteAsked
  const asked = new Promise(resolve => { noteAsked = resolve })
  const given = new Promise(resolve => { give = resolve })
  return { asked, give, answer: { then: (resolve, reject) => { noteAsked(); return given.then(resolve, reject) } } }
}
const bounded = { timeout: 4000 }

function page(path) {
  const db = postgrestDouble()
  const currentUser = Vue.ref({ id: READER })
  const token = { userId: READER, generation: 1 }
  const h = { db, toasts: [], current: true }
  const account = {
    captureAccountRequest: () => token,
    isAccountRequestCurrent: candidate => candidate === token && h.current,
  }
  const api = plaza(db.supabase, currentUser, { ...account, ...duplicateHold() })
  const cut = pageParts(path)
  // Only the community list draws the replies in a sheet, which can be closed and opened elsewhere.
  const sheet = path.includes('/plaza/')
  api.posts.value = [post()]
  const scope = {
    ...api, ...account, ...mutation, currentUser, lang: Vue.ref('en'), t: key => key, blockedIds: Vue.ref(new Set()),
    awaitAuthReady: async () => {}, requireAuth: () => true,
    post: Vue.ref(post()), commentingPost: Vue.ref(api.posts.value[0]),
    plazaAccountEpoch: 0, commentSheetEpoch: 0, commentListEpoch: 0, postLoadEpoch: 0, pageMounted: true,
    comments: Vue.ref([]), commentsError: Vue.ref(false), loadingComments: Vue.ref(false),
    // How far back the list goes (D-71 W1). These lists are shorter than a page, so nothing is earlier.
    earlierComments: Vue.ref('end'),
    expandedReplies: Vue.ref(new Set()), commentText: Vue.ref(''), replyTo: Vue.ref(null),
    hasVisibleText: text => text.trim() !== '', replyRestricted: Vue.ref(false), inputFocused: Vue.ref(false),
    authorBlocked: Vue.computed(() => scope.blockedIds.value.has(scope.post.value.user_id)),
    // Each page's own flag for a reply being sent, and what it keeps of one whose send got no answer.
    commentSubmitting: Vue.ref(false), submitting: Vue.ref(false), replyFailed: Vue.ref(false), failedReply: null,
    // The reply a draft that came back with a sign-in still waits for, and the mark that holds Send
    // meanwhile (D-70 V4). No draft came back here.
    returnedReplyTo: Vue.ref(null), returnedReplyToId: Vue.ref(''), replyTargetPending: Vue.ref(false),
    // The topic page looks that reply up before a retry; with none noted there is nothing to look up.
    ...(sheet ? {} : { restoreReplyTarget: async () => true }),
    // A page shows what friendlyErrorMessage makes of an error. Here that is the error's own message.
    friendlyErrorMessage: error => String(error?.message),
    uni: {
      showToast: toast => { h.toasts.push(toast.title) },
      showActionSheet: menu => menu.success({ tapIndex: menu.itemList.indexOf('plaza.delete') }),
      showModal: modal => { h.deleteDone = Promise.resolve(modal.success({ confirm: true })) },
    },
    DIALOG_DANGER: '', isPendingComment: comment => comment.id.startsWith('temp-'),
    // What opening the sheet and changing the account touch besides the reply box.
    commentDialogOpener: null, activeElement: () => null, addPostToHistory() {},
    translationEpoch: 0, originalPosts: new Map(), resetComposer() {}, myActiveItems: Vue.ref([]),
    searchText: Vue.ref(''), searchDebounce: null, refreshing: Vue.ref(false), translatingId: Vue.ref(''),
    translations: {}, failedTranslations: new Set(), reportLoading: { cancel() {} }, clearHome() {}, pageIdx: Vue.ref(0),
    // Send during a retry hands the shared check a box of its own.
    ref: Vue.ref,
    // The limit of what a reply sends, as shipped.
    computed: Vue.computed, MAX_COMMENT: Number(source('utils/contentSafety.ts').match(/export const MAX_COMMENT = (\d+)/)[1]),
    // A reply kept in this browser (D-75 item 2): nothing is kept here.
    keepToken: null, sendingText: null, keptReplyId: () => '', readKept: () => null, writeKept() {}, boxChangedBy: null,
    // The mark a read of the replies takes for the likes given meanwhile (D-78 item 20); no like is given here.
    commentLikesMark: () => 0,
  }
  // The page's own handlers, in one scope, so that they share what the page keeps between them.
  const names = ['onSubmitComment', 'onCommentLongPress', ...(cut.retryLine ? [cut.retryLine.tap] : []),
    ...(sheet ? ['closeComments', 'openComments', 'loadCommentSheet', 'restoreReplyTarget', 'resetPlazaAccountState'] : ['rereadReplies'])]
  // With the page's own name in front of a reply and its count against the limit.
  const counted = ['replyPrefix', 'replyOver'].map(name => `const ${name} = ${compile(cut.initializer(name))}`).join('\n')
  const handlers = new Function(...Object.keys(scope),
    `${counted}\n${names.map(name => compile(cut.fn(name))).join('\n')}\nreturn { ${names.join(', ')}, kept: () => failedReply }`)(...Object.values(scope))

  // Type a reply, to the topic or to one of its replies, and send it. Resolves when the page has finished.
  h.send = (text, replyTo = null) => {
    scope.commentText.value = text
    scope.replyTo.value = replyTo
    return handlers.onSubmitComment()
  }
  // Try again the way the page offers it: its line under the box while it shows one, else its send button.
  h.retry = () => (scope.replyFailed.value ? handlers[cut.retryLine.tap]() : handlers.onSubmitComment())
  // The send button, whether the line shows or not. Enter does the same.
  h.press = () => handlers.onSubmitComment()
  h.close = handlers.closeComments
  h.open = handlers.openComments
  // The account is restricted from now on: the notice replaces the reply box.
  h.restrict = () => { scope.replyRestricted.value = true }
  h.block = userId => { scope.blockedIds.value.add(userId) }
  // The account changes: the token the page holds is no longer current, and the page is told.
  h.changeAccount = () => { h.current = false; handlers.resetPlazaAccountState() }
  h.shown = () => scope.comments.value.map(comment => comment.id)
  h.writes = () => db.calls.filter(call => call.table === 'post_comments' && call.steps.some(step => step[0] === 'insert'))
    .map(call => call.steps.find(step => step[0] === 'insert')[1])
  // How often the thread was read.
  h.reads = () => db.calls.filter(call => call.table === 'post_comments' && !call.steps.some(step => step[0] === 'insert')).length
  h.count = () => (sheet ? api.posts.value[0]?.comment_count : scope.post.value.comment_count)
  // The reply box as it is drawn, and what the page still holds of the reply that failed.
  h.box = () => ({
    typed: scope.commentText.value, replyTo: scope.replyTo.value?.id ?? null,
    offersRetry: scope.replyFailed.value, busy: scope.commentSubmitting.value || scope.submitting.value,
  })
  h.kept = handlers.kept
  h.edit = (text, reply = null) => { scope.commentText.value = text; scope.replyTo.value = reply }
  h.seed = rows => { scope.comments.value = rows }
  h.remove = async comment => { await handlers.onCommentLongPress(comment); await h.deleteDone }
  return h
}
const EMPTY_BOX = { typed: '', replyTo: null, offersRetry: false, busy: false }

test('the reply sheet draws the retry line where the topic page draws its own', () => {
  const topic = pageParts('pages/post/index.vue').retryLine
  const sheet = pageParts('pages/plaza/index.vue').retryLine
  assert.ok(topic, 'the topic page draws a line for a reply that did not go out')
  assert.ok(sheet, 'the reply sheet draws a line for a reply that did not go out')
  assert.equal(sheet.says, topic.says)
  assert.equal(sheet.tap, topic.tap)
  assert.equal(sheet.shownWhen, topic.shownWhen.replace(/\bpost\b/g, 'commentingPost'))
})

for (const path of ['pages/post/index.vue', 'pages/plaza/index.vue']) {
  test(`${path}: a reply that was written though its answer was lost is shown once, and trying again is not refused`, async () => {
    const h = page(path)
    h.db.reset({ post_comments: [lost(), ok([row('saved', 'On my way')])] })
    await h.send('On my way')
    assert.equal(h.box().typed, 'On my way')
    await h.retry()
    // The thread had it, so nothing was sent again and nothing was refused as just said.
    assert.deepEqual(h.toasts, ['plaza.commented'])
    assert.deepEqual(h.shown(), ['saved'])
    assert.equal(h.writes().length, 1)
    assert.equal(h.count(), 1)
    assert.deepEqual([h.box(), h.kept()], [EMPTY_BOX, null])
  })

  test(`${path}: a reply to a reply that was not written is sent once more, to the same reply`, async () => {
    const h = page(path)
    const answered = row('answered', 'First', { user_id: 'author', parent_comment_id: 'thread-head', profile: { id: 'author', nickname: 'Bob' } })
    const saved = row('saved', '@Bob Me too', { parent_comment_id: 'thread-head' })
    h.db.reset({ post_comments: [lost(), ok([answered]), ok(saved)] })
    await h.send('Me too', answered)
    // What was typed and the reply it answers are both still there.
    assert.deepEqual([h.box().typed, h.box().replyTo], ['Me too', 'answered'])
    await h.retry()
    assert.deepEqual(h.toasts, ['plaza.commented'])
    assert.deepEqual(h.shown(), ['answered', 'saved'])
    const sent = { post_id: POST, user_id: READER, content: '@Bob Me too', parent_comment_id: 'thread-head', reply_to_comment_id: 'answered' }
    assert.deepEqual(h.writes(), [sent, sent])
    assert.deepEqual(h.box(), EMPTY_BOX)
  })

  test(`${path}: when the thread cannot be read either, the reply stays to be tried again`, async () => {
    const h = page(path)
    h.db.reset({ post_comments: [lost(), down, ok([]), ok(row('saved', 'On my way'))] })
    await h.send('On my way')
    await h.retry()
    assert.deepEqual([h.toasts, h.writes().length], [[], 1])
    assert.deepEqual([h.box().typed, h.box().offersRetry, h.box().busy], ['On my way', true, false])
    await h.retry()
    assert.deepEqual(h.toasts, ['plaza.commented'])
    assert.deepEqual(h.shown(), ['saved'])
    assert.equal(h.writes().length, 2)
    assert.deepEqual(h.box(), EMPTY_BOX)
  })

  // Bob is blocked after the answer was lost. Only the thread can say whether the reply was written, so
  // the send button asks it as well. It must not send the text again, to him or to the topic.
  for (const [what, read, toasts, box] of [
    ['is shown once when it was written', bob => ok([bob, row('saved', '@Bob Me too', { parent_comment_id: 'answered' })]), ['plaza.commented'], EMPTY_BOX],
    ['is not sent again when it was not written', bob => ok([bob]), ['plaza.replyTargetBlocked'],
      { typed: 'Me too', replyTo: 'answered', offersRetry: false, busy: false }],
    ['stays to be tried again when the thread cannot be read', () => down, [], { typed: 'Me too', replyTo: 'answered', offersRetry: true, busy: false }],
  ]) {
    for (const by of ['retry', 'press']) {
      test(`${path}: a reply to somebody blocked since ${what}, by the ${by === 'retry' ? 'line' : 'send button'}`, async () => {
        const h = page(path)
        const bob = row('answered', 'First', { user_id: 'bob', profile: { id: 'bob', nickname: 'Bob' } })
        const answer = read(bob)
        h.db.reset({ post_comments: [lost(), answer] })
        await h.send('Me too', bob)
        h.block('bob')
        await h[by]()
        // A press of Send says that the thread could not be read; the line just stays.
        assert.deepEqual(h.toasts, by === 'press' && answer === down ? ['error.loadFailed'] : toasts)
        assert.equal(h.writes().length, 1)
        assert.equal(h.reads(), 1)
        // The page's watch then takes a blocked person's reply out of a box that no longer waits for an answer.
        assert.deepEqual(h.box(), box)
      })
    }
  }

  test(`${path}: a box emptied while the thread is read is not told that its text was kept`, bounded, async () => {
    const h = page(path)
    const bob = row('answered', 'First', { user_id: 'bob', profile: { id: 'bob', nickname: 'Bob' } })
    const read = held()
    h.db.reset({ post_comments: [lost(), read.answer] })
    await h.send('Me too', bob)
    h.block('bob')
    const again = h.retry()
    await read.asked
    h.edit('', bob)
    read.give(ok([bob]))
    await again
    assert.deepEqual([h.toasts, h.writes().length, h.box().typed], [['plaza.blockedAuthor'], 1, ''])
  })

  test(`${path}: while nobody is blocked the send button beside the line asks the thread too, and sends what is not there to the same person`, async () => {
    const h = page(path)
    const bob = row('answered', 'First', { user_id: 'bob', profile: { id: 'bob', nickname: 'Bob' } })
    h.db.reset({ post_comments: [lost(), ok([bob]), ok(row('saved', '@Bob Me too', { parent_comment_id: 'answered' }))] })
    await h.send('Me too', bob)
    await h.press()
    assert.deepEqual([h.toasts, h.reads(), h.writes().length], [['plaza.commented'], 1, 2])
    assert.deepEqual(h.writes().map(write => write.reply_to_comment_id), ['answered', 'answered'])
    assert.deepEqual(h.box(), EMPTY_BOX)
  })

  test(`${path}: a reply the server refuses still shows why, and can be sent again`, async () => {
    const h = page(path)
    h.db.reset({ post_comments: [refused, ok(row('saved', 'On my way'))] })
    await h.send('On my way')
    assert.deepEqual(h.toasts, ['comment_rate_limited'])
    assert.deepEqual([h.box().typed, h.box().offersRetry, h.shown()], ['On my way', false, []])
    // Nothing was written, so createComment let go of the text and the send button works.
    await h.retry()
    assert.deepEqual(h.toasts, ['comment_rate_limited', 'plaza.commented'])
    assert.deepEqual(h.shown(), ['saved'])
    assert.equal(h.writes().length, 2)
  })

  test(`${path}: trying again reads and sends nothing once the account is restricted`, async () => {
    const h = page(path)
    h.db.reset({ post_comments: [lost()] })
    await h.send('On my way')
    h.restrict()
    h.db.reset()
    await h.retry()
    assert.deepEqual([h.db.calls, h.box().busy], [[], false])
  })
}

// The topic page has no box while its author is blocked, and says so itself; the sheet still has one, and says why nothing
// went out. The reply waits as it is for them to be unblocked.
for (const path of ['pages/post/index.vue', 'pages/plaza/index.vue']) {
  const said = path.includes('/plaza/') ? ['plaza.blockedAuthor'] : []
  for (const whose of ['the author', 'somebody else']) {
    for (const by of ['retry', 'press']) {
      test(`${path}: a reply to ${whose} is not sent again once the topic's author is blocked while the thread is read, by the ${by === 'retry' ? 'line' : 'send button'}`, bounded, async () => {
        const h = page(path)
        const answered = row('answered', 'First', { user_id: whose === 'the author' ? 'author' : 'bob' })
        const read = held()
        h.db.reset({ post_comments: [lost(), read.answer] })
        await h.send('Me too', answered)
        const again = h[by]()
        await read.asked
        h.block('author')
        read.give(ok([answered]))
        await again
        assert.deepEqual([h.writes().length, h.toasts], [1, said])
        assert.deepEqual(h.box(), { typed: 'Me too', replyTo: 'answered', offersRetry: true, busy: false })
      })
    }
  }

  test(`${path}: nothing is sent to a topic whose author has been blocked since it was opened, and what was typed stays`, bounded, async () => {
    const h = page(path)
    h.block('author')
    await h.send('Hello')
    assert.deepEqual([h.db.calls, h.toasts, h.box().typed, h.box().busy], [[], said, 'Hello', false])
  })
}

test('pages/post/index.vue: a changed box does not follow a reply found in the thread once the topic\'s author is blocked', bounded, async () => {
  const h = page('pages/post/index.vue')
  const carol = row('carols', 'Another reply', { user_id: 'carol' })
  const read = held()
  h.db.reset({ post_comments: [lost(), read.answer, ok(row('unexpected', 'Me too'))] })
  await h.send('Me too')
  h.edit('Me too', carol)
  const again = h.press()
  await read.asked
  h.block('author')
  read.give(ok([row('saved', 'Me too')]))
  await again
  assert.deepEqual([h.writes().length, h.toasts], [1, ['plaza.commented']])
  assert.deepEqual([h.box().typed, h.box().replyTo], ['Me too', 'carols'])
})

// The sheet can be closed, opened on another update, and outlive a change of account.
test('pages/plaza/index.vue: closing the sheet leaves nothing of a reply that did not go out', async () => {
  const h = page('pages/plaza/index.vue')
  h.db.reset({ post_comments: [lost()] })
  await h.send('On my way', row('answered', 'First'))
  h.close()
  assert.deepEqual([h.box(), h.kept()], [EMPTY_BOX, null])
  // Nothing is offered any more, and nothing is read or sent on its behalf.
  h.db.reset()
  await h.retry()
  assert.deepEqual([h.db.calls, h.toasts.includes('plaza.commented')], [[], false])
})

test('pages/plaza/index.vue: opening the replies of another update leaves nothing of it either', async () => {
  const h = page('pages/plaza/index.vue')
  h.db.reset({ post_comments: [lost(), ok([row('theirs', 'Hello', { post_id: 'post-2' })])] })
  await h.send('On my way')
  await h.open(post('post-2'))
  assert.deepEqual([h.box(), h.kept()], [EMPTY_BOX, null])
  assert.deepEqual(h.shown(), ['theirs'])
})

test('pages/plaza/index.vue: a change of account leaves nothing of it, whether the answer was lost before or after', bounded, async () => {
  const before = page('pages/plaza/index.vue')
  before.db.reset({ post_comments: [lost()] })
  await before.send('On my way')
  before.changeAccount()
  assert.deepEqual([before.box(), before.kept()], [EMPTY_BOX, null])

  const after = page('pages/plaza/index.vue')
  const write = held()
  after.db.reset({ post_comments: [write.answer] })
  const sending = after.send('On my way')
  await write.asked
  after.changeAccount()
  write.give(lost())
  await sending
  assert.deepEqual([after.box(), after.kept()], [EMPTY_BOX, null])
  assert.deepEqual([after.shown(), after.toasts], [[], []])
})

for (const path of ['pages/post/index.vue', 'pages/plaza/index.vue']) {
  for (const found of [false, true]) {
    test(`${path}: retry ${found ? 'recovery' : 'absence'} preserves a draft edited during its read`, bounded, async () => {
      const h = page(path)
      const read = held()
      h.db.reset({ post_comments: [lost(), read.answer, ok(row('unexpected', 'New draft'))] })
      await h.send('On my way')
      const retry = h.retry()
      await read.asked
      h.edit('New draft', row('new-target', 'Another reply'))
      read.give(ok(found ? [row('saved', 'On my way')] : []))
      await retry

      assert.equal(h.writes().length, 1, 'retry must not publish an unsent draft')
      assert.deepEqual([h.box().typed, h.box().replyTo, h.box().busy], ['New draft', 'new-target', false])
    })
  }

  test(`${path}: recovery does not clear a newly selected reply with unchanged text`, bounded, async () => {
    const h = page(path)
    const read = held()
    h.db.reset({ post_comments: [lost(), read.answer] })
    await h.send('On my way')
    const retry = h.retry()
    await read.asked
    h.edit('On my way', row('new-target', 'Another reply'))
    read.give(ok([row('saved', 'On my way')]))
    await retry

    assert.deepEqual([h.box().typed, h.box().replyTo], ['On my way', 'new-target'])
    assert.equal(h.writes().length, 1)
  })

  test(`${path}: an older identical reply does not stand in for a new unanswered send`, bounded, async () => {
    const h = page(path)
    const old = row('old', 'On my way')
    h.seed([old])
    h.db.reset({ post_comments: [lost(), ok([old]), ok(row('new', 'On my way'))] })
    await h.send('On my way')
    await h.retry()

    assert.equal(h.writes().length, 2)
    assert.deepEqual(h.shown(), ['old', 'new'])
    assert.deepEqual(h.box(), EMPTY_BOX)
  })

  test(`${path}: a recovery read cannot restore a reply deleted after the read started`, bounded, async () => {
    const h = page(path)
    const old = row('old', 'Delete this')
    const read = held()
    h.seed([old])
    h.db.reset({ post_comments: [lost(), read.answer, ok(null), ok([])], posts_visible: [ok(post())] })
    await h.send('On my way')
    const retry = h.retry()
    await read.asked
    await h.remove(old)
    assert.deepEqual(h.shown(), [])
    read.give(ok([old, row('saved', 'On my way')]))
    await retry

    assert.deepEqual(h.shown(), [])
    assert.equal(h.box().busy, false, 'an invalidated read releases its own busy flag')
    assert.equal(h.writes().length, 1)
  })
}

test('pages/plaza/index.vue: Send for a reply whose answer was lost sends nothing once the account changes while it reads the thread', bounded, async () => {
  const h = page('pages/plaza/index.vue')
  const read = held()
  h.db.reset({ post_comments: [lost(), read.answer] })
  await h.send('On my way')
  assert.equal(h.box().offersRetry, true)
  // Send again for the same text: the thread is read first, and the account changes meanwhile.
  const again = h.send('On my way')
  await read.asked
  h.changeAccount()
  h.edit('Written by the next account')
  read.give(ok([]))
  await again
  assert.equal(h.writes().length, 1)
  assert.equal(h.box().typed, 'Written by the next account')
})
