import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import ts from 'typescript'

/*
 * A seller who confirmed a sale on the listing page watched the page turn to a
 * disabled "Sold". Who may rate whom was read once, with the page, while the
 * listing was still for sale, so the entry to rate the buyer only appeared
 * after leaving the page and opening it again.
 *
 * The page turns a listing sold in two places: the sale the seller has just
 * confirmed, and the reread that finds an earlier sale already went through.
 * Both now ask the server again. The answer is the server's alone: the page
 * never works out a counterparty for itself, and a read that fails leaves the
 * plain sold state. It is never told to the seller as a sale that failed.
 *
 * A sale can also be taken back for a while. The entry to do that stands in the
 * same bar, and an answer about the sale that is gone must not bring its buyer
 * back, however late it arrives.
 *
 * The page's own handler and its own template run here, against a transport
 * that answers what each case says.
 */

const require = createRequire(import.meta.url)
const { parse } = require('@vue/compiler-sfc')
const vue = require('vue')
const { descriptor } = parse(
  readFileSync(new URL('../src/pages/detail/index.vue', import.meta.url), 'utf8'),
  { filename: 'detail/index.vue' },
)
const script = ts.createSourceFile('detail.ts', descriptor.scriptSetup.content, ts.ScriptTarget.Latest, true)
const declared = new Map(script.statements
  .filter(statement => ts.isFunctionDeclaration(statement) && statement.name)
  .map(statement => [statement.name.text, statement.getText(script)]))

// The rule for a ride that has left or a rental that has ended, as the page imports it.
function load(path, imports = {}) {
  const module = { exports: {} }
  new Function('module', 'exports', 'require', ts.transpileModule(readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8'), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
  }).outputText)(module, module.exports, name => imports[name])
  return module.exports
}
const campusTime = load('utils/campusTime.ts')
const { listingPastNote, notOverConditions } = load('utils/listingDetails.ts', { './campusTime': campusTime })

/*
 * A page function evaluated against an explicit scope. A name the scope does
 * not hold resolves to the page's own function of that name, so a helper the
 * handler calls is the real one; anything else is a ReferenceError.
 */
function pageFunction(name, scope) {
  const bound = new Map()
  const proxy = new Proxy(scope, {
    has: (target, key) => typeof key === 'string' && (key in target || declared.has(key)),
    get: (target, key) => {
      if (typeof key !== 'string' || key in target) return target[key]
      if (!bound.has(key)) bound.set(key, evaluate(key))
      return bound.get(key)
    },
    set: (target, key, value) => { target[key] = value; return true },
  })
  function evaluate(key) {
    const js = ts.transpileModule(declared.get(key), {
      compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
    }).outputText
    return new Function('__scope', `with (__scope) { return (${js.trim().replace(/;$/, '')}) }`)(proxy)
  }
  assert.ok(declared.has(name), `detail/index.vue no longer declares ${name}`)
  return evaluate(name)
}

/* Runs the page's own watch() of these sources in the same scope, with Vue's watch. */
function pageWatch(sources, scope) {
  const statement = script.statements.find(entry => entry.getText(script).startsWith(`watch(${sources},`))
  assert.ok(statement, `detail/index.vue no longer watches ${sources}`)
  const js = ts.transpileModule(statement.getText(script), { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText
  new Function('__scope', 'watch', `with (__scope) { ${js} }`)(scope, vue.watch)
}

/*
 * What the owner's action bar shows: the first branch of the chain that ends
 * in the mark-sold control whose condition holds, as the template states it.
 */
function ownerBarEntry(state) {
  const chain = (function find(node) {
    for (const child of node.children || []) {
      const hit = (child.children || []).some(grandchild => (
        (grandchild.props || []).some(prop => prop.name === 'on' && prop.exp?.content === 'onMarkSold')
      ))
      if (hit) return child.children.filter(element => element.type === 1 && /\bchat-btn\b/.test(classOf(element)))
      const deeper = find(child)
      if (deeper) return deeper
    }
    return null
  })(descriptor.template.ast)
  assert.ok(chain?.length, 'the owner action bar no longer holds the mark-sold control')
  for (const element of chain) {
    const branch = element.props.find(prop => prop.type === 7 && ['if', 'else-if', 'else'].includes(prop.name))
    assert.ok(branch, 'a control in the owner action bar is no longer part of the chain')
    const shown = branch.name === 'else'
      || new Function(...Object.keys(state), `return (${branch.exp.content})`)(...Object.values(state))
    if (shown) {
      const click = element.props.find(prop => prop.name === 'on' && prop.arg?.content === 'click')
      return { classes: classOf(element), click: click?.exp?.content || null }
    }
  }
  return null
}
/* Whether the owner's bar offers to take the sale back, as the template states it. */
function undoEntryShown(state) {
  const control = (function find(node) {
    for (const child of node.children || []) {
      if ((child.props || []).some(prop => prop.name === 'on' && prop.exp?.content === 'onUndoSold')) return child
      const deeper = find(child)
      if (deeper) return deeper
    }
    return null
  })(descriptor.template.ast)
  assert.ok(control, 'the owner action bar no longer holds the control that takes a sale back')
  const branch = control.props.find(prop => prop.type === 7 && prop.name === 'if')
  return !!new Function(...Object.keys(state), `return (${branch.exp.content})`)(...Object.values(state))
}
function classOf(element) {
  return element.props?.find(prop => prop.type === 6 && prop.name === 'class')?.value?.content || ''
}

const SELLER = 'seller-1'
const BUYER = 'buyer-1'
const TOKEN = { userId: SELLER, generation: 1 }
const CANDIDATE = {
  offer_id: 'offer-1', conversation_id: 'conversation-1', counterparty_id: BUYER,
  counterparty_name: 'Buyer', agreed_price: 15, accepted_at: '2026-12-22T18:00:00Z',
}
const NOT_ELIGIBLE = { eligible: false, ratee_id: null, ratee_nickname: null, already_rated: false }
const SECOND_BUYER = 'buyer-2'
const canRateSecondBuyer = { eligible: true, ratee_id: SECOND_BUYER, ratee_nickname: 'Second buyer', already_rated: false }
const canRateBuyer = { eligible: true, ratee_id: BUYER, ratee_nickname: 'Buyer', already_rated: false }
const SALE = '2026-12-31T08:00:00.123456+00:00'
const LATER_SALE = '2026-12-31T09:30:00.654321+00:00'
const ref = value => ({ value })

function deferred() {
  let resolve, reject
  const promise = new Promise((done, fail) => { resolve = done; reject = fail })
  return { promise, resolve, reject }
}

/* The listing page as its owner sees it before the sale: for sale, nobody to rate. */
function listingPage({ candidates = [CANDIDATE], eligibility, reread = 'active', undoable = async () => '', undo } = {}) {
  const toasts = [], reports = [], modals = [], writes = [], eligibilityReads = [], undos = [], sheets = []
  const row = { id: 'item-1', user_id: SELLER, status: 'active' }
  const scope = {
    item: ref({ ...row }),
    currentUser: ref({ id: SELLER }),
    lang: ref('en'),
    detailLoadEpoch: 1,
    alreadyRated: ref(false),
    canRate: ref(false),
    ratingTargetId: ref(''),
    ratingTargetName: ref(''),
    showRating: ref(false),
    saleEpoch: 1,
    undoableSale: ref(''),
    undoing: false,
    undoableItemSale: undoable,
    undoItemSale: async (id, confirmedAt) => {
      undos.push(confirmedAt)
      if (undo) await undo()
      return { ...row, status: 'active' }
    },
    awaitAuthReady: async () => {},
    stopIfRestricted: () => false,
    writeKept: () => {},
    t: key => key,
    formatPrice: value => String(value),
    friendlyErrorMessage: () => '',
    captureAccountRequest: () => TOKEN,
    isAccountRequestCurrent: token => token === TOKEN,
    fetchItemSaleCandidates: async () => candidates,
    fetchItem: async () => ({ ...row, status: reread }),
    markItemSold: async (id, offerId) => { writes.push({ id, offerId }) },
    getEligibility: (itemId, accountToken) => {
      eligibilityReads.push({ itemId, accountToken })
      return eligibility()
    },
    reportActionFailure: (...args) => reports.push(args),
    uni: {
      showToast: toast => toasts.push(toast),
      showModal: options => modals.push(options),
      showActionSheet: options => {
        assert.ok(candidates.length > 1, 'one candidate needs no chooser')
        sheets.push(options)
      },
      switchTab: () => assert.fail('the sale does not leave the page'),
    },
  }
  const onMarkSold = pageFunction('onMarkSold', scope)
  return {
    scope, toasts, reports, modals, writes, eligibilityReads, undos, sheets,
    undoShown: () => undoEntryShown({
      item: scope.item.value,
      undoableSale: scope.undoableSale.value,
      alreadyRated: scope.alreadyRated.value,
    }),
    /* The last dialog the page opened, confirmed. */
    async confirm(open) {
      const before = modals.length
      await open()
      assert.equal(modals.length, before + 1, 'nothing was put to the seller')
      await modals.at(-1).success({ confirm: true })
    },
    undo() { return this.confirm(pageFunction('onUndoSold', scope)) },
    shown: () => ownerBarEntry({
      item: scope.item.value,
      canRate: scope.canRate.value,
      alreadyRated: scope.alreadyRated.value,
    }),
    /* The seller taps mark-sold and confirms the dialog that names the buyer. */
    async confirmSale() {
      await onMarkSold()
      assert.equal(modals.length, 1, 'the sale was not put to the seller')
      await modals[0].success({ confirm: true })
    },
    markSold: () => onMarkSold(),
  }
}

/* What a whole load of the page needs besides, with the seller's reviews as the last thing to arrive. */
function loadScope(fetchForUser) {
  const query = {
    select() { return this },
    eq() { return this },
    neq() { return this },
    or() { return this },
    order() { return this },
    limit() { return this },
    single() { return this },
    then(resolve, reject) {
      return Promise.resolve({ data: null, count: 0, error: null }).then(resolve, reject)
    },
  }
  return {
    alive: true,
    detailItemId: ref('item-1'),
    notFound: ref(false),
    loadError: ref(false),
    blockedIds: ref(new Set()),
    isFav: ref(false),
    favCount: ref(0),
    sellerReviews: ref([]),
    reviewsExpanded: ref(false),
    reviewsLoading: ref(false),
    reviewsError: ref(false),
    reviewsHasMore: ref(false),
    soldCount: ref(0),
    sellerResponse: ref(null),
    sellerOtherItems: ref([]),
    similarItems: ref([]),
    REVIEW_FETCH: 50,
    notOverConditions,
    campusDateStringNoIntl: campusTime.campusDateStringNoIntl,
    listingPastNote,
    awaitAuthReady: async () => {},
    loadMyFavorites: async () => {},
    ensureBlockedLoaded: async () => ({ ok: true }),
    nextTick: () => {},
    addToHistory: () => {},
    checkFavorited: () => false,
    supabase: { from: () => query },
    fetchForUser,
  }
}

/* Every continuation queued so far has run once this resolves. */
const settled = () => new Promise(resolve => setImmediate(resolve))

test('the page the seller starts from offers to mark the listing sold', () => {
  // The control for the reader of the template: before any sale the chain ends in mark-sold.
  const page = listingPage({ eligibility: async () => NOT_ELIGIBLE })
  assert.deepEqual(page.shown(), { classes: 'chat-btn chat-btn-confirm', click: 'onMarkSold' })
})

test('confirming a sale on the listing page offers to rate the buyer without reopening it', async () => {
  const page = listingPage({
    eligibility: async () => ({ eligible: true, ratee_id: BUYER, ratee_nickname: 'Buyer', already_rated: false }),
  })
  await page.confirmSale()
  await settled()

  assert.deepEqual(page.writes, [{ id: 'item-1', offerId: CANDIDATE.offer_id }])
  assert.equal(page.scope.item.value.status, 'sold')
  // Asked of the server, for this listing, as the account that made the sale.
  assert.deepEqual(page.eligibilityReads, [{ itemId: 'item-1', accountToken: TOKEN }])
  assert.deepEqual(page.shown(), { classes: 'chat-btn chat-btn-rate', click: 'openRating' })
  // And the sheet it opens is addressed to whoever the server named.
  assert.equal(page.scope.ratingTargetId.value, BUYER)
  assert.equal(page.scope.ratingTargetName.value, 'Buyer')
})

test('the reread that finds the sale already went through offers the rating too', async () => {
  // A lost response: the first confirmation committed, the page never heard, and the seller
  // taps again. No offer is left to choose, and the listing reads back sold.
  const page = listingPage({
    candidates: [],
    reread: 'sold',
    eligibility: async () => ({ eligible: true, ratee_id: BUYER, ratee_nickname: 'Buyer', already_rated: false }),
  })
  await page.markSold()
  await settled()

  assert.deepEqual(page.writes, [])
  assert.equal(page.scope.item.value.status, 'sold')
  assert.deepEqual(page.shown(), { classes: 'chat-btn chat-btn-rate', click: 'openRating' })
})

test('whether there is anyone to rate is the server\'s answer and nothing else', async () => {
  // Not eligible: the candidate the seller just confirmed is known to the page, and is not
  // used. Nothing appears beyond the sold state.
  const refusedByServer = listingPage({ eligibility: async () => NOT_ELIGIBLE })
  await refusedByServer.confirmSale()
  await settled()
  assert.equal(refusedByServer.eligibilityReads.length, 1)
  assert.equal(refusedByServer.shown().click, null)
  assert.doesNotMatch(refusedByServer.shown().classes, /chat-btn-rate/)
  assert.equal(refusedByServer.scope.ratingTargetId.value, '')

  // Eligible in name but with nobody named is not an entry either.
  const nobodyNamed = listingPage({ eligibility: async () => ({ ...NOT_ELIGIBLE, eligible: true }) })
  await nobodyNamed.confirmSale()
  await settled()
  assert.doesNotMatch(nobodyNamed.shown().classes, /chat-btn-rate/)

  // Already rated is the server's to say as well, and is not an entry.
  const rated = listingPage({
    eligibility: async () => ({ eligible: false, ratee_id: BUYER, ratee_nickname: 'Buyer', already_rated: true }),
  })
  await rated.confirmSale()
  await settled()
  assert.equal(rated.scope.alreadyRated.value, true)
  assert.equal(rated.shown().click, null)
  assert.doesNotMatch(rated.shown().classes, /chat-btn-rate/)
})

test('a failed eligibility read is not a failed sale', async () => {
  for (const failure of [
    () => Promise.reject(new Error('network down')),
    () => Promise.reject(Object.assign(new Error('permission denied'), { code: '42501' })),
    () => { throw new Error('Account changed') },
  ]) {
    const page = listingPage({ eligibility: failure })
    await page.confirmSale()
    await settled()

    assert.equal(page.eligibilityReads.length, 1)
    assert.equal(page.scope.item.value.status, 'sold')
    // One toast, the success, and nothing sent to diagnostics as a failed sale.
    assert.deepEqual(page.toasts.map(toast => toast.icon), ['success'])
    assert.deepEqual(page.reports, [])
    assert.equal(page.shown().click, null)
    assert.doesNotMatch(page.shown().classes, /chat-btn-rate/)
  }
})

// Bounded: a handler that waited on the read would never come back from the confirmation.
test('the seller is told the sale went through before the eligibility read answers', { timeout: 3000 }, async () => {
  const answer = deferred()
  const page = listingPage({ eligibility: () => answer.promise })
  await page.confirmSale()

  assert.deepEqual(page.toasts.map(toast => toast.icon), ['success'])
  assert.equal(page.scope.item.value.status, 'sold')
  assert.doesNotMatch(page.shown().classes, /chat-btn-rate/)

  answer.resolve({ eligible: true, ratee_id: BUYER, ratee_nickname: 'Buyer', already_rated: false })
  await settled()
  assert.deepEqual(page.shown(), { classes: 'chat-btn chat-btn-rate', click: 'openRating' })
})

test('an answer that arrives after the page moved on is not painted on it', { timeout: 3000 }, async () => {
  // The page reloaded for another listing or another account while the read was out.
  const answer = deferred()
  const page = listingPage({ eligibility: () => answer.promise })
  await page.confirmSale()
  page.scope.detailLoadEpoch += 1
  page.scope.item.value = { id: 'item-2', user_id: SELLER, status: 'sold' }

  answer.resolve({ eligible: true, ratee_id: BUYER, ratee_nickname: 'Buyer', already_rated: false })
  await settled()
  assert.equal(page.scope.canRate.value, false)
  assert.equal(page.scope.ratingTargetId.value, '')
})

test('a sale recorded without a buyer asks the server and shows no entry when it says no', async () => {
  const page = listingPage({ candidates: [], reread: 'active', eligibility: async () => NOT_ELIGIBLE })
  const withoutBuyer = []
  page.scope.markItemSoldWithoutBuyer = async (id, options) => { withoutBuyer.push({ id, accountToken: options?.accountToken }) }
  await page.confirmSale()
  await settled()

  assert.deepEqual(withoutBuyer, [{ id: 'item-1', accountToken: TOKEN }])
  assert.deepEqual(page.writes, [])
  assert.equal(page.scope.item.value.status, 'sold')
  assert.deepEqual(page.eligibilityReads, [{ itemId: 'item-1', accountToken: TOKEN }])
  assert.doesNotMatch(page.shown().classes, /chat-btn-rate/)
  assert.deepEqual(page.toasts.map(toast => toast.icon), ['success'])
})

test('late seller details do not remove the rating entry after a sale', { timeout: 3000 }, async () => {
  const reviewsStarted = deferred()
  const reviews = deferred()
  const ratingApplied = deferred()
  const page = listingPage({
    eligibility: async () => ({ eligible: true, ratee_id: BUYER, ratee_nickname: 'Buyer', already_rated: false }),
  })
  Object.assign(page.scope, loadScope(() => {
    reviewsStarted.resolve()
    return reviews.promise
  }))
  const apply = pageFunction('applyRatingEligibility', page.scope)
  page.scope.applyRatingEligibility = eligibility => {
    apply(eligibility)
    if (eligibility.eligible) ratingApplied.resolve()
  }

  const loading = pageFunction('loadDetailForCurrentAccount', page.scope)()
  try {
    await reviewsStarted.promise
    await page.confirmSale()
    await ratingApplied.promise
    assert.equal(page.shown().click, 'openRating')
  } finally {
    reviews.resolve([])
    await loading
  }

  assert.equal(page.scope.loadError.value, false)
  assert.equal(page.shown().click, 'openRating')
  assert.equal(page.scope.ratingTargetId.value, BUYER)
})

test('late seller details do not remove the rating entry after a reread that found the sale', { timeout: 3000 }, async () => {
  const reviewsStarted = deferred(), reviews = deferred()
  const page = listingPage({ candidates: [], eligibility: async () => canRateBuyer })
  Object.assign(page.scope, loadScope(() => {
    reviewsStarted.resolve()
    return reviews.promise
  }))
  const loading = pageFunction('loadDetailForCurrentAccount', page.scope)()
  await reviewsStarted.promise
  // The sale went through in another tab since the page was read.
  page.scope.fetchItem = async () => ({ id: 'item-1', user_id: SELLER, status: 'sold' })
  await page.markSold()
  await settled()
  assert.equal(page.scope.ratingTargetId.value, BUYER)
  reviews.resolve([])
  await loading
  assert.equal(page.scope.loadError.value, false)
  assert.equal(page.shown().click, 'openRating')
  assert.equal(page.scope.ratingTargetId.value, BUYER)
})

test('the bar offers to take a sale back while the server says so, and not once it is rated', async () => {
  const page = listingPage({ eligibility: async () => canRateBuyer, undoable: async () => SALE })
  assert.equal(page.undoShown(), false, 'nothing is sold yet')
  await page.confirmSale()
  await settled()
  assert.equal(page.scope.undoableSale.value, SALE, 'the server\'s own string, unchanged')
  assert.equal(page.undoShown(), true)
  page.scope.alreadyRated.value = true
  assert.equal(page.undoShown(), false)

  // The same when a reread finds that the sale went through before.
  const found = listingPage({ candidates: [], reread: 'sold', eligibility: async () => canRateBuyer, undoable: async () => SALE })
  await found.markSold()
  await settled()
  assert.equal(found.undoShown(), true)

  const refused = listingPage({ eligibility: async () => canRateBuyer })
  await refused.confirmSale()
  await settled()
  assert.equal(refused.undoShown(), false)

  // A read that fails is not told to anybody: the sale itself went through.
  const failed = listingPage({ eligibility: async () => canRateBuyer, undoable: () => Promise.reject(new Error('network down')) })
  await failed.confirmSale()
  await settled()
  assert.equal(failed.undoShown(), false)
  assert.deepEqual(failed.toasts.map(toast => toast.icon), ['success'])
  assert.deepEqual(failed.reports, [])
})

test('the owner who opens a sold listing is offered the undo, and a new load starts without it', { timeout: 3000 }, async () => {
  const page = listingPage({ eligibility: async () => canRateBuyer, undoable: async () => SALE })
  Object.assign(page.scope, loadScope(async () => []))
  const load = pageFunction('loadDetailForCurrentAccount', page.scope)
  page.scope.fetchItem = async () => ({ id: 'item-1', user_id: SELLER, status: 'sold' })
  await load()
  await settled()
  assert.equal(page.undoShown(), true)
  assert.equal(page.scope.ratingTargetId.value, BUYER)

  // The next load reads a listing that belongs to somebody else: the entry goes at its start and is not asked for.
  const reading = deferred()
  page.scope.fetchItem = () => reading.promise
  page.scope.undoableItemSale = () => assert.fail('only the owner is asked about')
  const next = load()
  assert.equal(page.scope.undoableSale.value, '')
  reading.resolve({ id: 'item-1', user_id: 'someone-else', status: 'sold' })
  await next
  await settled()
  assert.equal(page.scope.undoableSale.value, '')
})

test('an open dialog stands for the sale it was opened about', async () => {
  const page = listingPage({ eligibility: async () => canRateBuyer, undoable: async () => SALE })
  await page.confirmSale()
  await settled()
  await page.confirm(async () => {
    await pageFunction('onUndoSold', page.scope)()
    page.scope.undoableSale.value = LATER_SALE
  })
  assert.deepEqual(page.undos, [SALE])
})

test('a sale taken back is not brought back by the answer about whom to rate', { timeout: 3000 }, async () => {
  const answer = deferred()
  const page = listingPage({ eligibility: () => answer.promise, undoable: async () => SALE })
  await page.confirmSale()
  await settled()
  await page.undo()
  assert.deepEqual(page.undos, [SALE])
  assert.equal(page.scope.item.value.status, 'active')
  answer.resolve(canRateBuyer)
  await settled()
  assert.equal(page.scope.canRate.value, false)
  assert.equal(page.scope.ratingTargetId.value, '')
  assert.equal(page.undoShown(), false)
  assert.deepEqual(page.shown(), { classes: 'chat-btn chat-btn-confirm', click: 'onMarkSold' })
})

test('a page still loading over an undo and a new sale keeps the new buyer', { timeout: 3000 }, async () => {
  const asked = deferred(), first = deferred()
  const answers = [() => { asked.resolve(); return first.promise }, async () => canRateSecondBuyer]
  const page = listingPage({ eligibility: () => answers.shift()(), undoable: async () => SALE })
  Object.assign(page.scope, loadScope(async () => []))
  page.scope.fetchItem = async () => ({ id: 'item-1', user_id: SELLER, status: 'sold' })
  const loading = pageFunction('loadDetailForCurrentAccount', page.scope)()
  await asked.promise
  await settled()
  await page.undo()
  await page.confirm(() => page.markSold())
  await settled()
  assert.equal(page.scope.item.value.status, 'sold')
  assert.equal(page.scope.ratingTargetId.value, SECOND_BUYER)
  // Sold before and sold after: only now does the load hear about the first buyer.
  first.resolve(canRateBuyer)
  await loading
  assert.equal(page.scope.loadError.value, false)
  assert.equal(page.scope.ratingTargetId.value, SECOND_BUYER)
  assert.equal(page.scope.ratingTargetName.value, 'Second buyer')
})

test('when the listing was sold again elsewhere the page forgets the old sale and asks about the new one', { timeout: 3000 }, async () => {
  const changed = () => Promise.reject(Object.assign(new Error('sale_undo_changed'), { code: 'P0001' }))
  for (const [second, expected] of [
    [async () => canRateSecondBuyer, SECOND_BUYER],
    // The question about the new sale fails: then there is nobody to rate, not the first buyer.
    [() => Promise.reject(new Error('network down')), ''],
  ]) {
    const late = deferred(), lateSale = deferred()
    const answers = [async () => canRateBuyer, () => late.promise, second]
    const sales = [async () => SALE, () => lateSale.promise, async () => LATER_SALE]
    const page = listingPage({ eligibility: () => answers.shift()(), undoable: () => sales.shift()(), undo: changed })
    await page.confirmSale()
    await settled()
    assert.equal(page.scope.ratingTargetId.value, BUYER)
    // One more read of each about the old sale is still out when the undo is refused.
    void pageFunction('loadRatingEntry', page.scope)('item-1', TOKEN, () => true)
    void pageFunction('loadUndoEntry', page.scope)('item-1', TOKEN, () => true)
    await page.undo()
    await settled()
    assert.equal(page.scope.item.value.status, 'sold')
    assert.equal(page.scope.undoableSale.value, LATER_SALE)
    assert.equal(page.scope.ratingTargetId.value, expected)
    late.resolve(canRateBuyer)
    lateSale.resolve(SALE)
    await settled()
    assert.equal(page.scope.undoableSale.value, LATER_SALE, 'the sale that is gone is back')
    assert.equal(page.scope.ratingTargetId.value, expected, 'the first buyer is back')
    assert.equal(page.scope.canRate.value, expected !== '')
    assert.deepEqual(page.toasts.map(toast => toast.icon), ['success', 'none'])
  }
})

/* The rating sheet as the page runs it: Vue's own refs, and the page's own watcher that keeps every change. */
function ratingSheet(page) {
  const kept = new Map(), sent = [], { scope } = page
  Object.assign(scope, {
    showRating: vue.ref(false), ratingStars: vue.ref(0), ratingComment: vue.ref(''), ratingSubmitting: vue.ref(false),
    ratingKeepToken: null, ratingReturnFocus: null, nextTick: vue.nextTick, requireAuth: () => true,
    readKept: (token, id) => kept.get(id) || null,
    writeKept: (token, id, input) => { input ? kept.set(id, input) : kept.delete(id) },
    submitRating: async ({ rateeId, stars, comment }) => { sent.push({ rateeId, stars, comment }) },
  })
  pageWatch('[ratingStars, ratingComment]', scope)
  return {
    sent,
    async write(words) {
      await pageFunction('openRating', scope)()
      scope.ratingStars.value = 4
      scope.ratingComment.value = words
      await settled()
    },
    state: () => ({
      open: scope.showRating.value, stars: scope.ratingStars.value, words: scope.ratingComment.value, kept: Object.fromEntries(kept),
    }),
  }
}
const WORDS = 'Kind and on time'
const begun = rateeId => ({ open: true, stars: 4, words: WORDS, kept: { 'rating:item-1': { text: WORDS, stars: 4, rateeId } } })
const EMPTY = { open: false, stars: 0, words: '', kept: {} }
/* Everything the seller sees of the sale: the listing, whom to rate, the sheet, and what the page has said so far. */
const picture = (page, sheet) => ({
  status: page.scope.item.value.status, undo: page.scope.undoableSale.value, rate: page.scope.canRate.value,
  whom: page.scope.ratingTargetId.value, ...sheet.state(), toasts: page.toasts.length, reports: page.reports.length,
})
const saleChanged = () => Object.assign(new Error('sale_undo_changed'), { code: 'P0001' })

/*
 * The undo is on its way, so the listing is still shown as sold and still offers to rate the buyer.
 * The sheet is opened, the seller writes about the first buyer, and then the undo is answered.
 */
for (const [ending, answered, afterwards] of [
  ['the listing was sold again elsewhere', undo => undo.reject(saleChanged()), canRateSecondBuyer],
  ['the sale is taken back', undo => undo.resolve(), NOT_ELIGIBLE],
]) {
  test(`${ending}: a rating sheet opened meanwhile closes, and its words are neither sent nor kept`, { timeout: 3000 }, async () => {
    const undo = deferred(), answers = [canRateBuyer, afterwards]
    const page = listingPage({ eligibility: async () => answers.shift(), undoable: async () => SALE, undo: () => undo.promise })
    const sheet = ratingSheet(page)
    await page.confirmSale()
    await settled()
    const undoing = page.undo()
    await settled()
    assert.deepEqual(page.undos, [SALE], 'the undo is on its way')
    await sheet.write(WORDS)
    assert.deepEqual(sheet.state(), begun(BUYER))

    answered(undo)
    await undoing
    await settled()
    // One more key and Submit, for as long as the sheet lets them through.
    if (page.scope.showRating.value) page.scope.ratingComment.value += '!'
    await settled()
    await pageFunction('onSubmitRating', page.scope)()
    assert.deepEqual({ ...sheet.state(), sent: sheet.sent }, { ...EMPTY, sent: [] })
    assert.equal(page.scope.ratingTargetId.value, afterwards.ratee_id || '')
  })
}

test('an undo that is refused for the sale on the page leaves an open rating sheet alone', { timeout: 3000 }, async () => {
  const undo = deferred()
  const page = listingPage({ eligibility: async () => canRateBuyer, undoable: async () => SALE, undo: () => undo.promise })
  const sheet = ratingSheet(page)
  await page.confirmSale()
  await settled()
  const undoing = page.undo()
  await settled()
  await sheet.write(WORDS)
  undo.reject(Object.assign(new Error('sale_undo_expired'), { code: '55000' }))
  await undoing
  await settled()
  assert.deepEqual(sheet.state(), begun(BUYER))
  assert.equal(page.scope.ratingTargetId.value, BUYER)
})

/*
 * The page shows the listing as sold until the undo is answered, so the seller asks for it a second time. Then the first
 * answer comes, the listing goes to somebody else, and the seller begins to rate that buyer.
 */
function twiceUndone() {
  const out = [deferred(), deferred()], sales = [SALE, LATER_SALE], buyers = [canRateBuyer, canRateSecondBuyer]
  const page = listingPage({
    eligibility: async () => buyers.shift(), undoable: async () => sales.shift(), undo: () => out[page.undos.length - 1].promise,
  })
  const sheet = ratingSheet(page)
  return {
    out, page, sheet,
    /* Sold, and the undo is out: `answered` ends once the page has dealt with its answer. */
    async firstUndo() {
      await page.confirmSale()
      await settled()
      const answered = page.undo()
      await settled()
      return { answered }
    },
    async soldAgain() {
      assert.equal(page.scope.item.value.status, 'active')
      await page.confirm(() => page.markSold())
      await settled()
      await sheet.write(WORDS)
      assert.deepEqual(picture(page, sheet), {
        status: 'sold', undo: LATER_SALE, rate: true, whom: SECOND_BUYER, ...begun(SECOND_BUYER), toasts: 3, reports: 0,
      })
    },
  }
}

test('while an undo is on its way the button answers nothing, and the next sale can be taken back again', { timeout: 3000 }, async () => {
  const { out, page, firstUndo, soldAgain } = twiceUndone()
  const { answered } = await firstUndo()
  const asked = page.modals.length
  await pageFunction('onUndoSold', page.scope)()
  assert.equal(page.modals.length, asked, 'nothing is put to the seller a second time')
  assert.deepEqual(page.undos, [SALE])
  out[0].resolve()
  await answered
  await soldAgain()

  out[1].resolve()
  await page.undo()
  assert.deepEqual(page.undos, [SALE, LATER_SALE])
  assert.equal(page.scope.item.value.status, 'active')
})

for (const [what, answer] of [
  ['that the listing is on sale', undo => undo.resolve()],
  ['that the sale has changed', undo => undo.reject(saleChanged())],
  ['that the connection broke', undo => undo.reject(new TypeError('Load failed'))],
]) {
  test(`a second undo of the first sale hears ${what}: the next sale and its rating stay as they are`, { timeout: 3000 }, async () => {
    const { out, page, sheet, firstUndo, soldAgain } = twiceUndone()
    const { answered } = await firstUndo()
    // Past the lock that keeps the page from sending it.
    page.scope.undoing = false
    const second = page.undo()
    await settled()
    assert.deepEqual(page.undos, [SALE, SALE])
    out[0].resolve()
    await answered
    await soldAgain()

    const before = picture(page, sheet)
    answer(out[1])
    await second
    await settled()
    assert.deepEqual(picture(page, sheet), before)
  })
}

/*
 * Mark Sold pressed twice on a slow connection. The first press brings the sale to the page. What the second one hears is
 * about that same sale, and comes after the seller has begun to rate the buyer or has taken the sale back.
 */
for (const late of ['reread', 'sale']) {
  for (const [what, meanwhile, then] of [
    ['a rating begun stays', (page, sheet) => sheet.write(WORDS),
      { status: 'sold', undo: SALE, rate: true, whom: BUYER, ...begun(BUYER), toasts: 1 }],
    ['a sale taken back stays taken back', page => page.undo(),
      { status: 'active', undo: '', rate: false, whom: '', ...EMPTY, toasts: 2 }],
  ]) {
    test(`Mark Sold pressed twice, the second ${late} comes late: ${what}`, { timeout: 3000 }, async () => {
      const sales = [deferred(), deferred()], reread = deferred()
      const page = listingPage({ eligibility: async () => canRateBuyer, undoable: async () => SALE })
      const sheet = ratingSheet(page)
      page.scope.markItemSold = () => sales[page.writes.push('sale') - 1].promise
      page.scope.fetchItem = () => reread.promise
      const first = page.confirm(() => page.markSold())
      await settled()
      if (late === 'reread') page.scope.fetchItemSaleCandidates = async () => []
      const second = late === 'reread' ? page.markSold() : page.confirm(() => page.markSold())
      await settled()
      assert.equal(page.writes.length, late === 'reread' ? 1 : 2)
      sales[0].resolve()
      await first
      await settled()
      assert.equal(page.scope.item.value.status, 'sold')
      await meanwhile(page, sheet)
      await settled()
      assert.deepEqual(picture(page, sheet), { ...then, reports: 0 })

      reread.resolve({ ...page.scope.item.value, status: 'sold' })
      sales[1].resolve()
      await second
      await settled()
      assert.deepEqual(picture(page, sheet), { ...then, reports: 0 })
    })
  }
}

const offersOf = count => Array.from({ length: count }, (_, index) => ({ ...CANDIDATE, offer_id: `offer-${index + 1}` }))
for (const count of [1, 2, 7]) {
  test(`Mark Sold pressed twice, one press hears of ${count} offers late: a sale taken back meanwhile is not put to the seller again`, { timeout: 3000 }, async () => {
    const page = listingPage({ eligibility: async () => canRateBuyer, undoable: async () => SALE })
    const offers = deferred(), answeredAtOnce = page.scope.fetchItemSaleCandidates
    page.scope.fetchItemSaleCandidates = () => offers.promise
    page.scope.uni.showActionSheet = options => page.sheets.push(options)
    const late = page.markSold()
    page.scope.fetchItemSaleCandidates = answeredAtOnce
    await page.confirm(() => page.markSold())
    await settled()
    await page.undo()
    await settled()
    const asked = page.modals.length
    assert.deepEqual([page.scope.item.value.status, page.writes.length], ['active', 1])

    offers.resolve(offersOf(count))
    await late
    await settled()
    assert.deepEqual([page.modals.length, page.sheets.length], [asked, 0])
    // The next press is a sale of its own.
    await page.confirm(() => page.markSold())
    await settled()
    assert.deepEqual([page.scope.item.value.status, page.writes.length], ['sold', 2])
  })
}

test('Mark Sold pressed twice: a chooser still open once the other press has sold the listing leads nowhere', { timeout: 3000 }, async () => {
  const page = listingPage({ candidates: offersOf(2), eligibility: async () => canRateBuyer, undoable: async () => SALE })
  await page.markSold()
  await page.markSold()
  await page.confirm(() => page.sheets[1].success({ tapIndex: 0 }))
  await settled()
  assert.deepEqual([page.scope.item.value.status, page.writes.length], ['sold', 1])
  const asked = page.modals.length
  page.sheets[0].success({ tapIndex: 1 })
  await settled()
  assert.deepEqual([page.modals.length, page.writes.length], [asked, 1])
})

test('Mark Sold pressed twice: once the page shows the listing sold, a press that fails is not told', { timeout: 3000 }, async () => {
  const page = listingPage({ eligibility: async () => canRateBuyer, undoable: async () => SALE })
  const lost = [deferred(), deferred()], answeredAtOnce = page.scope.fetchItemSaleCandidates
  // One press never hears of the offers. The other one's sale is recorded, but its answer is lost: a third press finds it.
  page.scope.fetchItemSaleCandidates = () => lost[0].promise
  const unheard = page.markSold()
  page.scope.fetchItemSaleCandidates = answeredAtOnce
  page.scope.markItemSold = () => lost[1].promise
  const sale = page.confirm(() => page.markSold())
  page.scope.fetchItemSaleCandidates = async () => []
  page.scope.fetchItem = async () => ({ ...page.scope.item.value, status: 'sold' })
  await settled()
  await page.markSold()
  await settled()
  const said = () => [page.scope.item.value.status, page.toasts.map(toast => toast.title), page.reports]
  assert.deepEqual(said(), ['sold', ['profile.markedSold'], []])
  for (const press of lost) press.reject(new TypeError('Load failed'))
  await Promise.all([unheard, sale])
  await settled()
  assert.deepEqual(said(), ['sold', ['profile.markedSold'], []])
})

test('Mark Sold pressed twice: once the first press has sold the listing, the dialog of the second sends nothing', { timeout: 3000 }, async () => {
  const page = listingPage({ eligibility: async () => canRateBuyer, undoable: async () => SALE })
  const sale = deferred()
  page.scope.markItemSold = () => { page.writes.push('sale'); return sale.promise }
  const first = page.confirm(() => page.markSold())
  await settled()
  await page.markSold()
  const dialog = page.modals.at(-1)
  sale.resolve()
  await first
  await settled()
  assert.equal(page.scope.item.value.status, 'sold')
  await dialog.success({ confirm: true })
  await settled()
  assert.deepEqual([page.scope.item.value.status, page.writes.length, page.toasts.length], ['sold', 1, 1])
})

test('a rating half written opens only for the person it was written for', async () => {
  const opened = async (kept, ratee) => {
    const scope = {
      item: ref({ id: 'item-1' }), currentUser: ref({ id: SELLER }), canRate: ref(true), ratingTargetId: ref(ratee),
      showRating: ref(false), ratingStars: ref(0), ratingComment: ref(''), ratingKeepToken: null, ratingReturnFocus: null,
      awaitAuthReady: async () => {}, requireAuth: () => true, stopIfRestricted: () => false,
      captureAccountRequest: () => TOKEN, readKept: () => kept, nextTick: () => {},
    }
    await pageFunction('openRating', scope)()
    assert.equal(scope.showRating.value, true)
    return [scope.ratingStars.value, scope.ratingComment.value]
  }
  // What the page itself keeps while somebody writes.
  const watcher = script.statements.find(statement => statement.getText(script).startsWith('watch([ratingStars, ratingComment]'))
  assert.ok(watcher, 'detail/index.vue no longer keeps a rating half written')
  let written, keep
  new Function('watch', 'ratingStars', 'ratingComment', 'showRating', 'item', 'ratingTargetId', 'ratingKeepToken', 'writeKept',
    ts.transpileModule(watcher.getText(script), { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText)(
    (_, callback) => { keep = callback }, null, null, ref(true), ref({ id: 'item-1' }), ref(BUYER), TOKEN, (...args) => { written = args })
  keep([4, 'Kind and on time'])
  assert.deepEqual(written.slice(0, 2), [TOKEN, 'rating:item-1'])
  assert.deepEqual(await opened(written[2], BUYER), [4, 'Kind and on time'])
  assert.deepEqual(await opened(written[2], SECOND_BUYER), [0, ''], 'written for the buyer of a sale taken back')
  assert.deepEqual(await opened({ text: 'Kind and on time', stars: 4 }, BUYER), [0, ''], 'kept before the person was recorded')
  assert.deepEqual(await opened(null, BUYER), [0, ''])
})
