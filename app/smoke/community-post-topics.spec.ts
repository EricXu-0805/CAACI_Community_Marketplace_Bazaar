import { test, expect, type Page } from '@playwright/test'
import { existsSync } from 'node:fs'
import { supabaseRefForBuild } from './supabase-ref'
import { CURRENT_CONSENT_VERSION } from '../src/legal'
import en from '../src/composables/i18n/messages/en'
import zh from '../src/composables/i18n/messages/zh'
import { readPosts, searchesPosts, withSearch } from './posts-table.mjs'
import { AUTHOR, TOPIC as OWN, announced, installTopicFixture, nextEditedAt, storeTopicEdit, topicUrl } from './community-topic-fixture'

// Mocked HTTP sessions must never reach the hosted Realtime service.
test.beforeEach(async ({ page }) => {
  await page.routeWebSocket(/\.supabase\.co(?:[:/]|$)/, socket => socket.close())
})

const REF = supabaseRefForBuild()
const UID = '11111111-1111-4111-8111-111111111111'
const GEN = 'attach-picker-generation-0001'
const PROFILE = {
  id: UID, nickname: 'Test User', avatar_url: null, tos_version: CURRENT_CONSENT_VERSION,
  suspension_level: 0, suspended_until: null, is_illini_verified: true, bio: 'hi', location: 'UIUC',
}

async function openPlazaComposer(page: Page, install: () => Promise<void>, lang: 'en' | 'zh' = 'en', options: { open?: boolean; level?: number } = {}) {
  await page.addInitScript(([ref, uid, gen, lang]) => {
    localStorage.setItem('welcomed', '1')
    localStorage.setItem('lang', lang)
    localStorage.setItem('theme_pref', 'light')
    localStorage.setItem(`sb-${ref}-auth-token`, JSON.stringify({
      tag: 'caaci-auth-value-v2', generation: gen,
      value: JSON.stringify({
        access_token: 'stub', token_type: 'bearer', expires_in: 3600,
        expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: 'r',
        user: { id: uid, email: 'a@illinois.edu', aud: 'authenticated', role: 'authenticated' },
      }),
    }))
    localStorage.setItem(`sb-${ref}-auth-token-auth-boundary-v2`, JSON.stringify({
      v: 2, mode: 'allowed', generation: gen,
    }))
  }, [REF, UID, GEN, lang] as const)

  await page.route('**/*.supabase.co/**', async route => {
    const profile = options.level === undefined ? PROFILE : {
      ...PROFILE, suspension_level: options.level,
      suspended_until: options.level === 5 ? 'infinity' : '2100-12-03T12:34:56Z',
    }
    const body = route.request().url().includes('/rpc/get_my_profile') ? profile : []
    await route.fulfill({
      status: 200, contentType: 'application/json',
      headers: { 'content-range': '0-0/1' }, body: JSON.stringify(body),
    })
  })

  await install()
  await page.goto('/#/pages/plaza/index?view=all', { waitUntil: 'networkidle' })
  if (options.level !== undefined && options.level >= 2) return
  await expect(page.locator('[data-test=region-switcher]')).toHaveCount(0)
  await expect(page.locator('[data-test=region-label]').first()).toHaveText(/^(Champaign-Urbana|香槟)$/)
  if (options.open === false) return
  await page.getByRole('button', { name: lang === 'zh' ? '发话题' : 'New topic', exact: true }).filter({ visible: true }).click({ timeout: 15_000 })
  await expect(page.locator('.comp-attach-btn').first()).toBeVisible({ timeout: 10_000 })
}


const LEGACY = { id: '22222222-2222-4222-8222-222222222222', user_id: UID, content: 'Legacy campus update', title: null, category: null,
  images: [], like_count: 0, comment_count: 0, created_at: '2026-11-01T00:00:00Z', profile: PROFILE, status: 'active' }
const TOPIC = { ...LEGACY, id: '33333333-3333-4333-8333-333333333333', title: 'Quantum study group', category: 'campus-life', content: 'Meet at the library' }

// A second tab of the same account passes the first tab's writes and posts, so both see one table.
async function fixture(page: Page, lang: 'en' | 'zh' = 'en', shared = { writes: [] as Record<string, unknown>[], posts: [{ ...TOPIC }, { ...LEGACY }] }) {
  const { writes, posts } = shared
  const searches: URL[] = []
  const behavior = { failPublish: false, failRecovery: false, persistOnFailure: true, holdPublish: null as Promise<void> | null, suspectedAd: false, loseEdit: false, holdEdit: null as Promise<void> | null, holdTopic: null as Promise<void> | null }
  await openPlazaComposer(page, async () => {
    await page.route(/\/api\/(moderate|translate)(?:\?|$)/, route => route.fulfill({ contentType: 'application/json', body: JSON.stringify({ flagged: false, categories: behavior.suspectedAd ? ['spam_ad'] : [] }) }))
    await page.route('**/rest/v1/rpc/edit_my_topic', async route => {
      const sent = route.request().postDataJSON()
      const { status, body } = storeTopicEdit(posts.find(post => post.id === sent.post_id_in)!, sent)
      await behavior.holdEdit
      return behavior.loseEdit ? route.abort('connectionreset') : route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
    })
    await page.route('**/rest/v1/posts?**', async route => {
      const request = route.request(), url = new URL(request.url())
      let body: unknown
      if (behavior.holdTopic && url.searchParams.has('id')) await behavior.holdTopic
      if (request.method() === 'POST') {
        const payload = request.postDataJSON(); writes.push(payload)
        if (posts.some(post => post.id === payload.id)) {
          return route.fulfill({ status: 409, contentType: 'application/json', body: JSON.stringify({ code: '23505', message: 'duplicate key value violates unique constraint' }) })
        }
        const post = { ...LEGACY, ...payload }
        if (!behavior.failPublish || behavior.persistOnFailure) posts.unshift(post)
        if (behavior.holdPublish) await behavior.holdPublish
        if (behavior.failPublish) return route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ message: 'response lost' }) })
        body = post
      } else if (url.searchParams.has('user_id') && behavior.failRecovery) {
        return route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ message: 'offline' }) })
      } else if (request.headers().accept?.includes('vnd.pgrst.object')) {
        body = posts.find(post => `eq.${post.id}` === url.searchParams.get('id'))
      } else if (url.searchParams.has('id')) {
        body = posts.filter(post => `eq.${post.id}` === url.searchParams.get('id'))
      } else if (searchesPosts(url.href)) {
        searches.push(url)
        body = readPosts(posts.map(post => ({ region: 'cu', ...post })), url.href)
      } else {
        body = url.searchParams.has('category') ? posts.filter(post => `eq.${post.category}` === url.searchParams.get('category')) : posts
      }
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) })
    })
  }, lang)
  return { writes, searches, behavior, posts }
}

for (const lang of ['en', 'zh'] as const) {
  test(`draft checkpoint restores board title and body after reload in ${lang}`, async ({ page }) => {
    await fixture(page, lang)
    const words = lang === 'en' ? en : zh
    await page.locator('.topic-board-options').getByRole('button', { name: words['plaza.category.campus-life'], exact: true }).click()
    await page.locator('.topic-title-input input').fill('Study group')
    await page.locator('.comp-textarea textarea').fill('Meet at the library')
    await expect(page.locator('.comp-count')).toContainText(String(2000 - 'Meet at the library'.length))
    await page.reload()
    await page.getByRole('button', { name: words['plaza.write'], exact: true }).filter({ visible: true }).click()
    await expect(page.locator('.topic-title-input input')).toHaveValue('Study group')
    await expect(page.locator('.comp-textarea textarea')).toHaveValue('Meet at the library')
    await expect(page.locator('.topic-board-options').getByRole('button', { name: words['plaza.category.campus-life'], exact: true })).toHaveAttribute('aria-pressed', 'true')
  })
}

for (const action of ['close', 'reload']) {
  test(`draft checkpoint removes an emptied draft on ${action}`, async ({ page }) => {
    await fixture(page)
    await fillRetryTopic(page)
    await page.locator('.comp-cancel').click()
    await page.getByRole('button', { name: en['plaza.draftKeep'], exact: true }).click()
    await page.getByRole('button', { name: en['plaza.write'], exact: true }).filter({ visible: true }).click()
    await page.locator('.topic-title-input input').fill('')
    await page.locator('.comp-textarea textarea').fill('')
    await expect(page.locator('.comp-count')).toContainText('2000')
    if (action === 'close') await page.locator('.comp-cancel').click()
    else await page.reload()
    await page.getByRole('button', { name: en['plaza.write'], exact: true }).filter({ visible: true }).click()
    await expect(page.locator('.topic-title-input input')).toHaveValue('')
    await expect(page.locator('.comp-textarea textarea')).toHaveValue('')
    expect(await page.evaluate(() => localStorage.getItem('plaza_composer_draft_v1'))).toBeNull()
  })
}

test('draft checkpoint checks an in-progress publication after reload', async ({ page }) => {
  const h = await fixture(page)
  await fillRetryTopic(page)
  let release!: () => void
  h.behavior.holdPublish = new Promise<void>(resolve => { release = resolve })
  const request = page.waitForRequest(request => new URL(request.url()).pathname === '/rest/v1/posts' && request.method() === 'POST', { timeout: 10_000 })
  await page.locator('.comp-submit').click()
  const postId = (await request).postDataJSON().id
  await page.reload()
  release()
  await page.getByRole('button', { name: en['plaza.write'], exact: true }).filter({ visible: true }).click()
  await expect(page).toHaveURL(new RegExp(`pages/post/index.*id=${postId}`))
  expect(h.writes).toHaveLength(1)
  expect(await page.evaluate(() => localStorage.getItem('plaza_composer_draft_v1'))).toBeNull()
})

test('draft checkpoint taken during a declined publication keeps a known result', async ({ page }) => {
  const h = await fixture(page)
  await fillRetryTopic(page)
  h.behavior.suspectedAd = true
  await page.locator('.comp-submit').click()
  const modal = page.locator('uni-modal')
  await expect(modal).toContainText(en['moderation.adBody'])
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' })
    document.dispatchEvent(new Event('visibilitychange'))
  })
  const stored = () => page.evaluate(() => localStorage.getItem('plaza_composer_draft_v1') || '')
  expect(await stored()).toMatch(/"outcomeUncertain":\s*true/)
  await modal.locator('.uni-modal__btn').filter({ hasText: en['moderation.adCancel'] }).click()
  await expect.poll(stored).toMatch(/"outcomeUncertain":\s*false/)
  await expect(page.locator('.topic-title-input input')).toHaveValue(RETRY_TITLE)
  expect(h.writes).toHaveLength(0)
})

test('draft checkpoint leaves a fresh editor after successful publication', async ({ page }) => {
  const h = await fixture(page)
  await fillRetryTopic(page)
  await page.locator('.comp-submit').click()
  await expect(page).toHaveURL(/pages\/post\/index/)
  expect(h.writes).toHaveLength(1)
  await page.goto('/#/pages/plaza/index?view=all')
  await page.getByRole('button', { name: en['plaza.write'], exact: true }).filter({ visible: true }).click()
  await expect(page.locator('.topic-title-input input')).toHaveValue('')
  await expect(page.locator('.comp-textarea textarea')).toHaveValue('')
  expect(await page.evaluate(() => localStorage.getItem('plaza_composer_draft_v1'))).toBeNull()
})

for (const width of [390, 1280]) {
  test(`legacy rows, board filtering, title search and topic board links coexist at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 })
    const h = await fixture(page)
    await page.locator('.comp-cancel').click()
    await expect(page.getByText('Legacy campus update', { exact: true })).toBeVisible()
    await expect(page.getByRole('heading', { name: TOPIC.title })).toBeVisible()
    await page.locator('.board-filters').getByRole('button', { name: 'Campus life', exact: true }).click()
    await expect(page.getByText('Legacy campus update', { exact: true })).toHaveCount(0)
    // All discussions searches from the top bar on phones and from the page header on desktop (HOME.3).
    const search = page.locator(width < 1024 ? '.sb-input input' : '.cx-search input')
    await withSearch(page)
    await search.fill('Quantum')
    await expect.poll(() => h.searches.length).toBeGreaterThan(0)
    expect(h.searches.map(url => url.searchParams.get('category')).filter(board => board !== 'eq.campus-life')).toEqual([])
    await page.getByRole('heading', { name: TOPIC.title }).click()
    await expect(page).toHaveURL(new RegExp(`pages/post/index.*id=${TOPIC.id}`))
    await expect(page.locator('.post-topic-title')).toHaveText(TOPIC.title)
    await expect(page.locator('.post-board')).toHaveText('Campus life')
    await page.screenshot({ path: `test-results/visual/P2.10/board-link-${width}-light-en.png` })
    const searchesBeforeBoardLink = h.searches.length
    await page.locator('.post-board').click()
    // On H5 the board link opens that board's page, whose address names it (HOME.5).
    await expect(page).toHaveURL(/#\/pages\/plaza\/index\?board=campus-life$/)
    await expect(page.locator('.board-head').getByRole('heading', { level: 1 })).toHaveText('Campus life')
    // Desktop keeps the header search on every view; a phone board page has none.
    if (width >= 1024) await expect(search).toHaveValue('')
    else await expect(page.locator('.sb-input')).toHaveCount(0)
    await expect(page.getByText('Legacy campus update', { exact: true })).toHaveCount(0)
    await expect(page.getByRole('heading', { name: TOPIC.title })).toBeVisible()
    // The board list was read without the earlier words: no further search request.
    expect(h.searches.length).toBe(searchesBeforeBoardLink)
  })
}

test('topic validates metadata before writing and sends the selected board', async ({ page }) => {
  const h = await fixture(page)
  await page.locator('.comp-cancel').click()
  await page.locator('.board-filters').getByRole('button', { name: 'Campus life', exact: true }).click()
  await page.getByRole('button', { name: 'New topic', exact: true }).filter({ visible: true }).click()
  const composer = page.locator('.composer-fullpage')
  await expect(composer.getByRole('button', { name: 'Topic', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(composer.getByRole('button', { name: 'Campus life', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await page.locator('.comp-textarea textarea').fill('Looking for a weekly study group')
  await page.locator('.comp-submit').click()
  await expect(composer.locator('.field-error')).toHaveText(['Add a title'])
  expect(h.writes).toHaveLength(0)
  await page.locator('.topic-title-input input').fill('Calculus study group')
  await expect(composer.locator('.field-error')).toHaveCount(0)
  await composer.getByRole('button', { name: 'Ask alumni', exact: true }).click()
  await page.locator('.comp-submit').click()
  await expect(composer).toHaveCount(0)
  expect(h.writes).toHaveLength(1)
  expect(h.writes[0]).toMatchObject({ title: 'Calculus study group', category: 'alumni-career', content: 'Looking for a weekly study group' })
  await expect(page).toHaveURL(new RegExp(`pages/post/index.*id=${h.writes[0].id}`))
  await expect(page.getByRole('heading', { name: 'Calculus study group' })).toBeVisible()
})

test('existing update entry publishes without topic metadata', async ({ page }) => {
  const h = await fixture(page)
  await page.locator('.comp-cancel').click()
  await page.locator('.board-filters').getByRole('button', { name: 'Campus life', exact: true }).click()
  await page.getByRole('button', { name: 'New topic', exact: true }).filter({ visible: true }).click()
  await page.locator('.composer-fullpage').getByRole('button', { name: 'Update', exact: true }).click()
  await expect(page.locator('.topic-title-input')).toHaveCount(0)
  await page.locator('.comp-textarea textarea').fill('A short campus update')
  await page.locator('.comp-submit').click()
  await expect(page.locator('.composer-fullpage')).toHaveCount(0)
  expect(h.writes[0]).toMatchObject({ title: null, category: null, content: 'A short campus update' })
  await expect(page).toHaveURL(new RegExp(`pages/post/index.*id=${h.writes[0].id}`))
  await expect(page.getByText('A short campus update', { exact: true })).toBeVisible()
})

test('topic is the default and missing fields are explained under each field, without a toast', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const h = await fixture(page, 'zh')
  const composer = page.locator('.composer-fullpage')
  await expect(composer.getByRole('button', { name: '话题', exact: true })).toHaveAttribute('aria-pressed', 'true')
  const order = await composer.evaluate(root => ['.topic-board-options', '.topic-title-input', '.comp-textarea']
    .map(selector => root.querySelector(selector)!.getBoundingClientRect().top))
  expect(order).toEqual([...order].sort((a, b) => a - b))
  await page.locator('.comp-submit').click()
  await expect(composer.locator('.field-error')).toHaveText(['请选一个板块', '请填写标题', '请填写正文'])
  await expect(page.locator('.uni-toast')).toHaveCount(0)
  expect(h.writes).toHaveLength(0)
  await composer.getByRole('button', { name: '校园日常', exact: true }).click()
  await page.locator('.comp-textarea textarea').fill('想找人一起复习')
  await expect(composer.locator('.field-error')).toHaveText(['请填写标题'])
  // uni-h5 draws the placeholder as its own element, not the input's attribute.
  await expect(page.locator('.topic-title-input .uni-input-placeholder')).toHaveText('例如：CS 225 和 MATH 241 放同一学期会不会太累？')
  await page.locator('.comp-submit').click()
  await expect(page.locator('.topic-title-input input')).toBeFocused()
  await expect(page.locator('.uni-toast')).toHaveCount(0)
  await page.screenshot({ path: 'test-results/visual/P2.4/composer-390-light-zh.png' })
  expect(h.writes).toHaveLength(0)
})

const RETRY_TITLE = 'Study together near Grainger this weekend, with calculus practice questions and a short break afterwards'
async function fillRetryTopic(page: Page) {
  const composer = page.locator('.composer-fullpage')
  await composer.getByRole('button', { name: 'Campus life', exact: true }).click()
  await page.locator('.topic-title-input input').fill(RETRY_TITLE)
  await expect(page.locator('.title-left')).toContainText(String(120 - RETRY_TITLE.length))
  await page.locator('.comp-textarea textarea').fill('Meet at the library')
  await expect(page.locator('.comp-count')).toContainText(String(2000 - 'Meet at the library'.length))
}

for (const width of [390, 1280]) {
  test(`unknown publish keeps its draft and checks the same id at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 })
    const h = await fixture(page)
    await fillRetryTopic(page)
    h.behavior.failPublish = true
    h.behavior.failRecovery = true
    await page.locator('.comp-submit').click()
    await expect(page.locator('.comp-submit')).toHaveText('Check whether it posted')
    await expect(page.locator('.composer-notice')).toContainText('Your text is still here.')
    expect(h.writes).toHaveLength(1)
    const postId = String(h.writes[0].id)
    await page.screenshot({ path: `test-results/visual/P2.8/unknown-${width}-light-en.png` })
    await page.locator('.comp-cancel').click()
    await expect(page.getByRole('button', { name: 'Keep draft', exact: true })).toBeVisible()
    await page.screenshot({ path: `test-results/visual/P2.8/draft-confirm-${width}-light-en.png` })
    await page.getByRole('button', { name: 'Keep draft', exact: true }).click()
    await expect(page.locator('.composer-fullpage')).toHaveCount(0)
    await page.getByRole('button', { name: 'New topic', exact: true }).filter({ visible: true }).click()
    await expect(page.locator('.composer-fullpage')).toContainText('Restored your unsent draft')
    await expect(page.locator('.topic-title-input input')).toHaveValue(RETRY_TITLE)
    await expect(page.locator('.comp-textarea textarea')).toHaveValue('Meet at the library')
    await expect(page.locator('.comp-submit')).toHaveText('Check whether it posted')
    h.behavior.failRecovery = false
    await page.locator('.comp-submit').click()
    await expect(page).toHaveURL(new RegExp(`pages/post/index.*id=${postId}`))
    expect(h.writes).toHaveLength(1)
    expect(await page.evaluate(() => localStorage.getItem('plaza_composer_draft_v1'))).toBeNull()
  })
}

test('an absent uncertain post can be sent again with the same id', async ({ page }) => {
  const h = await fixture(page)
  await fillRetryTopic(page)
  h.behavior.failPublish = true
  h.behavior.persistOnFailure = false
  await page.locator('.comp-submit').click()
  await expect(page.locator('.comp-submit')).toHaveText('Check whether it posted')
  const postId = String(h.writes[0].id)
  await page.locator('.comp-submit').click()
  await expect(page.locator('.composer-notice')).toContainText("It didn't post. You can send it again.")
  await expect(page.locator('.comp-submit')).toHaveText('Post')
  expect(h.writes).toHaveLength(1)
  h.behavior.failPublish = false
  await page.locator('.comp-submit').click()
  await expect(page).toHaveURL(new RegExp(`pages/post/index.*id=${postId}`))
  expect(h.writes).toHaveLength(2)
  expect(h.writes.map(write => write.id)).toEqual([postId, postId])
})

test('discarding a composer removes its saved draft and account changes remove it too', async ({ page }) => {
  await fixture(page)
  await fillRetryTopic(page)
  await page.locator('.comp-cancel').click()
  await page.getByRole('button', { name: 'Keep draft', exact: true }).click()
  await page.getByRole('button', { name: 'New topic', exact: true }).filter({ visible: true }).click()
  await expect(page.locator('.composer-fullpage')).toContainText('Restored your unsent draft')
  await page.locator('.comp-cancel').click()
  await page.getByRole('button', { name: 'Discard', exact: true }).click()
  expect(await page.evaluate(() => localStorage.getItem('plaza_composer_draft_v1'))).toBeNull()
  await page.getByRole('button', { name: 'New topic', exact: true }).filter({ visible: true }).click()
  await expect(page.locator('.topic-title-input input')).toHaveValue('')
  await fillRetryTopic(page)
  await page.locator('.comp-cancel').click()
  await page.getByRole('button', { name: 'Keep draft', exact: true }).click()
  await page.evaluate(ref => {
    const channel = new BroadcastChannel(`sb-${ref}-auth-token`)
    channel.postMessage({ event: 'SIGNED_OUT', session: null })
    channel.close()
  }, REF)
  await expect.poll(() => page.evaluate(() => localStorage.getItem('plaza_composer_draft_v1'))).toBeNull()
})

for (const [lang, width] of [['en', 390], ['zh', 1280]] as const) {
  test(`publishing text and restriction date follow the current language in ${lang} at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 })
    await fixture(page, lang)
    const composer = page.locator('.composer-fullpage')
    await composer.getByRole('button', { name: lang === 'zh' ? '动态' : 'Update', exact: true }).click()
    await page.locator('.comp-textarea textarea').fill('A campus update')
    let releasePost!: () => void
    const pendingPost = new Promise<void>(resolve => { releasePost = resolve })
    await page.route('**/rest/v1/posts?**', async route => {
      if (route.request().method() !== 'POST') return route.fallback()
      await pendingPost
      await route.fulfill({
        status: 400, contentType: 'application/json',
        body: JSON.stringify({ code: 'P0001', message: 'suspension_active:2:2026-12-03T12:34:56Z' }),
      })
    })
    await page.locator('.comp-submit').click()
    await expect(page.locator('.comp-submit')).toHaveText(lang === 'zh' ? '发布中…' : 'Posting…')
    await page.screenshot({ path: `test-results/visual/D45/publishing-${width}-${lang}.png` })
    releasePost()
    const date = await page.evaluate(lang => new Date('2026-12-03T12:34:56Z').toLocaleDateString(lang === 'zh' ? 'zh-CN' : 'en-US'), lang)
    await expect(page.locator('uni-toast')).toContainText(lang === 'zh'
      ? `账号受限期间不能发帖，${date} 恢复`
      : `You can't post while your account is restricted. Access returns ${date}.`)
    await expect(composer).toBeVisible()
    await expect(page.locator('.comp-submit')).toHaveText(lang === 'zh' ? '发布' : 'Post')
  })
}

for (const [lang, width] of [['en', 390], ['en', 1280], ['zh', 390]] as const) {
  for (const level of [0, 1, 2, 3, 4, 5]) {
    test(`L${level} keeps the D-49 account gate and composer restriction in ${lang} at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 })
      let writes = 0
      await openPlazaComposer(page, async () => {
        await page.route('**/rest/v1/posts?**', route => {
          if (route.request().method() !== 'GET') writes++
          // Topic rows open their detail page; only legacy updates have an inline reply sheet.
          const idFilter = new URL(route.request().url()).searchParams.get('id')
          const rows = [TOPIC, LEGACY].filter(post => !idFilter || idFilter === `eq.${post.id}`)
          const body = route.request().headers().accept?.includes('vnd.pgrst.object') ? rows[0] ?? null : rows
          return route.fulfill({ contentType: 'application/json', body: JSON.stringify(body) })
        })
        await page.route('**/rest/v1/post_comments?**', route => {
          if (route.request().method() !== 'GET') writes++
          return route.fulfill({ contentType: 'application/json', body: '[]' })
        })
      }, lang, { open: false, level })

      if (level === 5) {
        await expect(page).toHaveURL(/pages\/suspended\/index/)
        await expect(page.locator('.composer-fullpage')).toHaveCount(0)
        expect(writes).toBe(0)
        return
      }
      if (level >= 2) {
        // D-49: active L2-L4 browse; the composer stops before it opens.
        await expect(page).toHaveURL(/pages\/plaza\/index/)
        await expect(page.getByRole('heading', { name: TOPIC.title, exact: true })).toBeVisible()
        // #374 renamed the plaza composer entry to New topic / 发话题 (same as the L0-L1 path below).
        await page.getByRole('button', { name: lang === 'zh' ? '发话题' : 'New topic', exact: true }).filter({ visible: true }).click()
        const date = await page.evaluate(lang => new Date('2100-12-03T12:34:56Z').toLocaleDateString(lang === 'zh' ? 'zh-CN' : 'en-US'), lang)
        await expect(page.locator('uni-toast')).toContainText(lang === 'zh'
          ? `账号受限期间不能发帖，${date} 恢复`
          : `You can't post while your account is restricted. Access returns ${date}.`)
        await expect(page.locator('.composer-fullpage')).toHaveCount(0)
        expect(writes).toBe(0)
        return
      }
      await expect(page).toHaveURL(/pages\/plaza\/index/)
      await expect(page.getByRole('heading', { name: TOPIC.title, exact: true })).toBeVisible()
      await expect(page.locator('.post-card')).toContainText(LEGACY.content)
      await page.locator('.post-card').getByRole('button', { name: lang === 'zh' ? '回复' : 'Reply', exact: true }).click()
      const sheet = page.locator('.comment-sheet')
      await expect(sheet).toBeVisible()
      await expect(sheet.locator('textarea')).toBeVisible()
      await sheet.locator('.as-close').click()
      await expect(sheet).toHaveCount(0)

      await page.getByRole('button', { name: lang === 'zh' ? '发话题' : 'New topic', exact: true }).filter({ visible: true }).click()
      await expect(page.locator('.composer-fullpage')).toBeVisible()
      await page.locator('.comp-cancel').click()
      await page.getByRole('heading', { name: TOPIC.title, exact: true }).click()
      await expect(page).toHaveURL(new RegExp(`pages/post/index.*id=${TOPIC.id}`))
      const input = page.locator('.input-wrapper')
      await expect(input.locator('textarea')).toBeVisible()
      expect(writes).toBe(0)
    })
  }
}

async function openSecondTab(page: Page, first: Awaited<ReturnType<typeof fixture>>) {
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' })
    document.dispatchEvent(new Event('visibilitychange'))
  })
  const second = await page.context().newPage()
  await second.routeWebSocket(/\.supabase\.co(?:[:/]|$)/, socket => socket.close())
  await fixture(second, 'en', first)
  await expect(second.locator('.topic-title-input input')).toHaveValue(RETRY_TITLE)
  return second
}

test('two tabs with one draft each keep their own topic', async ({ page }) => {
  const h = await fixture(page)
  await fillRetryTopic(page)
  const second = await openSecondTab(page, h)
  await second.locator('.topic-title-input input').fill('Second tab topic')
  await second.locator('.comp-textarea textarea').fill('Written in the second tab')
  await second.locator('.comp-submit').click()
  await expect(second).toHaveURL(/pages\/post\/index/)
  expect(h.writes).toHaveLength(1)
  const takenId = h.writes[0].id
  await page.locator('.comp-submit').click()
  await expect(page.locator('.composer-notice')).toHaveText(en['plaza.publishNotFound'])
  await expect(page).toHaveURL(/pages\/plaza\/index/)
  await expect(page.locator('.topic-title-input input')).toHaveValue(RETRY_TITLE)
  await expect(page.locator('.comp-textarea textarea')).toHaveValue('Meet at the library')
  await expect(page.locator('.comp-submit')).toHaveText(en['plaza.submit'])
  expect(h.writes).toHaveLength(2)
  const stored = await page.evaluate(() => localStorage.getItem('plaza_composer_draft_v1') || '')
  expect(stored).toContain('Meet at the library')
  expect(stored).not.toContain(String(takenId))
  await page.locator('.comp-submit').click()
  await expect(page).toHaveURL(/pages\/post\/index/)
  expect(h.writes).toHaveLength(3)
  expect(h.writes[2].id).not.toBe(takenId)
  expect(h.posts.filter(post => post.title === RETRY_TITLE)).toHaveLength(1)
  expect(h.posts.filter(post => post.title === 'Second tab topic')).toHaveLength(1)
})

test('two tabs posting the same draft leave one topic', async ({ page }) => {
  const h = await fixture(page)
  await fillRetryTopic(page)
  const second = await openSecondTab(page, h)
  await second.locator('.comp-submit').click()
  await expect(second).toHaveURL(/pages\/post\/index/)
  const takenId = String(h.writes[0].id)
  await page.locator('.comp-submit').click()
  await expect(page).toHaveURL(new RegExp(`pages/post/index.*id=${takenId}`))
  expect(h.posts.filter(post => post.title === RETRY_TITLE)).toHaveLength(1)
})

// Whichever tab posts first, the other tab's different topic stays in its editor and posts under a new id.
async function expectLaterTopicKept(tab: Page, h: Awaited<ReturnType<typeof fixture>>, title: string, text: string) {
  const takenId = String(h.writes[0].id)
  await tab.locator('.comp-submit').click()
  await expect(tab.locator('.composer-notice[role="status"]'), 'the later topic stays in its editor').toHaveText(en['plaza.publishNotFound'])
  await expect(tab.locator('.topic-title-input input')).toHaveValue(title)
  await expect(tab.locator('.comp-textarea textarea')).toHaveValue(text)
  await tab.locator('.comp-submit').click()
  await expect(tab).toHaveURL(/pages\/post\/index/)
  expect(h.writes.at(-1)!.id).not.toBe(takenId)
  expect(h.posts.filter(post => post.title === RETRY_TITLE)).toHaveLength(1)
  expect(h.posts.filter(post => post.title === 'Second tab topic')).toHaveLength(1)
}

test('two tabs with one draft each keep both topics when the first tab posts first', async ({ page }) => {
  const h = await fixture(page)
  await fillRetryTopic(page)
  const second = await openSecondTab(page, h)
  await second.locator('.topic-title-input input').fill('Second tab topic')
  await second.locator('.comp-textarea textarea').fill('Written in the second tab')
  await page.locator('.comp-submit').click()
  await expect(page).toHaveURL(/pages\/post\/index/)
  await expectLaterTopicKept(second, h, 'Second tab topic', 'Written in the second tab')
})

test('two tabs with one draft each keep both topics when the first tab reloads after the second posts', async ({ page }) => {
  const h = await fixture(page)
  await fillRetryTopic(page)
  const second = await openSecondTab(page, h)
  await second.locator('.topic-title-input input').fill('Second tab topic')
  await second.locator('.comp-textarea textarea').fill('Written in the second tab')
  await second.locator('.comp-submit').click()
  await expect(second).toHaveURL(/pages\/post\/index/)
  // The first tab is left again, which stores its draft once more, and is then reloaded.
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  expect(await page.evaluate(() => localStorage.getItem('plaza_composer_draft_v1') || '')).toContain('Meet at the library')
  await page.reload()
  await page.getByRole('button', { name: en['plaza.write'], exact: true }).filter({ visible: true }).click()
  await expect(page.locator('.topic-title-input input')).toHaveValue(RETRY_TITLE)
  await expectLaterTopicKept(page, h, RETRY_TITLE, 'Meet at the library')
})

test('an edit after a lost answer still checks the same id and posts once', async ({ page }) => {
  const h = await fixture(page)
  await fillRetryTopic(page)
  h.behavior.failPublish = true
  h.behavior.failRecovery = true
  await page.locator('.comp-submit').click()
  await expect(page.locator('.comp-submit')).toHaveText(en['plaza.checkPublished'])
  const postId = String(h.writes[0].id)
  await page.locator('.comp-textarea textarea').fill('Meet at the library at noon')
  h.behavior.failPublish = false
  h.behavior.failRecovery = false
  await page.locator('.comp-submit').click()
  await expect(page).toHaveURL(new RegExp(`pages/post/index.*id=${postId}`))
  expect(h.writes).toHaveLength(1)
  expect(h.posts.filter(post => post.title === RETRY_TITLE)).toHaveLength(1)
})

// A draft kept in another tab of the same account stays: this tab neither replaces nor removes it.
const KEPT_TITLE = 'Second tab topic'
const KEPT_TEXT = 'Written in the second tab'

async function openOtherTab(page: Page, first: Awaited<ReturnType<typeof fixture>>) {
  const other = await page.context().newPage()
  await other.routeWebSocket(/\.supabase\.co(?:[:/]|$)/, socket => socket.close())
  await fixture(other, 'en', first)
  return other
}

async function keepDraft(tab: Page, title: string, text: string) {
  await tab.locator('.topic-title-input input').fill(title)
  await tab.locator('.comp-textarea textarea').fill(text)
  await expect(tab.locator('.comp-count')).toContainText(String(2000 - text.length))
  await tab.locator('.comp-cancel').click()
  await tab.getByRole('button', { name: en['plaza.draftKeep'], exact: true }).click()
  await expect(tab.locator('.composer-fullpage')).toHaveCount(0)
}

async function hideTab(tab: Page) {
  await tab.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' })
    document.dispatchEvent(new Event('visibilitychange'))
  })
}

async function expectDraftRestored(tab: Page, title: string, text: string) {
  await tab.getByRole('button', { name: en['plaza.write'], exact: true }).filter({ visible: true }).click()
  await expect(tab.locator('.topic-title-input input')).toHaveValue(title)
  await expect(tab.locator('.comp-textarea textarea')).toHaveValue(text)
}

test('a draft kept in another tab stays when an empty editor is left', async ({ page }) => {
  const h = await fixture(page)
  const other = await openOtherTab(page, h)
  await keepDraft(other, KEPT_TITLE, KEPT_TEXT)
  await hideTab(page)
  await expectDraftRestored(other, KEPT_TITLE, KEPT_TEXT)
})

test('a draft kept in another tab stays when an editor with text is left', async ({ page }) => {
  const h = await fixture(page)
  await fillRetryTopic(page)
  const other = await openOtherTab(page, h)
  await keepDraft(other, KEPT_TITLE, KEPT_TEXT)
  await hideTab(page)
  await expectDraftRestored(other, KEPT_TITLE, KEPT_TEXT)
})

test('a draft kept in another tab stays when an empty editor is cancelled', async ({ page }) => {
  const h = await fixture(page)
  const other = await openOtherTab(page, h)
  await keepDraft(other, KEPT_TITLE, KEPT_TEXT)
  await page.locator('.comp-cancel').click()
  await expect(page.locator('.composer-fullpage')).toHaveCount(0)
  await expectDraftRestored(other, KEPT_TITLE, KEPT_TEXT)
})

test('a topic continued and kept in another tab stays when the first tab is left again', async ({ page }) => {
  const h = await fixture(page)
  await fillRetryTopic(page)
  const second = await openSecondTab(page, h)
  const longer = 'Meet at the library, then walk over to the Union for dinner together'
  await keepDraft(second, RETRY_TITLE, longer)
  await hideTab(page)
  await expectDraftRestored(second, RETRY_TITLE, longer)
})

test('a kept draft comes back after a reload and keeps later edits', async ({ page }) => {
  await fixture(page)
  await keepDraft(page, KEPT_TITLE, KEPT_TEXT)
  await page.reload()
  await expectDraftRestored(page, KEPT_TITLE, KEPT_TEXT)
  await page.locator('.comp-textarea textarea').fill('Written in the second tab, then changed')
  await page.reload()
  await expectDraftRestored(page, KEPT_TITLE, 'Written in the second tab, then changed')
})

/*
 * The author changes the text and the board on the topic's own page (more button, Edit). What the server does with an
 * edit is storeTopicEdit in the shared fixture.
 */
const WORDS = { en, zh }
const editor = (page: Page) => page.locator('.topic-editor').filter({ visible: true })
const editBox = (page: Page) => editor(page).locator('textarea')
const editBoard = (page: Page, category: string, lang: 'en' | 'zh' = 'en') => editor(page)
  .getByRole('button', { name: (WORDS[lang] as Record<string, string>)[`plaza.category.${category}`], exact: true })
const pressInEditor = (page: Page, key: 'publish.update' | 'plaza.cancel', lang: 'en' | 'zh' = 'en') => editor(page)
  .getByRole('button', { name: WORDS[lang][key], exact: true }).click()
const moreButton = (page: Page) => page.locator('.header .more-btn').filter({ visible: true })
const topicMenu = (page: Page) => page.locator('.uni-actionsheet_toggle .uni-actionsheet__cell')
const question = (page: Page) => page.locator('uni-modal')
const answerQuestion = (page: Page, name: string) => question(page).locator('.uni-modal__btn').getByText(name, { exact: true }).click()
const topicText = (page: Page) => page.locator('.content-wrap .content').filter({ visible: true })
const topicTime = (page: Page) => page.locator('.head-time').filter({ visible: true })
async function openEditor(page: Page, lang: 'en' | 'zh' = 'en') {
  await moreButton(page).click()
  await topicMenu(page).getByText(WORDS[lang]['profile.edit'], { exact: true }).click()
  await expect(editBox(page)).toBeFocused()
}
// The community's list of all topics, and the topic opened from it.
async function openTopicFromList(page: Page, title: string) {
  await page.goto('/#/pages/plaza/index?view=all')
  await page.getByRole('heading', { name: title }).click()
  await expect(topicText(page)).toBeVisible()
}
const AXE = [process.env.AXE_CORE_PATH, '/dev-env/tools/node_modules/axe-core/axe.min.js'].find(path => path && existsSync(path))

for (const [lang, width, theme] of [['zh', 320, 'light'], ['en', 320, 'dark'], ['en', 1280, 'light'], ['zh', 1280, 'dark']] as const) {
  test(`the author changes the text and the board of a topic in ${lang} at ${width}px, ${theme}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    const f = await installTopicFixture(page, { user: AUTHOR, lang, theme })
    await page.goto(topicUrl())
    await expect(topicTime(page)).toBeVisible()
    await expect(topicTime(page)).not.toContainText(WORDS[lang]['plaza.edited'])
    await openEditor(page, lang)
    await expect(editBox(page)).toHaveValue(OWN.content)
    await expect(editBoard(page, OWN.category, lang)).toHaveAttribute('aria-pressed', 'true')
    // It takes the place of the board link and the text, and no reply is written meanwhile.
    await expect(page.locator('.post-board, .content-wrap, .input-wrapper')).toHaveCount(0)

    const targets = await editor(page).locator('[role="button"], textarea').evaluateAll(nodes => nodes.map(node => {
      const { left, right, top, height } = node.getBoundingClientRect()
      return { left, right, top, height }
    }))
    expect(targets).toHaveLength(8)
    expect(targets.filter(target => target.height < 44 || target.left < 0 || target.right > width)).toEqual([])
    expect(new Set(targets.slice(0, 5).map(target => target.top)).size > 1).toBe(width === 320)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    // axe-core is not a dependency of the app: this part runs where a copy is at hand (community-topic-row.spec.ts).
    if (AXE) {
      await page.addScriptTag({ path: AXE })
      expect(await page.evaluate(async () => (await (window as any).axe.run('.topic-editor')).violations
        .map((found: any) => `${found.id}: ${found.nodes.map((node: any) => node.html).join(' ')}`))).toEqual([])
    }

    await editBoard(page, 'local-deals', lang).click()
    await expect(editBoard(page, 'local-deals', lang)).toHaveAttribute('aria-pressed', 'true')
    await expect(editBoard(page, OWN.category, lang)).toHaveAttribute('aria-pressed', 'false')
    await editBox(page).fill(' Found one, thank you ')
    await expect(page.locator('.editor-count')).toHaveText(`${2000 - 22} ${lang === 'zh' ? '字剩余' : 'chars left'}`)
    await page.screenshot({ path: `test-results/visual/topic-edit/editor-${width}-${theme}-${lang}.png`, animations: 'disabled' })
    await pressInEditor(page, 'publish.update', lang)

    await expect(topicText(page)).toHaveText('Found one, thank you')
    await expect(page.locator('.post-board')).toHaveText(WORDS[lang]['plaza.category.local-deals'])
    await expect(topicTime(page)).toHaveText(new RegExp(` · ${WORDS[lang]['plaza.edited']}$`))
    await expect(page.locator('.input-wrapper')).toBeVisible()
    await expect(moreButton(page)).toBeFocused()
    await expect.poll(() => announced(page)).toContain(WORDS[lang]['publish.updated'])
    await page.screenshot({ path: `test-results/visual/topic-edit/saved-${width}-${theme}-${lang}.png`, animations: 'disabled' })
    expect(f.edits).toEqual([{
      post_id_in: OWN.id, content_in: 'Found one, thank you', category_in: 'local-deals', source_lang_in: 'en',
      edited_at_in: null, expected_user_id_in: AUTHOR,
    }])
  })
}

test('every reader sees that a topic was edited', async ({ page }) => {
  const f = await installTopicFixture(page, { user: null })
  f.topic.edited_at = nextEditedAt()
  await page.goto(topicUrl())
  await expect(topicTime(page)).toHaveText(/ · Edited$/)
})

test('Cancel and the back button ask once something in the editor has changed', async ({ page }) => {
  const f = await installTopicFixture(page, { user: AUTHOR })
  await openTopicFromList(page, OWN.title)
  await page.locator('.input-wrapper textarea').fill('A reply I have not sent')
  await openEditor(page)
  await editBox(page).fill(`${OWN.content}\n`)
  // A line at the end is no change: it would not be stored.
  await pressInEditor(page, 'plaza.cancel')
  await expect(editor(page)).toHaveCount(0)
  await expect(question(page)).toBeHidden()
  await expect(moreButton(page)).toBeFocused()
  await expect(page.locator('.input-wrapper textarea')).toHaveValue('A reply I have not sent')

  for (const change of ['text', 'board']) {
    await openEditor(page)
    if (change === 'text') await editBox(page).fill('Something else')
    else await editBoard(page, 'local-deals').click()
    for (const leave of [() => pressInEditor(page, 'plaza.cancel'), () => page.locator('.header .back-btn').filter({ visible: true }).click()]) {
      await leave()
      await expect(question(page)).toContainText(en['edit.leaveTitle'])
      await answerQuestion(page, en['plaza.cancel'])
      await expect(question(page)).toBeHidden()
      await expect(editor(page)).toBeVisible()
    }
    if (change === 'text') await expect(editBox(page)).toHaveValue('Something else')
    else await expect(editBoard(page, 'local-deals')).toHaveAttribute('aria-pressed', 'true')
    await pressInEditor(page, 'plaza.cancel')
    await answerQuestion(page, en['edit.leave'])
    await expect(topicText(page)).toHaveText(OWN.content)
    await expect(moreButton(page)).toBeFocused()
  }

  await openEditor(page)
  await editBox(page).fill('Something else')
  await page.locator('.header .back-btn').filter({ visible: true }).click()
  await answerQuestion(page, en['edit.leave'])
  await expect(page).toHaveURL(/pages\/plaza\/index/)
  // It was given up: opening the topic again brings nothing back.
  await page.getByRole('heading', { name: OWN.title }).click()
  await expect(page.locator('.cs-empty')).toBeVisible()
  await expect(topicText(page)).toHaveText(OWN.content)
  expect(f.edits).toEqual([])
})

test("the question about leaving closes with a topic left by the browser's back, and its text is kept", async ({ page }) => {
  await installTopicFixture(page, { user: AUTHOR })
  await openTopicFromList(page, OWN.title)
  await openEditor(page)
  await editBox(page).fill('Found one, thank you')
  await page.locator('.header .back-btn').filter({ visible: true }).click()
  await expect(question(page)).toContainText(en['edit.leaveTitle'])
  await page.goBack()
  await expect(page).toHaveURL(/pages\/plaza\/index/)
  await expect(question(page)).toBeHidden()
  await page.getByRole('heading', { name: OWN.title }).click()
  await expect(editBox(page)).toHaveValue('Found one, thank you')
})

for (const [meanwhile, change, comesBack] of [
  ['the topic is as it was', () => {}, true],
  ['the topic was edited elsewhere', (f: any) => { Object.assign(f.topic, { content: 'From my phone', edited_at: nextEditedAt() }) }, false],
  ['a moderator moved the topic', (f: any) => { f.topic.category = 'campus-life' }, false],
  ['the topic was closed', (f: any) => { f.topic.locked_at = '2026-12-01T00:00:00Z' }, false],
] as const) {
  test(`an edit left with the browser's back ${comesBack ? 'is there again' : 'is dropped'} when ${meanwhile}`, async ({ page }) => {
    const f = await installTopicFixture(page, { user: AUTHOR })
    await openTopicFromList(page, OWN.title)
    await openEditor(page)
    await editBoard(page, 'local-deals').click()
    await editBox(page).fill('Found one, thank you')
    await page.goBack()
    await expect(page).toHaveURL(/pages\/plaza\/index/)
    change(f)
    await page.getByRole('heading', { name: OWN.title }).click()
    await expect(page.locator('.cs-empty')).toBeVisible()
    if (comesBack) {
      await expect(editBox(page)).toHaveValue('Found one, thank you')
      await expect(editBoard(page, 'local-deals')).toHaveAttribute('aria-pressed', 'true')
      await expect.poll(() => announced(page)).toContain(en['publish.draftRestored'])
      await pressInEditor(page, 'publish.update')
      await expect(topicText(page)).toHaveText('Found one, thank you')
      expect(f.edits).toHaveLength(1)
    } else {
      await expect(topicText(page)).toHaveText(f.topic.content)
      await expect(editor(page)).toHaveCount(0)
      expect(await announced(page)).not.toContain(en['publish.draftRestored'])
    }
  })
}

// The author typed on after a save whose answer was lost. Over that save the text comes back, over anybody else's it does not.
for (const [meanwhile, change, comesBack] of [
  ['that save is what is stored', () => {}, true],
  ['another text was stored elsewhere since', (f: any) => { Object.assign(f.topic, { content: 'From my phone', edited_at: nextEditedAt() }) }, false],
  ['the first text was stored again elsewhere', (f: any) => { Object.assign(f.topic, { content: OWN.content, edited_at: nextEditedAt() }) }, false],
] as const) {
  test(`what was typed after a save without an answer ${comesBack ? 'is there again' : 'is dropped'} when ${meanwhile}`, async ({ page }) => {
    const f = await installTopicFixture(page, { user: AUTHOR })
    await openTopicFromList(page, OWN.title)
    await openEditor(page)
    await editBox(page).fill('Found one, thank you')
    f.loseEdits = 1
    await pressInEditor(page, 'publish.update')
    await expect(editor(page).getByRole('alert')).toBeVisible()
    await editBox(page).fill('Found two, thank you both')
    await page.goBack()
    await expect(page).toHaveURL(/pages\/plaza\/index/)
    change(f)
    await page.getByRole('heading', { name: OWN.title }).click()
    await expect(page.locator('.cs-empty')).toBeVisible()
    if (comesBack) {
      await expect(editBox(page)).toHaveValue('Found two, thank you both')
      await pressInEditor(page, 'publish.update')
      await expect(topicText(page)).toHaveText('Found two, thank you both')
      expect(f.topic.content).toBe('Found two, thank you both')
    } else {
      await expect(topicText(page)).toHaveText(String(f.topic.content))
      await expect(editor(page)).toHaveCount(0)
    }
    expect(f.edits).toHaveLength(comesBack ? 2 : 1)
  })
}

// uni hands on what is typed at most every 100ms: the page has not been told of the last letters when the press comes.
for (const way of ['Save', 'Cancel', "the browser's back"] as const) {
  test(`what was typed a moment before ${way} is not lost`, async ({ page }) => {
    await installTopicFixture(page, { user: AUTHOR })
    await openTopicFromList(page, OWN.title)
    await openEditor(page)
    await page.evaluate(([text, way]) => {
      const box = document.querySelector<HTMLTextAreaElement>('.topic-editor textarea')!
      for (const value of [box.value, text]) {
        box.value = value
        box.dispatchEvent(new Event('input', { bubbles: true }))
      }
      if (way === "the browser's back") history.back()
      else document.querySelector<HTMLElement>(way === 'Save' ? '.editor-btn.primary' : '.editor-btn')!.click()
    }, ['Found one, thank you', way] as const)
    if (way === 'Save') await expect(topicText(page)).toHaveText('Found one, thank you')
    else if (way === 'Cancel') await expect(question(page)).toContainText(en['edit.leaveTitle'])
    else {
      await expect(page).toHaveURL(/pages\/plaza\/index/)
      await page.getByRole('heading', { name: OWN.title }).click()
      await expect(editBox(page)).toHaveValue('Found one, thank you')
    }
  })
}

for (const [lang, said] of [
  ['en', 'This topic was just changed elsewhere. Save again to replace it with this version.'],
  ['zh', '这条话题刚在别处改过。再点一次保存，会换成这里的内容'],
] as const) {
  test(`an edit made elsewhere is reported, and the next press replaces it, in ${lang}`, async ({ page }) => {
    const f = await installTopicFixture(page, { user: AUTHOR, lang })
    await page.goto(topicUrl())
    await openEditor(page, lang)
    await editBox(page).fill('My version')
    const elsewhere = nextEditedAt()
    Object.assign(f.topic, { content: 'Another version', edited_at: elsewhere })
    await pressInEditor(page, 'publish.update', lang)
    await expect(editor(page).getByRole('alert')).toHaveText(said)
    await expect(editBox(page)).toHaveValue('My version')
    expect(f.topic.content).toBe('Another version')
    await pressInEditor(page, 'publish.update', lang)
    await expect(topicText(page)).toHaveText('My version')
    expect(f.edits.map(sent => [sent.content_in, sent.category_in, sent.edited_at_in])).toEqual([['My version', null, null], ['My version', null, elsewhere]])
  })
}

test('what the author did not touch follows an edit made elsewhere', async ({ page }) => {
  const f = await installTopicFixture(page, { user: AUTHOR })
  await page.goto(topicUrl())
  // Here the board, in the other tab the text.
  await openEditor(page)
  await editBoard(page, 'local-deals').click()
  Object.assign(f.topic, { content: 'Text of the other tab', edited_at: nextEditedAt() })
  await pressInEditor(page, 'publish.update')
  await expect(editor(page).getByRole('alert')).toBeVisible()
  await expect(editBox(page)).toHaveValue('Text of the other tab')
  await expect(editBoard(page, 'local-deals')).toHaveAttribute('aria-pressed', 'true')
  await pressInEditor(page, 'publish.update')
  await expect(topicText(page)).toHaveText('Text of the other tab')
  expect([f.topic.content, f.topic.category]).toEqual(['Text of the other tab', 'local-deals'])
  // And the other way round.
  await openEditor(page)
  await editBox(page).fill('Text of this tab')
  Object.assign(f.topic, { category: 'campus-life', edited_at: nextEditedAt() })
  await pressInEditor(page, 'publish.update')
  await expect(editor(page).getByRole('alert')).toBeVisible()
  await expect(editBoard(page, 'campus-life')).toHaveAttribute('aria-pressed', 'true')
  await pressInEditor(page, 'publish.update')
  await expect(topicText(page)).toHaveText('Text of this tab')
  expect([f.topic.content, f.topic.category]).toEqual(['Text of this tab', 'campus-life'])
  expect(f.edits.at(-1)!.category_in).toBeNull()
})

for (const [lang, said] of [
  ['en', "This topic's board can't be changed. You can still edit the text."],
  ['zh', '这条话题的板块不能改，正文可以改'],
] as const) {
  test(`a board that a moderator chose stays, and the text is saved with the next press, in ${lang}`, async ({ page }) => {
    const f = await installTopicFixture(page, { user: AUTHOR, lang })
    await page.goto(topicUrl())
    await openEditor(page, lang)
    await editBoard(page, 'local-deals', lang).click()
    await editBox(page).fill('My version')
    // The move happened while the editor was open.
    f.boardFixed = true
    f.topic.category = 'campus-life'
    await pressInEditor(page, 'publish.update', lang)
    await expect(editor(page).getByRole('alert')).toHaveText(said)
    await expect(editBoard(page, 'campus-life', lang)).toHaveAttribute('aria-pressed', 'true')
    await expect(editBox(page)).toHaveValue('My version')
    await pressInEditor(page, 'publish.update', lang)
    await expect(topicText(page)).toHaveText('My version')
    await expect(page.locator('.post-board')).toHaveText(WORDS[lang]['plaza.category.campus-life'])
    expect(f.edits.map(sent => sent.category_in)).toEqual(['local-deals', null])
  })
}

test('after an edit whose answer is lost, Cancel shows what is stored', async ({ page }) => {
  const f = await installTopicFixture(page, { user: AUTHOR })
  await page.goto(topicUrl())
  await openEditor(page)
  await editBox(page).fill('Found one, thank you')
  f.loseEdits = 1
  await pressInEditor(page, 'publish.update')
  await expect(editor(page).getByRole('alert')).toBeVisible()
  await expect(editBox(page)).toHaveValue('Found one, thank you')
  await pressInEditor(page, 'plaza.cancel')
  await answerQuestion(page, en['edit.leave'])
  await expect(topicText(page)).toHaveText('Found one, thank you')
  await expect(topicTime(page)).toContainText(en['plaza.edited'])
  await expect.poll(() => announced(page)).toContain(en['publish.updated'])
  expect(f.edits).toHaveLength(1)
})

test('the first text typed again after a lost answer is stored', async ({ page }) => {
  const f = await installTopicFixture(page, { user: AUTHOR })
  await page.goto(topicUrl())
  await openEditor(page)
  await editBox(page).fill('Found one, thank you')
  f.loseEdits = 1
  await pressInEditor(page, 'publish.update')
  await expect(editor(page).getByRole('alert')).toBeVisible()
  expect(f.topic.content).toBe('Found one, thank you')
  await editBox(page).fill(OWN.content)
  await pressInEditor(page, 'publish.update')
  await expect(topicText(page)).toHaveText(OWN.content)
  expect(f.topic.content).toBe(OWN.content)
})

test('the editor is on screen when it is opened from the end of a long topic', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  const f = await installTopicFixture(page, { user: AUTHOR })
  f.topic.content = Array.from({ length: 80 }, (_, line) => `Line ${line + 1} of a long topic`).join('\n')
  await page.goto(topicUrl())
  await page.locator('.comments-section').scrollIntoViewIfNeeded()
  await expect(page.locator('.post-topic-title')).not.toBeInViewport()
  await openEditor(page)
  await expect(editBox(page)).toBeInViewport()
  // Its height is the whole text's, so nothing has to be scrolled inside it.
  expect(await editBox(page).evaluate((box: HTMLTextAreaElement) => box.scrollHeight - box.clientHeight)).toBeLessThanOrEqual(1)
})

for (const [lang, said] of [['en', 'Add some details'], ['zh', '请填写正文']] as const) {
  test(`a topic cannot be left without a text, in ${lang}`, async ({ page }) => {
    const f = await installTopicFixture(page, { user: AUTHOR, lang })
    await page.goto(topicUrl())
    await openEditor(page, lang)
    await editBox(page).fill(' \n ')
    await pressInEditor(page, 'publish.update', lang)
    await expect(editor(page).getByRole('alert')).toHaveText(said)
    await editBox(page).fill('Found one')
    await expect(editor(page).getByRole('alert')).toHaveCount(0)
    expect(f.edits).toEqual([])
  })
}

test('a new text that reads as an advertisement is saved only once the author has said it is none', async ({ page }) => {
  const h = await fixture(page)
  await page.locator('.comp-cancel').click()
  await page.locator('.topic-row').filter({ hasText: TOPIC.title }).click()
  await openEditor(page)
  await editBox(page).fill('Buy ten, get one')
  h.behavior.suspectedAd = true
  await pressInEditor(page, 'publish.update')
  await expect(question(page)).toContainText(en['moderation.adBody'])
  await answerQuestion(page, en['moderation.adCancel'])
  await expect(question(page)).toBeHidden()
  await expect(editBox(page)).toBeEditable()
  await expect(editBox(page)).toHaveValue('Buy ten, get one')
  await expect(editor(page).getByRole('alert')).toHaveCount(0)
  expect(h.posts[0].content).toBe(TOPIC.content)
  await pressInEditor(page, 'publish.update')
  await answerQuestion(page, en['moderation.adConfirm'])
  await expect(topicText(page)).toHaveText('Buy ten, get one')
  expect(h.posts[0].content).toBe('Buy ten, get one')
})

test('while a topic is edited, More asks about deleting it, and does not answer during a save', async ({ page }) => {
  const f = await installTopicFixture(page, { user: AUTHOR })
  await openTopicFromList(page, OWN.title)
  await openEditor(page)
  await editBox(page).fill('Found one, thank you')
  await moreButton(page).click()
  await expect(question(page)).toContainText(en['plaza.deleteConfirm'])
  await expect(topicMenu(page)).toHaveCount(0)
  await page.locator('.uni-modal__btn_default').click()
  await expect(question(page)).toBeHidden()
  await expect(editBox(page)).toHaveValue('Found one, thank you')

  let answer!: () => void
  const held = new Promise<void>(resolve => { answer = resolve })
  await page.route('**/rest/v1/rpc/edit_my_topic', async route => { await held; return route.fallback() })
  await pressInEditor(page, 'publish.update')
  await expect(moreButton(page)).toHaveAttribute('aria-disabled', 'true')
  await expect(editBox(page)).not.toBeEditable()
  // One save at a time, and nothing else answers while it is out.
  for (const button of [moreButton(page), page.locator('.header .back-btn').filter({ visible: true }), ...await editor(page).locator('[role="button"]').all()]) await button.dispatchEvent('click')
  await page.waitForTimeout(500)
  await expect(question(page)).toBeHidden()
  await expect(topicMenu(page)).toHaveCount(0)
  await expect(editBoard(page, OWN.category)).toHaveAttribute('aria-pressed', 'true')
  answer()
  await expect(topicText(page)).toHaveText('Found one, thank you')
  expect(f.edits).toHaveLength(1)
  expect(f.edits[0].category_in).toBeNull()

  // A deleted topic has nothing to save: its editor is gone while the page still says so, and nothing is asked.
  await openEditor(page)
  await editBox(page).fill('Never mind')
  await moreButton(page).click()
  const openWhenDeleted = page.evaluate(said => new Promise<number>(resolve => {
    const look = () => requestAnimationFrame(() => document.querySelector('uni-toast')?.textContent?.includes(said)
      ? resolve(document.querySelectorAll('.topic-editor').length) : look())
    look()
  }), en['profile.deleted'])
  await page.locator('.uni-modal__btn_primary').click()
  expect(await openWhenDeleted).toBe(0)
  await expect(page).toHaveURL(/pages\/plaza\/index/)
  await expect(question(page)).toBeHidden()
})

// The author's page, opened from the topic, and the same topic opened from there.
async function openTopicAbove(page: Page) {
  await page.route('**/rest/v1/profiles?**', route => route.fulfill({ contentType: 'application/json', body: JSON.stringify(OWN.profile) }))
  await page.locator('.head-name').filter({ visible: true }).click()
  await expect(page).toHaveURL(/pages\/seller\/index/)
  await page.locator('[role="tab"]').filter({ visible: true, hasText: en['seller.tabPosts'] }).click()
  await page.locator('.sp-card').click()
  await expect(topicText(page)).toBeVisible()
}

test('while a topic is edited, its replies and their menus do not offer to answer them', async ({ page }) => {
  await installTopicFixture(page, { user: AUTHOR })
  const answers = [{
    id: '44444444-4444-4444-8444-000000000002', post_id: OWN.id, user_id: UID, content: 'Try the one on Green Street', content_i18n: null,
    parent_comment_id: null, like_count: 0, created_at: '2026-11-02T00:00:00Z', profile: PROFILE,
  }]
  await page.route('**/rest/v1/post_comments?**', route => route.fulfill({
    contentType: 'application/json', headers: { 'content-range': '0-0/1' }, body: JSON.stringify(answers),
  }))
  await page.goto(topicUrl())
  const reply = page.locator('.cs-item').filter({ visible: true })
  await expect(reply.locator('.cs-reply-btn')).toHaveCount(1)
  await openEditor(page)
  await expect(reply).toContainText(answers[0].content)
  await expect(reply.locator('.cs-reply-btn')).toHaveCount(0)
  await reply.press('ContextMenu')
  await expect(topicMenu(page).getByText(en['plaza.reportComment'], { exact: true })).toBeVisible()
  await expect(topicMenu(page).getByText(en['plaza.reply'], { exact: true })).toHaveCount(0)
  await page.locator('.uni-actionsheet_toggle .uni-actionsheet__action .uni-actionsheet__cell').click()
  await pressInEditor(page, 'plaza.cancel')
  await expect(reply.locator('.cs-reply-btn')).toHaveCount(1)
})

test('a topic open below another page of itself shows what was saved there', async ({ page }) => {
  await installTopicFixture(page, { user: AUTHOR })
  await page.goto(topicUrl())
  await openTopicAbove(page)
  await openEditor(page)
  await editBox(page).fill('Found one, thank you')
  await editBoard(page, 'local-deals').click()
  await pressInEditor(page, 'publish.update')
  await expect(topicText(page)).toHaveText('Found one, thank you')
  await page.goBack()
  await expect(page.locator('.sp-card .sp-content')).toHaveText('Found one, thank you')
  await expect(page.locator('.sp-card .sp-board')).toHaveText(en['plaza.category.local-deals'])
  await page.goBack()
  await expect(page).toHaveURL(/pages\/post\/index/)
  await expect(topicText(page)).toHaveText('Found one, thank you')
  await expect(page.locator('.post-board').filter({ visible: true })).toHaveText(en['plaza.category.local-deals'])
  await expect(topicTime(page)).toContainText(en['plaza.edited'])
})

for (const [way, close, shown] of [
  ['Cancel', (page: Page) => pressInEditor(page, 'plaza.cancel'), 'Found one, thank you'],
  ['a save without a change', (page: Page) => pressInEditor(page, 'publish.update'), 'Found one, thank you'],
  ['Cancel, after the page has read a newer text itself,', async (page: Page, f: any) => {
    await editBox(page).fill('My version')
    Object.assign(f.topic, { content: 'From my phone', edited_at: nextEditedAt() })
    await pressInEditor(page, 'publish.update')
    await expect(editor(page).getByRole('alert')).toBeVisible()
    await pressInEditor(page, 'plaza.cancel')
    await answerQuestion(page, en['edit.leave'])
  }, 'From my phone'],
] as const) {
  test(`an open editor is left alone by a save made on the page above, and ${way} shows what is stored`, async ({ page }) => {
    const f = await installTopicFixture(page, { user: AUTHOR })
    await page.goto(topicUrl())
    await openEditor(page)
    await openTopicAbove(page)
    await openEditor(page)
    await editBox(page).fill('Found one, thank you')
    await pressInEditor(page, 'publish.update')
    await expect(topicText(page)).toHaveText('Found one, thank you')
    await page.goBack()
    await expect(page).toHaveURL(/pages\/seller\/index/)
    await page.goBack()
    await expect(page).toHaveURL(/pages\/post\/index/)
    await expect(editBox(page)).toHaveValue(OWN.content)
    await close(page, f)
    await expect(topicText(page)).toHaveText(shown)
    await expect(topicTime(page)).toContainText(en['plaza.edited'])
    expect(f.edits).toHaveLength(shown === 'From my phone' ? 2 : 1)
  })
}

const eventOf = (topic: { id: string }, source_type: string) => ({
  id: '70000000-0000-4000-8000-000000000001', source_type, region: 'cu', title: 'Badminton', title_en: null,
  starts_at: new Date(Date.now() + 86_400_000).toISOString(), ends_at: null, all_day: false, location: 'ARC', availability: 'visible',
  cancelled_at: null, previous_starts_at: null, schedule_changed_at: null, revision: 1, discussion_post_id: topic.id, partner: null,
})
for (const [lang, said] of [
  ['en', "Member events can't include links. Use the discussion or messages instead."],
  ['zh', '网友发起的活动不能放链接，报名请用讨论区或私信'],
] as const) {
  test(`the text of a member's event can change without its board, and takes no link, in ${lang}`, async ({ page }) => {
    const f = await installTopicFixture(page, { user: AUTHOR, lang })
    f.topic.category = 'events-social'
    await page.route('**/rest/v1/community_events?**', route => route.fulfill({ contentType: 'application/json', body: JSON.stringify([eventOf(f.topic, 'member')]) }))
    await page.route('**/rest/v1/rpc/edit_my_topic', route => String(route.request().postDataJSON().content_in).includes('badminton.org')
      ? route.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ code: '23514', message: 'member_event_link_not_allowed' }) })
      : route.fallback())
    await page.goto(topicUrl())
    await expect(page.locator('[data-test="topic-event"]')).toBeVisible()
    await openEditor(page, lang)
    await expect(page.locator('.editor-boards')).toHaveCount(0)
    await editBox(page).fill('Sign up at badminton.org')
    await pressInEditor(page, 'publish.update', lang)
    await expect(editor(page).getByRole('alert')).toHaveText(said)
    await editBox(page).fill('Bring a racket')
    await expect(editor(page).getByRole('alert')).toHaveCount(0)
    await pressInEditor(page, 'publish.update', lang)
    await expect(topicText(page)).toHaveText('Bring a racket')
    expect(f.edits.map(sent => [sent.content_in, sent.category_in])).toEqual([['Bring a racket', null]])
  })
}

for (const [lang, said] of [['en', "This topic can't be edited now."], ['zh', '这条话题现在不能编辑']] as const) {
  test(`an event the page could not read leaves the decision to the server, in ${lang}`, async ({ page }) => {
    const f = await installTopicFixture(page, { user: AUTHOR, lang })
    f.topic.category = 'events-social'
    await page.route('**/rest/v1/community_events?**', route => route.fulfill({ status: 503, contentType: 'application/json', body: '{"message":"offline"}' }))
    await page.route('**/rest/v1/rpc/edit_my_topic', route => route.fulfill({ status: 403, contentType: 'application/json', body: JSON.stringify({ code: '42501', message: 'topic_not_editable' }) }))
    await page.goto(topicUrl())
    await openEditor(page, lang)
    await editBox(page).fill('A new time')
    await pressInEditor(page, 'publish.update', lang)
    await expect(editor(page).getByRole('alert')).toHaveText(said)
    await expect(editBox(page)).toHaveValue('A new time')
  })
}

test('an account change closes the editor with its question about leaving, and drops the text', async ({ page }) => {
  const f = await installTopicFixture(page, { user: AUTHOR })
  await page.goto(topicUrl())
  await openEditor(page)
  await editBox(page).fill('Something private')
  await page.locator('.header .back-btn').filter({ visible: true }).click()
  await expect(question(page)).toContainText(en['edit.leaveTitle'])
  await page.evaluate(ref => {
    const channel = new BroadcastChannel(`sb-${ref}-auth-token`)
    channel.postMessage({ event: 'SIGNED_OUT', session: null })
    channel.close()
  }, REF)
  await expect(topicText(page)).toHaveText(OWN.content)
  await expect(page.getByText('Something private')).toHaveCount(0)
  await expect(question(page)).toBeHidden()
  expect(f.edits).toEqual([])
})

test('a restricted author is told so instead of getting an editor', async ({ page }) => {
  await installTopicFixture(page, { user: AUTHOR, level: 2 })
  await page.goto(topicUrl())
  await moreButton(page).click()
  await topicMenu(page).getByText(en['profile.edit'], { exact: true }).click()
  await expect(page.locator('uni-toast')).toContainText(en['suspended.badge'])
  await expect(editor(page)).toHaveCount(0)
  await expect(topicText(page)).toHaveText(OWN.content)
})

test('the keys of the topic\'s menu reach the text box while it is edited', async ({ page }) => {
  await installTopicFixture(page, { user: AUTHOR })
  await page.goto(topicUrl())
  await openEditor(page)
  const answeredHere = (selector: string) => page.locator(selector).evaluate(target => {
    const event = new KeyboardEvent('keydown', { key: 'F10', shiftKey: true, bubbles: true, cancelable: true })
    target.dispatchEvent(event)
    return event.defaultPrevented
  })
  expect(await answeredHere('.topic-editor textarea')).toBe(false)
  expect(await answeredHere('.post-card')).toBe(true)
})

test('a second press at once does not send the text that has just been replaced', async ({ page }) => {
  const f = await installTopicFixture(page, { user: AUTHOR })
  await page.goto(topicUrl())
  await openEditor(page)
  await editBoard(page, 'local-deals').click()
  Object.assign(f.topic, { content: 'Text of the other tab', edited_at: nextEditedAt() })
  await page.evaluate(() => {
    const save = document.querySelector<HTMLElement>('.topic-editor .editor-btn.primary')!
    new MutationObserver((_, observer) => {
      if (!document.querySelector('.editor-error') || save.getAttribute('aria-disabled') === 'true') return
      observer.disconnect()
      save.click()
    }).observe(document.body, { subtree: true, childList: true, attributes: true })
    save.click()
  })
  await expect(topicText(page)).toHaveText('Text of the other tab')
  expect([f.topic.content, f.topic.category]).toEqual(['Text of the other tab', 'local-deals'])
  expect(f.edits).toHaveLength(2)
})

for (const [list, way] of [
  ['its old board', 'the button of the page'],
  ['all topics', "the browser's back"],
  ['all topics', "the browser's back while it is still out"],
] as const) {
  test(`an edit without an answer, left with ${way}, reaches the list of ${list} once it is looked up`, async ({ page }) => {
    const h = await fixture(page)
    await page.locator('.comp-cancel').click()
    if (list === 'its old board') await page.locator('.board-filters').getByRole('button', { name: en['plaza.category.campus-life'], exact: true }).click()
    const row = page.locator('.topic-row').filter({ hasText: TOPIC.title })
    await row.click()
    await openEditor(page)
    await editBoard(page, 'alumni-career').click()
    await editBox(page).fill('Meet at the Union')
    let answer!: () => void, arrive!: () => void
    h.behavior.loseEdit = true
    if (way.endsWith('still out')) h.behavior.holdEdit = new Promise<void>(resolve => { answer = resolve })
    await pressInEditor(page, 'publish.update')
    if (h.behavior.holdEdit) await expect(editBox(page)).not.toBeEditable()
    else await expect(editor(page).getByRole('alert')).toBeVisible()
    h.behavior.holdTopic = new Promise<void>(resolve => { arrive = resolve })
    if (way === 'the button of the page') {
      await page.locator('.header .back-btn').filter({ visible: true }).click()
      await answerQuestion(page, en['edit.leave'])
    } else await page.goBack()
    await expect(page).toHaveURL(/pages\/plaza\/index/)
    await expect(row).toContainText('Meet at the library')
    if (h.behavior.holdEdit) answer()
    arrive()
    if (list === 'its old board') await expect(row).toHaveCount(0)
    else await expect(row).toContainText('Meet at the Union')
  })
}

test('the home is read once more when an edit that was given up turns out to be stored, and after one made while it was hidden', async ({ page }) => {
  const h = await fixture(page)
  await page.goto('about:blank')
  await page.goto('/#/pages/plaza/index')
  const inCard = (category: string) => page.locator(`[data-board="${category}"] [data-post-id="${TOPIC.id}"]`)
  await inCard('campus-life').click()
  await openEditor(page)
  await editBoard(page, 'alumni-career').click()
  await editBox(page).fill('Meet at the Union')
  h.behavior.loseEdit = true
  await pressInEditor(page, 'publish.update')
  await expect(editor(page).getByRole('alert')).toBeVisible()
  let arrive!: () => void
  h.behavior.holdTopic = new Promise<void>(resolve => { arrive = resolve })
  await page.locator('.header .back-btn').filter({ visible: true }).click()
  await answerQuestion(page, en['edit.leave'])
  await expect(page).toHaveURL(/pages\/plaza\/index/)
  await expect(inCard('campus-life')).toBeVisible()
  arrive()
  await expect(inCard('alumni-career')).toBeVisible()
  await expect(inCard('campus-life')).toHaveCount(0)

  // One that was answered while the home was out of sight is there when it is shown again.
  Object.assign(h.behavior, { loseEdit: false, holdTopic: null })
  await inCard('alumni-career').click()
  await openEditor(page)
  await editBoard(page, 'campus-life').click()
  await pressInEditor(page, 'publish.update')
  await expect(page.locator('.post-board')).toHaveText(en['plaza.category.campus-life'])
  await page.goBack()
  await expect(inCard('campus-life')).toBeVisible()
  await expect(inCard('alumni-career')).toHaveCount(0)
})
