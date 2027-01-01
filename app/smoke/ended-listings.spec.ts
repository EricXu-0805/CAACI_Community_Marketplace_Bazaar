import { test, expect, type Page } from '@playwright/test'
import { CURRENT_CONSENT_VERSION } from '../src/legal'
import { supabaseRefForBuild } from './supabase-ref'

/*
 * D-71 item 10: a ride that has left and a rental that has ended are not offered as current.
 *
 * The pages run against a stand-in for the backend. A plain list is answered the way the table
 * answers the two date conditions the list sends (scripts/ended-listings-feed.test.mjs runs the
 * same requests on a real database); a search and every other read return what they are asked
 * for, so a listing that is over still shows there and carries its line.
 */
test.use({ viewport: { width: 1440, height: 900 }, isMobile: false, hasTouch: false })

const UID = '11111111-1111-4111-8111-111111111111'
const OTHER = '33333333-3333-4333-8333-333333333333'
const REF = supabaseRefForBuild()
// 21:00 on 22 December on campus, 11:00 on 23 December in Shanghai.
const NOW = '2026-12-23T03:00:00Z'
const TODAY = '2026-12-22'
const YESTERDAY = '2026-12-21'
const png = Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c636000000200010005fe02fea70000000049454e44ae426082', 'hex')
const profile = { id: UID, nickname: 'Demo student', avatar_url: null, bio: '', tos_version: CURRENT_CONSENT_VERSION, suspension_level: 0, suspended_until: null, is_illini_verified: true, location: 'UIUC' }
const ride = (date: string, time: string) => ({ kind: 'rideshare', origin: 'Illini Union', destination: 'Chicago ORD', departure_date: date, departure_time: time, seats: 3, price_unit: 'person', time_zone: 'America/Chicago' })
const room = (until: string) => ({ kind: 'housing', available_from: '2026-09-01', available_to: until, price_unit: 'month', room_type: 'private' })
const listing = (n: number, owner: string, title: string, category: string, details: unknown, extra: Record<string, unknown> = {}) => ({
  id: `22222222-2222-4222-8222-00000000000${n}`, user_id: owner, title, title_i18n: null, description: '', description_i18n: null,
  source_lang: 'en', price: 30 + n, category, condition: 'good', status: 'active', listing_type: 'sell', location: '', location_verified: false,
  location_checked_at: null, images: [], image_dimensions: [], view_count: 0, favorite_count: 0, negotiable: false, listing_details: details,
  created_at: `2026-12-20T10:0${n}:00+00:00`, updated_at: '2026-12-20T12:00:00+00:00', profile: { ...profile, id: owner }, ...extra,
})
const LEFT_TODAY = listing(1, OTHER, 'Ride that left today', 'rideshare', ride(TODAY, '20:00'))
const TONIGHT = listing(2, OTHER, 'Ride leaving tonight', 'rideshare', ride(TODAY, '23:30'))
const LEFT_YESTERDAY = listing(3, OTHER, 'Ride that left yesterday', 'rideshare', ride(YESTERDAY, '09:00'), { saved: true })
const ENDED = listing(4, OTHER, 'Room that ended', 'housing', room(YESTERDAY))
const ENDS_TODAY = listing(5, OTHER, 'Room ending today', 'housing', room(TODAY))
const LAMP = listing(6, OTHER, 'Desk lamp', 'electronics', null)
const MINE = listing(7, UID, 'My ride from yesterday', 'rideshare', ride(YESTERDAY, '14:30'))
const ROWS = [LEFT_TODAY, TONIGHT, LEFT_YESTERDAY, ENDED, ENDS_TODAY, LAMP, MINE]
type Row = typeof LAMP

// A sale and an undo are written to the row itself.
async function backend(page: Page, rows: Row[] = ROWS) {
  const requests: { url: URL; body: any; method: string }[] = []
  await page.addInitScript(([ref, uid]) => {
    localStorage.setItem('welcomed', '1'); localStorage.setItem('lang', 'en')
    const generation = 'ended-listings'
    localStorage.setItem(`sb-${ref}-auth-token`, JSON.stringify({ tag: 'caaci-auth-value-v2', generation, value: JSON.stringify({ access_token: 'stub', refresh_token: 'stub', token_type: 'bearer', expires_at: Math.floor(Date.now() / 1000) + 3600, expires_in: 3600, user: { id: uid, email: 'test@example.invalid', aud: 'authenticated', role: 'authenticated' } }) }))
    localStorage.setItem(`sb-${ref}-auth-token-auth-boundary-v2`, JSON.stringify({ v: 2, mode: 'allowed', generation }))
  }, [REF, UID])
  await page.routeWebSocket(/supabase\.co/, socket => socket.close())
  await page.route(url => url.pathname.startsWith('/api/'), route => route.fulfill({ contentType: 'application/json', body: '{"flagged":false,"categories":[]}' }))
  await page.route('**/*.supabase.co/**', async route => {
    const request = route.request(), url = new URL(request.url()), body = request.postDataJSON()
    requests.push({ url, body, method: request.method() })
    const send = (value: unknown) => route.fulfill({ contentType: 'application/json', body: JSON.stringify(value) })
    const single = request.headers().accept?.includes('vnd.pgrst.object')
    if (url.pathname.startsWith('/storage')) return route.fulfill({ contentType: 'image/png', body: png })
    if (/\/(get_my_profile|get_public_profile)$/.test(url.pathname)) return send(profile)
    if (url.pathname === '/rest/v1/profiles') {
      const row = { ...profile, id: url.searchParams.get('id')?.slice(3) || UID }
      return send(single ? row : [row])
    }
    if (url.pathname === '/rest/v1/favorites') return send(rows.filter(row => 'saved' in row).map(item => ({ item_id: item.id, item })))
    if (url.pathname === '/rest/v1/items') {
      const id = url.searchParams.get('id')?.slice(3)
      if (['POST', 'PATCH'].includes(request.method())) return send({ ...rows.find(row => row.id === id), ...body, updated_at: '2026-12-22T00:00:00+00:00' })
      let found = rows
      for (const field of ['id', 'user_id', 'category', 'listing_type', 'status'] as const) {
        const value = url.searchParams.get(field)
        if (value?.startsWith('eq.')) found = found.filter(row => String(row[field]) === value.slice(3))
      }
      for (const field of ['id', 'user_id'] as const) {
        const value = url.searchParams.get(field)
        if (value?.startsWith('neq.')) found = found.filter(row => String(row[field]) !== value.slice(4))
      }
      // The table's answer to the two conditions a plain list sends.
      for (const filter of url.searchParams.getAll('or')) {
        const dated = /^\(listing_details->>(departure_date|available_to)\.is\.null,listing_details->>\1\.gte\.(\d{4}-\d{2}-\d{2})\)$/.exec(filter)
        if (dated) found = found.filter(row => !((row.listing_details as Record<string, string> | null)?.[dated[1]] < dated[2]))
      }
      return send(single ? found[0] ?? null : found)
    }
    if (/\/search_items_fuzzy(?:_v2)?$/.test(url.pathname)) return send(rows)
    const sold = rows.find(row => row.id === body?.p_item_id)
    if (sold && /\/mark_item_sold_without_buyer$/.test(url.pathname)) return send(Object.assign(sold, { status: 'sold' }))
    if (sold && /\/undoable_item_sale$/.test(url.pathname)) return send(sold.status === 'sold' ? NOW : null)
    if (sold && /\/undo_item_sale$/.test(url.pathname)) return send(Object.assign(sold, { status: 'active' }))
    return send([])
  })
  return requests
}

const titled = (page: Page, row: string, title: string, text: string) => page.locator(row).filter({ has: page.locator(title, { hasText: new RegExp(`^${text}$`) }) })
// The line a listing carries once it is over.
const OVER = '.u-listing-past'
const writes = (requests: Awaited<ReturnType<typeof backend>>, method: string) => requests.filter(request => request.method === method && request.url.pathname === '/rest/v1/items')
// A page of its own each time: the previous page's document is gone before the next one is read.
async function open(page: Page, route: string) {
  await page.goto('about:blank')
  await page.goto(route)
}
// Open a picker and take the value it offers.
async function accept(page: Page, label: string) {
  await page.getByRole('button', { name: label, exact: true }).click()
  await page.locator('.uni-picker-toggle .uni-picker-action-confirm').click()
}

for (const timezoneId of ['America/Chicago', 'Asia/Shanghai']) {
  test.describe(`a device on ${timezoneId} time`, () => {
    test.use({ timezoneId })
    test('the plain list keeps today\'s rides and marks the one that has left; a search still finds yesterday\'s', async ({ page }) => {
      await page.clock.setFixedTime(new Date(NOW))
      await backend(page)
      await page.goto('/#/pages/index/index')
      const card = (text: string) => titled(page, '.card', '.card-title', text)
      for (const row of [LEFT_TODAY, TONIGHT, ENDS_TODAY, LAMP]) await expect(card(row.title)).toBeVisible()
      for (const row of [LEFT_YESTERDAY, ENDED, MINE]) await expect(card(row.title)).toHaveCount(0)
      await expect(card(LEFT_TODAY.title).locator(OVER)).toHaveCount(1)
      for (const row of [TONIGHT, ENDS_TODAY, LAMP]) await expect(card(row.title).locator(OVER)).toHaveCount(0)

      await page.getByRole('button', { name: 'Search', exact: true }).click()
      await page.getByRole('searchbox').fill('yesterday'); await page.getByRole('searchbox').press('Enter')
      for (const row of [LEFT_YESTERDAY, ENDED, MINE, LEFT_TODAY]) await expect(card(row.title).locator(OVER)).toHaveCount(1)
      for (const row of [TONIGHT, ENDS_TODAY, LAMP]) {
        await expect(card(row.title)).toBeVisible()
        await expect(card(row.title).locator(OVER)).toHaveCount(0)
      }
    })
  })
}

test('a listing that is over carries its line on its own page, a seller\'s page, saved listings and my listings', async ({ page }) => {
  await page.clock.setFixedTime(new Date(NOW))
  await backend(page)
  await open(page, `/#/pages/detail/index?id=${LEFT_YESTERDAY.id}`)
  await expect(page.locator('.listing-details-summary:not(.compact)')).toContainText(YESTERDAY)
  await expect(page.locator(`.listing-details-summary:not(.compact) ${OVER}`)).toHaveCount(1)
  await open(page, `/#/pages/detail/index?id=${ENDED.id}`)
  await expect(page.locator('.listing-details-summary:not(.compact)')).toContainText(YESTERDAY)
  await expect(page.locator(`.listing-details-summary:not(.compact) ${OVER}`)).toHaveCount(1)
  await open(page, `/#/pages/detail/index?id=${TONIGHT.id}`)
  await expect(page.locator('.listing-details-summary:not(.compact)')).toContainText('23:30')
  await expect(page.locator(OVER)).toHaveCount(0)

  await open(page, `/#/pages/seller/index?id=${OTHER}`)
  const sold = (text: string) => titled(page, '.grid-item', '.gi-title', text)
  for (const row of [LEFT_TODAY, LEFT_YESTERDAY, ENDED]) await expect(sold(row.title).locator(OVER)).toHaveCount(1)
  for (const row of [TONIGHT, ENDS_TODAY, LAMP]) {
    await expect(sold(row.title)).toBeVisible()
    await expect(sold(row.title).locator(OVER)).toHaveCount(0)
  }

  await open(page, '/#/pages/profile/index')
  await expect(titled(page, '.horz-card', '.horz-title', MINE.title).locator(OVER)).toHaveCount(1)
  await expect(titled(page, '.fav-card', '.fav-title', LEFT_YESTERDAY.title).locator(OVER)).toHaveCount(1)

  await open(page, '/#/pages/my-items/index?tab=listed')
  await expect(titled(page, '.card', '.card-title', MINE.title).locator(OVER)).toHaveCount(1)
  await open(page, '/#/pages/my-items/index?tab=saved')
  await expect(titled(page, '.card', '.card-title', LEFT_YESTERDAY.title).locator(OVER)).toHaveCount(1)
})

test('a ride that has left and a rental that has ended are still over after a sale that was taken back', async ({ page }) => {
  const rows = [MINE, listing(8, UID, 'My room that ended', 'housing', room(YESTERDAY)), listing(9, UID, 'My desk lamp', 'electronics', null)]
    .map(row => ({ ...row }))
  const [ride, rental, lamp] = rows
  await page.clock.setFixedTime(new Date(NOW))
  await backend(page, rows)
  const control = (name: string) => page.getByRole('button', { name, exact: true })
  const confirm = (question: string, name: string) => page.getByRole('dialog', { name: question, exact: true }).getByRole('button', { name, exact: true }).click()
  for (const row of rows) {
    await open(page, `/#/pages/detail/index?id=${row.id}`)
    await control('Mark Sold').click()
    await confirm('Mark as sold?', 'Sold')
    await control('Undo sold').click()
    expect(row.status).toBe('sold')
    await confirm('Put back on sale?', 'Undo')
    await expect(control('Mark Sold')).toBeVisible()
    expect(row.status).toBe('active')
    await expect(page.locator(OVER)).toHaveCount(row === lamp ? 0 : 1)
  }

  await open(page, '/#/pages/index/index')
  const card = (text: string) => titled(page, '.card', '.card-title', text)
  await expect(card(lamp.title)).toBeVisible()
  for (const row of [ride, rental]) await expect(card(row.title)).toHaveCount(0)
})

test('the seller\'s other listings and similar ones show what they are, newest first, and none is over', async ({ page }) => {
  await page.clock.setFixedTime(new Date(NOW))
  const requests = await backend(page)
  const card = (text: string) => titled(page, '.more-card', '.mc-title', text)
  await open(page, `/#/pages/detail/index?id=${TONIGHT.id}`)
  await expect(card(ENDS_TODAY.title).locator('.mc-title')).toBeVisible()
  await expect(card(LAMP.title).locator('.mc-title')).toBeVisible()
  await expect(page.locator('.more-card')).toHaveCount(2)
  const room = card(ENDS_TODAY.title).locator('.listing-details-summary')
  await expect(room).toContainText('2026-09-01')
  await expect(room).toContainText(TODAY)
  // The seller's read and the read of similar listings.
  for (const owner of [`eq.${OTHER}`, `neq.${OTHER}`]) {
    const reads = requests.filter(({ url }) => url.pathname === '/rest/v1/items'
      && url.searchParams.get('id') === `neq.${TONIGHT.id}` && url.searchParams.get('user_id') === owner)
    expect(reads.length).toBeGreaterThan(0)
    for (const { url } of reads) expect(url.searchParams.get('order')).toBe('created_at.desc')
  }

  await open(page, `/#/pages/detail/index?id=${LAMP.id}`)
  const ride = card(TONIGHT.title).locator('.listing-details-summary')
  await expect(ride).toContainText('Illini Union \u2192 Chicago ORD')
  await expect(ride).toContainText(`${TODAY} 23:30`)
})

test.describe('a device west of campus', () => {
  test.use({ timezoneId: 'Pacific/Honolulu' })

  test('a new ride\'s date starts today on campus', async ({ page }) => {
    // 01:00 on 23 December on campus, still 21:00 on the 22nd on this device.
    await page.clock.setFixedTime(new Date('2026-12-23T07:00:00Z'))
    await backend(page)
    await page.goto('/#/pages/publish/index')
    await page.getByRole('button', { name: 'Category', exact: true }).click(); await page.getByRole('button', { name: 'Rideshare', exact: true }).click()
    await accept(page, 'Departure date')
    await expect(page.getByRole('button', { name: 'Departure date', exact: true })).toHaveText('2026-12-23')
  })

  test('a ride whose departure has passed is not published; the same ride is, while its departure is ahead', async ({ page }) => {
    // 14:00 on 23 December on campus, 10:00 on this device: the pickers offer today and 10:00.
    await page.clock.setFixedTime(new Date('2026-12-23T20:00:00Z'))
    const requests = await backend(page)
    await page.goto('/#/pages/publish/index')
    await page.getByRole('textbox', { name: 'Title (required)', exact: true }).fill('Ride to the airport')
    await page.getByRole('spinbutton', { name: 'Price', exact: true }).fill('20')
    await page.getByRole('button', { name: 'Category', exact: true }).click(); await page.getByRole('button', { name: 'Rideshare', exact: true }).click()
    await page.getByRole('textbox', { name: 'From', exact: true }).fill('Illini Union')
    await page.getByRole('textbox', { name: 'To', exact: true }).fill('Chicago ORD')
    await accept(page, 'Departure date')
    await expect(page.getByRole('button', { name: 'Departure date', exact: true })).toHaveText('2026-12-23')
    await accept(page, 'Departure time')
    await expect(page.getByRole('button', { name: 'Departure time', exact: true })).toHaveText('10:00')
    await page.getByRole('spinbutton', { name: 'Available seats', exact: true }).fill('2')
    await page.getByRole('button', { name: 'Post Item', exact: true }).click()
    await expect(page.locator('.field-error')).toBeVisible()
    expect(writes(requests, 'POST')).toHaveLength(0)

    // 09:00 the same day on campus: 10:00 is still ahead.
    await page.clock.setFixedTime(new Date('2026-12-23T15:00:00Z'))
    await Promise.all([
      page.waitForResponse(response => new URL(response.url()).pathname === '/rest/v1/items'
        && response.request().method() === 'POST', { timeout: 10_000 }),
      page.getByRole('button', { name: 'Post Item', exact: true }).click(),
    ])
    expect(writes(requests, 'POST')).toHaveLength(1)
    expect(writes(requests, 'POST')[0].body.listing_details).toEqual({ ...ride('2026-12-23', '10:00'), seats: 2 })
  })
})

test('the title of a ride that has left can still be corrected', async ({ page }) => {
  await page.clock.setFixedTime(new Date(NOW))
  const requests = await backend(page)
  await page.goto(`/#/pages/publish/edit?id=${MINE.id}`)
  await expect(page.getByRole('textbox', { name: 'From', exact: true })).toHaveValue('Illini Union')
  await page.getByRole('textbox', { name: 'Title (required)', exact: true }).fill('My ride, corrected')
  await page.getByRole('heading', { name: 'Edit Item', exact: true }).click()
  await Promise.all([
    page.waitForResponse(response => new URL(response.url()).pathname === '/rest/v1/items'
      && response.request().method() === 'PATCH', { timeout: 10_000 }),
    page.getByRole('button', { name: 'Save Changes', exact: true }).click(),
  ])
  expect(writes(requests, 'PATCH')).toHaveLength(1)
  expect(writes(requests, 'PATCH')[0].body.title).toBe('My ride, corrected')
  expect(writes(requests, 'PATCH')[0].body.listing_details).toEqual(MINE.listing_details)
})

test('a ride that has left is not moved to another time that has passed; it can be moved to one ahead', async ({ page }) => {
  await page.clock.setFixedTime(new Date(NOW))
  const requests = await backend(page)
  await page.goto(`/#/pages/publish/edit?id=${MINE.id}`)
  await expect(page.getByRole('textbox', { name: 'From', exact: true })).toHaveValue('Illini Union')
  // One hour later the same day: 15:30 yesterday.
  await page.getByRole('button', { name: 'Departure time', exact: true }).click()
  await page.locator('.uni-picker-toggle .uni-picker-view-group').first().dispatchEvent('wheel', { deltaY: 100 })
  await page.locator('.uni-picker-toggle .uni-picker-action-confirm').click()
  await expect(page.getByRole('button', { name: 'Departure time', exact: true })).toHaveText('15:30')
  await page.getByRole('button', { name: 'Save Changes', exact: true }).click()
  await expect(page.locator('uni-toast')).toBeVisible()
  expect(writes(requests, 'PATCH')).toHaveLength(0)

  // 09:00 today on campus. The date picker now offers today, and 15:30 today is ahead.
  await page.clock.setFixedTime(new Date('2026-12-22T15:00:00Z'))
  await accept(page, 'Departure date')
  await expect(page.getByRole('button', { name: 'Departure date', exact: true })).toHaveText(TODAY)
  await Promise.all([
    page.waitForResponse(response => new URL(response.url()).pathname === '/rest/v1/items'
      && response.request().method() === 'PATCH', { timeout: 10_000 }),
    page.getByRole('button', { name: 'Save Changes', exact: true }).click(),
  ])
  expect(writes(requests, 'PATCH')).toHaveLength(1)
  expect(writes(requests, 'PATCH')[0].body.listing_details).toEqual(ride(TODAY, '15:30'))
})
