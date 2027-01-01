import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'

const source = path => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8')
let loadId = 0
const moduleUrl = code => `data:text/javascript;base64,${Buffer.from(ts.transpileModule(code, {
  compilerOptions: { module: ts.ModuleKind.ES2022, target: ts.ScriptTarget.ES2022 },
}).outputText).toString('base64')}#${loadId}`

const KEY = 'kept_input_v1'

// Fresh modules per test: keptInput, accountScope and the storage boundary
// all keep module memory. `failKeys` makes writes of those keys throw.
async function load({ failKeys = [] } = {}) {
  loadId += 1
  const values = new Map()
  globalThis.uni = {
    getStorageSync: key => values.get(key) ?? '',
    setStorageSync: (key, value) => {
      if (failKeys.includes(key)) throw new Error('quota')
      values.set(key, value)
    },
    removeStorageSync: key => { values.delete(key) },
  }
  const scopeUrl = moduleUrl(source('composables/accountScope.ts'))
  const privacyUrl = moduleUrl(source('api/accountLocalPrivacy.ts'))
  const scope = await import(scopeUrl)
  const privacy = await import(privacyUrl)
  const kept = await import(moduleUrl(source('composables/keptInput.ts')
    .replace("'./accountScope'", `'${scopeUrl}'`)
    .replace("'../api/accountLocalPrivacy'", `'${privacyUrl}'`)))
  // The order useAuth follows: the identity first, then the private storage.
  const switchTo = (userId, force = false) => {
    const previous = scope.getActiveAccountId()
    scope.transitionAccount(userId, force)
    privacy.reconcileAccountPrivateStorage(userId, previous)
    return scope.captureActiveAccountRequest()
  }
  return { values, kept, switchTo }
}

test.afterEach(() => { delete globalThis.uni })

test('kept input is stored for its account and erased by another account and by sign-out', async () => {
  const { values, kept, switchTo } = await load()
  const a = switchTo('account-a')
  kept.writeKept(a, 'reply:topic-1', { text: 'Half a reply', replyToId: 'comment-2' })
  kept.writeKept(a, 'rating:item-1', { text: 'Kind seller', stars: 4 })
  assert.deepEqual(kept.readKept(a, 'reply:topic-1'), { text: 'Half a reply', replyToId: 'comment-2', id: 'reply:topic-1' })
  assert.equal(kept.readKept(a, 'rating:item-1').stars, 4)
  assert.equal(kept.readKept(a, 'reply:topic-2'), null)
  assert.equal(values.get(KEY).length, 2)

  kept.writeKept(a, 'rating:item-1', null)
  assert.equal(kept.readKept(a, 'rating:item-1'), null)
  assert.deepEqual(values.get(KEY).map(row => row.id), ['reply:topic-1'])

  const b = switchTo('account-b')
  assert.equal(values.has(KEY), false)
  assert.equal(kept.readKept(b, 'reply:topic-1'), null)
  assert.equal(kept.readKept(a, 'reply:topic-1'), null)

  kept.writeKept(b, 'reply:topic-1', { text: 'Written by b' })
  assert.equal(kept.readKept(b, 'reply:topic-1').text, 'Written by b')
  const signedOut = switchTo(null, true)
  assert.equal(signedOut, null)
  assert.equal(values.has(KEY), false)
  kept.writeKept(signedOut, 'reply:topic-1', { text: 'Signed out' })
  assert.equal(values.has(KEY), false)
  assert.equal(kept.readKept(signedOut, 'reply:topic-1'), null)
  assert.equal(kept.readKept(switchTo('account-b'), 'reply:topic-1'), null)
})

test('without storage, memory answers and an account change erases it', async () => {
  const { values, kept, switchTo } = await load({ failKeys: [KEY] })
  const a = switchTo('account-a')
  kept.writeKept(a, 'reply:topic-1', { text: 'Only in memory' })
  assert.equal(values.has(KEY), false)
  assert.equal(kept.readKept(a, 'reply:topic-1').text, 'Only in memory')
  kept.writeKept(a, 'reply:topic-2', { text: 'Second' })
  assert.equal(kept.readKept(a, 'reply:topic-1').text, 'Only in memory')

  const b = switchTo('account-b')
  assert.equal(kept.readKept(b, 'reply:topic-1'), null)
  kept.writeKept(b, 'reply:topic-3', { text: 'From b' })
  const signedOut = switchTo(null, true)
  assert.equal(kept.readKept(switchTo('account-b'), 'reply:topic-3'), null)
  assert.equal(kept.readKept(signedOut, 'reply:topic-3'), null)
})

test('a stale token reads and writes nothing', async () => {
  const { values, kept, switchTo } = await load()
  const stale = switchTo('account-a')
  kept.writeKept(stale, 'reply:topic-1', { text: 'Before reauthentication' })
  const current = switchTo('account-a', true)
  // The same account keeps its stored text; only the old token is refused.
  assert.equal(kept.readKept(current, 'reply:topic-1').text, 'Before reauthentication')

  kept.writeKept(current, 'reply:topic-1', { text: 'Current' })
  assert.equal(kept.readKept(stale, 'reply:topic-1'), null)
  kept.writeKept(stale, 'reply:topic-1', { text: 'Late write' })
  kept.writeKept(stale, 'reply:topic-2', { text: 'Late write' })
  kept.writeKept(stale, 'reply:topic-1', null)
  assert.equal(kept.readKept(current, 'reply:topic-1').text, 'Current')
  assert.equal(kept.readKept(current, 'reply:topic-2'), null)
  assert.deepEqual(values.get(KEY).map(row => row.id), ['reply:topic-1'])
})

test('the newest twenty are kept and the oldest makes way', async () => {
  const { values, kept, switchTo } = await load()
  const a = switchTo('account-a')
  for (let index = 0; index < 21; index += 1) kept.writeKept(a, `reply:topic-${index}`, { text: `Reply ${index}` })
  assert.equal(values.get(KEY).length, 20)
  assert.equal(kept.readKept(a, 'reply:topic-0'), null)
  assert.equal(kept.readKept(a, 'reply:topic-1').text, 'Reply 1')
  assert.equal(kept.readKept(a, 'reply:topic-20').text, 'Reply 20')

  kept.writeKept(a, 'reply:topic-1', { text: 'Reply 1 again' })
  kept.writeKept(a, 'reply:topic-21', { text: 'Reply 21' })
  assert.equal(kept.readKept(a, 'reply:topic-1').text, 'Reply 1 again')
  assert.equal(kept.readKept(a, 'reply:topic-2'), null)
  assert.equal(values.get(KEY).length, 20)
})

test('a left form is taken once, only for its account, and never stored', async () => {
  const { values, kept, switchTo } = await load()
  const a = switchTo('account-a')
  const form = { openedForm: '{"title":"Lamp"}', form: { title: 'Desk lamp' } }
  kept.leaveForm(a, 'edit:item-1', form)
  assert.equal(kept.takeLeftForm(a, 'edit:item-2'), null)
  assert.deepEqual(kept.takeLeftForm(a, 'edit:item-1'), form)
  assert.equal(kept.takeLeftForm(a, 'edit:item-1'), null)
  assert.equal(values.has(KEY), false)

  kept.leaveForm(a, 'profile', form)
  const current = switchTo('account-a', true)
  assert.equal(kept.takeLeftForm(a, 'profile'), null)
  assert.equal(kept.takeLeftForm(current, 'profile'), null)

  kept.leaveForm(current, 'profile', form)
  kept.leaveForm(a, 'edit:item-1', form)
  assert.equal(kept.takeLeftForm(current, 'edit:item-1'), null)
  assert.equal(kept.takeLeftForm(a, 'profile'), null)
  const b = switchTo('account-b')
  assert.equal(kept.takeLeftForm(b, 'profile'), null)

  const signedOut = switchTo(null, true)
  kept.leaveForm(signedOut, 'profile', form)
  assert.equal(kept.takeLeftForm(signedOut, 'profile'), null)
})
