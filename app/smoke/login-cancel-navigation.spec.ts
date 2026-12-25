import { readFileSync } from 'node:fs'
import { test, expect, type Page } from '@playwright/test'
import en from '../src/composables/i18n/messages/en'
import zh from '../src/composables/i18n/messages/zh'
import { SIGN_IN_EMAIL } from './sign-in-fixture'

test.use({ browserName: process.env.UI_AUDIT_BROWSER === 'chromium' ? 'chromium' : 'webkit' })
const home = /#\/(pages\/index\/index)?$/
type Lang = 'en' | 'zh'
const say = (lang: Lang, key: string) => ((lang === 'zh' ? zh : en) as Record<string, string>)[key]

async function anonymous(page: Page, lang: Lang = 'en') {
  await page.addInitScript(lang => {
    localStorage.setItem('welcomed', '1')
    localStorage.setItem('lang', lang)
  }, lang)
  await page.routeWebSocket(/supabase\.co/, socket => socket.close())
  await page.route('**/*.supabase.co/**', route => route.fulfill({ contentType:'application/json', body:'[]' }))
  await page.route(url => url.pathname.startsWith('/api/'), route => route.fulfill({ contentType:'application/json', body:'{}' }))
}

test('cancel publishing login returns to browsing without a loop', async ({ page }) => {
  await anonymous(page)
  await page.goto('/#/pages/index/index')
  await page.getByRole('button', {name:'Post', exact:true}).click()
  await expect(page.getByRole('textbox',{name:'Email',exact:true})).toBeVisible()
  await page.getByRole('button',{name:'Go back',exact:true}).click()
  await expect(page).toHaveURL(home, {timeout:5000})
  await expect(page.getByRole('button',{name:'Search',exact:true})).toBeVisible()
  // Reopening a protected tab must require login again, rather than expose it.
  await page.getByRole('button',{name:'Post',exact:true}).click()
  await expect(page.getByRole('textbox',{name:'Email',exact:true})).toBeVisible()
})

for (const cancel of ['button','browser'] as const) for (const [name,target] of [
  ['listing edit','/pages/publish/edit?id=22222222-2222-4222-8222-222222222222'],
  ['profile edit','/pages/profile/edit'],
] as const) test(`cancel ${name} login by ${cancel} returns to the preceding public page`,async({page})=>{
  await anonymous(page)
  await page.goto('/#/pages/index/index')
  await expect(page.getByRole('button',{name:'Search',exact:true})).toBeVisible()
  // Use the browser route entry: compiled builds do not expose window.uni.
  await page.evaluate(url=>{ window.location.hash = url },target)
  await expect(page.getByRole('textbox',{name:'Email',exact:true})).toBeVisible()
  if(cancel==='button') await page.getByRole('button',{name:'Go back',exact:true}).click()
  else await page.goBack()
  await expect(page).toHaveURL(home,{timeout:5000})
  await expect(page.getByRole('button',{name:'Search',exact:true})).toBeVisible()
})

test('cancel login from a public account tab preserves that tab',async({page})=>{
  await anonymous(page)
  await page.goto('/#/pages/profile/index')
  await page.getByRole('button',{name:'Sign In',exact:true}).click()
  await expect(page.getByRole('textbox',{name:'Email',exact:true})).toBeVisible()
  await page.getByRole('button',{name:'Go back',exact:true}).click()
  await expect(page).toHaveURL(/pages\/profile\/index$/)
  await expect(page.getByRole('button',{name:'Sign In',exact:true})).toBeVisible()
})

/*
 * Google does not answer from everywhere. The browser then keeps trying for a minute or more with
 * the login page still on the screen, so the page stops waiting by itself after ten seconds.
 */
test.describe('the trip to Google', () => {
  const LOGIN = '/#/pages/login/index'
  const AUTHORIZE = '**/auth/v1/authorize?**'
  const GOOGLE = { contentType: 'text/html', body: '<title>Google</title>' }
  const PASSWORD = 'Synthetic-pass-1'
  // An answer that still counted would have moved the browser within this time.
  const SETTLE = 1_500
  const PICTURE = readFileSync('src/static/app-icon-192.png')
  const LAMP = {
    id: '88888888-8888-4888-8888-888888888888', user_id: '99999999-9999-4999-8999-999999999999', title: 'Desk lamp', description: '',
    price: 15, category: 'furniture', condition: 'good', status: 'active', listing_type: 'sell', location: 'UIUC', negotiable: true,
    images: ['https://00000000000000000000.supabase.co/storage/v1/object/public/item-images/items/99999999-9999-4999-8999-999999999999/lamp.jpg'],
    image_dimensions: [{ w: 192, h: 192 }], view_count: 0, favorite_count: 0,
    created_at: '2026-12-01T00:00:00Z', updated_at: '2026-12-01T00:00:00Z',
  }

  const emailBox = (page: Page, lang: Lang) => page.getByRole('textbox', { name: say(lang, 'login.email'), exact: true })
  const passwordBox = (page: Page) => page.locator('input[type="password"]')
  const googleButton = (page: Page) => page.locator('.google-btn')
  // A click otherwise ends only when the browser has arrived somewhere.
  const tapGoogle = (page: Page) => googleButton(page).click({ noWaitAfter: true })
  const message = (page: Page) => page.locator('.form-error')
  const wechatLine = (page: Page) => page.locator('.wechat-helper')

  async function expectForm(page: Page, lang: Lang, state: 'locked' | 'usable') {
    const enabled = state === 'usable'
    await expect(emailBox(page, lang)).toBeEnabled({ enabled })
    await expect(page.locator('.submit-btn')).toBeEnabled({ enabled })
    // The arrow is no form control. Its class alone says that it does nothing.
    const arrow = page.getByRole('button', { name: say(lang, 'a11y.back'), exact: true })
    if (enabled) await expect(arrow).not.toHaveClass(/disabled/)
    else await expect(arrow).toHaveClass(/disabled/)
  }

  /** Opens a tab of the login page, types into it, and stops the page's clock. */
  async function typeInto(page: Page, lang: Lang, mode: 'login' | 'signup') {
    await page.clock.install({ time: new Date('2026-12-25T12:00:00Z') })
    await anonymous(page, lang)
    await page.goto(`${LOGIN}?mode=${mode}`, { waitUntil: 'networkidle' })
    await emailBox(page, lang).fill(SIGN_IN_EMAIL)
    await passwordBox(page).fill(PASSWORD)
    await page.clock.pauseAt(new Date('2026-12-25T12:10:00Z'))
  }

  /*
   * Taps Google, and the trip comes to nothing: the browser stays where it is and the page is told
   * nothing, as while nobody answers. The request is not held open for this, because the clock of a
   * page that is on its way elsewhere cannot be moved from here.
   */
  async function goUnanswered(page: Page) {
    let asked = 0
    await page.route(AUTHORIZE, route => { asked++; return route.abort('aborted') })
    await tapGoogle(page)
    await expect.poll(() => asked).toBe(1)
  }

  /** Lets time pass on the page: tried until it takes, which it does once the browser has given the trip up. */
  async function pass(page: Page, ms: number) {
    const now = () => page.evaluate(() => Date.now())
    const later = await now() + ms
    await expect(async () => {
      await page.clock.fastForward(ms)
      expect(await now()).toBe(later)
    }).toPass({ timeout: 20_000 })
  }

  const showPage = (page: Page, persisted: boolean) => page.evaluate(persisted => {
    window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted }))
  }, persisted)

  for (const lang of ['zh', 'en'] as const) for (const mode of ['login', 'signup'] as const) {
    test(`${lang}: without an answer the ${mode === 'login' ? 'sign-in' : 'sign-up'} tab is usable again after ten seconds, as it was left and with a message`, async ({ page }) => {
      await typeInto(page, lang, mode)
      await goUnanswered(page)
      await pass(page, 9_000)
      await expectForm(page, lang, 'locked')
      await expect(message(page)).toHaveCount(0)

      await pass(page, 2_000)
      await expectForm(page, lang, 'usable')
      await expect(message(page)).toHaveText(say(lang, 'login.googleUnreachable'))
      await expect(message(page)).toBeInViewport({ ratio: 1 })
      // A box shows a text that the page has changed only a moment later, so time passes first.
      await pass(page, 1_000)
      await expect(emailBox(page, lang)).toHaveValue(SIGN_IN_EMAIL)
      await expect(passwordBox(page)).toHaveValue(PASSWORD)

      // Another try starts without the message of the last one.
      await tapGoogle(page)
      await expectForm(page, lang, 'locked')
      await expect(message(page)).toHaveCount(0)
    })
  }

  test('an answer that comes after the message leaves the page and what was typed alone', async ({ page }) => {
    let answer = () => {}
    let asked = 0, answered = 0
    const held = new Promise<void>(resolve => { answer = resolve })
    await anonymous(page)
    await page.route(AUTHORIZE, async route => {
      asked++
      await held
      await route.fulfill(GOOGLE)
      answered++
    })
    await page.goto(LOGIN, { waitUntil: 'networkidle' })
    await emailBox(page, 'en').fill(SIGN_IN_EMAIL)
    await tapGoogle(page)
    await expect.poll(() => asked).toBe(1)
    // These ten seconds are real ones: the browser is on its way to Google until the page stops it.
    await expect(message(page)).toBeVisible({ timeout: 40_000 })
    await passwordBox(page).fill(PASSWORD)

    const visited: string[] = []
    page.on('framenavigated', frame => { if (frame === page.mainFrame()) visited.push(frame.url()) })
    answer()
    await expect.poll(() => answered).toBe(1)
    await page.waitForTimeout(SETTLE)
    expect(visited, 'the late answer took the browser away').toEqual([])
    await expect(emailBox(page, 'en')).toHaveValue(SIGN_IN_EMAIL)
    await expect(passwordBox(page)).toHaveValue(PASSWORD)
  })

  /** Opens the login page above the listings, one of which waits for its picture, and stops the page's clock. */
  async function openAboveFeed(page: Page) {
    const pictures = { asked: 0, answered: false }
    await page.clock.install({ time: new Date('2026-12-25T12:00:00Z') })
    await page.addInitScript(() => {
      const stop = window.stop.bind(window), counted = window as unknown as { stops: number }
      counted.stops = 0
      window.stop = () => { counted.stops++; stop() }
    })
    await anonymous(page)
    await page.route('**/rest/v1/items?**', route => route.fulfill({ contentType: 'application/json', body: JSON.stringify([LAMP]) }))
    await page.route('**/storage/v1/**', route => {
      pictures.asked++
      if (pictures.answered) return route.fulfill({ contentType: 'image/png', body: PICTURE })
    })
    await page.goto('/#/pages/index/index')
    await expect(page.getByText(LAMP.title)).toBeVisible()
    await expect.poll(() => pictures.asked).toBe(1)
    // Reached this way, the login page lies above pages that stay loaded.
    await page.getByRole('button', { name: say('en', 'nav.profile'), exact: true }).click()
    await page.getByRole('button', { name: 'Sign In', exact: true }).click()
    await expect(googleButton(page)).toBeVisible()
    await page.clock.pauseAt(new Date('2026-12-25T12:10:00Z'))
    return pictures
  }
  const stops = (page: Page) => page.evaluate(() => (window as unknown as { stops: number }).stops)

  test('the picture of the page underneath, cut off as the wait ends, is there on the way back', async ({ page }) => {
    const pictures = await openAboveFeed(page)
    await goUnanswered(page)
    pictures.answered = true
    await pass(page, 11_000)
    await expect(message(page)).toBeVisible()
    expect(await stops(page)).toBe(1)
    await page.clock.resume()
    await page.getByRole('button', { name: say('en', 'a11y.back'), exact: true }).click()
    await page.getByRole('button', { name: say('en', 'nav.home'), exact: true }).click()
    const picture = page.locator('img.card-img')
    await expect(picture).toBeVisible()
    await expect.poll(() => picture.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth)).toBeGreaterThan(0)
  })

  test('whoever leaves during the wait takes it along: nothing is cut off on the next page', async ({ page }) => {
    await openAboveFeed(page)
    await goUnanswered(page)
    await page.goBack()
    await expect(page).toHaveURL(/pages\/profile\/index$/)
    await pass(page, 11_000)
    expect(await stops(page)).toBe(0)
  })

  test('back from Google on the page as it was left, the form is usable at once and no message follows', async ({ page }) => {
    await typeInto(page, 'en', 'login')
    await goUnanswered(page)
    await expectForm(page, 'en', 'locked')
    await showPage(page, true)
    await expectForm(page, 'en', 'usable')
    // Google did answer this time, so nobody may be told later that it did not.
    await pass(page, 11_000)
    await expectForm(page, 'en', 'usable')
    await expect(message(page)).toHaveCount(0)
  })

  test('a page that was not kept goes on waiting when it is shown', async ({ page }) => {
    await typeInto(page, 'en', 'login')
    await goUnanswered(page)
    await showPage(page, false)
    await pass(page, 9_000)
    await expectForm(page, 'en', 'locked')
    await pass(page, 2_000)
    await expectForm(page, 'en', 'usable')
    await expect(message(page)).toHaveText(say('en', 'login.googleUnreachable'))
  })

  test('control: an answer takes the browser to Google', async ({ page }) => {
    await anonymous(page)
    await page.route(AUTHORIZE, route => route.fulfill(GOOGLE))
    await page.goto(LOGIN, { waitUntil: 'networkidle' })
    await tapGoogle(page)
    await expect(page).toHaveURL(/\/auth\/v1\/authorize\?provider=google/)
    await expect(page).toHaveTitle('Google')
  })

  // Google turns down sign-ins from the browser inside WeChat.
  test.describe('inside WeChat', () => {
    test.use({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.50 NetType/WIFI Language/zh_CN' })
    for (const lang of ['zh', 'en'] as const) {
      test(`${lang}: both tabs say so in place of the Google button, and take an e-mail address`, async ({ page }) => {
        await anonymous(page, lang)
        await page.goto(LOGIN, { waitUntil: 'networkidle' })
        for (const name of ['login.signIn', 'login.signUp']) {
          const tab = page.getByRole('tab', { name: say(lang, name), exact: true })
          await tab.click()
          await expect(tab).toHaveAttribute('aria-selected', 'true')
          await expect(googleButton(page)).toHaveCount(0)
          await expect(page.locator('.google-divider')).toHaveCount(0)
          await expect(wechatLine(page)).toHaveText(say(lang, 'login.googleInWechat'))
          await wechatLine(page).scrollIntoViewIfNeeded()
          await expect(wechatLine(page)).toBeInViewport({ ratio: 1 })
          await emailBox(page, lang).fill(SIGN_IN_EMAIL)
          await expect(emailBox(page, lang)).toHaveValue(SIGN_IN_EMAIL)
        }
      })
    }
  })

  for (const lang of ['zh', 'en'] as const) {
    test(`${lang}: control: any other browser gets the Google button and not a word about WeChat`, async ({ page }) => {
      await anonymous(page, lang)
      await page.goto(LOGIN, { waitUntil: 'networkidle' })
      await expect(googleButton(page)).toContainText(say(lang, 'login.googleSignIn'))
      await expect(page.locator('.google-divider')).toBeVisible()
      await expect(wechatLine(page)).toHaveCount(0)
    })
  }
})
