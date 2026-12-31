import { test, expect, type Locator, type Page } from '@playwright/test'
import { installTopicFixture, text, TOPIC } from './community-topic-fixture'
import { readPosts, searchPosts, searchesPosts, withSearch } from './posts-table.mjs'

/*
 * D-74: the search of the web page understands a slip, a whole question, pinyin and traditional characters. Here in
 * the page itself, with the two rooms answered as the server answers them: `posts` by its own filters, and
 * search_items_fuzzy_v2 by the terms it is given. What goes out for which query is in search-query.test.mjs, what
 * happens when a request fails or comes late in community-search.test.mjs and market-search.test.mjs.
 */
const HOUR = 3_600_000
const BLOCKED = '66666666-6666-4666-8666-666666666666'
type Topic = typeof TOPIC & { region: string }
type Look = { lang?: 'en' | 'zh'; theme?: 'light' | 'dark' }
const LINES = {
  en: 'Nothing found for “libarry”. Showing results for “library”.',
  zh: '没有找到“libarry”，下面是“library”的结果',
}
/** The line stands inside the page however narrow it is, and in a colour of its theme. */
async function expectReadable(page: Page, line: Locator) {
  await expect(line).toHaveAttribute('role', 'status')
  const look = await line.evaluate(el => ({
    wide: el.scrollWidth > el.clientWidth, right: el.getBoundingClientRect().right, color: getComputedStyle(el).color,
    ink: getComputedStyle(Object.assign(el.appendChild(document.createElement('i')), { style: 'color: var(--ink-soft)' })).color,
  }))
  expect(look.wide).toBe(false)
  expect(look.right).toBeLessThanOrEqual(page.viewportSize()!.width)
  expect(look.color).toBe(look.ink)
}
const topic = (n: number, title: string, fields: Partial<Topic> = {}): Topic => {
  const posted = new Date(Date.now() - n * HOUR).toISOString()
  return {
    ...TOPIC, id: `30000000-0000-4000-8000-${String(n).padStart(12, '0')}`, region: 'cu', title, category: 'campus-life', content: 'Thanks!',
    created_at: posted, updated_at: posted, last_activity_at: posted, ...fields,
  }
}
const LIBRARY = topic(1, 'Library night on the quad')
const TOPICS = [LIBRARY, topic(2, 'Piano lessons for beginners'), topic(3, 'Where to store a hammock in winter')]

/** The community over these topics. `refuse` turns the reads of a search down, `refuseFunction` the function of the server. */
async function community(page: Page, topics: Topic[], options: { user?: string | null; refuse?: boolean; refuseFunction?: boolean } & Look = {}) {
  await installTopicFixture(page, { user: options.user ?? null, lang: options.lang, theme: options.theme })
  const seen = { searches: [] as URL[], fallbacks: [] as Record<string, unknown>[] }
  await page.route('**/rest/v1/posts?**', route => {
    const address = route.request().url()
    if (!searchesPosts(address)) return route.fulfill({ json: readPosts(topics, address) })
    seen.searches.push(new URL(address))
    return options.refuse
      ? route.fulfill({ status: 400, json: { code: 'PGRST100', message: 'refused' } })
      : route.fulfill({ json: readPosts(topics, address) })
  })
  // The function of the server knows no slips: it finds nothing here but what is spelt as in the title.
  await page.route('**/rest/v1/rpc/search_community_posts', route => {
    const asked = route.request().postDataJSON() as { terms_in: string[] }
    seen.fallbacks.push(asked)
    return options.refuseFunction
      ? route.fulfill({ status: 500, json: { code: '57014', message: 'canceling statement due to statement timeout' } })
      : route.fulfill({ json: searchPosts(topics, asked) })
  })
  await page.goto('/#/pages/plaza/index?view=all', { waitUntil: 'networkidle' })
  await withSearch(page)
  return seen
}
const rows = (page: Page) => page.locator('.topic-row')
const titles = (page: Page) => rows(page).getByRole('heading')
const scrollToEnd = async (page: Page, inside: string) => {
  // uni drops a second end-of-list event within 200 ms of the first.
  await page.waitForTimeout(250)
  await page.locator(inside).first().evaluate(root => {
    const scroller = [root, ...root.querySelectorAll('*')].find(el => /(auto|scroll)/.test(getComputedStyle(el).overflowY) && el.scrollHeight > el.clientHeight + 4)
    if (scroller) scroller.scrollTop = scroller.scrollHeight
  })
}

for (const width of [390, 1280]) {
  test.describe(`community at ${width}px`, () => {
    test.use({ viewport: { width, height: 844 }, screen: { width, height: 844 }, isMobile: width < 1024 })
    const field = (page: Page) => page.locator(width < 1024 ? '.sb-input input' : '.cx-search input')

    test('a slip in the word still finds the topic, and the words stay in the field', async ({ page }) => {
      const seen = await community(page, TOPICS)
      await expect(rows(page)).toHaveCount(3)
      await field(page).fill('libarry')
      await expect(titles(page)).toHaveText([LIBRARY.title])
      await expect(field(page)).toHaveValue('libarry')
      // The question somebody would ask a person finds it too.
      await field(page).fill('where can I find a library on campus')
      await expect(titles(page)).toHaveText([LIBRARY.title])
      expect(seen.searches.length).toBeGreaterThan(0)
      // The function follows the reads, with the words as typed.
      expect(seen.fallbacks.map(asked => asked.terms_in)).toContainEqual(['libarry'])
      // Nothing about it, nothing shown.
      await field(page).fill('xylophone')
      await expect(page.locator('#plaza-feed-panel .empty .empty-text')).toBeVisible()
      await expect(rows(page)).toHaveCount(0)
      // Without words the feed is back.
      await field(page).fill('')
      await expect(rows(page)).toHaveCount(3)
    })
  })
}

test('the results go on to the last topic and end there', async ({ page }) => {
  await community(page, [topic(0, 'Piano lessons'), ...Array.from({ length: 67 }, (_, i) => topic(i + 1, `Library room ${i + 1}`))])
  await page.locator('.sb-input input').fill('libarry')
  await expect(titles(page).first()).toHaveText('Library room 1')
  await expect(rows(page)).toHaveCount(20)
  await expect.poll(async () => { await scrollToEnd(page, '#plaza-feed-panel'); return rows(page).count() }, { timeout: 30_000 }).toBe(67)
  expect(new Set(await titles(page).allTextContents()).size).toBe(67)
  await scrollToEnd(page, '#plaza-feed-panel')
  await page.waitForTimeout(400)
  await expect(rows(page)).toHaveCount(67)
  await expect(page.locator('#plaza-feed-panel [role="alert"]')).toHaveCount(0)
})

test('a search stays on its board, and a sort tab orders its results', async ({ page }) => {
  const seen = await community(page, [
    topic(1, 'Hammock A'), topic(2, 'Hammock B', { like_count: 9 }), topic(3, 'Hammock C', { category: 'settling-market', like_count: 4 }),
    topic(24 * 20, 'Hammock D', { like_count: 50, last_activity_at: new Date().toISOString() }),
  ])
  await page.locator('.sb-input input').fill('hammock')
  await expect(titles(page)).toHaveText(['Hammock D', 'Hammock A', 'Hammock B', 'Hammock C'])
  await page.locator('.board-filters').getByRole('button', { name: text('plaza.category.campus-life'), exact: true }).click()
  await expect(titles(page)).toHaveText(['Hammock D', 'Hammock A', 'Hammock B'])
  expect(seen.searches.at(-1)!.searchParams.get('category')).toBe('eq.campus-life')
  // The hot ones of the last fourteen days, by their likes.
  await page.getByRole('tab', { name: text('plaza.tab.hot'), exact: true }).click()
  await expect(titles(page)).toHaveText(['Hammock B', 'Hammock A'])
  await expect(page.locator('.sb-input input')).toHaveValue('hammock')
  expect(seen.fallbacks.at(-1)).toMatchObject({ terms_in: ['hammock'], category_in: 'campus-life', sort_in: 'hot' })
})

test('a blocked author is in no result', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('welcomed', '1'))
  await installTopicFixture(page)
  await page.route('**/rest/v1/blocks?**', route => route.fulfill({ json: [{ blocked_id: BLOCKED }] }))
  await page.route('**/rest/v1/posts?**', route => route.fulfill({
    json: readPosts([topic(1, 'Library card', { user_id: BLOCKED }), topic(2, 'Library hours'), topic(3, 'Piano lessons')], route.request().url()),
  }))
  await page.goto('/#/pages/plaza/index?view=all', { waitUntil: 'networkidle' })
  await withSearch(page)
  await expect(titles(page)).toHaveText(['Library hours', 'Piano lessons'])
  await page.locator('.sb-input input').fill('libarry')
  await expect(titles(page)).toHaveText(['Library hours'])
})

test('where the read of a search is refused, the function of the server answers and nobody sees an error', async ({ page }) => {
  const seen = await community(page, TOPICS, { refuse: true })
  await page.locator('.sb-input input').fill('library')
  await expect(titles(page)).toHaveText([LIBRARY.title])
  expect(seen.searches.length).toBeGreaterThan(0)
  expect(seen.fallbacks.at(-1)).toMatchObject({ terms_in: ['library'], region_in: 'cu', limit_in: 20, offset_in: 0 })
  await expect(page.locator('#plaza-feed-panel [role="alert"]')).toHaveCount(0)
  await expect(page.locator('uni-toast')).toHaveCount(0)
})

test('where the function of the server fails behind a short list, a line says so and a tap brings the rest', async ({ page }) => {
  const options = { refuseFunction: true }
  await community(page, [topic(1, 'A cs question'), topic(2, 'Physics exam notes'), topic(3, 'Piano lessons')], options)
  await page.locator('.sb-input input').fill('cs')
  await expect(titles(page)).toHaveText(['A cs question'])
  const line = page.locator('#plaza-feed-panel .more-retry')
  await expect(line).toHaveText(text('plaza.loadMoreFailed'))
  await expect(page.locator('uni-toast')).toHaveCount(0)
  options.refuseFunction = false
  await line.click()
  await expect(titles(page)).toHaveText(['A cs question', 'Physics exam notes'])
  await expect(line).toHaveCount(0)
})

for (const [lang, theme] of [['en', 'light'], ['zh', 'dark']] as const) {
  test.describe(`the line for what was meant, ${lang}, ${theme}`, () => {
    test.use({ viewport: { width: 320, height: 740 }, screen: { width: 320, height: 740 }, isMobile: true })

    test('in the community: above the topics, and gone with the next search, a board and an empty field', async ({ page }) => {
      await community(page, TOPICS, { lang, theme })
      const field = page.locator('.sb-input input'), line = page.locator('#plaza-feed-panel .search-meant')
      await expect(rows(page)).toHaveCount(3)
      await expect(line).toHaveCount(0)
      await field.fill('libarry')
      await expect(line).toHaveText(LINES[lang])
      await expect(titles(page)).toHaveText([LIBRARY.title])
      await expectReadable(page, line)
      expect((await line.boundingBox())!.y).toBeLessThan((await rows(page).first().boundingBox())!.y)
      await field.fill('piano')
      await expect(titles(page)).toHaveText(['Piano lessons for beginners'])
      await expect(line).toHaveCount(0)
      await field.fill('libarry')
      await expect(line).toBeVisible()
      // Nothing is there under another board, so nothing stands for anything.
      await page.locator('.board-filters [role="button"]').last().click()
      await expect(line).toHaveCount(0)
      await field.fill('')
      await expect(line).toHaveCount(0)
    })

    test('in the market: above the listings, and gone with the next search', async ({ page }) => {
      await market(page, [listing(1, 'Library lamp'), listing(2, 'Piano stool')], { lang, theme })
      const line = page.locator('.search-meant')
      await searchFor(page, 'libarry')
      await expect(line).toHaveText(LINES[lang])
      await expect(cards(page)).toHaveText(['Library lamp'])
      await expectReadable(page, line)
      expect((await line.boundingBox())!.y).toBeLessThan((await cards(page).first().boundingBox())!.y)
      await searchFor(page, 'piano')
      await expect(cards(page)).toHaveText(['Piano stool'])
      await expect(line).toHaveCount(0)
    })
  })
}

// ---- market --------------------------------------------------------------------------------------------------------
const listing = (n: number, title: string) => ({
  id: `40000000-0000-4000-8000-${String(n).padStart(12, '0')}`, user_id: TOPIC.user_id, title, title_i18n: null, description_i18n: null, price: 20 + n,
  category: 'other', condition: 'good', listing_type: 'sell', images: [], image_dimensions: [], location: 'ISR', location_verified: false, listing_details: null,
  status: 'active', created_at: new Date(Date.now() - n * HOUR).toISOString(), profile: TOPIC.profile,
})
type Listing = ReturnType<typeof listing>
async function market(page: Page, listings: Listing[], options: Look = {}) {
  await installTopicFixture(page, { user: null, ...options })
  const calls: { terms_in: string[]; limit_in: number; offset_in: number; category_in: string | null }[] = []
  // ILIKE '%term%': a % inside a term is any text, a _ any one character.
  const like = (term: string) => new RegExp(term.replace(/[.*+?^${}()|[\]]/g, '\\$&').replace(/%/g, '.*').replace(/_/g, '.'), 'i')
  await page.route('**/rest/v1/rpc/search_items_fuzzy_v2', route => {
    const asked = route.request().postDataJSON() as (typeof calls)[number]
    calls.push(asked)
    const found = listings.filter(row => asked.terms_in.some(term => like(term).test(row.title)) && (!asked.category_in || row.category === asked.category_in))
    return route.fulfill({ json: found.slice(asked.offset_in, asked.offset_in + asked.limit_in) })
  })
  await page.goto('/#/')
  await withSearch(page)
  return calls
}
const cards = (page: Page) => page.locator('.card .card-title')
async function searchFor(page: Page, words: string) {
  await page.locator('.search-proxy:visible').click()
  await page.getByRole('searchbox').fill(words)
  await page.getByRole('searchbox').press('Enter')
}

test('a slip in the word still finds the listing, and its best match stands first', async ({ page }) => {
  await market(page, [listing(1, 'Cover for a keyboard'), listing(2, 'Piano stool'), listing(3, 'Keyboard stand'), listing(4, 'Red keyboard with case')])
  const about = ['Cover for a keyboard', 'Keyboard stand', 'Red keyboard with case']
  await searchFor(page, 'keybord')
  await expect(cards(page)).toHaveCount(3)
  expect((await cards(page).allTextContents()).sort()).toEqual(about)
  // The cards stand in columns: the first one on the page is the first of the list.
  await expect(cards(page).first()).toHaveText('Cover for a keyboard')
  await searchFor(page, 'red keyboard')
  await expect(cards(page).first()).toHaveText('Red keyboard with case')
  expect((await cards(page).allTextContents()).sort()).toEqual(about)
})

test('the listings go on to the last one and end there', async ({ page }) => {
  const calls = await market(page, Array.from({ length: 113 }, (_, i) => listing(i + 1, `Keyboard ${i + 1}`)))
  await searchFor(page, 'keyboard')
  await expect.poll(async () => { await scrollToEnd(page, '.feed'); return cards(page).count() }, { timeout: 40_000 }).toBe(113)
  expect(new Set(await cards(page).allTextContents()).size).toBe(113)
  expect(calls.every(call => call.limit_in <= 100)).toBe(true)
  const last = calls.length
  await scrollToEnd(page, '.feed')
  await page.waitForTimeout(400)
  expect(calls).toHaveLength(last)
})
