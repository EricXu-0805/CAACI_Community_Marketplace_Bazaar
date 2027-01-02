import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import ts from 'typescript'

/*
 * D-71 W6 f: a reply typed before signing in comes back to the topic page with the sign-in
 * (D-70 V4) and is put in the reply box. The page has no box when the topic is not there, takes no
 * replies, is by someone the reader has blocked, or the reader's account is restricted. What was
 * typed is then shown once with a way to copy it, as the reply sheet of the community list shows it.
 *
 * The page's own onLoad and loadPostForCurrentAccount run here. A test decides what the topic is.
 */
const require = createRequire(import.meta.url)
const compiler = require('@vue/compiler-sfc')
const Vue = require('vue')
const source = path => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8')
const compile = input => ts.transpileModule(input, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 },
}).outputText

const PATH = 'pages/post/index.vue'
const READER = 'reader'
const AUTHOR = 'author'
const TOPIC = { id: 'topic-1', user_id: AUTHOR, title: 'A topic', content: 'Body', comment_count: 0, locked_at: null }
const TYPED = 'Written before signing in'
const down = Object.assign(new Error('canceling statement due to statement timeout'), { code: '57014' })

// The page's script: the statements a test runs, cut by name. A name the page does not have is
// left out, so that a test says what the page lacks in its own words.
function topicPage({ topic = TOPIC, draft = { kind: 'reply', postId: TOPIC.id, text: TYPED, replyToId: null }, restricted = false, blocked = false } = {}) {
  const script = compiler.parse(source(PATH), { filename: PATH }).descriptor.scriptSetup.content
  const ast = ts.createSourceFile(PATH, script, ts.ScriptTarget.Latest, true)
  const declared = name => ast.statements.find(node => ts.isVariableStatement(node)
    && node.declarationList.declarations.some(declaration => declaration.name.getText(ast) === name))
  const declaredFunction = name => ast.statements.find(node => ts.isFunctionDeclaration(node) && node.name?.text === name)
  // The page's onLoad: what it does with the address it was opened by and with a draft that came back.
  const onLoad = ast.statements.find(node => ts.isExpressionStatement(node) && ts.isCallExpression(node.expression)
    && node.expression.expression.getText(ast) === 'onLoad')
  assert.ok(onLoad, `${PATH}: missing onLoad`)
  const h = { modals: [], toasts: [], copied: [], topic }
  const scope = {
    computed: Vue.computed, currentUser: Vue.ref({ id: READER, restricted }), isSuspensionActive: user => !!user?.restricted,
    blockedIds: Vue.ref(new Set(blocked ? [AUTHOR] : [])),
    postId: Vue.ref(''), post: Vue.ref(null), comments: Vue.ref([]), earlierComments: Vue.ref('end'),
    loading: Vue.ref(true), loadingComments: Vue.ref(false), loadError: Vue.ref(false), commentsError: Vue.ref(false),
    goneState: Vue.ref(null), ownHidden: Vue.ref(null), postLoadEpoch: 0, commentsLoadEpoch: 0, pageMounted: true,
    commentText: Vue.ref(''), replyTo: Vue.ref(null), returnedReplyToId: Vue.ref(''), anchorQuery: { at: '', id: '' },
    lang: Vue.ref('en'), t: key => key, awaitAuthReady: async () => {}, ensureBlockedLoaded: async () => ({ ok: true }),
    // What the server says about the topic: the row, nothing, or a failure.
    fetchPost: async () => { if (h.topic instanceof Error) throw h.topic; return h.topic },
    fetchComments: async () => [], fetchGoneTopic: async () => ({ state: 'missing', own: null }),
    showNewestComments: (list, rows) => { list.comments.value = rows }, findNamedReplies: async () => {},
    addPostToHistory() {}, loadAttachPending: async () => {}, loadMarks: async () => {}, loadTopicEvent() {}, reopenEditor() {},
    friendlyErrorMessage: error => String(error?.message),
    // The draft that came back with the sign-in, handed over once, as the page's own call collects it.
    consumeLoginReturnAction: () => { const returned = draft; draft = null; return returned },
    getActiveAccountId: () => READER, captureAccountIdentityGeneration: () => 1,
    // A reply kept in this browser (D-75 item 2): nothing is kept here.
    captureAccountRequest: () => null, keepToken: null, keptReplyId: () => '', readKept: () => null, writeKept() {},
    onLoad: run => { h.load = run },
    uni: {
      showToast: toast => { h.toasts.push(toast) },
      showModal: modal => { h.modals.push(modal) },
      setClipboardData: ({ data }) => { h.copied.push(data) },
    },
  }
  const state = ['replyRestricted', 'authorBlocked', 'returnedDraftWaits'].filter(declared)
  const functions = ['loadPostForCurrentAccount', 'offerReturnedDraft'].filter(declaredFunction)
  const text = [...state.map(declared), ...functions.map(declaredFunction), onLoad].map(node => node.getText(ast))
  const page = new Function(...Object.keys(scope), `${compile(text.join('\n'))}\nreturn { ${functions.join(', ')} }`)(...Object.values(scope))
  // The page is opened by its address, and then reads the topic.
  h.open = async () => {
    h.load({ id: TOPIC.id })
    await page.loadPostForCurrentAccount()
  }
  h.read = () => page.loadPostForCurrentAccount()
  return Object.assign(h, scope)
}

// What the page shows of the returned text when it has no box for it.
const hint = h => h.modals.map(modal => ({ says: modal.title, text: modal.content, copy: modal.confirmText, close: modal.cancelText }))
const SHOWN = [{ says: 'plaza.replyDraftUnsent', text: TYPED, copy: 'chat.copy', close: 'a11y.close' }]

for (const [what, options] of [
  ['the topic is not there', { topic: null }],
  ['the topic takes no more replies', { topic: { ...TOPIC, locked_at: '2026-12-01T00:00:00Z' } }],
  ['the reader has blocked its author', { blocked: true }],
  ['the reader\'s account is restricted', { restricted: true }],
]) {
  test(`when ${what}, the reply that came back with the sign-in is shown once, with a way to copy it`, async () => {
    const h = topicPage(options)
    await h.open()
    assert.deepEqual(hint(h), SHOWN)
    // "Copy" puts the text on the clipboard; closing does nothing.
    h.modals[0].success({ confirm: false })
    assert.deepEqual(h.copied, [])
    h.modals[0].success({ confirm: true })
    assert.deepEqual(h.copied, [TYPED])
    // It is shown once: reading the topic again does not show it again.
    await h.read()
    assert.equal(h.modals.length, 1)
  })
}

test('a topic that has a reply box gets the text in the box, and nothing else is shown', async () => {
  const h = topicPage()
  await h.open()
  assert.equal(h.commentText.value, TYPED)
  assert.deepEqual([hint(h), h.toasts], [[], []])
})

test('nothing is shown for a returned draft with no text, or when no draft came back', async () => {
  const empty = topicPage({ topic: null, draft: { kind: 'reply', postId: TOPIC.id, text: '', replyToId: 'reply-1' } })
  await empty.open()
  assert.deepEqual(hint(empty), [])

  const none = topicPage({ topic: null, draft: null })
  await none.open()
  assert.deepEqual(hint(none), [])
})

test('a topic that could not be read keeps the text for the retry, which shows it if there is still no box', async () => {
  const h = topicPage({ topic: down })
  await h.open()
  assert.deepEqual([h.loadError.value, hint(h)], [true, []])
  // The retry learns that the topic takes no more replies.
  h.topic = { ...TOPIC, locked_at: '2026-12-01T00:00:00Z' }
  await h.read()
  assert.deepEqual(hint(h), SHOWN)
})
