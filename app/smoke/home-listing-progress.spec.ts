import { test, expect, type Page } from '@playwright/test'
import { AUTHOR, READER, installTopicFixture, text } from './community-topic-fixture'

const hiddenId = '77777777-7777-4777-8777-777777777777'
const itemId = (n: number) => `22222222-2222-4222-8222-${String(n + 1).padStart(12, '0')}`
type Read = { kind: 'ids' | 'items'; ids?: string[]; offset?: number; limit?: number; sort?: string }

function feedRows(count: number, live: (index: number) => boolean) {
  return Array.from({ length: count }, (_, index) => ({
    id: itemId(index), user_id: AUTHOR, title: `Live ride ${String(index).padStart(4, '0')}`,
    title_i18n: { en: `Live ride ${String(index).padStart(4, '0')}` }, source_lang: 'en',
    description: '', description_i18n: null, price: index, view_count: count - index,
    status: 'active', category: 'rideshare', condition: 'good', listing_type: 'sell',
    location: 'Illini Union', location_verified: false, images: [], image_dimensions: [],
    favorite_count: 0, negotiable: false,
    created_at: new Date(Date.UTC(2026, 11, 20) - index * 60_000).toISOString(),
    listing_details: {
      kind: 'rideshare', origin: 'Illini Union', destination: 'Chicago ORD',
      departure_date: live(index) ? '2100-01-01' : '2000-01-01',
      departure_time: '12:00', seats: 2, price_unit: 'person', time_zone: 'America/Chicago',
    },
    profile: { id: AUTHOR, nickname: 'Feed seller', avatar_url: null, is_illini_verified: true },
  }))
}

async function feedFixture(page: Page, rows: ReturnType<typeof feedRows>, hidden: boolean, failAt = 0) {
  await installTopicFixture(page, { user: hidden ? READER : null })
  let active = false
  let failed = false
  const reads: Read[] = []
  await page.route('**/rest/v1/hidden_items?**', route => route.fulfill({
    contentType: 'application/json', body: JSON.stringify(hidden ? [{ item_id: hiddenId }] : []),
  }))
  await page.route('**/rest/v1/rpc/browse_listing_ids', route => {
    const args = route.request().postDataJSON()
    let selected = active ? rows : []
    if (args.category_in) selected = selected.filter(row => row.category === args.category_in)
    if (args.before_created_in) selected = selected.filter(row =>
      row.created_at < args.before_created_in
      || (row.created_at === args.before_created_in && row.id < args.before_id_in))
    const sort = String(args.sort_in)
    if (sort === 'price_desc') selected = [...selected].reverse()
    const offset = sort === 'recommended' ? 0 : Number(args.offset_in)
    const limit = sort === 'recommended' ? 200 : Number(args.limit_in)
    if (active) reads.push({ kind: 'ids', sort, offset, limit })
    return route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify(selected.slice(offset, offset + limit).map(row => ({ id: row.id, reason: 'recent' }))),
    })
  })
  await page.route('**/rest/v1/items?**', route => {
    const query = new URL(route.request().url()).searchParams
    if (!query.get('select')?.includes('listing_details')) {
      return route.fulfill({ contentType: 'application/json', body: '[]' })
    }
    let selected = active ? rows : []
    const wanted = /^in\.\((.*)\)$/.exec(query.get('id') || '')?.[1]
      .split(',').map(id => id.replaceAll('"', ''))
    if (wanted) selected = selected.filter(row => wanted.includes(row.id))
    for (const condition of query.getAll('or')) {
      const date = /listing_details->>departure_date\.gte\.(\d{4}-\d{2}-\d{2})/.exec(condition)
      if (date) selected = selected.filter(row => row.listing_details.departure_date >= date[1])
    }
    if (!wanted) {
      const offset = Number(query.get('offset') || 0)
      selected = selected.slice(offset, offset + Number(query.get('limit') || 20))
    }
    if (active) {
      reads.push({ kind: 'items', ids: wanted || selected.map(row => row.id) })
      if (!failed && reads.length === failAt) {
        failed = true
        return route.fulfill({
          status: 500, contentType: 'application/json',
          body: JSON.stringify({ code: 'XX000', message: 'fixture_read_failure' }),
        })
      }
    }
    return route.fulfill({ contentType: 'application/json', body: JSON.stringify(selected) })
  })
  return { reads, start() { active = true; reads.length = 0 } }
}

const feedScroller = (page: Page) => page.locator('.feed').evaluateHandle(root =>
  [root, ...root.querySelectorAll('*')].find(node => {
    const element = node as HTMLElement
    return /(auto|scroll)/.test(getComputedStyle(element).overflowY)
      && element.scrollHeight > element.clientHeight + 4
  }) as HTMLElement)

for (const width of [390, 1280]) {
  for (const sort of ['latest', 'recommended']) {
    test(`W3 home: sparse ${sort} reaches its end without a scroll at ${width}`, async ({ page }, testInfo) => {
      await page.setViewportSize({ width, height: 844 })
      const rows = feedRows(100, index => index % 10 === 0)
      const server = await feedFixture(page, rows, sort === 'latest')
      await page.goto('/#/pages/index/index', { waitUntil: 'networkidle' })
      server.start()
      await page.locator('.discovery-controls').getByRole('button', { name: text(`sort.${sort}`), exact: true }).click()
      const cards = page.locator('.feed .card:not(.skeleton-card)')
      try {
        await expect(cards).toHaveCount(10)
        const shown = await cards.evaluateAll(elements => elements.map(element => element.getAttribute('aria-label')).sort())
        expect(shown).toEqual(rows.filter(row => row.listing_details.departure_date === '2100-01-01').map(row => row.title).sort())
        await expect(page.locator('.feed .tip').filter({ hasText: text('home.endOf') })).toContainText('10')
        expect(server.reads.filter(read => read.kind === 'ids' && read.sort === sort).length).toBeGreaterThan(0)
      } finally {
        await page.screenshot({ path: testInfo.outputPath(`sparse-${sort}-${width}.png`), animations: 'disabled' })
      }
    })
  }

  for (const retry of [false, true]) {
    test(`W3 home: a 900-row expired prefix continues automatically ${retry ? 'after retry' : 'without retry'} at ${width}`, async ({ page }, testInfo) => {
      await page.setViewportSize({ width, height: 844 })
      const rows = feedRows(1000, index => index >= 900)
      const server = await feedFixture(page, rows, true, retry ? 4 : 0)
      await page.goto('/#/pages/index/index', { waitUntil: 'networkidle' })
      await page.getByRole('button', { name: text('a11y.filter'), exact: true }).click()
      await page.locator('.filter-sheet').getByRole('button', { name: text('sort.priceAsc'), exact: true }).click()
      server.start()
      await page.locator('.filter-sheet').getByRole('button', { name: text('filter.apply'), exact: true }).click()
      const cards = page.locator('.feed .card:not(.skeleton-card)')
      try {
        if (retry) {
          await expect(page.locator('.feed [role="alert"]')).toBeVisible()
          expect(server.reads).toHaveLength(4)
          const pendingId = server.reads[3].ids![0]
          await page.locator('.feed').getByRole('button', { name: text('home.retry'), exact: true }).click()
          await expect.poll(() => server.reads.length).toBeGreaterThan(4)
          expect(server.reads[4].kind, 'retry resumes the pending row read').toBe('items')
          expect(server.reads[4].ids).toContain(pendingId)
        }
        await expect.poll(() => cards.count(), { timeout: 30_000 }).toBeGreaterThanOrEqual(20)
        expect(server.reads.length, 'large batches reach the first visible page economically').toBeLessThanOrEqual(retry ? 28 : 24)
        await page.screenshot({ path: testInfo.outputPath(`prefix-first-${retry}-${width}.png`), animations: 'disabled' })
        const scroller = await feedScroller(page)
        // uni's scroll-view drops a "reached the bottom" that comes within 200 ms of the last one, and
        // this fixture answers faster than that; the page would then look for itself a little later.
        const scrollToEnd = async () => {
          await page.waitForTimeout(250)
          await scroller.evaluate(element => { element.scrollTop = element.scrollHeight })
        }
        for (let load = 0; await cards.count() < 100 && load < 10; load++) {
          const before = await cards.count()
          await scrollToEnd()
          await expect.poll(() => cards.count()).toBeGreaterThan(before)
        }
        await expect(cards).toHaveCount(100)
        await scrollToEnd()
        const end = page.locator('.feed .tip').filter({ hasText: text('home.endOf') })
        await expect(end).toContainText('100')
        const shown = await cards.evaluateAll(elements => elements.map(element => element.getAttribute('aria-label')).sort())
        expect(shown).toEqual(rows.slice(900).map(row => row.title).sort())
        expect(new Set(shown).size).toBe(100)
        expect(server.reads.length).toBeLessThanOrEqual(retry ? 40 : 36)
        await scrollToEnd()
        await expect(end).toBeVisible()
      } finally {
        await page.screenshot({ path: testInfo.outputPath(`prefix-end-${retry}-${width}.png`), animations: 'disabled' })
      }
    })
  }
}

// uni's scroll-view measures the 200 ms with the scroll event's own time. One and the same time for all of
// them makes it drop every "reached the bottom" after the first, as it does when they come close together.
test('the list goes on when uni drops a "reached the bottom"', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.addInitScript(() => {
    const time = Object.getOwnPropertyDescriptor(Event.prototype, 'timeStamp')!.get!
    Object.defineProperty(Event.prototype, 'timeStamp', {
      configurable: true,
      get() { return this.type === 'scroll' ? 1000 : time.call(this) },
    })
  })
  const server = await feedFixture(page, feedRows(70, () => true), true)
  await page.goto('/#/pages/index/index', { waitUntil: 'networkidle' })
  server.start()
  await page.locator('.discovery-controls').getByRole('button', { name: text('sort.latest'), exact: true }).click()
  const cards = page.locator('.feed .card:not(.skeleton-card)')
  await expect(cards).toHaveCount(20)
  const scroller = await feedScroller(page)

  // Resting in the middle of the list asks for nothing.
  const read = server.reads.length
  await scroller.evaluate(element => { element.scrollTop = 300 })
  await page.waitForTimeout(600)
  expect(server.reads).toHaveLength(read)

  for (const count of [40, 60, 70]) {
    await scroller.evaluate(element => { element.scrollTop = element.scrollHeight })
    await expect(cards).toHaveCount(count)
  }
  await expect(page.locator('.feed .tip').filter({ hasText: text('home.endOf') })).toContainText('70')

  // Nor does resting at its real end.
  const all = server.reads.length
  await scroller.evaluate(element => { element.scrollTop = 300 })
  await scroller.evaluate(element => { element.scrollTop = element.scrollHeight })
  await page.waitForTimeout(600)
  expect(server.reads).toHaveLength(all)
})

test('the count of a category says when more listings follow', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const server = await feedFixture(page, feedRows(45, () => true), true)
  await page.goto('/#/pages/index/index', { waitUntil: 'networkidle' })
  server.start()
  await page.locator('.cat-bar').getByRole('button', { name: text('cat.rideshare'), exact: true }).click()
  const cards = page.locator('.feed .card:not(.skeleton-card)')
  const count = page.locator('.feed .result-count')
  await expect(cards).toHaveCount(20)
  await expect(count).toContainText('20+')
  await expect(count).toHaveText(text('home.resultsMore').replace('{n}', '20'))

  const scroller = await feedScroller(page)
  for (const shown of [40, 45]) {
    // uni's scroll-view drops a "reached the bottom" that comes within 200 ms of the last one: scroll again
    // while the next page is not there, and never once it is, so no page is read ahead of the count.
    await expect.poll(async () => {
      const now = await cards.count()
      if (now < shown) await scroller.evaluate(element => { element.scrollTop = element.scrollHeight })
      return now
    }).toBeGreaterThanOrEqual(shown)
  }
  await expect(cards).toHaveCount(45)
  await expect(count).toHaveText(`45 ${text('home.results').split('|')[1]}`)
})
