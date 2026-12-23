import { test, expect, type Page } from '@playwright/test'
import { CURRENT_CONSENT_VERSION } from '../src/legal'
import { messages } from '../src/composables/i18n/messages'
import { supabaseRefForBuild } from './supabase-ref'

const OWNER = '11111111-1111-4111-8111-111111111111'
const ITEM = '33333333-3333-4333-8333-333333333333'
const PROFILE = {
  id: OWNER, nickname: 'Seller', avatar_url: null, tos_version: CURRENT_CONSENT_VERSION,
  suspension_level: 0, suspended_until: null, is_illini_verified: true, location: 'UIUC', bio: '',
}

async function seedListing(page: Page, lang: 'en' | 'zh') {
  const item = {
    id: ITEM, user_id: OWNER, title: 'Desk lamp', price: 0, category: 'furniture',
    condition: 'like_new', listing_type: 'sell', status: 'active', negotiable: false,
    location: 'UIUC', images: [], image_dimensions: [], description: 'Pickup on campus.',
    view_count: 0, favorite_count: 0, created_at: '2026-12-22T18:00:00Z', profile: PROFILE,
  }
  const writes: Record<string, unknown>[] = []
  await page.addInitScript(({ ref, uid, lang }) => {
    localStorage.setItem('welcomed', '1')
    localStorage.setItem('lang', lang)
    localStorage.setItem('theme_pref', 'light')
    const generation = 'listing-sale-fixture-generation'
    localStorage.setItem(`sb-${ref}-auth-token`, JSON.stringify({
      tag: 'caaci-auth-value-v2', generation,
      value: JSON.stringify({
        access_token: 'stub', refresh_token: 'stub', token_type: 'bearer', expires_in: 3600,
        expires_at: Math.floor(Date.now() / 1000) + 3600,
        user: { id: uid, email: 'seller@example.invalid', aud: 'authenticated', role: 'authenticated' },
      }),
    }))
    localStorage.setItem(`sb-${ref}-auth-token-auth-boundary-v2`, JSON.stringify({
      v: 2, mode: 'allowed', generation,
    }))
  }, { ref: supabaseRefForBuild(), uid: OWNER, lang })
  await page.routeWebSocket(/supabase\.co/, socket => socket.close())
  await page.route('**/*', async route => {
    const request = route.request()
    const url = new URL(request.url())
    if (['localhost', '127.0.0.1'].includes(url.hostname)) {
      if (!url.pathname.startsWith('/api/')) return route.continue()
      return route.fulfill({ contentType: 'application/json', body: '{}' })
    }
    if (url.hostname !== `${supabaseRefForBuild()}.supabase.co`) return route.abort()
    let body: unknown = []
    if (url.pathname.endsWith('/rpc/get_my_profile')) body = PROFILE
    else if (url.pathname.endsWith('/rpc/mark_item_sold_without_buyer')) {
      writes.push(request.postDataJSON())
      item.status = 'sold'
      body = item
    } else if (url.pathname.endsWith('/items') || url.pathname.endsWith('/items_visible')) {
      body = url.searchParams.get('id') === `neq.${ITEM}` ? [] : [item]
    } else if (url.pathname.endsWith('/profiles')) body = [PROFILE]
    if ((request.headers().accept || '').includes('vnd.pgrst.object+json') && Array.isArray(body)) {
      body = body[0] ?? null
    }
    await route.fulfill({
      contentType: 'application/json', headers: { 'content-range': '0-0/1' }, body: JSON.stringify(body),
    })
  })
  return { item, writes }
}

for (const width of [390, 1440]) {
  for (const lang of ['en', 'zh'] as const) {
    test.describe(`no-buyer sale at ${width}px in ${lang}`, () => {
      test.use({ viewport: { width, height: 900 }, isMobile: width < 600, hasTouch: width < 600 })
      for (const which of ['detail', 'profile']) {
        test(`${which}: the visible owner entry confirms and completes the sale`, async ({ page }) => {
          const f = await seedListing(page, lang)
          const copy = messages[lang]!
          await page.goto(`/#/pages/${which}/index${which === 'detail' ? `?id=${ITEM}` : ''}`)
          if (which === 'profile') {
            const more = page.locator('.horz-more').first()
            await expect(more).toBeVisible()
            await more.click()
            await page.locator('.uni-actionsheet__cell').filter({ hasText: copy['profile.markSold'] }).click()
          } else {
            await page.getByRole('button', { name: copy['profile.markSold'], exact: true }).click()
          }
          const modal = page.locator('.uni-modal')
          await expect(modal).toBeVisible()
          const cancel = modal.locator('.uni-modal__btn:not(.uni-modal__btn_primary)')
          await expect(cancel).toHaveCount(1)
          const confirm = modal.locator('.uni-modal__btn_primary')
          await expect(confirm).toBeVisible()
          const box = await confirm.boundingBox()
          expect(box).not.toBeNull()
          expect(box!.x).toBeGreaterThanOrEqual(0)
          expect(box!.x + box!.width).toBeLessThanOrEqual(width)
          expect(box!.y + box!.height).toBeLessThanOrEqual(900)
          await page.screenshot({ path: `test-results/d68-sale/${which}-${width}-${lang}.png`, animations: 'disabled' })
          const response = page.waitForResponse(result => (
            result.url().endsWith('/rpc/mark_item_sold_without_buyer')
            && result.request().method() === 'POST'
          ))
          await confirm.click()
          expect((await response).ok()).toBe(true)
          expect(f.writes).toEqual([{ p_item_id: ITEM, expected_user_id_in: OWNER }])
          expect(f.item.status).toBe('sold')
          await expect(modal).toBeHidden()
          if (which === 'detail') {
            await expect(page.getByRole('button', { name: copy['profile.markSold'], exact: true })).toHaveCount(0)
          } else {
            await expect(page.locator('.horz-more')).toHaveCount(0)
          }
        })
      }
    })
  }
}
