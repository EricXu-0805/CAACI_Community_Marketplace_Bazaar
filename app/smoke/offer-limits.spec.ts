import { test, expect, type Page } from '@playwright/test'
import { supabaseRefForBuild } from './supabase-ref'
import { CURRENT_CONSENT_VERSION } from '../src/legal'
import en from '../src/composables/i18n/messages/en'
import zh from '../src/composables/i18n/messages/zh'
import { dealFixture } from './chat-deal-fixture'
import { BUYER as DEAL_BUYER, SELLER as DEAL_SELLER, ITEM as DEAL_ITEM, CONV as DEAL_CONV } from './listing-trust-fixture'

const ME = '11111111-1111-4111-8111-111111111111'
const SELLER = '22222222-2222-4222-8222-222222222222'
const CONV = '33333333-3333-4333-8333-333333333333'
const ITEM = '44444444-4444-4444-8444-444444444444'

for (const lang of ['en', 'zh'] as const) {
  for (const width of [390, 1280]) {
    test(`offer limits retain the draft at ${width} in ${lang}`, async ({ page }, testInfo) => {
      await page.setViewportSize({ width, height: 844 })
      await page.routeWebSocket(/\.supabase\.co(?:[:/]|$)/, socket => socket.close())
      await page.addInitScript(([ref, language]) => {
        localStorage.setItem('welcomed', '1')
        localStorage.setItem('lang', language)
        localStorage.setItem('theme_pref', 'light')
        const uid = '11111111-1111-4111-8111-111111111111'
        const generation = 'offer-limits-generation-0001'
        localStorage.setItem(`sb-${ref}-auth-token`, JSON.stringify({
          tag: 'caaci-auth-value-v2', generation,
          value: JSON.stringify({
            access_token: 'stub', refresh_token: 'stub', token_type: 'bearer',
            expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600,
            user: { id: uid, email: 'member@example.test', aud: 'authenticated', role: 'authenticated' },
          }),
        }))
        localStorage.setItem(`sb-${ref}-auth-token-auth-boundary-v2`, JSON.stringify({
          v: 2, mode: 'allowed', generation,
        }))
      }, [supabaseRefForBuild(), lang] as const)
      let refusal = 'offer_pending_limit'
      const profile = {
        id: ME, nickname: 'Buyer', avatar_url: null, tos_version: CURRENT_CONSENT_VERSION,
        suspension_level: 0, suspended_until: null, is_illini_verified: true,
      }
      const conversation = {
        id: CONV, item_id: ITEM, buyer_id: ME, seller_id: SELLER,
        created_at: '2026-12-23T17:00:00Z', last_message_at: '2026-12-23T17:00:00Z',
        is_pinned_buyer: false, is_pinned_seller: false, is_muted_buyer: false, is_muted_seller: false,
        buyer: profile, seller: { id: SELLER, nickname: 'Seller', avatar_url: null },
        item: {
          id: ITEM, title: 'Desk lamp', title_i18n: null, images: [], price: 50,
          status: 'active', negotiable: true, user_id: SELLER, category: 'other', listing_type: 'sell',
        },
      }
      await page.route('**/*.supabase.co/**', async route => {
        const path = new URL(route.request().url()).pathname
        if (path.endsWith('/rpc/make_offer')) {
          return route.fulfill({
            status: 400, contentType: 'application/json',
            body: JSON.stringify({ code: '55000', message: refusal }),
          })
        }
        let body: unknown = []
        if (path.endsWith('/rpc/get_my_profile')) body = profile
        else if (path.endsWith('/conversations')) body = conversation
        else if (path.endsWith('/profiles')) body = [profile]
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) })
      })
      await page.goto(`/#/pages/chat/index?id=${CONV}`)
      await page.locator('.offer-btn').first().click()
      const sheet = page.locator('.offer-sheet.open')
      const inputs = sheet.locator('input')
      await inputs.nth(0).fill('25')
      await inputs.nth(1).fill('pickup after class')
      for (const identifier of ['offer_pending_limit', 'rate_limit_offers_hour']) {
        refusal = identifier
        const answered = page.waitForResponse(response => response.url().includes('/rpc/make_offer'))
        await sheet.locator('.os-submit').click()
        await answered
        await expect(sheet.locator('.os-error')).toHaveText((lang === 'en' ? en : zh)[`error.${identifier}`])
        await expect(inputs.nth(0)).toHaveValue('25')
        await expect(inputs.nth(1)).toHaveValue('pickup after class')
        const bounds = await sheet.boundingBox()
        expect(bounds).not.toBeNull()
        expect(bounds!.x).toBeGreaterThanOrEqual(0)
        expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(width + 1)
      }
      if (process.env.SMOKE_PORT === '5186') {
        await page.screenshot({ path: testInfo.outputPath(`offer-limits-${width}-${lang}.png`) })
      }
    })
  }
}

/* An offer that was not sent is still in its sheet; each sheet keeps its own. */
test.describe('an offer that was not sent', () => {
  const INCOMING = '66666666-6666-4666-8666-666666666666'

  // The buyer's chat, with an offer from the seller that can be countered. hold() keeps the next offer unanswered until released.
  async function offerThread(page: Page, lang: 'en' | 'zh' = 'en') {
    const f = await dealFixture(page, { lang, accepted: false })
    await page.route('**/rest/v1/offers?**', route => route.fulfill({ json: [{
      id: INCOMING, conversation_id: DEAL_CONV, item_id: DEAL_ITEM, from_user: DEAL_SELLER, to_user: DEAL_BUYER, price: 70,
      status: 'pending', parent_offer_id: null, note: null, created_at: '2027-01-12T17:00:00Z',
      updated_at: '2027-01-12T17:00:00Z', expires_at: '2027-01-13T17:00:00Z',
    }] }))
    let gate: Promise<void> | null = null
    await page.route('**/rest/v1/rpc/make_offer', async route => {
      if (gate) await gate
      await route.fulfill({ json: { id: '77777777-7777-4777-8777-777777777777', status: 'pending' } })
    })
    // The inbox reads the conversations page by page; the page after this one is empty.
    await page.route('**/rest/v1/conversations?**', route => (
      (route.request().headers().accept || '').includes('vnd.pgrst.object')
        ? route.fallback()
        : route.fulfill({ json: new URL(route.request().url()).searchParams.get('id')?.startsWith('gt.') ? [] : [f.row] })
    ))
    await page.goto(`/#/pages/chat/index?id=${DEAL_CONV}`)
    await expect(page.locator('.offer-card')).toBeVisible()
    return {
      hold() {
        let open!: () => void
        gate = new Promise<void>(done => { open = done })
        return () => { gate = null; open() }
      },
    }
  }

  const sheet = (page: Page) => page.locator('.offer-sheet.open')
  const fields = (page: Page) => sheet(page).locator('input')
  // Beside the sheet: the mask above it.
  const tapBeside = (page: Page) => page.locator('.offer-mask').click({ position: { x: 20, y: 20 } })
  async function openNew(page: Page) {
    await page.locator('.offer-btn').click()
    await expect(sheet(page)).toBeVisible()
  }

  for (const lang of ['en', 'zh'] as const) {
    test(`an offer left beside its sheet is there again ${lang}`, async ({ page }) => {
      await offerThread(page, lang)
      await openNew(page)
      await fields(page).nth(0).fill('80')
      await fields(page).nth(1).fill('pickup after class')
      await tapBeside(page)
      await expect(sheet(page)).toHaveCount(0)
      await openNew(page)
      await expect(fields(page).nth(0)).toHaveValue('80')
      await expect(fields(page).nth(1)).toHaveValue('pickup after class')

      await tapBeside(page)
      // Back: the chat was the first page, so its back control leads to the inbox.
      await page.locator('.ch-back').click()
      await page.locator('.conv-item').click()
      await expect(page.locator('.offer-card')).toBeVisible()
      await openNew(page)
      await expect(fields(page).nth(0)).toHaveValue('80')
      await expect(fields(page).nth(1)).toHaveValue('pickup after class')
    })
  }

  test('a counter keeps its own', async ({ page }) => {
    await offerThread(page)
    await openNew(page)
    await fields(page).nth(0).fill('80')
    await tapBeside(page)
    await page.locator('.offer-card .oc-counter').click()
    await expect(sheet(page)).toBeVisible()
    await expect(fields(page).nth(0)).toHaveValue('')
    await fields(page).nth(0).fill('60')
    await tapBeside(page)
    await openNew(page)
    await expect(fields(page).nth(0)).toHaveValue('80')
    await tapBeside(page)
    await page.locator('.offer-card .oc-counter').click()
    await expect(fields(page).nth(0)).toHaveValue('60')
  })

  test('a sent offer leaves an empty sheet', async ({ page }) => {
    await offerThread(page)
    await openNew(page)
    await fields(page).nth(0).fill('80')
    await fields(page).nth(1).fill('pickup after class')
    const answered = page.waitForResponse(response => response.url().includes('/rpc/make_offer'))
    await sheet(page).locator('.os-submit').click()
    await answered
    await expect(sheet(page)).toHaveCount(0)
    await openNew(page)
    await expect(fields(page).nth(0)).toHaveValue('')
    await expect(fields(page).nth(1)).toHaveValue('')
  })

  test('a sheet opened again while the offer was out closes when it is stored', async ({ page }) => {
    const thread = await offerThread(page)
    await openNew(page)
    await fields(page).nth(0).fill('80')
    await fields(page).nth(1).fill('pickup after class')
    const release = thread.hold()
    const sent = page.waitForRequest(request => request.url().includes('/rpc/make_offer'))
    await sheet(page).locator('.os-submit').click()
    await sent
    await tapBeside(page)
    await expect(sheet(page)).toHaveCount(0)
    await openNew(page)
    await expect(fields(page).nth(0)).toHaveValue('80')
    await expect(fields(page).nth(1)).toHaveValue('pickup after class')
    const answered = page.waitForResponse(response => response.url().includes('/rpc/make_offer'))
    release()
    await answered
    await expect(sheet(page)).toHaveCount(0)
    await openNew(page)
    await expect(fields(page).nth(0)).toHaveValue('')
    await expect(fields(page).nth(1)).toHaveValue('')
  })

  test('a sheet opened again after Back to the inbox while the offer was out closes when it is stored', async ({ page }) => {
    const thread = await offerThread(page)
    await openNew(page)
    await fields(page).nth(0).fill('80')
    await fields(page).nth(1).fill('pickup after class')
    const release = thread.hold()
    const sent = page.waitForRequest(request => request.url().includes('/rpc/make_offer'))
    await sheet(page).locator('.os-submit').click()
    await sent
    await tapBeside(page)
    await expect(sheet(page)).toHaveCount(0)
    await page.locator('.ch-back').click()
    await page.locator('.conv-item').click()
    await expect(page.locator('.offer-card')).toBeVisible()
    await openNew(page)
    await expect(fields(page).nth(0)).toHaveValue('80')
    await expect(fields(page).nth(1)).toHaveValue('pickup after class')
    const answered = page.waitForResponse(response => response.url().includes('/rpc/make_offer'))
    release()
    await answered
    await expect(sheet(page)).toHaveCount(0)
    await openNew(page)
    await expect(fields(page).nth(0)).toHaveValue('')
    await expect(fields(page).nth(1)).toHaveValue('')
  })
})
