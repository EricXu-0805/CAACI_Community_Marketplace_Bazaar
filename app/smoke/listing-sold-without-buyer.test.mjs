import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'

const source = path => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8')
const compile = input => ts.transpileModule(input, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
}).outputText
function load(path, imports = {}) {
  const module = { exports: {} }
  new Function('module', 'exports', 'require', compile(source(path)))(
    module, module.exports, spec => imports[spec] || {},
  )
  return module.exports
}
function block(input, startMarker, endMarker) {
  const start = input.indexOf(startMarker)
  const end = input.indexOf(endMarker, start + startMarker.length)
  assert.ok(start >= 0 && end > start, `missing block ${startMarker}`)
  return input.slice(start, end)
}
function bind(input, result, scope) {
  return new Function(...Object.keys(scope), `${compile(input)}\nreturn ${result}`)(...Object.values(scope))
}
function deferred() {
  let resolve
  const promise = new Promise(done => { resolve = done })
  return { promise, resolve }
}
const ref = value => ({ value })
const itemSource = source('composables/useItems.ts')
const saleSource = block(itemSource, '  async function fetchItemSaleCandidates(', '\n  async function removeOwnedItemImages(')
const saleFunctions = [...saleSource.matchAll(/(?:async )?function (\w+)\(/g)].map(match => match[1])
const mutation = load('api/mutationCommit.ts')
const messages = {
  en: load('composables/i18n/messages/en.ts').default,
  zh: load('composables/i18n/messages/zh.ts').default,
}
const diagnostics = []
const { friendlyErrorMessage } = load('utils/index.ts', {
  './suspension': load('utils/suspension.ts'),
  '../composables/i18n/messages': { messages },
  './sentry': { captureException: (...args) => diagnostics.push(args) },
})
const candidate = {
  offer_id: 'offer-1', conversation_id: 'conversation-1', counterparty_id: 'buyer',
  counterparty_name: 'Buyer', agreed_price: 15, accepted_at: '2026-12-22T18:00:00Z',
}

// The moment the server recorded a sale, as it sends it: a Date would drop the last three digits.
const SALE = '2026-12-31T08:00:00.123456+00:00', LATER_SALE = '2026-12-31T09:30:00.654321+00:00'

function fixture(which, {
  error = null, candidates = [], response, late, lang = 'en', status = 'active', rereadOk = true, undoable = true, askError = null,
} = {}) {
  const account = load('composables/accountScope.ts')
  const { createAccountPageScope } = load('composables/accountPageScope.ts', { './accountScope': account })
  account.transitionAccount('seller')
  const row = { id: 'item-1', user_id: 'seller', status }
  const item = ref({ ...row }), myItems = ref([{ ...row }]), homeItems = ref([{ ...row }])
  const currentUser = ref({ id: 'seller' })
  const calls = [], modals = [], sheets = [], toasts = [], reports = [], reads = [], invalidations = []
  let candidateRows = candidates
  // What the server holds: the sale on record, and why it cannot be taken back, if it cannot.
  // An undo waits for `gates[n].asked` before the server looks at it, and its answer for `gates[n].answered`.
  // `response` is waited for before the server looks at a sale, `late` before its answer goes out.
  const server = { sale: status === 'sold' ? SALE : '', offer: null, refusal: undoable ? '' : 'sale_undo_expired', loseAnswer: false, removed: false, gates: [] }
  const kept = new Map([['rating:item-1', { text: 'Half a rating', stars: 4 }]])
  let restricted = false
  const scope = {
    ...account, ...mutation, item, myItems, homeItems, currentUser,
    items: homeItems,
    saleRequests: new Map(),
    detailLoadEpoch: 1,
    saleEpoch: 1,
    undoableSale: ref(''),
    canRate: ref(true),
    alreadyRated: ref(false),
    showRating: ref(false),
    ratingTargetId: ref('buyer'),
    ratingTargetName: ref('Buyer'),
    getEligibility: async () => ({ eligible: false, ratee_id: null, ratee_nickname: null, already_rated: false }),
    awaitAuthReady: async () => {},
    stopIfRestricted: () => restricted,
    writeKept: (token, id, input) => {
      if (account.isAccountRequestCurrent(token) && input === null) kept.delete(id)
    },
    lang: ref(lang),
    t: key => {
      assert.ok(key in messages[lang], `missing translation ${key}`)
      return key
    },
    formatPrice: value => String(value),
    friendlyErrorMessage,
    invalidateMyItems: () => invalidations.push(account.getActiveAccountId()),
    supabase: {
      async rpc(name, args) {
        calls.push({ name, args })
        if (name === 'get_item_sale_candidates') return { data: candidateRows, error: null }
        if (name === 'undoable_item_sale') {
          return askError ? { data: null, error: askError }
            : { data: row.status === 'sold' && !server.refusal ? server.sale : null, error: null }
        }
        if (response) await response(name)
        if (name === 'undo_item_sale') {
          const gate = server.gates.shift()
          await gate?.asked
          if (row.status === 'sold') {
            const refusal = server.sale !== args.confirmed_at_in ? 'sale_undo_changed' : server.refusal
            if (refusal) return { data: null, error: { code: refusal === 'sale_undo_changed' ? 'P0001' : '55000', message: refusal } }
            row.status = 'active'
            server.sale = ''
          }
          const answer = { ...row }
          await gate?.answered
          return server.loseAnswer ? { data: null, error: { message: 'TypeError: Load failed' } } : { data: answer, error: null }
        }
        if (error && name === 'mark_item_sold_without_buyer') {
          if (error.message === 'accepted_offer_exists') {
            candidateRows = [candidate, { ...candidate, offer_id: 'offer-2', counterparty_id: 'buyer-2' }]
          }
          return { data: null, error }
        }
        assert.ok(name === 'mark_item_sold' || name === 'mark_item_sold_without_buyer')
        const offer = args.p_offer_id ?? null
        if (row.status !== 'sold') Object.assign(server, { sale: LATER_SALE, offer })
        else if (server.offer !== offer) return { data: null, error: { code: '55000', message: 'sale_already_attributed' } }
        row.status = 'sold'
        const answer = { ...row }
        await late?.(name)
        return { data: answer, error: null }
      },
    },
    async fetchItem(id, options) {
      reads.push({ id, options })
      return { ...row }
    },
    async loadMine(uid, options) {
      reads.push({ uid, options })
      if (rereadOk) myItems.value = server.removed ? [] : [{ ...row }]
      return { itemsOk: rereadOk, savedOk: true }
    },
    captureException: (error, { tags }) => reports.push([tags.source, error]),
    uni: {
      showModal: options => modals.push(options),
      showActionSheet: options => sheets.push(options),
      showToast: options => toasts.push(options),
      switchTab: options => calls.push({ name: 'switchTab', args: options }),
    },
  }
  scope.accountChangedError = bind(
    block(itemSource, 'function accountChangedError(', '\nfunction assertAccountCurrent('),
    'accountChangedError', scope,
  )
  Object.assign(scope, bind(saleSource, `{ ${saleFunctions.join(', ')} }`, scope))
  scope.profileActionScope = createAccountPageScope(() => {})
  const actionRequest = scope.profileActionScope.begin('seller')
  scope.beginOwnedItemAction = () => scope.profileActionScope.begin(currentUser.value.id)
  const page = source(`pages/${which}/index.vue`)
  // `unlock` lets a second undo be sent while one is out, which neither the page nor the order of the requests does.
  const pageFunctions = input => bind(
    input, `{ ${[...input.matchAll(/^(?:async )?function (\w+)\(/gm)].map(match => match[1]).join(', ')}, unlock: () => { undoing = null; saleRequests.clear() } }`, scope,
  )
  const handlers = pageFunctions((which === 'detail'
    ? [['function applyRatingEligibility(', '\n/*'], ['function reportActionFailure(', '\nfunction previewImage(']]
    : [['function reportOwnerActionFailure(', '\nconst { isDark }'], ['function onCardLongPress(', '\nonPullDownRefresh('],
        ['async function markAsSold(', '\nfunction onDeleteItem(']]
  ).map(markers => block(page, ...markers)).join('\n'))
  const handler = which === 'detail' ? handlers.onMarkSold : handlers.markAsSold
  const token = account.captureAccountRequest('seller')
  return {
    which, scope, row, server, kept, calls, modals, sheets, toasts, reports, reads, invalidations,
    start: () => handler(row.id, actionRequest),
    // What the owner does to a listing the page shows as sold: the bar's button, or a long press on the card.
    undo: async () => {
      if (which === 'detail') {
        if (!scope.undoableSale.value) await handlers.loadUndoEntry(row.id, token, () => true)
        await handlers.onUndoSold()
      } else {
        handlers.onCardLongPress(scope.myItems.value[0])
        await settled()
      }
    },
    openMenu: item => handlers.onCardLongPress?.(item),
    shown: () => (which === 'detail' ? item.value : myItems.value[0])?.status,
    restrict: () => { restricted = true },
    unlock: handlers.unlock,
    writes: () => calls.filter(call => call.name.startsWith('mark_item_sold')),
    undos: () => calls.filter(call => call.name === 'undo_item_sale'),
    // Every sale and every undo that was sent, in order.
    sent: () => calls.map(call => call.name).filter(name => /^(mark_item_sold|undo_item_sale)/.test(name)),
    signOutAndIn: () => {
      account.transitionAccount(null)
      account.transitionAccount('seller')
    },
    switchAccount: () => {
      account.transitionAccount('next-seller')
      currentUser.value = { id: 'next-seller' }
      const next = { id: row.id, user_id: 'next-seller', status: 'active' }
      item.value = { ...next }
      myItems.value = [{ ...next }]
      homeItems.value = [{ ...next }]
    },
  }
}

// Every continuation queued so far has run once this resolves.
const settled = () => new Promise(resolve => setImmediate(resolve))

/* Mark Sold as the page offers it: the bar's button, or the card's menu, where every press is an action of its own. */
async function pressSold(f) {
  if (f.which === 'detail') await f.start()
  else {
    f.openMenu(f.scope.myItems.value[0])
    const menu = f.sheets.at(-1)
    menu.success({ tapIndex: menu.itemList.indexOf('profile.markSold') })
  }
  await settled()
}

async function undoDialog(f) {
  await f.undo()
  const modal = f.modals.at(-1)
  assert.ok(modal, 'a sale that can be taken back must be put to the owner first')
  assert.deepEqual([modal.title, modal.content, modal.confirmText],
    ['profile.undoSoldTitle', 'profile.undoSoldHint', 'profile.undoSoldConfirm'])
  return modal
}

async function confirmation(f) {
  await f.start()
  const modal = f.modals.at(-1)
  assert.ok(modal, 'an owner action must show a dialog')
  assert.notEqual(modal.showCancel, false, 'no candidates must offer a cancellable sale confirmation')
  assert.equal(modal.title, 'profile.markSoldTitle')
  assert.equal(modal.confirmText, 'profile.markSoldConfirm')
  return modal
}

for (const which of ['detail', 'profile']) {
  for (const status of ['active', 'reserved']) {
    test(`${which}: no candidates confirms a ${status} item without a buyer`, async () => {
      const f = fixture(which, { status })
      const modal = await confirmation(f)
      assert.equal(modal.content, 'profile.markSoldWithoutBuyerHint')
      assert.equal(f.writes().length, 0)
      await modal.success({ confirm: true })
      assert.deepEqual(f.writes(), [{
        name: 'mark_item_sold_without_buyer',
        args: { p_item_id: 'item-1', expected_user_id_in: 'seller' },
      }])
      assert.equal(f.scope.item.value.status === 'sold' || f.scope.myItems.value[0].status === 'sold', true)
      assert.deepEqual(f.scope.homeItems.value, [])
      assert.deepEqual(f.invalidations, ['seller'])
      assert.equal(f.toasts.at(-1)?.icon, 'success')
      assert.deepEqual(f.reports, [])
    })
  }

  test(`${which}: cancelling no-buyer confirmation sends no mutation`, async () => {
    const f = fixture(which)
    const modal = await confirmation(f)
    await modal.success({ confirm: false, cancel: true })
    assert.deepEqual(f.writes(), [])
    assert.equal(f.row.status, 'active')
    assert.deepEqual(f.toasts, [])
  })

  test(`${which}: missing RPC falls back to the existing offer-required dialog`, async () => {
    const f = fixture(which, { error: { code: 'PGRST202', message: 'missing function' } })
    const modal = await confirmation(f)
    await modal.success({ confirm: true })
    assert.equal(f.modals.length, 2)
    assert.equal(f.modals[1].title, 'profile.saleOfferRequiredTitle')
    assert.equal(f.modals[1].content, 'profile.saleOfferRequired')
    assert.equal(f.modals[1].showCancel, false)
    assert.equal(f.writes().length, 1)
    assert.equal(f.row.status, 'active')
    assert.deepEqual(f.invalidations, [])
  })

  test(`${which}: a newly accepted offer is refetched and selected through the existing flow`, async () => {
    const f = fixture(which, { error: { code: '55000', message: 'accepted_offer_exists' } })
    const modal = await confirmation(f)
    await modal.success({ confirm: true })
    assert.equal(f.calls.filter(call => call.name === 'get_item_sale_candidates').length, 2)
    assert.equal(f.sheets.length, 1)
    assert.equal(f.sheets[0].itemList.length, 2)
    f.sheets[0].success({ tapIndex: 1 })
    await f.modals.at(-1).success({ confirm: true })
    assert.deepEqual(f.writes().map(call => call.name), ['mark_item_sold_without_buyer', 'mark_item_sold'])
    assert.deepEqual(f.writes()[1].args, {
      p_item_id: 'item-1', p_offer_id: 'offer-2', expected_user_id_in: 'seller',
    })
    assert.equal(f.row.status, 'sold')
    assert.deepEqual(f.reports, [])
  })

  test(`${which}: pressed and confirmed twice, one sale request goes out, so none is left to be served after the undo`, { timeout: 3000 }, async () => {
    const served = deferred()
    const f = fixture(which, { response: name => (name === 'undo_item_sale' ? null : served.promise) })
    const confirmed = []
    for (const press of [1, 2]) {
      await pressSold(f)
      assert.equal(f.modals.length, press)
      confirmed.push(f.modals.at(-1).success({ confirm: true }))
      await settled()
    }
    served.resolve()
    await Promise.all(confirmed)
    await settled()
    assert.deepEqual([f.row.status, f.shown()], ['sold', 'sold'])
    await (await undoDialog(f)).success({ confirm: true })
    await settled()
    assert.deepEqual([f.row.status, f.shown()], ['active', 'active'])
    assert.deepEqual(f.sent(), ['mark_item_sold_without_buyer', 'undo_item_sale'])
    assert.deepEqual(f.toasts.map(toast => toast.title), ['profile.markedSold', 'profile.soldUndone'])
    assert.deepEqual(f.reports, [])
  })

  for (const lost of ['before it got there', 'after it was recorded']) {
    test(`${which}: pressed and confirmed twice, the first one lost ${lost}: the second asks the server itself`, { timeout: 3000 }, async () => {
      const served = deferred(), failure = new TypeError('Load failed')
      const f = fixture(which, {
        response: async () => {
          if (f.writes().length > 1) return
          await served.promise
          if (lost === 'before it got there') throw failure
        },
        late: async () => { if (f.writes().length === 1) throw failure },
      })
      const confirmed = []
      for (let press = 0; press < 2; press += 1) {
        await pressSold(f)
        confirmed.push(f.modals.at(-1).success({ confirm: true }))
      }
      await settled()
      assert.equal(f.sent().length, 1, 'one request at a time')
      served.resolve()
      await Promise.all(confirmed)
      await settled()
      assert.deepEqual([f.row.status, f.shown(), f.sent().length], ['sold', 'sold', 2])
      assert.equal(f.toasts.at(-1).title, 'profile.markedSold')
    })
  }

  test(`${which}: a sale whose answer is late can be taken back and made again`, { timeout: 3000 }, async () => {
    const answers = [deferred(), deferred()]
    answers[1].resolve()
    const f = fixture(which, { late: () => answers[f.writes().length - 1].promise })
    await pressSold(f)
    const first = f.modals.at(-1).success({ confirm: true })
    // The server has recorded it; the next press finds that out.
    await pressSold(f)
    assert.deepEqual([f.row.status, f.shown(), f.modals.length], ['sold', 'sold', 1])
    const undone = (await undoDialog(f)).success({ confirm: true })
    await settled()
    assert.deepEqual(f.undos(), [], 'the undo waits for that answer')
    answers[0].resolve()
    await Promise.all([first, undone])
    await settled()
    assert.deepEqual([f.row.status, f.shown()], ['active', 'active'])
    await pressSold(f)
    await f.modals.at(-1).success({ confirm: true })
    await settled()
    assert.deepEqual([f.row.status, f.shown()], ['sold', 'sold'])
    assert.deepEqual(f.sent(), ['mark_item_sold_without_buyer', 'undo_item_sale', 'mark_item_sold_without_buyer'])
    assert.deepEqual(f.toasts.map(toast => toast.title), ['profile.markedSold', 'profile.soldUndone', 'profile.markedSold'])
    assert.deepEqual(f.reports, [])
  })

  for (const [first, told] of [
    ['goes through', 'error.sale_already_attributed'],
    ['goes through but its answer is lost', 'error.sale_already_attributed'],
    ['never gets there', 'profile.markedSold'],
  ]) {
    test(`${which}: another buyer chosen while the first sale is on its way, which ${first}: the seller hears what is on record`, { timeout: 3000 }, async () => {
      const served = deferred(), lost = new TypeError('Load failed')
      const fail = when => async () => {
        if (f.writes().length === 1) await served.promise
        if (f.writes().length === 1 && first === when) throw lost
      }
      const f = fixture(which, {
        candidates: [candidate, { ...candidate, offer_id: 'offer-2', counterparty_id: 'buyer-2' }],
        response: fail('never gets there'), late: fail('goes through but its answer is lost'),
      })
      const sales = []
      for (const tapIndex of [0, 1]) {
        await pressSold(f)
        f.sheets.at(-1).success({ tapIndex })
        sales.push(f.modals.at(-1).success({ confirm: true }))
      }
      await settled()
      assert.deepEqual(f.toasts, [])
      served.resolve()
      await Promise.all(sales)
      await settled()
      assert.deepEqual(f.writes().map(call => call.args.p_offer_id), ['offer-1', 'offer-2'])
      assert.equal(f.server.offer, first === 'never gets there' ? 'offer-2' : 'offer-1')
      assert.equal(f.row.status, 'sold')
      assert.equal(f.shown(), 'sold')
      if (which === 'detail') assert.equal(f.scope.undoableSale.value, f.server.sale, 'and it can be taken back')
      assert.equal(f.toasts.at(-1).title, messages.en[told] && told.startsWith('error.') ? messages.en[told] : told)
    })
  }

  test(`${which}: signed out and in again while a sale is on its way, the next press hears from the server itself`, { timeout: 3000 }, async () => {
    const served = deferred()
    const f = fixture(which, { response: () => (f.writes().length === 1 ? served.promise : null) })
    await pressSold(f)
    const first = f.modals.at(-1).success({ confirm: true })
    await settled()
    f.signOutAndIn()
    await pressSold(f)
    assert.equal(f.modals.length, 2)
    const second = f.modals.at(-1).success({ confirm: true })
    await settled()
    assert.equal(f.sent().length, 1)
    served.resolve()
    await Promise.all([first, second])
    await settled()
    assert.deepEqual([f.row.status, f.shown(), f.sent().length], ['sold', 'sold', 2])
    assert.deepEqual(f.toasts.map(toast => toast.title), ['profile.markedSold'])
    assert.deepEqual(f.reports, [])
  })

  test(`${which}: a sale still waiting for its turn when the account changes is not sent`, { timeout: 3000 }, async () => {
    const served = deferred()
    const f = fixture(which, { response: () => served.promise })
    const confirmed = []
    for (const press of [1, 2]) {
      await pressSold(f)
      assert.equal(f.modals.length, press)
      confirmed.push(f.modals.at(-1).success({ confirm: true }))
    }
    await settled()
    f.switchAccount()
    served.resolve()
    await Promise.all(confirmed)
    await settled()
    assert.equal(f.sent().length, 1)
    assert.deepEqual([f.shown(), f.toasts, f.reports], ['active', [], []])
  })

  test(`${which}: an account switch before confirmation sends no mutation`, async () => {
    const f = fixture(which)
    const modal = await confirmation(f)
    f.switchAccount()
    await modal.success({ confirm: true })
    assert.deepEqual(f.writes(), [])
    assert.deepEqual(f.toasts, [])
    assert.deepEqual(f.invalidations, [])
  })

  for (const error of [null, { code: 'PGRST202' }, { code: '55000', message: 'accepted_offer_exists' }]) {
    test(`${which}: a late ${error?.code || 'success'} stays with the original account`, { timeout: 3000 }, async () => {
      const entered = deferred(), release = deferred()
      const f = fixture(which, { error, response: () => {
        entered.resolve()
        return release.promise
      } })
      const modal = await confirmation(f)
      const completion = modal.success({ confirm: true })
      await entered.promise
      f.switchAccount()
      const expected = [{ id: 'item-1', user_id: 'next-seller', status: 'active' }]
      const readsBefore = f.reads.length
      release.resolve()
      await completion
      assert.equal(f.writes()[0].args.expected_user_id_in, 'seller')
      assert.deepEqual(f.scope.homeItems.value, expected)
      assert.deepEqual(f.scope.myItems.value, expected)
      assert.deepEqual(f.scope.item.value, expected[0])
      assert.equal(f.reads.length, readsBefore)
      assert.equal(f.modals.length, 1)
      assert.deepEqual(f.toasts, [])
      assert.deepEqual(f.reports, [])
      assert.deepEqual(f.invalidations, [])
    })
  }

  test(`${which}: rereading a completed sale does not offer another mutation`, async () => {
    const f = fixture(which, { status: 'sold' })
    await f.start()
    assert.deepEqual(f.modals, [])
    assert.deepEqual(f.writes(), [])
    assert.equal(f.toasts.at(-1)?.icon, 'success')
  })

  test(`${which}: an existing accepted offer keeps its attributed sale path`, async () => {
    const f = fixture(which, { candidates: [candidate] })
    const modal = await confirmation(f)
    await modal.success({ confirm: true })
    assert.deepEqual(f.writes(), [{
      name: 'mark_item_sold',
      args: { p_item_id: 'item-1', p_offer_id: candidate.offer_id, expected_user_id_in: 'seller' },
    }])
  })
}

for (const which of ['detail', 'profile']) {
  test(`${which}: taking a sale back sends the server's own moment once and shows the listing on sale`, async () => {
    const f = fixture(which, { status: 'sold' })
    const modal = await undoDialog(f)
    assert.deepEqual(f.undos(), [], 'nothing is sent before the owner confirms')
    await modal.success({ confirm: true })
    await settled()
    assert.deepEqual(f.undos(), [{
      name: 'undo_item_sale',
      args: { p_item_id: 'item-1', confirmed_at_in: SALE, expected_user_id_in: 'seller' },
    }])
    assert.equal(f.row.status, 'active')
    assert.equal(f.shown(), 'active')
    assert.deepEqual(f.toasts, [{ title: 'profile.soldUndone', icon: 'success' }])
    assert.equal(f.kept.size, 0, 'a rating half written belonged to the sale that is gone')
    assert.deepEqual(f.invalidations, ['seller'])
    assert.deepEqual(f.reports, [])
    if (which === 'detail') {
      assert.equal(f.scope.undoableSale.value, '')
      assert.equal(f.scope.canRate.value, false)
      assert.equal(f.scope.ratingTargetId.value, '')
    }
  })

  test(`${which}: cancelling the undo sends nothing`, async () => {
    const f = fixture(which, { status: 'sold' })
    const modal = await undoDialog(f)
    await modal.success({ confirm: false, cancel: true })
    await settled()
    assert.deepEqual(f.undos(), [])
    assert.equal(f.row.status, 'sold')
    assert.deepEqual(f.toasts, [])
    assert.equal(f.kept.size, 1)
  })

  for (const lang of ['en', 'zh']) {
    for (const refusal of ['sale_undo_expired', 'sale_undo_rated']) {
      test(`${which}: ${refusal} is said in ${lang} and the listing stays sold`, async () => {
        const f = fixture(which, { status: 'sold', lang })
        const modal = await undoDialog(f)
        f.server.refusal = refusal
        await modal.success({ confirm: true })
        await settled()
        assert.equal(f.undos().length, 1)
        assert.deepEqual(f.toasts.map(toast => toast.title), [messages[lang][`error.${refusal}`]])
        assert.deepEqual(f.reports, [[`${which}.undo_item_sale`, { code: '55000', message: refusal }]])
        assert.equal(f.shown(), 'sold')
        assert.equal(f.kept.size, 1)
        if (which === 'detail') assert.equal(f.scope.undoableSale.value, '', 'the button would only be refused again')
      })
    }

    test(`${which}: an old dialog never takes back a later sale (${lang})`, async () => {
      const f = fixture(which, { status: 'sold', lang })
      const modal = await undoDialog(f)
      // Meanwhile the listing was taken back and sold again, in another tab.
      f.server.sale = LATER_SALE
      await modal.success({ confirm: true })
      await settled()
      assert.deepEqual(f.undos().map(call => call.args.confirmed_at_in), [SALE])
      assert.deepEqual([f.row.status, f.server.sale], ['sold', LATER_SALE])
      assert.deepEqual(f.toasts.map(toast => toast.title), [messages[lang]['error.sale_undo_changed']])
      assert.deepEqual(f.reports, [[`${which}.undo_item_sale`, { code: 'P0001', message: 'sale_undo_changed' }]])
      // The page looks again, so what is offered next is the sale that stands.
      if (which === 'detail') assert.equal(f.scope.undoableSale.value, LATER_SALE)
      else assert.deepEqual(f.reads.map(read => read.options?.forceItems), [true])
      await (await undoDialog(f)).success({ confirm: true })
      await settled()
      assert.deepEqual(f.undos().map(call => call.args.confirmed_at_in), [SALE, LATER_SALE])
      assert.equal(f.row.status, 'active')
    })
  }

  test(`${which}: a second try after a lost answer ends on sale and refuses nothing`, async () => {
    const f = fixture(which, { status: 'sold' })
    f.server.loseAnswer = true
    await (await undoDialog(f)).success({ confirm: true })
    await settled()
    assert.equal(f.row.status, 'active', 'the first try went through')
    assert.equal(f.shown(), 'sold', 'and the page was never told')
    f.server.loseAnswer = false
    f.toasts.length = 0
    if (which === 'detail') {
      await (await undoDialog(f)).success({ confirm: true })
    } else {
      await f.undo()
      assert.equal(f.modals.length, 1, 'there is no sale left to ask about')
    }
    await settled()
    assert.equal(f.shown(), 'active')
    assert.deepEqual(f.toasts, [{ title: 'profile.soldUndone', icon: 'success' }])
    assert.equal(f.kept.size, 0)
  })

  test(`${which}: a restricted account is stopped before anything is asked`, async () => {
    const f = fixture(which, { status: 'sold' })
    f.scope.undoableSale.value = SALE
    f.restrict()
    await f.undo()
    assert.deepEqual(f.modals, [])
    assert.deepEqual(f.calls, [])
    assert.deepEqual(f.toasts, [])
  })

  for (const [why, options] of [
    ['a sale that can no longer be taken back', { undoable: false }],
    ['a server without the function', { askError: { code: 'PGRST202', message: 'missing function' } }],
  ]) {
    test(`${which}: ${why} opens no dialog`, async () => {
      const f = fixture(which, { status: 'sold', ...options })
      await f.undo()
      await settled()
      assert.deepEqual(f.calls.map(call => call.name), ['undoable_item_sale'])
      assert.deepEqual(f.modals, [])
      assert.equal(f.kept.size, 1)
      if (which === 'detail') assert.equal(f.scope.undoableSale.value, '')
      assert.deepEqual(f.reports, [])
      assert.deepEqual(f.toasts.map(toast => toast.title), which === 'detail' ? [] : ['profile.soldItemProtected'])
    })
  }

  test(`${which}: an account switch before the undo is confirmed sends nothing`, async () => {
    const f = fixture(which, { status: 'sold' })
    const modal = await undoDialog(f)
    f.switchAccount()
    await modal.success({ confirm: true })
    await settled()
    assert.deepEqual(f.undos(), [])
    assert.deepEqual(f.toasts, [])
  })

  test(`${which}: an undo that answers late stays with the account that asked`, { timeout: 3000 }, async () => {
    const entered = deferred(), release = deferred()
    const f = fixture(which, { status: 'sold', response: () => {
      entered.resolve()
      return release.promise
    } })
    const completion = (await undoDialog(f)).success({ confirm: true })
    await entered.promise
    f.switchAccount()
    const readsBefore = f.reads.length
    release.resolve()
    await completion
    await settled()
    assert.equal(f.undos()[0].args.expected_user_id_in, 'seller')
    assert.equal(f.reads.length, readsBefore)
    assert.deepEqual(f.toasts, [])
    assert.deepEqual(f.reports, [])
    assert.deepEqual(f.invalidations, [])
    assert.equal(f.kept.size, 1, 'the next account\'s kept input is not this answer\'s to clear')
  })

  test(`${which}: while an undo is on its way another press asks nothing and sends nothing`, { timeout: 3000 }, async () => {
    const asked = deferred()
    const f = fixture(which, { status: 'sold' })
    f.server.gates = [{ asked: asked.promise }]
    // Two dialogs can be open at once in the Mini Program. Both are confirmed.
    const dialogs = [await undoDialog(f), await undoDialog(f)]
    const confirmed = dialogs.map(dialog => dialog.success({ confirm: true }))
    await settled()
    assert.deepEqual(f.undos().map(call => call.args.confirmed_at_in), [SALE])
    const calls = f.calls.length
    await f.undo()
    // Whatever is begun from the menu of another card would end the undo's action, and its answer would go unheard.
    f.openMenu({ id: 'item-2', user_id: 'seller', status: 'active' })
    await settled()
    assert.deepEqual([f.modals.length, f.sheets.length, f.calls.length], [2, 0, calls])

    asked.resolve()
    await Promise.all(confirmed)
    await settled()
    assert.equal(f.shown(), 'active', 'the first press is not forgotten over the second')
    assert.deepEqual(f.toasts, [{ title: 'profile.soldUndone', icon: 'success' }])
    assert.equal(f.undos().length, 1)

    // The listing is sold again. That sale can be taken back like the first one.
    f.row.status = 'sold'
    f.server.sale = LATER_SALE
    f.scope.item.value = { ...f.row }
    f.scope.myItems.value = [{ ...f.row }]
    await (await undoDialog(f)).success({ confirm: true })
    await settled()
    assert.deepEqual(f.undos().map(call => call.args.confirmed_at_in), [SALE, LATER_SALE])
    assert.equal(f.shown(), 'active')
  })

  const NEXT_WORDS = { text: 'About the next buyer', stars: 5, rateeId: 'buyer-2' }
  const picture = f => ({
    shown: f.shown(), undo: f.scope.undoableSale.value, kept: [...f.kept.values()], toasts: f.toasts.length, reads: f.reads.length, reports: f.reports,
  })

  test(`${which}: a second undo of the first sale leaves the next one and its rating alone`, { timeout: 3000 }, async () => {
    const asked = deferred(), answered = deferred()
    const f = fixture(which, { status: 'sold' })
    f.server.gates = [{ asked: asked.promise }, { asked: asked.promise, answered: answered.promise }]
    const first = (await undoDialog(f)).success({ confirm: true })
    f.unlock()
    const second = (await undoDialog(f)).success({ confirm: true })
    await settled()
    assert.deepEqual(f.undos().map(call => call.args.confirmed_at_in), [SALE, SALE])
    // Both reach the server, and the second finds the listing on sale already. Only the first answer arrives.
    asked.resolve()
    await first
    await settled()
    assert.equal(f.row.status, 'active')

    f.unlock()
    if (which === 'detail') await (await confirmation(f)).success({ confirm: true })
    else {
      // To sell it again the seller presses its card or leaves for its page, and either ends the action under way.
      f.scope.beginOwnedItemAction()
      f.row.status = 'sold'
      f.server.sale = LATER_SALE
    }
    await settled()
    f.kept.set('rating:item-1', NEXT_WORDS)
    const before = picture(f)
    assert.deepEqual([before.shown, before.reports], ['sold', []])

    answered.resolve()
    await second
    await settled()
    assert.deepEqual(picture(f), before)
  })

  test(`${which}: an undo that answers after the page was left changes nothing`, { timeout: 3000 }, async () => {
    const answered = deferred()
    const f = fixture(which, { status: 'sold' })
    f.server.gates = [{ answered: answered.promise }]
    const completion = (await undoDialog(f)).success({ confirm: true })
    await settled()
    assert.equal(f.row.status, 'active', 'the server has taken the sale back')
    if (which === 'detail') f.scope.item.value = { id: 'item-2', user_id: 'seller', status: 'sold' }
    else f.scope.profileActionScope.invalidate()
    // The seller has opened the listing anew, sold it to somebody else and begun to rate that buyer.
    f.kept.set('rating:item-1', NEXT_WORDS)
    const before = picture(f)
    assert.deepEqual([before.shown, before.toasts, before.reports], ['sold', 0, []])
    answered.resolve()
    await completion
    await settled()
    assert.deepEqual(picture(f), before)
  })
}

test('profile: the undo of one account holds up no other that signs in meanwhile, and does not open its menus early', { timeout: 3000 }, async () => {
  const first = deferred(), second = deferred()
  const f = fixture('profile', { status: 'sold' })
  f.server.gates = [{ asked: first.promise }, { asked: second.promise }]
  const firstUndo = (await undoDialog(f)).success({ confirm: true })
  await settled()
  f.switchAccount()
  const onSale = f.scope.myItems.value[0]
  f.openMenu(onSale)
  assert.equal(f.sheets.length, 1)

  // This account takes a sale of its own back. Then the first account's undo is answered.
  f.scope.myItems.value = [{ ...onSale, status: 'sold' }]
  const secondUndo = (await undoDialog(f)).success({ confirm: true })
  await settled()
  assert.equal(f.undos().length, 2)
  first.resolve()
  await firstUndo
  f.openMenu(onSale)
  assert.equal(f.sheets.length, 1, 'its own undo is still on its way')

  second.resolve()
  await secondUndo
  f.openMenu(onSale)
  assert.equal(f.sheets.length, 2)
})

test('profile: an account that comes back and undoes again waits for that answer, not for its older one', { timeout: 3000 }, async () => {
  const older = deferred(), other = deferred(), newer = deferred()
  const f = fixture('profile', { status: 'sold' })
  f.server.gates = [{ asked: older.promise }, { asked: other.promise }, { answered: newer.promise }]
  const sold = f.scope.myItems.value
  const first = (await undoDialog(f)).success({ confirm: true })
  await settled()
  f.switchAccount()
  f.scope.myItems.value = [{ ...f.scope.myItems.value[0], status: 'sold' }]
  const between = (await undoDialog(f)).success({ confirm: true })
  await settled()
  f.scope.transitionAccount('seller')
  f.scope.currentUser.value = { id: 'seller' }
  f.scope.myItems.value = sold
  const again = (await undoDialog(f)).success({ confirm: true })
  await settled()
  assert.equal(f.undos().length, 2, 'the same account and listing: one after the other')

  older.resolve()
  await first
  await settled()
  assert.equal(f.undos().length, 3)
  const onSale = { id: 'item-2', user_id: 'seller', status: 'active' }
  f.openMenu(onSale)
  assert.equal(f.sheets.length, 0, 'the undo sent last is still on its way')
  other.resolve()
  await between
  f.openMenu(onSale)
  assert.equal(f.sheets.length, 0)
  newer.resolve()
  await again
  assert.equal(f.shown(), 'active')
  assert.deepEqual(f.toasts, [{ title: 'profile.soldUndone', icon: 'success' }])
  f.openMenu(onSale)
  assert.equal(f.sheets.length, 1)
})

test('profile: a sold card of a listing that was removed since is not called back on sale', async () => {
  const f = fixture('profile', { status: 'sold' })
  f.row.status = 'deleted'
  f.server.removed = true
  await f.undo()
  await settled()
  assert.deepEqual(f.reads.map(read => read.options?.forceItems), [true], 'the list was read again')
  assert.deepEqual(f.scope.myItems.value, [])
  assert.deepEqual(f.toasts, [])
  assert.deepEqual(f.modals, [])
  assert.equal(f.kept.size, 0)
})

for (const status of ['active', 'reserved']) {
  test(`profile: a sold card of a listing that is ${status} by now says it is back on sale`, async () => {
    const f = fixture('profile', { status: 'sold' })
    f.row.status = status
    await f.undo()
    await settled()
    assert.equal(f.shown(), status)
    assert.deepEqual(f.toasts, [{ title: 'profile.soldUndone', icon: 'success' }])
    assert.equal(f.kept.size, 0)
    assert.deepEqual(f.undos(), [])
  })
}

test('profile: a question that fails is said, and a list that cannot be read is left to its own message', async () => {
  const askError = { code: '42501', message: 'permission denied for function undoable_item_sale' }
  const failed = fixture('profile', { status: 'sold', askError })
  await failed.undo()
  await settled()
  assert.deepEqual(failed.modals, [])
  assert.deepEqual(failed.reads, [])
  assert.equal(failed.toasts.length, 1)
  assert.notEqual(failed.toasts[0].icon, 'success')
  assert.deepEqual(failed.reports, [['profile.undo_item_sale', askError]])

  const unread = fixture('profile', { status: 'sold', undoable: false, rereadOk: false })
  await unread.undo()
  await settled()
  assert.equal(unread.reads.length, 1)
  assert.deepEqual(unread.toasts, [])
  assert.equal(unread.kept.size, 1)

  // Taken back, and then the list cannot be read: the card still says sold, so nothing on the page says otherwise.
  const taken = fixture('profile', { status: 'sold', rereadOk: false })
  await (await undoDialog(taken)).success({ confirm: true })
  await settled()
  assert.equal(taken.row.status, 'active')
  assert.equal(taken.reads.length, 1)
  assert.deepEqual(taken.toasts, [])
  assert.deepEqual(taken.reports, [])
  assert.equal(taken.kept.size, 0)
})

for (const lang of ['en', 'zh']) {
  test(`sale errors have explicit friendly mappings in ${lang}`, () => {
    for (const message of [
      'accepted_offer_exists', 'sale_already_attributed',
      'sale_undo_expired', 'sale_undo_rated', 'sale_undo_changed',
    ]) {
      diagnostics.length = 0
      const result = friendlyErrorMessage({ code: '55000', message }, lang)
      assert.ok(result.length > 0)
      assert.notEqual(result, message)
      assert.deepEqual(diagnostics, [], `${message} must not reach the unmapped-sentinel reporter`)
    }
    // The database refuses a rating on a sale taken back with 42501, whose own sentence is about missing permission.
    diagnostics.length = 0
    const refused = friendlyErrorMessage({ code: '42501', message: 'rating_not_permitted' }, lang)
    assert.notEqual(refused, friendlyErrorMessage({ code: '42501', message: 'permission denied' }, lang))
    assert.equal(refused, messages[lang]['error.rating_not_permitted'])
  })
}

test('profile: a failed reread opens no sale confirmation', async () => {
  const f = fixture('profile', { rereadOk: false })
  await f.start()
  assert.deepEqual(f.modals, [])
  assert.deepEqual(f.writes(), [])
})

test('chat: of the reads of the listing the one asked for last counts, and none from before it was sold there', async () => {
  const thread = source('components/ChatThread.vue')
  const reads = [], modals = [], toasts = []
  const scope = {
    threadEpoch: 1, isThreadEpochCurrent: epoch => epoch === 1, conversationId: ref('conversation-1'),
    itemInfo: ref({ id: 'item-1', user_id: 'seller', status: 'active' }), currentUser: ref({ id: 'seller' }),
    captureActiveAccountRequest: () => ({ userId: 'seller' }), isAccountRequestCurrent: () => true,
    otherUserName: ref('Buyer'), fmtOfferPrice: String, t: key => key, lang: ref('en'), friendlyErrorMessage,
    fetchConversationDetail: () => {
      const read = deferred()
      reads.push(async status => {
        read.resolve(status && { item: { id: 'item-1', user_id: 'seller', status } })
        await settled()
        return scope.itemInfo.value.status
      })
      return read.promise.then(answer => answer || Promise.reject(new TypeError('Load failed')))
    },
    markItemSold: async () => {}, fetchOffers: async () => {}, captureException: error => assert.fail(error),
    refreshSentProposal: async refresh => { await refresh() },
    uni: { showModal: options => modals.push(options), showToast: options => toasts.push(options.title) },
  }
  const { refreshItemSnapshot, confirmAcceptedOfferSale } = bind(
    `${block(thread, 'let itemReads = 0', '\nfunction itemClosedUnderneath(')}\n${block(thread, 'function confirmAcceptedOfferSale(', '\n// ---- Offer composer')}`,
    '{ refreshItemSnapshot, confirmAcceptedOfferSale }', scope,
  )
  const sell = async () => {
    confirmAcceptedOfferSale({ id: 'offer-1', status: 'accepted', price: 15 })
    await modals.at(-1).success({ confirm: true })
    return scope.itemInfo.value.status
  }
  // Back from the listing page: the read starts, and the seller sells from the chat before it is answered.
  void refreshItemSnapshot('conversation-1')
  assert.equal(await sell(), 'sold')
  assert.deepEqual(toasts, ['profile.markedSold'])
  assert.equal(reads.length, 2, 'the listing is read again')
  assert.equal(await reads[0]('active'), 'sold', 'the read from before the sale')
  // Meanwhile the sale was taken back in another window.
  assert.equal(await reads[1]('active'), 'active', 'the read from after it')

  void refreshItemSnapshot('conversation-1')
  void refreshItemSnapshot('conversation-1')
  assert.equal(await reads[3]('reserved'), 'reserved')
  assert.equal(await reads[2]('active'), 'reserved', 'overtaken')

  void refreshItemSnapshot('conversation-1')
  void refreshItemSnapshot('conversation-1')
  assert.equal(await reads[5](null), 'reserved', 'a read that fails')
  assert.equal(await reads[4]('sold'), 'sold', 'leaves the one before it to count')
})
