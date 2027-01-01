import { test, expect, type Page, type Route } from '@playwright/test'
import { text } from './community-topic-fixture'

const TARGET = '70410000-0000-4000-8000-000000000001'
const OTHER_TARGET = '70410000-0000-4000-8000-000000000002'
const OWNER = '70400000-0000-4000-8000-000000000004'
const TIME = '2026-12-23T00:00:00Z'
const id = (n: number) => `70420000-0000-4000-8000-${String(n).padStart(12, '0')}`
const report = (n: number, reason: string, note: string | null, status: string, total = 3) => ({
  id: id(n), reporter_nickname: `Reporter ${n}`, reason, note, status,
  created_at: new Date(Date.parse(TIME) + n * 60_000).toISOString(), total_count: total,
})
const reports = [
  report(3, 'other', null, 'pending'),
  report(2, 'harassment', 'Second note', 'resolved'),
  report(1, 'spam', 'First note', 'dismissed'),
]
const single = [report(4, 'incorrect', null, 'pending', 1)]

async function unlock(page: Page, tokenCharacter = 'a') {
  await page.locator('.gate-input input').fill(`iam_admin_${tokenCharacter.repeat(43)}`)
  await page.locator('.gate-btn').click()
  await expect(page.locator('.card:has(.pill-count)')).toHaveCount(2)
}

async function fixture(page: Page, read?: (route: Route, target: string) => Promise<void>) {
  await page.addInitScript(() => {
    localStorage.setItem('welcomed', '1')
    localStorage.setItem('lang', 'en')
  })
  await page.routeWebSocket(/supabase\.co/, socket => socket.close())
  await page.route('**/*.supabase.co/**', route => route.fulfill({ json: [] }))
  await page.route(url => url.pathname.startsWith('/api/'), async route => {
    const request = route.request()
    if (request.method() === 'POST') {
      await route.fulfill({ json: { data: { ok: true, affected: 1 } } })
      return
    }
    const query = new URL(request.url()).searchParams
    const resource = query.get('resource')
    let data: unknown = []
    if (resource === 'whoami') data = {
      admin_id: OWNER, token_id: OWNER, admin_name: 'Moderator', admin_email: 'moderator@example.test',
      role: 'operator', source: 'token', expires_at: null, server_now: new Date().toISOString(),
      capabilities: ['apply_ban', 'lift_suspension', 'decide_appeal', 'update_report_status', 'resolve_target_reports', 'takedown_content'],
    }
    if (resource === 'stats') data = {
      active_suspensions: 0, pending_reports: 4, pending_appeals: 0,
      shadow_banned: 0, oldest_pending_hours: 1,
    }
    if (resource === 'report_queue' || resource === 'reports_grouped') data = [
      [TARGET, reports], [OTHER_TARGET, single],
    ].map(([target, rows]) => {
      const entries = rows as typeof reports
      return {
        target_type: 'item', target_id: target, report_count: entries.length,
        pending_count: 1, reporter_count: entries.length,
        last_reason: entries[0].reason, last_note: entries[0].note,
        last_reporter_nickname: entries[0].reporter_nickname, last_status: 'pending',
        first_created_at: TIME, last_created_at: entries[0].created_at,
        last_report_id: entries[0].id,
        ...(resource === 'report_queue' ? { oldest_pending_at: TIME } : {}),
      }
    })
    if (resource === 'report') {
      const other = query.get('id') === id(4)
      data = {
        ...(other ? single[0] : reports[0]),
        target_type: 'item', target_id: other ? OTHER_TARGET : TARGET,
        target_user_id: OWNER, target_user_nickname: 'Author',
        target_preview: other ? 'Second target' : 'First target', reporter_email: null,
      }
    }
    if (resource === 'target_reports') {
      const target = query.get('target_id') || ''
      if (read) return read(route, target)
      data = target === TARGET ? reports : single
    }
    await route.fulfill({ json: { data } })
  })
  await page.goto('/#/pages/admin/index')
  await unlock(page)
}

async function open(page: Page, index = 0) {
  await page.locator('.card:has(.pill-count)').nth(index).getByRole('button', { name: text('admin.open'), exact: true }).click()
  await expect(page.locator('.detail-body .d-preview')).toBeVisible()
}

for (const width of [1280, 390]) {
  test(`all reporters, reasons, notes and statuses render at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 })
    await fixture(page)
    await open(page)
    const detail = page.locator('.detail-body')
    // These are returned data, not pinned interface copy. The baseline shows only "other".
    await expect(detail).toContainText('spam')
    await expect(detail).toContainText('harassment')
    await expect(detail.locator('.target-report')).toHaveCount(3)
    for (const row of reports) {
      const entry = detail.locator(`[data-report-id="${row.id}"]`)
      await expect(entry.locator('.target-report-reporter')).toContainText(row.reporter_nickname)
      await expect(entry.locator('.target-report-reason')).toContainText(row.reason)
      await expect(entry.locator('.target-report-status')).toContainText(text(`admin.state.${row.status}`))
      await expect(entry.locator('.target-report-time')).not.toBeEmpty()
      if (row.note) await expect(entry.locator('.target-report-note')).toContainText(row.note)
    }
    const distribution = detail.locator('.report-reason-count')
    await expect(distribution).toHaveCount(3)
    for (const row of reports) {
      await expect(distribution.filter({ hasText: row.reason })).toHaveAttribute('data-count', '1')
    }
    await expect(detail.locator('.report-list-capped')).toHaveCount(0)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true)
  })
}

test('a single report keeps the existing detail without a group list', async ({ page }) => {
  await fixture(page)
  const response = page.waitForResponse(r => new URL(r.url()).searchParams.get('resource') === 'target_reports')
  await open(page, 1)
  await response
  await expect(page.locator('.detail-body')).toContainText(single[0].reason)
  await expect(page.locator('.target-reports')).toHaveCount(0)
  await expect(page.locator('.report-list-error')).toHaveCount(0)
})

test('the capped list exposes the shown and total counts', async ({ page }) => {
  const capped = Array.from({ length: 100 }, (_, i) => report(104 - i, i % 2 ? 'spam' : 'other', null, 'resolved', 104))
  await fixture(page, route => route.fulfill({ json: { data: capped } }))
  await open(page)
  await expect(page.locator('.target-report')).toHaveCount(100)
  await expect(page.locator('.report-list-capped')).toHaveAttribute('data-shown', '100')
  await expect(page.locator('.report-list-capped')).toHaveAttribute('data-total', '104')
  await expect(page.locator('.report-reason-count')).toHaveCount(2)
  await expect(page.locator('.report-reason-count').first()).toHaveAttribute('data-count', '50')
})

test('a failed list read leaves the detail and moderation action available', async ({ page }) => {
  await fixture(page, route => route.fulfill({ status: 503, json: { error: 'unavailable' } }))
  await open(page)
  await expect(page.locator('.report-list-error')).toBeVisible()
  await expect(page.locator('.detail-body .d-preview')).toContainText('First target')
  await expect(page.locator('.target-report')).toHaveCount(0)
  await page.locator('.detail-body').getByRole('button', { name: text('admin.takedownContent'), exact: true }).click()
  await page.locator('#admin-reason-input textarea').fill('Reviewed evidence')
  const write = page.waitForRequest(r => r.method() === 'POST' && r.url().includes('/api/admin'))
  await page.locator('.reason-confirm').click()
  const submitted = await write
  expect(submitted.postDataJSON()).toMatchObject({ action: 'takedown_content', target_type: 'item', target_id: TARGET })
})

test('switching reports or accounts discards late group reads', async ({ page }) => {
  let release!: () => void
  const gate = new Promise<void>(resolve => { release = resolve })
  await fixture(page, async (route, target) => {
    if (target === TARGET) await gate
    await route.fulfill({ json: { data: target === TARGET ? reports : single } })
  })
  const started = page.waitForRequest(r => new URL(r.url()).searchParams.get('resource') === 'target_reports')
  await open(page)
  await started
  await page.locator('.detail-close').click()
  await open(page, 1)
  const finished = page.waitForResponse(r => {
    const query = new URL(r.url()).searchParams
    return query.get('resource') === 'target_reports' && query.get('target_id') === TARGET
  })
  release()
  await finished
  await expect(page.locator('.detail-body')).not.toContainText('First note')
  await expect(page.locator('.target-reports')).toHaveCount(0)
  await page.locator('.detail-close').click()
  await open(page)
  await expect(page.locator('.target-report')).toHaveCount(3)
  await page.locator('.detail-close').click()
  await page.locator('.admin-logout').click()
  await unlock(page, 'b')
  await open(page, 1)
  await expect(page.locator('.detail-body')).not.toContainText('First note')
  await expect(page.locator('.target-reports')).toHaveCount(0)
})

test('the report list stays within its scrollable detail sheet', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await fixture(page)
  await open(page)
  await expect(page.locator('.target-report')).toHaveCount(3)
  const bounds = await page.locator('.detail-body').evaluate(element => {
    const body = element.getBoundingClientRect()
    const sheet = element.closest('.detail-sheet')!.getBoundingClientRect()
    return { right: body.right - sheet.right, bottom: body.bottom - sheet.bottom }
  })
  expect(bounds.right).toBeLessThanOrEqual(1)
  expect(bounds.bottom).toBeLessThanOrEqual(1)
  const action = page.locator('.detail-body').getByRole('button', { name: text('admin.takedownContent'), exact: true })
  await action.scrollIntoViewIfNeeded()
  await expect(action).toBeInViewport()
})

test('an old account response cannot fill the next account detail', async ({ page }) => {
  let release!: () => void
  const gate = new Promise<void>(resolve => { release = resolve })
  await fixture(page, async (route, target) => {
    if (target === TARGET) await gate
    await route.fulfill({ json: { data: target === TARGET ? reports : single } })
  })
  const started = page.waitForRequest(r => new URL(r.url()).searchParams.get('resource') === 'target_reports')
  await open(page)
  await started
  await page.locator('.detail-close').click()
  await page.locator('.admin-logout').click()
  await unlock(page, 'b')
  await open(page, 1)
  const finished = page.waitForResponse(r => {
    const query = new URL(r.url()).searchParams
    return query.get('resource') === 'target_reports' && query.get('target_id') === TARGET
  })
  release()
  await finished
  await expect(page.locator('.detail-body')).toContainText(single[0].reason)
  await expect(page.locator('.detail-body')).not.toContainText('First note')
  await expect(page.locator('.target-reports')).toHaveCount(0)
})

test.describe('earlier sanctions of the author', () => {
  const DAY = 86_400_000
  const sanctionId = (n: number) => `70430000-0000-4000-8000-${String(n).padStart(12, '0')}`
  const sanction = (n: number, level: number, startedDaysAgo: number, fields: { ends_at?: string | null, lifted_at?: string | null } = {}) => {
    const started = new Date(Date.now() - startedDaysAgo * DAY).toISOString()
    return {
      id: sanctionId(n), level, reason: `Sanction reason ${n}`, category: 'admin',
      started_at: started, ends_at: null, lifted_at: null, appeal_note: null, created_at: started,
      ...fields,
    }
  }
  const inDays = (days: number) => new Date(Date.now() + days * DAY).toISOString()
  const history = () => [
    sanction(4, 2, 1, { ends_at: inDays(2) }),
    sanction(3, 3, 20, { ends_at: inDays(-13) }),
    sanction(2, 3, 40, { ends_at: inDays(-33), lifted_at: inDays(-38) }),
    sanction(1, 1, 60),
  ]
  const restricted = (level: number, time: string) => text('admin.alreadyRestricted')
    .replace('{level}', String(level)).replace('{time}', time).trim()
  const restrictedPrefix = text('admin.alreadyRestricted').split('{level}')[0].trim()

  // Registered after the shared fixture, so it answers this resource first.
  async function sanctionsRoute(page: Page, answer: (route: Route, count: number) => Promise<void>) {
    let count = 0
    await page.route(url => url.pathname.startsWith('/api/') && url.searchParams.get('resource') === 'profile_suspensions', route => {
      expect(new URL(route.request().url()).searchParams.get('profile_id')).toBe(OWNER)
      return answer(route, ++count)
    })
  }
  const held = () => {
    let release!: () => void
    const gate = new Promise<void>(resolve => { release = resolve })
    return { gate, release }
  }
  async function chooseLevel(page: Page, level: string) {
    await page.locator('.detail-body').getByRole('button', { name: text('admin.banAuthor'), exact: true }).click()
    await page.locator('.uni-actionsheet__cell').filter({ hasText: text(level) }).click()
  }

  test('the panel lists every earlier sanction and only the one in force reads active', async ({ page }) => {
    await fixture(page)
    await sanctionsRoute(page, route => route.fulfill({ json: { data: history() } }))
    await open(page)
    const rows = page.locator('.past-sanctions .past-sanction')
    await expect(rows).toHaveCount(4)
    await expect(rows.filter({ hasText: text('admin.pillActive') })).toHaveCount(1)
    await expect(page.locator(`.past-sanction[data-sanction-id="${sanctionId(4)}"]`)).toContainText(text('admin.pillActive'))
    await expect(page.locator(`.past-sanction[data-sanction-id="${sanctionId(3)}"]`)).toContainText(text('admin.pillExpired'))
    await expect(page.locator(`.past-sanction[data-sanction-id="${sanctionId(2)}"]`)).toContainText(text('admin.pillLifted'))
    await expect(page.locator(`.past-sanction[data-sanction-id="${sanctionId(1)}"]`)).toContainText(text('suspended.l1Name'))
    await expect(page.locator('.past-sanctions')).not.toContainText(text('admin.noSanctions'))
  })

  test('the newest five stand first and the rest wait behind show more, the actions still in reach at 390px', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await fixture(page, route => route.fulfill({ json: { data: single } }))
    const many = Array.from({ length: 7 }, (_, i) => sanction(20 - i, 3, i + 10, { ends_at: inDays(-i - 3) }))
    await sanctionsRoute(page, route => route.fulfill({ json: { data: many } }))
    await open(page)
    const rows = page.locator('.past-sanctions .past-sanction')
    await expect(rows).toHaveCount(5)
    await expect(rows.first()).toHaveAttribute('data-sanction-id', sanctionId(20))
    await page.locator('.past-sanctions').getByRole('button', { name: text('detail.showMore'), exact: true }).click()
    await expect(rows).toHaveCount(7)
    const ban = page.locator('.detail-body').getByRole('button', { name: text('admin.banAuthor'), exact: true })
    await ban.scrollIntoViewIfNeeded()
    await expect(ban).toBeInViewport()
  })

  test('choosing a level waits for the sanctions before one dialog names the one in force', async ({ page }) => {
    await fixture(page)
    const second = held()
    const rows = history()
    await sanctionsRoute(page, async (route, count) => {
      if (count > 1) await second.gate
      await route.fulfill({ json: { data: rows } })
    })
    await open(page)
    await expect(page.locator('.past-sanctions .past-sanction')).toHaveCount(4)
    const asked = page.waitForRequest(r => new URL(r.url()).searchParams.get('resource') === 'profile_suspensions')
    await chooseLevel(page, 'admin.banL3')
    await asked
    const loading = page.locator('.uni-toast__content').filter({ hasText: text('admin.loading') })
    await expect(loading).toBeVisible()
    await expect(page.locator('.reason-dialog')).toHaveCount(0)
    second.release()
    await expect(page.locator('.reason-dialog')).toHaveCount(1)
    const end = await page.evaluate(iso => new Date(iso).toLocaleString(), rows[0].ends_at as string)
    await expect(page.locator('#admin-reason-impact')).toContainText(restricted(2, end))
    await expect(loading).toBeHidden()
  })

  test('a permanent restriction in force is named with its permanent end', async ({ page }) => {
    await fixture(page)
    await sanctionsRoute(page, route => route.fulfill({ json: { data: [sanction(5, 5, 3, { ends_at: 'infinity' })] } }))
    await open(page)
    await chooseLevel(page, 'admin.banL3')
    await expect(page.locator('#admin-reason-impact')).toContainText(restricted(5, text('admin.permanent')))
  })

  test('while the panel read is out it says loading, not none', async ({ page }) => {
    await fixture(page)
    const first = held()
    const asked = page.waitForRequest(r => new URL(r.url()).searchParams.get('resource') === 'profile_suspensions')
    await sanctionsRoute(page, async route => {
      await first.gate
      await route.fulfill({ json: { data: [] } })
    })
    await open(page)
    await asked
    await expect(page.locator('.past-sanctions')).toContainText(text('admin.loading'))
    await expect(page.locator('.past-sanctions')).not.toContainText(text('admin.noSanctions'))
    first.release()
    await expect(page.locator('.past-sanctions')).toContainText(text('admin.noSanctions'))
  })

  test('a failed read says so in the panel and in the dialog', async ({ page }) => {
    await fixture(page)
    await sanctionsRoute(page, route => route.fulfill({ status: 503, json: { error: 'unavailable' } }))
    await open(page)
    await expect(page.locator('.past-sanctions')).toContainText(text('admin.sanctionsFailed'))
    await chooseLevel(page, 'admin.banL3')
    await expect(page.locator('#admin-reason-impact')).toContainText(text('admin.sanctionsFailed'))
  })

  test('a level chosen while the report list is out leaves that list to finish', async ({ page }) => {
    const list = held()
    await fixture(page, async (route, target) => {
      if (target === TARGET) await list.gate
      await route.fulfill({ json: { data: target === TARGET ? reports : single } })
    })
    const started = page.waitForRequest(r => new URL(r.url()).searchParams.get('resource') === 'target_reports')
    await open(page)
    await started
    await chooseLevel(page, 'admin.banL3')
    await expect(page.locator('.reason-dialog')).toHaveCount(1)
    await page.locator('.reason-cancel').click()
    const finished = page.waitForResponse(r => new URL(r.url()).searchParams.get('resource') === 'target_reports')
    list.release()
    await finished
    await expect(page.locator('.target-report')).toHaveCount(3)
  })

  test('after a failed sanctions read the report and the dialog still work', async ({ page }) => {
    await fixture(page)
    await sanctionsRoute(page, route => route.fulfill({ status: 503, json: { error: 'unavailable' } }))
    await open(page)
    await expect(page.locator('.target-report')).toHaveCount(3)
    await expect(page.locator('.detail-body .d-preview')).toContainText('First target')
    await chooseLevel(page, 'admin.banL3')
    await page.locator('#admin-reason-input textarea').fill('Reviewed evidence')
    const write = page.waitForRequest(r => r.method() === 'POST' && r.url().includes('/api/admin'))
    await page.locator('.reason-confirm').click()
    expect((await write).postDataJSON()).toMatchObject({ action: 'apply_ban', target_id: OWNER, level: 3 })
  })

  test('with only an expired restriction the dialog names none', async ({ page }) => {
    await fixture(page)
    await sanctionsRoute(page, route => route.fulfill({ json: { data: [history()[1]] } }))
    await open(page)
    await chooseLevel(page, 'admin.banL3')
    await expect(page.locator('.reason-dialog')).toHaveCount(1)
    await expect(page.locator('#admin-reason-impact')).not.toContainText(restrictedPrefix)
    await expect(page.locator('#admin-reason-impact')).not.toContainText(text('admin.sanctionsFailed'))
  })
})
