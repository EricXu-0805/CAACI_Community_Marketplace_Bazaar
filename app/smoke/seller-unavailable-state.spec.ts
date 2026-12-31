import { test, expect, type Page } from '@playwright/test'
import en from '../src/composables/i18n/messages/en'

const SELLER = '22222222-2222-4222-8222-222222222222'

async function fixture(page: Page, missing: boolean) {
  await page.addInitScript(() => {
    localStorage.setItem('welcomed', '1')
    localStorage.setItem('lang', 'en')
    localStorage.setItem('theme_pref', 'light')
  })
  await page.routeWebSocket(/supabase\.co/, socket => socket.close())
  await page.route(url => url.pathname.startsWith('/api/'), route => route.fulfill({ contentType: 'application/json', body: '{}' }))
  let unavailable = true
  await page.route('**/*.supabase.co/**', async route => {
    const url = new URL(route.request().url())
    if (url.pathname.endsWith('/profiles') && url.searchParams.get('id') === `eq.${SELLER}`) {
      if (missing || unavailable) {
        return route.fulfill({
          status: missing ? 406 : 503, contentType: 'application/json',
          body: JSON.stringify({ code: missing ? 'PGRST116' : 'read_unavailable' }),
        })
      }
      return route.fulfill({
        contentType: 'application/json',
        body: JSON.stringify({
          id: SELLER, nickname: 'Seller', location: 'UIUC', avatar_url: null,
          created_at: '2026-08-01T00:00:00Z', rating_count: 0,
        }),
      })
    }
    await route.fulfill({ contentType: 'application/json', body: '[]' })
  })
  const profileRead = page.waitForResponse(response => response.url().includes('/profiles'))
  await page.goto(`/#/pages/seller/index?id=${SELLER}`)
  await profileRead
  return { recover: () => { unavailable = false } }
}

for (const width of [390, 1280]) {
  test(`an unavailable seller has a terminal state without retry at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 844 })
    await fixture(page, true)
    await expect(page.locator('.sk-avatar')).toHaveCount(0)
    await expect(page.locator('.le-retry')).toHaveCount(0)
    await expect(page.locator('.seller-unavailable')).toBeVisible()
    await expect(page.locator('.seller-tabs')).toHaveCount(0)
    await page.screenshot({ path: testInfo.outputPath(`seller-unavailable-${width}.png`) })
    const browse = page.locator('.seller-unavailable').getByRole('button', { name: en['detail.backHome'], exact: true })
    await expect(browse).toBeVisible()
    await browse.click()
    await expect(page).toHaveURL(/#\/$/)
    await expect(page.locator('.feed-mode')).toBeVisible()
  })
}

test('a profile read failure keeps its retry and can recover', async ({ page }) => {
  const state = await fixture(page, false)
  await expect(page.locator('.le-retry')).toBeVisible()
  state.recover()
  await page.locator('.le-retry').click()
  await expect(page.locator('.nickname')).toHaveText('Seller')
  await expect(page.locator('.le-retry, .seller-unavailable')).toHaveCount(0)
})
