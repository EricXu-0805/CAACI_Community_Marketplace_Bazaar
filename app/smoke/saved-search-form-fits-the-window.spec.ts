import { test, expect, type Locator, type Page } from '@playwright/test'
import { CURRENT_CONSENT_VERSION } from '../src/legal'
import { supabaseRefForBuild } from './supabase-ref'

/*
 * The sheet for a new saved search is pinned to the bottom of the window and
 * was as tall as its fields made it. Save sits in its header, at the top, so
 * in a window shorter than the sheet the first thing to leave the screen was
 * the one control that finishes the form: a desktop window docked to half
 * height showed the price fields and no way to save them.
 *
 * The sheet now stops at a share of the window and its fields scroll under a
 * header that stays where it is.
 */

const ME = '11111111-1111-4111-8111-111111111111'
const PROFILE = {
  id: ME, nickname: 'Demo reader', avatar_url: null, bio: '', location: 'UIUC',
  tos_version: CURRENT_CONSENT_VERSION, suspension_level: 0, suspended_until: null,
  created_at: '2026-08-01T00:00:00Z',
}

async function fixture(page: Page) {
  const created: Record<string, unknown>[] = []
  await page.addInitScript(({ ref, me }) => {
    localStorage.setItem('welcomed', '1'); localStorage.setItem('lang', 'en'); localStorage.setItem('theme_pref', 'light')
    const generation = 'saved-search-form-fits'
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
    let body: unknown = []
    if (path.endsWith('/rpc/get_my_profile')) body = PROFILE
    else if (path.endsWith('/profiles')) body = [PROFILE]
    else if (path.endsWith('/saved_searches') && request.method() === 'POST') {
      const row = { id: 's-new', created_at: '2026-12-23T00:00:00Z', last_notified_at: null, ...request.postDataJSON() }
      created.push(row)
      body = row
    }
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify(body) })
  })
  return { created }
}

for (const [name, width, height] of [['a short desktop window', 1280, 320], ['a phone', 390, 844]] as const) {
  test.describe(name, () => {
    test.use({ viewport: { width, height } })

    test('the new saved search sheet keeps Save in the window and scrolls its fields', async ({ page }) => {
      const f = await fixture(page)
      await page.goto('/#/pages/saved-searches/index')
      await page.locator('.fab').click()
      const sheet = page.getByRole('dialog')
      await expect(sheet).toBeVisible()
      // Measure the settled sheet, not a frame of its entrance.
      await sheet.evaluate(async (element) => {
        await Promise.all(element.getAnimations().map(animation => animation.finished))
      })
      // A pixel of slack for sub-pixel layout; the defect is tens of pixels.
      const inWindow = async (target: Locator) => {
        const box = await target.boundingBox()
        return !!box && box.x >= -1 && box.y >= -1 && box.x + box.width <= width + 1 && box.y + box.height <= height + 1
      }
      const save = sheet.locator('.fs-save')
      const lastField = sheet.locator('.fs-price-input input').last()

      expect(await inWindow(sheet), 'the sheet reaches past the window').toBe(true)
      expect(await inWindow(save), 'Save is outside the window').toBe(true)

      // The last field is reachable, by scrolling the fields and not the header.
      await lastField.scrollIntoViewIfNeeded()
      expect(await inWindow(lastField), 'the last field cannot be brought into the window').toBe(true)
      expect(await inWindow(save), 'bringing the last field into view pushed Save out').toBe(true)

      // And the form can be finished from here.
      await sheet.locator('.fs-input input').fill('standing desk')
      await lastField.fill('40')
      await save.click()
      await expect(sheet).toHaveCount(0)
      expect(f.created).toHaveLength(1)
      expect(f.created[0]).toMatchObject({ keyword: 'standing desk', price_min: null, price_max: 40 })
    })
  })
}
