import { test, expect, type Page, type Request } from '@playwright/test'
import { serveSignIn, signInWithPassword } from './sign-in-fixture'
import { SEARCH_READER, SEARCH_WORDS, seedSearchRequest, searchForRequest } from './saved-search-request-fixture'

const wordsAsked = (page: Page) => {
  const asked: string[] = []
  page.on('request', request => {
    if (request.url().includes('/rpc/search_items_fuzzy')) asked.push(request.postData() || '')
  })
  return asked
}

// A second read of the same words took the drawn list away for a moment, and a tap in that moment was lost.
test('a search from a search page opened directly asks for its words once', async ({ page }) => {
  await seedSearchRequest(page)
  const asked = wordsAsked(page)
  await searchForRequest(page)
  // Words that are typed on the page wait 300 ms before they are asked for.
  await page.evaluate(() => new Promise(done => setTimeout(done, 600)))
  expect(asked).toHaveLength(1)
  expect(asked[0]).toContain(SEARCH_WORDS)
})

test('a search from a home page that has its list asks for its words once', async ({ page }) => {
  await seedSearchRequest(page)
  await page.goto('/#/pages/index/index')
  await expect(page.locator('.empty .empty-btn').first()).toBeVisible()
  const asked = wordsAsked(page)
  await searchForRequest(page)
  await page.evaluate(() => new Promise(done => setTimeout(done, 600)))
  expect(asked).toHaveLength(1)
  expect(asked[0]).toContain(SEARCH_WORDS)
})

for (const lang of ['zh', 'en'] as const) {
  test(`an empty search opens a request form for the signed-in reader in ${lang}`, async ({ page }) => {
    const f = await seedSearchRequest(page, { lang })
    await searchForRequest(page)
    await expect(page.locator('.empty .empty-btn')).toHaveCount(2)
    const notify = page.locator('.empty .empty-btn').first()
    await expect(notify).toHaveAttribute('aria-label', f.copy['home.notifyWhenPosted'])
    await notify.click()
    await expect(page).toHaveURL(/#\/pages\/saved-searches\/index$/)
    const form = page.getByRole('dialog')
    await expect(form).toBeVisible()
    await expect(form.locator('.fs-input input')).toHaveValue(SEARCH_WORDS)
    await expect(form.getByRole('button', { name: f.copy['savedSearch.type_sell'], exact: true })).toHaveAttribute('aria-pressed', 'true')
    expect(f.created).toEqual([])
    const saved = page.waitForResponse(response => response.url().includes('/saved_searches')
      && response.request().method() === 'POST')
    await form.locator('.fs-save').click()
    expect((await saved).ok()).toBe(true)
    await expect(form).toHaveCount(0)
    expect(f.created).toHaveLength(1)
    expect(f.created[0]).toMatchObject({
      keyword: SEARCH_WORDS, listing_type: 'sell', category: null, price_min: null, price_max: null,
    })
    await expect(page.locator('uni-toast')).toContainText(f.copy['savedSearch.created'])
  })

  test(`an empty search returns to its request form after sign-in in ${lang}`, async ({ page }) => {
    const f = await seedSearchRequest(page, { lang, signedIn: false })
    await serveSignIn(page, { user: SEARCH_READER })
    await searchForRequest(page)
    // The block is drawn anew when the read for Wanted answers; a press before that meets the old one.
    const wantedRead = page.waitForResponse(response => namesWords(response.request(), [SEARCH_WORDS, 'wanted']))
    await page.getByRole('tab', { name: f.copy['home.tabWanted'], exact: true }).click()
    await wantedRead
    // 50 ms after a tab is chosen the page goes back to its top. A tap that is on its way then lands beside the button.
    await page.evaluate(() => new Promise(done => setTimeout(done, 60)))
    await expect(page.locator('.empty .empty-btn')).toHaveCount(2)
    const notify = page.locator('.empty .empty-btn').first()
    await expect(notify).toHaveAttribute('aria-label', f.copy['home.notifyWhenPosted'])
    await notify.click()
    await expect(page).toHaveURL(/pages\/login\/index\?intent=[A-Za-z0-9_-]{12,80}$/)
    await signInWithPassword(page, key => f.copy[key])
    await expect(page).toHaveURL(/#\/pages\/saved-searches\/index$/)
    const form = page.getByRole('dialog')
    await expect(form.locator('.fs-input input')).toHaveValue(SEARCH_WORDS)
    await expect(form.getByRole('button', { name: f.copy['savedSearch.type_wanted'], exact: true })).toHaveAttribute('aria-pressed', 'true')
    expect(f.created).toEqual([])
    const saved = page.waitForResponse(response => response.url().includes('/saved_searches')
      && response.request().method() === 'POST')
    await form.locator('.fs-save').click()
    expect((await saved).ok()).toBe(true)
    await expect(form).toHaveCount(0)
    expect(f.created[0]).toMatchObject({ keyword: SEARCH_WORDS, listing_type: 'wanted' })
  })

  test(`an empty category offers a request form in ${lang}`, async ({ page }) => {
    const f = await seedSearchRequest(page, { lang })
    await page.goto('/#/pages/index/index')
    const category = f.copy['cat.rideshare']
    await page.locator('.cat-bar').getByRole('button', { name: category, exact: true }).click()
    const buttons = page.locator('.empty .empty-btn')
    await expect(buttons).toHaveCount(2)
    await expect(page.locator('.empty .empty-title')).toHaveText(f.copy['home.categoryEmptySell'].replace('{category}', category))
    await expect(buttons.nth(0)).toHaveText(f.copy['home.publishWanted'])
    await expect(buttons.nth(1)).toHaveText(f.copy['home.seeRequests'])
    await buttons.nth(0).click()
    await expect(page).toHaveURL(/#\/pages\/publish\/index$/)
    await expect(page.locator('.lt-seg.on')).toContainText(f.copy['publish.typeWanted'])
    await expect(page.locator('.field-value').first()).toContainText(category)
  })

  test(`an empty category returns to its request form after sign-in in ${lang}`, async ({ page }) => {
    const f = await seedSearchRequest(page, { lang, signedIn: false })
    await serveSignIn(page, { user: SEARCH_READER })
    await page.goto('/#/pages/index/index')
    const category = f.copy['cat.rideshare']
    await page.locator('.cat-bar').getByRole('button', { name: category, exact: true }).click()
    const buttons = page.locator('.empty .empty-btn')
    await expect(buttons).toHaveCount(2)
    await buttons.nth(0).click()
    await expect(page).toHaveURL(/pages\/login\/index\?intent=[A-Za-z0-9_-]{12,80}$/)
    await signInWithPassword(page, key => f.copy[key])
    await expect(page.locator('.lt-seg.on')).toContainText(f.copy['publish.typeWanted'])
    await expect(page.locator('.field-value').first()).toContainText(category)
  })

  test(`an empty category asks about a saved draft before its request form in ${lang}`, async ({ page }) => {
    const f = await seedSearchRequest(page, { lang })
    await page.addInitScript(({ owner, draft }) => {
      localStorage.setItem('account_private_storage_owner_v1', owner)
      // The envelope uni.setStorageSync writes for an object.
      localStorage.setItem('publish_draft_v1', JSON.stringify({ type: 'object', data: draft }))
    }, {
      owner: SEARCH_READER,
      draft: {
        form: { title: 'Desk lamp', description: '', price: '12', category: 'furniture', condition: 'good', location: 'UIUC', listingType: 'sell', negotiable: false },
        images: [], savedAt: 1_800_000_000_000,
      },
    })
    await page.goto('/#/pages/index/index')
    const category = f.copy['cat.rideshare']
    await page.locator('.cat-bar').getByRole('button', { name: category, exact: true }).click()
    const buttons = page.locator('.empty .empty-btn')
    await expect(buttons).toHaveCount(2)
    await buttons.nth(0).click()
    await expect(page).toHaveURL(/#\/pages\/publish\/index$/)
    const question = page.locator('.uni-modal')
    await expect(question).toBeVisible()
    await expect(question.locator('.uni-modal__title')).toHaveText(f.copy['publish.draftRestoreTitle'])
    await question.locator('.uni-modal__btn').filter({ hasText: f.copy['publish.draftDiscard'] }).click()
    await expect(page.locator('.lt-seg.on')).toContainText(f.copy['publish.typeWanted'])
    await expect(page.locator('.field-value').first()).toContainText(category)
  })

  test(`an empty category shows the other listings of the same category in ${lang}`, async ({ page }) => {
    const f = await seedSearchRequest(page, { lang })
    await page.goto('/#/pages/index/index')
    const category = f.copy['cat.rideshare']
    const pill = page.locator('.cat-bar').getByRole('button', { name: category, exact: true })
    await pill.click()
    const buttons = page.locator('.empty .empty-btn')
    await expect(buttons).toHaveCount(2)
    await buttons.nth(1).click()
    await expect(page.getByRole('tab', { name: f.copy['home.tabWanted'], exact: true })).toHaveAttribute('aria-selected', 'true')
    await expect(page.locator('.empty .empty-title')).toHaveText(f.copy['home.categoryEmptyWanted'].replace('{category}', category))
    await expect(buttons.nth(0)).toHaveText(f.copy['home.publishWanted'])
    await expect(buttons.nth(1)).toHaveText(f.copy['home.seeForSale'])
    await expect(pill).toHaveAttribute('aria-pressed', 'true')
    // The list goes back to its top within 50 ms of a change of tab; a tap in that moment lands beside the button.
    await page.evaluate(() => new Promise(done => setTimeout(done, 60)))
    await buttons.nth(1).click()
    await expect(page.getByRole('tab', { name: f.copy['home.tabOnSale'], exact: true })).toHaveAttribute('aria-selected', 'true')
    await expect(page.locator('.empty .empty-title')).toHaveText(f.copy['home.categoryEmptySell'].replace('{category}', category))
    await expect(pill).toHaveAttribute('aria-pressed', 'true')
  })

  test(`an empty search goes on in the community in ${lang}`, async ({ page }) => {
    const f = await seedSearchRequest(page, { lang })
    const addresses: string[] = []
    page.on('framenavigated', frame => { if (frame === page.mainFrame()) addresses.push(frame.url()) })
    await searchForRequest(page, 'desk lamp')
    const line = page.locator('.empty .empty-link')
    await expect(line).toBeVisible()
    await expect(page.locator('.search-next-steps')).toHaveCount(0)
    await expect(line).toHaveText(f.copy['home.searchCommunity'].replace('{q}', 'desk lamp'))
    const searched = page.waitForRequest(request => namesWords(request, ['desk', 'lamp']))
    await line.click()
    await searched
    await expect(page).toHaveURL(/#\/pages\/plaza\/index\?view=all$/)
    await expect(page.locator('.search-bar .sb-input input')).toHaveValue('desk lamp')
    await page.locator('.empty .state-btn').click()
    await expect(page.locator('.topic-title-input input')).toHaveValue('desk lamp')
    expect(addresses.filter(address => /desk|lamp/.test(decodeURIComponent(address)))).toEqual([])
  })
}

/** Whether a request names every one of the words, in its address or in its body. */
function namesWords(request: Request, words: string[]) {
  const text = `${decodeURIComponent(request.url())} ${request.postData() || ''}`
  return words.every(word => text.includes(word))
}

test('an empty search goes on in all boards and the latest activity of the community', async ({ page }) => {
  const f = await seedSearchRequest(page)
  const board = 'campus-life'
  const addresses: string[] = []
  page.on('framenavigated', frame => { if (frame === page.mainFrame()) addresses.push(frame.url()) })
  // Reached by taps: a page opened at an address with a query is drawn anew by the next tab switch.
  await page.goto('/#/pages/plaza/index')
  await page.getByRole('button', { name: f.copy['a11y.search'], exact: true }).click()
  await page.locator('.board-filters').getByRole('button', { name: f.copy[`plaza.category.${board}`], exact: true }).click()
  const unanswered = page.getByRole('tab', { name: f.copy['plaza.tab.unanswered'], exact: true })
  await unanswered.click()
  await expect(unanswered).toHaveAttribute('aria-selected', 'true')
  await expect(page.locator('.board-filters .board-chip.active')).toHaveText(f.copy[`plaza.category.${board}`])
  await page.locator('.tabbar').getByRole('button', { name: f.copy['nav.home'], exact: true }).click()
  await page.locator('.search-proxy:visible').click()
  const input = page.locator('.sf-input input')
  await input.fill('desk lamp')
  await input.press('Enter')
  await expect(page.locator('.search-proxy .sf-text:visible')).toHaveText('desk lamp')
  const line = page.locator('.empty .empty-link')
  await expect(line).toBeVisible()
  // The market's own search has sent the words before; only what leaves after the tap counts.
  const asked: string[] = []
  page.on('request', request => { if (namesWords(request, ['desk', 'lamp'])) asked.push(`${decodeURIComponent(request.url())} ${request.postData() || ''}`) })
  await line.click()
  await expect(page).toHaveURL(/#\/pages\/plaza\/index\?view=all$/)
  await expect(page.locator('.search-bar .sb-input input')).toHaveValue('desk lamp')
  await expect(page.locator('.board-filters .board-chip.active')).toHaveText(f.copy['plaza.allBoards'])
  await expect(page.getByRole('tab', { name: f.copy['plaza.tab.active'], exact: true })).toHaveAttribute('aria-selected', 'true')
  await expect(page.locator('.empty .state-btn')).toBeVisible()
  expect(asked.length).toBeGreaterThan(0)
  expect(asked.filter(text => text.includes(board))).toEqual([])
  await page.locator('.empty .state-btn').click()
  await expect(page.locator('.topic-title-input input')).toHaveValue('desk lamp')
  expect(addresses.filter(address => /desk|lamp/.test(decodeURIComponent(address)))).toEqual([])
})

/** A search for words of which the one listing holds a part only. The list ends with it, so the next steps stand below. */
async function searchWithPart(page: Page, words = 'ipad pro') {
  const reads: string[] = []
  await page.route('**/rest/v1/rpc/search_items_fuzzy*', route => {
    reads.push(route.request().postData() || '')
    return route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify([{
        id: 'pods-1', user_id: 'seller', title: 'AirPods Pro', description: '', price: 90, category: 'electronics',
        condition: 'good', status: 'active', listing_type: 'sell', location: 'Champaign', location_verified: false,
        images: [], view_count: 0, created_at: '2026-11-20T00:00:00Z', updated_at: '2026-11-20T00:00:00Z',
      }]),
    })
  })
  await page.goto('/#/pages/search/index')
  const input = page.locator('.sf-input input')
  await input.fill(words)
  // The home page asks for the words a moment after it has opened; until then the rows are those of the list before.
  const answered = page.waitForResponse(response => response.url().includes('/rpc/search_items_fuzzy'))
  await input.press('Enter')
  await answered
  await expect(page.locator('.card').filter({ hasText: 'AirPods Pro' })).toHaveCount(1)
  return reads
}

for (const lang of ['zh', 'en'] as const) {
  test(`a search that found a part of its words ends with the request form in ${lang}`, async ({ page }) => {
    const f = await seedSearchRequest(page, { lang })
    await searchWithPart(page)
    const steps = page.locator('.search-next-steps')
    await expect(steps.getByRole('button')).toHaveCount(2)
    await expect(page.locator('.empty')).toHaveCount(0)
    await steps.getByRole('button', { name: f.copy['home.notifyWhenPosted'], exact: true }).click()
    await expect(page).toHaveURL(/#\/pages\/saved-searches\/index$/)
    const form = page.getByRole('dialog')
    await expect(form.locator('.fs-input input')).toHaveValue('ipad pro')
    const saved = page.waitForResponse(response => response.url().includes('/saved_searches')
      && response.request().method() === 'POST')
    await form.locator('.fs-save').click()
    expect((await saved).ok()).toBe(true)
    expect(f.created).toHaveLength(1)
    expect(f.created[0]).toMatchObject({ keyword: 'ipad pro', listing_type: 'sell', category: null })
  })

  test(`a search that found a part of its words returns to the request form after sign-in in ${lang}`, async ({ page }) => {
    const f = await seedSearchRequest(page, { lang, signedIn: false })
    await serveSignIn(page, { user: SEARCH_READER })
    await searchWithPart(page)
    await page.locator('.search-next-steps').getByRole('button', { name: f.copy['home.notifyWhenPosted'], exact: true }).click()
    await expect(page).toHaveURL(/pages\/login\/index\?intent=[A-Za-z0-9_-]{12,80}$/)
    await signInWithPassword(page, key => f.copy[key])
    await expect(page).toHaveURL(/#\/pages\/saved-searches\/index$/)
    await expect(page.getByRole('dialog').locator('.fs-input input')).toHaveValue('ipad pro')
    expect(f.created).toEqual([])
  })

  test(`a search that found a part of its words goes on in the community in ${lang}`, async ({ page }) => {
    const f = await seedSearchRequest(page, { lang })
    const addresses: string[] = []
    page.on('framenavigated', frame => { if (frame === page.mainFrame()) addresses.push(frame.url()) })
    // A slip stays as it was typed: the community guesses for itself.
    await searchWithPart(page, 'ipda pro')
    const line = page.locator('.search-next-steps').getByRole('button', { name: f.copy['home.searchCommunity'].replace('{q}', 'ipda pro'), exact: true })
    await line.click()
    await expect(page).toHaveURL(/#\/pages\/plaza\/index\?view=all$/)
    await expect(page.locator('.search-bar .sb-input input')).toHaveValue('ipda pro')
    expect(addresses.filter(address => /ipda/.test(decodeURIComponent(address)))).toEqual([])
  })
}

test('the next steps below a result go with a category, a filter and the words', async ({ page }) => {
  const f = await seedSearchRequest(page)
  const reads = await searchWithPart(page)
  const steps = page.locator('.search-next-steps'), card = page.locator('.card').filter({ hasText: 'AirPods Pro' })
  await expect(steps).toBeVisible()
  const pill = page.locator('.cat-bar').getByRole('button', { name: f.copy['cat.electronics'], exact: true })
  const again = (count: number) => expect.poll(() => reads.length).toBeGreaterThan(count)
  let before = reads.length
  await pill.click()
  await again(before)
  await expect(page.locator('.result-count')).toBeVisible()
  await expect(card).toHaveCount(1)
  await expect(steps).toHaveCount(0)
  before = reads.length
  await page.locator('.cat-bar').getByRole('button', { name: f.copy['cat.all'], exact: true }).click()
  await again(before)
  await expect(steps).toBeVisible()
  before = reads.length
  await page.locator('.filter-btn:visible').click()
  await page.getByRole('spinbutton', { name: f.copy['filter.priceMin'], exact: true }).fill('10')
  await page.locator('.fs-apply').click()
  await again(before)
  await expect(page.locator('.result-count')).toBeVisible()
  await expect(card).toHaveCount(1)
  await expect(steps).toHaveCount(0)
})

test('a request form stays closed after closing and returning to the page', async ({ page }) => {
  const f = await seedSearchRequest(page)
  await searchForRequest(page, '  desk   chair  ')
  await expect(page.locator('.empty .empty-btn')).toHaveCount(2)
  const notify = page.locator('.empty .empty-btn').first()
  await expect(notify).toHaveAttribute('aria-label', f.copy['home.notifyWhenPosted'])
  await notify.click()
  const form = page.getByRole('dialog')
  await expect(form.locator('.fs-input input')).toHaveValue('desk chair')
  await form.locator('.fs-cancel').click()
  await expect(form).toHaveCount(0)
  await page.evaluate(() => {
    const api = (window as unknown as { uni: { navigateTo: (value: { url: string }) => void } }).uni
    api.navigateTo({ url: '/pages/search/index' })
  })
  await expect(page).toHaveURL(/pages\/search\/index$/)
  await page.goBack()
  await expect(page).toHaveURL(/pages\/saved-searches\/index$/)
  await expect(form).toHaveCount(0)
  expect(f.created).toEqual([])
})

test('a request form stays closed when another account signs in', async ({ page }) => {
  const f = await seedSearchRequest(page)
  await searchForRequest(page)
  await expect(page.locator('.empty .empty-btn')).toHaveCount(2)
  await page.locator('.empty .empty-btn').first().click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.evaluate(async () => {
    const modulePath = '/src/composables/useAuth.ts'
    const { useAuth } = await import(modulePath)
    await useAuth().signOut({ redirect: false })
  })
  await expect(page).toHaveURL(/pages\/login\/index/)
  await serveSignIn(page, { user: '22222222-2222-4222-8222-222222222222' })
  await signInWithPassword(page, key => f.copy[key])
  await expect(page).toHaveURL(/pages\/saved-searches\/index$/)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  expect(f.created).toEqual([])
})

test('leaving an open request form consumes the handoff', async ({ page }) => {
  const f = await seedSearchRequest(page)
  await searchForRequest(page)
  await expect(page.locator('.empty .empty-btn')).toHaveCount(2)
  await page.locator('.empty .empty-btn').first().click()
  const form = page.getByRole('dialog')
  await expect(form.locator('.fs-input input')).toHaveValue(SEARCH_WORDS)
  await page.evaluate(() => {
    const api = (window as unknown as { uni: { navigateTo: (value: { url: string }) => void } }).uni
    api.navigateTo({ url: '/pages/search/index' })
  })
  await expect(page).toHaveURL(/pages\/search\/index$/)
  await page.goBack()
  await expect(page).toHaveURL(/pages\/saved-searches\/index$/)
  await expect(form).toHaveCount(0)
  expect(f.created).toEqual([])
})

test('request words fit the field without a partial emoji', async ({ page }) => {
  await seedSearchRequest(page)
  await searchForRequest(page, 'a'.repeat(59) + '\u{1f4da} desk')
  await expect(page.locator('.empty .empty-btn')).toHaveCount(2)
  await page.locator('.empty .empty-btn').first().click()
  await expect(page.getByRole('dialog').locator('.fs-input input')).toHaveValue('a'.repeat(59))
})

// Each of these is one character on screen, written in several code points, and crosses unit 60.
const WHOLE_AT_THE_LIMIT = {
  family: '\u{1f468}\u200d\u{1f469}\u200d\u{1f467}',
  flag: '\u{1f1fa}\u{1f1f8}',
  keycap: '1\ufe0f\u20e3',
  'skin tone': '\u{1f44d}\u{1f3fd}',
}
for (const [name, emoji] of Object.entries(WHOLE_AT_THE_LIMIT)) {
  test(`request words keep a ${name} emoji whole at the limit`, async ({ page }) => {
    await seedSearchRequest(page)
    await searchForRequest(page, 'a'.repeat(58) + emoji + ' desk')
    await expect(page.locator('.empty .empty-btn')).toHaveCount(2)
    await page.locator('.empty .empty-btn').first().click()
    await expect(page.getByRole('dialog').locator('.fs-input input')).toHaveValue('a'.repeat(58))
  })
}

test('saved words are kept with one plain space between them', async ({ page }) => {
  const f = await seedSearchRequest(page)
  await page.goto('/#/pages/saved-searches/index')
  await expect(page.locator('.empty .empty-text')).toHaveText(f.copy['savedSearch.empty'])
  await page.getByRole('button', { name: f.copy['a11y.addSavedSearch'], exact: true }).click()
  const form = page.getByRole('dialog')
  await form.locator('.fs-input input').fill('\u81ea\u884c\u8f66\u3000\u4e8c\u624b')
  const saved = page.waitForResponse(response => response.url().includes('/saved_searches')
    && response.request().method() === 'POST')
  await form.locator('.fs-save').click()
  expect((await saved).ok()).toBe(true)
  expect(f.created).toHaveLength(1)
  expect(f.created[0].keyword).toBe('\u81ea\u884c\u8f66 \u4e8c\u624b')
})

const outline = (page: Page) => page.locator('.empty .empty-btn-quiet').evaluate(button => getComputedStyle(button).boxShadow)

test('the quiet button of an empty search has an outline', async ({ page }) => {
  const f = await seedSearchRequest(page)
  await searchForRequest(page)
  await expect(page.locator('.empty .empty-btn-quiet')).toHaveText(f.copy['home.clearSearch'])
  expect(await outline(page)).not.toBe('none')
})

test('the quiet button of an empty category has an outline', async ({ page }) => {
  const f = await seedSearchRequest(page)
  await page.goto('/#/pages/index/index')
  await page.locator('.cat-bar').getByRole('button', { name: f.copy['cat.rideshare'], exact: true }).click()
  await expect(page.locator('.empty .empty-btn-quiet')).toHaveText(f.copy['home.seeRequests'])
  expect(await outline(page)).not.toBe('none')
})

test('control: an empty feed without words offers listing creation', async ({ page }) => {
  const f = await seedSearchRequest(page)
  await page.goto('/#/pages/index/index')
  await expect(page.locator('.empty .empty-btn')).toHaveAttribute('aria-label', f.copy['home.postItem'])
})

test('control: a selected category keeps its filter action', async ({ page }) => {
  const f = await seedSearchRequest(page)
  await searchForRequest(page)
  await page.locator('.pill').getByText(f.copy['cat.furniture'], { exact: true }).click()
  await expect(page.locator('.empty .empty-btn')).toHaveCount(1)
  await expect(page.locator('.empty .empty-btn')).toHaveAttribute('aria-label', f.copy['home.clearFilters'])
})

test('control: a price filter keeps its filter action', async ({ page }) => {
  const f = await seedSearchRequest(page)
  await searchForRequest(page)
  await page.locator('.filter-btn:visible').click()
  await page.getByRole('spinbutton', { name: f.copy['filter.priceMin'], exact: true }).fill('10')
  await page.locator('.fs-apply').click()
  await expect(page.locator('.empty .empty-btn')).toHaveCount(1)
  await expect(page.locator('.empty .empty-btn')).toHaveAttribute('aria-label', f.copy['home.clearFilters'])
})

test('control: a category with a price filter keeps its filter action', async ({ page }) => {
  const f = await seedSearchRequest(page)
  await page.goto('/#/pages/index/index')
  await page.locator('.cat-bar').getByRole('button', { name: f.copy['cat.rideshare'], exact: true }).click()
  await page.locator('.filter-btn:visible').click()
  await page.getByRole('spinbutton', { name: f.copy['filter.priceMin'], exact: true }).fill('10')
  await page.locator('.fs-apply').click()
  await expect(page.locator('.empty .empty-btn')).toHaveCount(1)
  await expect(page.locator('.empty .empty-btn')).toHaveAttribute('aria-label', f.copy['home.clearFilters'])
})

test('control: a read error offers retry', async ({ page }) => {
  const f = await seedSearchRequest(page)
  f.state.readError = true
  await page.goto('/#/pages/index/index')
  await expect(page.locator('.empty .empty-btn')).toHaveAttribute('aria-label', f.copy['home.retry'])
})

/*
 * uni hands what is typed to the page at most every 100 ms. With the page's clock paused a moment ahead,
 * the first key reaches the page at once and the next ones only when the test moves the clock on.
 */
const pauseClock = async (page: Page) => page.clock.pauseAt(new Date(await page.evaluate(() => Date.now()) + 5_000))
const afterEnter = async (page: Page) => {
  await page.clock.runFor(1_000)
  await page.clock.resume()
}

// D-75 item 17: the search page opens with the words the market searches for, the caret after them.
test('the search page opens with the words searched for, and one more word is searched with them', async ({ page }) => {
  await page.clock.install()
  await seedSearchRequest(page)
  const addresses: string[] = []
  page.on('framenavigated', frame => { if (frame === page.mainFrame()) addresses.push(decodeURIComponent(frame.url())) })
  await searchForRequest(page)
  await page.locator('.search-proxy:visible').click()
  await expect(page).toHaveURL(/#\/pages\/search\/index$/)
  const input = page.locator('.sf-input input')
  await expect(input).toHaveValue(SEARCH_WORDS)
  await expect(input).toBeFocused()
  await expect.poll(() => input.evaluate(field => (field as HTMLInputElement).selectionStart)).toBe(SEARCH_WORDS.length)
  // One more word, and Enter right after its last key.
  await pauseClock(page)
  await input.pressSequentially(' lamp')
  await expect(input).toHaveValue(`${SEARCH_WORDS} lamp`)
  const both = page.waitForRequest(request => request.url().includes('/rpc/search_items_fuzzy') && namesWords(request, ['lamp']))
  await input.press('Enter')
  await afterEnter(page)
  await expect(page.locator('.search-proxy .sf-text:visible')).toHaveText(`${SEARCH_WORDS} lamp`)
  await both
  await page.locator('.search-proxy:visible').click()
  await expect(input).toHaveValue(`${SEARCH_WORDS} lamp`)
  expect(addresses.filter(address => address.includes('lamp') || address.includes(SEARCH_WORDS))).toEqual([])
})

test('a search emptied on the search page and sent right after the last key is cleared', async ({ page }) => {
  await page.clock.install()
  const f = await seedSearchRequest(page)
  await searchForRequest(page)
  await page.locator('.search-proxy:visible').click()
  const input = page.locator('.sf-input input')
  await expect(input).toHaveValue(SEARCH_WORDS)
  await pauseClock(page)
  await input.press('Backspace')
  await input.press('ControlOrMeta+a')
  await input.press('Backspace')
  await expect(input).toHaveValue('')
  await input.press('Enter')
  await afterEnter(page)
  await expect(page).toHaveURL(/#\/(?:pages\/index\/index)?$/)
  await expect(page.locator('.search-proxy .sf-text')).toHaveCount(0)
  await expect(page.locator('.empty .empty-btn').first()).toHaveAttribute('aria-label', f.copy['home.postItem'])
})

test('after an account change the emptied search page hands nothing on with Enter', async ({ page }) => {
  await seedSearchRequest(page)
  const addresses: string[] = []
  page.on('framenavigated', frame => { if (frame === page.mainFrame()) addresses.push(decodeURIComponent(frame.url())) })
  await searchForRequest(page)
  await page.locator('.search-proxy:visible').click()
  const input = page.locator('.sf-input input')
  await expect(input).toHaveValue(SEARCH_WORDS)
  const opened = addresses.length
  await page.evaluate(async () => {
    const modulePath = '/src/composables/useAuth.ts'
    const { useAuth } = await import(modulePath)
    await useAuth().signOut({ redirect: false })
  })
  await expect(input).toHaveValue('')
  await input.press('Enter')
  // The page is still there: the next words typed are the first it hands on.
  await input.fill('lamp')
  await input.press('Enter')
  await expect(page).toHaveURL(/#\/(?:pages\/index\/index)?$/)
  await expect(page.locator('.search-proxy .sf-text:visible')).toHaveText('lamp')
  expect(addresses.slice(opened).filter(address => /#\/(?:pages\/index\/index)?$/.test(address))).toHaveLength(1)
})

test('control: the search page opens empty when the market has no search', async ({ page }) => {
  await seedSearchRequest(page)
  await page.goto('/#/pages/index/index')
  await page.locator('.search-proxy:visible').click()
  await expect(page).toHaveURL(/#\/pages\/search\/index$/)
  const input = page.locator('.sf-input input')
  await expect(input).toBeFocused()
  await expect(input).toHaveValue('')
})

test('control: the search page opens empty for another account', async ({ page }) => {
  const f = await seedSearchRequest(page)
  await searchForRequest(page)
  await page.evaluate(async () => {
    const modulePath = '/src/composables/useAuth.ts'
    const { useAuth } = await import(modulePath)
    await useAuth().signOut({ redirect: false })
    const api = (window as unknown as { uni: { navigateTo: (value: { url: string }) => void } }).uni
    api.navigateTo({ url: '/pages/login/index' })
  })
  await expect(page).toHaveURL(/pages\/login\/index/)
  await serveSignIn(page, { user: '22222222-2222-4222-8222-222222222222' })
  await signInWithPassword(page, key => f.copy[key])
  await expect(page).toHaveURL(/#\/(?:pages\/index\/index)?$/)
  await page.locator('.search-proxy:visible').click()
  await expect(page).toHaveURL(/#\/pages\/search\/index$/)
  await expect(page.locator('.sf-input input')).toHaveValue('')
})
