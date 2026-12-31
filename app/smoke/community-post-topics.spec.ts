import { test, expect, type Page } from '@playwright/test'
import { supabaseRefForBuild } from './supabase-ref'
import { CURRENT_CONSENT_VERSION } from '../src/legal'
import en from '../src/composables/i18n/messages/en'
import zh from '../src/composables/i18n/messages/zh'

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
async function fixture(page: Page, lang: 'en' | 'zh' = 'en', shared = { writes: [] as Record<string, unknown>[], posts: [TOPIC, LEGACY] }) {
  const { writes, posts } = shared
  const searches: Record<string, unknown>[] = []
  const behavior = { failPublish: false, failRecovery: false, persistOnFailure: true, holdPublish: null as Promise<void> | null, suspectedAd: false }
  await openPlazaComposer(page, async () => {
    await page.route(/\/api\/(moderate|translate)(?:\?|$)/, route => route.fulfill({ contentType: 'application/json', body: JSON.stringify({ flagged: false, categories: behavior.suspectedAd ? ['spam_ad'] : [] }) }))
    await page.route('**/rest/v1/rpc/search_community_posts', route => {
      const query = route.request().postDataJSON(); searches.push(query)
      return route.fulfill({ contentType: 'application/json', body: JSON.stringify(posts.filter(post => post.category === query.category_in && post.title?.includes('Quantum'))) })
    })
    await page.route('**/rest/v1/posts?**', async route => {
      const request = route.request(), url = new URL(request.url())
      let body: unknown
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
    await search.fill('Quantum')
    await expect.poll(() => h.searches.length).toBeGreaterThan(0)
    expect(h.searches.at(-1)?.category_in).toBe('campus-life')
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
