import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { readdir, readFile } from 'node:fs/promises'
import ts from 'typescript'
import { reservedCases, allowedNames } from '../../scripts/fixtures/reserved-nickname-cases.mjs'

const source = path => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8')
const compile = text => ts.transpileModule(text, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
}).outputText
const load = (text, dependencies = {}) => {
  const exports = {}
  new Function('exports', ...Object.keys(dependencies), compile(text))(exports, ...Object.values(dependencies))
  return exports
}
const withoutImports = text => text.replace(/^import[\s\S]*?from ['"][^'"]+['"];?\r?\n/gm, '')
const content = load(withoutImports(source('utils/contentSafety.ts')), { BASE_URL: 'https://fixture.invalid' })
const commit = load(source('api/mutationCommit.ts'))
const messages = Object.fromEntries(['en', 'zh'].map(lang =>
  [lang, load(source(`composables/i18n/messages/${lang}.ts`)).default]))
const utils = load(withoutImports(source('utils/index.ts')), {
  messages, captureException() {}, parseSuspensionRefusal() { return null },
})

test('nickname checks retain the required matching decisions', () => {
  for (const value of reservedCases) assert.equal(content.isReservedNickname(value), true)
  for (const value of allowedNames) assert.equal(content.isReservedNickname(value), false)
  for (const value of [
    '\u7389\u03b1\u7c73\u03b1\u5730',
    '\u7ad9\u00b7\u52a1\u00b7\u5458',
  ]) assert.equal(content.isReservedNickname(value), true)
})

test('client TypeScript and Vue source use compatible regular expressions', async () => {
  async function check(directory) {
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      const file = new URL(entry.name + (entry.isDirectory() ? '/' : ''), directory)
      if (entry.isDirectory()) await check(file)
      else if (/\.(?:ts|vue)$/.test(entry.name)) {
        assert.doesNotMatch(await readFile(file, 'utf8'), /\(\?<[=!]/, file.pathname)
      }
    }
  }
  await check(new URL('../src/', import.meta.url))
})

function functionSource(path, name) {
  const text = source(path).replace(/^[\s\S]*?<script[^>]*>/, '').replace(/<\/script>[\s\S]*$/, '')
  const tree = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true)
  let found
  const visit = node => {
    if (ts.isFunctionDeclaration(node) && node.name?.text === name) found = node.getText(tree)
    ts.forEachChild(node, visit)
  }
  visit(tree)
  assert.ok(found, `function ${name}`)
  return found
}

function profileHarness() {
  const writes = []
  const token = { userId: 'nickname-member', generation: 1 }
  const currentUser = { value: { id: token.userId, nickname: 'Member' } }
  const { updateProfile } = load(`export ${functionSource('composables/useAuth.ts', 'updateProfile')}`, {
    ...commit,
    ...content,
    currentUser,
    ALLOWED_PROFILE_FIELDS: ['nickname', 'bio'],
    getActiveAccountId: () => token.userId,
    captureAccountRequest: () => token,
    isAccountRequestCurrent: () => true,
    sanitizeProfileResource: row => row,
    remoteModerate: async () => ({ flagged: false }),
    supabase: {
      auth: { getSession: async () => ({ data: { session: { user: { id: token.userId } } } }) },
      from: table => ({
        update: payload => ({
          eq: async (column, id) => { writes.push({ table, column, id, payload }); return { error: null } },
        }),
      }),
    },
  })
  return { updateProfile, writes, currentUser }
}

function onboardingHarness(value, responseError = null, currentNickname) {
  const writes = [], toasts = [], uploads = []
  const nickname = { value }, submitting = { value: false }
  const pageAccountToken = { userId: 'nickname-member', generation: 1 }
  const { finish } = load(`export ${functionSource('pages/onboarding/index.vue', 'finish')}`, {
    ...commit,
    ...content,
    nickname, submitting, pageAccountToken, pageEpoch: 1,
    currentUser: { value: { id: pageAccountToken.userId, nickname: currentNickname } },
    avatarUrl: { value: '' }, campus: { value: 'uiuc' }, lang: { value: 'en' },
    awaitAuthReady: async () => {}, requireAuth: () => true,
    isAccountRequestCurrent: () => true,
    uploadImages: async () => { uploads.push(true); throw new Error('unexpected upload') },
    handleUploadedAvatarFailure: async () => {},
    captureException() {}, setTimeout() {},
    CURRENT_CONSENT_VERSION: 'fixture-policy',
    friendlyErrorMessage: utils.friendlyErrorMessage,
    t: key => key,
    uni: { showToast: value => toasts.push(value), switchTab() {} },
    supabase: { rpc: async (name, payload) => { writes.push({ name, payload }); return { error: responseError } } },
  })
  return { finish, nickname, submitting, writes, toasts, uploads }
}

test('profile rename reserves each listed name and its presentation variants', async () => {
  for (const [index, value] of reservedCases.entries()) {
    const h = profileHarness()
    const entered = { nickname: value }
    const result = await h.updateProfile(entered)
    assert.equal(result.error?.message, 'nickname_reserved', `case ${index}`)
    assert.equal(commit.mutationCommitState(result.error), 'not_committed')
    assert.deepEqual(h.writes, [])
    assert.equal(entered.nickname, value)
    assert.equal(h.currentUser.value.nickname, 'Member')
  }
})

test('onboarding reserves each listed name and retains the entered value', async () => {
  for (const [index, value] of reservedCases.entries()) {
    const h = onboardingHarness(value)
    await h.finish()
    assert.deepEqual(h.writes, [], `case ${index}`)
    assert.deepEqual(h.uploads, [])
    assert.equal(h.nickname.value, value)
    assert.equal(h.submitting.value, false)
    assert.equal(h.toasts.length, 1)
    assert.equal(h.toasts[0].title, messages.en['error.nickname_reserved'])
  }
})

test('ordinary nicknames remain available through both client paths', async () => {
  for (const nickname of allowedNames) {
    const profile = profileHarness()
    assert.equal((await profile.updateProfile({ nickname })).error, null)
    assert.equal(profile.writes[0].payload.nickname, nickname)
    const onboarding = onboardingHarness(nickname)
    await onboarding.finish()
    assert.deepEqual(onboarding.writes.map(write => write.name), ['mark_onboarded', 'record_consent'])
    assert.equal(onboarding.writes[0].payload.nickname_in, nickname)
  }
})

test('existing reserved names allow unrelated profile edits', async () => {
  const h = profileHarness()
  h.currentUser.value.nickname = 'admin'
  assert.equal((await h.updateProfile({ bio: 'A short bio' })).error, null)
  assert.deepEqual(h.writes[0].payload, { bio: 'A short bio' })
  assert.equal(h.currentUser.value.nickname, 'admin')
  assert.equal((await h.updateProfile({ nickname: 'admin', bio: 'Updated bio' })).error, null)
  assert.deepEqual(h.writes[1].payload, { nickname: 'admin', bio: 'Updated bio' })
})

test('onboarding keeps the account current nickname', async () => {
  for (const value of ['admin', ' admin ']) {
    const h = onboardingHarness(value, null, 'admin')
    await h.finish()
    assert.deepEqual(h.writes.map(write => write.name), ['mark_onboarded', 'record_consent'])
    assert.equal(h.writes[0].payload.nickname_in, 'admin')
    assert.equal(h.toasts.some(toast => toast.title === messages.en['error.nickname_reserved']), false)
    assert.equal(h.submitting.value, false)
  }
})

test('onboarding refuses a changed reserved nickname', async () => {
  const h = onboardingHarness('admin', null, 'CornfieldKid')
  await h.finish()
  assert.deepEqual(h.writes, [])
  assert.equal(h.toasts[0].title, messages.en['error.nickname_reserved'])
  assert.equal(h.submitting.value, false)
})

test('the server nickname identifier uses the selected language catalog', () => {
  for (const lang of ['en', 'zh']) {
    const expected = messages[lang]['error.nickname_reserved']
    assert.equal(typeof expected, 'string')
    assert.ok(expected.length)
    assert.equal(utils.friendlyErrorMessage({ code: '22023', message: 'nickname_reserved' }, lang), expected)
  }
})

test('onboarding retains fields when the server returns the nickname identifier', async () => {
  const h = onboardingHarness('CornfieldKid', { code: '22023', message: 'nickname_reserved' })
  await h.finish()
  assert.equal(h.nickname.value, 'CornfieldKid')
  assert.deepEqual(h.writes.map(write => write.name), ['mark_onboarded'])
  assert.equal(h.toasts[0].title, messages.en['error.nickname_reserved'])
})
