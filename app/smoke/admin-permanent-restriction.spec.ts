import { test, expect, type Page } from '@playwright/test'
import en from '../src/composables/i18n/messages/en'

/*
 * D-69 U1: a permanent (L5) restriction ends at PostgreSQL's `infinity`, and
 * the console meets that value wherever a restriction end or a
 * `suspended_until` arrives. The API is answered from the rows below, in
 * exactly the shape the console accepts. What is checked is that each list is
 * read instead of rejected, that the end is shown as permanent and the
 * restriction as still active, and that one lift can be sent for it.
 */
const TOKEN = `iam_admin_${'a'.repeat(43)}`
const copy = en as Record<string, string>
const ADMIN = '11111111-1111-4111-8111-111111111111'
const MEMBER = '22222222-2222-4222-8222-222222222222'
const RESTRICTION = '33333333-3333-4333-8333-333333333333'
const AT = '2026-12-01T12:00:00Z'

type Row = Record<string, unknown>
const restriction = (extra: Row = {}): Row => ({
  id: RESTRICTION, profile_id: MEMBER, profile_nickname: 'Synthetic member', profile_avatar_url: null,
  level: 5, reason: 'Synthetic reason', category: 'admin', started_at: AT, ends_at: 'infinity', lifted_at: null,
  appeal_note: null, has_appeal: false, created_at: AT, issued_by: ADMIN, issued_by_nickname: 'Test administrator',
  lifted_by: null, lifted_by_nickname: null,
  ...extra,
})
const APPEAL: Row = {
  id: RESTRICTION, profile_id: MEMBER, profile_nickname: 'Synthetic member', profile_avatar_url: null,
  level: 5, reason: 'Synthetic reason', ends_at: 'infinity', appeal_note: 'Synthetic appeal', appeal_submitted_at: AT,
  created_at: AT, issued_by: ADMIN, issued_by_nickname: 'Test administrator', lifted_at: null, lifted_by: null,
  lifted_by_nickname: null, review_status: 'pending', reviewed_at: null,
}
const DETAIL: Row = {
  id: RESTRICTION, profile_id: MEMBER, profile_nickname: 'Synthetic member', profile_avatar_url: null,
  profile_email: 'synthetic@example.invalid', profile_trust_score: 0, profile_warning_count: 3,
  level: 5, reason: 'Synthetic reason', category: 'admin', started_at: AT, ends_at: 'infinity', lifted_at: null,
  lifted_by: null, lifted_by_nickname: null, lift_reason: null, appeal_note: null,
  issued_by: ADMIN, issued_by_nickname: 'Test administrator', created_at: AT,
}
const FLAGGED: Row = {
  profile_id: MEMBER, nickname: 'Synthetic member', avatar_url: null, trust_score: 0, warning_count: 3,
  shadow_banned: false, suspension_level: 5, suspended_until: 'infinity',
}
const FOUND: Row = {
  id: MEMBER, nickname: 'Synthetic member', email: 'synthetic@example.invalid', avatar_url: null, trust_score: 0,
  warning_count: 3, suspension_level: 5, suspended_until: 'infinity', shadow_banned: false, created_at: AT,
}

// refused: the code a write is answered with, once somebody else's write has landed instead.
interface Api { answers: Record<string, unknown>; writes: Row[]; reads: string[]; refused?: string }

async function unlock(page: Page, answers: Record<string, unknown>): Promise<Api> {
  const api: Api = { answers, writes: [], reads: [] }
  await page.addInitScript(() => {
    localStorage.setItem('welcomed', '1')
    localStorage.setItem('lang', 'en')
  })
  await page.routeWebSocket(/supabase\.co/, socket => socket.close())
  await page.route('**/*.supabase.co/**', route => route.fulfill({ contentType: 'application/json', body: '[]' }))
  await page.route(url => url.pathname.startsWith('/api/'), (route) => {
    const request = route.request()
    const answer = (body: unknown) => route.fulfill({ contentType: 'application/json', body: JSON.stringify(body) })
    if (request.method() === 'POST') {
      const body = request.postDataJSON() as Row
      api.writes.push(body)
      // What the lists say once the write has landed: the restriction is lifted, the appeal is decided.
      if (body.action === 'lift_suspension') {
        api.answers.suspensions = [restriction({ lifted_at: AT, lifted_by: ADMIN, lifted_by_nickname: 'Test administrator' })]
      }
      if (body.action === 'decide_appeal') api.answers.appeals = []
      if (api.refused) return route.fulfill({ status: 404, contentType: 'application/json', body: JSON.stringify({ error: api.refused }) })
      return answer({ success: true })
    }
    const resource = new URL(request.url()).searchParams.get('resource') || ''
    api.reads.push(resource)
    if (resource === 'whoami') {
      return answer({ data: {
        admin_id: ADMIN, token_id: '44444444-4444-4444-8444-444444444444',
        admin_name: 'Test administrator', admin_email: 'administrator@example.invalid', role: 'operator', source: 'token',
        expires_at: null, server_now: new Date().toISOString(),
        capabilities: ['apply_ban', 'decide_appeal', 'lift_suspension', 'resolve_target_reports', 'takedown_content', 'update_report_status'],
      } })
    }
    if (resource === 'stats') {
      return answer({ data: { active_suspensions: 1, pending_reports: 0, pending_appeals: 0, shadow_banned: 0, oldest_pending_hours: null } })
    }
    return answer({ data: api.answers[resource] ?? [] })
  })
  await page.goto('/#/pages/admin/index')
  await page.locator('.gate-input input').fill(TOKEN)
  await page.locator('.gate-btn').click()
  return api
}
const cards = (page: Page) => page.locator('#admin-tab-panel .card')
async function confirmWithReason(page: Page, reason: string) {
  await page.locator('#admin-reason-input textarea').fill(reason)
  await page.locator('.reason-confirm').click()
}

test('the restrictions tab reads a permanent restriction as active and sends one lift for it', async ({ page }) => {
  const api = await unlock(page, { suspensions: [restriction()] })
  await page.locator('#admin-tab-suspensions').click()
  await expect(cards(page), 'a list that holds a permanent restriction is read').toHaveCount(1)
  await expect(cards(page).locator('.pill-active')).toBeVisible()
  await expect(cards(page).locator('.pill-expired')).toHaveCount(0)
  await expect(cards(page).locator('.card-time')).toContainText(copy['admin.permanent'])
  const lift = cards(page).getByRole('button', { name: copy['admin.lift'], exact: true })
  await lift.click()
  await confirmWithReason(page, 'Synthetic lift')
  await expect(cards(page).locator('.pill-lifted')).toBeVisible()
  await expect(lift).toHaveCount(0)
  expect(api.writes).toEqual([{ action: 'lift_suspension', suspension_id: RESTRICTION, reason: 'Synthetic lift' }])
})

test('the appeals tab reads an appeal against a permanent restriction and sends one accepting lift', async ({ page }) => {
  const api = await unlock(page, { appeals: [APPEAL] })
  await page.locator('#admin-tab-appeals').click()
  await expect(cards(page), 'a list that holds a permanent restriction is read').toHaveCount(1)
  await expect(cards(page).locator('.pill-active')).toBeVisible()
  await expect(cards(page).locator('.pill-expired')).toHaveCount(0)
  await expect(cards(page).locator('.card-time')).toContainText(copy['admin.permanent'])
  // A restriction that is not over is accepted by lifting it; an expired one would only be closed.
  await cards(page).getByRole('button', { name: copy['admin.appealAccept'], exact: true }).click()
  await confirmWithReason(page, 'Synthetic acceptance')
  await expect(cards(page)).toHaveCount(0)
  expect(api.writes).toEqual([
    { action: 'decide_appeal', suspension_id: RESTRICTION, decision: 'accepted', reason: 'Synthetic acceptance' },
  ])
})

test('the restriction detail shows a permanent end as permanent and sends one lift for it', async ({ page }) => {
  // The list row ends at an instant, which the console always read, so the detail is what is under test.
  const api = await unlock(page, { suspensions: [restriction({ ends_at: '2099-06-01T15:00:00Z' })], suspension: DETAIL })
  await page.locator('#admin-tab-suspensions').click()
  await cards(page).getByRole('button', { name: copy['admin.open'], exact: true }).click()
  const sheet = page.locator('.detail-sheet')
  await expect(sheet.locator('.d-row').filter({ hasText: copy['admin.dEnds'] }))
    .toHaveText(`${copy['admin.dEnds']}${copy['admin.permanent']}`)
  await sheet.getByRole('button', { name: copy['admin.lift'], exact: true }).click()
  await confirmWithReason(page, 'Synthetic lift')
  await expect(sheet).toHaveCount(0)
  await expect(cards(page).locator('.pill-lifted')).toBeVisible()
  expect(api.writes).toEqual([{ action: 'lift_suspension', suspension_id: RESTRICTION, reason: 'Synthetic lift' }])
})

test('the flagged tab reads a member whose restriction is permanent', async ({ page }) => {
  await unlock(page, { warnings: [FLAGGED] })
  await page.locator('#admin-tab-warnings').click()
  await expect(cards(page), 'a list that holds a permanent restriction is read').toHaveCount(1)
  await expect(cards(page).locator('.level-5')).toBeVisible()
})

test('user search reads a member whose restriction is permanent', async ({ page }) => {
  await unlock(page, { search_users: [FOUND] })
  await page.locator('#admin-tab-users').click()
  await page.locator('#admin-tab-panel .search-row input').fill('Synthetic')
  await page.locator('#admin-tab-panel .search-row .mini-btn').click()
  await expect(cards(page), 'a result that holds a permanent restriction is read').toHaveCount(1)
  await expect(cards(page).locator('.level-5')).toBeVisible()
})

test('an end that only resembles infinity still rejects the whole list', async ({ page }) => {
  await unlock(page, {
    suspensions: [restriction(), restriction({ id: '55555555-5555-4555-8555-555555555555', ends_at: 'Infinity-ish' })],
  })
  await page.locator('#admin-tab-suspensions').click()
  await expect(page.locator('.admin-read-error')).toBeVisible()
  await expect(cards(page)).toHaveCount(0)
})

test('a lift somebody else already made says so and reads the list and its count again', async ({ page }) => {
  const api = await unlock(page, { suspensions: [restriction()] })
  api.refused = 'admin_mutation_not_found'
  await page.locator('#admin-tab-suspensions').click()
  await expect(cards(page)).toHaveCount(1)
  const stats = () => api.reads.filter(resource => resource === 'stats').length
  const before = stats()
  await cards(page).getByRole('button', { name: copy['admin.lift'], exact: true }).click()
  await confirmWithReason(page, 'Synthetic lift')
  await expect(page.locator('.uni-simple-toast__text').filter({ hasText: copy['admin.goneMeanwhile'] })).toBeVisible()
  await expect(cards(page).locator('.pill-lifted')).toBeVisible()
  await expect(page.locator('.reason-mask')).toHaveCount(0)
  await expect.poll(stats).toBeGreaterThan(before)
  expect(api.writes).toEqual([{ action: 'lift_suspension', suspension_id: RESTRICTION, reason: 'Synthetic lift' }])
})
