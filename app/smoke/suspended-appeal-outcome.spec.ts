import { test, expect, type Page, type Request } from '@playwright/test'
import en from '../src/composables/i18n/messages/en'
import zh from '../src/composables/i18n/messages/zh'
import { supabaseRefForBuild } from './supabase-ref'
import { CURRENT_CONSENT_VERSION } from '../src/legal'
import { SUSPENSION_REFRESH_INTERVAL_MS } from '../src/utils/suspension'

/*
 * D-78 item 12: the restricted page says when an appeal was refused. The fixture is the one of
 * restricted-account-notice: a synthetic profile, no network beyond the routed stubs.
 */

const REF = supabaseRefForBuild()
const UID = '11111111-1111-4111-8111-111111111111'
const GEN = 'restricted-notice-generation-0001'
const UNTIL = '2100-12-03T12:34:56Z'
const SANCTION = '44444444-4444-4444-8444-444444444444'
const EARLIER = '55555555-5555-4555-8555-555555555555'
const NOTE = 'I sold my own desk and described it honestly.'
const words: Record<'en' | 'zh', Record<string, string>> = { en, zh }

type Read = 'row' | 'none' | 'fail' | 'held'
interface Fixture { lang: 'en' | 'zh'; level: number; note?: string | null; notice?: Read; others?: Read }

const isNoticeRead = (url: string) => url.includes('/rest/v1/notifications') && url.includes('title=eq.appeal_denied')
const isOthersRead = (url: string) => url.includes('/rest/v1/suspensions') && url.includes('appeal_note=not.is.null')
const isSanctionRead = (url: string) => url.includes('/rest/v1/suspensions') && url.includes('level=gte.2')

async function signIn(page: Page, { lang, level, note = NOTE, notice = 'row', others = 'none' }: Fixture) {
  await page.routeWebSocket(/\.supabase\.co(?:[:/]|$)/, socket => socket.close())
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
    localStorage.setItem(`sb-${ref}-auth-token-auth-boundary-v2`, JSON.stringify({ v: 2, mode: 'allowed', generation: gen }))
  }, [REF, UID, GEN, lang] as const)

  const state = { notice, others, noticeReads: 0, othersReads: 0, release: () => {} }
  const held = new Promise<void>(resolve => { state.release = resolve })
  const answer = async (mode: Read, row: unknown) => {
    if (mode === 'held') await held
    if (mode === 'fail') return { status: 503, body: { message: 'unavailable' } }
    return { status: 200, body: mode === 'none' ? [] : [row] }
  }
  await page.route('**/*.supabase.co/**', async route => {
    const url = route.request().url()
    let status = 200
    let body: unknown = []
    if (url.includes('/rpc/get_my_profile')) {
      body = {
        id: UID, nickname: 'Test User', avatar_url: null, tos_version: CURRENT_CONSENT_VERSION,
        suspension_level: level, suspended_until: level === 5 ? 'infinity' : UNTIL,
        is_illini_verified: true, bio: 'hi', location: 'UIUC',
      }
    } else if (isNoticeRead(url)) {
      state.noticeReads += 1;
      ({ status, body } = await answer(state.notice, { id: '66666666-6666-4666-8666-666666666666' }))
    } else if (isOthersRead(url)) {
      state.othersReads += 1;
      ({ status, body } = await answer(state.others, { id: EARLIER }))
    } else if (isSanctionRead(url)) {
      body = {
        id: SANCTION, level, reason: 'Repeated spam listings', category: 'admin',
        started_at: '2100-11-30T12:34:56Z', ends_at: level === 5 ? null : UNTIL, appeal_note: note,
      }
    }
    await route.fulfill({
      status, contentType: 'application/json',
      headers: { 'content-range': '0-0/1' }, body: JSON.stringify(body),
    })
  })
  return state
}

async function open(page: Page) {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/#/pages/suspended/index')
  await expect(page).toHaveURL(/pages\/suspended\/index/)
  await expect(page.getByText('Repeated spam listings')).toBeVisible({ timeout: 15_000 })
}

function appealCard(page: Page, lang: 'en' | 'zh') {
  return {
    denied: page.locator('.card', { hasText: words[lang]['suspended.appealDenied'] }),
    sent: page.locator('.card', { hasText: words[lang]['suspended.appealSent'] }),
  }
}

async function expectDenied(page: Page, lang: 'en' | 'zh') {
  const { denied, sent } = appealCard(page, lang)
  await expect(denied.locator('.card-title')).toHaveText(words[lang]['suspended.appealDenied'])
  await expect(denied.locator('.card-body')).toHaveText(words[lang]['suspended.appealDeniedBody'])
  await expect(sent).toHaveCount(0)
  await expect(page.locator('.appeal-input')).toHaveCount(0)
  const ground = await denied.evaluate(element => getComputedStyle(element).backgroundColor)
  const quiet = await page.locator('.card', { hasText: words[lang]['suspended.whatHappens'] })
    .evaluate(element => getComputedStyle(element).backgroundColor)
  expect(ground).toBe(quiet)
}

async function expectSent(page: Page, lang: 'en' | 'zh') {
  const { denied, sent } = appealCard(page, lang)
  await expect(sent.locator('.card-body')).toHaveText(words[lang]['suspended.appealSentBody'])
  await expect(denied).toHaveCount(0)
}

test.describe('the outcome of an appeal on the restricted page', () => {
  for (const level of [5, 3]) {
    for (const lang of ['en', 'zh'] as const) {
      test(`a refused appeal says it was reviewed (L${level}, ${lang})`, async ({ page }) => {
        const state = await signIn(page, { lang, level })
        await open(page)
        await expectDenied(page, lang)
        // The reads at opening may overlap, and each asks (1) and then (2).
        expect(state.noticeReads).toBeGreaterThanOrEqual(1)
        expect(state.othersReads).toBeGreaterThanOrEqual(1)
      })

      test(`while the outcome is read the card stands without an appeal box or text (L${level}, ${lang})`, async ({ page }) => {
        const state = await signIn(page, { lang, level, notice: 'held' })
        const asked = page.waitForRequest((request: Request) => isNoticeRead(request.url()))
        await page.setViewportSize({ width: 390, height: 844 })
        await page.goto('/#/pages/suspended/index')
        await asked
        await expect(page.getByText('Repeated spam listings')).toBeInViewport()
        await expect(page.locator('.appeal-input')).toHaveCount(0)
        await expect(appealCard(page, lang).sent).toHaveCount(0)
        await expect(appealCard(page, lang).denied).toHaveCount(0)
        state.release()
        await expectDenied(page, lang)
      })

      test(`one tap changes the language and keeps a typed appeal (L${level}, ${lang})`, async ({ page }) => {
        await signIn(page, { lang, level, note: null })
        await open(page)
        const other = lang === 'en' ? 'zh' : 'en'
        const title = level === 5 ? 'suspended.titlePerma' : 'suspended.titleMid'
        await page.locator('.appeal-input textarea').fill('A typed appeal that should stay.')
        const toggle = page.getByRole('button', { name: words[lang]['a11y.langToggle'] })
        await expect(toggle).toBeInViewport()
        const hero = await page.locator('.hero').boundingBox()
        const toggleBox = await toggle.boundingBox()
        expect(toggleBox!.y + toggleBox!.height).toBeLessThanOrEqual(hero!.y + 1)
        await toggle.click()
        await expect(page.locator('.hero-title')).toHaveText(words[other][title])
        await expect(page.locator('.appeal-input textarea')).toHaveValue('A typed appeal that should stay.')
      })

      test(`control: without a notice the appeal stays received (L${level}, ${lang})`, async ({ page }) => {
        await signIn(page, { lang, level, notice: 'none' })
        await open(page)
        await expectSent(page, lang)
      })

      test(`control: a notice about an earlier sanction leaves this appeal received (L${level}, ${lang})`, async ({ page }) => {
        await signIn(page, { lang, level, others: 'row' })
        await open(page)
        await expectSent(page, lang)
      })

      test(`control: a failed read of other sanctions leaves the appeal received (L${level}, ${lang})`, async ({ page }) => {
        await signIn(page, { lang, level, others: 'fail' })
        await open(page)
        await expectSent(page, lang)
      })
    }
  }

  test('a refused appeal stays said when a later read of notices fails', async ({ page }) => {
    await page.clock.install()
    const state = await signIn(page, { lang: 'en', level: 3 })
    let reads = 0
    page.on('request', request => { if (isSanctionRead(request.url())) reads += 1 })
    await open(page)
    await expectDenied(page, 'en')
    // Once refused is known, later reads ask neither (1) nor (2); the reads at opening may overlap.
    const asked = { notices: state.noticeReads, others: state.othersReads }
    state.notice = 'fail'
    const before = reads
    // The page reads again every minute; the second read starts only after the first has ended.
    await expect.poll(async () => {
      await page.clock.runFor(SUSPENSION_REFRESH_INTERVAL_MS)
      return reads
    }).toBeGreaterThanOrEqual(before + 2)
    await expectDenied(page, 'en')
    expect(state.noticeReads).toBe(asked.notices)
    expect(state.othersReads).toBe(asked.others)
  })
})

test.describe('the restricted page shows the member only what concerns them', () => {
  for (const lang of ['en', 'zh'] as const) {
    test(`the page does not hold the word admin (${lang})`, async ({ page }) => {
      await signIn(page, { lang, level: 3 })
      await open(page)
      await expectDenied(page, lang)
      expect(await page.locator('.page').innerText()).not.toMatch(/admin/i)
    })
  }
})

test.describe('an outcome read that a newer read replaces', () => {
  async function setTab(page: Page, state: 'hidden' | 'visible') {
    await page.evaluate(next => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => next })
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => next === 'hidden' })
      document.dispatchEvent(new Event('visibilitychange'))
    }, state)
  }

  test('when the newer read fails, the appeal stays received once the older one ends', async ({ page }) => {
    const state = await signIn(page, { lang: 'en', level: 3, notice: 'held' })
    const asked = page.waitForRequest((request: Request) => isNoticeRead(request.url()))
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/#/pages/suspended/index')
    await asked
    await expect(page.getByText('Repeated spam listings')).toBeVisible()
    // Registered after the fixture, so it answers the next read of the sanction first.
    await page.route(url => isSanctionRead(url.toString()), route => route.fulfill({
      status: 503, contentType: 'application/json', body: JSON.stringify({ message: 'unavailable' }),
    }))
    const failed = page.waitForResponse(response => isSanctionRead(response.url()) && response.status() === 503)
    await setTab(page, 'hidden')
    await setTab(page, 'visible')
    await failed
    const othersAnswered = page.waitForResponse(response => isOthersRead(response.url()))
    state.release()
    await othersAnswered
    await expectSent(page, 'en')
    await expect(page.getByText('Repeated spam listings')).toBeVisible()
  })
})
