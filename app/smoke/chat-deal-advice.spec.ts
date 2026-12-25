import { test, expect } from '@playwright/test'
import { messages } from '../src/composables/i18n/messages'
import { BUYER, CONV, ITEM, SELLER } from './listing-trust-fixture'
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

  test(`payment advice ${lang} stands only under the latest accepted offer`, async ({ page }) => {
    await dealFixture(page, { lang, category: 'furniture' })
    const offer = (id: string, price: number, at: string) => ({
      id, conversation_id: CONV, item_id: ITEM, from_user: BUYER, to_user: SELLER, price, status: 'accepted',
      parent_offer_id: null, note: null, created_at: at, updated_at: at, expires_at: '2027-01-13T17:00:00Z',
    })
    await page.route('**/rest/v1/offers?**', route => route.fulfill({ contentType: 'application/json', body: JSON.stringify([
      offer('55555555-5555-4555-8555-555555555555', 70, '2027-01-12T16:00:00Z'),
      offer('66666666-6666-4666-8666-666666666666', 75, '2027-01-12T17:00:00Z'),
    ]) }))
    await page.goto(`/#/pages/chat/index?id=${CONV}`)
    await expect(page.locator('.deal-pill')).toHaveCount(2)
    await expect(page.locator('.deal-line, .deal-advice')).toHaveClass([/deal-line/, /deal-line/, /deal-advice/])
    await expect(page.locator('.deal-advice')).toHaveText(copy['listingDetails.paymentItem'])
  })

  test(`control pending offer ${lang} has no agreement advice`, async ({ page }) => {
    await dealFixture(page, { lang, accepted: false })
    await page.goto(`/#/pages/chat/index?id=${CONV}`)
    await expect(page.locator('.offer-card')).toBeVisible()
    await expect(page.locator('.deal-line, .deal-advice')).toHaveCount(0)
  })
}
