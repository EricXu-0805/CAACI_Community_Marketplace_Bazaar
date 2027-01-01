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
      await expect(entry.locator('.target-report-status')).toContainText(row.status)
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

test('content somebody else has just removed says so, closes the detail and leaves its report in the list', async ({ page }) => {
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
  await expect(page.locator('.detail-sheet')).toHaveCount(0)
  await expect(page.locator('.card:has(.pill-count)')).toHaveCount(2)
  // One write and one new read of the list, also after a moment in which another could have gone out.
  await expect.poll(() => seen.length).toBe(2)
  await page.waitForTimeout(300)
  expect(seen).toEqual(['takedown_content', 'report_queue'])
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
