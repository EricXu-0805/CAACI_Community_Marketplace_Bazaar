import { test, expect } from '@playwright/test'
import { messages } from '../src/composables/i18n/messages'
import { CONV } from './listing-trust-fixture'
import { dealFixture } from './chat-deal-fixture'

for (const lang of ['zh', 'en'] as const) {
  const copy = messages[lang]!
  const joined = copy['detail.sellerJoined'].replace('{month}', lang === 'zh' ? '2026.09' : 'Sep 2026')

  for (const deleted of [false, true]) {
    test(`peer header ${lang} ${deleted ? 'deleted listing' : 'listing'} opens the profile by keyboard and keeps the draft`, async ({ page }) => {
      await dealFixture(page, { lang, deleted, category: 'furniture' })
      await page.goto(`/#/pages/chat/index?id=${CONV}`)
      const header = page.locator('.chat-header [role="button"]').filter({ hasText: 'Seller' })
      await expect(header).toContainText(joined)
      await expect(header.locator('.u-badge--illini')).toBeVisible()
      await expect(page.locator('.chat-header')).not.toContainText('Study desk')
      await expect(page.locator('.chat-thread .item-card')).toHaveCount(deleted ? 0 : 1)
      await page.locator('.msg-input textarea').fill('A message for later')
      await page.locator('.ch-back').focus()
      await page.keyboard.press('Tab')
      await expect(header).toBeFocused()
      await page.keyboard.press('Enter')
      await expect(page).toHaveURL(/pages\/seller\/index\?id=/)
      await page.locator('.back-btn').click()
      await expect(page.locator('.msg-input textarea')).toHaveValue('A message for later')
    })
  }

  for (const width of [390, 1280]) test(`peer header ${lang} ${width} shortens a long name and keeps the rest`, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 800 })
    const f = await dealFixture(page, { lang, category: 'furniture' })
    f.seller.nickname = 'W'.repeat(40)
    Object.assign(f.seller, { avg_rating: 4.8, rating_count: 12 })
    await page.goto(`/#/pages/chat/index?id=${CONV}`)
    const count = copy['rating.count'].split('|').at(-1)
    await expect(page.locator('.ch-status')).toHaveText(`4.8/5 \u00b7 12 ${count}`)
    expect(await page.locator('.ch-name').evaluate(el => el.scrollWidth > el.clientWidth)).toBe(true)
    await expect(page.locator('.ch-info .u-badge--illini')).toBeInViewport({ ratio: 1 })
    await expect(page.locator('.ch-chevron')).toBeInViewport({ ratio: 1 })
    await expect(page.locator('.ch-more')).toBeInViewport({ ratio: 1 })
    expect(await page.locator('.chat-header').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
  })

  for (const state of ['unavailable', 'blocked', 'deleted account']) test(`peer header ${lang} ${state} is text only`, async ({ page }) => {
    const f = await dealFixture(page, { lang, category: 'furniture' })
    if (state === 'unavailable') await page.route('**/rest/v1/conversations?**', route => route.fulfill({ contentType: 'application/json', body: 'null' }))
    else if (state === 'blocked') await page.route('**/rest/v1/blocks?**', route => route.fulfill({
      contentType: 'application/json', body: JSON.stringify([{ blocked_id: f.seller.id }]),
    }))
    else (f.row as any).seller = null
    await page.goto(`/#/pages/chat/index?id=${CONV}`)
    await expect(page.locator(state === 'deleted account' ? '.msg-input' : '.chat-unavailable')).toBeVisible()
    await expect(page.locator('.ch-info')).not.toHaveAttribute('role', 'button')
    await expect(page.locator('.ch-chevron')).toHaveCount(0)
  })
}
