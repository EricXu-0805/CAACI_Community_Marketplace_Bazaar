import { test, expect, type Page } from '@playwright/test'
import { supabaseRefForBuild } from './supabase-ref'
import { CURRENT_CONSENT_VERSION } from '../src/legal'
import en from '../src/composables/i18n/messages/en'

/*
 * A member leaves the tab for an hour. When they come back the session has expired and the server
 * refuses to renew it. The auth client then says "signed out" twice in a row: once where the renewal
 * fails and once more after it. Each page empties what it held for the member and goes on as nobody.
 */
const REF = supabaseRefForBuild()
const UID = '11111111-1111-4111-8111-111111111111'
const GEN = 'refused-session-generation-0001'
const HOUR = 3_600_000
const PAGE_SIZE = 20
const PROFILE = {
  id: UID, nickname: 'Test User', avatar_url: null, tos_version: CURRENT_CONSENT_VERSION,
  suspension_level: 0, suspended_until: null, is_illini_verified: true, bio: '', location: 'UIUC',
}

test.beforeEach(async ({ page }) => {
  await page.routeWebSocket(/\.supabase\.co(?:[:/]|$)/, socket => socket.close())
  // The session's age is read from the page's clock, so an hour can pass while the tab is hidden.
  await page.clock.install()
  await page.addInitScript(([ref, uid, gen]) => {
    localStorage.setItem('welcomed', '1')
    localStorage.setItem('lang', 'en')
    localStorage.setItem('theme_pref', 'light')
    localStorage.setItem(`sb-${ref}-auth-token`, JSON.stringify({
      tag: 'caaci-auth-value-v2', generation: gen,
      value: JSON.stringify({
        access_token: 'stub', token_type: 'bearer', expires_in: 3600,
        expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: 'stub-refresh',
        user: { id: uid, email: 'member@example.test', aud: 'authenticated', role: 'authenticated' },
      }),
    }))
    localStorage.setItem(`sb-${ref}-auth-token-auth-boundary-v2`, JSON.stringify({ v: 2, mode: 'allowed', generation: gen }))
  }, [REF, UID, GEN] as const)
})

function topics(count: number, offset: number) {
  return Array.from({ length: count }, (_, i) => {
    const n = offset + i + 1
    return {
      id: `77777777-7777-4777-8777-${String(n).padStart(12, '0')}`, user_id: UID, content: `Paged post ${n}`,
      images: [], comment_count: 0, like_count: 0, created_at: '2026-08-01T00:00:00Z',
      last_activity_at: '2026-08-01T00:00:00Z', profile: PROFILE,
    }
  })
}

/** Answers every read; a list of topics never ends. Returns the offsets the lists that page by offset asked for. */
async function serve(page: Page) {
  const offsets: number[] = []
  await page.route('**/*.supabase.co/**', route => {
    const url = new URL(route.request().url())
    const json = (body: unknown, status = 200) => route.fulfill({
      status, contentType: 'application/json', headers: { 'content-range': '0-0/*' }, body: JSON.stringify(body),
    })
    if (url.pathname.endsWith('/auth/v1/token')) {
      return json({ code: 400, error_code: 'refresh_token_not_found', msg: 'Invalid Refresh Token: Refresh Token Not Found' }, 400)
    }
    if (url.pathname.endsWith('/rpc/get_my_profile')) return json(PROFILE)
    if (url.pathname.endsWith('/rest/v1/posts')) {
      const offset = url.searchParams.get('offset')
      if (offset !== null) offsets.push(Number(offset))
      return json(topics(PAGE_SIZE, Number(offset || 0)))
    }
    return json([])
  })
  return offsets
}

async function tabVisibility(page: Page, value: 'hidden' | 'visible') {
  await page.evaluate(value => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, value })
    Object.defineProperty(document, 'hidden', { configurable: true, value: value === 'hidden' })
    // The auth client listens on window, so the event has to bubble there.
    document.dispatchEvent(new Event('visibilitychange', { bubbles: true }))
  }, value)
}

/** Hidden for an hour, then back: the session has expired and its renewal is refused. */
async function refuseSessionOnReturn(page: Page) {
  const refused = page.waitForResponse(response => response.url().includes('/auth/v1/token') && response.status() === 400)
  await tabVisibility(page, 'hidden')
  // Only the date moves: no timer of the page runs meanwhile, so nothing renews the session before the return.
  await page.clock.setSystemTime(Date.now() + HOUR)
  await tabVisibility(page, 'visible')
  await refused
}

async function scrollFeedToBottom(page: Page) {
  await page.evaluate(() => {
    const root = document.querySelector('#plaza-feed-panel')
    if (!root) return
    const scroller = ([root, ...root.querySelectorAll('*')] as HTMLElement[]).find(el => (
      /(auto|scroll)/.test(getComputedStyle(el).overflowY) && el.scrollHeight > el.clientHeight + 4
    ))
    if (scroller) scroller.scrollTop = scroller.scrollHeight
  })
}

test('Hot starts again from its first pages after a session refused on return', async ({ page }) => {
  const offsets = await serve(page)
  await page.goto('/#/pages/plaza/index?view=all', { waitUntil: 'domcontentloaded' })
  await page.getByRole('tab', { name: en['plaza.tab.hot'], exact: true }).click()
  const cards = page.locator('.posts .post-card')
  await expect(cards).toHaveCount(PAGE_SIZE)
  await expect.poll(async () => {
    await scrollFeedToBottom(page)
    return cards.count()
  }, { timeout: 20_000 }).toBe(4 * PAGE_SIZE)

  // A look at the end that was still waiting when the tab was hidden may ask for one more page first.
  const before = offsets.length
  await refuseSessionOnReturn(page)
  await expect.poll(() => offsets.indexOf(0, before)).toBeGreaterThan(-1)
  await expect(cards).toHaveCount(PAGE_SIZE)
  const nextPage = () => offsets.slice(offsets.indexOf(0, before)).find(offset => offset > 0)
  await expect.poll(async () => {
    await scrollFeedToBottom(page)
    return nextPage()
  }, { timeout: 15_000 }).toBeDefined()
  expect(nextPage(), `the next page asked for after the first is the second (offsets asked: ${offsets.join(' ')})`).toBe(PAGE_SIZE)
  await expect(page.getByText(`Paged post ${PAGE_SIZE + 1}`, { exact: true })).toBeVisible()
})

/*
 * Counts what the page does once the session is refused: the sign-in records it writes (one for each
 * time it sends the reader to sign in), the times the auth client removes the session, and every
 * promise nobody handled.
 */
type Watched = Window & { __signIn: string[]; __removed: number; __rejections: string[] }
async function watchSignOut(page: Page) {
  await page.addInitScript(key => {
    const watched = window as unknown as Watched
    watched.__signIn = []
    watched.__removed = 0
    watched.__rejections = []
    const setItem = Storage.prototype.setItem
    Storage.prototype.setItem = function (name: string, value: string) {
      const nonce = /"nonce":"([^"]+)"/.exec(value)?.[1]
      if (name === 'caaci.login-return.v1' && value.includes('"state":"staged"') && nonce && !watched.__signIn.includes(nonce)) {
        watched.__signIn.push(nonce)
      }
      return setItem.call(this, name, value)
    }
    const removeItem = Storage.prototype.removeItem
    Storage.prototype.removeItem = function (name: string) {
      if (name === key) watched.__removed += 1
      return removeItem.call(this, name)
    }
    window.addEventListener('unhandledrejection', event => {
      const reason = event.reason as { errMsg?: string; message?: string } | undefined
      watched.__rejections.push(String(reason?.errMsg || reason?.message || reason))
    })
  }, `sb-${REF}-auth-token`)
}
const watched = <K extends keyof Watched>(page: Page, name: K) => page.evaluate(name => (window as unknown as Watched)[name], name)

test('saved searches send a session refused on return to sign in once', async ({ page }) => {
  await serve(page)
  await watchSignOut(page)
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto('/#/pages/saved-searches/index', { waitUntil: 'domcontentloaded' })
  await expect(page.getByText(en['savedSearch.empty'], { exact: true })).toBeVisible()
  expect(await watched(page, '__removed')).toBe(0)

  await refuseSessionOnReturn(page)
  // Both "signed out" have been said, and the sign-in page has opened.
  await expect.poll(() => watched(page, '__removed')).toBe(2)
  await expect(page).toHaveURL(/#\/pages\/login\/index\?intent=/)
  await expect(page.getByRole('tab', { name: en['login.signIn'], exact: true })).toBeVisible()
  expect(await watched(page, '__signIn'), 'the reader was sent to sign in once').toHaveLength(1)
  expect(await watched(page, '__rejections')).toEqual([])
  expect(errors).toEqual([])
})
