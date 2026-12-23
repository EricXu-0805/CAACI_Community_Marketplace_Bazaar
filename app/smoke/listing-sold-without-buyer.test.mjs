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

function fixture(which, { error = null, candidates = [], response, lang = 'en', status = 'active', rereadOk = true } = {}) {
  const account = load('composables/accountScope.ts')
  const { createAccountPageScope } = load('composables/accountPageScope.ts', { './accountScope': account })
  account.transitionAccount('seller')
  const row = { id: 'item-1', user_id: 'seller', status }
  const item = ref({ ...row }), myItems = ref([{ ...row }]), homeItems = ref([{ ...row }])
  const currentUser = ref({ id: 'seller' })
  const calls = [], modals = [], sheets = [], toasts = [], reports = [], reads = [], invalidations = []
  let candidateRows = candidates
  const scope = {
    ...account, ...mutation, item, myItems, homeItems, currentUser,
    items: homeItems,
    detailLoadEpoch: 1,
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
        if (response) await response()
        if (error && name === 'mark_item_sold_without_buyer') {
          if (error.message === 'accepted_offer_exists') {
            candidateRows = [candidate, { ...candidate, offer_id: 'offer-2', counterparty_id: 'buyer-2' }]
          }
          return { data: null, error }
        }
        assert.ok(name === 'mark_item_sold' || name === 'mark_item_sold_without_buyer')
        row.status = 'sold'
        return { data: { ...row }, error: null }
      },
    },
    async fetchItem(id, options) {
      reads.push({ id, options })
      return { ...row }
    },
    async loadMine(uid, options) {
      reads.push({ uid, options })
      if (rereadOk) myItems.value = [{ ...row }]
      return { itemsOk: rereadOk, savedOk: true }
    },
    reportActionFailure: (...args) => reports.push(args),
    reportOwnerActionFailure: (...args) => reports.push(args),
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
  const page = source(`pages/${which}/index.vue`)
  const handler = which === 'detail'
    ? bind(block(page, 'async function onMarkSold()', '\nfunction previewImage('), 'onMarkSold', scope)
    : bind(block(page, 'async function markAsSold(', '\nasync function unreserveItem('), 'markAsSold', scope)
  return {
    scope, row, calls, modals, sheets, toasts, reports, reads, invalidations,
    start: () => handler(row.id, actionRequest),
    writes: () => calls.filter(call => call.name.startsWith('mark_item_sold')),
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

for (const lang of ['en', 'zh']) {
  test(`sale errors have explicit friendly mappings in ${lang}`, () => {
    for (const message of ['accepted_offer_exists', 'sale_already_attributed']) {
      diagnostics.length = 0
      const result = friendlyErrorMessage({ code: '55000', message }, lang)
      assert.ok(result.length > 0)
      assert.notEqual(result, message)
      assert.deepEqual(diagnostics, [], `${message} must not reach the unmapped-sentinel reporter`)
    }
  })
}

test('profile: a failed reread opens no sale confirmation', async () => {
  const f = fixture('profile', { rereadOk: false })
  await f.start()
  assert.deepEqual(f.modals, [])
  assert.deepEqual(f.writes(), [])
})
