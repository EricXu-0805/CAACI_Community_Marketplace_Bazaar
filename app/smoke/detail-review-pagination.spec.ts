import { test, expect, type Page } from '@playwright/test'

const SELLER = '22222222-2222-4222-8222-222222222222'
const ITEM = '44444444-4444-4444-8444-444444444444'
const profile = {
  id: SELLER, nickname: 'Seller', avatar_url: null, bio: '', location: 'UIUC',
  created_at: '2026-08-01T00:00:00Z', rating_count: 60, avg_rating: 4,
}
const reviews = Array.from({ length: 60 }, (_, index) => ({
  id: `55555555-5555-4555-8555-${String(60 - index).padStart(12, '0')}`,
  rater_id: SELLER, ratee_id: SELLER, item_id: ITEM, stars: index < 40 ? 5 : 2,
  comment: `Review ${index + 1}`, created_at: '2026-12-01T00:00:00Z',
  rater: { id: SELLER, nickname: 'Reviewer', avatar_url: null },
}))

async function fixture(page: Page, count = 60, failSecondPage = false) {
  const ratingReads: string[] = []
  let failed = failSecondPage
  await page.addInitScript(() => {
    localStorage.setItem('welcomed', '1')
    localStorage.setItem('lang', 'en')
    localStorage.setItem('theme_pref', 'light')
  })
  await page.routeWebSocket(/supabase\.co/, socket => socket.close())
  await page.route(url => url.pathname.startsWith('/api/'), route => route.fulfill({ contentType: 'application/json', body: '{}' }))
  await page.route('**/*.supabase.co/**', async route => {
    const url = new URL(route.request().url())
    let body: unknown = []
    if (url.pathname.endsWith('/ratings')) {
      ratingReads.push(url.search)
      const cursor = url.searchParams.get('or')?.match(/id\.lt\.([^,)]+)/)?.[1]
      if (cursor && failed) {
        return route.fulfill({
          status: 503, contentType: 'application/json',
          body: JSON.stringify({ code: 'read_unavailable', message: 'read_unavailable' }),
        })
      }
      body = reviews.slice(0, count)
        .filter(row => !cursor || row.id < cursor)
        .slice(0, Number(url.searchParams.get('limit') || 20))
    } else if (url.pathname.endsWith('/items') && url.searchParams.get('id') === `eq.${ITEM}`) {
      body = {
        id: ITEM, user_id: SELLER, title: 'Desk lamp', price: 15, images: [],
        category: 'other', status: 'active', description: '', location: 'UIUC',
        listing_type: 'sell', created_at: '2026-12-01T00:00:00Z',
        profile: { ...profile, rating_count: count },
      }
    } else if (url.pathname.endsWith('/profiles')) {
      body = { ...profile, rating_count: count, response_rate: 0, response_sample: 0 }
    }
    await route.fulfill({
      contentType: 'application/json', headers: { 'content-range': '0-0/0' },
      body: JSON.stringify(body),
    })
  })
  await page.goto(`/#/pages/detail/index?id=${ITEM}`)
  await expect(page.locator('.review-card')).toHaveCount(Math.min(6, count))
  return { ratingReads, recover: () => { failed = false } }
}

for (const width of [390, 1280]) {
  test(`all reviews remain reachable with the profile summary at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 844 })
    const { ratingReads } = await fixture(page)
    const summary = page.locator('.reviews-meta')
    await expect(summary).toContainText('60')
    const average = (await summary.innerText()).split('/5')[0]
    await page.locator('.reviews-more').click()
    await expect(page.locator('.review-card')).toHaveCount(50)
    expect(ratingReads).toHaveLength(1)
    await expect(page).toHaveURL(new RegExp(`pages/detail/index\\?id=${ITEM}`))
    await page.locator('.reviews-more').click()
    await expect(page.locator('.review-card')).toHaveCount(60)
    await expect(page.locator('.review-card').last()).toContainText('Review 60')
    await expect(page.locator('.reviews-more')).toHaveCount(0)
    expect(ratingReads).toHaveLength(2)
    await page.locator('.review-card').last().scrollIntoViewIfNeeded()
    await page.screenshot({ path: testInfo.outputPath(`reviews-${width}.png`) })
    await page.goto(`/#/pages/seller/index?id=${SELLER}`)
    await expect(page.locator('.trust-num').nth(2)).toHaveText(`${average}/5`)
    await expect(page.locator('.trust-label').nth(2)).toContainText('60')
  })
}

for (const count of [0, 6]) {
  test(`${count} reviews need no expansion control`, async ({ page }) => {
    await fixture(page, count)
    await expect(page.locator('.seller-card')).toBeVisible()
    await expect(page.locator('.reviews-more')).toHaveCount(0)
  })
}

test('a second review page can be retried while the first page stays visible', async ({ page }) => {
  const { ratingReads, recover } = await fixture(page, 60, true)
  await page.locator('.reviews-more').click()
  await expect(page.locator('.review-card')).toHaveCount(50)
  const failedPage = page.waitForResponse(response => (
    response.url().includes('/ratings') && response.status() === 503
  ))
  await page.locator('.reviews-more').click()
  await failedPage
  await expect(page.locator('.reviews-section [role="alert"]')).toBeVisible()
  await expect(page.locator('.review-card')).toHaveCount(50)
  const readsBeforeRetry = ratingReads.length
  recover()
  await page.locator('.reviews-more').click()
  await expect(page.locator('.review-card')).toHaveCount(60)
  await expect(page.locator('.reviews-section [role="alert"]')).toHaveCount(0)
  expect(ratingReads).toHaveLength(readsBeforeRetry + 1)
  expect(ratingReads.slice(1).every(query => query === ratingReads[1])).toBe(true)
})
