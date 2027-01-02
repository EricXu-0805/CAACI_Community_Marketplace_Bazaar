import { test, expect, type Page } from '@playwright/test'
import en from '../src/composables/i18n/messages/en'
import zh from '../src/composables/i18n/messages/zh'
import { visualAudit } from './visual-audit'

/*
 * P4.9: the console's events tab, in a browser. The API is answered from the
 * rows below, in exactly the shape the console accepts. What is checked is
 * which buttons each row gets, what a click sends, what the row offers once
 * the list is read again, and that a refusal is told by name and leaves the
 * console able to try again.
 */
const NOW = Date.parse('2026-11-20T16:00:00Z')
const TOKEN = `iam_admin_${'a'.repeat(43)}`
const TOPIC = '74000000-0000-4000-8000-000000000001'
const copy = en as Record<string, string>
const copyZh = zh as Record<string, string>

type Row = Record<string, unknown> & { id: string }
let serial = 0
const row = (source_type: string, extra: Record<string, unknown> = {}): Row => ({
  id: `73000000-0000-4000-8000-${String(++serial).padStart(12, '0')}`, source_type,
  title: null, title_en: null, organizer_name: null, starts_at: new Date(NOW + serial * 86_400_000).toISOString(), ends_at: null,
  location: null, availability: 'visible', hidden_reason: null, cancelled_at: null, duplicate_of: null, discussion_post_id: null,
  partner: null, topic: null,
  // D-62: every row carries its source key; only a campus key has a shape the console checks.
  source_key: source_type === 'campus' ? `3715/${90000000 + serial}`
    : source_type === 'partner' ? `chess-club|https://example.invalid/events/${serial}`
      : `75000000-0000-4000-8000-${String(serial).padStart(12, '0')}`,
  last_checked_at: null, last_seen_at: null, missing_since: null,
  ...extra,
})
const CAACI = row('caaci', { title: '迎新晚会', title_en: 'Welcome night' })
const PARTNER = row('partner', { title: '公开赛', partner: { name_zh: '国际象棋社', name_en: 'Chess Club', status: 'active' } })
const PAUSED = row('partner', { title: '读书会', partner: { name_zh: '读书社', name_en: 'Book Club', status: 'paused' } })
const UNTITLED = row('campus', { title_en: '   ', organizer_name: 'University Library' })
const DUPLICATE = row('campus', { title_en: 'Welcome night at the Union', organizer_name: 'Illini Union', duplicate_of: CAACI.id })
const DISCUSSED = row('campus', {
  title_en: 'Research workshop', organizer_name: 'University Library',
  discussion_post_id: '74000000-0000-4000-8000-000000000002', topic: { title: 'Research workshop', status: 'active' },
})
const MEMBER = row('member', { discussion_post_id: '74000000-0000-4000-8000-000000000003', topic: { title: '周日约饭', status: 'active' } })
const TAKEN_DOWN = row('campus', { title_en: 'Resume clinic', organizer_name: 'Career Center', availability: 'hidden', hidden_reason: 'admin' })
const TOPIC_GONE = row('member', {
  availability: 'hidden', hidden_reason: 'post_removed',
  discussion_post_id: '74000000-0000-4000-8000-000000000004', topic: { title: '周六羽毛球', status: 'hidden' },
})
const WITHDRAWN = row('caaci', { title: '春节联欢', availability: 'unavailable' })
// D-62: rows that have not ended by the real clock, so a campus one offers a refresh.
const LATER = Date.parse('2099-06-01T15:00:00Z')
const LIVE = row('campus', {
  title_en: 'Synthetic lecture', organizer_name: 'Synthetic calendar', source_key: '3715/90000001', starts_at: new Date(LATER).toISOString(),
  last_checked_at: '2026-11-20T15:00:00.000Z', last_seen_at: '2026-11-20T15:00:00.000Z',
})
const STALE = row('campus', {
  title_en: 'Synthetic workshop', organizer_name: 'Synthetic calendar', starts_at: new Date(LATER + 86_400_000).toISOString(),
  last_checked_at: '2026-11-20T16:00:00.000Z', last_seen_at: '2026-11-19T16:00:00.000Z',
})
const UPCOMING = row('caaci', { title: '新年晚会', title_en: 'New Year gala', starts_at: new Date(LATER).toISOString() })
const ROWS = [CAACI, PARTNER, PAUSED, UNTITLED, DUPLICATE, DISCUSSED, MEMBER, TAKEN_DOWN, TOPIC_GONE, WITHDRAWN, LIVE, STALE, UPCOMING]

interface Api {
  rows: Row[]; writes: Record<string, unknown>[]; refuse: string | null
  /** D-62: what the API answers the campus actions, in order; the raw body and headers of every write; list reads. */
  campus: { status?: number; body: unknown }[]; posts: { raw: string; headers: Record<string, string> }[]; reads: number
}

async function unlock(page: Page, role: 'owner' | 'operator', lang: 'en' | 'zh' = 'en', theme: 'light' | 'dark' = 'light'): Promise<Api> {
  const api: Api = { rows: ROWS.map(item => ({ ...item })), writes: [], refuse: null, campus: [], posts: [], reads: 0 }
  await page.addInitScript(({ language, scheme }) => {
    localStorage.setItem('welcomed', '1')
    localStorage.setItem('lang', language)
    localStorage.setItem('theme_pref', scheme)
  }, { language: lang, scheme: theme })
  await page.emulateMedia({ colorScheme: theme })
  await page.routeWebSocket(/supabase\.co/, socket => socket.close())
  await page.route('**/*.supabase.co/**', route => route.fulfill({ contentType: 'application/json', body: '[]' }))
  await page.route(url => url.pathname.startsWith('/api/'), (route) => {
    const request = route.request()
    const answer = (body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
    if (request.method() === 'POST') {
      const body = request.postDataJSON() as Record<string, unknown>
      api.writes.push(body)
      api.posts.push({ raw: request.postData() ?? '', headers: request.headers() })
      if (String(body.action).endsWith('_campus_event')) {
        const next = api.campus.shift()
        return next ? answer(next.body, next.status) : answer({ error: 'campus_outcome_unknown' }, 503)
      }
      if (api.refuse) return answer({ error: api.refuse }, 409)
      const target = api.rows.find(item => item.id === body.event_id)!
      if (body.action === 'hide_event') Object.assign(target, { availability: 'hidden', hidden_reason: 'admin' })
      if (body.action === 'unhide_event') Object.assign(target, { availability: 'visible', hidden_reason: null })
      if (body.action !== 'create_event_discussion') return answer({ success: true })
      Object.assign(target, { discussion_post_id: TOPIC, topic: { title: target.title || target.title_en, status: 'active' } })
      return answer({ data: { event_id: target.id, post_id: TOPIC, created: true } })
    }
    const resource = new URL(request.url()).searchParams.get('resource')
    if (resource === 'community_events') api.reads += 1
    if (resource === 'whoami') {
      return answer({ data: {
        admin_id: '11111111-1111-4111-8111-111111111111', token_id: '22222222-2222-4222-8222-222222222222',
        admin_name: 'Test administrator', admin_email: 'administrator@example.invalid', role, source: 'token', expires_at: null,
        server_now: new Date().toISOString(),
        capabilities: role === 'owner'
          ? ['apply_ban', 'resolve_target_reports', 'set_post_pinned', 'upsert_banner', 'delete_banner']
          : ['apply_ban', 'decide_appeal', 'lift_suspension', 'resolve_target_reports', 'takedown_content', 'update_report_status'],
      } })
    }
    if (resource === 'stats') {
      return answer({ data: { active_suspensions: 0, pending_reports: 0, pending_appeals: 0, shadow_banned: 0, oldest_pending_hours: null } })
    }
    return answer({ data: resource === 'community_events' ? api.rows : [] })
  })
  await page.goto('/#/pages/admin/index')
  await page.locator('.gate-input input').fill(TOKEN)
  await page.locator('.gate-btn').click()
  await page.locator('#admin-tab-community_events').click()
  await expect(card(page, CAACI)).toBeVisible()
  return api
}
const card = (page: Page, item: Row) => page.locator(`#admin-tab-panel .card[data-event-id="${item.id}"]`)
const offered = (page: Page, item: Row) => card(page, item).locator('[data-action]')
  .evaluateAll(buttons => buttons.map(button => button.getAttribute('data-action')))
async function act(page: Page, item: Row, action: string, reason: string) {
  await card(page, item).locator(`[data-action="${action}"]`).click()
  await page.locator('#admin-reason-input textarea').fill(reason)
  await page.locator('.reason-confirm').click()
}

test('the owner is offered, row by row, what the database would accept', async ({ page }) => {
  await unlock(page, 'owner')
  const expected: [Row, string[]][] = [
    [CAACI, ['create_event_discussion', 'hide_event']],
    [PARTNER, ['create_event_discussion', 'hide_event']],
    // No discussion for a partner that is not active, a row with no title to give the topic, a duplicate,
    // a row that has one already, or a member's event, which has its own topic.
    [PAUSED, ['hide_event']], [UNTITLED, ['hide_event']], [DUPLICATE, ['hide_event']], [DISCUSSED, ['hide_event']], [MEMBER, ['hide_event']],
    // Only an administrator's own takedown is undone here.
    [TAKEN_DOWN, ['unhide_event']],
    // Hidden with its topic: it comes back with the topic. Withdrawn by its source: it stays as the source left it.
    [TOPIC_GONE, []], [WITHDRAWN, []],
  ]
  for (const [item, actions] of expected) expect(await offered(page, item), JSON.stringify(item)).toEqual(actions)
  // A row is named by its title, and by its id when it has none; the organizer is named in the console's language.
  await expect(card(page, CAACI).locator('.card-title')).toHaveText('迎新晚会')
  await expect(card(page, MEMBER).locator('.card-title')).toHaveText('周日约饭')
  await expect(card(page, UNTITLED).locator('.card-title')).toHaveText(UNTITLED.id)
  await expect(card(page, PARTNER).locator('.card-meta')).toContainText('Chess Club')
  await expect(card(page, PARTNER).locator('.card-meta')).not.toContainText('国际象棋社')
  await expect(card(page, DUPLICATE).locator('.card-meta')).toContainText('Illini Union')
})

test('a moderator is offered takedown and its undo, never the discussion; a Chinese console names the partner in Chinese', async ({ page }) => {
  await unlock(page, 'operator', 'zh')
  for (const item of ROWS) expect(await offered(page, item), JSON.stringify(item)).not.toContain('create_event_discussion')
  expect(await offered(page, CAACI)).toEqual(['hide_event'])
  expect(await offered(page, TAKEN_DOWN)).toEqual(['unhide_event'])
  expect(await offered(page, WITHDRAWN)).toEqual([])
  await expect(card(page, PARTNER).locator('.card-meta')).toContainText('国际象棋社')
})

test('a takedown and its undo each send their own action with the reason, and the row follows the list', async ({ page }) => {
  const api = await unlock(page, 'operator')
  await act(page, CAACI, 'hide_event', 'Synthetic takedown')
  await expect.poll(() => offered(page, CAACI)).toEqual(['unhide_event'])
  await act(page, CAACI, 'unhide_event', 'Synthetic restore')
  await expect.poll(() => offered(page, CAACI)).toEqual(['hide_event'])
  expect(api.writes).toEqual([
    { action: 'hide_event', event_id: CAACI.id, reason: 'Synthetic takedown' },
    { action: 'unhide_event', event_id: CAACI.id, reason: 'Synthetic restore' },
  ])
})

test('a refused discussion is told by name, and the same button works once the cause is gone', async ({ page }) => {
  const api = await unlock(page, 'owner')
  const toast = page.locator('.uni-simple-toast__text')
  const dialog = page.getByRole('dialog', { name: copy['admin.openDiscussion'] })
  const box = page.locator('#admin-reason-input textarea')
  // A refused request keeps the dialog and its reason; the confirm button names the action again once the answer is in.
  const refusedAndKept = async () => {
    await expect(dialog).toBeVisible()
    await expect(box).toHaveValue('Synthetic discussion')
    await expect(dialog.locator('.reason-confirm')).toHaveText(copy['admin.openDiscussion'])
  }
  // The official account is not configured (E6): nothing was written, and the message is the one for that refusal.
  api.refuse = 'official_profile_not_configured'
  await act(page, CAACI, 'create_event_discussion', 'Synthetic discussion')
  await expect(toast).toHaveText(copy['admin.errOfficialNotConfigured'])
  await refusedAndKept()
  // The event stopped qualifying between the list and the click.
  api.refuse = 'event_discussion_closed'
  await dialog.locator('.reason-confirm').click()
  await expect(toast).toHaveText(copy['events.err.discussionClosed'])
  await refusedAndKept()
  expect(await offered(page, CAACI)).toEqual(['create_event_discussion', 'hide_event'])
  // Neither refusal left a request pending: the next press goes through, the dialog closes, and the row then has its discussion.
  api.refuse = null
  await dialog.locator('.reason-confirm').click()
  await expect(dialog).toHaveCount(0)
  await expect.poll(() => offered(page, CAACI)).toEqual(['hide_event'])
  expect(api.writes.map(write => write.action)).toEqual(['create_event_discussion', 'create_event_discussion', 'create_event_discussion'])
  expect(api.writes.at(-1)).toEqual({ action: 'create_event_discussion', event_id: CAACI.id, reason: 'Synthetic discussion' })
})

test.describe('for an administrator whose device is not on Champaign time', () => {
  test.use({ timezoneId: 'Asia/Shanghai' })

  test('a row gives its start in Champaign time and says so, and keeps no separator for an organizer it does not name', async ({ page }) => {
    await unlock(page, 'owner')
    // SPEC 6.7.8. The first row starts on Saturday at 10:00 in Champaign, which is Sunday 00:00 on this device.
    await expect(card(page, CAACI).locator('.card-meta')).toHaveText(`${copy['events.filter.caaci']} · Sat, Nov 21, 2026 10:00 AM CT`)
    await expect(card(page, PARTNER).locator('.card-meta')).toHaveText(`${copy['events.filter.partner']} · Chess Club · Sun, Nov 22, 2026 10:00 AM CT`)
    // A member's event names no organizer.
    await expect(card(page, MEMBER).locator('.card-meta')).toHaveText(`${copy['events.filter.member']} · Fri, Nov 27, 2026 10:00 AM CT`)
  })

  test('a Chinese console words the same start the Chinese way', async ({ page }) => {
    await unlock(page, 'operator', 'zh')
    await expect(card(page, PARTNER).locator('.card-meta')).toHaveText(`${copyZh['events.filter.partner']} · 国际象棋社 · 2026年11月22日 周日 10:00 CT`)
    await expect(card(page, MEMBER).locator('.card-meta')).toHaveText(`${copyZh['events.filter.member']} · 2026年11月27日 周五 10:00 CT`)
  })
})

/*
 * D-62: a campus event is imported by hand from its page on the school calendar, and each imported row is
 * refreshed by hand until it ends. The three requests are plain POSTs, outside the mutation journal.
 */
const LINK = 'https://calendars.illinois.edu/detail/3715?eventId=90000001'
const PREVIEW_ROW = {
  all_day: false, content_hash: 'c'.repeat(64), ends_at: '2099-06-01T17:00:00.000Z', location: 'Synthetic Hall',
  occurrence_count: 3, review_flag: null, source_updated_at: null, starts_at: '2099-06-01T15:00:00.000Z', title_en: 'Synthetic lecture',
}
const previewAnswer = (extra: Record<string, unknown> = {}) => ({ data: {
  status: 'ok', code: null, source_key: '3715/90000001', calendar_name: 'Synthetic calendar', page_link: LINK,
  row: PREVIEW_ROW, skipped: 0, preview_token: 'synthetic-preview.token', expires_at: '2099-01-01T00:00:00.000Z', ...extra,
} })
const sourceAnswer = (status: string, code: string | null = null) => previewAnswer({ status, code, row: null, preview_token: null, expires_at: null })
const refreshAnswer = (status: string) => ({ data: {
  status, code: null, skipped: 0, availability: 'visible', missing_checks: status === 'not_found' ? 1 : 0, rejected: false,
} })
const panel = (page: Page) => page.locator('#admin-tab-panel [data-test="campus-import"]')
const toast = (page: Page) => page.locator('.uni-simple-toast__text')
async function previewLink(page: Page) {
  await panel(page).locator('[data-test="campus-link"] input').fill(LINK)
  await panel(page).locator('[data-action="preview_campus_event"]').click()
}

test('a pasted link is previewed, then imported, each as one plain request, and the list is read again once', async ({ page }) => {
  const api = await unlock(page, 'owner', 'zh')
  api.campus.push({ body: previewAnswer() }, { body: { data: { event_id: '76000000-0000-4000-8000-000000000001', created: true } } })
  await previewLink(page)
  const shown = panel(page).locator('[data-test="campus-preview"]')
  await expect(shown.locator('.card-title')).toHaveText('Synthetic lecture')
  await expect(shown).toContainText(copyZh['admin.campusPreviewMeta'].replace('{count}', '3').replace('{calendar}', 'Synthetic calendar'))
  const reads = api.reads
  await shown.locator('[data-action="import_campus_event"]').click()
  await expect.poll(() => api.reads).toBe(reads + 1)
  expect(api.posts.map(post => post.raw)).toEqual([
    JSON.stringify({ action: 'preview_campus_event', link: LINK }),
    JSON.stringify({ action: 'import_campus_event', preview_token: 'synthetic-preview.token' }),
  ])
  // Not admin mutations the journal can reconcile: no key, so a timeout cannot lock the console.
  for (const post of api.posts) expect(post.headers).not.toHaveProperty('idempotency-key')
  await expect(shown).toHaveCount(0)
})

test('a link the school answers 404 for is told so and offers no import', async ({ page }) => {
  const api = await unlock(page, 'operator')
  api.campus.push({ body: sourceAnswer('not_found') })
  await previewLink(page)
  await expect(panel(page).locator('[data-test="campus-preview-note"]')).toHaveText(copy['admin.campusNotFoundPreview'])
  await expect(panel(page).locator('[data-action="import_campus_event"]')).toHaveCount(0)
})

test('what the school answered instead is told by name, a timeout as the school not answering', async ({ page }) => {
  const api = await unlock(page, 'operator')
  const note = panel(page).locator('[data-test="campus-preview-note"]')
  for (const [code, text] of [
    ['too_large', copy['admin.campusErr.tooLarge']],
    ['bad_ics', copy['admin.campusErr.badIcs']],
    ['timeout', copy['admin.campusErr.source'].replace('{code}', 'timeout')],
  ]) {
    api.campus.push({ body: sourceAnswer('error', code) })
    await previewLink(page)
    await expect(note).toHaveText(text)
    await expect(panel(page).locator('[data-action="import_campus_event"]')).toHaveCount(0)
  }
  await expect(note).toContainText('timeout')
})

test('a preview that skipped malformed occurrences says how many', async ({ page }) => {
  const api = await unlock(page, 'operator')
  api.campus.push({ body: previewAnswer({ skipped: 2 }) })
  await previewLink(page)
  await expect(panel(page).locator('[data-test="campus-skipped"]')).toHaveText(copy['admin.campusSkipped'].replace('{count}', '2'))
  await expect(panel(page).locator('[data-action="import_campus_event"]')).toHaveCount(1)
})

test('a campus row is refreshed by its id, and a second refresh within the minute is refused by name', async ({ page }) => {
  const api = await unlock(page, 'operator')
  api.campus.push({ body: refreshAnswer('ok') }, { status: 409, body: { error: 'campus_refresh_too_soon' } })
  const button = card(page, LIVE).locator('[data-action="refresh_campus_event"]')
  const reads = api.reads
  await button.click()
  await expect.poll(() => api.reads).toBe(reads + 1)
  await expect(button).toHaveAttribute('aria-disabled', 'false')
  await button.click()
  await expect(toast(page)).toHaveText(copy['admin.campusErr.tooSoon'])
  expect(api.posts.map(post => post.raw)).toEqual([
    JSON.stringify({ action: 'refresh_campus_event', event_id: LIVE.id }),
    JSON.stringify({ action: 'refresh_campus_event', event_id: LIVE.id }),
  ])
})

test('a campus row says what its checks found and links its page; nothing else carries them', async ({ page }) => {
  const api = await unlock(page, 'operator')
  // The school now answers 404: the row says since when, keeps its takedown and stays listed.
  Object.assign(api.rows.find(item => item.id === LIVE.id)!, {
    missing_since: '2026-11-20T18:00:00.000Z', last_checked_at: '2026-11-20T18:00:00.000Z',
  })
  api.campus.push({ body: refreshAnswer('not_found') })
  await card(page, LIVE).locator('[data-action="refresh_campus_event"]').click()
  await expect(card(page, LIVE).locator('[data-test="campus-missing"]'))
    .toHaveText(copy['admin.campusNotFound'].replace('{when}', 'Fri, Nov 20, 2026 12:00 PM CT'))
  expect(await offered(page, LIVE)).toEqual(['hide_event', 'refresh_campus_event'])
  const link = card(page, LIVE).locator('[data-test="campus-source-link"]')
  await expect(link).toHaveAttribute('href', 'https://calendars.illinois.edu/detail/3715?eventId=90000001')
  await expect(link).toHaveAttribute('target', '_blank')
  // A CAACI row has none of it, though it has not ended either.
  for (const selector of ['[data-action="refresh_campus_event"]', '[data-test="campus-status"]', '[data-test="campus-source-link"]']) {
    await expect(card(page, UPCOMING).locator(selector)).toHaveCount(0)
  }
  // A refused refresh kept what was last seen: the row says the page still shows it. No other row says so.
  await expect(card(page, STALE).locator('[data-test="campus-stale"]'))
    .toHaveText(copy['admin.campusStale'].replace('{when}', 'Thu, Nov 19, 2026 10:00 AM CT'))
  await expect(page.locator('#admin-tab-panel [data-test="campus-stale"]')).toHaveCount(1)
})

test('the import panel and campus rows fit and read well on a phone and a desktop, light and dark', async ({ page }) => {
  test.setTimeout(120_000)
  for (const theme of ['light', 'dark'] as const) {
    const api = await unlock(page, 'owner', 'en', theme)
    for (const width of [390, 1280]) {
      await page.setViewportSize({ width, height: 900 })
      api.campus.push({ body: previewAnswer({ skipped: 2 }) })
      await previewLink(page)
      await expect(panel(page).locator('[data-test="campus-preview"]')).toBeVisible()
      // The list's entrance (.u-stagger) fades each card in after the one before: measure once every card has settled.
      await page.locator('#admin-tab-panel').evaluate(list => Promise.all(list.getAnimations({ subtree: true }).map(animation => animation.finished)))
      // The pills in a card's head are the events tab's own, unchanged here (10px, 2.11:1 when pending in light):
      // left out of this audit and reported, not restyled by the campus import.
      const audit = await visualAudit(page, `campus-import-${width}-${theme}`, { include: '#admin-tab-panel', exclude: ['.card-head .pill'] })
      expect({ ...audit, axe: audit.axe ?? [] }).toEqual({ small: [], contrast: [], axe: [], overflow: 0 })
      // A part wider than the screen need not widen the document (an ancestor may clip it): measure the parts themselves.
      const beyond = await page.locator('#admin-tab-panel').evaluate(list => Math.max(...[...list.querySelectorAll(
        '[data-test="campus-import"], [data-test="campus-status"]')].map(part => part.getBoundingClientRect().right)) - document.documentElement.clientWidth)
      expect(beyond).toBeLessThanOrEqual(0)
    }
  }
})

test('a console still reconciling an earlier outcome sends no campus request and says why', async ({ page }) => {
  // An earlier write was dispatched and never answered, as the journal keeps it (adminIdempotencyJournal).
  await page.addInitScript(() => localStorage.setItem('caaci.admin-idempotency-journal.v1', JSON.stringify({
    version: 1,
    entries: [{ id: 'd'.repeat(64), key: '75000000-0000-4000-8000-000000000099', createdAt: 1_790_000_000_000, dispatchedAt: 1_790_000_000_100 }],
  })))
  const api = await unlock(page, 'operator')
  await previewLink(page)
  await expect(toast(page)).toHaveText(copy['admin.outcomeRecoveryBlocked'])
  expect(api.posts).toEqual([])
})
