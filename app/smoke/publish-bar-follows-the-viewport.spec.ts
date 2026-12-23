import { test, expect, type Page } from '@playwright/test'
import { CURRENT_CONSENT_VERSION } from '../src/legal'
import { supabaseRefForBuild } from './supabase-ref'

/*
 * On a phone the publish and save bars are hidden while a field has focus, so
 * that an open keyboard does not wedge them over the form. Whether the
 * viewport was a phone's was asked once, at the moment the field took focus.
 * A window narrowed to phone width, a field clicked, the window widened again:
 * the bar stayed hidden for as long as that field kept focus, and at desktop
 * width the bar is the only way to publish or save. The other direction was
 * the same answer frozen the other way: a field focused in a wide window never
 * hid the bar once the window became a phone's.
 *
 * The width is now read as it is. What a phone does on blur is unchanged.
 */

const ME = '11111111-1111-4111-8111-111111111111'
const ITEM = '33333333-3333-4333-8333-333333333333'
const PHONE = { width: 390, height: 844 }
const DESKTOP = { width: 1280, height: 800 }
const PROFILE = {
  id: ME, nickname: 'Demo seller', avatar_url: null, bio: '', location: 'UIUC',
  tos_version: CURRENT_CONSENT_VERSION, suspension_level: 0, suspended_until: null,
  created_at: '2026-08-01T00:00:00Z',
}
const LISTING = {
  id: ITEM, user_id: ME, title: 'Study desk', description: 'Desk with adjustable legs.', price: 35,
  category: 'furniture', listing_type: 'sell', condition: 'good', status: 'active', negotiable: false,
  images: [], image_dimensions: [], location: 'UIUC', location_verified: false, location_checked_at: null,
  listing_details: null, view_count: 1, favorite_count: 0,
  created_at: '2026-09-01T00:00:00Z', updated_at: '2026-09-01T00:00:00Z', profile: PROFILE,
}
const PAGES = [
  ['the publish page', '/#/pages/publish/index'],
  ['the edit page', `/#/pages/publish/edit?id=${ITEM}`],
] as const

async function fixture(page: Page) {
  await page.addInitScript(({ ref, me }) => {
    localStorage.setItem('welcomed', '1'); localStorage.setItem('lang', 'en'); localStorage.setItem('theme_pref', 'light')
    const generation = 'publish-bar-follows-the-viewport'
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
    const request = route.request()
    const path = new URL(request.url()).pathname
    const rows: unknown[] = path.endsWith('/items') || path.endsWith('/items_visible') ? [LISTING]
      : path.endsWith('/profiles') ? [PROFILE]
        : []
    const single = (request.headers().accept || '').includes('vnd.pgrst.object')
    const body = path.endsWith('/rpc/get_my_profile') ? PROFILE : single ? rows[0] ?? null : rows
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify(body) })
  })
}

for (const [name, route] of PAGES) {
  test(`${name}: a bar hidden for a focused field returns when the window is widened`, async ({ page }) => {
    await page.setViewportSize(PHONE)
    await fixture(page)
    await page.goto(route)
    const bar = page.locator('.submit-bar')
    const title = page.locator('.title-input input')
    await expect(bar).toBeVisible()

    // A phone: the focused field hides the bar, as it always has.
    await title.focus()
    await expect(bar).toBeHidden()

    await page.setViewportSize(DESKTOP)
    await expect(title).toBeFocused()
    await expect(bar).toBeVisible()

    // Narrowed again with the same field still focused, it is a phone again.
    await page.setViewportSize(PHONE)
    await expect(title).toBeFocused()
    await expect(bar).toBeHidden()
  })

  test(`${name}: a field focused in a wide window hides the bar once the window is a phone's`, async ({ page }) => {
    await page.setViewportSize(DESKTOP)
    await fixture(page)
    await page.goto(route)
    const bar = page.locator('.submit-bar')
    const title = page.locator('.title-input input')
    await expect(bar).toBeVisible()

    // No on-screen keyboard at this width: focus leaves the bar alone.
    await title.focus()
    await expect(bar).toBeVisible()

    await page.setViewportSize(PHONE)
    await expect(title).toBeFocused()
    await expect(bar).toBeHidden()
  })
}

test('on a phone the bar stays hidden while focus moves between fields and returns once it leaves', async ({ page }) => {
  // The control for what must not change: the grace period on blur exists so
  // that moving from one field to the next does not flash the bar.
  await page.setViewportSize(PHONE)
  await fixture(page)
  await page.goto(PAGES[0][1])
  const bar = page.locator('.submit-bar')
  const title = page.locator('.title-input input')
  const description = page.locator('.form-textarea textarea')
  await expect(bar).toBeVisible()

  // Every change of the bar's own visibility from here on, in order.
  await bar.evaluate((element) => {
    const seen: string[] = []
    ;(window as unknown as { barStates: string[] }).barStates = seen
    new MutationObserver(() => {
      seen.push(getComputedStyle(element).display === 'none' ? 'hidden' : 'shown')
    }).observe(element, { attributes: true, attributeFilter: ['style'] })
  })

  await title.focus()
  await expect(bar).toBeHidden()
  await description.focus()
  await expect(description).toBeFocused()
  await description.blur()
  await expect(bar).toBeVisible()

  expect(await page.evaluate(() => (window as unknown as { barStates: string[] }).barStates))
    .toEqual(['hidden', 'shown'])
})
