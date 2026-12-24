import { test, expect } from '@playwright/test'
import { messages } from '../src/composables/i18n/messages'
import { CONV, ITEM } from './listing-trust-fixture'
import { dealFixture } from './chat-deal-fixture'

for (const lang of ['zh', 'en'] as const) {
  const copy = messages[lang]!
  for (const category of ['housing', 'rideshare', 'furniture']) {
    for (const kind of ['sell', 'wanted']) for (const owner of [false, true]) {
      test(`payment advice ${lang} ${category} ${kind} ${owner ? 'owner' : 'peer'}`, async ({ page }) => {
        const f = await dealFixture(page, { lang, category, kind, owner })
        await page.goto(`/#/pages/chat/index?id=${CONV}`)
        await expect(page.locator('.deal-pill')).toBeVisible()
        await expect(page.locator('.deal-pill')).toHaveText(copy['chat.dealReached'].replace('{price}', '$75'))
        await expect(page.locator('.deal-pill')).not.toContainText(/campus|\u6821\u56ed/, { timeout: 2000 })
        const pays = kind === 'wanted' ? owner : !owner
        const advice = page.locator('.deal-advice')
        if (category === 'furniture' || pays) {
          await expect(advice).toBeVisible({ timeout: 2000 })
          const key = category === 'housing' ? 'listingDetails.paymentHousing'
            : category === 'rideshare' ? 'listingDetails.paymentRide' : 'listingDetails.paymentItem'
          await expect(advice).toHaveText(copy[key])
          await expect(page.locator('.deal-line .deal-advice')).toHaveCount(0)
          await expect(advice).toHaveCSS('font-size', '12px')
          await expect(advice).toHaveCSS('text-align', 'center')
        } else await expect(advice).toHaveCount(0)
        f.item.status = 'sold'
        const refreshed = page.waitForResponse(response => {
          const url = new URL(response.url())
          return response.request().method() === 'GET' && url.pathname.endsWith('/conversations')
            && url.searchParams.get('id') === `eq.${CONV}`
        }, { timeout: 5000 })
        await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
        await refreshed
        await expect(page.locator('.ic-sold')).toBeVisible()
        await expect(advice).toHaveCount(0)
      })
    }
  }

  test(`listing advice ${lang} follows the kind of deal`, async ({ page }) => {
    const f = await dealFixture(page, { lang })
    await page.goto(`/#/pages/detail/index?id=${ITEM}`)
    const shown: string[] = []
    for (const category of ['housing', 'rideshare', 'furniture']) {
      f.item.category = category
      await page.reload()
      await expect(page.locator('.tags')).toContainText(copy[`cat.${category}`])
      shown.push(await page.locator('.st-text').innerText())
    }
    expect(new Set(shown).size).toBe(3)
    expect(shown).toEqual([copy['listingDetails.paymentHousing'], copy['listingDetails.paymentRide'], copy['listingDetails.paymentItem']])
  })

  test(`control pending offer ${lang} has no agreement advice`, async ({ page }) => {
    await dealFixture(page, { lang, accepted: false })
    await page.goto(`/#/pages/chat/index?id=${CONV}`)
    await expect(page.locator('.offer-card')).toBeVisible()
    await expect(page.locator('.deal-line, .deal-advice')).toHaveCount(0)
  })
}
