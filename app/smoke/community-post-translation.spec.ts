import { test, expect, type Page } from '@playwright/test'
import { supabaseRefForBuild } from './supabase-ref'
import { CURRENT_CONSENT_VERSION } from '../src/legal'

// Mocked HTTP sessions must never reach the hosted Realtime service.
test.beforeEach(async ({ page }) => {
  await page.routeWebSocket(/\.supabase\.co(?:[:/]|$)/, socket => socket.close())
})

const REF = supabaseRefForBuild()
const UID = '11111111-1111-4111-8111-111111111111'
const GEN = 'post-translation-generation-0001'
const PROFILE = {
  id: UID, nickname: 'Test User', avatar_url: null, tos_version: CURRENT_CONSENT_VERSION,
  suspension_level: 0, suspended_until: null, is_illini_verified: true, bio: 'hi', location: 'UIUC',
}
type Lang = 'en' | 'zh'
const NEW_TOPIC = { en: 'New topic', zh: '\u53D1\u8BDD\u9898' }
const UPDATE = { en: 'Update', zh: '\u52A8\u6001' }
const COMMUNITY = { en: 'Community', zh: '\u793E\u533A' }
// An update as its author writes it, and how it reads in the other language.
const UPDATES = {
  zh: { body: '\u51FA\u4E00\u8F86\u4E8C\u624B\u81EA\u884C\u8F66\uFF0C\u5468\u4E94\u4E0B\u5348\u53EF\u4EE5\u6765\u53D6', other: 'Selling a used bike, pickup on Friday afternoon.' },
  en: { body: 'Selling a desk lamp, pickup near Grainger on Friday.', other: '\u51FA\u4E00\u76CF\u53F0\u706F\uFF0C\u5468\u4E94\u5728 Grainger \u9644\u8FD1\u53D6' },
}
const BLANK = {
  title: null, category: null, images: [], image_dimensions: null, content_i18n: null, like_count: 0, comment_count: 0,
  is_official: false, is_pinned: false, status: 'active', created_at: '2026-12-23T00:00:00Z', profile: PROFILE,
}

// A signed-in member in front of a stub of the API: the topics it holds, every topic sent to it, every later write
// of a topic, every text sent for translation, and what the translator answers.
async function community(page: Page, lang: Lang) {
  const rows: Array<Record<string, unknown>> = [], posted: Array<Record<string, unknown>> = []
  const rewrites: string[] = [], asked: Array<{ text: string; target: string }> = []
  const renderings = new Map<string, string>()
  await page.addInitScript(([ref, uid, gen, lang]) => {
    // The language is seeded once, so a test can change it and load the page again.
    if (!sessionStorage.getItem('seeded')) {
      sessionStorage.setItem('seeded', '1')
      localStorage.setItem('lang', lang)
    }
    localStorage.setItem('welcomed', '1')
    localStorage.setItem('theme_pref', 'light')
    localStorage.setItem(`sb-${ref}-auth-token`, JSON.stringify({
      tag: 'caaci-auth-value-v2', generation: gen,
      value: JSON.stringify({
        access_token: 'stub', token_type: 'bearer', expires_in: 3600,
        expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: 'r',
        user: { id: uid, email: 'member@example.invalid', aud: 'authenticated', role: 'authenticated' },
      }),
    }))
    localStorage.setItem(`sb-${ref}-auth-token-auth-boundary-v2`, JSON.stringify({
      v: 2, mode: 'allowed', generation: gen,
    }))
  }, [REF, UID, GEN, lang] as const)
  await page.route('**/*.supabase.co/**', route => route.fulfill({
    status: 200, contentType: 'application/json', headers: { 'content-range': '0-0/1' },
    body: JSON.stringify(route.request().url().includes('/rpc/get_my_profile') ? PROFILE : []),
  }))
  await page.route(/\/api\/moderate(?:\?|$)/, route => route.fulfill({
    contentType: 'application/json', body: JSON.stringify({ flagged: false, categories: [] }),
  }))
  await page.route(/\/api\/translate(?:\?|$)/, route => {
    const { text, target } = route.request().postDataJSON()
    asked.push({ text, target })
    return route.fulfill({ contentType: 'application/json', body: JSON.stringify({ translated: renderings.get(`${target}:${text}`) ?? '' }) })
  })
  await page.route('**/rest/v1/posts?**', route => {
    const request = route.request(), url = new URL(request.url())
    if (request.method() === 'POST') {
      const row = { ...BLANK, ...request.postDataJSON() }
      posted.push(request.postDataJSON())
      rows.unshift(row)
      return route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify(row) })
    }
    if (['PATCH', 'PUT', 'DELETE'].includes(request.method())) {
      rewrites.push(`${request.method()} ${url.search}`)
      return route.fulfill({
        status: 403, contentType: 'application/json',
        body: JSON.stringify({ code: '42501', details: null, hint: null, message: 'permission denied for table posts' }),
      })
    }
    const wanted = url.searchParams.get('id')
    const found = rows.filter(row => !wanted || wanted === `eq.${row.id}`)
    const body = request.headers().accept?.includes('vnd.pgrst.object') ? found[0] ?? null : found
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) })
  })
  return { rows, posted, rewrites, asked, renderings }
}

async function publishUpdate(page: Page, lang: Lang, body: string) {
  await page.goto('/#/pages/plaza/index?view=all')
  // An empty list offers the composer twice: from its empty state and from the floating button.
  await page.getByRole('button', { name: NEW_TOPIC[lang], exact: true }).filter({ visible: true }).first().click({ timeout: 15_000 })
  const composer = page.locator('.composer-fullpage')
  await composer.getByRole('button', { name: UPDATE[lang], exact: true }).click()
  await page.locator('.comp-textarea textarea').fill(body)
  await page.locator('.comp-submit').click()
  await expect(composer).toHaveCount(0)
}

for (const [width, lang] of [[390, 'zh'], [390, 'en'], [1280, 'zh'], [1280, 'en']] as const) {
  const other: Lang = lang === 'zh' ? 'en' : 'zh'
  test(`an update written in ${lang} is sent once and reads in both languages at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 })
    const suffix = width === 1280 ? '-desktop' : ''
    const { body, other: rendering } = UPDATES[lang]
    const h = await community(page, lang)
    await publishUpdate(page, lang, body)
    await expect(page).toHaveURL(new RegExp(`pages/post/index.*id=${h.posted[0].id}`))
    const shown = page.locator('.content-wrap .content')
    await expect(shown).toHaveText(body)
    await expect(page.locator('.header-title')).toHaveText(COMMUNITY[lang])
    // The author sends the text once, under its own language: translations are written by the server.
    expect(h.posted).toHaveLength(1)
    expect(h.posted[0]).toMatchObject({ content: body, content_i18n: { [lang]: body }, source_lang: lang })
    expect(Object.keys(h.posted[0].content_i18n as Record<string, string>)).toEqual([lang])
    expect(h.asked.filter(request => request.text === body)).toEqual([])
    expect(h.rewrites).toEqual([])
    await page.screenshot({ path: `test-results/visual/D71.1/${lang}-update-in-${lang}${suffix}.png` })

    // The other language reads the English the server has written for a Chinese update. An English update is
    // not translated by the server, so a Chinese reader gets the translation made when the update is viewed.
    if (lang === 'zh') h.rows[0].content_i18n = { zh: body, en: rendering }
    else h.renderings.set(`zh:${body}`, rendering)
    await page.evaluate(next => localStorage.setItem('lang', next), other)
    await page.reload()
    await expect(page.locator('.header-title')).toHaveText(COMMUNITY[other])
    await expect(shown).toHaveText(rendering)
    await page.screenshot({ path: `test-results/visual/D71.1/${lang}-update-in-${other}${suffix}.png` })
    expect(h.rewrites).toEqual([])
  })
}
