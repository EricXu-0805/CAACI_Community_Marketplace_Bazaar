import { test, expect, type Page } from '@playwright/test'
import { supabaseRefForBuild } from './supabase-ref'
import { CURRENT_CONSENT_VERSION } from '../src/legal'
import en from '../src/composables/i18n/messages/en'
import zh from '../src/composables/i18n/messages/zh'

// Mocked HTTP sessions must never reach the hosted Realtime service.
test.beforeEach(async ({ page }) => {
  await page.routeWebSocket(/\.supabase\.co(?:[:/]|$)/, socket => socket.close())
})

/**
 * A failed read must not render as "you have nothing".
 *
 * Every one of these surfaces holds its rows in a ref that starts empty, so a
 * rejected fetch leaves behind exactly the state a brand-new account has. The
 * pages then paint their designed empty art over it — "You haven't posted
 * anything yet", "No replies yet" — and the only correction is a toast that
 * is gone in a second and a half. On a flaky campus connection a seller is
 * told their listings are gone, and a plaza reader sees a header promising
 * twelve comments above a body saying nobody has commented.
 *
 * The plaza comment sheet already got this right (commentsError + a retry, at
 * pages/plaza/index.vue), which is the shape these follow.
 *
 * Session seeding is the same recipe as a11y-authenticated.spec.ts — the
 * boundary key is `<storageKey>-auth-boundary-v2` and its generation must
 * match the envelope's, or the fail-closed adapter discards the session; and
 * tos_version must equal CURRENT_CONSENT_VERSION or the consent gate
 * redirects. Kept local rather than shared so that spec stays untouched.
 */

const REF = supabaseRefForBuild()
const UID = '11111111-1111-4111-8111-111111111111'
const GEN = 'read-failure-generation-0001'
const POST = '55555555-5555-4555-8555-555555555555'
const OWNED_ITEM_ID = '22222222-2222-4222-8222-222222222222'
const SAVED_ITEM_ID = '33333333-3333-4333-8333-333333333333'
const COMMENT_ID = '44444444-4444-4444-8444-444444444444'

const PROFILE = {
  id: UID, nickname: 'Test User', avatar_url: null, tos_version: CURRENT_CONSENT_VERSION,
  suspension_level: 0, suspended_until: null, is_illini_verified: true, bio: 'hi', location: 'UIUC',
}
// comment_count is deliberately non-zero: the contradiction only shows when
// the header has a number to print.
const POST_ROW = {
  id: POST, user_id: UID, content: 'Anyone selling a rice cooker?', images: [],
  comment_count: 12, like_count: 3, created_at: '2026-08-01T00:00:00Z', profile: PROFILE,
}

const OWNED_ITEM_ROW = {
  id: OWNED_ITEM_ID, user_id: UID, title: 'Owned partition remains visible', description: 'mine',
  price: 25, category: 'other', condition: 'good', status: 'active', listing_type: 'sell',
  location: 'UIUC', images: [], view_count: 1,
  created_at: '2026-08-02T00:00:00Z', updated_at: '2026-08-02T00:00:00Z', profile: PROFILE,
}

const SAVED_ITEM_ROW = {
  ...OWNED_ITEM_ROW,
  id: SAVED_ITEM_ID,
  user_id: '99999999-9999-4999-8999-999999999999',
  title: 'Saved partition remains visible',
  profile: { ...PROFILE, id: '99999999-9999-4999-8999-999999999999', nickname: 'Seller' },
}

const COMMENT_ROW = {
  id: COMMENT_ID, post_id: POST, user_id: UID, content: 'Recovered comment stays scoped',
  parent_comment_id: null, like_count: 0, created_at: '2026-08-03T00:00:00Z', profile: PROFILE,
}

const READS_UNDER_TEST = [/\/rest\/v1\/items/, /\/rest\/v1\/favorites/, /\/rest\/v1\/post_comments/]

function fixtureFor(path: string): unknown {
  if (path.includes('/rpc/get_my_profile')) return PROFILE
  if (path.includes('/rpc/')) return []
  if (path.includes('/posts')) return [POST_ROW]
  if (path.includes('/profiles')) return [PROFILE]
  return []
}

async function seedSession(page: Page) {
  await page.addInitScript(([ref, uid, gen]) => {
    localStorage.setItem('welcomed', '1')
    localStorage.setItem('lang', 'en')
    localStorage.setItem('theme_pref', 'light')
    localStorage.setItem(`sb-${ref}-auth-token`, JSON.stringify({
      tag: 'caaci-auth-value-v2', generation: gen,
      value: JSON.stringify({
        access_token: 'stub', token_type: 'bearer', expires_in: 3600,
        expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: 'stub',
        user: { id: uid, email: 'a@illinois.edu', aud: 'authenticated', role: 'authenticated' },
      }),
    }))
    localStorage.setItem(`sb-${ref}-auth-token-auth-boundary-v2`, JSON.stringify({
      v: 2, mode: 'allowed', generation: gen,
    }))
  }, [REF, UID, GEN] as const)
}

async function serve(page: Page, { failReads }: { failReads: boolean }) {
  await page.route('**/*.supabase.co/**', async route => {
    const path = route.request().url().replace(/^https:\/\/[^/]+/, '')
    if (failReads && READS_UNDER_TEST.some(re => re.test(path))) {
      return route.fulfill({ status: 500, contentType: 'application/json', body: '{"message":"boom"}' })
    }
    await route.fulfill({
      status: 200, contentType: 'application/json',
      headers: { 'content-range': '0-1/2' }, body: JSON.stringify(fixtureFor(path)),
    })
  })
}

type ControlledEndpoint = 'items' | 'favorites' | 'posts' | 'post_comments'

type ControlledReadState = {
  failing: ControlledEndpoint | null
  delayed: ControlledEndpoint | null
  delayMs: number
  requests: Record<ControlledEndpoint, number>
}

function endpointFor(pathname: string): ControlledEndpoint | null {
  if (pathname.endsWith('/rest/v1/items')) return 'items'
  if (pathname.endsWith('/rest/v1/favorites')) return 'favorites'
  if (pathname.endsWith('/rest/v1/posts')) return 'posts'
  if (pathname.endsWith('/rest/v1/post_comments')) return 'post_comments'
  return null
}

function partitionFixture(path: string): unknown {
  if (path.includes('/rest/v1/items')) return [OWNED_ITEM_ROW]
  if (path.includes('/rest/v1/favorites')) {
    // profile asks for both the id set and the joined item rows. Keep those
    // wire shapes distinct or a false fixture can make one branch look green.
    const decoded = decodeURIComponent(path)
    if (decoded.includes('item:items')) return [{ item_id: SAVED_ITEM_ID, item: SAVED_ITEM_ROW }]
    return [{ item_id: SAVED_ITEM_ID }]
  }
  if (path.includes('/rest/v1/post_comments')) return [COMMENT_ROW]
  return fixtureFor(path)
}

async function serveControlled(page: Page, state: ControlledReadState) {
  await page.route('**/*.supabase.co/**', async route => {
    const url = new URL(route.request().url())
    const path = `${url.pathname}${url.search}`
    const endpoint = endpointFor(url.pathname)
    if (endpoint) {
      state.requests[endpoint] += 1
      if (state.failing === endpoint) {
        return route.fulfill({ status: 500, contentType: 'application/json', body: '{"message":"boom"}' })
      }
      if (state.delayed === endpoint && state.delayMs > 0) {
        await new Promise(resolve => setTimeout(resolve, state.delayMs))
      }
    }
    await route.fulfill({
      status: 200, contentType: 'application/json',
      headers: { 'content-range': '0-0/1' }, body: JSON.stringify(partitionFixture(path)),
    })
  })
}

function controlledState(failing: ControlledEndpoint): ControlledReadState {
  return {
    failing,
    delayed: null,
    delayMs: 0,
    requests: { items: 0, favorites: 0, posts: 0, post_comments: 0 },
  }
}

async function visibleText(page: Page, route: string): Promise<string[]> {
  await page.goto(`/#/${route}`, { waitUntil: 'networkidle' })
  const deadline = Date.now() + 15_000
  let previous: string[] = []
  while (Date.now() < deadline) {
    await page.waitForTimeout(200)
    const current = await page.evaluate(() => {
      const visible = (el: Element) => {
        const cs = getComputedStyle(el)
        if (cs.visibility === 'hidden' || cs.display === 'none') return false
        const r = el.getBoundingClientRect()
        return r.width >= 2 && r.height >= 2
      }
      return [...document.querySelectorAll('*')]
        .filter(el => [...el.childNodes].some(n => n.nodeType === 3 && n.textContent!.trim()) && visible(el))
        .map(el => el.textContent!.trim().replace(/\s+/g, ' ').slice(0, 60))
    })
    if (current.length && current.join('|') === previous.join('|')) return current
    previous = current
  }
  return previous
}

const CLAIMS_EMPTY = /haven't posted anything|no listings|haven't saved|No saved|No replies yet|nothing yet/i

const SURFACES = [
  { label: 'my items', route: 'pages/my-items/index' },
  { label: 'profile', route: 'pages/profile/index' },
  { label: 'post detail', route: `pages/post/index?id=${POST}` },
]

for (const { label, route } of SURFACES) {
  test(`${label}: a failed read reports the failure instead of an empty account`, async ({ page }) => {
    await seedSession(page)
    await serve(page, { failReads: true })

    const texts = await visibleText(page, route)
    const joined = texts.join(' | ')

    expect(joined, `${label} never told the reader the load failed`).toMatch(/Failed to load/i)
    expect(joined, `${label} still claims the account is empty after a failed read`).not.toMatch(CLAIMS_EMPTY)
  })
}

test('post detail never shows a comment count above "no comments"', async ({ page }) => {
  await seedSession(page)
  await serve(page, { failReads: true })

  const joined = (await visibleText(page, `pages/post/index?id=${POST}`)).join(' | ')
  // The count comes from the post row and stays truthful; it is the body that
  // must not contradict it.
  expect(joined).toMatch(/Replies \(12\)/)
  expect(joined, 'the header promised 12 comments and the body said there are none').not.toMatch(/No replies yet/i)
})

/**
 * The control. Without it every assertion above is satisfied by deleting the
 * empty states outright, which would be a worse app and a green suite.
 */
test('a genuinely empty account still gets its designed empty state', async ({ page }) => {
  await seedSession(page)
  await serve(page, { failReads: false })

  const joined = (await visibleText(page, 'pages/my-items/index')).join(' | ')
  expect(joined, 'the empty state disappeared instead of being made conditional').toMatch(CLAIMS_EMPTY)
  expect(joined, 'a healthy empty account must not be reported as a failure').not.toMatch(/Failed to load/i)
})

const EMPTY_ACTIONS = [
  { label: 'inbox', route: 'pages/messages/index', scope: '.empty', key: 'discovery.browse', target: 'pages/index/index', endpoint: 'conversations' },
  { label: 'listed grid', route: 'pages/my-items/index', scope: '#my-items-panel', key: 'home.publishSell', target: 'pages/publish/index', endpoint: 'items' },
  { label: 'saved grid', route: 'pages/my-items/index?tab=saved', scope: '#my-items-panel', key: 'discovery.browse', target: 'pages/index/index', endpoint: 'favorites' },
  { label: 'profile listings', route: 'pages/profile/index', scope: '#profile-listings-panel', key: 'home.publishSell', target: 'pages/publish/index', endpoint: 'items' },
  { label: 'profile favorites', route: 'pages/profile/index', scope: '.empty-mini', key: 'discovery.browse', target: 'pages/index/index', endpoint: 'favorites' },
] as const

for (const lang of ['en', 'zh'] as const) {
  const words = lang === 'en' ? en : zh
  for (const surface of EMPTY_ACTIONS) {
    test(`empty action: ${surface.label} opens its next page in ${lang}`, async ({ page }) => {
      await seedSession(page)
      await page.addInitScript(value => localStorage.setItem('lang', value), lang)
      await serve(page, { failReads: false })
      await page.goto(`/#/${surface.route}`)
      const action = page.locator(surface.scope).getByRole('button', { name: words[surface.key], exact: true })
      await expect(action).toBeVisible()
      await action.click()
      await expect(page).toHaveURL(surface.target === 'pages/index/index' ? /#\/$/ : new RegExp(`#/${surface.target}$`))
      if (surface.target === 'pages/index/index') await expect(page.locator('.feed-mode')).toBeVisible()
      if (surface.key === 'home.publishSell') {
        await expect(page.locator('.lt-seg.on')).toContainText(words['publish.typeSell'])
      }
    })
  }
}

for (const route of ['pages/my-items/index', 'pages/profile/index']) {
  test(`empty action: selling starts fresh after a wanted form from ${route}`, async ({ page }) => {
    await seedSession(page)
    await serve(page, { failReads: false })
    await page.goto('/#/pages/index/index')
    await page.getByRole('tab', { name: en['home.tabWanted'], exact: true }).click()
    await page.locator('.cat-bar').getByRole('button', { name: en['cat.rideshare'], exact: true }).click()
    await page.locator('.feed-publish').click()
    await expect(page.locator('.lt-seg.on')).toContainText(en['publish.typeWanted'])
    await page.evaluate(url => {
      const navigation = (window as any).uni
      return url === '/pages/profile/index' ? navigation.switchTab({ url }) : navigation.navigateTo({ url })
    }, `/${route}`)
    const action = page.locator('.empty, .empty-mini').getByRole('button', { name: en['home.publishSell'], exact: true })
    await expect(action).toBeVisible()
    await action.click()
    await expect(page.locator('.lt-seg.on')).toContainText(en['publish.typeSell'])
    await expect(page.locator('.field-value').first()).not.toContainText(en['cat.rideshare'])
  })

  test(`empty action: a restricted account stays on ${route}`, async ({ page }) => {
    await seedSession(page)
    await serve(page, { failReads: false })
    await page.route('**/rest/v1/rpc/get_my_profile', route => route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({ ...PROFILE, suspension_level: 2, suspended_until: '2099-01-01T00:00:00Z' }),
    }))
    await page.goto(`/#/${route}`)
    const action = page.locator('.empty, .empty-mini').getByRole('button', { name: en['home.publishSell'], exact: true })
    await expect(action).toBeVisible()
    await action.click()
    await expect(page.locator('.uni-simple-toast__text')).toBeVisible()
    await expect(page).toHaveURL(new RegExp(`#/${route}$`))
  })
}

for (const surface of EMPTY_ACTIONS) {
  for (const state of ['loading', 'failed', 'row'] as const) {
    test(`empty action control: ${surface.label} has no action while ${state}`, async ({ page }) => {
      await seedSession(page)
      await serve(page, { failReads: false })
      let release!: () => void
      const held = new Promise<void>(resolve => { release = resolve })
      await page.route(`**/rest/v1/${surface.endpoint}?**`, async route => {
        if (state === 'loading') await held
        const row = surface.endpoint === 'favorites'
          ? { item_id: SAVED_ITEM_ID, item: SAVED_ITEM_ROW }
          : surface.endpoint === 'conversations'
            ? { id: COMMENT_ID, buyer_id: UID, seller_id: SAVED_ITEM_ROW.user_id, buyer: PROFILE, seller: SAVED_ITEM_ROW.profile, item: SAVED_ITEM_ROW, latest_messages: [], created_at: OWNED_ITEM_ROW.created_at, last_message_at: OWNED_ITEM_ROW.created_at }
            : OWNED_ITEM_ROW
        await route.fulfill({
          status: state === 'failed' ? 503 : 200,
          contentType: 'application/json',
          body: JSON.stringify(state === 'failed' ? { message: 'unavailable' }
            : state === 'row' && !new URL(route.request().url()).searchParams.get('id')?.startsWith('gt.') ? [row] : []),
        })
      })
      const requested = page.waitForRequest(request => new URL(request.url()).pathname.endsWith(`/rest/v1/${surface.endpoint}`))
      await page.goto(`/#/${surface.route}`)
      await requested
      try {
        if (state === 'loading') {
          await expect(page.locator(surface.endpoint === 'conversations' ? '.conv-skel' : `${surface.scope}[aria-busy=true]`).first()).toBeVisible()
        } else if (state === 'failed') {
          await expect(page.locator(surface.scope).getByText(en['error.loadFailed'], { exact: true })).toBeVisible()
        } else {
          await expect(page.locator(surface.endpoint === 'conversations' ? '.conv-row' : surface.scope === '.empty-mini' ? '.fav-card' : `${surface.scope} .card, ${surface.scope} .horz-card`).first()).toBeVisible()
        }
        await expect(page.locator(surface.scope).getByRole('button', { name: en[surface.key], exact: true })).toHaveCount(0)
      } finally {
        release()
      }
    })
  }
}

test('empty action control: sold tabs have no next action', async ({ page }) => {
  await seedSession(page)
  await serve(page, { failReads: false })
  await page.goto('/#/pages/my-items/index?tab=sold')
  await expect(page.locator('#my-items-panel .empty-text')).toBeVisible()
  await expect(page.locator('#my-items-panel [role=button]')).toHaveCount(0)
  await page.goto('/#/pages/profile/index')
  await page.getByRole('tab', { name: en['profile.tabSold'], exact: true }).click()
  await expect(page.locator('#profile-listings-panel .empty-mini-text')).toBeVisible()
  await expect(page.locator('#profile-listings-panel [role=button]')).toHaveCount(0)
})

test('profile preserves saved rows when listings fail, and retry never flashes a healthy empty listing', async ({ page }) => {
  const state = controlledState('items')
  await seedSession(page)
  await serveControlled(page, state)

  await visibleText(page, 'pages/profile/index')
  await expect(page.locator('#profile-listings-panel').getByText('Failed to load', { exact: true })).toBeVisible()
  await expect(
    page.getByRole('button', { name: SAVED_ITEM_ROW.title, exact: true }),
    'a failed listings endpoint erased the independently successful favorites partition',
  ).toBeVisible()

  const requestsBeforeRetry = state.requests.items
  state.failing = null
  state.delayed = 'items'
  state.delayMs = 1_500
  await page.getByRole('button', { name: 'Retry', exact: true }).click()
  await expect.poll(() => state.requests.items).toBeGreaterThan(requestsBeforeRetry)

  await expect(
    page.getByText("You haven't posted anything yet", { exact: true }),
    'retry temporarily advertised a healthy empty account while the listings request was still pending',
  ).toHaveCount(0)
  await expect(page.getByRole('button', { name: SAVED_ITEM_ROW.title, exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: OWNED_ITEM_ROW.title, exact: true })).toBeVisible()
})

test('my items preserves listed rows when favorites fail, and retry never flashes a healthy empty saved tab', async ({ page }) => {
  const state = controlledState('favorites')
  await seedSession(page)
  await serveControlled(page, state)

  await visibleText(page, 'pages/my-items/index')
  await expect(
    page.getByRole('button', { name: OWNED_ITEM_ROW.title, exact: true }),
    'a failed favorites endpoint erased the independently successful listings partition',
  ).toBeVisible()

  await page.getByRole('tab', { name: /My Favorites/i }).click()
  await expect(page.locator('#my-items-panel').getByText('Failed to load', { exact: true })).toBeVisible()
  const requestsBeforeRetry = state.requests.favorites
  state.failing = null
  state.delayed = 'favorites'
  state.delayMs = 1_500
  await page.getByRole('button', { name: 'Retry', exact: true }).click()
  await expect.poll(() => state.requests.favorites).toBeGreaterThan(requestsBeforeRetry)

  await expect(
    page.getByText('No saved items yet', { exact: true }),
    'retry temporarily advertised a healthy empty saved list while the request was still pending',
  ).toHaveCount(0)
  await expect(page.getByRole('button', { name: SAVED_ITEM_ROW.title, exact: true })).toBeVisible()
})

test('comment retry is scoped to comments and keeps the loaded post alive', async ({ page }) => {
  const state = controlledState('post_comments')
  await seedSession(page)
  await serveControlled(page, state)

  await visibleText(page, `pages/post/index?id=${POST}`)
  await expect(page.getByText(POST_ROW.content, { exact: true })).toBeVisible()
  await expect(page.getByText('Failed to load', { exact: true })).toBeVisible()
  const postRequestsBeforeRetry = state.requests.posts
  const commentRequestsBeforeRetry = state.requests.post_comments

  state.failing = null
  state.delayed = 'post_comments'
  state.delayMs = 1_500
  await page.getByRole('button', { name: 'Retry', exact: true }).click()
  await expect.poll(() => state.requests.post_comments).toBeGreaterThan(commentRequestsBeforeRetry)

  expect(state.requests.posts, 'comment retry reloaded the already-valid main post').toBe(postRequestsBeforeRetry)
  await expect(page.getByText(POST_ROW.content, { exact: true })).toBeVisible()
  await expect(
    page.getByText('No replies yet', { exact: true }),
    'comment retry flashed a healthy empty thread while the retry was pending',
  ).toHaveCount(0)
  await expect(page.getByText(COMMENT_ROW.content, { exact: true })).toBeVisible()
  expect(state.requests.posts, 'comment recovery invalidated and fetched the main post').toBe(postRequestsBeforeRetry)
})

/**
 * A failed SECOND page must not take the first one down with it.
 *
 * Both of these list pages held their error state in front of the list
 * (`v-else-if="loadError && !loading"`), so a rejected pagination request
 * replaced rows the reader was already looking at with a full-screen "Failed
 * to load". The home feed keeps its error block after the list, which makes an
 * initial failure fill the screen (nothing was loaded) and a load-more failure
 * read as a footer under the rows that survived — the shape these two follow.
 */

const FOLLOW_PAGE_SIZE = 30
const PLAZA_PAGE_SIZE = 20

function followRows(count: number, offset: number): unknown[] {
  return Array.from({ length: count }, (_, i) => {
    const n = offset + i + 1
    const id = `66666666-6666-4666-8666-${String(n).padStart(12, '0')}`
    return {
      created_at: `2026-08-01T00:00:${String(n % 60).padStart(2, '0')}Z`,
      followee_id: id,
      followee: { ...PROFILE, id, nickname: `Followed ${n}` },
    }
  })
}

function postRows(count: number, offset: number): unknown[] {
  return Array.from({ length: count }, (_, i) => {
    const n = offset + i + 1
    return {
      ...POST_ROW,
      id: `77777777-7777-4777-8777-${String(n).padStart(12, '0')}`,
      content: `Paged post ${n}`,
      comment_count: 0,
      last_activity_at: POST_ROW.created_at,
    }
  })
}

type PagedState = { pageRequests: Record<number, number>; failPagesFrom: number }

/**
 * How many rows come before the page a read asks for. The follow list sends an
 * offset. The plaza lists (P3.4) name the last row they have instead:
 * `or=(<column>.lt.<at>,and(<column>.eq.<at>,id.lt.<id>))`, with no offset.
 * postRows numbers its ids from 1, so the number in that id is the count.
 */
function rowsBefore(query: URLSearchParams): number {
  const after = /\.lt\.[^,]+,and\(\w+\.eq\.[^,]+,id\.lt\.([^)]+)\)/.exec(query.get('or') || '')
  const offset = Number.parseInt(after ? after[1].slice(-12) : query.get('offset') || '0', 10)
  return Number.isNaN(offset) ? 0 : offset
}

/**
 * Serves `endpoint` a page at a time, keyed off where the read says it
 * starts (rowsBefore), so which page is being asked for is what decides the
 * outcome — both of these pages fire their page-0 request twice (onMounted,
 * then again once auth hydrates), and counting requests instead would fail an
 * initial load and never reach pagination at all. failPagesFrom: 0 is an
 * initial failure, 1 is a load-more failure with a healthy first page already
 * on screen.
 */
async function servePaged(
  page: Page,
  endpoint: string,
  pageSize: number,
  rowsFor: (count: number, offset: number) => unknown[],
  state: PagedState,
) {
  await page.route('**/*.supabase.co/**', async route => {
    const url = new URL(route.request().url())
    const path = `${url.pathname}${url.search}`
    if (url.pathname.endsWith(endpoint)) {
      const pageIndex = Math.floor(rowsBefore(url.searchParams) / pageSize)
      state.pageRequests[pageIndex] = (state.pageRequests[pageIndex] ?? 0) + 1
      if (pageIndex >= state.failPagesFrom) {
        return route.fulfill({ status: 500, contentType: 'application/json', body: '{"message":"boom"}' })
      }
      return route.fulfill({
        status: 200, contentType: 'application/json',
        headers: { 'content-range': `0-${pageSize - 1}/*` },
        body: JSON.stringify(rowsFor(pageSize, pageIndex * pageSize)),
      })
    }
    await route.fulfill({
      status: 200, contentType: 'application/json',
      headers: { 'content-range': '0-0/1' }, body: JSON.stringify(fixtureFor(path)),
    })
  })
}

/**
 * uni's <scroll-view> emits scrolltolower off a real scroll event on whichever
 * descendant actually overflows, so drive that element rather than the window.
 * Silent when nothing overflows: the regression under test empties the list,
 * and what has to report that is the assertion below, not a helper throwing
 * about scrollability. With `top` it stops there instead of at the end.
 */
async function scrollFeedToBottom(page: Page, rootSelector: string, top?: number) {
  await page.evaluate(([sel, top]) => {
    const root = document.querySelector(sel)
    if (!root) return
    const candidates = [root, ...root.querySelectorAll('*')] as HTMLElement[]
    const scroller = candidates.find(el => {
      const cs = getComputedStyle(el)
      return /(auto|scroll)/.test(cs.overflowY) && el.scrollHeight > el.clientHeight + 4
    })
    if (!scroller) return
    scroller.scrollTop = top ?? scroller.scrollHeight
  }, [rootSelector, top] as const)
}

/**
 * uni's <scroll-view> drops a "reached the end" that comes within 200 ms of its last one, measured
 * with the scroll event's own time. One and the same time for every scroll event makes it drop every
 * one after the first, on any machine (as the last case of home-listing-progress.spec.ts does).
 */
async function sameScrollTime(page: Page) {
  await page.addInitScript(() => {
    const time = Object.getOwnPropertyDescriptor(Event.prototype, 'timeStamp')!.get!
    Object.defineProperty(Event.prototype, 'timeStamp', {
      configurable: true,
      get() { return this.type === 'scroll' ? 1000 : time.call(this) },
    })
  })
}

/** The rows of a list that ends after `total` of them. */
function endsAfter(rowsFor: (count: number, offset: number) => unknown[], total: number) {
  return (count: number, offset: number) => rowsFor(Math.max(0, Math.min(count, total - offset)), offset)
}

/** Reads of any page after the first, which both pages read twice. */
function laterReads(state: PagedState): number {
  return Object.entries(state.pageRequests)
    .reduce((sum, [index, count]) => sum + (Number(index) > 0 ? count : 0), 0)
}

test('following keeps its loaded people when the next page fails', async ({ page }) => {
  const state: PagedState = { pageRequests: {}, failPagesFrom: 1 }
  await seedSession(page)
  await servePaged(page, '/rest/v1/follows', FOLLOW_PAGE_SIZE, followRows, state)

  await page.goto('/#/pages/following/index', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('button', { name: 'Followed 1', exact: true })).toBeVisible()

  await expect.poll(async () => {
    await scrollFeedToBottom(page, '.list')
    return state.pageRequests[1] ?? 0
  }, { timeout: 15_000 }).toBeGreaterThan(0)

  await expect(page.getByText('Failed to load', { exact: true })).toBeVisible()
  await expect(
    page.getByRole('button', { name: 'Followed 1', exact: true }),
    'a failed second page erased the people already on screen',
  ).toBeVisible()
  await expect(
    page.getByRole('button', { name: `Followed ${FOLLOW_PAGE_SIZE}`, exact: true }),
    'a failed second page erased the people already on screen',
  ).toBeVisible()
  await expect(page.getByRole('button', { name: 'Retry', exact: true })).toBeVisible()
})

test('following reads on to its last person, one scroll to the end after another', async ({ page }) => {
  const state: PagedState = { pageRequests: {}, failPagesFrom: Infinity }
  await sameScrollTime(page)
  await seedSession(page)
  await servePaged(page, '/rest/v1/follows', FOLLOW_PAGE_SIZE, endsAfter(followRows, 75), state)

  await page.goto('/#/pages/following/index', { waitUntil: 'domcontentloaded' })
  const rows = page.locator('.people .person-row')
  await expect(rows).toHaveCount(FOLLOW_PAGE_SIZE)
  await expect.poll(async () => {
    await scrollFeedToBottom(page, '.list')
    return rows.count()
  }, { timeout: 15_000 }).toBe(75)
})

test('control: following reads nothing more while it rests in the middle or at its end', async ({ page }) => {
  const state: PagedState = { pageRequests: {}, failPagesFrom: Infinity }
  await sameScrollTime(page)
  await seedSession(page)
  await servePaged(page, '/rest/v1/follows', FOLLOW_PAGE_SIZE, endsAfter(followRows, 45), state)

  await page.goto('/#/pages/following/index', { waitUntil: 'domcontentloaded' })
  const rows = page.locator('.people .person-row')
  await expect(rows).toHaveCount(FOLLOW_PAGE_SIZE)
  await scrollFeedToBottom(page, '.list', 300)
  await page.waitForTimeout(600)
  expect(laterReads(state)).toBe(0)

  await expect.poll(async () => {
    await scrollFeedToBottom(page, '.list')
    return rows.count()
  }, { timeout: 15_000 }).toBe(45)
  const all = laterReads(state)
  await scrollFeedToBottom(page, '.list', 300)
  await page.waitForTimeout(250)
  await scrollFeedToBottom(page, '.list')
  await page.waitForTimeout(600)
  expect(laterReads(state)).toBe(all)
})

test('control: following asks for a next page that failed once, and not again by itself', async ({ page }) => {
  const state: PagedState = { pageRequests: {}, failPagesFrom: 1 }
  await sameScrollTime(page)
  await seedSession(page)
  await servePaged(page, '/rest/v1/follows', FOLLOW_PAGE_SIZE, followRows, state)

  await page.goto('/#/pages/following/index', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('.people .person-row')).toHaveCount(FOLLOW_PAGE_SIZE)
  await expect.poll(async () => {
    await scrollFeedToBottom(page, '.list')
    return state.pageRequests[1] ?? 0
  }, { timeout: 15_000 }).toBeGreaterThan(0)
  await expect(page.getByText('Failed to load', { exact: true })).toBeVisible()
  await page.waitForTimeout(600)
  expect(state.pageRequests[1]).toBe(1)
})

test('following still fills the screen with the failure when the first page fails', async ({ page }) => {
  const state: PagedState = { pageRequests: {}, failPagesFrom: 0 }
  await seedSession(page)
  await servePaged(page, '/rest/v1/follows', FOLLOW_PAGE_SIZE, followRows, state)

  await page.goto('/#/pages/following/index', { waitUntil: 'domcontentloaded' })
  await expect(page.getByText('Failed to load', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Retry', exact: true })).toBeVisible()
  await expect(
    page.getByText("You're not following anyone yet — follow sellers to find them here.", { exact: true }),
    'a failed first page was reported as an empty following list',
  ).toHaveCount(0)
})

// SPEC 6.2: the plaza's Following tab lists posts by the people the reader
// follows, so its pages fail and recover the way the other tabs' do.
test('plaza Following keeps its posts when the next page fails and retries that page for the same people', async ({ page }) => {
  const FOLLOWED = '88888888-8888-4888-8888-888888888888'
  const state: PagedState = { pageRequests: {}, failPagesFrom: 1 }
  const asked: { offset: string; authors: string | null }[] = []
  await seedSession(page)
  await servePaged(page, '/rest/v1/posts', PLAZA_PAGE_SIZE, postRows, state)
  // Routes added later are asked first: who the reader follows, and a note of whose posts each read asked for.
  await page.route('**/rest/v1/follows**', route => route.fulfill({
    contentType: 'application/json', body: JSON.stringify([{ followee_id: FOLLOWED }]),
  }))
  await page.route('**/rest/v1/posts**', route => {
    const query = new URL(route.request().url()).searchParams
    asked.push({ offset: String(rowsBefore(query)), authors: query.get('user_id') })
    return route.fallback()
  })

  await page.goto('/#/pages/plaza/index?view=all', { waitUntil: 'domcontentloaded' })
  await expect(page.getByText('Paged post 1', { exact: true })).toBeVisible()
  await page.getByRole('tab', { name: 'Following', exact: true }).click()
  await expect.poll(() => asked.at(-1)).toEqual({ offset: '0', authors: `in.(${FOLLOWED})` })
  await expect(page.getByText('Paged post 1', { exact: true })).toBeVisible()

  await expect.poll(async () => {
    await scrollFeedToBottom(page, '#plaza-feed-panel')
    return state.pageRequests[1] ?? 0
  }, { timeout: 15_000 }).toBeGreaterThan(0)
  const retryMore = page.getByRole('alert').getByRole('button', { name: "Couldn't load more. Tap to retry.", exact: true })
  await expect(retryMore).toBeVisible()
  await expect(page.getByText(`Paged post ${PLAZA_PAGE_SIZE}`, { exact: true })).toBeVisible()
  state.failPagesFrom = Infinity
  await retryMore.click()
  await expect(page.getByText(`Paged post ${PLAZA_PAGE_SIZE + 1}`, { exact: true })).toBeVisible()
  // The page that failed and its retry both asked for the followed people's posts.
  const secondPage = asked.filter(read => read.offset === String(PLAZA_PAGE_SIZE))
  expect(secondPage.length).toBeGreaterThanOrEqual(2)
  expect([...new Set(secondPage.map(read => read.authors))]).toEqual([`in.(${FOLLOWED})`])
  await expect(page.getByRole('alert')).toHaveCount(0)
})

test('plaza keeps its loaded posts when the next page fails', async ({ page }) => {
  const state: PagedState = { pageRequests: {}, failPagesFrom: 1 }
  await seedSession(page)
  await servePaged(page, '/rest/v1/posts', PLAZA_PAGE_SIZE, postRows, state)

  await page.goto('/#/pages/plaza/index?view=all', { waitUntil: 'domcontentloaded' })
  await expect(page.getByText('Paged post 1', { exact: true })).toBeVisible()

  await expect.poll(async () => {
    await scrollFeedToBottom(page, '#plaza-feed-panel')
    return state.pageRequests[1] ?? 0
  }, { timeout: 15_000 }).toBeGreaterThan(0)

  // A later page that failed leaves one line under the rows to retry it (SPEC 7).
  const retryMore = page.getByRole('alert').getByRole('button', { name: "Couldn't load more. Tap to retry.", exact: true })
  await expect(retryMore).toBeVisible()
  await expect(
    page.getByText('Paged post 1', { exact: true }),
    'a failed second page erased the posts already on screen',
  ).toBeVisible()
  await expect(
    page.getByText(`Paged post ${PLAZA_PAGE_SIZE}`, { exact: true }),
    'a failed second page erased the posts already on screen',
  ).toBeVisible()
  state.failPagesFrom = Infinity
  await retryMore.click()
  await expect(page.getByText(`Paged post ${PLAZA_PAGE_SIZE + 1}`, { exact: true })).toBeVisible()
  await expect(page.getByRole('alert')).toHaveCount(0)
})

test('plaza reads on to its last update, one scroll to the end after another', async ({ page }) => {
  const state: PagedState = { pageRequests: {}, failPagesFrom: Infinity }
  await sameScrollTime(page)
  await seedSession(page)
  await servePaged(page, '/rest/v1/posts', PLAZA_PAGE_SIZE, endsAfter(postRows, 50), state)

  await page.goto('/#/pages/plaza/index?view=all', { waitUntil: 'domcontentloaded' })
  const cards = page.locator('.posts .post-card')
  await expect(cards).toHaveCount(PLAZA_PAGE_SIZE)
  await expect.poll(async () => {
    await scrollFeedToBottom(page, '#plaza-feed-panel')
    return cards.count()
  }, { timeout: 15_000 }).toBe(50)
})

test('control: plaza reads nothing more while it rests in the middle or at its end', async ({ page }) => {
  const state: PagedState = { pageRequests: {}, failPagesFrom: Infinity }
  await sameScrollTime(page)
  await seedSession(page)
  await servePaged(page, '/rest/v1/posts', PLAZA_PAGE_SIZE, endsAfter(postRows, 30), state)

  await page.goto('/#/pages/plaza/index?view=all', { waitUntil: 'domcontentloaded' })
  const cards = page.locator('.posts .post-card')
  await expect(cards).toHaveCount(PLAZA_PAGE_SIZE)
  await scrollFeedToBottom(page, '#plaza-feed-panel', 300)
  await page.waitForTimeout(600)
  expect(laterReads(state)).toBe(0)

  await expect.poll(async () => {
    await scrollFeedToBottom(page, '#plaza-feed-panel')
    return cards.count()
  }, { timeout: 15_000 }).toBe(30)
  const all = laterReads(state)
  await scrollFeedToBottom(page, '#plaza-feed-panel', 300)
  await page.waitForTimeout(250)
  await scrollFeedToBottom(page, '#plaza-feed-panel')
  await page.waitForTimeout(600)
  expect(laterReads(state)).toBe(all)
})

test('control: plaza asks for a next page that failed once, and not again by itself', async ({ page }) => {
  const state: PagedState = { pageRequests: {}, failPagesFrom: 1 }
  await sameScrollTime(page)
  await seedSession(page)
  await servePaged(page, '/rest/v1/posts', PLAZA_PAGE_SIZE, postRows, state)

  await page.goto('/#/pages/plaza/index?view=all', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('.posts .post-card')).toHaveCount(PLAZA_PAGE_SIZE)
  await expect.poll(async () => {
    await scrollFeedToBottom(page, '#plaza-feed-panel')
    return state.pageRequests[1] ?? 0
  }, { timeout: 15_000 }).toBeGreaterThan(0)
  await expect(page.getByRole('alert').getByRole('button', { name: "Couldn't load more. Tap to retry.", exact: true })).toBeVisible()
  await page.waitForTimeout(600)
  expect(state.pageRequests[1]).toBe(1)
})

test('plaza reads on past a page that holds only people the reader has blocked', async ({ page }) => {
  const blocked = '88888888-8888-4888-8888-000000000001'
  const state: PagedState = { pageRequests: {}, failPagesFrom: Infinity }
  await sameScrollTime(page)
  await seedSession(page)
  // The second page is written by one person only, whom the reader has blocked.
  const rows = (count: number, offset: number) => postRows(count, offset).map(row => (
    offset === PLAZA_PAGE_SIZE ? { ...row, user_id: blocked, profile: { ...PROFILE, id: blocked } } : row))
  await servePaged(page, '/rest/v1/posts', PLAZA_PAGE_SIZE, endsAfter(rows, 50), state)
  await page.route('**/rest/v1/blocks?**', route => route.fulfill({
    status: 200, contentType: 'application/json', body: JSON.stringify([{ blocked_id: blocked }]),
  }))
  // The second page stays out until the look that follows the scroll has been made.
  let askedForSecond!: () => void
  const secondAsked = new Promise<void>(resolve => { askedForSecond = resolve })
  let release!: () => void
  const held = new Promise<void>(resolve => { release = resolve })
  await page.route('**/rest/v1/posts?**', async route => {
    if (rowsBefore(new URL(route.request().url()).searchParams) === PLAZA_PAGE_SIZE) {
      askedForSecond()
      await held
    }
    await route.fallback()
  })
  await page.clock.install({ time: new Date('2026-12-30T12:00:00Z') })

  await page.goto('/#/pages/plaza/index?view=all', { waitUntil: 'domcontentloaded' })
  const cards = page.locator('.posts .post-card')
  await expect(cards).toHaveCount(PLAZA_PAGE_SIZE)
  await page.clock.pauseAt(new Date('2026-12-30T12:10:00Z'))
  // One scroll to the end of the first page, and no other.
  await scrollFeedToBottom(page, '#plaza-feed-panel')
  await secondAsked
  await page.clock.runFor(300)
  release()
  await expect.poll(async () => {
    await page.clock.runFor(300)
    return cards.count()
  }, { timeout: 10_000 }).toBe(30)
})

test('plaza still fills the screen with the failure when the first page fails', async ({ page }) => {
  const state: PagedState = { pageRequests: {}, failPagesFrom: 0 }
  await seedSession(page)
  await servePaged(page, '/rest/v1/posts', PLAZA_PAGE_SIZE, postRows, state)

  await page.goto('/#/pages/plaza/index?view=all', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('alert').getByText("Couldn't load. Check your connection and try again.", { exact: true })).toBeVisible()
  await expect(page.getByRole('alert').getByRole('button', { name: 'Retry', exact: true })).toBeVisible()
  await expect(
    page.getByText('No topics yet.', { exact: false }),
    'a failed first page was reported as an empty plaza',
  ).toHaveCount(0)
})
