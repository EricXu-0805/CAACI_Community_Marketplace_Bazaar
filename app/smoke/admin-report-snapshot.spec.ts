import { test, expect, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import en from '../src/composables/i18n/messages/en'
import zh from '../src/composables/i18n/messages/zh'
import { supabaseRefForBuild } from './supabase-ref'

const ID = '71510000-0000-4000-8000-000000000001'
const OWNER = '71510000-0000-4000-8000-000000000002'
const TIME = '2026-12-23T00:00:00Z'
const snapshot = {
  title: '\u4e66\u684c', description: '\u6728\u5236',
  title_i18n: { zh: '\u4e66\u684c', en: 'Original desk' },
  description_i18n: { zh: '\u6728\u5236', en: 'Original wooden desk' },
}
const words: Record<string, Record<string, string>> = { en, zh }
const PHOTO = (n: number) => `https://${supabaseRefForBuild()}.supabase.co/storage/v1/object/public/post-images/posts/${OWNER}/${n}.png`
const LAST = 'Here is the closing sentence of the long reported topic.'
const longTopic = {
  title: 'A long synthetic topic',
  content: 'A sentence of the reported topic. '.repeat(16) + LAST,
  images: [1, 2, 3, 4].map(PHOTO),
}

async function fixture(page: Page, stored: unknown = snapshot, kind = 'item', lang = 'en', report: Record<string, unknown> = {}) {
  await page.addInitScript(language => {
    localStorage.setItem('welcomed', '1')
    localStorage.setItem('lang', language)
  }, lang)
  await page.routeWebSocket(/supabase\.co/, socket => socket.close())
  await page.route('**/*.supabase.co/**', route => route.fulfill({ json: [] }))
  await page.route('**/storage/v1/object/public/post-images/**', route => route.fulfill({
    contentType: 'image/png', body: readFileSync(resolve('src/static/banner-safety.png')),
  }))
  const writes: Array<Record<string, unknown>> = []
  await page.route(url => url.pathname.startsWith('/api/'), async route => {
    if (route.request().method() === 'POST') {
      const body = route.request().postDataJSON()
      writes.push(body)
      // What the report says once a restored reply is back.
      if (body.action === 'restore_content' && report.target_reply) report.target_reply = { ...(report.target_reply as object), status: 'active' }
      return route.fulfill({ json: { data: { ok: true, affected: 1 } } })
    }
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
      target_snapshot: stored, ...report,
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
  await expect(page.locator('.detail-body .d-actions').first()).toBeVisible()
  return writes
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

for (const [width, height] of [[390, 844], [1280, 800]]) {
  for (const lang of ['en', 'zh']) {
    test(`a long reported topic reads to its end with its photos at ${width}px in ${lang}`, async ({ page }) => {
      expect(longTopic.content).toHaveLength(600)
      await page.setViewportSize({ width, height })
      await fixture(page, longTopic, 'post', lang)
      const detail = page.locator('.detail-body')
      await expect(detail.locator('.report-snapshot > .d-key')).toHaveText(words[lang]['admin.reportSnapshot'])
      await expect(detail.locator('[data-snapshot-field]')).toHaveCount(2)
      await expect(detail.locator('[data-snapshot-field="title"] .snapshot-original')).toHaveText(longTopic.title)
      const content = detail.locator('[data-snapshot-field="content"]')
      await expect(content.locator('.d-key')).toHaveText(words[lang]['admin.snapshotContent'])
      await expect(content.locator('.snapshot-original')).toHaveText(longTopic.content)
      const photos = detail.locator('.report-snapshot .d-thumb')
      await expect(photos).toHaveCount(4)
      await expect(photos.nth(3)).toHaveAttribute('aria-label', `${words[lang]['a11y.previewImage']} 4/4`)

      // Each in turn: the end of the stored text, the last photo, the removal button.
      // The last characters of the stored text are what a tap there would hit.
      const lastSeen = await content.locator('.snapshot-original').evaluate(element => {
        element.scrollIntoView({ block: 'end', behavior: 'instant' })
        const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
        let node: Node | null
        let last: Text | null = null
        while ((node = walker.nextNode())) last = node as Text
        const range = document.createRange()
        range.setStart(last!, last!.length - 2)
        range.setEnd(last!, last!.length)
        const box = range.getBoundingClientRect()
        const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)
        return !!hit && element.contains(hit)
      })
      expect(lastSeen).toBe(true)
      await photos.nth(3).scrollIntoViewIfNeeded()
      await expect(photos.nth(3)).toBeInViewport()
      const removal = detail.getByRole('button', { name: words[lang]['admin.takedownContent'], exact: true })
      await removal.scrollIntoViewIfNeeded()
      await expect(removal).toBeInViewport()
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true)
    })
  }
}

test('a stored photo opens the viewer with all of them and closing it keeps the console open', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await fixture(page, longTopic, 'post')
  const photos = page.locator('.report-snapshot .d-thumb')
  await photos.nth(2).scrollIntoViewIfNeeded()
  await photos.nth(2).click()
  const viewer = page.locator('#u-a-p uni-swiper')
  await expect(viewer).toBeVisible()
  await expect(viewer.locator('uni-swiper-item')).toHaveCount(4)
  await expect.poll(() => viewer.locator('uni-swiper-item').evaluateAll(items =>
    items.findIndex(item => Math.abs(item.getBoundingClientRect().left) < 2))).toBe(2)
  await viewer.click()
  await expect(page.locator('#u-a-p uni-swiper')).toHaveCount(0)
  await expect(page.locator('.detail-sheet')).toBeVisible()
  await expect(page.locator('.detail-body .d-actions').first()).toBeVisible()
})

for (const [kind, stored] of [
  ['post', { title: null, content: 'An update without a title', images: [] }],
  ['comment', { content: 'A reported reply' }],
  ['message', { content: 'A reported message', message_type: 'text' }],
] as const) {
  test(`a reported ${kind} shows the text stored with the report`, async ({ page }) => {
    await fixture(page, stored, kind)
    await expect(page.locator('[data-snapshot-field]')).toHaveCount(1)
    await expect(page.locator('[data-snapshot-field="content"] .d-key')).toHaveText(en['admin.snapshotContent'])
    await expect(page.locator('[data-snapshot-field="content"] .snapshot-original')).toHaveText(stored.content)
    await expect(page.locator('.report-snapshot .d-thumb')).toHaveCount(0)
    await expect(page.locator('.detail-body .d-preview')).toContainText('Edited listing title')
  })
}

for (const [type, key, lang] of [['image', 'chat.photo', 'en'], ['image', 'chat.photo', 'zh'], ['video', 'chat.video', 'en']]) {
  test(`a reported ${type} message names its kind and never its stored path in ${lang}`, async ({ page }) => {
    const path = `${OWNER}/${ID}/clip.${type === 'image' ? 'jpg' : 'mp4'}`
    await fixture(page, { content: path, message_type: type }, 'message', lang, { target_preview: path })
    await expect(page.locator('[data-snapshot-field="content"] .snapshot-original')).toHaveText(words[lang][key])
    await expect(page.locator('.detail-body .d-preview')).toHaveCount(0)
    await expect(page.locator('.detail-sheet')).not.toContainText(path)
  })
}

// A report from before the content was stored has only the preview, the first 120 characters of the message.
// The path of a .webp or .webm file has one more.
const MEDIA = `items/${OWNER}/${ID}/71510000-0000-4000-8000-000000000003`
for (const ending of ['jpg', 'mp4', 'webp', 'webm']) {
  test(`an old report about a .${ending} message does not print the path of its file`, async ({ page }) => {
    const preview = `${MEDIA}.${ending}`.slice(0, 120)
    await fixture(page, null, 'message', 'en', { target_preview: preview })
    await expect(page.locator('.detail-body .d-preview')).toHaveCount(0)
    await expect(page.locator('.detail-sheet')).not.toContainText(preview)
  })
}

test('an old report about a message with more than a path in it keeps its preview', async ({ page }) => {
  const words = `Is ${MEDIA}.jpg yours?`.slice(0, 120)
  await fixture(page, null, 'message', 'en', { target_preview: words })
  await expect(page.locator('.detail-body .d-preview')).toContainText(words)
})

test('the present photo stands apart only when it is not among the stored ones', async ({ page }) => {
  await fixture(page, longTopic, 'post', 'en', { target_image: PHOTO(1) })
  await expect(page.locator('.report-snapshot .d-thumb')).toHaveCount(4)
  await expect(page.locator('.detail-body .d-thumb')).toHaveCount(4)
})

test('a present photo that was not stored with the report stays shown', async ({ page }) => {
  await fixture(page, longTopic, 'post', 'en', { target_image: PHOTO(5) })
  await expect(page.locator('.report-snapshot .d-thumb')).toHaveCount(4)
  await expect(page.locator('.detail-body .d-thumb')).toHaveCount(5)
})

test.describe('a reported reply opens its topic', () => {
  const TOPIC = '71510000-0000-4000-8000-000000000003'
  const REPLY_AT = '2026-12-22T08:30:00.123456+00:00'
  const stored = { content: 'A reported reply' }
  const address = async (page: Page) => {
    const hash = new URL(page.url()).hash
    const query = new URLSearchParams(hash.split('?')[1] || '')
    return { path: hash.split('?')[0], id: query.get('id'), replyAt: query.get('reply_at') }
  }

  for (const lang of ['en', 'zh']) {
    test(`an active reply opens the topic at that reply in ${lang}`, async ({ page }) => {
      await fixture(page, stored, 'comment', lang, { target_reply: { post_id: TOPIC, created_at: REPLY_AT, status: 'active' } })
      await page.locator('.detail-body').getByRole('button', { name: words[lang]['admin.openTarget'], exact: true }).click()
      await expect.poll(() => address(page)).toEqual({ path: '#/pages/post/index', id: TOPIC, replyAt: REPLY_AT })
    })
  }

  test('a hidden reply opens its topic without a place in it', async ({ page }) => {
    await fixture(page, stored, 'comment', 'en', { target_reply: { post_id: TOPIC, created_at: REPLY_AT, status: 'hidden' } })
    await page.locator('.detail-body').getByRole('button', { name: en['admin.openTarget'], exact: true }).click()
    await expect.poll(() => address(page)).toEqual({ path: '#/pages/post/index', id: TOPIC, replyAt: null })
  })

  test('a reply that could not be found offers no way to open it', async ({ page }) => {
    await fixture(page, stored, 'comment', 'en', { target_reply: null })
    await expect(page.locator('.detail-body').getByRole('button', { name: en['admin.openAuthorProfile'], exact: true })).toBeVisible()
    await expect(page.locator('.detail-body').getByRole('button', { name: en['admin.openTarget'], exact: true })).toHaveCount(0)
  })
})

test('a reported reply names its kind and state in words on the card and in the detail', async ({ page }) => {
  await fixture(page, { content: 'A reported reply' }, 'comment', 'zh')
  const card = page.locator('.card:has(.pill-count)')
  const detail = page.locator('.detail-body')
  await expect(card.locator('.card-title')).toHaveText(`${zh['admin.kind.comment']} \u00b7 other`)
  await expect(detail).toContainText(zh['admin.kind.comment'])
  await expect(detail).toContainText(zh['admin.state.pending'])
  for (const shown of [card, detail]) {
    await expect(shown).not.toContainText('comment')
    await expect(shown).not.toContainText('pending')
  }
})

test.describe('a hidden reply can be shown again from its report', () => {
  const POST = '71510000-0000-4000-8000-000000000003'
  const button = (page: Page, key: string) => page.locator('.detail-body').getByRole('button', { name: en[key], exact: true })

  test('a hidden reply offers restoring it with a reason, and then its removal again', async ({ page }) => {
    const writes = await fixture(page, { content: 'A reported reply' }, 'comment', 'en', {
      target_reply: { post_id: POST, created_at: TIME, status: 'hidden' },
    })
    await expect(button(page, 'admin.restoreContent')).toBeVisible()
    await expect(button(page, 'admin.takedownContent')).toHaveCount(0)
    await button(page, 'admin.restoreContent').click()
    await page.locator('#admin-reason-input textarea').fill('Reviewed again')
    await page.locator('.reason-confirm').click()
    await expect(button(page, 'admin.takedownContent')).toBeVisible()
    await expect(button(page, 'admin.restoreContent')).toHaveCount(0)
    expect(writes).toEqual([{ action: 'restore_content', target_type: 'comment', target_id: ID, reason: 'Reviewed again' }])
  })

  test('a listing offers no restoring', async ({ page }) => {
    await fixture(page, snapshot, 'item')
    await expect(button(page, 'admin.takedownContent')).toBeVisible()
    await expect(button(page, 'admin.restoreContent')).toHaveCount(0)
  })
})

test.describe('after a reply is shown again its report keeps the focus', () => {
  const button = (page: Page, key: string) => page.locator('.detail-body').getByRole('button', { name: en[key], exact: true })

  test('the focus is inside the panel and Escape closes it', async ({ page }) => {
    await fixture(page, { content: 'A reported reply' }, 'comment', 'en', {
      target_reply: { post_id: '71510000-0000-4000-8000-000000000003', created_at: TIME, status: 'hidden' },
    })
    await button(page, 'admin.restoreContent').click()
    await page.locator('#admin-reason-input textarea').fill('Reviewed again')
    await page.locator('.reason-confirm').click()
    await expect(page.locator('.reason-mask')).toHaveCount(0)
    await expect(button(page, 'admin.takedownContent')).toBeVisible()
    expect(await page.evaluate(() => !!document.activeElement?.closest('.detail-sheet'))).toBe(true)
    await page.keyboard.press('Escape')
    await expect(page.locator('.detail-sheet')).toHaveCount(0)
  })
})

test.describe('the report panel keeps focus after a refresh error', () => {
  for (const [action, key, status] of [
    ['restore_content', 'admin.restoreContent', 'hidden'],
    ['takedown_content', 'admin.takedownContent', 'active'],
  ] as const) {
    test(`${action} keeps keyboard access to the panel`, async ({ page }) => {
      const writes = await fixture(page, { content: 'A reported reply' }, 'comment', 'en', {
        target_reply: { post_id: '71510000-0000-4000-8000-000000000003', created_at: TIME, status },
      })
      await page.route(url => url.pathname.startsWith('/api/'), route => {
        const request = route.request()
        if (request.method() === 'GET' && new URL(request.url()).searchParams.get('resource') === 'report') {
          return route.fulfill({ status: 503, json: { error: 'unavailable' } })
        }
        return route.fallback()
      })
      await page.locator('.detail-body').getByRole('button', { name: en[key], exact: true }).click()
      await page.locator('#admin-reason-input textarea').fill('Reviewed evidence')
      await page.locator('.reason-confirm').click()
      await expect(page.locator('.reason-mask')).toHaveCount(0)
      await expect(page.locator('.detail-error')).toBeVisible()
      expect(writes).toEqual([{ action, target_type: 'comment', target_id: ID, reason: 'Reviewed evidence' }])
      await expect.poll(() => page.evaluate(() =>
        !!document.activeElement?.closest('.detail-sheet'))).toBe(true)
      await page.keyboard.press('Escape')
      await expect(page.locator('.detail-sheet')).toHaveCount(0)
    })
  }
})
