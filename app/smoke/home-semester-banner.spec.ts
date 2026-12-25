import { test, expect, type Page } from '@playwright/test'
import en from '../src/composables/i18n/messages/en'
import zh from '../src/composables/i18n/messages/zh'

/**
 * The home banner follows the term.
 *
 * Students who arrive for the spring term furnish a room in January just as
 * fall arrivals do in late August, so the new-student banner is up from
 * January 2 to 31 as well. It is not up over the winter break, and not once
 * the spring term has begun.
 *
 * The phase is read from the reader's own calendar day, so every case runs on
 * campus time with the clock held at noon there.
 */
test.use({ timezoneId: 'America/Chicago' })

const words = { en, zh }
type Lang = keyof typeof words

const SELLER_ID = '99999999-9999-4999-8999-999999999999'
const LISTING = {
  id: '11111111-1111-4111-8111-111111111111', user_id: SELLER_ID, title: 'Desk with drawers',
  title_i18n: null, description: 'A desk.', description_i18n: null, source_lang: 'en',
  price: 40, category: 'furniture', condition: 'good', status: 'active', listing_type: 'sell',
  location: 'Green St', location_verified: false, images: [], image_dimensions: null,
  view_count: 1, favorite_count: 0, negotiable: false,
  created_at: '2026-12-20T00:00:00Z', updated_at: '2026-12-20T00:00:00Z',
  profile: { id: SELLER_ID, nickname: 'Fixture seller', avatar_url: null, is_illini_verified: false },
}

async function openHome(page: Page, lang: Lang, day: string) {
  await page.clock.setFixedTime(new Date(`${day}T18:00:00Z`))
  await page.addInitScript(chosen => {
    localStorage.setItem('welcomed', '1')
    localStorage.setItem('lang', chosen)
  }, lang)
  await page.route('**/*.supabase.co/**', async route => {
    const isFeed = new URL(route.request().url()).pathname.endsWith('/rest/v1/items')
    await route.fulfill({
      status: 200, contentType: 'application/json',
      headers: { 'content-range': '0-0/1' }, body: JSON.stringify(isFeed ? [LISTING] : []),
    })
  })
  await page.goto('/#/pages/index/index', { waitUntil: 'domcontentloaded' })
  // The banner is judged only once the feed has drawn: before that, a missing
  // banner says nothing.
  await expect(page.locator('.waterfall .card')).toHaveCount(1, { timeout: 15_000 })
}

// The banner's words are not pinned here, only that they are in the reader's language.
async function expectBanner(page: Page, lang: Lang) {
  const title = page.locator('.semester-banner .seb-title')
  await expect(title).toBeVisible()
  const han = /\p{Script=Han}/u
  if (lang === 'zh') await expect(title).toHaveText(han)
  else await expect(title).not.toHaveText(han)
}

for (const lang of ['en', 'zh'] as const) {
  test(`no banner on January 1, the last day of the winter break [${lang}]`, async ({ page }) => {
    await openHome(page, lang, '2027-01-01')
    await expect(page.locator('.semester-banner')).toHaveCount(0)
  })

  test(`the new-student banner is up on January 5 and leads to furniture [${lang}]`, async ({ page }) => {
    await openHome(page, lang, '2027-01-05')
    await expectBanner(page, lang)
    const furniture = page.locator('.cat-bar').getByRole('button', { name: words[lang]['cat.furniture'], exact: true })
    await expect(furniture).toHaveAttribute('aria-pressed', 'false')
    await page.locator('.semester-banner').click()
    await expect(furniture).toHaveAttribute('aria-pressed', 'true')
    await expect(page.locator('.semester-banner')).toHaveCount(0)
  })

  test(`the new-student banner is still up on January 19 [${lang}]`, async ({ page }) => {
    await openHome(page, lang, '2027-01-19')
    await expectBanner(page, lang)
  })

  test(`control: no banner on February 1, once the spring term has begun [${lang}]`, async ({ page }) => {
    await openHome(page, lang, '2027-02-01')
    await expect(page.locator('.semester-banner')).toHaveCount(0)
  })
}
