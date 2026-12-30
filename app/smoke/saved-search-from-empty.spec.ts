import { test, expect } from '@playwright/test'
import { serveSignIn, signInWithPassword } from './sign-in-fixture'
import { SEARCH_READER, SEARCH_WORDS, seedSearchRequest, searchForRequest } from './saved-search-request-fixture'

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
    await page.getByRole('tab', { name: f.copy['home.tabWanted'], exact: true }).click()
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
    await buttons.nth(1).click()
    await expect(page.getByRole('tab', { name: f.copy['home.tabOnSale'], exact: true })).toHaveAttribute('aria-selected', 'true')
    await expect(page.locator('.empty .empty-title')).toHaveText(f.copy['home.categoryEmptySell'].replace('{category}', category))
    await expect(pill).toHaveAttribute('aria-pressed', 'true')
  })
}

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
