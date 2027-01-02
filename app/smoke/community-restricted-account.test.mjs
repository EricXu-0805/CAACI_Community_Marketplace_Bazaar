import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import ts from 'typescript'

const require = createRequire(import.meta.url)
const compiler = require('@vue/compiler-sfc')
const Vue = require('vue')
const source = path => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8')
const compile = input => ts.transpileModule(input, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
}).outputText
function load(path) {
  const module = { exports: {} }
  new Function('module', 'exports', compile(source(path)))(module, module.exports)
  return module.exports
}
const suspension = load('utils/suspension.ts')
const messages = {
  en: load('composables/i18n/messages/en.ts').default,
  zh: load('composables/i18n/messages/zh.ts').default,
}
const UNTIL = '2100-12-03T12:34:56Z'
const profile = (level, until = level === 5 ? 'infinity' : UNTIL) => ({
  id: 'user-a', tos_version: 'current', suspension_level: level, suspended_until: until,
})
const translate = lang => (key, params = {}) => {
  assert.ok(key in messages[lang], key)
  return messages[lang][key].replace(/\{(\w+)\}/g, (_, name) => String(params[name]))
}
// A page's script, or a module as it is.
const script = path => path.endsWith('.vue')
  ? compiler.parse(source(path), { filename: path }).descriptor.scriptSetup.content : source(path)
function functionSource(path, name) {
  const input = script(path)
  const ast = ts.createSourceFile(path, input, ts.ScriptTarget.Latest, true)
  const node = ast.statements.find(node => ts.isFunctionDeclaration(node) && node.name?.text === name)
  assert.ok(node, `${path}: missing ${name}`)
  return node.getText(ast)
}
function bind(input, name, scope) {
  return new Function(...Object.keys(scope), `${compile(input)}\nreturn ${name}`)(...Object.values(scope))
}
function replyState(path, currentUser) {
  // Evaluate the page's actual computed declaration. Before the fix there is
  // no restriction binding and the existing template always offers an input.
  const ast = ts.createSourceFile(path, script(path), ts.ScriptTarget.Latest, true)
  const declaration = ast.statements.filter(ts.isVariableStatement)
    .flatMap(node => [...node.declarationList.declarations])
    .find(node => node.name.getText(ast) === 'replyRestricted')
  if (!declaration) return {}
  return {
    replyRestricted: new Function('computed', 'currentUser', 'isSuspensionActive',
      `${compile(`const value = ${declaration.initializer.getText(ast)}`)}\nreturn value`)(
      Vue.computed, currentUser, suspension.isSuspensionActive,
    ),
  }
}
// The limit of what a reply sends, as shipped, and the page's own name in front of a reply and its count against it.
const MAX_COMMENT = Number(source('utils/contentSafety.ts').match(/export const MAX_COMMENT = (\d+)/)[1])
function replyLength(path, scope) {
  const ast = ts.createSourceFile(path, script(path), ts.ScriptTarget.Latest, true)
  const text = ['replyPrefix', 'replyOver'].map(name => {
    const node = ast.statements.find(node => ts.isVariableStatement(node)
      && node.declarationList.declarations.some(declaration => declaration.name.getText(ast) === name))
    assert.ok(node, `${path}: missing ${name}`)
    return node.getText(ast)
  }).join('\n')
  return new Function('computed', 'replyTo', 'commentText', 't', 'MAX_COMMENT',
    `${compile(text)}\nreturn { replyPrefix, replyOver }`)(Vue.computed, scope.replyTo, scope.commentText, scope.t, MAX_COMMENT)
}
// The page's own test for a reply that is in the list but not saved yet; only the reply sheet has one.
function pendingState(path) {
  const ast = ts.createSourceFile(path, script(path), ts.ScriptTarget.Latest, true)
  const declaration = ast.statements.filter(ts.isVariableStatement)
    .flatMap(node => [...node.declarationList.declarations])
    .find(node => node.name.getText(ast) === 'isPendingComment')
  if (!declaration) return {}
  return { isPendingComment: new Function(`${compile(`const value = ${declaration.initializer.getText(ast)}`)}\nreturn value`)() }
}
function gate(user, extra = {}) {
  return bind(functionSource('App.vue', 'requiredGatePath'), 'requiredGatePath', {
    ...suspension,
    currentUser: Vue.ref(user), authState: Vue.ref('authenticated'),
    profileLoadState: Vue.ref('ready'), CURRENT_CONSENT_VERSION: 'current', ...extra,
  })()
}
function composer(user, lang) {
  const state = { toasts: [], redirects: [], draftReads: 0 }
  const token = { userId: user?.id, generation: 1 }
  const scope = {
    ...suspension,
    currentUser: Vue.ref(user), lang: Vue.ref(lang), t: translate(lang),
    awaitAuthReady: async () => {}, requireAuth: () => !!user,
    uni: { showToast: toast => state.toasts.push(toast), reLaunch: route => state.redirects.push(route) },
    composerDialogOpener: null, activeElement: () => null,
    composerSessionId: 0, composerAccountToken: null,
    captureAccountRequest: () => token, isAccountRequestCurrent: candidate => candidate === token,
    createClientMessageId: () => 'new-post', composerRetryCreate: false,
    selectedCategory: Vue.ref('campus-life'), nextTick: callback => callback(),
    COMPOSER_DRAFT_KEY: 'draft', POST_CATEGORIES: ['campus-life'],
    readAccountPrivateStorage: () => { state.draftReads++; return { value: null } },
  }
  for (const name of [
    'composerPostId', 'outcomeUncertain', 'publicationMissing', 'draftRestored',
    'composerMode', 'composerTitle', 'composerCategory', 'composerErrors',
    'composerText', 'composerImages', 'composerAttachedItems', 'showAttachSheet',
    'composerFocused', 'showComposer',
  ]) scope[name] = Vue.ref(null)
  scope.showComposer.value = false
  return Object.assign(state, { scope, open: bind(functionSource('pages/plaza/index.vue', 'openComposer'), 'openComposer', scope) })
}
function replyFixture(path, user, lang) {
  const currentUser = Vue.ref(user)
  const token = { userId: user?.id, generation: 1 }
  const state = { writes: [], toasts: [] }
  const scope = {
    ...suspension, ...replyState(path, currentUser), ...pendingState(path),
    currentUser, lang: Vue.ref(lang), t: translate(lang),
    awaitAuthReady: async () => {}, requireAuth: () => !!user,
    commentText: Vue.ref('A preserved reply'), replyTo: Vue.ref(null),
    hasVisibleText: (() => { const module = { exports: {} }; new Function('module', 'exports', 'require', compile(source('utils/communityEvents.ts')))(module, module.exports, () => ({})); return module.exports.hasVisibleText })(),
    post: Vue.ref({ id: 'post-1', comment_count: 0 }),
    commentingPost: Vue.ref({ id: 'post-1' }),
    comments: Vue.ref([]), commentSubmitting: Vue.ref(false), submitting: Vue.ref(false),
    replyFailed: Vue.ref(false),
    inputFocused: Vue.ref(false), commentSheetEpoch: 1, commentListEpoch: 0, pageMounted: true, authorBlocked: Vue.ref(false), blockedIds: Vue.ref(new Set()),
    // The reply a draft that came back with a sign-in still waits for, and the mark that holds Send
    // meanwhile (D-70 V4). No draft came back here.
    returnedReplyTo: Vue.ref(null), returnedReplyToId: Vue.ref(''), replyTargetPending: Vue.ref(false),
    captureAccountRequest: () => token, isAccountRequestCurrent: candidate => candidate === token,
    // A reply kept in this browser (D-75 item 2): nothing is kept here.
    keepToken: null, sendingText: null, keptReplyId: () => '', readKept: () => null, writeKept() {}, boxChangedBy: null,
    uni: { showToast: toast => state.toasts.push(toast) },
    createComment: async (...args) => {
      state.writes.push(args)
      return { id: 'reply-1', content: args[1] }
    },
    friendlyErrorMessage: error => { throw error },
  }
  Object.assign(scope, replyLength(path, scope))
  return {
    ...state, scope,
    submit: bind(functionSource(path, 'onSubmitComment'), 'onSubmitComment', scope),
    select: bind(functionSource(path, 'onCommentTap'), 'onCommentTap', scope),
  }
}

// Render the actual reply container using the same Vue compiler/VNode approach
// as page-state-roots-are-one-chain.test.mjs.
function renderedReply(path, user, lang, extra = {}) {
  const currentUser = Vue.ref(user)
  const ast = compiler.parse(source(path), { filename: path }).descriptor.template.ast
  const containerClass = path.includes('/plaza/') ? 'comment-sheet' : 'input-wrapper'
  function find(node) {
    const classes = node.props?.find(prop => prop.type === 6 && prop.name === 'class')?.value?.content || ''
    if (classes.split(/\s+/).includes(containerClass)) return node
    return node.children?.map(find).find(Boolean)
  }
  const container = find(ast)
  assert.ok(container, `missing ${containerClass}`)
  const { code, errors } = compiler.compileTemplate({
    source: container.loc.source, filename: path, id: 'restriction',
    compilerOptions: { mode: 'function', prefixIdentifiers: true },
  })
  assert.deepEqual(errors, [])
  const bindings = replyState(path, currentUser)
  const state = {
    ...Object.fromEntries(Object.entries(bindings).map(([key, value]) => [key, Vue.unref(value)])),
    t: translate(lang), post: { id: 'post-1' }, commentingPost: { id: 'post-1' },
    comments: [], commentThreads: [], commentText: 'A preserved reply',
    replyTo: { profile: { nickname: 'Bob' } }, replyOver: '@Bob A preserved reply'.length - MAX_COMMENT, loadingComments: false,
    commentsError: false, expandedReplies: new Set(),
    authorBlocked: false, replyFailed: false, replyTargetPending: false, edit: null, ...extra,
  }
  const anything = new Proxy(() => '', { get: () => anything })
  const ctx = new Proxy(state, { get: (target, key) => key in target ? target[key] : anything })
  const result = { inputs: 0, text: '', classes: [] }
  function walk(node) {
    if (typeof node === 'string') { result.text += node; return }
    if (!node || typeof node !== 'object') return
    if (Array.isArray(node)) { node.forEach(walk); return }
    if (['input', 'textarea'].includes(node.type)) result.inputs++
    result.classes.push(node.props?.class || '')
    walk(node.children)
  }
  const warn = console.warn
  console.warn = () => {}
  try { walk(new Function('Vue', code)(Vue)(ctx, [])) } finally { console.warn = warn }
  return result
}

for (let level = 0; level <= 5; level++) {
  // D-49: the server now refuses L2-L5 writes, so only permanent L5 keeps the
  // account gate; active L2-L4 browse with a notice and per-action guards.
  test(`L${level} ${messages.en[`suspended.l${level}Name`]} keeps the account gate only when permanent`, () => {
    assert.equal(gate(profile(level)), level === 5 ? '/pages/suspended/index' : null)
  })
  for (const lang of ['en', 'zh']) {
    test(`L${level} composer opens or stops before touching the draft in ${lang}`, async () => {
      const h = composer(profile(level), lang)
      await h.open()
      assert.equal(h.scope.showComposer.value, level < 2)
      assert.equal(h.scope.composerFocused.value === true, level < 2)
      assert.equal(h.scope.composerPostId.value === 'new-post', level < 2)
      if (level >= 2 && level < 5) {
        const date = new Date(UNTIL).toLocaleDateString(lang === 'zh' ? 'zh-CN' : 'en-US')
        assert.deepEqual(h.toasts.map(toast => toast.title), [translate(lang)('plaza.restrictedPost', { date })])
      } else assert.deepEqual(h.toasts, [])
      assert.equal(h.draftReads, level < 2 ? 1 : 0)
      assert.deepEqual(h.redirects, level === 5 ? [{ url: '/pages/suspended/index' }] : [])
    })
    for (const path of ['pages/plaza/index.vue', 'pages/post/index.vue']) {
      test(`L${level} ${path} renders the correct reply box in ${lang}`, () => {
        const rendered = renderedReply(path, profile(level), lang)
        assert.equal(rendered.inputs, level < 2 ? 1 : 0)
        const restrictedReply = lang === 'zh' ? '账号受限期间不能回复' : "You can't reply while your account is restricted."
        assert.equal(rendered.text.includes(restrictedReply), level >= 2)
        if (level >= 2) assert.doesNotMatch(rendered.classes.join(' '), /\b(?:ci-send|send-btn|ci-reply-bar|reply-bar)\b/)
      })
      test(`L${level} ${path} reply submission respects restriction in ${lang}`, async () => {
        const h = replyFixture(path, profile(level), lang)
        await h.submit()
        assert.equal(h.writes.length, level < 2 ? 1 : 0)
        if (level >= 2) {
          assert.equal(h.scope.commentText.value, 'A preserved reply')
          assert.deepEqual(h.scope.comments.value, [])
          assert.equal(h.scope.commentSubmitting.value, false)
          assert.equal(h.scope.submitting.value, false)
        }
      })
      test(`L${level} ${path} reply selection respects restriction in ${lang}`, async () => {
        const h = replyFixture(path, profile(level), lang)
        await h.select({ id: 'reply-target' })
        assert.equal(h.scope.replyTo.value?.id || null, level < 2 ? 'reply-target' : null)
      })
    }
  }
}

// The reply sheet lists a reply as soon as it is sent, under an id of its own making ('temp-…').
// Tapping "Reply" on it selects nothing, so what is sent next names no reply by that id.
test('pages/plaza/index.vue: a reply that is still being sent cannot be answered, and no temporary id is sent', async () => {
  const h = replyFixture('pages/plaza/index.vue', profile(0), 'en')
  await h.select({ id: 'temp-1763700000000-ab12', parent_comment_id: null })
  assert.equal(h.scope.replyTo.value, null)
  assert.equal(h.scope.inputFocused.value, false)
  await h.submit()
  assert.deepEqual(h.writes.map(([, , parentId, replyToId]) => [parentId, replyToId]), [[undefined, undefined]])

  // A saved reply is selected as before, and its own id is what is sent.
  h.scope.commentText.value = 'An answer'
  await h.select({ id: 'reply-target', parent_comment_id: 'thread-head' })
  assert.equal(h.scope.replyTo.value?.id, 'reply-target')
  await h.submit()
  assert.deepEqual(h.writes[1].slice(2), ['thread-head', 'reply-target'])
})

// A reply that failed before the restriction began must not keep offering a
// retry next to the restriction notice, and tapping it must not send anything.
function retryFixture(user, lang) {
  const path = 'pages/post/index.vue'
  const h = replyFixture(path, user, lang)
  const token = h.scope.captureAccountRequest()
  h.reads = 0
  h.resubmits = 0
  Object.assign(h.scope, {
    failedReply: { text: 'A preserved reply', typed: 'A preserved reply', token },
    commentsError: Vue.ref(false),
    // How far back the thread goes (D-71 W1): it is shorter than a page here, so a read of it is the whole list.
    earlierComments: Vue.ref('end'), showNewestComments: (list, rows) => { list.comments.value = rows },
    fetchComments: async () => { h.reads++; return [] },
    clearLocalDuplicate: () => {},
    // No reply a returned draft answered is noted here, so there is nothing to look up before a retry,
    // and the failed send answered no reply.
    restoreReplyTarget: async () => true, failedReplyTarget: null,
    onSubmitComment: async () => { h.resubmits++ },
  })
  // retryReply reads the thread through the function both pages share, as shipped in usePlaza.ts.
  h.scope.findFailedReply = bind(
    functionSource('composables/usePlaza.ts', 'findFailedReply').replace(/^export /, ''), 'findFailedReply', h.scope)
  h.retry = bind(functionSource(path, 'retryReply'), 'retryReply', h.scope)
  return h
}

for (let level = 0; level <= 5; level++) {
  for (const lang of ['en', 'zh']) {
    test(`L${level} pages/post/index.vue offers a failed-reply retry only when replying is allowed in ${lang}`, () => {
      const rendered = renderedReply('pages/post/index.vue', profile(level), lang, { replyFailed: true })
      assert.equal(rendered.text.includes(translate(lang)('plaza.replyFailed')), level < 2)
      assert.equal(rendered.classes.some(c => /\breply-failed\b/.test(String(c))), level < 2)
    })
    test(`L${level} pages/post/index.vue retryReply sends nothing while restricted in ${lang}`, async () => {
      const h = retryFixture(profile(level), lang)
      await h.retry()
      assert.equal(h.reads, level < 2 ? 1 : 0)
      assert.equal(h.resubmits, level < 2 ? 1 : 0)
      assert.equal(h.writes.length, 0)
      assert.equal(h.scope.submitting.value, false)
    })
  }
}

test('expired L2-L5 restrictions allow browsing and composing again', async () => {
  for (const level of [2, 3, 4, 5]) {
    const user = profile(level, '2000-01-01T00:00:00Z')
    assert.equal(gate(user), null)
    const h = composer(user, 'en')
    await h.open()
    assert.equal(h.scope.showComposer.value, true)
    for (const path of ['pages/plaza/index.vue', 'pages/post/index.vue']) {
      assert.equal(renderedReply(path, user, 'en').inputs, 1)
    }
  }
})

test('restriction changes retain profile-recovery, consent, and unauthenticated controls', async () => {
  assert.equal(gate(profile(2), { profileLoadState: Vue.ref('loading') }), '/pages/profile-recovery/index')
  assert.equal(gate({ ...profile(2), tos_version: '0' }), '/pages/reconsent/index')
  assert.equal(gate({ ...profile(5), tos_version: '0' }), '/pages/suspended/index')
  assert.equal(gate({ ...profile(1), tos_version: '0' }), '/pages/reconsent/index')
  assert.equal(gate(null), null)
  const h = composer(null, 'en')
  await h.open()
  assert.equal(h.scope.showComposer.value, false)
})

// D-75 item 2: a lookup of the reply a kept text answers, given up while the account is restricted or the
// topic is closed, keeps that reply noted, so that a send after the restriction ends still goes to it.
for (const path of ['pages/post/index.vue', 'pages/plaza/index.vue']) {
  for (const why of ['restricted', 'locked']) {
    test(`${path} keeps the reply a kept text answers noted while the account is ${why}`, async () => {
      const lockedAt = why === 'locked' ? '2026-12-01T00:00:00Z' : null
      const scope = {
        replyRestricted: Vue.ref(why === 'restricted'),
        post: Vue.ref({ id: 'post-1', user_id: 'author', locked_at: lockedAt }),
        commentingPost: Vue.ref({ id: 'post-1', user_id: 'author', locked_at: lockedAt }),
        returnedReplyToId: Vue.ref('reply-x'), returnedReplyTo: Vue.ref({ id: 'reply-x', sheet: 0 }),
        commentSheetEpoch: 0, loadingComments: Vue.ref(false), commentsError: Vue.ref(false),
        comments: Vue.ref([]), earlierComments: Vue.ref('end'), replyTo: Vue.ref(null),
        blockedIds: Vue.ref(new Set()), uni: { showToast() {} }, t: key => key,
      }
      await bind(functionSource(path, 'restoreReplyTarget'), 'restoreReplyTarget', scope)()
      const noted = path.includes('/plaza/') ? scope.returnedReplyTo.value?.id : scope.returnedReplyToId.value
      assert.equal(noted, 'reply-x')
      assert.equal(scope.replyTo.value, null)
    })
  }
}
