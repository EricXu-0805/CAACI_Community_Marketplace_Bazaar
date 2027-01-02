import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import ts from 'typescript'
import { postgrestDouble } from './postgrest-double.mjs'

/*
 * D-68 P1: after a reply is removed, the topic's replies and its count are read again.
 *
 * What else changes with a reply is the server's to say: the replies under it are removed with
 * it, or are kept as replies to the topic. The topic page and the reply sheet of the community
 * list both used to drop that one row and take one off the count, whatever the server had done.
 * Each page's own handlers run here with the real usePlaza and a PostgREST double.
 */
const require = createRequire(import.meta.url)
const compiler = require('@vue/compiler-sfc')
const Vue = require('vue')
const source = path => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8')
const compile = input => ts.transpileModule(input, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 },
}).outputText

// The statements a test runs, cut from a page's script by name.
function pageScript(path) {
  const script = compiler.parse(source(path), { filename: path }).descriptor.scriptSetup.content
  const ast = ts.createSourceFile(path, script, ts.ScriptTarget.Latest, true)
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
  }
}

// The real usePlaza, the way plaza-following-feed.test.mjs runs it: what it imports is handed in.
function plaza(supabase, currentUser, account) {
  const mocks = {
    ref: Vue.ref, shallowRef: Vue.shallowRef, useSupabase: () => ({ supabase }), useAuth: () => ({ currentUser }),
    useI18n: () => ({ t: key => key, lang: Vue.ref('en') }),
    onAccountTransition: () => {}, sanitizePostResources: post => post, ...account,
    // The checks a reply goes through before it is written: each lets it pass.
    checkContent: () => ({ ok: true }), isLocalDuplicate: () => false, assertWritesAllowed() {},
    remoteModerate: async () => ({ flagged: false, categories: [] }), mpTextGate: async () => {},
  }
  const input = source('composables/usePlaza.ts').replace(/^import[\s\S]*?from ['"][^'"]+['"]\n/gm, '')
  return new Function(...Object.keys(mocks),
    `${compile(input).replace(/\bexport /g, '')}; return { ...usePlaza(), groupCommentsByParent, showNewestComments, removeShownComment }`)(...Object.values(mocks))
}

const READER = 'reader'
const TOPIC = 'topic-1'
const reply = (id, minute, user_id, parent_comment_id = null) => ({
  id, post_id: TOPIC, user_id, content: `Reply ${id}`, content_i18n: null, parent_comment_id,
  like_count: 0, created_at: `2026-12-01T00:0${minute}:00Z`, profile: { id: user_id, nickname: user_id },
})
// The reader's own reply, two replies other people wrote under it, and one reply that is unrelated.
const OWN = reply('own', 1, READER)
const UNDER = [reply('under-a', 2, 'author', OWN.id), reply('under-b', 3, 'third', OWN.id)]
const OTHER = reply('other', 4, 'author')
// A reply the reader sends while another of theirs is being removed.
const SENT = reply('sent', 5, READER)
// The replies as the server has them, newest first, when it kept the two under the removed one.
const KEPT = [OTHER, ...UNDER.map(row => ({ ...row, parent_comment_id: null })).reverse()]
const topic = comment_count => ({
  id: TOPIC, user_id: 'author', title: 'A topic', content: 'Body', comment_count, locked_at: null, post_items: [],
})
const ok = data => ({ data, error: null })
const down = { data: null, error: { code: '57014', message: 'canceling statement due to statement timeout' } }
// The server's answers in the order they are asked for: the removal, then the replies (newest
// first, as the page asks for them) and the topic as they are after it.
const answers = (replies, topicRow) => ({ post_comments: [ok(null), replies], posts: [topicRow] })
// What is left when only the removed reply is dropped from the list: the two under it have lost
// the reply they hung under, so the page draws them as replies to the topic.
const LOCAL = [['under-a', []], ['under-b', []], ['other', []]]
// A test that holds an answer back waits for the page to ask for it, and not for ever.
const bounded = { timeout: 4000 }
// An answer the test gives when it chooses to. `asked` settles once the page has made the request.
function held() {
  let give, noteAsked
  const asked = new Promise(resolve => { noteAsked = resolve })
  const given = new Promise(resolve => { give = resolve })
  return { asked, give, answer: { then: (resolve, reject) => { noteAsked(); return given.then(resolve, reject) } } }
}

function page(path, replies = [OWN, ...UNDER, OTHER]) {
  const db = postgrestDouble()
  const currentUser = Vue.ref({ id: READER })
  const token = { userId: READER }
  const h = { db, toasts: [], current: true }
  const account = {
    captureAccountRequest: () => token,
    isAccountRequestCurrent: candidate => candidate === token && h.current,
  }
  const api = plaza(db.supabase, currentUser, account)
  const cut = pageScript(path)
  // Only the community list draws the replies in a sheet, which can be closed.
  const sheet = path.includes('/plaza/')
  // The community list holds the update whose reply sheet is open; the topic page has its own copy.
  api.posts.value = [topic(replies.length)]
  // What either page's handlers close over.
  const scope = {
    ...api, ...account, currentUser, lang: Vue.ref('en'), t: key => key,
    awaitAuthReady: async () => {}, requireAuth: () => true,
    post: Vue.ref(topic(replies.length)), postLoadEpoch: 0,
    commentingPost: Vue.ref(api.posts.value[0]), plazaAccountEpoch: 0, commentSheetEpoch: 0,
    comments: Vue.ref(replies.map(row => ({ ...row }))), commentsError: Vue.ref(false),
    loadingComments: Vue.ref(false), expandedReplies: Vue.ref(new Set()),
    // How far back the list goes (D-71 W1). These lists are shorter than a page, so nothing is earlier.
    earlierComments: Vue.ref('end'),
    commentText: Vue.ref(''), hasVisibleText: text => text.trim() !== '',
    // Each page's own flag for a reply being sent, and the counter both pages keep for the list.
    commentSubmitting: Vue.ref(false), submitting: Vue.ref(false), replyFailed: Vue.ref(false), failedReply: null,
    // The reply a draft that came back with a sign-in still waits for, and the mark that holds Send
    // meanwhile (D-70 V4). No draft came back here.
    returnedReplyTo: Vue.ref(null), returnedReplyToId: Vue.ref(''), replyTargetPending: Vue.ref(false),
    commentListEpoch: 0,
    // A reply kept in this browser (D-75 item 2): nothing is kept here.
    keepToken: null, sendingText: null, keptReplyId: () => '', readKept: () => null, writeKept() {}, boxChangedBy: null,
    // The mark a read of the replies takes for the likes given meanwhile (D-78 item 20); no like is given here.
    commentLikesMark: () => 0,
    replyRestricted: Vue.ref(false), authorBlocked: Vue.ref(false), blockedIds: Vue.ref(new Set()), replyTo: Vue.ref(null), inputFocused: Vue.ref(false),
    isPendingComment: () => false, promptReport() {}, promptReportUser() {},
    DIALOG_DANGER: '', DIALOG_INK: '',
    // The limit of what a reply sends, as shipped.
    computed: Vue.computed, MAX_COMMENT: Number(source('utils/contentSafety.ts').match(/export const MAX_COMMENT = (\d+)/)[1]),
    friendlyErrorMessage: error => String(error?.message),
    uni: {
      showActionSheet: sheet => { h.sheet = sheet },
      showModal: modal => { h.modal = modal },
      showToast: toast => { h.toasts.push(toast) },
    },
  }
  // The page's own handlers, in one scope, so that they share what the page keeps between them.
  const names = ['onCommentLongPress', 'onSubmitComment', ...(sheet ? ['closeComments'] : ['rereadReplies'])]
  // With the page's own name in front of a reply and its count against the limit.
  const counted = ['replyPrefix', 'replyOver'].map(name => `const ${name} = ${compile(cut.initializer(name))}`).join('\n')
  const handlers = new Function(...Object.keys(scope),
    `${counted}\n${names.map(name => compile(cut.fn(name))).join('\n')}\nreturn { ${names.join(', ')} }`)(...Object.values(scope))
  // The page's own grouping of the list into what it draws: each reply to the topic with those under it.
  const threads = new Function('computed', 'groupCommentsByParent', 'comments',
    `return ${compile(cut.initializer('commentThreads'))}`)(Vue.computed, api.groupCommentsByParent, scope.comments)

  // Long-press the reply, choose "delete" in its menu and confirm. Resolves when the page has finished.
  h.remove = async id => {
    await handlers.onCommentLongPress(scope.comments.value.find(row => row.id === id))
    const choice = h.sheet.itemList.indexOf('plaza.delete')
    assert.notEqual(choice, -1, 'the menu offers to delete the reply')
    h.sheet.success({ tapIndex: choice })
    await h.modal.success({ confirm: true })
  }
  // Type a reply and send it. Resolves when the page has finished.
  h.send = text => {
    scope.commentText.value = text
    return handlers.onSubmitComment()
  }
  // Close the reply sheet of the community list.
  h.close = handlers.closeComments
  h.shown = () => threads.value.map(thread => [thread.parent.id, thread.children.map(child => child.id)])
  // The count on the community list's row.
  h.listed = () => api.posts.value[0].comment_count
  // The count each page draws: the topic page from its own copy, the community list from its row.
  h.count = () => (sheet ? h.listed() : scope.post.value.comment_count)
  return h
}

// A reply is on its way out when another is removed. Neither the reply nor the replies the removal
// reads again have been answered yet; `count` is what that removal's read of the topic answers.
async function removingWhileSending(path, count) {
  const h = page(path)
  const saved = held(), replies = held()
  h.db.reset({ post_comments: [saved.answer, ok(null), replies.answer], posts: [ok(topic(count))] })
  const sending = h.send(SENT.content)
  await saved.asked
  const removing = h.remove(OWN.id)
  await replies.asked
  return { h, saved, replies, sending, removing }
}

for (const path of ['pages/post/index.vue', 'pages/plaza/index.vue']) {
  test(`${path}: replies the server removed with the reply are no longer shown, and the count is the server's`, async () => {
    const h = page(path)
    h.db.reset(answers(ok([OTHER]), ok(topic(1))))
    await h.remove(OWN.id)
    assert.deepEqual(h.shown(), [['other', []]])
    assert.equal(h.count(), 1)
    assert.deepEqual(h.toasts, [])
  })

  test(`${path}: replies the server kept are shown as replies to the topic`, async () => {
    const h = page(path)
    h.db.reset(answers(ok(KEPT), ok(topic(3))))
    await h.remove(OWN.id)
    assert.deepEqual(h.shown(), LOCAL)
    assert.equal(h.count(), 3)
    assert.deepEqual(h.toasts, [])
  })

  // The two reads stand or fall together, so the list and the count never disagree with each other.
  for (const [what, replies, topicRow] of [
    ['the replies cannot be read again', down, ok(topic(1))],
    ['the count cannot be read again', ok([OTHER]), down],
    ['the topic is no longer there to read', ok([]), ok(null)],
  ]) {
    test(`${path}: when ${what}, the removal stays as shown and nothing is reported`, async () => {
      const h = page(path)
      h.db.reset(answers(replies, topicRow))
      await h.remove(OWN.id)
      assert.deepEqual(h.shown(), LOCAL)
      assert.equal(h.count(), 3)
      assert.deepEqual(h.toasts, [])
    })
  }

  test(`${path}: an answer that arrives after the account changed is not applied`, async () => {
    const h = page(path)
    // The account changes while the replies are on their way back.
    const late = { then: resolve => { h.current = false; resolve(ok([OTHER])) } }
    h.db.reset(answers(late, ok(topic(1))))
    await h.remove(OWN.id)
    assert.deepEqual(h.shown(), LOCAL)
    assert.equal(h.count(), 3)
    assert.deepEqual(h.toasts, [])
  })

  // What is read again after a removal is as old as its request. A reply sent in the meantime, or
  // another one removed, is newer than that, and the read is not shown over it.
  test(`${path}: a reply saved while the list is being read again stays shown, and stays counted`, bounded, async () => {
    // Both reads were made before the reply was saved, so neither has it.
    const { h, saved, replies, sending, removing } = await removingWhileSending(path, 3)
    saved.give(ok(SENT))
    await sending
    replies.give(ok(KEPT))
    await removing
    assert.deepEqual(h.shown(), [...LOCAL, [SENT.id, []]])
    assert.deepEqual([h.count(), h.listed()], [4, 4])
  })

  test(`${path}: a reply still being sent that the read already has is shown once and counted once`, bounded, async () => {
    // The reply was saved before the two reads were made, and its own answer is the last to arrive.
    const { h, saved, replies, sending, removing } = await removingWhileSending(path, 4)
    replies.give(ok([SENT, ...KEPT]))
    await removing
    saved.give(ok(SENT))
    await sending
    assert.deepEqual(h.shown(), [...LOCAL, [SENT.id, []]])
    assert.deepEqual([h.count(), h.listed()], [4, 4])
  })

  test(`${path}: the reads of an earlier removal do not put back a reply removed after it`, bounded, async () => {
    const LATER = reply('later', 5, READER)
    const h = page(path, [OWN, ...UNDER, OTHER, LATER])
    const first = held(), second = held()
    h.db.reset({ post_comments: [ok(null), first.answer, ok(null), second.answer], posts: [ok(topic(4)), ok(topic(3))] })
    const one = h.remove(OWN.id)
    await first.asked
    const two = h.remove(LATER.id)
    await second.asked
    second.give(ok(KEPT))
    await two
    // Made before the later reply was removed, and answered last.
    first.give(ok([LATER, ...KEPT]))
    await one
    assert.deepEqual(h.shown(), LOCAL)
    assert.deepEqual([h.count(), h.listed()], [3, 3])
  })
}

// The community list's row is counted from the same read, though the topic page does not draw
// that row and the reply sheet over it may have been closed by the time the read is back.
test(`pages/post/index.vue: the count read again is also the count on the community list's row`, async () => {
  const h = page('pages/post/index.vue')
  h.db.reset(answers(ok([OTHER]), ok(topic(1))))
  await h.remove(OWN.id)
  assert.equal(h.listed(), 1)
})

test(`pages/plaza/index.vue: the count read again reaches the row of a reply sheet closed meanwhile`, bounded, async () => {
  const h = page('pages/plaza/index.vue')
  const replies = held()
  h.db.reset(answers(replies.answer, ok(topic(1))))
  const removing = h.remove(OWN.id)
  await replies.asked
  h.close()
  replies.give(ok([OTHER]))
  await removing
  assert.equal(h.listed(), 1)
  // The sheet that was closed is not filled again.
  assert.deepEqual(h.shown(), [])
})
