import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import ts from 'typescript'

/*
 * D-69 U8: a photo that an upload limit refused says so.
 *
 * A member may upload 60 photos an hour and keep 250 objects and 250 MB. The trigger on
 * storage.objects refuses the next one with SQLSTATE 54000 (20260718230000). Storage answers
 * HTTP 500 `database error, code: 54000`; the trigger's own text stays on the server. The batch
 * uploader treated that like any other failed photo: it skipped the photo and went on, every
 * later photo was refused the same way, and the member was told that an upload failed and never
 * why.
 *
 * The real uploader runs here on its H5 path and on its mini-program path, against the answer
 * Storage gives on each. What the member reads comes from the real friendlyErrorMessage and the
 * real message catalogs.
 */
const require = createRequire(import.meta.url)
const Vue = require('vue')
const compiler = require('@vue/compiler-sfc')
// The error supabase-js builds from a Storage answer, as shipped.
const { StorageApiError } = require('@supabase/storage-js')
const SRC = new URL('../src/', import.meta.url)
const source = path => readFileSync(new URL(path, SRC), 'utf8')

const ORIGIN = 'https://storage.invalid'
const TOKEN = { userId: 'member-a', generation: 1 }
const UNTIL = '2100-12-03T12:34:56Z'

/* uni-app conditional compilation, as the H5 / mp-weixin compilers apply it (restricted-account-actions.test.mjs). */
function platform(input, h5) {
  const enabled = [true]
  const out = []
  for (const line of input.split('\n')) {
    const d = line.match(/^\s*(?:\/\/|<!--|\/\*)\s*#(ifdef|ifndef|endif)\b\s*([\w-]*)/)
    if (!d) { if (enabled.at(-1)) out.push(line); continue }
    if (d[1] === 'endif') { enabled.pop(); continue }
    const on = d[2] === 'H5' ? h5 : d[2] === 'MP-WEIXIN' || d[2] === 'MP' ? !h5 : false
    enabled.push(enabled.at(-1) && (d[1] === 'ifdef' ? on : !on))
  }
  assert.equal(enabled.length, 1, 'unbalanced platform directives')
  return out.join('\n')
}

const inert = () => new Proxy({}, {
  get: (target, key) => key === '__esModule' ? true : (target[key] ??= () => undefined),
})

/* CommonJS evaluation with explicit mocks; any other import is an inert stub. */
function loadModule(path, { h5 = true, mocks = {}, globals = {} } = {}) {
  const input = platform(source(path), h5).replaceAll('import.meta.env', '__env')
  const js = ts.transpileModule(input, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, esModuleInterop: true },
  }).outputText
  const module = { exports: {} }
  const req = spec => Object.hasOwn(mocks, spec) ? mocks[spec] : spec === 'vue' ? Vue : inert()
  new Function('module', 'exports', 'require', '__env', ...Object.keys(globals), js)(
    module, module.exports, req, { VITE_SUPABASE_URL: ORIGIN }, ...Object.values(globals))
  return module.exports
}

const messages = {
  en: loadModule('composables/i18n/messages/en.ts').default,
  zh: loadModule('composables/i18n/messages/zh.ts').default,
}
const translate = lang => (key, params = {}) => {
  const value = messages[lang][key]
  assert.ok(typeof value === 'string', `missing translation ${key}`)
  return value.replace(/\{(\w+)\}/g, (_, name) => String(params[name]))
}
const suspension = loadModule('utils/suspension.ts')
const mutation = loadModule('api/mutationCommit.ts')
const { friendlyErrorMessage } = loadModule('utils/index.ts', {
  mocks: { './suspension': suspension, '../composables/i18n/messages': { messages } },
})

/*
 * The real useItems on one platform's upload path. `answers` is what Storage says to each upload
 * in turn; a missing answer stores the photo.
 */
function uploader(answers, { h5 }) {
  const h = { uploaded: [], removed: [] }
  const supabase = {
    auth: { getSession: async () => ({ data: { session: { user: { id: TOKEN.userId }, access_token: 'jwt' } } }) },
    storage: {
      from: bucket => ({
        getPublicUrl: path => ({ data: { publicUrl: `${ORIGIN}/storage/v1/object/public/${bucket}/${path}` } }),
        // H5: supabase-js resolves with the error it built from the answer.
        upload: async (_path, blob) => { h.uploaded.push(blob.file); return { error: answers.shift() ?? null } },
        remove: async paths => { h.removed.push(paths.length); return { error: null } },
      }),
    },
  }
  // Mini-program: uni.uploadFile succeeds with the HTTP status and the body as text.
  const uni = {
    getFileInfo: options => options.success({ size: 100 }),
    uploadFile: options => {
      h.uploaded.push(options.filePath)
      const response = answers.shift() ?? { statusCode: 200, data: '{}' }
      setImmediate(() => options.success(response))
      return {}
    },
  }
  h.items = loadModule('composables/useItems.ts', {
    h5,
    mocks: {
      './useSupabase': { useSupabase: () => ({ supabase }) },
      './accountScope': {
        captureAccountRequest: () => TOKEN, isAccountRequestCurrent: () => true,
        getActiveAccountId: () => TOKEN.userId, onAccountTransition: () => () => {},
      },
      './useRestriction': { assertWritesAllowed: () => {} },
      './useI18n': { useI18n: () => ({ t: key => key, lang: Vue.ref('en') }) },
      './useModeration': { useModeration: () => ({ ensureLoaded: async () => ({ ok: true }), blockedIds: Vue.ref(new Set()) }) },
      './useDiscovery': { useDiscovery: () => ({ hiddenIds: Vue.ref(new Set()), loadHiddenItems: async () => {} }) },
      './useWechatSecCheck': { mpTextGate: async () => {}, mpImageCheck: async () => {} },
      '../api/mutationCommit': mutation,
      '../utils/suspension': suspension,
      '../utils/itemStorage': loadModule('utils/itemStorage.ts'),
      '../utils': {
        compressImage: async file => file,
        getImageDimensions: async () => ({ w: 800, h: 600 }),
        storedImageDimensions: dims => dims,
        detectImageMimeType: async () => 'image/jpeg',
        friendlyErrorMessage, expandSearch: value => [value],
      },
      '../utils/publicResource': {
        assertPublicMediaWrite: () => {}, assertI18nWrite: () => {}, sanitizeItemResources: item => item,
      },
    },
    // The H5 path reads a picked file back through fetch before it uploads the bytes.
    globals: { uni, fetch: async file => ({ blob: async () => ({ size: 10, file }) }) },
  }).useItems()
  return h
}

/* What Storage answers when the database refuses the object with `message`, on each path. */
const refused = (h5, message, status = 500) => h5
  ? new StorageApiError(message, status, String(status))
  : { statusCode: status, data: JSON.stringify({ statusCode: String(status), code: 'DatabaseError', error: 'DatabaseError', message }) }

const HAS_CJK = /[\u4e00-\u9fff]/
/* What a member reads for this error: the reason, in their language, and not what the server sent. */
function explains(error) {
  for (const lang of ['en', 'zh']) {
    const shown = friendlyErrorMessage(error, lang)
    assert.ok(shown, 'nothing is shown')
    assert.doesNotMatch(shown, /54000|storage_boundary|database error|[a-z]_[a-z]/, 'a machine string is shown')
    assert.notEqual(shown, friendlyErrorMessage(new Error('unmapped_sentinel'), lang), 'only the generic failure is shown')
    assert.equal(HAS_CJK.test(shown), lang === 'zh', `${lang}: ${shown}`)
    // publish/index.vue and publish/edit.vue pass the message on in a new Error.
    assert.equal(friendlyErrorMessage(new Error(error.message), lang), shown)
  }
}

const PATHS = [[true, 'H5'], [false, 'mini-program']]
const LIMITS = [
  ['HTTP 500 naming SQLSTATE 54000', 'database error, code: 54000'],
  ['the trigger text of the hourly limit', 'storage_boundary:hourly_rate'],
  ['the trigger text of the object limit', 'storage_boundary:object_quota'],
  ['the trigger text of the size limit', 'storage_boundary:byte_quota'],
]
// Not an upload limit. The last is the same trigger refusing one file for what it is, which
// says nothing about the photos after it.
const OTHERS = [
  ['an unexplained 500', 'Internal'],
  ['a 500 naming another SQLSTATE', 'database error, code: 22023'],
  ['the trigger text for a file type', 'storage_boundary:invalid_image_type'],
]
const BATCH = ['a.jpg', 'b.jpg', 'c.jpg']

for (const [h5, where] of PATHS) {
  for (const [what, message] of LIMITS) {
    test(`${where}: ${what} stops the batch, cleans it up and is explained`, async () => {
      const h = uploader([null, refused(h5, message)], { h5 })
      let error
      try { await h.items.uploadImagesWithDims([...BATCH]) } catch (caught) { error = caught }
      assert.ok(error, 'the refused photo was skipped and the batch went on without a reason')
      assert.deepEqual(h.uploaded, ['a.jpg', 'b.jpg'], 'the batch kept uploading after the refusal')
      // The photo stored before it and the refused one are asked to be removed together.
      assert.deepEqual(h.removed, [2])
      explains(error)
    })
  }

  for (const [what, message] of OTHERS) {
    test(`${where}: ${what} still skips only that photo (control)`, async () => {
      const h = uploader([null, refused(h5, message)], { h5 })
      const result = await h.items.uploadImagesWithDims([...BATCH])
      assert.deepEqual(result.sourceIndices, [0, 2])
      assert.deepEqual(h.uploaded, BATCH)
    })
  }

  test(`${where}: a batch in which no photo fails is not affected (control)`, async () => {
    const h = uploader([], { h5 })
    const result = await h.items.uploadImagesWithDims([...BATCH])
    assert.deepEqual(result.sourceIndices, [0, 1, 2])
    assert.equal(result.urls.length, 3)
    assert.deepEqual(h.removed, [])
  })
}

/* A page function evaluated against an explicit scope; names the test does not care about
   resolve to inert stubs (restricted-account-actions.test.mjs). */
function bindFunction(path, name, scope) {
  const raw = compiler.parse(platform(source(path), true), { filename: path }).descriptor.scriptSetup.content
  const ast = ts.createSourceFile(path, raw, ts.ScriptTarget.Latest, true)
  const node = ast.statements.find(statement => ts.isFunctionDeclaration(statement) && statement.name?.text === name)
  assert.ok(node, `${path}: missing ${name}`)
  const js = ts.transpileModule(node.getText(ast), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
  }).outputText
  const proxy = new Proxy(scope, {
    has: (target, key) => typeof key === 'string' && key !== name && (key in target || !(key in globalThis)),
    get: (target, key) => {
      if (key === Symbol.unscopables) return undefined
      if (!(key in target)) target[key] = () => undefined
      return target[key]
    },
    set: (target, key, value) => { target[key] = value; return true },
  })
  return new Function('__scope', `with (__scope) {\n${js}\nreturn ${name}\n}`)(proxy)
}

/* pages/profile/edit.vue: its own Save with a newly picked avatar and the real uploader behind it. */
async function saveProfileWithNewAvatar(lang, answer) {
  const { items } = uploader([answer], { h5: true })
  const toasts = [], saved = []
  await bindFunction('pages/profile/edit.vue', 'onSave', {
    uni: { showToast: toast => toasts.push(toast) }, console: { error() {}, warn() {} },
    t: translate(lang), lang: Vue.ref(lang), friendlyErrorMessage, ...mutation,
    stopIfRestricted: () => false, awaitAuthReady: async () => 'authenticated', requireAuth: () => true,
    saveEntryLocked: false, saveOperationEpoch: 0, profileEditNavigationEpoch: 0,
    profileEditMounted: true, profileEditVisible: true, profileEditReady: Vue.ref(true), pageAccountToken: TOKEN,
    isAccountRequestCurrent: token => token === TOKEN,
    nickname: Vue.ref('Member'), bio: Vue.ref(''), location: Vue.ref('UIUC'),
    statusText: Vue.ref(''), statusEmoji: Vue.ref(''), saving: Vue.ref(false),
    avatarUrl: Vue.ref('blob:avatar'), currentUser: Vue.ref({ id: TOKEN.userId, avatar_url: '' }),
    uploadImages: items.uploadImages,
    updateProfile: async changes => { saved.push(changes); return {} },
    // The page leaves a moment after it has spoken; that is not part of this.
    setTimeout: () => 0,
  })()
  return { toasts, saved }
}

for (const lang of ['en', 'zh']) {
  test(`the avatar: an upload limit is what the member is told, and the rest of the profile is saved (${lang})`, async () => {
    const answer = () => refused(true, 'database error, code: 54000')
    // What the uploader throws for this answer.
    const error = await uploader([answer()], { h5: true }).items.uploadImages(['blob:avatar']).then(() => null, caught => caught)
    assert.ok(error, 'the avatar was skipped without a reason')
    explains(error)
    const { toasts, saved } = await saveProfileWithNewAvatar(lang, answer())
    assert.deepEqual(toasts.map(toast => toast.title), [friendlyErrorMessage(error, lang)])
    assert.deepEqual(saved.map(changes => changes.avatar_url), [''], 'the profile is saved with the avatar it had')
  })

  test(`the avatar: a refusal is read through friendlyErrorMessage, not shown as the server sent it (${lang})`, async () => {
    const sentinel = `suspension_active:2:${UNTIL}`
    const { toasts } = await saveProfileWithNewAvatar(lang, refused(true, sentinel, 400))
    assert.deepEqual(toasts.map(toast => toast.title), [friendlyErrorMessage(new Error(sentinel), lang)])
    assert.notEqual(toasts[0].title, sentinel)
  })
}
