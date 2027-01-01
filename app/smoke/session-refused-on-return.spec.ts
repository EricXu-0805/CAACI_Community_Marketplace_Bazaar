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
    // The auth client hands out the session under a lock. Counted here: who holds it and who waits for it. On the
    // prototype, because WebKit drops the object `navigator.locks` with all that was set on it when nobody holds it.
    const locks = window as unknown as AskingForSession
    locks.__asking = 0
    const shared = Object.getPrototypeOf(navigator.locks) as { request: (...args: unknown[]) => Promise<unknown> }
    const request = shared.request
    shared.request = function (...args) {
      locks.__asking += 1
      return request.apply(this, args).finally(() => { locks.__asking -= 1 })
    }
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

/** Answers every read; a list of topics never ends. */
async function serve(page: Page) {
  await page.route('**/*.supabase.co/**', route => {
    const url = new URL(route.request().url())
    const json = (body: unknown, status = 200) => route.fulfill({
      status, contentType: 'application/json', headers: { 'content-range': '0-0/*' }, body: JSON.stringify(body),
    })
    if (url.pathname.endsWith('/auth/v1/token')) {
      return json({ code: 400, error_code: 'refresh_token_not_found', msg: 'Invalid Refresh Token: Refresh Token Not Found' }, 400)
    }
    if (url.pathname.endsWith('/rpc/get_my_profile')) return json(PROFILE)
    if (url.pathname.endsWith('/rest/v1/posts')) return json(topics(PAGE_SIZE, Number(url.searchParams.get('offset') || 0)))
    return json([])
  })
}

type AskingForSession = Window & { __asking: number }
/**
 * Hidden for an hour, then back: the session has expired and its renewal is refused. It all happens in one go, and
 * while nobody asks for the session. A read of the page's that asked before the return would find it expired and renew
 * it itself, and the auth client would then say "signed out" only once.
 */
async function refuseSessionOnReturn(page: Page) {
  const refused = page.waitForResponse(response => response.url().includes('/auth/v1/token') && response.status() === 400)
  await page.evaluate(async hour => {
    while ((window as unknown as AskingForSession).__asking) await new Promise(resolve => setTimeout(resolve, 10))
    const tab = (value: 'hidden' | 'visible') => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, value })
      Object.defineProperty(document, 'hidden', { configurable: true, value: value === 'hidden' })
      // The auth client listens on window, so the event has to bubble there.
      document.dispatchEvent(new Event('visibilitychange', { bubbles: true }))
    }
    tab('hidden')
    // The clock the session's age is read from.
    const now = Date.now
    Date.now = () => now() + hour
    tab('visible')
  }, HOUR)
  await refused
}

/** Shows the end of the feed, unless it already holds `limit` cards. */
async function scrollFeedToBottom(page: Page, limit = Number.POSITIVE_INFINITY) {
  await page.evaluate(limit => {
    const root = document.querySelector('#plaza-feed-panel')
    if (!root || root.querySelectorAll('.posts .post-card').length >= limit) return
    const scroller = ([root, ...root.querySelectorAll('*')] as HTMLElement[]).find(el => (
      /(auto|scroll)/.test(getComputedStyle(el).overflowY) && el.scrollHeight > el.clientHeight + 4
    ))
    if (scroller) scroller.scrollTop = scroller.scrollHeight
  }, limit)
}

const pagedPosts = (count: number) => Array.from({ length: count }, (_, i) => `Paged post ${i + 1}`)

test('Hot starts again from its first pages after a session refused on return', async ({ page }) => {
  await serve(page)
  await page.goto('/#/pages/plaza/index?view=all', { waitUntil: 'domcontentloaded' })
  await page.getByRole('tab', { name: en['plaza.tab.hot'], exact: true }).click()
  const cards = page.locator('.posts .post-card')
  await expect(cards).toHaveCount(PAGE_SIZE)
  await expect.poll(async () => {
    await scrollFeedToBottom(page)
    return cards.count()
  }, { timeout: 20_000 }).toBe(4 * PAGE_SIZE)

  // The list starts again with its first page. A page asked for before the session was refused may
  // still be on its way; what it brings is not shown.
  await refuseSessionOnReturn(page)
  const shown = cards.locator('.post-content')
  await expect(shown).toHaveText(pagedPosts(PAGE_SIZE))
  // One look at the end brings the next page; the list stops being scrolled once it is there.
  await expect.poll(async () => {
    await scrollFeedToBottom(page, 2 * PAGE_SIZE)
    return cards.count()
  }, { timeout: 15_000 }).toBe(2 * PAGE_SIZE)
  await expect(shown, 'the second page follows the first').toHaveText(pagedPosts(2 * PAGE_SIZE))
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
  // "No saved searches" is shown from the start. Only the read says that the page knows its member.
  const read = page.waitForResponse(response => response.url().includes('/rest/v1/saved_searches'))
  await page.goto('/#/pages/saved-searches/index', { waitUntil: 'domcontentloaded' })
  await read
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
