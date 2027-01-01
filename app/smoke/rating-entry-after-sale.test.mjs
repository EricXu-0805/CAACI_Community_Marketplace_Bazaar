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
 * The page's own handler and its own template run here, against a transport
 * that answers what each case says.
 */

const require = createRequire(import.meta.url)
const { parse } = require('@vue/compiler-sfc')
const { descriptor } = parse(
  readFileSync(new URL('../src/pages/detail/index.vue', import.meta.url), 'utf8'),
  { filename: 'detail/index.vue' },
)
const script = ts.createSourceFile('detail.ts', descriptor.scriptSetup.content, ts.ScriptTarget.Latest, true)
const declared = new Map(script.statements
  .filter(statement => ts.isFunctionDeclaration(statement) && statement.name)
  .map(statement => [statement.name.text, statement.getText(script)]))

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
const ref = value => ({ value })

function deferred() {
  let resolve, reject
  const promise = new Promise((done, fail) => { resolve = done; reject = fail })
  return { promise, resolve, reject }
}

/* The listing page as its owner sees it before the sale: for sale, nobody to rate. */
function listingPage({ candidates = [CANDIDATE], eligibility, reread = 'active' } = {}) {
  const toasts = [], reports = [], modals = [], writes = [], eligibilityReads = []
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
      showActionSheet: () => assert.fail('one candidate needs no chooser'),
      switchTab: () => assert.fail('the sale does not leave the page'),
    },
  }
  const onMarkSold = pageFunction('onMarkSold', scope)
  return {
    scope, toasts, reports, writes, eligibilityReads,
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
  Object.assign(page.scope, {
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
    notOverConditions: () => ['', ''],
    campusDateStringNoIntl: () => '',
    listingPastNote: () => '',
    awaitAuthReady: async () => {},
    loadMyFavorites: async () => {},
    ensureBlockedLoaded: async () => ({ ok: true }),
    nextTick: () => {},
    addToHistory: () => {},
    checkFavorited: () => false,
    supabase: { from: () => query },
    fetchForUser: () => {
      reviewsStarted.resolve()
      return reviews.promise
    },
  })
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
