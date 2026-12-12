import { test, expect, devices, type Page } from '@playwright/test'
import { installMemberEvents, NOW, EVENT_ID } from './community-member-event-fixture'
import { visualAudit } from './visual-audit'
import type { EventSource } from '../src/utils/communityEvents'

const STALE = '2026-11-12T20:05:00Z'
const syncPath = '**/rest/v1/community_event_sync_state?**'

async function fixture(page: Page, lang: 'zh' | 'en' = 'en', source: EventSource = 'caaci', theme: 'light' | 'dark' = 'light') {
  const state = await installMemberEvents(page, { reader: 'guest', lang, theme })
  state.rows = [{
    ...state.member, source_type: source, title: '合成活动', title_en: 'Synthetic event',
    summary: 'Synthetic description.', summary_en: 'Synthetic description.',
    organizer_user_id: null, organizer_nickname: null, discussion_post_id: null,
  }]
  await page.route(/https:\/\/(?:[^/]+\.)?caaciorg\.com\//, () => { throw new Error('Forbidden external request') })
  return state
}

async function sync(page: Page, value: string | null, status = 200) {
  await page.route(syncPath, route => route.fulfill({
    status, contentType: 'application/json',
    body: JSON.stringify(status === 200 ? { source: 'caaci', last_success_at: value } : { message: 'Synthetic failure' }),
  }))
}

for (const width of [390, 1280]) {
  test.describe(`freshness at ${width}px`, () => {
    test.use({ viewport: { width, height: 900 }, screen: { width, height: 900 }, isMobile: width === 390, deviceScaleFactor: 1 })
    for (const lang of ['zh', 'en'] as const) {
      test(`stale CAACI list uses ${lang} Chicago text without changing the cards`, async ({ page }) => {
        await fixture(page, lang)
        await sync(page, STALE)
        await page.goto('/#/pages/events/index', { waitUntil: 'networkidle' })
        await expect(page.locator('.evc-title')).toHaveText(lang === 'zh' ? '合成活动' : 'Synthetic event')
        const line = page.locator('[data-test="events-stale"]')
        await expect(line).toHaveText(lang === 'zh'
          ? 'CAACI 活动信息上次核对：11月12日 14:05 CT'
          : 'CAACI event info last checked Nov 12, 2:05 PM CT')
        await expect(line).toHaveCSS('font-size', '12px')
        await page.screenshot({ path: `test-results/d59-freshness/list-${width}-${lang}.png`, animations: 'disabled', fullPage: true })
        const audit = await visualAudit(page, `freshness-list-${width}-${lang}`, { include: '.secondary-content' })
        expect({ ...audit, axe: audit.axe ?? [] }).toEqual({ small: [], contrast: [], axe: [], overflow: 0 })
      })
    }
  })
}

for (const scenario of [
  { name: 'fresh', value: new Date(NOW - 60 * 60_000).toISOString(), status: 200 },
  { name: 'exactly two hours', value: new Date(NOW - 2 * 60 * 60_000).toISOString(), status: 200 },
  { name: 'null timestamp', value: null, status: 200 },
  { name: 'failed read', value: null, status: 500 },
] as const) {
  test(`${scenario.name} omits freshness while the list remains usable`, async ({ page }) => {
    await fixture(page)
    await sync(page, scenario.value, scenario.status)
    await page.goto('/#/pages/events/index', { waitUntil: 'networkidle' })
    await expect(page.locator('.evc-title')).toHaveText('Synthetic event')
    await expect(page.locator('[data-test="events-stale"]')).toHaveCount(0)
    await page.locator('[data-filter="caaci"]').click()
    await expect(page.locator('.evc-title')).toHaveText('Synthetic event')
  })
}

test('missing CAACI state omits freshness', async ({ page }) => {
  await fixture(page)
  await page.route(syncPath, route => route.fulfill({ contentType: 'application/json', body: 'null' }))
  await page.goto('/#/pages/events/index', { waitUntil: 'networkidle' })
  await expect(page.locator('.evc-title')).toHaveText('Synthetic event')
  await expect(page.locator('[data-test="events-stale"]')).toHaveCount(0)
})

test('pending sync state never blocks the list and appears when released', async ({ page }) => {
  await fixture(page)
  let release = () => {}
  const pending = new Promise<void>(resolve => { release = resolve })
  await page.route(syncPath, async route => {
    await pending
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify({ source: 'caaci', last_success_at: STALE }) })
  })
  try {
    await page.goto('/#/pages/events/index', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('.evc-title')).toHaveText('Synthetic event')
    await expect(page.locator('[data-test="events-stale"]')).toHaveCount(0)
  } finally {
    release()
  }
  await expect(page.locator('[data-test="events-stale"]')).toContainText('Nov 12, 2:05 PM CT')
})

// D-62: a campus row reads when the campus calendar last matched it, through its own function.
const CHECKED_AT = '**/rest/v1/rpc/community_campus_event_checked_at'
const checkedAtPath = '/rest/v1/rpc/community_campus_event_checked_at'

for (const source of ['caaci', 'member', 'partner', 'campus'] as const) {
  test(`${source} detail shows freshness only for CAACI and campus rows`, async ({ page }) => {
    await fixture(page, 'en', source)
    await sync(page, STALE)
    await page.route(CHECKED_AT, route => route.fulfill({ contentType: 'application/json', body: JSON.stringify(STALE) }))
    await page.goto(`/#/pages/event/detail/index?id=${EVENT_ID}`, { waitUntil: 'networkidle' })
    await expect(page.locator('.ed-title')).toHaveText('Synthetic event')
    const line = page.locator('[data-test="event-checked"]')
    if (source === 'caaci') {
      await expect(line).toHaveText('Source last checked Nov 12, 2:05 PM CT')
      await expect(line).toHaveCSS('font-size', '13px')
      await page.screenshot({ path: 'test-results/d59-freshness/detail-390-en.png', animations: 'disabled', fullPage: true })
      const audit = await visualAudit(page, 'freshness-detail-390-en', { include: '.secondary-content' })
      expect({ ...audit, axe: audit.axe ?? [] }).toEqual({ small: [], contrast: [], axe: [], overflow: 0 })
    } else if (source === 'campus') {
      await expect(line).toHaveText('Source last checked Nov 12, 2:05 PM CT. Check the campus page for changes.')
    } else await expect(line).toHaveCount(0)
  })
}

test('CAACI detail without a timestamp omits the checked line', async ({ page }) => {
  await fixture(page)
  await sync(page, null)
  await page.goto(`/#/pages/event/detail/index?id=${EVENT_ID}`, { waitUntil: 'networkidle' })
  await expect(page.locator('.ed-title')).toHaveText('Synthetic event')
  await expect(page.locator('[data-test="event-checked"]')).toHaveCount(0)
})

test.describe('future-only list freshness', () => {
  test('a failed list omits the stale caption', async ({ page }) => {
    await fixture(page)
    await sync(page, STALE)
    await page.route('**/rest/v1/rpc/list_community_events', route => route.fulfill({
      status: 500, contentType: 'application/json', body: '{"message":"Synthetic list failure"}',
    }))
    const checked = page.waitForResponse(syncPath)
    await page.goto('/#/pages/events/index', { waitUntil: 'networkidle' })
    await expect(page.locator('[data-test="events-failed"]')).toBeVisible()
    await checked
    await page.waitForTimeout(500)
    await page.screenshot({ path: 'test-results/d60-w4b/failed.png', animations: 'disabled' })
    expect(await page.locator('[data-test="events-stale"]').count()).toBe(0)
  })

  test('the past view omits the stale caption', async ({ page }) => {
    const state = await fixture(page)
    await sync(page, STALE)
    const checked = page.waitForResponse(syncPath)
    await page.goto('/#/pages/events/index', { waitUntil: 'networkidle' })
    await checked
    await expect(page.locator('[data-test="events-stale"]')).toBeVisible()
    state.rows = []
    const past = page.waitForResponse('**/rest/v1/rpc/list_community_events')
    const pastChecked = page.waitForResponse(syncPath)
    await page.locator('[data-test="events-past-link"]').click()
    await past
    await pastChecked
    await expect(page.locator('[data-test="events-empty"]')).toBeVisible()
    await page.waitForTimeout(500)
    await page.screenshot({ path: 'test-results/d60-w4b/past.png', animations: 'disabled' })
    expect(await page.locator('[data-test="events-stale"]').count()).toBe(0)
  })

  test('a pending list omits freshness until the rows arrive', async ({ page }) => {
    await fixture(page)
    await sync(page, STALE)
    let release: (() => void) | undefined
    const pending = new Promise<void>(resolve => { release = resolve })
    await page.route('**/rest/v1/rpc/list_community_events', async route => {
      await pending
      await route.fallback()
    })
    const checked = page.waitForResponse(syncPath)
    try {
      await page.goto('/#/pages/events/index', { waitUntil: 'domcontentloaded' })
      await checked
      await expect(page.locator('.ev-main [aria-busy="true"]')).toBeVisible()
      await page.waitForTimeout(500)
      await page.screenshot({ path: 'test-results/d60-w4b/loading.png', animations: 'disabled' })
      expect(await page.locator('[data-test="events-stale"]').count()).toBe(0)
    } finally {
      release?.()
    }
    await expect(page.locator('[data-test="events-stale"]')).toBeVisible()
  })
})

test.describe('detail sync-state reads', () => {
  for (const source of ['member', 'partner', 'campus'] as const) {
    test(`${source} detail makes no CAACI state request`, async ({ page }) => {
      await fixture(page, 'en', source)
      await sync(page, STALE)
      let reads = 0
      page.on('request', request => {
        if (new URL(request.url()).pathname === '/rest/v1/community_event_sync_state') reads += 1
      })
      await page.goto(`/#/pages/event/detail/index?id=${EVENT_ID}`, { waitUntil: 'networkidle' })
      await expect(page.locator('.ed-title')).toHaveText('Synthetic event')
      await page.waitForTimeout(500)
      expect(reads).toBe(0)
    })
  }

  test('CAACI detail reads and displays its checked state', async ({ page }) => {
    await fixture(page)
    await sync(page, STALE)
    let reads = 0
    page.on('request', request => {
      if (new URL(request.url()).pathname === '/rest/v1/community_event_sync_state') reads += 1
    })
    await page.goto(`/#/pages/event/detail/index?id=${EVENT_ID}`, { waitUntil: 'networkidle' })
    await expect(page.locator('[data-test="event-checked"]')).toHaveText('Source last checked Nov 12, 2:05 PM CT')
    expect(reads).toBeGreaterThanOrEqual(1)
  })

  test('a detail without an id makes no CAACI state request', async ({ page }) => {
    await fixture(page)
    await sync(page, STALE)
    let reads = 0
    page.on('request', request => {
      if (new URL(request.url()).pathname === '/rest/v1/community_event_sync_state') reads += 1
    })
    await page.goto('/#/pages/event/detail/index', { waitUntil: 'networkidle' })
    await expect(page.locator('[data-test="event-gone"]')).toBeVisible()
    await page.waitForTimeout(500)
    expect(reads).toBe(0)
  })
})

// D-62: the campus row's line 11 (SPEC 6.7.6), read through community_campus_event_checked_at.
test.describe('campus detail checked line', () => {
  const CAMPUS_CHECKED = '2026-12-07T15:04:05.123456+00:00'
  const campusLine = (lang: 'zh' | 'en', when: { zh: string, en: string }) => lang === 'zh'
    ? `来源信息核对于 ${when.zh}，以学校页面为准`
    : `Source last checked ${when.en}. Check the campus page for changes.`

  test('a campus detail shows when the campus calendar last matched it', async ({ context }) => {
    for (const lang of ['en', 'zh'] as const) {
      const page = await context.newPage()
      await fixture(page, lang, 'campus')
      const bodies: Array<string | null> = []
      await page.route(CHECKED_AT, route => {
        bodies.push(route.request().postData())
        return route.fulfill({ contentType: 'application/json', body: JSON.stringify(CAMPUS_CHECKED) })
      })
      await page.goto(`/#/pages/event/detail/index?id=${EVENT_ID}`, { waitUntil: 'networkidle' })
      await expect(page.locator('.ed-title')).toHaveText(lang === 'zh' ? '合成活动' : 'Synthetic event')
      const line = page.locator('[data-test="event-checked"]')
      await expect(line).toHaveText(campusLine(lang, { zh: '12月7日 09:04 CT', en: 'Dec 7, 9:04 AM CT' }))
      await expect(line).toHaveCSS('font-size', '13px')
      expect(bodies).toEqual([JSON.stringify({ event_id_in: EVENT_ID })])
      await page.close()
    }
  })

  test('a campus detail without a usable answer omits the line and keeps the page', async ({ page }) => {
    await fixture(page, 'en', 'campus')
    let reply = { status: 200, body: JSON.stringify(STALE) }
    await page.route(CHECKED_AT, route => route.fulfill({ status: reply.status, contentType: 'application/json', body: reply.body }))
    const line = page.locator('[data-test="event-checked"]')
    const actions = () => page.locator('[data-action]').evaluateAll(nodes => nodes.map(node => node.getAttribute('data-action')))
    // Absence is judged after the answer has arrived and the page has drawn the frames after it.
    const answered = async (load: () => Promise<unknown>) => {
      const response = page.waitForResponse(candidate => new URL(candidate.url()).pathname === checkedAtPath)
      await load()
      await (await response).finished()
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve(null)))))
    }
    await answered(() => page.goto(`/#/pages/event/detail/index?id=${EVENT_ID}`, { waitUntil: 'networkidle' }))
    await expect(line).toBeVisible()
    const shown = await actions()
    for (const next of [
      { status: 200, body: 'null' },
      { status: 500, body: '{"message":"Synthetic failure"}' },
      { status: 200, body: '[]' },
    ]) {
      reply = next
      await answered(() => page.reload({ waitUntil: 'networkidle' }))
      await expect(page.locator('.ed-title')).toHaveText('Synthetic event')
      await expect(page.locator('[data-test="event-wrong-info"]')).toBeVisible()
      expect(await actions(), `${next.status} ${next.body}`).toEqual(shown)
      expect(await line.count(), `${next.status} ${next.body}`).toBe(0)
    }
  })

  test('a pending answer never holds the campus detail, and the line appears once it arrives', async ({ page }) => {
    await fixture(page, 'en', 'campus')
    let release = () => {}
    const pending = new Promise<void>(resolve => { release = resolve })
    await page.route(CHECKED_AT, async route => {
      await pending
      await route.fulfill({ contentType: 'application/json', body: JSON.stringify(STALE) })
    })
    const asked = page.waitForRequest(request => new URL(request.url()).pathname === checkedAtPath)
    const line = page.locator('[data-test="event-checked"]')
    try {
      await page.goto(`/#/pages/event/detail/index?id=${EVENT_ID}`, { waitUntil: 'domcontentloaded' })
      await asked
      await expect(page.locator('.ed-title')).toHaveText('Synthetic event')
      await expect(page.locator('[data-test="event-wrong-info"]')).toBeVisible()
      expect(await line.count()).toBe(0)
    } finally {
      release()
    }
    await expect(line).toHaveText(campusLine('en', { zh: '', en: 'Nov 12, 2:05 PM CT' }))
  })

  test('only a campus row asks for the campus checked time', async ({ context }) => {
    for (const source of ['member', 'partner', 'caaci', null] as const) {
      const page = await context.newPage()
      await fixture(page, 'en', source ?? 'caaci')
      await sync(page, STALE)
      await page.route(CHECKED_AT, route => route.fulfill({ contentType: 'application/json', body: JSON.stringify(STALE) }))
      let asks = 0
      page.on('request', request => {
        if (new URL(request.url()).pathname === checkedAtPath) asks += 1
      })
      await page.goto(source ? `/#/pages/event/detail/index?id=${EVENT_ID}` : '/#/pages/event/detail/index', { waitUntil: 'networkidle' })
      await expect(page.locator(source ? '.ed-title' : '[data-test="event-gone"]')).toBeVisible()
      expect(asks, `${source ?? 'no id'}`).toBe(0)
      await page.close()
    }
  })

  test('the campus line holds up at both widths, in both themes and both languages', async ({ browser, baseURL }) => {
    test.setTimeout(240_000)
    for (const width of [390, 1280]) {
      for (const theme of ['light', 'dark'] as const) {
        for (const lang of ['zh', 'en'] as const) {
          const context = await browser.newContext({
            ...devices['iPhone 13'], baseURL, colorScheme: theme,
            viewport: { width, height: 900 }, screen: { width, height: 900 }, isMobile: width === 390, deviceScaleFactor: 1,
          })
          try {
            const page = await context.newPage()
            await fixture(page, lang, 'campus', theme)
            await page.route(CHECKED_AT, route => route.fulfill({ contentType: 'application/json', body: JSON.stringify(STALE) }))
            await page.goto(`/#/pages/event/detail/index?id=${EVENT_ID}`, { waitUntil: 'networkidle' })
            await expect(page.locator('[data-test="event-checked"]')).toHaveText(campusLine(lang, { zh: '11月12日 14:05 CT', en: 'Nov 12, 2:05 PM CT' }))
            const name = `freshness-campus-detail-${width}-${theme}-${lang}`
            await page.screenshot({ path: `test-results/d62-campus/${name}.png`, animations: 'disabled', fullPage: true })
            const audit = await visualAudit(page, name, { include: '.secondary-content' })
            expect({ ...audit, axe: audit.axe ?? [] }, name).toEqual({ small: [], contrast: [], axe: [], overflow: 0 })
          } finally {
            await context.close()
          }
        }
      }
    }
  })
})
