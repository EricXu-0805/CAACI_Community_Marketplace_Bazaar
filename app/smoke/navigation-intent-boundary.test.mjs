import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import ts from 'typescript'

const intentSource = await readFile(
  new URL('../src/api/navigationIntent.ts', import.meta.url),
  'utf8',
)
const compiledIntent = ts.transpileModule(intentSource, {
  compilerOptions: {
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.ES2022,
  },
}).outputText
const intentModuleUrl = `data:text/javascript;base64,${Buffer.from(compiledIntent).toString('base64')}`
const intent = await import(intentModuleUrl)

const searchSource = await readFile(
  new URL('../src/pages/search/index.vue', import.meta.url),
  'utf8',
)
const homeSource = await readFile(
  new URL('../src/pages/index/index.vue', import.meta.url),
  'utf8',
)
const appSource = await readFile(
  new URL('../src/App.vue', import.meta.url),
  'utf8',
)
const welcomeSource = await readFile(
  new URL('../src/pages/welcome/index.vue', import.meta.url),
  'utf8',
)
const loginSource = await readFile(
  new URL('../src/pages/login/index.vue', import.meta.url),
  'utf8',
)
const authSource = await readFile(
  new URL('../src/composables/useAuth.ts', import.meta.url),
  'utf8',
)

const anonymousOwner = { userId: null, identityGeneration: 4 }
const accountAOwner = { userId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', identityGeneration: 8 }
const accountBOwner = { userId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', identityGeneration: 9 }

test('anonymous search and category handoffs are runtime-only, typed, and latest-wins', () => {
  intent.clearHomeNavigationIntent()
  intent.stageHomeNavigationIntent({ kind: 'query', query: '  desk lamp  ' }, anonymousOwner)
  assert.deepEqual(
    intent.consumeHomeNavigationIntent(anonymousOwner),
    { kind: 'query', query: 'desk lamp' },
  )
  assert.equal(intent.consumeHomeNavigationIntent(anonymousOwner), null, 'intent is one-shot')

  intent.stageHomeNavigationIntent({ kind: 'query', query: 'old' }, anonymousOwner)
  intent.stageHomeNavigationIntent({ kind: 'category', category: 'books' }, anonymousOwner)
  assert.deepEqual(
    intent.consumeHomeNavigationIntent(anonymousOwner),
    { kind: 'category', category: 'books' },
    'a rapid later submission replaces the old query',
  )
})

test('home intents fail closed across account identity generations', () => {
  intent.clearHomeNavigationIntent()
  intent.stageHomeNavigationIntent({ kind: 'query', query: 'account a' }, accountAOwner)
  assert.equal(intent.consumeHomeNavigationIntent(accountBOwner), null)
  assert.equal(intent.consumeHomeNavigationIntent(accountAOwner), null, 'stale intent is discarded')
})

// D-75 item 12: a saved search opens the market with what it was saved with, for its own account.
const SAVED_SEARCH = {
  kind: 'saved-search', query: ' mini fridge ', category: 'electronics', listingType: 'wanted', priceMin: 0, priceMax: 40,
}

test('a saved search reaches the market of its own account once, as it was saved', () => {
  intent.clearHomeNavigationIntent()
  assert.equal(intent.stageHomeNavigationIntent(SAVED_SEARCH, accountAOwner), true)
  assert.equal(intent.consumeHomeNavigationIntent(accountBOwner), null, 'another account gets nothing')
  assert.equal(intent.consumeHomeNavigationIntent(accountAOwner), null, 'and nothing is left for later')
  assert.equal(intent.stageHomeNavigationIntent(SAVED_SEARCH, accountAOwner), true)
  assert.deepEqual(intent.consumeHomeNavigationIntent(accountAOwner), { ...SAVED_SEARCH, query: 'mini fridge' })
  assert.equal(intent.consumeHomeNavigationIntent(accountAOwner), null)
  const open = { ...SAVED_SEARCH, category: null, listingType: 'sell', priceMin: null, priceMax: null }
  assert.equal(intent.stageHomeNavigationIntent(open, accountAOwner), true)
  assert.deepEqual(intent.consumeHomeNavigationIntent(accountAOwner), { ...open, query: 'mini fridge' })
})

test('a saved search with a price below zero, an unknown category or type, or unusable words is refused', () => {
  for (const change of [
    { priceMin: -1 }, { priceMax: -1 }, { priceMax: Number.POSITIVE_INFINITY }, { priceMin: Number.NaN }, { priceMin: '5' },
    { category: 'unknown' }, { category: '' }, { listingType: 'both' }, { query: '   ' }, { query: 'a'.repeat(121) }, { query: 5 },
  ]) {
    intent.clearHomeNavigationIntent()
    assert.equal(intent.stageHomeNavigationIntent({ ...SAVED_SEARCH, ...change }, accountAOwner), false, JSON.stringify(change))
    assert.equal(intent.consumeHomeNavigationIntent(accountAOwner), null, JSON.stringify(change))
  }
})

test('search handoff no longer depends on private storage writes', () => {
  const submitBlock = searchSource.slice(
    searchSource.indexOf('function onSubmit'),
    searchSource.indexOf('\nfunction removeOne'),
  )
  const consumeBlock = homeSource.slice(
    homeSource.indexOf('function consumePendingSearch'),
    homeSource.indexOf('\n/*', homeSource.indexOf('function consumePendingSearch')),
  )

  assert.match(submitBlock, /stageHomeNavigationIntent\(\s*\{ kind: 'query'/)
  assert.match(submitBlock, /stageHomeNavigationIntent\(\s*\{ kind: 'category'/)
  assert.doesNotMatch(submitBlock, /writeAccountPrivateStorage\('pending_(?:search|category)'/)
  assert.match(consumeBlock, /consumeHomeNavigationIntent/)
  assert.doesNotMatch(consumeBlock, /readAccountPrivateStorage<unknown>\('pending_(?:search|category)'/)
  assert.match(consumeBlock, /searchText\.value = intent\.query[\s\S]*onSearch\(\)/)
  assert.match(consumeBlock, /selectCategory\(intent\.category/)
})

// D-75 item 17: the search page opens with the words searched for, and an emptied search clears it.
test('an emptied search reaches the market as a search for nothing', () => {
  intent.clearHomeNavigationIntent()
  assert.equal(intent.stageHomeNavigationIntent({ kind: 'query', query: '   ' }, accountAOwner), true)
  assert.deepEqual(intent.consumeHomeNavigationIntent(accountAOwner), { kind: 'query', query: '' })
})

test('the words searched for reach the search page of their own account once', () => {
  intent.stageSearchWords('desk lamp', accountAOwner)
  assert.equal(intent.consumeSearchWords(accountBOwner), null, 'another account gets nothing')
  assert.equal(intent.consumeSearchWords(accountAOwner), null, 'and nothing is left for later')
  intent.stageSearchWords('desk lamp', accountAOwner)
  assert.equal(intent.consumeSearchWords(accountAOwner), 'desk lamp')
  assert.equal(intent.consumeSearchWords(accountAOwner), null)
  // No words, or more than the market searches for, leave nothing staged.
  for (const words of ['', '   ', 'a'.repeat(121)]) {
    intent.stageSearchWords('desk lamp', accountAOwner)
    intent.stageSearchWords(words, accountAOwner)
    assert.equal(intent.consumeSearchWords(accountAOwner), null, JSON.stringify(words))
  }
  intent.stageSearchWords('a'.repeat(120), accountAOwner)
  assert.equal(intent.consumeSearchWords(accountAOwner), 'a'.repeat(120))
})

test('welcome launch capture restores canonical product and post deep links', () => {
  const product = intent.welcomeRouteFromLaunch(
    { path: 'pages/detail/index', query: { id: 'AAAAAAAA-AAAA-4AAA-8AAA-AAAAAAAAAAAA' } },
    '',
  )
  assert.equal(
    intent.canonicalReturnRoute(product),
    '/pages/detail/index?id=aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  )

  const post = intent.welcomeRouteFromLaunch(
    { path: 'pages/index/index', query: {} },
    '#/pages/post/index?id=bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  )
  assert.equal(
    intent.canonicalReturnRoute(post),
    '/pages/post/index?id=bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  )

  assert.match(appSource, /welcomeRouteFromLaunch\(launchOptions, launchHash\)/)
  // D-72 item 1: an address the parser accepts opens as it is, so nothing is kept for the welcome pages.
  for (const source of [appSource, welcomeSource, intentSource]) {
    assert.doesNotMatch(source, /(?:stage|consume)WelcomeReturnIntent/)
  }
})

test('welcome launch capture restores Plaza and still rejects unknown no-param routes', () => {
  const plaza = intent.welcomeRouteFromLaunch(
    { path: 'pages/plaza/index', query: {} },
    '',
  )
  assert.equal(intent.canonicalReturnRoute(plaza), '/pages/plaza/index')
  assert.equal(intent.parseReturnRoute('/pages/unknown/index', 'welcome'), null)
})

test('saved searches return to their plain page and keep the first-visit route policy', () => {
  const page = '/pages/saved-searches/index'
  assert.equal(intent.canonicalReturnRoute(intent.parseReturnRoute(page, 'login')), page)
  assert.equal(intent.parseReturnRoute(`${page}?keyword=desk`, 'login'), null)
  assert.equal(intent.parseReturnRoute(`${page}?listingType=sell`, 'login'), null)
  assert.equal(intent.parseReturnRoute(page, 'welcome'), null)
  assert.equal(intent.welcomeRouteFromLaunch({ path: 'pages/saved-searches/index', query: {} }, ''), null)
})

test('return-target parser rejects external, traversal, loops, fragments, duplicates, and unknown params', () => {
  const malicious = [
    'https://evil.test/pages/detail/index?id=aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    '//evil.test/pages/detail/index?id=aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    '/pages/detail/../login/index?id=aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    '/pages/detail/%2e%2e/login/index?id=aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    '/pages/detail/index%253fid=aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    '/pages/detail\\index?id=aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    '/pages/detail/index?id=aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa#x',
    '/pages/detail/index?id=aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa&id=bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
    '/pages/detail/index?id=aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa&next=https://evil.test',
    '/pages/login/index',
    '/pages/welcome/index',
    '/pages/reset-password/index',
    `/pages/detail/index?id=${'a'.repeat(1100)}`,
  ]

  for (const target of malicious) {
    assert.equal(intent.parseReturnRoute(target, 'welcome'), null, target)
    assert.equal(intent.parseReturnRoute(target, 'login'), null, target)
  }
})

test('login return uses an opaque nonce and defaults direct login to home', () => {
  const staged = intent.stageLoginReturnIntent(
    '/pages/publish/index',
    anonymousOwner,
    { nonce: 'nonce-1234567890', now: 100 },
  )
  assert.equal(staged, 'nonce-1234567890')
  assert.equal(intent.buildLoginRoute(staged), '/pages/login/index?intent=nonce-1234567890')
  assert.equal(intent.buildLoginRoute(null), '/pages/login/index')

  assert.match(authSource, /stageLoginReturnIntent/)
  assert.match(loginSource, /authorizeLoginReturnIntent/)
  assert.match(loginSource, /peekAuthorizedLoginReturnIntent/)
  assert.match(appSource, /consumeActiveAuthorizedLoginReturnIntent/)
  assert.match(loginSource, /destination \|\| '\/pages\/index\/index'/)
})

// D-72 item 2: "Join" asks the login page for its sign-up tab. One value does that, and nothing else.
test('the login address names the sign-up tab for the value signup alone', () => {
  const nonce = 'nonce-1234567890'
  assert.equal(intent.buildLoginRoute(nonce, 'signup'), `/pages/login/index?intent=${nonce}&mode=signup`)
  assert.equal(intent.buildLoginRoute(null, 'signup'), '/pages/login/index?mode=signup')
  // A handler bound to a click is handed the click itself; that, like any other spelling, changes nothing.
  for (const other of ['login', 'SIGNUP', { type: 'click' }]) {
    assert.equal(intent.buildLoginRoute(nonce, other), `/pages/login/index?intent=${nonce}`)
    assert.equal(intent.buildLoginRoute(null, other), '/pages/login/index')
  }
})

test('protected actions recover the current target on H5 and mini-program page shapes', () => {
  const itemId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
  assert.equal(
    intent.loginReturnRouteFromPage({
      route: 'pages/detail/index',
      options: { id: itemId },
    }),
    `/pages/detail/index?id=${itemId}`,
  )
  assert.equal(
    intent.loginReturnRouteFromPage({
      $page: { fullPath: `/pages/detail/index?id=${itemId}` },
    }),
    `/pages/detail/index?id=${itemId}`,
  )
  assert.equal(
    intent.loginReturnRouteFromPage({
      $page: { fullPath: '/pages/detail/index?id=bad&next=https://evil.test' },
    }),
    null,
  )
})

test('H5 OAuth restores only the nonce-bound descriptor from session storage', async () => {
  const values = new Map()
  globalThis.window = {
    sessionStorage: {
      getItem: key => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, value),
      removeItem: key => values.delete(key),
    },
  }
  try {
    const beforeDeparture = await import(`${intentModuleUrl}#oauth-before`)
    const nonce = beforeDeparture.stageLoginReturnIntent(
      '/pages/publish/index?listingType=wanted&category=books',
      anonymousOwner,
      { nonce: 'nonce-oauth12345', now: 100 },
    )
    assert.equal(nonce, 'nonce-oauth12345')
    assert.equal(values.size, 1)
    const stored = JSON.parse([...values.values()][0])
    assert.deepEqual(stored.route, { path: '/pages/publish/index', params: { listingType: 'wanted', category: 'books' } })
    assert.equal('target' in stored, false)

    // A fresh module instance models the full-page provider round trip.
    const afterCallback = await import(`${intentModuleUrl}#oauth-after`)
    assert.equal(
      afterCallback.authorizeLoginReturnIntent(nonce, accountAOwner, { now: 200 }),
      true,
    )
    assert.equal(
      afterCallback.peekAuthorizedLoginReturnIntent(nonce, accountAOwner, { now: 201 }),
      '/pages/publish/index?category=books&listingType=wanted',
    )
    assert.match(loginSource, /redirectTo = loginIntentNonce[\s\S]*buildLoginRoute\(loginIntentNonce\)/)
    assert.match(loginSource, /oauthReturnExpected[\s\S]*watch\(currentUser/)
  } finally {
    delete globalThis.window
  }
})

test('every successful auth path enters the same identity-validating redirect coordinator', () => {
  const verify = loginSource.slice(
    loginSource.indexOf('async function onVerifySignup'),
    loginSource.indexOf('\nasync function onResendSignup'),
  )
  const google = loginSource.slice(
    loginSource.indexOf('async function onSignInWithGoogle'),
    loginSource.indexOf('\nasync function onSubmit'),
  )
  const submit = loginSource.slice(
    loginSource.indexOf('async function onSubmit'),
    loginSource.indexOf('\n</script>'),
  )

  assert.match(verify, /scheduleHomeRedirect\(800, data\?\.session\?\.user\?\.id\)/)
  assert.match(google, /buildLoginRoute\(loginIntentNonce\)/)
  assert.equal((submit.match(/scheduleHomeRedirect\(/g) || []).length, 4)
  assert.match(loginSource, /watch\(currentUser,[\s\S]*scheduleHomeRedirect\(0, user\.id\)/)

  const coordinator = loginSource.slice(
    loginSource.indexOf('function scheduleHomeRedirect'),
    loginSource.indexOf('\nonLoad('),
  )
  assert.match(coordinator, /authorizeCurrentLoginReturn\(expectedUserId\)/)
  assert.match(coordinator, /peekAuthorizedLoginReturnIntent\(loginIntentNonce, navigationIntentOwner\(\)\)/)
  assert.match(coordinator, /destination \|\| '\/pages\/index\/index'/)
})

test('gate routes retain the authorized return until the gate clears', () => {
  assert.match(appSource, /RETURN_RESUME_GATE_PAGES[\s\S]*profile-recovery[\s\S]*suspended[\s\S]*reconsent/)
  assert.match(appSource, /const target = requiredGatePath\(\)[\s\S]*if \(target\) \{[\s\S]*enforceConsentGate\(\)[\s\S]*return/)
  assert.match(appSource, /consumeActiveAuthorizedLoginReturnIntent\(navigationIntentOwner\(\)\)/)
  const interceptor = appSource.slice(
    appSource.indexOf('function installGateNavigationInterceptors'),
    appSource.indexOf('\n/*', appSource.indexOf('function installGateNavigationInterceptors')),
  )
  assert.match(interceptor, /const target = requiredGatePath\(\)/)
  assert.match(interceptor, /if \(!target\)[\s\S]*leavingGate[\s\S]*consumeActiveAuthorizedLoginReturnIntent/)
  assert.match(interceptor, /if \(gateDestinationAllowed\(target,[\s\S]*args\.url = target/)
})

test('authorized login return is one-shot and A to B to A cannot revive it', () => {
  intent.clearLoginReturnIntent()
  const nonce = intent.stageLoginReturnIntent(
    '/pages/publish/index',
    anonymousOwner,
    { nonce: 'nonce-abcdefghij', now: 100 },
  )
  assert.equal(
    intent.authorizeLoginReturnIntent(nonce, accountAOwner, { now: 200 }),
    true,
  )
  assert.equal(
    intent.peekAuthorizedLoginReturnIntent(nonce, accountAOwner, { now: 300 }),
    '/pages/publish/index',
  )
  assert.equal(
    intent.peekAuthorizedLoginReturnIntent(nonce, accountBOwner, { now: 301 }),
    null,
    'B mismatch permanently revokes the record',
  )
  assert.equal(
    intent.consumeAuthorizedLoginReturnIntent(nonce, accountAOwner, { now: 302 }),
    null,
    'switching back to A cannot revive the revoked target',
  )
})

test('publish context is enum-only, single-use, and bound to the account identity', () => {
  const wanted = { listingType: 'wanted', category: 'books' }
  intent.stagePublishNavigationIntent(wanted, accountAOwner)
  assert.deepEqual(intent.consumePublishNavigationIntent(accountAOwner), wanted)
  assert.equal(intent.consumePublishNavigationIntent(accountAOwner), null)
  intent.stagePublishNavigationIntent(wanted, accountAOwner)
  assert.equal(intent.consumePublishNavigationIntent(accountBOwner), null)
  assert.equal(intent.consumePublishNavigationIntent(accountAOwner), null)
  for (const value of [{ listingType: 'bad' }, { listingType: 'sell', category: 'unknown' }, { listingType: 'wanted', category: { id: 'books' } }]) {
    assert.equal(intent.parsePublishNavigationIntent(value), null)
  }
})

test('publish login return carries public context across authentication without allowing arbitrary parameters', () => {
  const target = '/pages/publish/index?listingType=wanted&category=books'
  const nonce = intent.stageLoginReturnIntent(target, anonymousOwner, { nonce: 'publish-nonce-12345', now: 100 })
  assert.ok(nonce)
  assert.equal(intent.canonicalReturnRoute(intent.parseReturnRoute(target, 'login')), '/pages/publish/index?category=books&listingType=wanted')
  for (const query of ['listingType=bad', 'category=books', 'listingType=sell&category=unknown', 'listingType=sell&listingType=wanted', 'listingType=sell&next=https://evil.invalid', 'listingType=sell&title=private']) {
    assert.equal(intent.parseReturnRoute('/pages/publish/index?' + query, 'login'), null)
  }
})

test('event login returns accept only the three event routes and canonical detail identifiers', () => {
  const upperId = 'AAAAAAAA-AAAA-4AAA-8AAA-AAAAAAAAAAAA'
  const lowerId = upperId.toLowerCase()
  const detailPath = '/pages/event/detail/index'
  const detailTarget = `${detailPath}?id=${upperId}`
  const canonicalDetail = `${detailPath}?id=${lowerId}`
  // The list and an event are read without an account, so a first visit opens them (D-70 V3, D-72).
  // Starting an event needs a sign-in, so a first visit does not open it.
  for (const [target, route, firstVisit] of [
    ['/pages/events/index', { path: '/pages/events/index', params: {} }, true],
    ['/pages/event/create/index', { path: '/pages/event/create/index', params: {} }, false],
    [detailTarget, { path: detailPath, params: { id: lowerId } }, true],
  ]) {
    assert.deepEqual(intent.parseReturnRoute(target, 'login'), route)
    assert.deepEqual(intent.parseReturnRoute(target, 'welcome'), firstVisit ? route : null)
  }
  for (const target of [
    detailPath, `${detailPath}?id=bad`, `${detailTarget}&extra=1`,
    `/pages/events/index?id=${upperId}`, '/pages/events/index?extra=1',
    `/pages/event/create/index?id=${upperId}`, '/pages/event/create/index?extra=1',
    `/pages/event/detail/extra/index?id=${upperId}`, '/pages/event/login/index',
    `/pages/event/../detail/index?id=${upperId}`, '/pages/a/b/c',
  ]) assert.equal(intent.parseReturnRoute(target, 'login'), null, target)
  assert.equal(intent.loginReturnRouteFromPage({ $page: { fullPath: detailTarget } }), canonicalDetail)
  assert.equal(intent.loginReturnRouteFromPage({
    route: 'pages/event/detail/index', options: { id: upperId },
  }), canonicalDetail)
  intent.clearLoginReturnIntent()
  try {
    assert.equal(intent.stageLoginReturnIntent(detailTarget, anonymousOwner, {
      nonce: 'nonce-events12345', now: 100,
    }), 'nonce-events12345')
  } finally {
    intent.clearLoginReturnIntent()
  }
})

/*
 * D-70 V3. SPEC 4.4 gives each view of the community an address, and a topic's address may name
 * one reply. A reply notice opens its topic at the instant of the reply instead. A first visit
 * opens those addresses and a sign-in comes back to them, each parameter checked on its own.
 */
const compiledModule = async path => {
  const source = await readFile(new URL(path, import.meta.url), 'utf8')
  const compiled = ts.transpileModule(source, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 },
  }).outputText
  return import(`data:text/javascript;base64,${Buffer.from(compiled).toString('base64')}`)
}
const { POST_CATEGORIES } = await compiledModule('../src/utils/communityPost.ts')
const { notificationDestination } = await compiledModule('../src/api/notifications.ts')
const PLAZA = '/pages/plaza/index'
const TOPIC_ID = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'
const REPLY_ID = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd'
const REPLY_AT = '2026-11-02T00:00:09.123456+00:00'
const TOPIC = `/pages/post/index?id=${TOPIC_ID}`
// The address a reply notice opens, as the notification list builds it.
const replyNoticeTarget = notificationDestination({
  id: 'notice-1', user_id: accountAOwner.userId, type: 'post_comment', title: '',
  body: `comment_reply:${TOPIC_ID}`, item_id: null, is_read: false, created_at: REPLY_AT,
}).url
const sharedLinks = [
  ...POST_CATEGORIES.map(board => [`${PLAZA}?board=${board}`, { path: PLAZA, params: { board } }]),
  [`${PLAZA}?view=all`, { path: PLAZA, params: { view: 'all' } }],
  [`${TOPIC}&comment=${REPLY_ID.toUpperCase()}`, { path: '/pages/post/index', params: { id: TOPIC_ID, comment: REPLY_ID } }],
  [replyNoticeTarget, { path: '/pages/post/index', params: { id: TOPIC_ID, reply_at: REPLY_AT } }],
]

test('a first visit and a sign-in both return to a board, to all discussions and to a reply in a topic', () => {
  assert.ok(POST_CATEGORIES.length > 0, 'the boards the page knows were read')
  assert.match(replyNoticeTarget, /&reply_at=/)
  for (const [target, route] of sharedLinks) {
    for (const purpose of ['welcome', 'login']) {
      assert.deepEqual(intent.parseReturnRoute(target, purpose), route, `${purpose}: ${target}`)
      // What is kept names the same place again: nothing is lost between staging and the return.
      assert.deepEqual(intent.parseReturnRoute(intent.canonicalReturnRoute(route), purpose), route)
    }
    assert.deepEqual(
      intent.welcomeRouteFromLaunch({ path: 'pages/index/index', query: {} }, `#${target}`),
      route,
      `first visit: ${target}`,
    )
    assert.equal(
      intent.loginReturnRouteFromPage({ $page: { fullPath: target } }),
      intent.canonicalReturnRoute(route),
      `sign-in: ${target}`,
    )
  }
  // The mini program has no address bar: a path that carries the view arrives as page options.
  assert.equal(
    intent.loginReturnRouteFromPage({ route: 'pages/plaza/index', options: { board: 'campus-life' } }),
    `${PLAZA}?board=campus-life`,
  )
})

test('a sign-in from a board or from a reply link comes back there once', () => {
  for (const [target, route] of sharedLinks) {
    intent.clearLoginReturnIntent()
    const nonce = intent.stageLoginReturnIntent(target, anonymousOwner, { nonce: 'nonce-shared-link1', now: 100 })
    assert.equal(nonce, 'nonce-shared-link1', target)
    assert.equal(intent.authorizeLoginReturnIntent(nonce, accountAOwner, { now: 200 }), true)
    const destination = intent.canonicalReturnRoute(route)
    assert.equal(intent.consumeActiveAuthorizedLoginReturnIntent(accountAOwner, { now: 300 }), destination)
    assert.equal(intent.consumeActiveAuthorizedLoginReturnIntent(accountAOwner, { now: 301 }), null)
  }
  intent.clearLoginReturnIntent()
})

// SPEC 4.4: an unknown board or view is not an error. The page opens the community home.
test('an unknown board or view returns to the community home, as the page itself opens it', () => {
  const home = { path: PLAZA, params: {} }
  for (const query of ['board=unknown', 'board=', 'view=unknown', 'view=', 'view=ALL', 'board=unknown&view=unknown']) {
    for (const purpose of ['welcome', 'login']) {
      assert.deepEqual(intent.parseReturnRoute(`${PLAZA}?${query}`, purpose), home, `${purpose}: ${query}`)
    }
  }
  // The page reads an unknown board beside a known view as that view.
  assert.deepEqual(
    intent.parseReturnRoute(`${PLAZA}?board=unknown&view=all`, 'welcome'),
    { path: PLAZA, params: { view: 'all' } },
  )
})

test('board, view, comment and reply_at are refused when malformed, repeated or on another page', () => {
  const instant = encodeURIComponent('2026-11-02T00:00:09Z')
  for (const target of [
    // A reply is named by its id.
    `${TOPIC}&comment=bad`, `${TOPIC}&comment=`, `${TOPIC}&comment=${REPLY_ID}&comment=${REPLY_ID}`,
    // A reply instant is an ISO time that parses, of bounded length.
    `${TOPIC}&reply_at=yesterday`, `${TOPIC}&reply_at=`, `${TOPIC}&reply_at=2026-11-02`,
    `${TOPIC}&reply_at=${encodeURIComponent('2026-13-45T00:00:09Z')}`,
    `${TOPIC}&reply_at=${encodeURIComponent(`2026-11-02T00:00:09.${'1'.repeat(40)}Z`)}`,
    `${TOPIC}&reply_at=${instant}&reply_at=${instant}`,
    `${TOPIC}&reply_at=${encodeURIComponent(encodeURIComponent(REPLY_AT))}`,
    // Each parameter belongs to one page.
    `${PLAZA}?comment=${REPLY_ID}`, `${PLAZA}?reply_at=${instant}`, `${PLAZA}?id=${TOPIC_ID}`,
    `/pages/detail/index?id=${TOPIC_ID}&comment=${REPLY_ID}`,
    `/pages/event/detail/index?id=${TOPIC_ID}&reply_at=${instant}`,
    `${TOPIC}&board=campus-life`, `${TOPIC}&view=all`, '/pages/events/index?view=all',
    // Repeated or unknown parameters beside a known one.
    `${PLAZA}?board=campus-life&board=local-deals`, `${PLAZA}?view=all&view=all`,
    `${PLAZA}?board=campus-life&next=https://evil.test`, `${TOPIC}&comment=${REPLY_ID}&extra=1`,
    `${PLAZA}?constructor=1`, `${PLAZA}?__proto__=1`, `${PLAZA}?toString=1`,
    // Encoded separators stay refused wherever they appear.
    `${PLAZA}?board=%2e%2e`, `${PLAZA}?board=campus-life%2f`, `${PLAZA}?view=all%5c`,
    // A topic is still named by its own id.
    `/pages/post/index?comment=${REPLY_ID}`, `/pages/post/index?reply_at=${instant}`,
  ]) {
    assert.equal(intent.parseReturnRoute(target, 'welcome'), null, `welcome: ${target}`)
    assert.equal(intent.parseReturnRoute(target, 'login'), null, `login: ${target}`)
  }
})

test('pages that need an account stay out of the first-visit return', () => {
  for (const target of [
    '/pages/event/create/index', '/pages/publish/index', '/pages/publish/index?listingType=sell',
    `/pages/publish/edit?id=${TOPIC_ID}`, '/pages/messages/index', '/pages/profile/edit',
    '/pages/notifications/index', '/pages/my-topics/index', '/pages/my-items/index',
    '/pages/following/index', '/pages/saved-searches/index', '/pages/blocked/index',
    '/pages/illini-verify/index', '/pages/admin/index',
  ]) assert.equal(intent.parseReturnRoute(target, 'welcome'), null, target)
})

// D-78 item 22: a sign-in started on one of the member's topic lists comes back to that list.
test('a sign-in from a topic list of the member comes back to that list', () => {
  const MY_TOPICS = '/pages/my-topics/index'
  for (const view of ['mine', 'watched', 'saved']) {
    const target = `${MY_TOPICS}?view=${view}`
    const route = { path: MY_TOPICS, params: { view } }
    assert.deepEqual(intent.parseReturnRoute(target, 'login'), route, target)
    assert.equal(intent.canonicalReturnRoute(intent.parseReturnRoute(target, 'login')), target)
    intent.clearLoginReturnIntent()
    const nonce = intent.stageLoginReturnIntent(target, anonymousOwner, { nonce: 'nonce-topic-list1', now: 100 })
    assert.equal(nonce, 'nonce-topic-list1', target)
    assert.equal(intent.authorizeLoginReturnIntent(nonce, accountAOwner, { now: 200 }), true)
    assert.equal(intent.consumeActiveAuthorizedLoginReturnIntent(accountAOwner, { now: 300 }), target)
  }
  intent.clearLoginReturnIntent()
  // The page opens an unknown view as its first list, so the return keeps the page and drops the view.
  assert.deepEqual(intent.parseReturnRoute(`${MY_TOPICS}?view=x`, 'login'), { path: MY_TOPICS, params: {} })
  assert.deepEqual(intent.parseReturnRoute(MY_TOPICS, 'login'), { path: MY_TOPICS, params: {} })
  assert.equal(intent.parseReturnRoute(`${MY_TOPICS}?view=mine&view=saved`, 'login'), null)
  assert.equal(intent.parseReturnRoute(`${MY_TOPICS}?view=saved&tab=saved`, 'login'), null)
})
