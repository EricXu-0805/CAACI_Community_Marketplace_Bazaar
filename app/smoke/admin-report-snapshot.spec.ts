import { test, expect, type Page } from '@playwright/test'

const ID = '71510000-0000-4000-8000-000000000001'
const OWNER = '71510000-0000-4000-8000-000000000002'
const TIME = '2026-12-23T00:00:00Z'
const snapshot = {
  title: '\u4e66\u684c', description: '\u6728\u5236',
  title_i18n: { zh: '\u4e66\u684c', en: 'Original desk' },
  description_i18n: { zh: '\u6728\u5236', en: 'Original wooden desk' },
}

async function fixture(page: Page, stored: unknown = snapshot, kind = 'item', lang = 'en') {
  await page.addInitScript(language => {
    localStorage.setItem('welcomed', '1')
    localStorage.setItem('lang', language)
  }, lang)
  await page.routeWebSocket(/supabase\.co/, socket => socket.close())
  await page.route('**/*.supabase.co/**', route => route.fulfill({ json: [] }))
  await page.route(url => url.pathname.startsWith('/api/'), async route => {
    const resource = new URL(route.request().url()).searchParams.get('resource')
    let data: unknown = []
    if (resource === 'whoami') data = {
      admin_id: OWNER, token_id: OWNER, admin_name: 'Moderator', admin_email: 'moderator@example.test',
      role: 'operator', source: 'token', expires_at: null, server_now: new Date().toISOString(),
      capabilities: ['apply_ban', 'lift_suspension', 'decide_appeal', 'update_report_status', 'resolve_target_reports', 'takedown_content'],
    }
    if (resource === 'stats') data = {
      active_suspensions: 0, pending_reports: 1, pending_appeals: 0,
      shadow_banned: 0, oldest_pending_hours: 1,
    }
    if (resource === 'report_queue' || resource === 'reports_grouped') data = [{
      target_type: kind, target_id: ID, report_count: 1, pending_count: 1, reporter_count: 1,
      last_reason: 'other', last_note: null, last_reporter_nickname: 'Reporter', last_status: 'pending',
      first_created_at: TIME, last_created_at: TIME, last_report_id: ID,
      ...(resource === 'report_queue' ? { oldest_pending_at: TIME } : {}),
    }]
    if (resource === 'report') data = {
      id: ID, target_type: kind, target_id: ID, target_user_id: OWNER, target_user_nickname: 'Author',
      target_preview: 'Edited listing title', reporter_nickname: 'Reporter', reporter_email: null,
      reason: 'other', note: null, status: 'pending', created_at: TIME,
      ...(kind === 'item' ? { target_snapshot: stored } : {}),
    }
    if (resource === 'target_reports') data = [{
      id: ID, reporter_nickname: 'Reporter', reason: 'other', note: null,
      status: 'pending', created_at: TIME, total_count: 1,
    }]
    await route.fulfill({ json: { data } })
  })
  await page.goto('/#/pages/admin/index')
  await page.locator('.gate-input input').fill(`iam_admin_${'a'.repeat(43)}`)
  await page.locator('.gate-btn').click()
  await expect(page.locator('.card:has(.pill-count)')).toHaveCount(1)
  await page.locator('.card:has(.pill-count) .card-actions .mini-btn').first().click()
  await expect(page.locator('.detail-body .d-actions')).toBeVisible()
}

for (const width of [1280, 390]) {
  for (const lang of ['en', 'zh']) {
    test(`reported listing preview and stored text appear together at ${width}px in ${lang}`, async ({ page }, testInfo) => {
      await page.setViewportSize({ width, height: 844 })
      await fixture(page, snapshot, 'item', lang)
      const detail = page.locator('.detail-body')
      const title = detail.locator('[data-snapshot-field="title"]')
      const description = detail.locator('[data-snapshot-field="description"]')
      await expect(title.locator('.snapshot-original')).toHaveText(snapshot.title)
      await expect(description.locator('.snapshot-original')).toHaveText(snapshot.description)
      await expect(title.locator('.snapshot-translation')).toHaveCount(1)
      await expect(title.locator('.snapshot-translation')).toHaveAttribute('data-language', 'en')
      await expect(title.locator('.snapshot-translation')).toContainText(snapshot.title_i18n.en)
      await expect(description.locator('.snapshot-translation')).toHaveCount(1)
      await expect(description.locator('.snapshot-translation')).toContainText(snapshot.description_i18n.en)
      await expect(detail.locator('.d-preview')).toContainText('Edited listing title')
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true)
      if (!process.env.GITHUB_ACTIONS) {
        await page.screenshot({ path: testInfo.outputPath('snapshot.png'), fullPage: true })
      }
    })
  }
}

test('legacy reports without maps keep their preview and stored originals', async ({ page }) => {
  await fixture(page, { title: 'Original title', description: 'Original description' })
  await expect(page.locator('[data-snapshot-field="title"] .snapshot-original')).toHaveText('Original title')
  await expect(page.locator('[data-snapshot-field="description"] .snapshot-original')).toHaveText('Original description')
  await expect(page.locator('.snapshot-translation')).toHaveCount(0)
  await expect(page.locator('.detail-body .d-preview')).toContainText('Edited listing title')
})

test('null listing maps retain the stored original lines', async ({ page }) => {
  await fixture(page, { title: 'Original title', description: '', title_i18n: null, description_i18n: null })
  await expect(page.locator('[data-snapshot-field="title"] .snapshot-original')).toHaveText('Original title')
  await expect(page.locator('[data-snapshot-field="description"] .snapshot-original')).toHaveText('')
  await expect(page.locator('.snapshot-translation')).toHaveCount(0)
})

for (const name of ['title', 'description']) {
  test(`a snapshot with only the ${name} map displays only those translations`, async ({ page }) => {
    await fixture(page, {
      title: 'Original title', description: 'Original description',
      [`${name}_i18n`]: { zh: 'Translated text' },
    })
    await expect(page.locator('[data-snapshot-field="title"] .snapshot-original')).toHaveText('Original title')
    await expect(page.locator('[data-snapshot-field="description"] .snapshot-original')).toHaveText('Original description')
    await expect(page.locator('.snapshot-translation')).toHaveCount(1)
    await expect(page.locator(`[data-snapshot-field="${name}"] .snapshot-translation`)).toContainText('Translated text')
  })
}

test('a translation equal to the current listing but different from the snapshot remains visible', async ({ page }) => {
  await fixture(page, {
    title: 'Original title', description: 'Original description',
    title_i18n: { en: 'Original title', zh: 'Edited listing title', ja: 'Third title' },
    description_i18n: { en: 'Original description', zh: 'Translated description' },
  })
  await expect(page.locator('[data-snapshot-field="title"] .snapshot-translation')).toHaveCount(2)
  await expect(page.locator('[data-snapshot-field="title"] [data-language="zh"]')).toContainText('Edited listing title')
  await expect(page.locator('[data-snapshot-field="title"] [data-language="ja"]')).toContainText('Third title')
})

for (const kind of ['post', 'comment', 'message', 'user']) {
  test(`${kind} report details retain the existing preview`, async ({ page }) => {
    await fixture(page, null, kind)
    await expect(page.locator('.detail-body .d-preview')).toContainText('Edited listing title')
    await expect(page.locator('[data-snapshot-field]')).toHaveCount(0)
  })
}
