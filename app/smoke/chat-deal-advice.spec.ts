import { test, expect, type Page } from '@playwright/test'
import { messages } from '../src/composables/i18n/messages'
import { BUYER, CONV, ITEM, SELLER, listingFixture } from './listing-trust-fixture'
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

// On the listing page, sublet and ride advice is for the one who pays, as in the chat.
for (const lang of ['zh', 'en'] as const) {
  const copy = messages[lang]!
  const cases = [
    { category: 'housing', kind: 'sell', viewer: 'owner', advice: false },
    { category: 'rideshare', kind: 'sell', viewer: 'owner', advice: false },
    { category: 'housing', kind: 'wanted', viewer: 'visitor', advice: false },
    { category: 'rideshare', kind: 'wanted', viewer: 'visitor', advice: false },
    { category: 'rideshare', kind: 'wanted', viewer: 'signed out', advice: false },
    { category: 'housing', kind: 'sell', viewer: 'visitor', advice: true },
    { category: 'housing', kind: 'sell', viewer: 'signed out', advice: true },
    { category: 'rideshare', kind: 'wanted', viewer: 'owner', advice: true },
    { category: 'furniture', kind: 'sell', viewer: 'owner', advice: true },
    { category: 'furniture', kind: 'wanted', viewer: 'visitor', advice: true },
  ]
  for (const c of cases) {
    test(`${c.advice ? 'control ' : ''}listing advice ${lang} ${c.category} ${c.kind} ${c.viewer}`, async ({ page }) => {
      await listingFixture(page, {
        lang, owner: c.viewer === 'owner', anonymous: c.viewer === 'signed out',
        item: { category: c.category, listing_type: c.kind },
      })
      await page.goto(`/#/pages/detail/index?id=${ITEM}`)
      await expect(page.locator('.tags')).toContainText(copy[`cat.${c.category}`])
      // The page knows whose listing it is once the visitor's Report button is settled.
      await expect(page.locator('.action-bar').getByRole('button', { name: copy['detail.report'], exact: true }))
        .toHaveCount(c.viewer === 'owner' ? 0 : 1)
      if (c.advice) {
        const key = c.category === 'housing' ? 'listingDetails.paymentHousing'
          : c.category === 'rideshare' ? 'listingDetails.paymentRide' : 'listingDetails.paymentItem'
        await expect(page.locator('.safety-tip .st-text')).toHaveText(copy[key])
      } else await expect(page.locator('.safety-tip')).toHaveCount(0)
    })
  }
}

/* An answer or a sale the server stored is shown as done, also when the read after it fails. */
test.describe('an answer stored before the next read fails', () => {
  const OFFER = '55555555-5555-4555-8555-555555555555'
  // Retry-After 0, readable across origins: the client asks again at once, so the notice follows the failed read.
  const unavailable = {
    status: 503, contentType: 'application/json', body: JSON.stringify({ message: 'unavailable' }),
    headers: { 'Retry-After': '0', 'Access-Control-Expose-Headers': 'Retry-After' },
  }
  // Only a good read after the write carries this note: once the card shows it, that read has been handled.
  const READ_NOTE = 'pickup after class'

  async function answered(page: Page, lang: 'zh' | 'en', options: { refuse?: string; readFails?: boolean; accepted?: boolean } = {}) {
    const f = await dealFixture(page, { lang, owner: true, accepted: options.accepted ?? false })
    let stored: string | null = null
    await page.route('**/rest/v1/rpc/respond_to_offer', async route => {
      const action = String((route.request().postDataJSON() as { p_action?: unknown }).p_action)
      if (options.refuse) {
        return route.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ code: '55000', message: options.refuse }) })
      }
      stored = action === 'accept' ? 'accepted' : 'declined'
      return route.fulfill({ contentType: 'application/json', body: JSON.stringify({ id: OFFER, status: stored }) })
    })
    await page.route('**/rest/v1/rpc/mark_item_sold', route => {
      stored = 'sold'
      f.item.status = 'sold'
      return route.fulfill({ contentType: 'application/json', body: JSON.stringify(f.item) })
    })
    // The first read served after the write, with the status it was given.
    let readAfterWrite!: (status: number) => void
    const nextRead = new Promise<number>(done => { readAfterWrite = done })
    await page.route('**/rest/v1/offers?**', async route => {
      if (!stored) return route.fallback()
      if (options.readFails !== false) {
        await route.fulfill(unavailable)
        return readAfterWrite(503)
      }
      await route.fulfill({ json: [{
        id: OFFER, conversation_id: CONV, item_id: ITEM, from_user: BUYER, to_user: SELLER, price: 75,
        status: stored === 'sold' ? 'accepted' : stored, parent_offer_id: null, note: READ_NOTE,
        created_at: '2027-01-12T17:00:00Z', updated_at: '2027-01-12T18:00:00Z', expires_at: '2027-01-13T17:00:00Z',
      }] })
      readAfterWrite(200)
    })
    await page.goto(`/#/pages/chat/index?id=${CONV}`)
    await expect(page.locator('.offer-card')).toBeVisible()
    return { ...f, nextRead }
  }

  for (const lang of ['zh', 'en'] as const) {
    const copy = messages[lang]!
    for (const action of ['accept', 'decline'] as const) {
      test(`${action} stays done when the next read fails ${lang}`, async ({ page }) => {
        const { nextRead } = await answered(page, lang)
        await page.locator(action === 'accept' ? '.oc-accept' : '.oc-decline').click()
        expect(await nextRead).toBe(503)
        const card = page.locator('.offer-card')
        await expect(card.locator('.oc-actions'), 'the stored answer still offers its buttons').toHaveCount(0)
        await expect(card.locator('.oc-status')).toHaveText(copy[`chat.offerStatus.${action === 'accept' ? 'accepted' : 'declined'}`])
        await expect(page.locator('uni-toast')).toContainText(copy['chat.doneRefreshPending'])
      })
    }

    test(`a confirmed sale stays done when the next read fails ${lang}`, async ({ page }) => {
      const { nextRead } = await answered(page, lang, { accepted: true })
      await page.locator('.deal-confirm').click()
      await page.locator('.uni-modal__btn_primary').click()
      expect(await nextRead).toBe(503)
      await expect(page.locator('.ic-sold')).toBeVisible()
      await expect(page.locator('.deal-confirm')).toHaveCount(0)
      await expect(page.locator('uni-toast')).toContainText(copy['chat.doneRefreshPending'])
    })

    test(`control: a refused answer keeps its words and its buttons ${lang}`, async ({ page }) => {
      await answered(page, lang, { refuse: 'rate_limit_offers_hour' })
      const refused = page.waitForResponse(response => response.url().includes('/rpc/respond_to_offer'))
      await page.locator('.oc-accept').click()
      expect((await refused).status()).toBe(400)
      await expect(page.locator('uni-toast')).toContainText(copy['error.rate_limit_offers_hour'])
      await expect(page.locator('.offer-card .oc-actions')).toBeVisible()
      await expect(page.locator('.offer-card .oc-status')).toHaveText(copy['chat.offerStatus.pending'])
    })

    test(`control: a good read after an answer adds no notice ${lang}`, async ({ page }) => {
      const { nextRead } = await answered(page, lang, { readFails: false })
      await page.locator('.oc-accept').click()
      expect(await nextRead).toBe(200)
      await expect(page.locator('.offer-card .oc-status')).toHaveText(copy['chat.offerStatus.accepted'])
      await expect(page.locator('.offer-card .oc-note')).toHaveText(READ_NOTE)
      await expect(page.getByText(copy['chat.doneRefreshPending'])).toHaveCount(0)
    })
  }
})
