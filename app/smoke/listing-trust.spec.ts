import { test, expect } from '@playwright/test'
import { messages } from '../src/composables/i18n/messages'
import { ITEM, SELLER, listingFixture } from './listing-trust-fixture'

for (const lang of ['zh', 'en'] as const) {
  const copy = messages[lang]
  test(`listing date ${lang} follows the price for each state and kind`, async ({ page }) => {
    const fixture = await listingFixture(page, { lang })
    await page.goto(`/#/pages/detail/index?id=${ITEM}`)
    for (const kind of ['sell', 'wanted']) for (const status of ['active', 'reserved', 'sold']) {
      fixture.item.listing_type = kind
      fixture.item.status = status
      await page.reload()
      await expect(page.locator('.info-card .title')).toHaveText(fixture.item.title)
      await expect(page.locator('.price-wanted')).toHaveCount(kind === 'wanted' ? 1 : 0)
      await expect(page.locator('.sold-overlay')).toHaveCount(status === 'sold' ? 1 : 0)
      const date = page.locator('.posted-at')
      await expect(date).toBeVisible({ timeout: 2000 })
      const time = lang === 'zh' ? '3 \u5929\u524d' : '3d ago'
      await expect(date).toHaveText(copy['detail.postedAt'].replace('{time}', time))
      await expect(date).toHaveCSS('font-size', '12px')
      const priceBox = (await page.locator('.price-row').boundingBox())!
      const dateBox = (await date.boundingBox())!
      expect(dateBox.y).toBeGreaterThanOrEqual(priceBox.y + priceBox.height)
    }
    fixture.item.created_at = '2026-10-19T18:00:00Z'
    await page.reload()
    await expect(page.locator('.posted-at')).toHaveText(copy['detail.postedAt'].replace('{time}', lang === 'zh' ? '2026/10/19' : '10/19/2026'))
  })

  test(`seller month ${lang} is shared with the listing and accessible name`, async ({ page }) => {
    const fixture = await listingFixture(page, { lang })
    const month = lang === 'zh' ? '2026.09' : 'Sep 2026'
    await page.goto(`/#/pages/detail/index?id=${ITEM}`)
    await expect(page.locator('.seller-meta')).toContainText(month, { timeout: 2000 })
    const joined = copy['detail.sellerJoined'].replace('{month}', month)
    await expect(page.locator('.seller-meta')).toHaveText(joined)
    await expect(page.locator('.seller-row')).toHaveAccessibleName(`${fixture.seller.nickname} ${joined}`)
    expect(fixture.selects.some(s => /profile:[^(]+\([^)]*created_at/.test(s))).toBe(true)
    await page.locator('.seller-row').click()
    await expect(page).toHaveURL(new RegExp(`pages/seller/index\\?id=${SELLER}`))
    await expect(page.locator('.trust-num').last()).toHaveText(month)
  })

  test(`seller month ${lang} is left out when unknown`, async ({ page }) => {
    const fixture = await listingFixture(page, { lang, joined: null })
    await page.goto(`/#/pages/detail/index?id=${ITEM}`)
    await expect(page.locator('.posted-at')).toBeVisible()
    await expect(page.locator('.seller-row')).toHaveAccessibleName(fixture.seller.nickname)
    await expect(page.locator('.seller-meta')).toHaveCount(0)
  })

  test(`reserved tag ${lang} follows owner changes without reloading`, async ({ page }) => {
    await listingFixture(page, { lang, owner: true })
    await page.goto(`/#/pages/detail/index?id=${ITEM}`)
    await page.getByRole('button', { name: copy['detail.reserve'], exact: true }).click()
    await expect(page.locator('.tags > .tag').first()).toHaveText(copy['status.reserved'], { timeout: 2000 })
    await page.getByRole('button', { name: copy['detail.unreserve'], exact: true }).click()
    await expect(page.locator('.tag-reserved')).toHaveCount(0)
  })

  test(`reserved tag ${lang} appears to a visitor`, async ({ page }) => {
    await listingFixture(page, { lang, anonymous: true, item: { status: 'reserved' } })
    await page.goto(`/#/pages/detail/index?id=${ITEM}`)
    await expect(page.locator('.info-card .title')).toBeVisible()
    await expect(page.locator('.tags > .tag').first()).toHaveText(copy['status.reserved'], { timeout: 2000 })
  })

  for (const title of ['Study desk', 'Desk 50%', 'Desk $$ $&']) test(`first message ${lang} ${title} and remaining quick replies`, async ({ page }) => {
    await listingFixture(page, { lang, item: { title } })
    await page.goto(`/#/pages/detail/index?id=${ITEM}`)
    await page.getByRole('button', { name: copy['detail.chat'], exact: true }).click()
    await expect(page.locator('.msg-input textarea')).toBeVisible()
    await expect(page.locator('.msg-input textarea')).toHaveValue(copy['chat.prefillInterest'].replace('{title}', () => title), { timeout: 2000 })
    await expect(page.locator('.qr-chip')).toHaveText([
      copy['chat.qrLowerPrice'], copy['chat.qrWhenMeet'], copy['chat.qrMoreDetails'],
    ], { timeout: 2000 })
  })

  test(`control wanted first message ${lang} keeps its existing choice`, async ({ page }) => {
    await listingFixture(page, { lang, item: { listing_type: 'wanted' } })
    await page.goto(`/#/pages/detail/index?id=${ITEM}`)
    await page.getByRole('button', { name: copy['detail.haveThis'], exact: true }).click()
    await expect(page.locator('.msg-input textarea')).toHaveValue(copy['chat.prefillHave'].replace('{title}', 'Study desk'))
    await expect(page.locator('.qr-chip')).toHaveText([
      copy['chat.qrWhenMeet'], copy['chat.qrMoreDetails'],
    ], { timeout: 2000 })
  })

  test(`quick replies ${lang} end inside the window`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await listingFixture(page, { lang })
    await page.goto(`/#/pages/detail/index?id=${ITEM}`)
    await page.getByRole('button', { name: copy['detail.chat'], exact: true }).click()
    const chips = page.locator('.qr-chip')
    await expect(chips).toHaveCount(3, { timeout: 2000 })
    const edges = await page.locator('.quick-replies').evaluate((box) => ({
      right: box.getBoundingClientRect().right,
      parentRight: box.parentElement!.getBoundingClientRect().right,
    }))
    expect(edges.right).toBeLessThanOrEqual(edges.parentRight)
    await page.locator('.quick-replies').evaluate((box) => {
      for (const scroller of box.querySelectorAll<HTMLElement>('.uni-scroll-view')) scroller.scrollLeft = scroller.scrollWidth
    })
    const last = chips.last()
    await expect(last).toBeInViewport({ ratio: 1 })
    const chip = (await last.boundingBox())!
    expect(chip.x).toBeGreaterThanOrEqual(0)
    expect(chip.x + chip.width).toBeLessThanOrEqual(390)
  })

  test(`control seller month ${lang} keeps the profile format`, async ({ page }) => {
    await listingFixture(page, { lang })
    await page.goto(`/#/pages/seller/index?id=${SELLER}`)
    await expect(page.locator('.trust-num').last()).toHaveText(lang === 'zh' ? '2026.09' : 'Sep 2026')
  })
}
