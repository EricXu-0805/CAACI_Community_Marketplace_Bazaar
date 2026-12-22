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
 * Each page's own onCommentLongPress runs here with the real usePlaza and a PostgREST double.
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
function plaza(supabase, currentUser) {
  const mocks = {
    ref: Vue.ref, useSupabase: () => ({ supabase }), useAuth: () => ({ currentUser }),
    useI18n: () => ({ t: key => key, lang: Vue.ref('en') }),
    onAccountTransition: () => {}, sanitizePostResources: post => post,
  }
  const input = source('composables/usePlaza.ts').replace(/^import[\s\S]*?from ['"][^'"]+['"]\n/gm, '')
  return new Function(...Object.keys(mocks),
    `${compile(input).replace(/\bexport /g, '')}; return { ...usePlaza(), groupCommentsByParent }`)(...Object.values(mocks))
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

function page(path) {
  const db = postgrestDouble()
  const currentUser = Vue.ref({ id: READER })
  const api = plaza(db.supabase, currentUser)
  const cut = pageScript(path)
  const token = { userId: READER }
  const h = { db, toasts: [], current: true }
  // The community list holds the update whose reply sheet is open; the topic page has its own copy.
  api.posts.value = [topic(4)]
  // What either page's handler closes over.
  const scope = {
    ...api, currentUser, lang: Vue.ref('en'), t: key => key,
    awaitAuthReady: async () => {}, requireAuth: () => true,
    captureAccountRequest: () => token,
    isAccountRequestCurrent: candidate => candidate === token && h.current,
    post: Vue.ref(topic(4)), postLoadEpoch: 0,
    commentingPost: Vue.ref(api.posts.value[0]), plazaAccountEpoch: 0,
    comments: Vue.ref([OWN, ...UNDER, OTHER].map(row => ({ ...row }))), commentsError: Vue.ref(false),
    replyRestricted: Vue.ref(false), replyTo: Vue.ref(null), inputFocused: Vue.ref(false),
    isPendingComment: () => false, promptReport() {}, promptReportUser() {},
    DIALOG_DANGER: '', DIALOG_INK: '',
    friendlyErrorMessage: error => String(error?.message),
    uni: {
      showActionSheet: sheet => { h.sheet = sheet },
      showModal: modal => { h.modal = modal },
      showToast: toast => { h.toasts.push(toast) },
    },
  }
  const longPress = new Function(...Object.keys(scope),
    `${compile(cut.fn('onCommentLongPress'))}\nreturn onCommentLongPress`)(...Object.values(scope))
  // The page's own grouping of the list into what it draws: each reply to the topic with those under it.
  const threads = new Function('computed', 'groupCommentsByParent', 'comments',
    `return ${compile(cut.initializer('commentThreads'))}`)(Vue.computed, api.groupCommentsByParent, scope.comments)

  // Long-press the reply, choose "delete" in its menu and confirm. Resolves when the page has finished.
  h.remove = async id => {
    await longPress(scope.comments.value.find(row => row.id === id))
    const choice = h.sheet.itemList.indexOf('plaza.delete')
    assert.notEqual(choice, -1, 'the menu offers to delete the reply')
    h.sheet.success({ tapIndex: choice })
    await h.modal.success({ confirm: true })
  }
  h.shown = () => threads.value.map(thread => [thread.parent.id, thread.children.map(child => child.id)])
  // The count each page draws: the topic page from its own copy, the community list from its row.
  h.count = () => (path.includes('/plaza/') ? api.posts.value[0] : scope.post.value).comment_count
  return h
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
    const kept = UNDER.map(row => ({ ...row, parent_comment_id: null }))
    h.db.reset(answers(ok([OTHER, kept[1], kept[0]]), ok(topic(3))))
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
}
