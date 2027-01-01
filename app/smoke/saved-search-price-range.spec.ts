import { test, expect, type Page, type Request } from '@playwright/test'
import { CURRENT_CONSENT_VERSION } from '../src/legal'
import { messages } from '../src/composables/i18n/messages'
import { supabaseRefForBuild } from './supabase-ref'

/*
 * A saved search for free things is the keyword plus a highest price of 0.
 * The list decided whether to show the price range by asking whether either
 * end was truthy, and printed each end the same way, so a highest price of 0
 * was no range at all: the row a student had saved to hear about free
 * furniture showed nothing where its price belongs, and a lowest price of 0
 * with a real ceiling printed correctly only by accident.
 *
 * An end that was never filled in is null, and that is the only thing that
 * means "no limit".
 */

const ME = '11111111-1111-4111-8111-111111111111'
const PROFILE = {
  id: ME, nickname: 'Demo reader', avatar_url: null, bio: '', location: 'UIUC',
  tos_version: CURRENT_CONSENT_VERSION, suspension_level: 0, suspended_until: null,
  created_at: '2026-08-01T00:00:00Z',
}
const search = (id: string, keyword: string, price_min: number | null, price_max: number | null) => ({
  id, user_id: ME, keyword, category: null, listing_type: 'sell', price_min, price_max,
  created_at: '2026-12-01T00:00:00Z', last_notified_at: null,
})
// [row, the range its card shows; null where neither end was filled in]
const CASES = [
  [search('s-free', 'free couch', null, 0), '$0\u2013$0'],
  [search('s-from-zero', 'standing desk', 0, null), '$0\u2013$\u221e'],
  [search('s-range', 'mini fridge', 5, 40), '$5\u2013$40'],
  [search('s-ceiling', 'road bike', null, 60), '$0\u2013$60'],
  [search('s-floor', 'monitor', 20, null), '$20\u2013$\u221e'],
  [search('s-open', 'calculus textbook', null, null), null],
] as const

async function fixture(page: Page, extra: object[] = []) {
  await page.addInitScript(({ ref, me }) => {
    localStorage.setItem('welcomed', '1'); localStorage.setItem('lang', 'en'); localStorage.setItem('theme_pref', 'light')
    const generation = 'saved-search-price-range'
    localStorage.setItem(`sb-${ref}-auth-token`, JSON.stringify({
      tag: 'caaci-auth-value-v2', generation,
      value: JSON.stringify({
        access_token: 'stub', refresh_token: 'stub', token_type: 'bearer',
        expires_at: Math.floor(Date.now() / 1000) + 3600,
        user: { id: me, email: 'fixture@example.invalid', aud: 'authenticated', role: 'authenticated' },
      }),
    }))
    localStorage.setItem(`sb-${ref}-auth-token-auth-boundary-v2`, JSON.stringify({ v: 2, mode: 'allowed', generation }))
  }, { ref: supabaseRefForBuild(), me: ME })
  await page.routeWebSocket(/supabase\.co/, socket => socket.close())
  await page.route(url => url.pathname.startsWith('/api/'), route => route.fulfill({ contentType: 'application/json', body: '{}' }))
  await page.route('**/*.supabase.co/**', async (route) => {
    const path = new URL(route.request().url()).pathname
    const body = path.endsWith('/rpc/get_my_profile') ? PROFILE
      : path.endsWith('/saved_searches') ? [...CASES.map(([row]) => row), ...extra]
        : path.endsWith('/profiles') ? [PROFILE]
          : []
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify(body) })
  })
}

test('a saved search shows its price range whenever either end was filled in, zero included', async ({ page }) => {
  await fixture(page)
  await page.goto('/#/pages/saved-searches/index')
  for (const [row, range] of CASES) {
    const card = page.locator('.ss-card').filter({ hasText: row.keyword })
    await expect(card).toBeVisible()
    // The price range is the only chip that carries an amount.
    const price = card.locator('.ss-chip').filter({ hasText: '$' })
    if (range === null) await expect(price, row.keyword).toHaveCount(0)
    else await expect(price, row.keyword).toHaveText(range)
  }
})

test('the list of saved searches ends inside the window', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await fixture(page)
  await page.goto('/#/pages/saved-searches/index')
  await expect(page.locator('.ss-card').first()).toBeVisible()
  const edges = await page.locator('.list').evaluate(list => {
    const own = list.getBoundingClientRect()
    const parent = list.parentElement!.getBoundingClientRect()
    const card = list.querySelector('.ss-card')!.getBoundingClientRect()
    return { right: own.right, parentRight: parent.right, before: card.left - parent.left, after: parent.right - card.right, cardRight: card.right }
  })
  expect(edges.right).toBeLessThanOrEqual(edges.parentRight)
  expect(edges.cardRight).toBeLessThanOrEqual(390)
  expect(Math.abs(edges.before - edges.after)).toBeLessThanOrEqual(1)
})

// The row opens from anywhere on its card but the bin, at least 44px high, also with its words alone.
test('a saved search with its words alone is a full-size button across its card', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await fixture(page, [{ ...search('s-words', 'desk lamp', null, null), listing_type: 'both' }])
  await page.goto('/#/pages/saved-searches/index')
  const card = page.locator('.ss-card').filter({ hasText: 'desk lamp' })
  await expect(card).toBeVisible()
  const box = await card.evaluate(element => {
    const own = element.getBoundingClientRect()
    const main = element.querySelector('.ss-main')!.getBoundingClientRect()
    return { height: main.height, left: main.left - own.left, top: main.top - own.top, bottom: own.bottom - main.bottom }
  })
  expect(box.height).toBeGreaterThanOrEqual(44)
  expect(box.left).toBeLessThanOrEqual(1)
  expect(box.top).toBeLessThanOrEqual(1)
  expect(box.bottom).toBeLessThanOrEqual(1)
})

// Words without a space (an address, a model number) wrap before the chevron.
test('long saved words without a space stay inside their row', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const words = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789ABCDEFGHIJ'
  await fixture(page, [search('s-long', words, null, null)])
  await page.goto('/#/pages/saved-searches/index')
  const row = page.locator('.ss-card').filter({ hasText: words }).locator('.ss-main')
  await expect(row).toBeVisible()
  const edges = await row.evaluate(element => {
    const range = document.createRange()
    range.selectNodeContents(element.querySelector('.ss-kw')!)
    return { text: range.getBoundingClientRect().right, chevron: element.querySelector('.ss-go')!.getBoundingClientRect().left }
  })
  expect(edges.text).toBeLessThanOrEqual(edges.chevron)
})

/*
 * A saved search opens the market as it is now: its words, its category, its type and its prices,
 * and nothing that was chosen on the market before.
 */
const copy = messages.en!
/** The next market search that names the word, with what it sent. */
const searchFor = (page: Page, word: string) => page.waitForRequest((request: Request) => (
  request.url().includes('/rpc/search_items_fuzzy') && (request.postData() || '').includes(word)
))
const home = /#\/(?:pages\/index\/index)?$/
const savedCard = (page: Page, keyword: string) => page.locator('.ss-card').filter({ hasText: keyword }).locator('.ss-main')

test('a saved search opens the market with its words and both of its prices', async ({ page }) => {
  await fixture(page)
  await page.goto('/#/pages/saved-searches/index')
  const asked = searchFor(page, 'fridge')
  await savedCard(page, 'mini fridge').click()
  await expect(page).toHaveURL(home)
  await expect(page.locator('.search-proxy .sf-text:visible')).toHaveText('mini fridge')
  const chips = page.locator('.active-filter-bar .afb-chip')
  await expect(chips).toHaveCount(1)
  await expect(chips).toContainText('5')
  await expect(chips).toContainText('40')
  expect((await asked).postDataJSON()).toMatchObject({ price_min_in: 5, price_max_in: 40, listing_type_in: 'sell', category_in: null })
})

// A price of 0 is a limit; an end left empty is none. Space opens the row as a tap does.
for (const [keyword, word, open, prices] of [
  ['free couch', 'couch', 'tap', { price_min_in: null, price_max_in: 0 }],
  ['standing desk', 'standing', 'Space', { price_min_in: 0, price_max_in: null }],
] as const) {
  test(`a saved search keeps a price of 0 as a limit: ${keyword}`, async ({ page }) => {
    await fixture(page)
    await page.goto('/#/pages/saved-searches/index')
    const row = savedCard(page, keyword)
    await expect(row).toHaveAttribute('role', 'button')
    const asked = searchFor(page, word)
    if (open === 'tap') await row.click()
    else {
      await row.focus()
      await page.keyboard.press('Space')
    }
    await expect(page).toHaveURL(home)
    await expect(page.locator('.search-proxy .sf-text:visible')).toHaveText(keyword)
    await expect(page.locator('.active-filter-bar .afb-chip')).toHaveCount(1)
    expect((await asked).postDataJSON()).toMatchObject(prices)
  })
}

test('a saved search replaces the filters chosen on the market before', async ({ page }) => {
  // Saved for both types: the market shows one at a time and opens For sale.
  await fixture(page, [{ ...search('s-both', 'desk lamp', null, null), listing_type: 'both', category: 'electronics' }])
  await page.goto('/#/pages/index/index')
  await page.getByRole('tab', { name: copy['home.tabWanted'], exact: true }).click()
  await page.locator('.cat-bar').getByRole('button', { name: copy['cat.furniture'], exact: true }).click()
  await page.locator('.filter-btn:visible').click()
  await page.getByRole('spinbutton', { name: copy['filter.priceMin'], exact: true }).fill('100')
  await page.locator('.fs-apply').click()
  await expect(page.locator('.active-filter-bar .afb-chip')).toHaveCount(1)
  await page.evaluate(() => {
    const api = (window as unknown as { uni: { navigateTo: (value: { url: string }) => void } }).uni
    api.navigateTo({ url: '/pages/saved-searches/index' })
  })
  const asked = searchFor(page, 'lamp')
  await savedCard(page, 'desk lamp').click()
  await expect(page).toHaveURL(home)
  await expect(page.locator('.search-proxy .sf-text:visible')).toHaveText('desk lamp')
  await expect(page.getByRole('tab', { name: copy['home.tabOnSale'], exact: true })).toHaveAttribute('aria-selected', 'true')
  await expect(page.locator('.cat-bar').getByRole('button', { name: copy['cat.electronics'], exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.active-filter-bar')).toHaveCount(0)
  expect((await asked).postDataJSON()).toMatchObject({ price_min_in: null, price_max_in: null, listing_type_in: 'sell', category_in: 'electronics' })
})

// A search saved with a category the market no longer has opens its words in every category.
test('a saved search with a category the market no longer has opens every category', async ({ page }) => {
  await fixture(page, [{ ...search('s-old-category', 'dollar exchange', null, null), category: 'currency_exchange' }])
  await page.goto('/#/pages/saved-searches/index')
  const asked = searchFor(page, 'exchange')
  await savedCard(page, 'dollar exchange').click()
  await expect(page).toHaveURL(home)
  await expect(page.locator('.search-proxy .sf-text:visible')).toHaveText('dollar exchange')
  expect((await asked).postDataJSON()).toMatchObject({ category_in: null, listing_type_in: 'sell' })
})

// A saved price is kept as it was saved, also above the limit of a typed price; a price typed over it is checked.
test('a saved price above the market limit opens a filter that applies as it is', async ({ page }) => {
  await fixture(page, [search('s-above', 'used piano', null, 2_000_000)])
  await page.goto('/#/pages/saved-searches/index')
  const asked = searchFor(page, 'piano')
  await savedCard(page, 'used piano').click()
  await expect(page).toHaveURL(home)
  const first = await asked
  await page.locator('.active-filter-bar .afb-chip').click()
  await expect(page.locator('.fs-apply')).toBeVisible()
  await expect(page.locator('.fs-error')).toHaveCount(0)
  const applied = searchFor(page, 'piano')
  await page.locator('.fs-apply').click()
  await expect(page.locator('.active-filter-bar .afb-chip')).toContainText('2,000,000')
  expect((await applied).postDataJSON()).toMatchObject({ price_min_in: null, price_max_in: 2_000_000 })
  expect(first.postDataJSON()).toMatchObject({ price_min_in: null, price_max_in: 2_000_000 })

  await page.locator('.active-filter-bar .afb-chip').click()
  await page.getByRole('spinbutton', { name: copy['filter.priceMax'], exact: true }).fill('2000001')
  await expect(page.locator('.fs-error')).toHaveText(copy['filter.priceInvalid'])
  // Apply reads as disabled; a tap on it still only answers with the error.
  await expect(page.locator('.fs-apply')).toHaveAttribute('aria-disabled', 'true')
  await page.locator('.fs-apply').click({ force: true })
  await expect(page.locator('uni-toast').getByText(copy['filter.priceInvalid'])).toBeVisible()
  await expect(page.locator('.fs-apply')).toBeVisible()
})

// Reset in the sheet, then closed without Apply, puts the saved price back as it was, still taken as saved;
// Reset confirmed with Apply drops it.
test('a saved price above the market limit survives a reset that is not applied', async ({ page }) => {
  await fixture(page, [search('s-above', 'used piano', null, 2_000_000)])
  await page.goto('/#/pages/saved-searches/index')
  await savedCard(page, 'used piano').click()
  await expect(page).toHaveURL(home)
  const chip = page.locator('.active-filter-bar .afb-chip')
  await expect(chip).toContainText('2,000,000')
  await chip.click()
  await page.locator('.fs-reset').click()
  await expect(page.getByRole('spinbutton', { name: copy['filter.priceMax'], exact: true })).toHaveValue('')
  await page.locator('.fs-close').click()
  await expect(page.locator('.fs-apply')).toBeHidden()
  await chip.click()
  const max = page.getByRole('spinbutton', { name: copy['filter.priceMax'], exact: true })
  await expect(max).toHaveValue('2000000')
  await expect(page.locator('.fs-error')).toHaveCount(0)
  await expect(page.locator('.fs-apply')).toHaveAttribute('aria-disabled', 'false')
  const kept = searchFor(page, 'piano')
  await page.locator('.fs-apply').click()
  expect((await kept).postDataJSON()).toMatchObject({ price_min_in: null, price_max_in: 2_000_000 })
  await expect(chip).toContainText('2,000,000')

  await chip.click()
  await page.locator('.fs-reset').click()
  const cleared = searchFor(page, 'piano')
  await page.locator('.fs-apply').click()
  expect((await cleared).postDataJSON()).toMatchObject({ price_min_in: null, price_max_in: null })
  await expect(page.locator('.active-filter-bar')).toHaveCount(0)
  // The saved price is gone with the reset: typed again, it is checked as any typed price.
  await page.locator('.filter-btn:visible').click()
  await max.fill('2000000')
  await expect(page.locator('.fs-error')).toHaveText(copy['filter.priceInvalid'])
})

const listing = (n: number, title: string, listing_type: 'sell' | 'wanted') => ({
  id: `40000000-0000-4000-8000-${String(n).padStart(12, '0')}`, user_id: ME, title, title_i18n: null, description_i18n: null, price: 20 + n,
  category: 'other', condition: 'good', listing_type, images: [], image_dimensions: [], location: 'ISR', location_verified: false,
  listing_details: null, status: 'active', created_at: '2026-12-01T00:00:00Z', profile: { id: ME, nickname: 'Demo reader', avatar_url: null },
})

// A saved search of the other type opens on its own results: the list of the type before never shows as empty.
test('a saved search of the other type never shows an empty list before its results', async ({ page }) => {
  await fixture(page, [{ ...search('s-wanted', 'desk lamp', null, null), listing_type: 'wanted' }])
  const rows = [listing(1, 'desk lamp wanted', 'wanted'), listing(2, 'mini fridge for sale', 'sell')]
  await page.route('**/rest/v1/rpc/search_items_fuzzy*', route => {
    const asked = route.request().postDataJSON()
    return route.fulfill({ json: rows.filter(row => row.listing_type === asked.listing_type_in) })
  })
  await page.goto('/#/pages/saved-searches/index')
  await savedCard(page, 'desk lamp').click()
  await expect(page).toHaveURL(home)
  const cards = page.locator('.feed .card:not(.skeleton-card)')
  await expect(cards).toHaveCount(1)
  await expect(cards).toContainText('desk lamp wanted')
  await page.evaluate(() => {
    const api = (window as unknown as { uni: { navigateTo: (value: { url: string }) => void } }).uni
    api.navigateTo({ url: '/pages/saved-searches/index' })
  })
  await expect(savedCard(page, 'mini fridge')).toBeVisible()
  // From here on, note every empty list and every count of 0 that the market page shows.
  await page.evaluate(() => {
    const seen: string[] = []
    ;(window as unknown as { emptySeen: string[] }).emptySeen = seen
    const market = () => document.querySelector('uni-page[data-page="pages/index/index"]')
    new MutationObserver(() => {
      if (market()?.querySelector('.empty')) seen.push('empty')
      if (/^\s*0\s/.test(market()?.querySelector('.result-count')?.textContent || '')) seen.push('count 0')
    }).observe(document.body, { childList: true, subtree: true, characterData: true })
  })
  await savedCard(page, 'mini fridge').click()
  await expect(page).toHaveURL(home)
  await expect(cards).toHaveCount(1)
  await expect(cards).toContainText('mini fridge for sale')
  expect(await page.evaluate(() => (window as unknown as { emptySeen: string[] }).emptySeen)).toEqual([])
})

// A filter sheet left open on the market closes when a saved search opens, and brings back nothing.
test('a saved search closes a filter sheet left open on the market', async ({ page }) => {
  await fixture(page)
  await page.goto('/#/pages/saved-searches/index')
  await savedCard(page, 'mini fridge').click()
  await expect(page).toHaveURL(home)
  await page.locator('.active-filter-bar .afb-chip').click()
  await expect(page.locator('.fs-apply')).toBeVisible()
  await page.evaluate(() => {
    const api = (window as unknown as { uni: { navigateTo: (value: { url: string }) => void } }).uni
    api.navigateTo({ url: '/pages/saved-searches/index' })
  })
  const asked = searchFor(page, 'calculus')
  await savedCard(page, 'calculus textbook').click()
  await expect(page).toHaveURL(home)
  await expect(page.locator('.search-proxy .sf-text:visible')).toHaveText('calculus textbook')
  await expect(page.locator('.fs-apply')).toBeHidden()
  await expect(page.locator('.active-filter-bar')).toHaveCount(0)
  expect((await asked).postDataJSON()).toMatchObject({ price_min_in: null, price_max_in: null })
})

test('control: the bin of a saved search opens nothing', async ({ page }) => {
  await fixture(page)
  await page.goto('/#/pages/saved-searches/index')
  await page.locator('.ss-card').filter({ hasText: 'mini fridge' }).locator('.ss-del').click()
  const question = page.locator('.uni-modal')
  await expect(question).toBeVisible()
  await question.locator('.uni-modal__btn_default').click()
  await expect(question).toBeHidden()
  await expect(page).toHaveURL(/#\/pages\/saved-searches\/index$/)
  await expect(page.locator('.ss-card')).toHaveCount(CASES.length)
})

test('control: words from the search page keep the filters chosen on the market', async ({ page }) => {
  await fixture(page)
  await page.goto('/#/pages/index/index')
  await page.locator('.filter-btn:visible').click()
  await page.getByRole('spinbutton', { name: copy['filter.priceMin'], exact: true }).fill('10')
  await page.locator('.fs-apply').click()
  await page.locator('.search-proxy:visible').click()
  const input = page.locator('.sf-input input')
  await input.fill('desk')
  const asked = searchFor(page, 'desk')
  await input.press('Enter')
  await expect(page).toHaveURL(home)
  await expect(page.locator('.search-proxy .sf-text:visible')).toHaveText('desk')
  await expect(page.locator('.active-filter-bar .afb-chip')).toHaveCount(1)
  expect((await asked).postDataJSON()).toMatchObject({ price_min_in: 10, price_max_in: null })
})
