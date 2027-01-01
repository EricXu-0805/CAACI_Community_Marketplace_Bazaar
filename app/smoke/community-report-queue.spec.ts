import { test, expect, type Locator, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { text } from './community-topic-fixture'
import { supabaseRefForBuild } from './supabase-ref'

/*
 * P3.6 ③ and P3.5 in the running console, on a stubbed API. The pending queue is shown in the order
 * the server gives it (longest wait first), and a wait over 24 hours and one over 48 are each painted
 * on their own surface. A topic card shows what SPEC 6.11 lists and the list read returns. Each
 * governance button asks for a reason and sends its own action.
 */
test.use({ browserName: 'webkit' })

const OWNER = '11111111-1111-4111-8111-111111111111'
const TOKEN_ID = '22222222-2222-4222-8222-222222222222'
const AUTHOR = '55555555-5555-4555-8555-555555555555'
const TIME = '2026-11-18T12:00:00Z'
const HOUR = 3_600_000
const REASON = 'Synthetic reason for this test'
const THUMB = `https://${supabaseRefForBuild()}.supabase.co/storage/v1/object/public/post-images/posts/${AUTHOR}/first.png`
const uuid = (n: number) => '00000000-0000-4000-8000-000000000000'.replace(/0/g, String(n))
const iso = (ms: number) => new Date(ms).toISOString()

// One row of the pending queue: a target, since when its oldest pending report has waited, when its
// newest report came in and how many there are.
const waiting = (n: number, reason: string, since: number, newest: number, reports: number): Record<string, unknown> => ({
  target_type: 'post', target_id: uuid(n), report_count: reports, pending_count: reports, reporter_count: reports,
  last_reason: reason, last_note: null, last_reporter_nickname: 'Test reporter', last_status: 'pending',
  first_created_at: iso(since), last_created_at: iso(newest), last_report_id: uuid(n + 5), oldest_pending_at: iso(since),
})

const topic = (fields: Record<string, unknown>) => ({
  id: uuid(3), title: 'A synthetic topic', category: 'campus-life', content: 'Synthetic body', author_nickname: 'Test author',
  author_id: AUTHOR, status: 'active', is_pinned: false, is_official: false, is_featured: false, locked_at: null,
  like_count: 0, comment_count: 0, thumbnail: null, created_at: TIME, last_activity_at: TIME, ...fields,
})

async function openConsole(page: Page, lists: { queue?: unknown[]; topics?: (status: string | null) => unknown[] }, role: 'owner' | 'operator' = 'owner') {
  await page.addInitScript(() => { localStorage.setItem('welcomed', '1'); localStorage.setItem('lang', 'en') })
  await page.routeWebSocket(/supabase\.co/, socket => socket.close())
  await page.route('**/*.supabase.co/**', route => route.fulfill({ json: [] }))
  await page.route(THUMB, route => route.fulfill({ contentType: 'image/png', body: readFileSync(resolve('src/static/banner-safety.png')) }))
  const writes: Array<Record<string, unknown>> = []
  await page.route(url => url.pathname.startsWith('/api/'), route => {
    const request = route.request()
    if (request.method() === 'POST') {
      const body = request.postDataJSON()
      writes.push(body)
      if (body.action === 'resolve_target_reports') lists.queue = (lists.queue || []).filter(row => (row as { target_id?: string }).target_id !== body.target_id)
      return route.fulfill({ json: { ok: true, data: TOKEN_ID } })
    }
    const query = new URL(request.url()).searchParams
    const resource = query.get('resource')
    const data = resource === 'whoami' ? {
      admin_id: OWNER, token_id: TOKEN_ID, admin_name: 'Test owner', admin_email: 'owner@example.invalid', role,
      source: 'token', expires_at: null, server_now: new Date().toISOString(),
      capabilities: role === 'owner'
        ? ['apply_ban', 'resolve_target_reports', 'set_post_pinned', 'upsert_banner', 'delete_banner']
        : ['apply_ban', 'takedown_content'],
    }
      : resource === 'stats' ? { active_suspensions: 0, pending_reports: (lists.queue || []).length, pending_appeals: 0, shadow_banned: 0, oldest_pending_hours: null }
      : resource === 'report_queue' ? (lists.queue || [])
      : resource === 'community_posts' ? (lists.topics ? lists.topics(query.get('status')) : [])
      : []
    return route.fulfill({ json: { data } })
  })
  await page.goto('/#/pages/admin/index')
  await page.getByRole('textbox', { name: 'Enter personal admin token' }).fill(`iam_admin_${'a'.repeat(43)}`)
  await page.getByRole('button', { name: 'Unlock', exact: true }).click()
  await expect(page.getByRole('tab', { name: text('admin.tabReports'), exact: true })).toBeVisible()
  return writes
}

const reportCards = (page: Page) => page.locator('.card:has(.pill-count)')
const paint = (target: Locator) => target.evaluate(el => getComputedStyle(el).backgroundColor)

test('the pending queue keeps the order it is given and paints a wait over 24 hours and one over 48', async ({ page }) => {
  const now = Date.now()
  // Longest wait first, as the server sorts it. Neither the newest report nor the number of reports
  // gives this order, so a console that sorted the rows again would show another one.
  await openConsole(page, { queue: [
    waiting(1, 'Sixty hours', now - 60 * HOUR, now - 2 * HOUR, 1),
    waiting(2, 'Thirty hours', now - 30 * HOUR, now - 29 * HOUR, 3),
    waiting(3, 'One hour', now - HOUR, now - HOUR, 2),
  ] })
  await expect(reportCards(page).locator('.card-title')).toHaveText(['Sixty hours', 'Thirty hours', 'One hour'].map(reason => `${text('admin.kind.post')} \u00b7 ${reason}`))

  const card = (reason: string) => reportCards(page).filter({ hasText: reason })
  // What each surface token paints where the cards are, read from the page itself.
  const surface = (token: string) => card('One hour').evaluate((el, name) => {
    const probe = el.parentElement!.appendChild(document.createElement('div'))
    probe.style.backgroundColor = `var(${name})`
    const colour = getComputedStyle(probe).backgroundColor
    probe.remove()
    return colour
  }, token)
  const danger = await surface('--danger-soft')
  const warning = await surface('--warning-soft')
  expect(new Set([danger, warning, await paint(card('One hour'))]).size).toBe(3)
  await expect.poll(() => paint(card('Sixty hours'))).toBe(danger)
  await expect.poll(() => paint(card('Thirty hours'))).toBe(warning)
  await expect(card('Sixty hours').locator('.pill-wait')).toHaveText(text('admin.waitOver48'))
  await expect(card('Thirty hours').locator('.pill-wait')).toHaveText(text('admin.waitOver24'))
  await expect(card('One hour').locator('.pill-wait')).toHaveCount(0)

  // Settling one target reads the queue again: the rest keep their order and their marks.
  await card('Thirty hours').getByRole('button', { name: 'Resolve all', exact: true }).click()
  await page.locator('.uni-modal__btn_primary').click()
  await expect(reportCards(page).locator('.card-title')).toHaveText(['Sixty hours', 'One hour'].map(reason => `${text('admin.kind.post')} \u00b7 ${reason}`))
  await expect.poll(() => paint(card('Sixty hours'))).toBe(danger)
  await expect(card('One hour').locator('.pill-wait')).toHaveCount(0)
})

test('a queue row that does not say since when its target has waited is refused, not shown unmarked', async ({ page }) => {
  const row = waiting(1, 'Sixty hours', Date.now() - 60 * HOUR, Date.now() - 60 * HOUR, 1)
  delete row.oldest_pending_at
  await openConsole(page, { queue: [row] })
  await expect(page.locator('.admin-read-error')).toHaveCount(1)
  await expect(reportCards(page)).toHaveCount(0)
  await expect(page.getByText(text('admin.emptyReports'), { exact: true })).toHaveCount(0)
})

test('a topic card shows its board and author, the start of its body and its first image', async ({ page }, testInfo) => {
  // The list read cuts the body at 200 characters.
  const body = 'A sentence of the body. '.repeat(9).slice(0, 200).trim()
  const long = topic({ id: uuid(3), title: 'Where to buy winter boots', content: body, thumbnail: THUMB })
  const short = topic({ id: uuid(4), title: null, category: null, content: 'A short update' })
  await openConsole(page, { topics: status => (status === 'hidden' ? [] : [long, short]) })
  await page.getByRole('tab', { name: text('admin.tabTopics'), exact: true }).click()

  const card = page.locator(`.card[data-topic-id="${long.id}"]`)
  await expect(card.locator('.card-title')).toHaveText('Where to buy winter boots')
  await expect(card.locator('.card-head + .card-meta')).toContainText(`${text('plaza.category.campus-life')} · Test author`)
  await expect(card.locator('.topic-excerpt')).toHaveText(body)
  // <image> paints through a child div's background on H5.
  await expect.poll(() => card.locator('.topic-body .banner-thumb > div').evaluate(el => getComputedStyle(el).backgroundImage))
    .toContain(`/posts/${AUTHOR}/first.png`)
  await card.screenshot({ path: testInfo.outputPath('admin-topic-card.png'), animations: 'disabled' })

  // An update has no title, so its line is already the start of its body: a short one is not printed twice.
  const update = page.locator(`.card[data-topic-id="${short.id}"]`)
  await expect(update.locator('.card-title')).toHaveText('A short update')
  await expect(update.locator('.topic-body')).toHaveCount(0)
})

test('each governance button asks for a reason and sends its own action', async ({ page }) => {
  const official = topic({ id: uuid(3), title: 'Read this first', is_official: true })
  const hidden = topic({ id: uuid(4), title: 'Taken down', status: 'hidden' })
  const writes = await openConsole(page, { topics: status => (status === 'hidden' ? [hidden] : [official]) })
  await page.getByRole('tab', { name: text('admin.tabTopics'), exact: true }).click()

  const govern = async (card: Locator, label: string, board?: string) => {
    const sent = writes.length
    const button = card.getByRole('button', { name: label, exact: true })
    // The card's buttons are off while the last action and the list reload after it are under way.
    await expect(button).toHaveAttribute('aria-disabled', 'false')
    await button.click()
    if (board) await page.locator('.uni-actionsheet__cell').filter({ hasText: board }).click()
    const dialog = page.getByRole('dialog', { name: label })
    if (sent === 0) {
      // Without a reason nothing is sent and the question stays open.
      await dialog.locator('.reason-confirm').click()
      await expect(dialog).toBeVisible()
      expect(writes).toHaveLength(0)
    }
    await page.locator('#admin-reason-input textarea').fill(REASON)
    await dialog.locator('.reason-confirm').click()
    await expect.poll(() => writes.length).toBe(sent + 1)
    await expect(dialog).toHaveCount(0)
  }

  const card = page.locator(`.card[data-topic-id="${official.id}"]`)
  await govern(card, text('admin.lockReplies'))
  await govern(card, text('admin.unsetOfficial'))
  await govern(card, text('admin.feature'))
  await govern(card, text('admin.changeBoard'), text('plaza.category.settling-market'))
  await page.getByRole('button', { name: text('admin.topicsHidden'), exact: true }).click()
  await govern(page.locator(`.card[data-topic-id="${hidden.id}"]`), text('admin.restoreContent'))

  expect(writes).toMatchObject([
    { action: 'set_post_locked', post_id: official.id, locked: true, reason: REASON },
    { action: 'set_post_official', post_id: official.id, official: false, reason: REASON },
    { action: 'set_post_featured', post_id: official.id, featured: true, reason: REASON },
    { action: 'set_post_category', post_id: official.id, category: 'settling-market', reason: REASON },
    { action: 'restore_content', target_type: 'post', target_id: hidden.id, reason: REASON },
  ])
})

test('an operator removes a topic and bans the author of another from the Topics tab', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const first = topic({ id: uuid(3), title: 'A topic to remove' })
  const second = topic({ id: uuid(4), title: 'A topic whose author is banned' })
  const official = topic({ id: uuid(6), title: 'Read this first', is_official: true })
  let writes: Array<Record<string, unknown>> = []
  const removed = () => writes.filter(write => write.action === 'takedown_content').map(write => write.target_id)
  writes = await openConsole(page, {
    topics: status => [first, second, official]
      .filter(row => removed().includes(row.id) === (status === 'hidden'))
      .map(row => (status === 'hidden' ? { ...row, status: 'hidden' } : row)),
  }, 'operator')
  await page.getByRole('tab', { name: text('admin.tabTopics'), exact: true }).click()

  const firstCard = page.locator(`.card[data-topic-id="${first.id}"]`)
  const remove = firstCard.getByRole('button', { name: text('admin.takedownContent'), exact: true })
  const ban = firstCard.getByRole('button', { name: text('admin.banAuthor'), exact: true })
  for (const button of [remove, ban]) {
    await expect(button).toBeVisible()
    expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(44)
  }
  await expect(page.locator(`.card[data-topic-id="${official.id}"]`).getByRole('button', { name: text('admin.takedownContent'), exact: true })).toBeVisible()

  await remove.click()
  const removal = page.getByRole('dialog', { name: text('admin.takedownConfirmTitle') })
  await expect(removal.locator('.reason-impact')).toBeVisible()
  expect(await removal.locator('.reason-impact').evaluate(element => (element as HTMLElement).innerText)).toMatch(/^A topic to remove\n/)
  await page.locator('#admin-reason-input textarea').fill(REASON)
  await removal.locator('.reason-confirm').click()
  await expect.poll(() => writes.length).toBe(1)
  await expect(removal).toHaveCount(0)
  expect(writes).toMatchObject([{ action: 'takedown_content', target_type: 'post', target_id: first.id, reason: REASON }])
  await expect(firstCard).toHaveCount(0)
  await page.getByRole('button', { name: text('admin.topicsHidden'), exact: true }).click()
  await expect(page.locator(`.card[data-topic-id="${first.id}"]`)).toBeVisible()

  await page.getByRole('button', { name: text('admin.topicsVisible'), exact: true }).click()
  await page.locator(`.card[data-topic-id="${second.id}"]`).getByRole('button', { name: text('admin.banAuthor'), exact: true }).click()
  await page.locator('.uni-actionsheet__cell').filter({ hasText: text('admin.banL3') }).click()
  const banDialog = page.getByRole('dialog', { name: text('admin.banConfirmTitle') })
  await expect(banDialog).toBeVisible()
  await page.locator('#admin-reason-input textarea').fill(REASON)
  await banDialog.locator('.reason-confirm').click()
  await expect.poll(() => writes.length).toBe(2)
  await expect(banDialog).toHaveCount(0)
  expect(writes[1]).toMatchObject({ action: 'apply_ban', target_id: AUTHOR, level: 3, reason: REASON })
  expect(removed()).toEqual([first.id])
})

test('a topic somebody else has just removed says so and leaves the list', async ({ page }) => {
  const gone = topic({ id: uuid(3), title: 'A topic somebody else removes' })
  const kept = topic({ id: uuid(4), title: 'A topic that stays' })
  let removed = false
  await openConsole(page, { topics: () => (removed ? [kept] : [gone, kept]) }, 'operator')
  await page.getByRole('tab', { name: text('admin.tabTopics'), exact: true }).click()
  const card = page.locator(`.card[data-topic-id="${gone.id}"]`)
  await expect(card).toBeVisible()
  const seen: string[] = []
  await page.route(url => url.pathname.startsWith('/api/'), route => {
    const request = route.request()
    if (request.method() !== 'POST') {
      seen.push(new URL(request.url()).searchParams.get('resource') || '')
      return route.fallback()
    }
    seen.push(request.postDataJSON().action)
    removed = true
    return route.fulfill({ status: 404, json: { error: 'admin_mutation_not_found' } })
  })
  await card.getByRole('button', { name: text('admin.takedownContent'), exact: true }).click()
  await page.locator('#admin-reason-input textarea').fill(REASON)
  await page.locator('.reason-confirm').click()
  await expect(page.locator('uni-toast')).toContainText(text('admin.toastContentGone'))
  await expect(card).toHaveCount(0)
  await expect(page.locator(`.card[data-topic-id="${kept.id}"]`)).toBeVisible()
  // One write and one new read each of the list and its count (item 4), also after a moment in which another could have gone out.
  const expected = ['takedown_content', 'community_posts', 'stats'].sort()
  await expect.poll(() => seen.length).toBe(expected.length)
  await page.waitForTimeout(300)
  expect([...seen].sort()).toEqual(expected)
})

for (const role of ['operator', 'owner'] as const) {
  test(`a hidden topic offers only restoring it and an official one no ban, for the ${role}`, async ({ page }) => {
    const official = topic({ id: uuid(3), title: 'Read this first', is_official: true })
    const hidden = topic({ id: uuid(4), title: 'Taken down', status: 'hidden' })
    await openConsole(page, { topics: status => (status === 'hidden' ? [hidden] : [official]) }, role)
    await page.getByRole('tab', { name: text('admin.tabTopics'), exact: true }).click()
    const officialCard = page.locator(`.card[data-topic-id="${official.id}"]`)
    await expect(officialCard.getByRole('button', { name: text('admin.lockReplies'), exact: true })).toBeVisible()
    await expect(officialCard.getByRole('button', { name: text('admin.banAuthor'), exact: true })).toHaveCount(0)
    await page.getByRole('button', { name: text('admin.topicsHidden'), exact: true }).click()
    const actions = page.locator(`.card[data-topic-id="${hidden.id}"] .card-actions .mini-btn`)
    await expect(actions).toHaveText([text('admin.restoreContent')])
  })
}

test.describe('an official topic in Start here', () => {
  test('asks to take it out of Start here first and sends nothing', async ({ page }) => {
    // Every notice the page shows is kept, so one shown before or after cannot hide this one.
    await page.addInitScript(() => {
      const shown: string[] = []
      Object.assign(window, { shownToasts: shown })
      new MutationObserver(() => {
        const words = document.querySelector('.uni-simple-toast__text')?.textContent
        if (words && shown[shown.length - 1] !== words) shown.push(words)
      }).observe(document, { subtree: true, childList: true, characterData: true })
    })
    const featured = topic({ id: uuid(3), title: 'Read this first', is_official: true, is_featured: true })
    const writes = await openConsole(page, { topics: status => (status === 'hidden' ? [] : [featured]) })
    await page.getByRole('tab', { name: text('admin.tabTopics'), exact: true }).click()
    const unset = page.locator(`.card[data-topic-id="${featured.id}"]`).getByRole('button', { name: text('admin.unsetOfficial'), exact: true })
    await expect(unset).toHaveAttribute('aria-disabled', 'false')
    await unset.click()
    await expect.poll(() => page.evaluate(() => (window as unknown as { shownToasts: string[] }).shownToasts))
      .toContain(text('admin.unfeatureFirst'))
    await expect(page.getByRole('dialog', { name: text('admin.unsetOfficial') })).toHaveCount(0)
    expect(writes).toHaveLength(0)
  })
})

test.describe('a group without pending reports in the filter All', () => {
  test('says it is closed and how its latest report ended', async ({ page }) => {
    const now = Date.now()
    // The list of all groups carries no time of waiting.
    const closed = { ...waiting(1, 'Settled earlier', now - 30 * HOUR, now - 29 * HOUR, 2), pending_count: 0, last_status: 'dismissed' }
    const open = waiting(2, 'Still open', now - HOUR, now - HOUR, 1)
    for (const row of [closed, open]) delete row.oldest_pending_at
    await openConsole(page, { queue: [waiting(2, 'Still open', now - HOUR, now - HOUR, 1)] })
    await page.route(url => url.pathname.startsWith('/api/') && url.searchParams.get('resource') === 'reports_grouped',
      route => route.fulfill({ json: { data: [closed, open] } }))
    await page.getByRole('button', { name: text('admin.reportFilterAll'), exact: true }).click()
    const card = (reason: string) => reportCards(page).filter({ hasText: reason }).locator('.card-meta')
    await expect(card('Still open')).toHaveText(text('admin.reportGroupMeta')
      .replace('{pending}', '1').replace('{name}', 'Test reporter'))
    await expect(card('Settled earlier')).toHaveText(text('admin.closedMeta')
      .replace('{status}', text('admin.state.dismissed')).replace('{name}', 'Test reporter'))
  })
})

test.describe('the buttons of the reason dialog can be seen', () => {
  // A button's own background, and the WCAG contrast of its text against the first opaque
  // background behind it.
  const buttonPaint = (button: Locator) => button.evaluate(node => {
    const channels = (color: string) => (color.match(/[\d.]+/g) || []).map(Number)
    const luminance = ([r, g, b]: number[]) => [r, g, b].map(value => {
      const c = value / 255
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
    }).reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0)
    let behind: Element | null = node
    let background = [255, 255, 255]
    for (; behind; behind = behind.parentElement) {
      const [r, g, b, alpha = 1] = channels(getComputedStyle(behind).backgroundColor)
      if (alpha === 1) { background = [r, g, b]; break }
    }
    const style = getComputedStyle(node)
    const [light, dark] = [luminance(channels(style.color)), luminance(background)].sort((a, b) => b - a)
    return { own: style.backgroundColor, ratio: (light + 0.05) / (dark + 0.05) }
  })

  for (const theme of ['light', 'dark'] as const) {
    test(`the confirm and cancel buttons stand out from the dialog, ${theme}`, async ({ page }) => {
      await page.addInitScript(value => localStorage.setItem('theme_pref', value), theme)
      const official = topic({ id: uuid(3), title: 'Read this first', is_official: true })
      await openConsole(page, { topics: status => (status === 'hidden' ? [] : [official]) })
      expect(await page.evaluate(() => document.documentElement.getAttribute('data-theme'))).toBe(theme)
      await page.getByRole('tab', { name: text('admin.tabTopics'), exact: true }).click()
      await page.locator(`.card[data-topic-id="${official.id}"]`).getByRole('button', { name: text('admin.lockReplies'), exact: true }).click()
      const dialog = page.getByRole('dialog', { name: text('admin.lockReplies') })
      await expect(dialog).toBeVisible()
      for (const selector of ['.reason-cancel', '.reason-confirm']) {
        const paint = await buttonPaint(dialog.locator(selector))
        expect(paint.own, selector).not.toBe('rgba(0, 0, 0, 0)')
        expect(paint.ratio, selector).toBeGreaterThanOrEqual(4.5)
      }
    })
  }
})

test.describe('a reason stays until the request has an answer', () => {
  type Answer = { status: number; json: unknown }
  const ok: Answer = { status: 200, json: { ok: true, data: TOKEN_ID } }

  // Opens the reason dialog of admin.lockReplies. Each POST waits for the answer the test hands over,
  // in the order the POSTs came; a route added after openConsole's is asked first.
  async function openLockDialog(page: Page) {
    const official = topic({ id: uuid(3), title: 'Read this first', is_official: true })
    await openConsole(page, { topics: status => (status === 'hidden' ? [] : [official]) })
    const posts: Array<{ body: Record<string, unknown>; answer: (value: Answer) => void }> = []
    await page.route(url => url.pathname.startsWith('/api/'), async route => {
      if (route.request().method() !== 'POST') return route.fallback()
      const answered = new Promise<Answer>(resolve => posts.push({ body: route.request().postDataJSON(), answer: resolve }))
      const { status, json } = await answered
      return route.fulfill({ status, json })
    })
    await page.getByRole('tab', { name: text('admin.tabTopics'), exact: true }).click()
    await page.locator(`.card[data-topic-id="${official.id}"]`).getByRole('button', { name: text('admin.lockReplies'), exact: true }).click()
    const dialog = page.getByRole('dialog', { name: text('admin.lockReplies') })
    await expect(dialog).toBeVisible()
    return { dialog, posts, box: page.locator('#admin-reason-input textarea'), mask: page.locator('.reason-mask') }
  }
  const besideTheDialog = { position: { x: 4, y: 4 } }

  test('a refused request leaves the dialog open with its reason, and a second press sends again', async ({ page }) => {
    const { dialog, posts, box } = await openLockDialog(page)
    await box.fill(REASON)
    await dialog.locator('.reason-confirm').click()
    await expect.poll(() => posts.length).toBe(1)
    posts[0].answer({ status: 409, json: { error: 'admin_mutation_conflict' } })
    await expect(page.locator('.uni-simple-toast__text').filter({ hasText: text('admin.toastMutationConflict') })).toBeVisible()
    await expect(dialog).toBeVisible()
    await expect(box).toHaveValue(REASON)
    await expect(dialog.locator('.reason-confirm')).toHaveText(text('admin.lockReplies'))
    await dialog.locator('.reason-confirm').click()
    await expect.poll(() => posts.length).toBe(2)
    expect(posts[1].body).toMatchObject({ action: 'set_post_locked', locked: true, reason: REASON })
    posts[1].answer(ok)
    await expect(dialog).toHaveCount(0)
  })

  test('while the request is out the reason and the dialog stay, and nothing closes it', async ({ page }) => {
    const { dialog, posts, box, mask } = await openLockDialog(page)
    await box.fill(REASON)
    await dialog.locator('.reason-confirm').click()
    await expect.poll(() => posts.length).toBe(1)
    await expect(dialog.locator('.reason-confirm')).toHaveText(text('suspended.submitting'))
    await expect(dialog.locator('.reason-confirm')).toHaveAttribute('aria-disabled', 'true')
    await expect(dialog.locator('.reason-cancel')).toHaveAttribute('aria-disabled', 'true')
    // uni draws a disabled box on Safari as a read-only one.
    await expect(box).not.toBeEditable()
    await dialog.locator('.reason-cancel').click({ force: true })
    await mask.click(besideTheDialog)
    await dialog.focus()
    await page.keyboard.press('Escape')
    await dialog.locator('.reason-confirm').click({ force: true })
    await expect(dialog).toBeVisible()
    await expect(box).toHaveValue(REASON)
    expect(posts).toHaveLength(1)
    posts[0].answer(ok)
    await expect(dialog).toHaveCount(0)
  })

  test('a tap beside the dialog closes it while the box is empty', async ({ page }) => {
    const { dialog, mask } = await openLockDialog(page)
    await mask.click(besideTheDialog)
    await expect(dialog).toHaveCount(0)
  })

  test('a tap beside the dialog keeps a typed reason', async ({ page }) => {
    const { dialog, box, mask } = await openLockDialog(page)
    await box.fill(REASON)
    await mask.click(besideTheDialog)
    await expect(dialog).toBeVisible()
    await expect(box).toHaveValue(REASON)
  })

  test('a request the session no longer may send leaves no dialog behind', async ({ page }) => {
    const { dialog, posts, box } = await openLockDialog(page)
    await box.fill(REASON)
    await dialog.locator('.reason-confirm').click()
    await expect.poll(() => posts.length).toBe(1)
    posts[0].answer({ status: 401, json: { error: 'unauthorized' } })
    await expect(page.getByRole('button', { name: 'Unlock', exact: true })).toBeVisible()
    await expect(dialog).toHaveCount(0)
    await expect(page.locator('.reason-mask')).toHaveCount(0)
  })

  test('the notice of a refusal stands above the dialog that stays', async ({ page }) => {
    const { dialog, posts, box, mask } = await openLockDialog(page)
    await box.fill(REASON)
    await dialog.locator('.reason-confirm').click()
    await expect.poll(() => posts.length).toBe(1)
    posts[0].answer({ status: 409, json: { error: 'admin_mutation_conflict' } })
    const toast = page.locator('uni-toast').filter({ hasText: text('admin.toastMutationConflict') })
    await expect(toast).toBeVisible()
    await expect(dialog).toBeVisible()
    const zIndex = (shown: Locator) => shown.evaluate(node => Number(getComputedStyle(node).zIndex))
    expect(await zIndex(mask)).toBe(1200)
    expect(await zIndex(toast)).toBeGreaterThan(1200)
  })
})
