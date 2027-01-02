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

async function unlock(page: Page, tokenCharacter = 'a', cards = 2) {
  await page.locator('.gate-input input').fill(`iam_admin_${tokenCharacter.repeat(43)}`)
  await page.locator('.gate-btn').click()
  await expect(page.locator('.card:has(.pill-count)')).toHaveCount(cards)
}

type Write = Record<string, unknown>
// write answers a POST instead of the plain success, and report adds fields to the report the panel reads.
type Options = {
  write?: (body: Write) => { status: number; json: unknown } | undefined
  report?: Record<string, unknown>
  // More targets in the queue, each with its reports.
  extra?: Array<[string, typeof reports]>
}

async function fixture(page: Page, read?: (route: Route, target: string) => Promise<void>, options: Options = {}) {
  const writes: Write[] = []
  const reads: string[] = []
  // A target whose reports were all closed leaves the queue.
  const closed = new Set<string>()
  await page.addInitScript(() => {
    localStorage.setItem('welcomed', '1')
    localStorage.setItem('lang', 'en')
  })
  await page.routeWebSocket(/supabase\.co/, socket => socket.close())
  await page.route('**/*.supabase.co/**', route => route.fulfill({ json: [] }))
  await page.route(url => url.pathname.startsWith('/api/'), async route => {
    const request = route.request()
    if (request.method() === 'POST') {
      const body = request.postDataJSON() as Write
      writes.push(body)
      const answer = options.write?.(body)
      // A resolve answered as not found was closed by somebody else.
      if (body.action === 'resolve_target_reports' && (!answer || answer.status === 404)) closed.add(String(body.target_id))
      await route.fulfill(answer || { json: { data: { ok: true, affected: 1 } } })
      return
    }
    const query = new URL(request.url()).searchParams
    const resource = query.get('resource')
    reads.push(String(resource))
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
      [TARGET, reports], [OTHER_TARGET, single], ...(options.extra || []),
    ].filter(([target]) => !closed.has(target as string)).map(([target, rows]) => {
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
        ...options.report,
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
  await unlock(page, 'a', 2 + (options.extra?.length || 0))
  return { writes, reads }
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

test('content somebody else has just removed says so, keeps its report open where it is read and reads it again', async ({ page }) => {
  await fixture(page)
  await open(page)
  await expect(page.locator('.target-report')).toHaveCount(3)
  const seen: string[] = []
  await page.route(url => url.pathname.startsWith('/api/'), route => {
    const request = route.request()
    if (request.method() !== 'POST') {
      seen.push(new URL(request.url()).searchParams.get('resource') || '')
      return route.fallback()
    }
    seen.push(request.postDataJSON().action)
    return route.fulfill({ status: 404, json: { error: 'admin_mutation_not_found' } })
  })
  await page.locator('.detail-body').getByRole('button', { name: text('admin.takedownContent'), exact: true }).click()
  await page.locator('#admin-reason-input textarea').fill('Reviewed evidence')
  await page.locator('.reason-confirm').click()
  await expect(page.locator('uni-toast')).toContainText(text('admin.toastContentGone'))
  // The report still has to be resolved: it stays open as after a removal of one's own, and the reason dialog has its answer.
  await expect(page.locator('.detail-sheet')).toBeVisible()
  await expect(page.locator('.reason-mask')).toHaveCount(0)
  await expect(page.locator('.detail-body').getByRole('status').filter({ hasText: text('admin.removedNext') })).toBeVisible()
  await expect(page.locator('.card:has(.pill-count)')).toHaveCount(2)
  // One write, one read each of the list and its count, and the report read again with its reports and sanctions,
  // also after a moment in which another could have gone out.
  const expected = ['takedown_content', 'report_queue', 'stats', 'report', 'target_reports', 'profile_suspensions'].sort()
  await expect.poll(() => seen.length).toBe(expected.length)
  await page.waitForTimeout(300)
  expect([...seen].sort()).toEqual(expected)
})

test('the reason for a ban is asked over the menu of its levels, and the menu lies over the detail', async ({ page }) => {
  await fixture(page)
  await open(page)
  await page.locator('.detail-body').getByRole('button', { name: text('admin.banAuthor'), exact: true }).click()
  // A menu that closes stays a moment longer. Here its mask stays for good.
  await page.addStyleTag({ content: '.uni-actionsheet__mask { display: block !important; }' })
  await page.locator('.uni-actionsheet_toggle').getByText(text('admin.banL2'), { exact: true }).click()
  const dialog = page.getByRole('dialog', { name: text('admin.banConfirmTitle') })
  await expect(dialog).toBeVisible()
  await expect(page.locator('.uni-actionsheet__mask')).toBeVisible()
  await dialog.locator('.reason-cancel').click()
  await expect(dialog).toHaveCount(0)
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

test.describe('a report is closed where it is read', () => {
  const detail = (page: Page) => page.locator('.detail-body')
  const button = (page: Page, key: string) => detail(page).getByRole('button', { name: text(key), exact: true })
  const removedLine = (page: Page) => detail(page).getByRole('status').filter({ hasText: text('admin.removedNext') })
  async function remove(page: Page) {
    await button(page, 'admin.takedownContent').scrollIntoViewIfNeeded()
    await button(page, 'admin.takedownContent').click()
    await page.locator('#admin-reason-input textarea').fill('Reviewed evidence')
    await page.locator('.reason-confirm').click()
  }

  for (const [key, status] of [['admin.resolveAll', 'resolved'], ['admin.dismissAll', 'dismissed']] as const) {
    test(`the panel closes the reports of its target as ${status}`, async ({ page }) => {
      const { writes } = await fixture(page)
      await open(page)
      await button(page, key).click()
      await page.locator('.uni-modal__btn_primary').click()
      await expect(page.locator('.detail-sheet')).toHaveCount(0)
      await expect(page.locator('.card:has(.pill-count)')).toHaveCount(1)
      expect(writes).toEqual([{ action: 'resolve_target_reports', target_type: 'item', target_id: TARGET, status }])
    })
  }

  test('a removal from the panel keeps it open with the report, and so does a warning after it', async ({ page }) => {
    const { writes } = await fixture(page)
    await open(page)
    await remove(page)
    await expect(removedLine(page)).toBeVisible()
    await expect(page.locator('.detail-sheet')).toBeVisible()
    await expect(button(page, 'admin.takedownContent')).toHaveCount(0)
    await expect(button(page, 'admin.resolveAll')).toBeVisible()
    expect(writes.map(write => write.action)).toEqual(['takedown_content'])

    await button(page, 'admin.banAuthor').click()
    await page.locator('.uni-actionsheet__cell').filter({ hasText: text('admin.banL1') }).click()
    await page.locator('#admin-reason-input textarea').fill('Reviewed evidence')
    await page.locator('.reason-confirm').click()
    await expect.poll(() => writes.length).toBe(2)
    expect(writes[1]).toMatchObject({ action: 'apply_ban', target_id: OWNER, level: 1 })
    await expect(page.locator('.reason-mask')).toHaveCount(0)
    await expect(page.locator('.detail-sheet')).toBeVisible()
    await expect(removedLine(page)).toBeVisible()
    await expect(button(page, 'admin.takedownContent')).toHaveCount(0)
  })

  test('at 390px the line after a removal takes the focus in view of the resolve button', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    const description = 'A sentence of the reported listing. '.repeat(40).trim()
    await fixture(page, undefined, { report: { target_snapshot: { title: 'A long listing', description } } })
    await open(page)
    await expect(page.locator('.target-report')).toHaveCount(3)
    await remove(page)
    await expect(removedLine(page)).toBeFocused()
    await expect(removedLine(page)).toBeInViewport()
    await expect(button(page, 'admin.resolveAll')).toBeInViewport()
    const sheet = (await page.locator('.detail-sheet').boundingBox())!
    const buttons = detail(page).locator('.d-actions .mini-btn')
    expect(await buttons.count()).toBeGreaterThan(1)
    for (const box of await buttons.evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect().toJSON()))) {
      expect(box.height).toBeGreaterThanOrEqual(44)
      expect(box.left).toBeGreaterThanOrEqual(sheet.x)
      expect(box.right).toBeLessThanOrEqual(sheet.x + sheet.width + 0.5)
    }
  })

  test('a report with nothing pending offers neither resolve button', async ({ page }) => {
    const third = '70410000-0000-4000-8000-000000000003'
    await fixture(page, route => route.fulfill({ json: { data: [report(5, 'spam', null, 'resolved', 1)] } }),
      { report: { target_id: third, status: 'resolved' } })
    await open(page)
    await expect(button(page, 'admin.takedownContent')).toBeVisible()
    await expect(button(page, 'admin.resolveAll')).toHaveCount(0)
    await expect(button(page, 'admin.dismissAll')).toHaveCount(0)
  })

  test('after a removal, a reason dialog closed without sending gives the focus back to its opener', async ({ page }) => {
    const { writes } = await fixture(page)
    await open(page)
    await remove(page)
    await expect(removedLine(page)).toBeFocused()
    const ban = button(page, 'admin.banAuthor')
    for (const close of ['cancel', 'escape'] as const) {
      await ban.click()
      await page.locator('.uni-actionsheet__cell').filter({ hasText: text('admin.banL1') }).click()
      await expect(page.locator('.reason-dialog')).toBeFocused()
      if (close === 'cancel') await page.locator('.reason-cancel').click()
      else await page.keyboard.press('Escape')
      await expect(page.locator('.reason-mask')).toHaveCount(0)
      await expect(removedLine(page)).not.toBeFocused()
      await expect(ban).toBeFocused()
    }
    expect(writes.map(write => write.action)).toEqual(['takedown_content'])
  })
})

test.describe('somebody else was faster', () => {
  const gone = { status: 404, json: { error: 'admin_mutation_not_found' } }
  const cards = (page: Page) => page.locator('.card:has(.pill-count)')
  const statsReads = (reads: string[]) => reads.filter(resource => resource === 'stats').length

  test('a resolve that finds the reports already closed says so and reads the queue and its count again', async ({ page }) => {
    const { reads } = await fixture(page, undefined, { write: () => gone })
    const before = statsReads(reads)
    await cards(page).first().getByRole('button', { name: text('admin.resolveAll'), exact: true }).click()
    await page.locator('.uni-modal__btn_primary').click()
    await expect(page.locator('.uni-simple-toast__text').filter({ hasText: text('admin.goneMeanwhile') })).toBeVisible()
    await expect(cards(page)).toHaveCount(1)
    await expect.poll(() => statsReads(reads)).toBeGreaterThan(before)
    await expect(page.locator('.uni-simple-toast__text').filter({ hasText: text('admin.toastUpdateFailed') })).toHaveCount(0)
  })

  test('three selected of which one was already closed: updated, and the three cards are gone', async ({ page }) => {
    const third = '70410000-0000-4000-8000-000000000003'
    const { writes } = await fixture(page, undefined, {
      extra: [[third, [report(6, 'scam', null, 'pending', 1)]]],
      write: body => (body.target_id === OTHER_TARGET ? gone : undefined),
    })
    await page.getByRole('button', { name: text('admin.bulkSelect'), exact: true }).click()
    for (let index = 0; index < 3; index += 1) await cards(page).nth(index).click()
    await page.getByRole('button', { name: text('admin.resolveSelected'), exact: true }).click()
    await page.locator('.uni-modal__btn_primary').click()
    await expect(page.locator('.uni-simple-toast__text').filter({ hasText: text('admin.goneSome') })).toBeVisible()
    await expect(cards(page)).toHaveCount(0)
    expect(writes.map(write => write.target_id)).toEqual([TARGET, OTHER_TARGET, third])
  })

  test('a resolve refused by a safety rule keeps its words and its card', async ({ page }) => {
    await fixture(page, undefined, { write: () => ({ status: 409, json: { error: 'admin_mutation_conflict' } }) })
    await cards(page).first().getByRole('button', { name: text('admin.resolveAll'), exact: true }).click()
    await page.locator('.uni-modal__btn_primary').click()
    await expect(page.locator('.uni-simple-toast__text').filter({ hasText: text('admin.toastMutationConflict') })).toBeVisible()
    await expect(cards(page)).toHaveCount(2)
  })
})

test.describe('buttons that leave the console', () => {
  test('stand alone below the line that says what leaving does, both in view at 390px', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await fixture(page)
    await open(page)
    const detail = page.locator('.detail-body')
    const line = detail.locator('.card-meta').filter({ hasText: text('admin.leaveLocks') })
    await expect(line).toHaveCount(1)
    const row = line.locator('xpath=following-sibling::*[1]')
    await expect(row).toHaveClass(/\bd-actions\b/)
    const leaving = [text('admin.openTarget'), text('admin.openAuthorProfile')]
    await expect(row.getByRole('button')).toHaveText(leaving)
    for (const name of leaving) await expect(detail.getByRole('button', { name, exact: true })).toHaveCount(1)
    await line.scrollIntoViewIfNeeded()
    await expect(line).toBeInViewport()
    for (const name of leaving) await expect(row.getByRole('button', { name, exact: true })).toBeInViewport()
  })
})

test.describe('a late answer closes only the panel it was given from', () => {
  const cards = (page: Page) => page.locator('.card:has(.pill-count)')
  const statsReads = (reads: string[]) => reads.filter(resource => resource === 'stats').length
  // Resolve all on the first card, its answer held; meanwhile the second card's report is opened.
  async function resolveFirstThenOpenSecond(page: Page) {
    let release!: () => void
    const released = new Promise<void>(resolve => { release = resolve })
    let arrived!: () => void
    const held = new Promise<void>(resolve => { arrived = resolve })
    await page.route(url => url.pathname.startsWith('/api/'), async route => {
      const request = route.request()
      if (request.method() === 'POST' && (request.postDataJSON() as Write).action === 'resolve_target_reports') {
        arrived()
        await released
      }
      await route.fallback()
    })
    await cards(page).first().getByRole('button', { name: text('admin.resolveAll'), exact: true }).click()
    await page.locator('.uni-modal__btn_primary').click()
    await held
    await open(page, 1)
    await expect(page.locator('.detail-body .d-preview')).toContainText('Second target')
    return release
  }

  test('a resolve answered after another report was opened leaves that report open', async ({ page }) => {
    const { writes } = await fixture(page)
    const release = await resolveFirstThenOpenSecond(page)
    release()
    await expect(cards(page)).toHaveCount(1)
    await expect(page.locator('.detail-sheet')).toBeVisible()
    await expect(page.locator('.detail-body .d-preview')).toContainText('Second target')
    expect(writes).toEqual([{ action: 'resolve_target_reports', target_type: 'item', target_id: TARGET, status: 'resolved' }])
  })

  test('a resolve somebody else was faster with, answered after another report was opened, leaves that report open', async ({ page }) => {
    const { reads } = await fixture(page, undefined, { write: () => ({ status: 404, json: { error: 'admin_mutation_not_found' } }) })
    const release = await resolveFirstThenOpenSecond(page)
    const before = statsReads(reads)
    release()
    await expect(page.locator('.uni-simple-toast__text').filter({ hasText: text('admin.goneMeanwhile') })).toBeVisible()
    await expect(cards(page)).toHaveCount(1)
    await expect.poll(() => statsReads(reads)).toBeGreaterThan(before)
    await expect(page.locator('.detail-sheet')).toBeVisible()
    await expect(page.locator('.detail-body .d-preview')).toContainText('Second target')
  })
})

test.describe('a reason dialog keeps the focus until it closes', () => {
  test('a ban from the panel answered before the queue is read again keeps the focus in the dialog, then gives it to the card', async ({ page }) => {
    await fixture(page)
    let banned = false
    let release!: () => void
    const released = new Promise<void>(resolve => { release = resolve })
    let arrived!: () => void
    const held = new Promise<void>(resolve => { arrived = resolve })
    // After the ban is answered, the queue read that follows it is held.
    await page.route(url => url.pathname.startsWith('/api/'), async route => {
      const request = route.request()
      const resource = new URL(request.url()).searchParams.get('resource') || ''
      if (request.method() === 'POST') banned = (request.postDataJSON() as Write).action === 'apply_ban'
      else if (banned && (resource === 'report_queue' || resource === 'reports_grouped')) {
        arrived()
        await released
      }
      await route.fallback()
    })
    await open(page)
    await page.locator('.detail-body').getByRole('button', { name: text('admin.banAuthor'), exact: true }).click()
    await page.locator('.uni-actionsheet__cell').filter({ hasText: text('admin.banL2') }).click()
    await expect(page.locator('.reason-dialog')).toBeFocused()
    await page.locator('#admin-reason-input textarea').fill('Reviewed evidence')
    await page.locator('.reason-confirm').click()
    await held
    await expect(page.locator('.detail-sheet')).toHaveCount(0)
    await expect(page.locator('.reason-mask')).toBeVisible()
    expect(await page.evaluate(() => !!document.activeElement?.closest('.reason-dialog'))).toBe(true)
    release()
    await expect(page.locator('.reason-mask')).toHaveCount(0)
    await expect(page.locator('.card:has(.pill-count)').first().getByRole('button', { name: text('admin.open'), exact: true })).toBeFocused()
  })
})

test.describe('a target answer closes its report panel', () => {
  for (const outcome of ['success', 'already handled'] as const) {
    test(`the target panel closes after ${outcome}`, async ({ page }) => {
      const { writes, reads } = await fixture(page, undefined, {
        write: () => outcome === 'already handled'
          ? { status: 404, json: { error: 'admin_mutation_not_found' } }
          : undefined,
      })
      let release!: () => void
      const released = new Promise<void>(resolve => { release = resolve })
      await page.route(url => url.pathname.startsWith('/api/'), async route => {
        if (route.request().method() === 'POST') await released
        await route.fallback()
      })
      const submitted = page.waitForRequest(request =>
        request.method() === 'POST' && request.url().includes('/api/admin'))
      await page.locator('.card:has(.pill-count)').first()
        .getByRole('button', { name: text('admin.resolveAll'), exact: true }).click()
      await page.locator('.uni-modal__btn_primary').click()
      await submitted
      await open(page)
      await expect(page.locator('.detail-body .d-preview')).toContainText('First target')
      const before = reads.filter(resource => resource === 'stats').length
      release()
      if (outcome === 'already handled') {
        await expect(page.locator('uni-toast')).toContainText(text('admin.goneMeanwhile'))
      }
      await expect(page.locator('.card:has(.pill-count)')).toHaveCount(1)
      await expect.poll(() => reads.filter(resource => resource === 'stats').length).toBeGreaterThan(before)
      expect(writes).toEqual([{
        action: 'resolve_target_reports', target_type: 'item', target_id: TARGET, status: 'resolved',
      }])
      await expect(page.locator('.detail-sheet')).toHaveCount(0)
    })
  }
})

test.describe('a target answer reads again its report panel still being read', () => {
  for (const outcome of ['success', 'already handled'] as const) {
    test(`the target panel opened before the answer shows the target closed after ${outcome}`, async ({ page }) => {
      let answered = false
      const closedRows = reports.map(row => ({ ...row, status: row.status === 'pending' ? 'resolved' : row.status }))
      await fixture(page, (route, target) => route.fulfill({
        json: { data: target !== TARGET ? single : answered ? closedRows : reports },
      }), {
        write: () => outcome === 'already handled'
          ? { status: 404, json: { error: 'admin_mutation_not_found' } }
          : undefined,
      })
      let releaseWrite!: () => void
      const writeReleased = new Promise<void>(resolve => { releaseWrite = resolve })
      let releaseRead!: () => void
      const readReleased = new Promise<void>(resolve => { releaseRead = resolve })
      // The report takes its status when it is asked for; the first read answers only once released.
      let reportReads = 0
      await page.route(url => url.pathname.startsWith('/api/'), async route => {
        const request = route.request()
        if (request.method() === 'POST') {
          await writeReleased
          answered = true
          return route.fallback()
        }
        if (new URL(request.url()).searchParams.get('resource') !== 'report') return route.fallback()
        const status = answered ? 'resolved' : 'pending'
        if (++reportReads === 1) await readReleased
        return route.fulfill({ json: { data: {
          ...reports[0], status, target_type: 'item', target_id: TARGET, target_user_id: OWNER,
          target_user_nickname: 'Author', target_preview: 'First target', reporter_email: null,
        } } })
      })
      const cards = page.locator('.card:has(.pill-count)')
      const submitted = page.waitForRequest(request =>
        request.method() === 'POST' && request.url().includes('/api/admin'))
      await cards.first().getByRole('button', { name: text('admin.resolveAll'), exact: true }).click()
      await page.locator('.uni-modal__btn_primary').click()
      await submitted
      const asked = page.waitForRequest(request => new URL(request.url()).searchParams.get('resource') === 'report')
      await cards.first().getByRole('button', { name: text('admin.open'), exact: true }).click()
      const firstRead = await asked
      await expect(page.locator('.detail-sheet')).toBeVisible()
      releaseWrite()
      await expect(page.locator('uni-toast'))
        .toContainText(text(outcome === 'success' ? 'admin.toastUpdated' : 'admin.goneMeanwhile'))
      await expect(cards).toHaveCount(1)
      releaseRead()
      await firstRead.response()
      const detail = page.locator('.detail-body')
      await expect(detail.locator('.target-report')).toHaveCount(3)
      await expect(detail.locator('.d-row:not(.target-report-status)').filter({
        has: page.locator('.d-key', { hasText: text('admin.dStatus').trim() }),
      })).toContainText(text('admin.state.resolved'))
      for (const name of [text('admin.resolveAll'), text('admin.dismissAll')]) {
        await expect(detail.getByRole('button', { name, exact: true })).toHaveCount(0)
      }
    })
  }
})
