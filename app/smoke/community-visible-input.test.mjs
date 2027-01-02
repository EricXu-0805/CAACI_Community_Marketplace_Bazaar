import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import ts from 'typescript'

// D-67: an input with no visible character acts like an empty one. The send buttons, the
// comment guards, the plaza update composer and its submit state all ask hasVisibleText.
const require = createRequire(import.meta.url)
const compiler = require('@vue/compiler-sfc')
const source = path => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8')
const compile = input => ts.transpileModule(input, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
}).outputText
function load(path) {
  const module = { exports: {} }
  new Function('module', 'exports', 'require', compile(source(path)))(
    module, module.exports, spec => spec === './suspension' ? load('utils/suspension.ts')
      : spec === '../composables/i18n/messages' ? { messages } : { captureException() {} },
  )
  return module.exports
}
const messages = { en: load('composables/i18n/messages/en.ts').default }
const { hasVisibleText } = load('utils/communityEvents.ts')
const { friendlyErrorMessage } = load('utils/index.ts')
const mutation = load('api/mutationCommit.ts')
const script = path => compiler.parse(source(path), { filename: path }).descriptor.scriptSetup.content
const statement = (path, name) => {
  const ast = ts.createSourceFile(path, script(path), ts.ScriptTarget.Latest, true)
  const node = ast.statements.find(node => (ts.isFunctionDeclaration(node) && node.name?.text === name)
    || (ts.isVariableStatement(node) && node.declarationList.declarations.some(d => d.name.getText(ast) === name)))
  assert.ok(node, `${path}: missing ${name}`)
  return node.getText(ast)
}
const bind = (input, name, scope) =>
  new Function(...Object.keys(scope), `${compile(input)}\nreturn ${name}`)(...Object.values(scope))
// The limit of what a reply sends, as shipped.
const MAX_COMMENT = Number(source('utils/contentSafety.ts').match(/export const MAX_COMMENT = (\d+)/)[1])
const t = key => {
  assert.ok(key in messages.en, key)
  return messages.en[key]
}
// No visible character, though String.prototype.trim keeps U+200B and U+0085.
const INVISIBLE = ['\u200B', '\u3000', '\u0085']
const PAGES = [
  { path: 'pages/plaza/index.vue', button: 'ci-send', busy: 'commentSubmitting' },
  { path: 'pages/post/index.vue', button: 'send-btn', busy: 'submitting' },
]
function sendButton(path, button) {
  const page = source(path)
  const start = page.indexOf(`:class="['${button}'`)
  assert.ok(start >= 0, `${path}: missing the ${button} button`)
  const tag = page.slice(start, page.indexOf('>', start))
  return {
    classExpression: tag.match(/:class="([^"]*)"/)[1],
    ariaExpression: tag.match(/:aria-disabled="([^"]*)"/)[1],
  }
}

test('every empty-input check on the comment boxes and the update composer asks hasVisibleText', () => {
  for (const { path, button } of PAGES) {
    const { classExpression, ariaExpression } = sendButton(path, button)
    for (const expression of [classExpression, ariaExpression]) {
      assert.match(expression, /!hasVisibleText\(commentText\)/, `${path}: ${expression}`)
      assert.doesNotMatch(expression, /commentText\.trim\(\)/, `${path}: ${expression}`)
    }
    const submit = statement(path, 'onSubmitComment')
    assert.match(submit, /if \(!hasVisibleText\(commentText\.value\) \|\| /, `${path}: onSubmitComment`)
    assert.doesNotMatch(submit, /commentText\.value\.trim\(\)/, `${path}: onSubmitComment`)
  }
  // :1710 (onComposerCancel) only decides whether to offer to keep a draft, so it is not checked here.
  const post = statement('pages/plaza/index.vue', 'onSubmitPost')
  assert.match(post, /!hasVisibleText\(composerText\.value\)\s*&& composerImages\.value\.length === 0/)
  assert.doesNotMatch(post, /composerText\.value\.trim\(\)/)
  const disabled = statement('pages/plaza/index.vue', 'submitDisabled')
  assert.match(disabled, /!hasVisibleText\(composerText\.value\)/)
  assert.doesNotMatch(disabled, /composerText\.value\.trim\(\)/)
})

test('a send button stays disabled until the comment has a visible character', () => {
  for (const { path, button, busy } of PAGES) {
    const { classExpression } = sendButton(path, button)
    // The button also waits while a returned draft's reply is being looked up (D-70 V4), and while what
    // would be sent is over the limit. Neither is the case here.
    const disabled = text => new Function('commentText', busy, 'replyTargetPending', 'replyOver', 'hasVisibleText', `return ${classExpression}`)(
      text, false, false, text.trim().length - MAX_COMMENT, hasVisibleText)[1].disabled
    for (const text of INVISIBLE) assert.equal(disabled(text), true, `${path}: ${JSON.stringify(text)}`)
    for (const text of ['a\u200B', ' a ']) assert.equal(disabled(text), false, `${path}: ${JSON.stringify(text)}`)
  }
})

function composer({ text, images = [] }) {
  const token = { userId: 'user-a', generation: 1 }
  const calls = { toasts: [], uploads: [], posts: [] }
  const ref = value => ({ value })
  const scope = {
    ...mutation, hasVisibleText,
    awaitAuthReady: async () => {}, requireAuth: () => true,
    outcomeUncertain: ref(false), composerMode: ref('update'),
    composerText: ref(text), composerImages: ref(images), composerAttachedItems: ref([]),
    composerAccountToken: token, composerPostId: ref('post-1'), composerRetryCreate: false,
    composerUploadProgress: ref(null), submitting: ref(false), lang: ref('en'),
    isAccountRequestCurrent: candidate => candidate === token,
    safeItemMediaUrls: () => [], removeOwnedItemImages: async () => {},
    authoredLang: () => 'en', createClientMessageId: () => 'post-2', confirmSuspectedAd: () => true,
    friendlyErrorMessage, t, uni: { showToast: toast => calls.toasts.push(toast.title) },
    uploadImagesWithDims: async files => {
      calls.uploads.push(files)
      return { urls: files.map((_, i) => `https://example.invalid/${i}.jpg`), dims: files.map(() => ({ w: 1, h: 1 })),
        sourceIndices: files.map((_, i) => i), accountToken: token }
    },
    createPost: async (...args) => {
      calls.posts.push(args)
      throw mutation.mutationOutcomeError(new Error('stop after the write request'), 'not_committed')
    },
  }
  return { calls, submit: bind(statement('pages/plaza/index.vue', 'onSubmitPost'), 'onSubmitPost', scope) }
}

test('an update with no visible character and nothing attached is refused like an empty one', async () => {
  const empty = composer({ text: '\u200B' })
  await empty.submit()
  assert.deepEqual(empty.calls.toasts, [t('plaza.needContent')])
  assert.deepEqual([empty.calls.uploads.length, empty.calls.posts.length], [0, 0])
})

test('an update with no visible character and a photo is sent as a photo post', async () => {
  const photo = composer({ text: '\u200B', images: ['blob:local-1'] })
  await photo.submit()
  assert.equal(photo.calls.posts.length, 1)
  const [content, , , extras] = photo.calls.posts[0]
  assert.equal(content, '')
  assert.equal(extras.content_i18n, null)
})

function reply(path, text, replyTo) {
  const token = { userId: 'user-a', generation: 1 }
  const ref = value => ({ value })
  const writes = []
  const scope = {
    hasVisibleText, awaitAuthReady: async () => {}, requireAuth: () => true,
    currentUser: ref({ id: 'user-a' }), replyRestricted: ref(false), authorBlocked: ref(false), blockedIds: ref(new Set()),
    commentText: ref(text), replyTo: ref(replyTo),
    post: ref({ id: 'post-1', comment_count: 0 }), commentingPost: ref({ id: 'post-1' }),
    comments: ref([]), commentSubmitting: ref(false), submitting: ref(false), replyFailed: ref(false),
    inputFocused: ref(false), commentSheetEpoch: 1, isPendingComment: () => false,
    // The reply a draft that came back with a sign-in still waits for, and the mark that holds Send
    // meanwhile (D-70 V4). No draft came back here.
    returnedReplyTo: ref(null), returnedReplyToId: ref(''), replyTargetPending: ref(false),
    captureAccountRequest: () => token, isAccountRequestCurrent: candidate => candidate === token,
    // A reply kept in this browser (D-75 item 2): nothing is kept here.
    keepToken: null, sendingText: null, keptReplyId: () => '', readKept: () => null, writeKept() {}, boxChangedBy: null,
    uni: { showToast() {} }, t, friendlyErrorMessage,
    createComment: async (...args) => { writes.push(args); return { id: 'reply-1', content: args[1] } },
    computed: get => ({ get value() { return get() } }), MAX_COMMENT,
  }
  // The page's own name in front of a reply and its count against the limit.
  scope.replyPrefix = bind(statement(path, 'replyPrefix'), 'replyPrefix', scope)
  scope.replyOver = bind(statement(path, 'replyOver'), 'replyOver', scope)
  return { writes, submit: bind(statement(path, 'onSubmitComment'), 'onSubmitComment', scope) }
}

test('a comment or reply with no visible character writes nothing on either page', async () => {
  for (const { path } of PAGES) {
    for (const text of ['\u200B', '\u0085']) {
      for (const replyTo of [null, { id: 'c-1', parent_id: null, profile: { nickname: 'Bob' } }]) {
        const h = reply(path, text, replyTo)
        await h.submit()
        assert.deepEqual(h.writes, [], `${path}: ${JSON.stringify(text)} ${replyTo ? 'reply' : 'comment'}`)
      }
    }
  }
})

// D-67 p3: the listing preview shows a title or a description only when it has a visible character.
const preview = source('components/ListingPreview.vue')
const previewExpression = pattern => {
  const match = preview.match(pattern)
  assert.ok(match, `ListingPreview.vue: missing ${pattern}`)
  return new Function('form', 't', 'hasVisibleText', `return ${match[1]}`)
}
const previewTitle = previewExpression(/<text class="preview-title">\{\{ (.+?) \}\}<\/text>/)
const previewAlt = previewExpression(/<image v-if="images\[0\]" :src="images\[0\]" :alt="([^"]+)"/)
const previewDescription = previewExpression(/<view v-if="([^"]+)" class="preview-description">/)
const key = name => name

test('the preview title falls back to its placeholder when the title has no visible character', () => {
  assert.equal(previewTitle({ title: '\u200B' }, key, hasVisibleText), 'publish.previewUntitled')
  assert.equal(previewTitle({ title: ' Desk ' }, key, hasVisibleText), 'Desk')
})

test('the preview cover alt falls back to the cover label when the title has no visible character', () => {
  assert.equal(previewAlt({ title: '\u200B' }, key, hasVisibleText), 'publish.cover')
  assert.equal(previewAlt({ title: ' Desk ' }, key, hasVisibleText), 'Desk')
})

test('the preview shows the description block only for a description with a visible character', () => {
  assert.ok(!previewDescription({ description: '\u200B' }, key, hasVisibleText))
  assert.ok(previewDescription({ description: 'a' }, key, hasVisibleText))
  assert.ok(!previewDescription({ description: undefined }, key, hasVisibleText))
})
