import { test, expect, type Page } from '@playwright/test'
import { CURRENT_CONSENT_VERSION } from '../src/legal'
import { supabaseRefForBuild } from './supabase-ref'

/*
 * A saved search for free things is the keyword plus a highest price of 0.
 * The list decided whether to show the price range by asking whether either
 * end was truthy, and printed each end the same way, so a highest price of 0
 * was no range at all: the row a student had saved to hear about free
 * furniture showed nothing where its price belongs, and a lowest price of 0
 * with a real ceiling printed correctly only by accident.
 *
 * An end that was never filled in is null, and that is the only thing that
 * means "no limit".
 */

const ME = '11111111-1111-4111-8111-111111111111'
const PROFILE = {
  id: ME, nickname: 'Demo reader', avatar_url: null, bio: '', location: 'UIUC',
  tos_version: CURRENT_CONSENT_VERSION, suspension_level: 0, suspended_until: null,
  created_at: '2026-08-01T00:00:00Z',
}
const search = (id: string, keyword: string, price_min: number | null, price_max: number | null) => ({
  id, user_id: ME, keyword, category: null, listing_type: 'sell', price_min, price_max,
  created_at: '2026-12-01T00:00:00Z', last_notified_at: null,
})
// [row, the range its card shows; null where neither end was filled in]
const CASES = [
  [search('s-free', 'free couch', null, 0), '$0\u2013$0'],
  [search('s-from-zero', 'standing desk', 0, null), '$0\u2013$\u221e'],
  [search('s-range', 'mini fridge', 5, 40), '$5\u2013$40'],
  [search('s-ceiling', 'road bike', null, 60), '$0\u2013$60'],
  [search('s-floor', 'monitor', 20, null), '$20\u2013$\u221e'],
  [search('s-open', 'calculus textbook', null, null), null],
] as const

async function fixture(page: Page) {
  await page.addInitScript(({ ref, me }) => {
    localStorage.setItem('welcomed', '1'); localStorage.setItem('lang', 'en'); localStorage.setItem('theme_pref', 'light')
    const generation = 'saved-search-price-range'
    localStorage.setItem(`sb-${ref}-auth-token`, JSON.stringify({
      tag: 'caaci-auth-value-v2', generation,
      value: JSON.stringify({
        access_token: 'stub', refresh_token: 'stub', token_type: 'bearer',
        expires_at: Math.floor(Date.now() / 1000) + 3600,
        user: { id: me, email: 'fixture@example.invalid', aud: 'authenticated', role: 'authenticated' },
      }),
    }))
    localStorage.setItem(`sb-${ref}-auth-token-auth-boundary-v2`, JSON.stringify({ v: 2, mode: 'allowed', generation }))
  }, { ref: supabaseRefForBuild(), me: ME })
  await page.routeWebSocket(/supabase\.co/, socket => socket.close())
  await page.route(url => url.pathname.startsWith('/api/'), route => route.fulfill({ contentType: 'application/json', body: '{}' }))
  await page.route('**/*.supabase.co/**', async (route) => {
    const path = new URL(route.request().url()).pathname
    const body = path.endsWith('/rpc/get_my_profile') ? PROFILE
      : path.endsWith('/saved_searches') ? CASES.map(([row]) => row)
        : path.endsWith('/profiles') ? [PROFILE]
          : []
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify(body) })
  })
}

test('a saved search shows its price range whenever either end was filled in, zero included', async ({ page }) => {
  await fixture(page)
  await page.goto('/#/pages/saved-searches/index')
  for (const [row, range] of CASES) {
    const card = page.locator('.ss-card').filter({ hasText: row.keyword })
    await expect(card).toBeVisible()
    // The price range is the only chip that carries an amount.
    const price = card.locator('.ss-chip').filter({ hasText: '$' })
    if (range === null) await expect(price, row.keyword).toHaveCount(0)
    else await expect(price, row.keyword).toHaveText(range)
  }
})

test('the list of saved searches ends inside the window', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await fixture(page)
  await page.goto('/#/pages/saved-searches/index')
  await expect(page.locator('.ss-card').first()).toBeVisible()
  const edges = await page.locator('.list').evaluate(list => {
    const own = list.getBoundingClientRect()
    const parent = list.parentElement!.getBoundingClientRect()
    const card = list.querySelector('.ss-card')!.getBoundingClientRect()
    return { right: own.right, parentRight: parent.right, before: card.left - parent.left, after: parent.right - card.right, cardRight: card.right }
  })
  expect(edges.right).toBeLessThanOrEqual(edges.parentRight)
  expect(edges.cardRight).toBeLessThanOrEqual(390)
  expect(Math.abs(edges.before - edges.after)).toBeLessThanOrEqual(1)
})
