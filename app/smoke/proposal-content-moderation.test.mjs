import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import ts from 'typescript'
import { checkContent } from './proposal-content-test-runtime.mjs'

const require = createRequire(import.meta.url)
const Vue = require('vue')
const compiler = require('@vue/compiler-sfc')
const source = path => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8')
const options = { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS }
const commonPlaces = [
  'Grainger second floor', 'Grainger 2nd floor', 'Grainger \u4e8c\u697c',
  'ISR entrance', 'ISR \u95e8\u53e3', 'County Market parking lot',
  'County Market \u505c\u8f66\u573a', 'Illini Union north entrance',
  'Union basement', 'Main Quad', 'Main Library front steps',
  'Siebel lobby', 'ARC front desk', 'CRCE entrance', 'ECEB lobby',
  'Engineering Quad', 'Green Street bus stop', 'Target entrance',
  'Ikenberry dining hall', 'Foellinger front steps',
]

function load(path, mocks = {}) {
  const module = { exports: {} }
  const code = ts.transpileModule(source(path), { compilerOptions: options }).outputText
  new Function('module', 'exports', 'require', code)(module, module.exports, name => {
    assert.ok(Object.hasOwn(mocks, name), `unmocked import ${name}`)
    return mocks[name]
  })
  return module.exports
}

function runtime() {
  const calls = []
  const token = { userId: 'buyer', generation: 1 }
  const supabase = {
    async rpc(name, payload) { calls.push({ name, payload }); return { data: { id: 'result' }, error: null } },
    auth: { async getSession() { return { data: { session: null } } } },
  }
  const mocks = {
    vue: Vue,
    './useSupabase': { useSupabase: () => ({ supabase }) },
    './accountScope': {
      captureActiveAccountRequest: () => token,
      isAccountRequestCurrent: current => current === token,
    },
    './useRealtimeFallback': { subscribeToSnapshotChanges: () => () => {} },
    './useRestriction': { assertWritesAllowed() {} },
    '../utils/contentSafety': { checkContent },
    '../config/runtime': { BASE_URL: 'https://example.invalid' },
    '../api/responseBody': { readBoundedText() { assert.fail('email must not be requested') } },
  }
  return {
    calls,
    offers: load('composables/useOffers.ts', mocks).useOffers(),
    meetups: load('composables/useMeetups.ts', mocks).useMeetups(),
  }
}

const entries = [
  ['make', (r, spot, note) => r.offers.makeOffer('conversation', 25, note), false],
  ['counter', (r, spot, note) => r.offers.respondToOffer('offer', 'counter', 25, note), false],
  ['propose', (r, spot, note) => r.meetups.proposeMeetup('conversation', spot, '2027-01-02T18:00:00Z', note), true],
  ['reschedule', (r, spot, note) => r.meetups.respondToMeetup('meetup', 'reschedule', spot, '2027-01-02T18:00:00Z', note), true],
  ['accepted', (r, spot, note) => r.meetups.rescheduleAccepted('meetup', spot, '2027-01-02T18:00:00Z', note), true],
]

for (const [entry, send, hasSpot] of entries) {
  test(`${entry} checks its note before sending`, async () => {
    const r = runtime()
    await assert.rejects(send(r, 'Library', 'casino'), /moderation_block:sensitive_word/)
    assert.deepEqual(r.calls, [])
  })
  if (hasSpot) {
    test(`${entry} checks its place before sending`, async () => {
      const r = runtime()
      await assert.rejects(send(r, 'casino', 'after class'), /moderation_block:sensitive_word/)
      assert.deepEqual(r.calls, [])
    })
  }
  test(`${entry} allows contacts, links, empty and long notes`, async () => {
    for (const note of ['', '217-555-0199', 'WeChat: campus_pickup', 'https://maps.app.goo.gl/AbCdEf12345', 'a'.repeat(4500)]) {
      const r = runtime()
      await send(r, 'https://maps.app.goo.gl/AbCdEf12345', note)
      assert.equal(r.calls.length, 1)
    }
    const r = runtime()
    await assert.rejects(send(r, 'Library', 'a'.repeat(4500) + ' casino'), /moderation_block:sensitive_word/)
    assert.deepEqual(r.calls, [])
  })
}

test('all campus labels and common place spellings pass the proposal checker', async () => {
  const { CAMPUS_SPOTS } = load('composables/useCampusSpots.ts')
  const places = [...CAMPUS_SPOTS.flatMap(spot => [spot.en, spot.zh]), ...commonPlaces]
  assert.equal(commonPlaces.length, 20)
  for (const [entry, send, hasSpot] of entries) {
    if (!hasSpot) continue
    for (const spot of places) {
      const r = runtime()
      await send(r, spot, 'after class')
      assert.equal(r.calls.length, 1, `${entry}:${spot}`)
    }
  }
})

test('accepting and declining use no new text fields', async () => {
  const r = runtime()
  for (const action of ['accept', 'decline']) {
    await r.offers.respondToOffer('offer', action, undefined, 'casino')
    await r.meetups.respondToMeetup('meetup', action, 'casino', undefined, 'casino')
  }
  assert.equal(r.calls.length, 4)
})

test('moderation refusals retain meetup drafts for every entry', async () => {
  const script = compiler.parse(source('components/ChatThread.vue')).descriptor.scriptSetup.content
  const ast = ts.createSourceFile('ChatThread.ts', script, ts.ScriptTarget.Latest, true)
  const node = ast.statements.find(statement => (
    ts.isFunctionDeclaration(statement) && statement.name?.text === 'submitMeetupSheet'
  ))
  assert.ok(node)
  const code = ts.transpileModule(node.getText(ast), { compilerOptions: options }).outputText
  for (const mode of ['new', 'reschedule', 'reschedule-accepted']) {
    const r = runtime()
    const toasts = []
    const scope = {
      ...r.meetups,
      conversationId: Vue.ref('conversation'),
      meetupSpotInput: Vue.ref('casino'),
      meetupNoteInput: Vue.ref('after class'),
      meetupDateInput: Vue.ref('2099-01-02'),
      meetupTimeInput: Vue.ref('12:00'),
      meetupAtIso: () => '2099-01-02T18:00:00Z',
      meetupSubmitting: Vue.ref(false),
      meetupPendingSheet: Vue.shallowRef(null),
      meetupSheet: Vue.ref({ open: true, mode, targetId: 'meetup' }),
      sentProposal: () => null, forgetSentProposal() {}, showsSentProposal: () => false,
      threadEpoch: 1,
      isThreadEpochCurrent: epoch => epoch === 1,
      captureException() {},
      itemClosedUnderneath: () => false,
      friendlyErrorMessage: error => error.message,
      lang: Vue.ref('en'),
      uni: { showToast: toast => toasts.push(toast.title) },
      closeMeetupSheet() { assert.fail('the draft must remain open') },
    }
    const submit = new Function(...Object.keys(scope), `${code}\nreturn submitMeetupSheet`)(...Object.values(scope))
    await submit()
    assert.deepEqual(r.calls, [])
    assert.equal(scope.meetupSheet.value.open, true)
    assert.equal(scope.meetupSpotInput.value, 'casino')
    assert.equal(scope.meetupNoteInput.value, 'after class')
    assert.equal(scope.meetupDateInput.value, '2099-01-02')
    assert.equal(scope.meetupTimeInput.value, '12:00')
    assert.equal(scope.meetupSubmitting.value, false)
    assert.deepEqual(toasts, ['moderation_block:sensitive_word'])
  }
})
