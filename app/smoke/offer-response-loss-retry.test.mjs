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
const thread = compiler.parse(source('components/ChatThread.vue')).descriptor.scriptSetup.content
const ast = ts.createSourceFile('ChatThread.ts', thread, ts.ScriptTarget.Latest, true)
const options = { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS }

function bind(name, scope) {
  const node = ast.statements.find(statement => (
    ts.isFunctionDeclaration(statement) && statement.name?.text === name
  ))
  assert.ok(node, `missing ${name}`)
  const code = ts.transpileModule(node.getText(ast), { compilerOptions: options }).outputText
  return new Function(...Object.keys(scope), `${code}\nreturn ${name}`)(...Object.values(scope))
}

function useRealOffers(supabase) {
  const accountToken = { userId: 'buyer', generation: 1 }
  const mocks = {
    vue: Vue,
    './useSupabase': { useSupabase: () => ({ supabase }) },
    './accountScope': {
      captureActiveAccountRequest: () => accountToken,
      isAccountRequestCurrent: token => token === accountToken,
    },
    './useRealtimeFallback': { subscribeToSnapshotChanges: () => () => {} },
    './useRestriction': { assertWritesAllowed() {} },
    '../utils/contentSafety': { checkContent },
  }
  const module = { exports: {} }
  const code = ts.transpileModule(source('composables/useOffers.ts'), {
    compilerOptions: options,
  }).outputText
  new Function('module', 'exports', 'require', code)(module, module.exports, name => {
    assert.ok(Object.hasOwn(mocks, name), `unmocked import ${name}`)
    return mocks[name]
  })
  return module.exports.useOffers()
}

function realTimeline(scope) {
  const node = ast.statements.find(statement => (
    ts.isVariableStatement(statement)
    && statement.declarationList.declarations.some(declaration => declaration.name.getText(ast) === 'timeline')
  ))
  assert.ok(node, 'missing timeline')
  const code = ts.transpileModule(node.getText(ast), { compilerOptions: options }).outputText
  return new Function(...Object.keys(scope), `${code}\nreturn timeline`)(...Object.values(scope))
}

test('a lost offer response can be retried without adding another card', async t => {
  for (const action of ['new', 'counter', 'accept', 'decline']) {
    await t.test(action, async () => {
      const original = {
        id: 'original', conversation_id: 'conversation', from_user: 'seller', to_user: 'buyer',
        price: 20, note: null, status: 'pending', created_at: '2026-12-23T07:00:00Z',
      }
      const returned = action === 'new' || action === 'counter'
        ? {
            ...original, id: 'sent', from_user: 'buyer', to_user: 'seller', price: 25,
            parent_offer_id: action === 'counter' ? original.id : null,
            created_at: '2026-12-23T07:01:00Z',
          }
        : { ...original, status: action === 'accept' ? 'accepted' : 'declined' }
      let rows = action === 'new' ? [] : [original]
      const calls = []
      const lost = new Error('response_lost')
      const supabase = {
        async rpc(name, payload) {
          calls.push({ name, payload })
          // The server committed once. Its second response returns the same row.
          if (calls.length === 1) {
            rows = action === 'counter'
              ? [{ ...original, status: 'countered' }, returned]
              : [returned]
            return { data: null, error: lost }
          }
          return { data: returned, error: null }
        },
        from(table) {
          assert.equal(table, 'offers')
          return {
            select() { return this },
            eq(column, value) {
              assert.equal(column, 'conversation_id')
              assert.equal(value, 'conversation')
              return this
            },
            async order() { return { data: structuredClone(rows), error: null } },
          }
        },
      }
      const offers = useRealOffers(supabase)
      const failures = [], reread = []
      const scope = {
        ...offers,
        rereadIfArchived: id => reread.push(id),
        sentProposal: () => null, forgetSentProposal() {}, showsSentProposal: () => false,
        conversationId: Vue.ref('conversation'),
        offerPriceInput: Vue.ref('25'),
        offerNoteInput: Vue.ref(''),
        offerSubmitting: Vue.ref(false),
        offerPendingSheet: Vue.shallowRef(null),
        offerSheet: Vue.ref({ open: true, mode: action, targetId: original.id }),
        meetupSheet: Vue.ref({ open: false }),
        threadEpoch: 1,
        isThreadEpochCurrent: epoch => epoch === 1,
        nextTick: callback => callback(),
        scrollToBottom() {},
        restoreComposerSheetFocus() {},
        captureException: error => failures.push(error),
        itemClosedUnderneath: () => false,
        refreshItemSnapshot() { assert.fail('a lost response is not a closed listing') },
        uni: { showToast() {} },
        friendlyErrorMessage: error => error.message,
        lang: Vue.ref('en'),
        t: key => key,
      }
      scope.closeOfferSheet = bind('closeOfferSheet', scope)
      scope.refreshSentProposal = bind('refreshSentProposal', scope)
      const submit = bind('submitOfferSheet', scope)
      const respond = bind('respondOffer', scope)
      const timeline = realTimeline({
        computed: Vue.computed, offers: offers.offers,
        messages: Vue.ref([]), meetups: Vue.ref([]),
        comparePostgresTimestamps: (left, right) => Date.parse(left) - Date.parse(right),
      })
      const send = action === 'new' || action === 'counter'
        ? () => submit()
        : () => respond(original, action)
      await send()
      assert.deepEqual(failures, [lost])
      assert.deepEqual(reread, [], 'nothing is known to be stored yet')
      assert.equal(scope.offerSheet.value.open, true)
      assert.equal(scope.offerSubmitting.value, false)
      // A realtime refresh may deliver the committed row before the retry.
      await offers.fetchOffers('conversation')
      await send()
      assert.equal(calls.length, 2)
      assert.deepEqual(calls[1], calls[0])
      assert.deepEqual(failures, [lost])
      assert.deepEqual(reread, ['conversation'])
      const cards = timeline.value.filter(entry => entry.kind === 'offer' && entry.offer.id === returned.id)
      assert.equal(cards.length, 1)
      assert.deepEqual({ ...cards[0].offer }, returned)
      assert.equal(timeline.value.length, action === 'counter' ? 2 : 1)
      if (action === 'new' || action === 'counter') {
        assert.equal(scope.offerSheet.value.open, false)
      }
      assert.equal(scope.offerSubmitting.value, false)
    })
  }
})

/*
 * An own offer or meetup takes the conversation out of the archive on the server. The list is told once the server has
 * stored it, also when the reader is in another chat by then, and never for a write whose fate is not known.
 */
test('an own offer or meetup that is stored has the list read again if the conversation was archived', async t => {
  const offer = { id: 'offer' }, meetup = { id: 'meetup' }
  for (const [label, name, args, mode] of [
    ['a new offer', 'submitOfferSheet', [], 'new'],
    ['a counter-offer', 'submitOfferSheet', [], 'counter'],
    ['an accepted offer', 'respondOffer', [offer, 'accept']],
    ['a declined offer', 'respondOffer', [offer, 'decline']],
    ['a new meetup', 'submitMeetupSheet', [], 'new'],
    ['another time for a proposed meetup', 'submitMeetupSheet', [], 'reschedule'],
    ['another time for an agreed meetup', 'submitMeetupSheet', [], 'reschedule-accepted'],
    ['an accepted meetup', 'respondMeetup', [meetup, 'accept']],
    ['a declined meetup', 'respondMeetup', [meetup, 'decline']],
  ]) {
    await t.test(label, async () => {
      for (const outcome of ['lost', 'stored', 'stored after the reader left']) {
        const reread = []
        let left = false, writes = 0
        const write = async () => {
          writes += 1
          if (outcome === 'lost') throw new Error('response_lost')
          if (outcome === 'stored after the reader left') {
            left = true
            scope.conversationId.value = 'another'
          }
        }
        const scope = {
          rereadIfArchived: id => reread.push(id),
          makeOffer: write, respondToOffer: write, proposeMeetup: write, respondToMeetup: write, rescheduleAccepted: write,
          fetchOffers: async () => {}, fetchMeetups: async () => {}, refreshSentProposal: async () => {},
          offers: Vue.ref([]), meetups: Vue.ref([]),
          sentProposal: () => null, forgetSentProposal() {}, showsSentProposal: () => false,
          conversationId: Vue.ref('conversation'),
          offerPriceInput: Vue.ref('25'), offerNoteInput: Vue.ref(''),
          offerSubmitting: Vue.ref(false), offerPendingSheet: Vue.shallowRef(null),
          offerSheet: Vue.ref({ open: true, mode, targetId: 'offer' }),
          meetupSpotInput: Vue.ref('Grainger'), meetupNoteInput: Vue.ref(''),
          meetupSubmitting: Vue.ref(false), meetupPendingSheet: Vue.shallowRef(null),
          meetupSheet: Vue.ref({ open: true, mode, targetId: 'meetup' }),
          meetupAtIso: () => '2099-01-01T18:00:00.000Z',
          closeOfferSheet() {}, closeMeetupSheet() {},
          threadEpoch: 1, isThreadEpochCurrent: () => !left,
          nextTick() {}, scrollToBottom() {}, captureException() {},
          itemClosedUnderneath: () => false, refreshItemSnapshot() {},
          uni: { showToast() {} }, friendlyErrorMessage: error => error.message, lang: Vue.ref('en'), t: key => key,
        }
        await bind(name, scope)(...args)
        assert.equal(writes, 1)
        assert.deepEqual(reread, outcome === 'lost' ? [] : ['conversation'], outcome)
      }
    })
  }
})
