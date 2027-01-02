import { test, expect, type Page } from '@playwright/test'
import { supabaseRefForBuild } from './supabase-ref'
import { CURRENT_CONSENT_VERSION } from '../src/legal'
import { installTopicFixture, text, topicUrl } from './community-topic-fixture'

// Mocked HTTP sessions must never reach the hosted Realtime service.
test.beforeEach(async ({ page }) => {
  await page.routeWebSocket(/\.supabase\.co(?:[:/]|$)/, socket => socket.close())
})

/**
 * The translate control must not tell a signed-out reader it worked.
 *
 * Measured on production 2026-09-04, on the only live listing (a Chinese one):
 * tapping 文A while signed out flipped the glyph to A文 — the "showing the
 * translation" state — over completely unchanged Chinese, and issued no
 * request at all. /api/translate answers 401 without a session, and
 * toggleTranslate() flipped `translated` before asking, so the failure landed
 * in a ref nobody rendered.
 *
 * That matters more here than it looks: this is a bilingual campus
 * marketplace, every visitor is signed out before they sign up, and every
 * /share/ link opens signed out. The three sibling actions on that same screen
 * — Save, Report, Chat with Seller — all route to /pages/login/index?intent=…
 * when tapped signed out. Translate was the only one that lied instead.
 *
 * Session seeding is the recipe from a11y-authenticated.spec.ts: the boundary
 * key is `<storageKey>-auth-boundary-v2`, its generation must match the
 * envelope's or the fail-closed adapter drops the session, and tos_version
 * must equal CURRENT_CONSENT_VERSION or the consent gate takes the page.
 */

const REF = supabaseRefForBuild()
const UID = '11111111-1111-4111-8111-111111111111'
const GEN = 'translate-gate-generation-0001'
const ITEM = '77777777-7777-4777-8777-777777777777'

const ZH_TITLE = '宠物航空箱 XL'
const ZH_DESC = '宠物航空箱，九成新，校内自取'
const EN_TITLE = 'Pet Airline Carrier XL'

const PROFILE = {
  id: UID, nickname: 'Test User', avatar_url: null, tos_version: CURRENT_CONSENT_VERSION,
  suspension_level: 0, suspended_until: null, is_illini_verified: true, bio: 'hi', location: 'UIUC',
}

/*
 * source_lang 'zh' with only the zh key is the exact shape migration
 * 20260903061500 leaves behind, and the shape every Chinese listing on
 * production is in: there is no stored English, so the screen has nothing to
 * fall back to and the endpoint is the only way to read it.
 */
const ITEM_ROW = {
  id: ITEM, user_id: UID, title: ZH_TITLE, description: ZH_DESC,
  source_lang: 'zh',
  title_i18n: { zh: ZH_TITLE }, description_i18n: { zh: ZH_DESC },
  price: 120, category: 'other', condition: 'new', status: 'active', listing_type: 'sell',
  location: 'Illini Union', location_verified: false, images: [], image_dimensions: null,
  view_count: 4, favorite_count: 0, negotiable: true,
  created_at: '2026-08-31T05:27:44Z', updated_at: '2026-08-31T05:27:44Z', profile: PROFILE,
}

function fixtureFor(path: string): unknown {
  if (path.includes('/rest/v1/items')) return [ITEM_ROW]
  if (path.includes('/rest/v1/profiles')) return [PROFILE]
  if (path.includes('get_my_profile')) return PROFILE
  return []
}

async function serve(page: Page, translateCalls: string[]) {
  await page.route('**/*.supabase.co/**', async (route) => {
    const path = route.request().url().replace(/^https:\/\/[^/]+/, '')
    const fixture = fixtureFor(path)
    const wantsObject = (route.request().headers()['accept'] || '').includes('vnd.pgrst.object+json')
    const body = wantsObject && Array.isArray(fixture) ? (fixture[0] ?? null) : fixture
    await route.fulfill({
      status: 200, contentType: 'application/json',
      headers: { 'content-range': '0-1/2' }, body: JSON.stringify(body),
    })
  })
  await page.route('**/api/translate', async (route) => {
    translateCalls.push(route.request().method())
    await route.fulfill({
      status: 200, contentType: 'application/json',
      body: JSON.stringify({ translated: EN_TITLE }),
    })
  })
}

async function seedAnonymous(page: Page) {
  await page.addInitScript(() => {
    localStorage.setItem('welcomed', '1')
    localStorage.setItem('lang', 'en')
    localStorage.setItem('theme_pref', 'light')
  })
}

async function seedSession(page: Page) {
  await page.addInitScript(([ref, uid, gen]) => {
    localStorage.setItem('welcomed', '1')
    localStorage.setItem('lang', 'en')
    localStorage.setItem('theme_pref', 'light')
    localStorage.setItem(`sb-${ref}-auth-token`, JSON.stringify({
      tag: 'caaci-auth-value-v2', generation: gen,
      value: JSON.stringify({
        access_token: 'stub', token_type: 'bearer', expires_in: 3600,
        expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: 'stub',
        user: { id: uid, email: 'a@illinois.edu', aud: 'authenticated', role: 'authenticated' },
      }),
    }))
    localStorage.setItem(`sb-${ref}-auth-token-auth-boundary-v2`, JSON.stringify({
      v: 2, mode: 'allowed', generation: gen,
    }))
  }, [REF, UID, GEN] as const)
}

test('a signed-out reader is sent to sign in, not shown a fake translation', async ({ page }) => {
  const translateCalls: string[] = []
  await seedAnonymous(page)
  await serve(page, translateCalls)

  await page.goto(`/#/pages/detail/index?id=${ITEM}`, { waitUntil: 'domcontentloaded' })
  await expect(page.locator('.translate-btn'), 'the listing must render before the control is tapped')
    .toBeVisible({ timeout: 20_000 })

  await page.locator('.translate-btn').click()

  await expect(page, 'tapping translate signed out must route to login, the way Save and Report do')
    .toHaveURL(/\/pages\/login\/index/, { timeout: 15_000 })
  expect(translateCalls, 'no translation can be requested without a session').toEqual([])
})

test('the control does not claim the translated state it could not reach', async ({ page }) => {
  const translateCalls: string[] = []
  await seedAnonymous(page)
  await serve(page, translateCalls)

  await page.goto(`/#/pages/detail/index?id=${ITEM}`, { waitUntil: 'domcontentloaded' })
  await expect(page.locator('.translate-btn')).toBeVisible({ timeout: 20_000 })
  await expect(page.locator('.translate-btn')).toContainText('Translate')

  await page.locator('.translate-btn').click()
  await page.waitForTimeout(2_000)

  /*
   * The bug was exactly this: A文 (the "showing translation" glyph) over text
   * that never changed. Whether the page has navigated away or stayed put, the
   * one thing that must never be true is the control claiming a state the
   * content is not in.
   */
  const stillOnDetail = /pages\/detail\/index/.test(page.url())
  if (stillOnDetail) {
    await expect(page.locator('.translate-btn'), 'the glyph must not flip when nothing was translated')
      .not.toContainText('Original')
  }
})

test('a partial Chinese map automatically fills English even with a Latin model name', async ({ page }) => {
  const translateCalls: string[] = []
  await seedSession(page)
  await serve(page, translateCalls)

  await page.goto(`/#/pages/detail/index?id=${ITEM}`, { waitUntil: 'domcontentloaded' })
  await expect(page.locator('.translate-btn')).toBeVisible({ timeout: 20_000 })
  await expect(page.locator('body'), 'a signed-in reader gets the real translation')
    .toContainText(EN_TITLE, { timeout: 20_000 })
  expect(translateCalls.length, 'the endpoint must actually be called').toBeGreaterThan(0)
})


test('a signed-out visitor reads durable English counterparts without paid translation calls',async({page})=>{
 const calls:string[]=[];await seedAnonymous(page);await serve(page,calls)
 await page.route('**/rest/v1/items?**',route=>route.fulfill({contentType:'application/json',body:JSON.stringify({...ITEM_ROW,title_i18n:{en:EN_TITLE,zh:ZH_TITLE},description_i18n:{en:'Pet carrier, lightly used. Campus pickup.',zh:ZH_DESC}})}))
 await page.goto(`/#/pages/detail/index?id=${ITEM}`)
 await expect(page.locator('.title')).toHaveText(EN_TITLE)
 await expect(page.locator('body')).toContainText('Pet carrier, lightly used. Campus pickup.')
 expect(calls).toEqual([])
})

test('translation failure remains visible and can be retried before showing the original',async({page})=>{
 await seedSession(page);await serve(page,[])
 await page.route('**/api/translate',r=>r.fulfill({json:{skipped:true,reason:'upstream_503'}}))
 await page.goto(`/#/pages/detail/index?id=${ITEM}`)
 await expect(page.locator('.translation-notice')).toContainText('Original text is shown')
 await page.getByRole('button',{name:'Translate',exact:true}).click()
 await expect(page.locator('.uni-simple-toast__text')).toContainText('Translation could not finish')
 await expect(page.getByRole('button',{name:'Translate',exact:true})).toBeEnabled()
 await page.route('**/api/translate',r=>r.fulfill({json:{translated:r.request().postDataJSON().text===ZH_TITLE?EN_TITLE:'Pet carrier, excellent condition, campus pickup'}}))
 await page.getByRole('button',{name:'Translate',exact:true}).click()
 await expect(page.locator('.title')).toHaveText(EN_TITLE)
 await expect(page.locator('.translation-notice')).toHaveCount(0)
 await page.getByRole('button',{name:'Original',exact:true}).click()
 await expect(page.locator('.title')).toHaveText(ZH_TITLE)
 await page.getByRole('button',{name:'Translation',exact:true}).click()
 await expect(page.locator('.title')).toHaveText(EN_TITLE)
})

/*
 * D-78 item 21: on a topic and on an update in the community list, a translation that could not finish leaves the
 * author's words as they are, says so under them, and the button offers to try again. An English translation may keep
 * a Chinese name.
 */
test.describe('a translation of a topic or an update that could not finish', () => {
  const AUTHORED = '\u5b66\u6821\u9644\u8fd1\u7684\u516c\u5bd3\u8fd8\u6709\u7a7a\u623f\u5417'
  const ENGLISH = 'Are there still rooms in the apartments near campus?'
  const WITH_A_NAME = 'Is the apartment above \u5c0f\u80a5\u7f8a still free?'
  const MOSTLY_CHINESE = '\u5b66\u6821\u9644\u8fd1\u7684\u516c\u5bd3 ok'
  type Answer = 'skipped' | 503 | { translated: string }

  async function open(page: Page, where: 'topic' | 'list', stored?: string) {
    const fixture = await installTopicFixture(page)
    Object.assign(fixture.topic, {
      title: null, category: null, content: AUTHORED, source_lang: 'zh', content_i18n: stored ? { zh: AUTHORED, en: stored } : null,
    })
    const endpoint = { answer: 'skipped' as Answer, calls: 0, held: null as Promise<void> | null }
    await page.route('**/api/translate', async route => {
      endpoint.calls += 1
      if (endpoint.held) await endpoint.held
      if (endpoint.answer === 503) return route.fulfill({ status: 503, contentType: 'application/json', body: '{"error":"unavailable"}' })
      return route.fulfill({ json: endpoint.answer === 'skipped' ? { skipped: true, reason: 'upstream_503' } : endpoint.answer })
    })
    // The page asks for a translation of a text in the other language by itself once, as it opens.
    const firstAsked = stored ? null : page.waitForResponse('**/api/translate')
    await page.goto(where === 'topic' ? topicUrl() : '/#/pages/plaza/index?view=all')
    await firstAsked
    const card = where === 'topic' ? page.locator('.post-card') : page.locator('.post-card').first()
    const parts = where === 'topic'
      ? { content: card.locator('.content-wrap .content'), button: card.locator('.translate-btn') }
      : { content: card.locator('.post-content'), button: card.locator('.pc-translate') }
    const line = card.getByRole('status').filter({ hasText: text('detail.translationFailed') })
    const tap = async () => {
      const answered = page.waitForResponse('**/api/translate')
      await parts.button.click()
      await answered
    }
    return { endpoint, ...parts, line, tap }
  }

  for (const where of ['topic', 'list'] as const) {
    test(`the author's words stay, a line says so and the button tries again (${where})`, async ({ page }) => {
      const { endpoint, content, button, line, tap } = await open(page, where)
      await expect(content).toHaveText(AUTHORED)
      await tap()
      await expect(content).toHaveText(AUTHORED)
      await expect(line).toBeVisible()
      await expect(button).toHaveText(text('home.retry'))

      endpoint.answer = 503
      let release!: () => void
      endpoint.held = new Promise<void>(resolve => { release = resolve })
      const asked = page.waitForRequest('**/api/translate')
      const answered = page.waitForResponse('**/api/translate')
      await button.click()
      await asked
      await expect(button).toHaveText(text('detail.translating'))
      release()
      await answered
      endpoint.held = null
      await expect(content).toHaveText(AUTHORED)
      await expect(line).toBeVisible()
      await expect(button).toHaveText(text('home.retry'))

      endpoint.answer = { translated: ENGLISH }
      await tap()
      await expect(content).toHaveText(ENGLISH)
      await expect(line).toHaveCount(0)
      await expect(button).toHaveText(text('detail.showOriginal'))
    })

    test(`an English translation that keeps a Chinese name is shown (${where})`, async ({ page }) => {
      const { endpoint, content, button, line, tap } = await open(page, where)
      endpoint.answer = { translated: WITH_A_NAME }
      await tap()
      await expect(content).toHaveText(WITH_A_NAME)
      await expect(line).toHaveCount(0)
      await expect(button).toHaveText(text('detail.showOriginal'))
    })

    test(`an answer mostly in Chinese is no translation: the author's words stay, with the line and the retry (${where})`, async ({ page }) => {
      const { endpoint, content, button, line, tap } = await open(page, where)
      endpoint.answer = { translated: MOSTLY_CHINESE }
      await tap()
      await expect(content).toHaveText(AUTHORED)
      await expect(line).toBeVisible()
      await expect(button).toHaveText(text('home.retry'))
    })

    test(`a stored English version is shown without asking for a translation (${where})`, async ({ page }) => {
      const { endpoint, content, button } = await open(page, where, ENGLISH)
      await expect(content).toHaveText(ENGLISH)
      await button.click()
      await expect(content).toHaveText(AUTHORED)
      await button.click()
      await expect(content).toHaveText(ENGLISH)
      expect(endpoint.calls).toBe(0)
    })
  }

  // The text, the line and the button follow one outcome: a translation the page asked for by itself that arrives after
  // the button's failed is shown, and the failure is over.
  for (const where of ['topic', 'list'] as const) {
    test(`a translation asked for by the page that arrives after a failed one is shown without the failure (${where})`, async ({ page }) => {
      const fixture = await installTopicFixture(page)
      Object.assign(fixture.topic, { title: null, category: null, content: AUTHORED, source_lang: 'zh', content_i18n: null })
      // The page's own request waits for release(); the button's answers 503 at once.
      let release!: () => void
      const held = new Promise<void>(resolve => { release = resolve })
      let calls = 0
      await page.route('**/api/translate', async route => {
        calls += 1
        if (calls > 1) return route.fulfill({ status: 503, contentType: 'application/json', body: '{"error":"unavailable"}' })
        await held
        return route.fulfill({ json: { translated: ENGLISH } })
      })
      const firstAsked = page.waitForRequest('**/api/translate')
      await page.goto(where === 'topic' ? topicUrl() : '/#/pages/plaza/index?view=all')
      await firstAsked
      const card = where === 'topic' ? page.locator('.post-card') : page.locator('.post-card').first()
      const content = where === 'topic' ? card.locator('.content-wrap .content') : card.locator('.post-content')
      const button = where === 'topic' ? card.locator('.translate-btn') : card.locator('.pc-translate')
      const line = card.getByRole('status').filter({ hasText: text('detail.translationFailed') })
      await expect(content).toHaveText(AUTHORED)

      const failed = page.waitForResponse(response => response.url().includes('/api/translate') && response.status() === 503)
      await button.click()
      await failed
      await expect(content).toHaveText(AUTHORED)
      await expect(line).toBeVisible()
      await expect(button).toHaveText(text('home.retry'))

      const late = page.waitForResponse(response => response.url().includes('/api/translate') && response.status() === 200)
      release()
      await late
      await expect(content).toHaveText(ENGLISH)
      await expect(line).toHaveCount(0)
      await expect(button).toHaveText(text('detail.showOriginal'))
      await button.click()
      await expect(content).toHaveText(AUTHORED)
      await expect(line).toHaveCount(0)
      await expect(button).toHaveText(text('detail.showTranslation'))
      expect(calls).toBe(2)
    })
  }
})
