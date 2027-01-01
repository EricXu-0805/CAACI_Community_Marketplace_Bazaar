import { readFileSync } from 'node:fs'
import { test, expect, type Page } from '@playwright/test'
import en from '../src/composables/i18n/messages/en'
import zh from '../src/composables/i18n/messages/zh'
import { serveSignIn, sessionFor, SIGN_IN_EMAIL } from './sign-in-fixture'
import { BUYER, ITEM, listingFixture } from './listing-trust-fixture'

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

test.describe('password reset return', () => {
  const emailBox = (page: Page, lang: Lang) => page.getByRole('textbox', { name: say(lang, 'login.email'), exact: true })
  const passwordBox = (page: Page, lang: Lang) => page.getByRole('textbox', { name: say(lang, 'login.password'), exact: true })
  const resetEmail = (page: Page, lang: Lang) => page.getByRole('textbox', { name: say(lang, 'resetPw.email'), exact: true })
  const PASSWORD = 'Synthetic-pass-2'

  async function recovery(page: Page, address = SIGN_IN_EMAIL) {
    const session = sessionFor(BUYER)
    session.user.email = address
    session.expires_at = Math.floor(Date.now() / 1000) + 365 * 86_400
    session.access_token = [{ alg: 'HS256', typ: 'JWT' }, { sub: BUYER, exp: session.expires_at }, 'synthetic']
      .map(part => Buffer.from(JSON.stringify(part)).toString('base64url')).join('.')
    await page.route('**/auth/v1/recover**', route => route.fulfill({ contentType: 'application/json', body: '{}' }))
    await page.route('**/auth/v1/verify**', route => route.fulfill({ contentType: 'application/json', body: JSON.stringify(session) }))
    await page.route('**/auth/v1/user**', route => route.fulfill({ contentType: 'application/json', body: JSON.stringify(session.user) }))
    await page.route('**/auth/v1/token?grant_type=refresh_token', route => route.fulfill({ contentType: 'application/json', body: JSON.stringify(session) }))
  }

  async function fromListing(page: Page, lang: Lang) {
    await listingFixture(page, { anonymous: true, lang })
    await serveSignIn(page, { user: BUYER })
    await recovery(page)
    await page.goto(`/#/pages/detail/index?id=${ITEM}`, { waitUntil: 'networkidle' })
    await page.getByRole('button', { name: say(lang, 'detail.chat'), exact: true }).click()
    const login = page.url()
    await emailBox(page, lang).fill(SIGN_IN_EMAIL)
    await passwordBox(page, lang).fill('Synthetic-pass-1')
    await page.getByRole('button', { name: say(lang, 'a11y.passwordToggle'), exact: true }).click()
    await expect(passwordBox(page, lang)).toHaveAttribute('type', 'text')
    await page.route('**/auth/v1/token?grant_type=password', route => route.fulfill({
      status: 400, contentType: 'application/json',
      body: JSON.stringify({ code: 400, error_code: 'invalid_credentials', msg: 'Invalid login credentials' }),
    }))
    await page.locator('.submit-btn').click()
    await expect(page.locator('#login-password-error')).toBeVisible()
    await page.unroute('**/auth/v1/token?grant_type=password')
    await page.locator('.forgot-link').click()
    await expect(page).toHaveURL(/pages\/reset-password\/index\?email=/)
    return login
  }

  async function returnToLogin(page: Page, lang: Lang, way: 'save' | 'back') {
    if (way === 'back') {
      await page.locator('.back-link').click()
      return
    }
    await page.clock.install({ time: new Date(await page.evaluate(() => Date.now())) })
    await page.getByRole('spinbutton', { name: say(lang, 'resetPw.code'), exact: true }).fill('123456')
    for (const key of ['resetPw.newPassword', 'resetPw.confirm']) {
      await page.getByRole('textbox', { name: say(lang, key), exact: true }).fill(PASSWORD)
    }
    await page.locator('.submit-btn').click()
    await expect(page.locator('uni-toast')).toContainText(say(lang, 'resetPw.success'))
    await page.clock.runFor(1_600)
  }

  for (const lang of ['zh', 'en'] as const) for (const way of ['save', 'back'] as const) {
    test(`${lang}: ${way} keeps the sign-in address and listing return`, async ({ page }) => {
      const login = await fromListing(page, lang)
      // Equivalent address spelling keeps the same return.
      await resetEmail(page, lang).fill(` ${SIGN_IN_EMAIL.toUpperCase()} `)
      await returnToLogin(page, lang, way)
      await expect(emailBox(page, lang)).toHaveValue(SIGN_IN_EMAIL)
      await expect(passwordBox(page, lang)).toHaveValue('')
      await expect(passwordBox(page, lang)).toHaveAttribute('type', 'password')
      await expect(page.locator('.field-error, .form-error')).toHaveCount(0)
      await expect(page).toHaveURL(login)
      await passwordBox(page, lang).fill(PASSWORD)
      await page.locator('.submit-btn').click()
      await expect(page).toHaveURL(new RegExp(`pages/detail/index\\?id=${ITEM}$`))
      await expect(page.locator('.info-card .title')).toBeVisible()
    })

    for (const entry of ['direct', 'corrected', 'reloaded'] as const) {
      test(`${lang}: control ${entry} reset ${way} opens an empty sign-in form`, async ({ page }) => {
        if (entry === 'direct') {
          await anonymous(page, lang)
          await recovery(page)
          await page.goto(`/#/pages/reset-password/index?email=${encodeURIComponent(SIGN_IN_EMAIL)}`)
        } else {
          await fromListing(page, lang)
          if (entry === 'corrected') {
            const address = SIGN_IN_EMAIL.replace(/^[^@]+/, 'corrected')
            await recovery(page, address)
            await resetEmail(page, lang).fill(address)
          } else await page.reload({ waitUntil: 'networkidle' })
        }
        await returnToLogin(page, lang, way)
        await expect(page).toHaveURL(/pages\/login\/index$/)
        await expect(emailBox(page, lang)).toHaveValue('')
        await expect(passwordBox(page, lang)).toHaveValue('')
      })
    }
  }
})

/*
 * Google does not answer from everywhere. A browser on its way there keeps trying for a minute or
 * more, and Safari does not let a page call it back. So the page asks Google first, for ten seconds
 * at most, and leaves only when something answers.
 */
test.describe('the trip to Google', () => {
  const LOGIN = '/#/pages/login/index'
  const QUESTION = 'https://accounts.google.com/generate_204'
  const AUTHORIZE = '**/auth/v1/authorize?**'
  const GOOGLE = { contentType: 'text/html', body: '<title>Google</title>' }
  const PASSWORD = 'Synthetic-pass-1'
  // An answer that still counted would have moved the browser within this time.
  const SETTLE = 1_500

  const emailBox = (page: Page, lang: Lang) => page.getByRole('textbox', { name: say(lang, 'login.email'), exact: true })
  const passwordBox = (page: Page) => page.locator('input[type="password"]')
  const googleButton = (page: Page) => page.locator('.google-btn')
  // A click otherwise ends only when the browser has arrived somewhere.
  const tapGoogle = (page: Page) => googleButton(page).click({ noWaitAfter: true })
  const message = (page: Page) => page.locator('.form-error')
  const wechatLine = (page: Page) => page.locator('.wechat-helper')

  async function expectForm(page: Page, lang: Lang, state: 'locked' | 'usable') {
    const enabled = state === 'usable'
    // On Apple's browsers uni draws a disabled box as a read-only one.
    await expect(emailBox(page, lang)).toBeEditable({ editable: enabled })
    await expect(page.locator('.submit-btn')).toBeEnabled({ enabled })
    // The arrow is no form control. Its class alone says that it does nothing.
    const arrow = page.getByRole('button', { name: say(lang, 'a11y.back'), exact: true })
    if (enabled) await expect(arrow).not.toHaveClass(/disabled/)
    else await expect(arrow).toHaveClass(/disabled/)
  }

  /** Stands in for Google: counts the questions and the trips, and holds every question until `answer`. */
  async function holdGoogle(page: Page) {
    let answer = () => {}
    const held = new Promise<void>(resolve => { answer = resolve })
    const google = { questions: 0, trips: 0, answered: 0, answer: () => answer() }
    await page.route(QUESTION, async route => {
      google.questions++
      await held
      // The page may have stopped listening by now.
      await route.fulfill({ status: 204 }).catch(() => {})
      google.answered++
    })
    await page.route(AUTHORIZE, route => { google.trips++; return route.fulfill(GOOGLE) })
    return google
  }

  /** Opens a tab of the login page, types into it, and stops the page's clock. */
  async function typeInto(page: Page, lang: Lang, mode: 'login' | 'signup') {
    await page.clock.install({ time: new Date('2026-12-25T12:00:00Z') })
    await anonymous(page, lang)
    const google = await holdGoogle(page)
    await page.goto(`${LOGIN}?mode=${mode}`, { waitUntil: 'networkidle' })
    await emailBox(page, lang).fill(SIGN_IN_EMAIL)
    await passwordBox(page).fill(PASSWORD)
    await page.clock.pauseAt(new Date('2026-12-25T12:10:00Z'))
    return google
  }

  const showPage = (page: Page, persisted: boolean) => page.evaluate(persisted => {
    window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted }))
  }, persisted)
  const hidePage = (page: Page) => page.evaluate(() => {
    window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true }))
  })
  // The page's timers run on this clock. When the page starts to leave after time has been run,
  // Playwright's clock moves it on by that time, and not the date; so waits that span a trip use it.
  const pageTime = (page: Page) => page.evaluate(() => performance.now())

  for (const lang of ['zh', 'en'] as const) for (const mode of ['login', 'signup'] as const) {
    test(`${lang}: without an answer the ${mode === 'login' ? 'sign-in' : 'sign-up'} tab is usable again after ten seconds, as it was left and with a message`, async ({ page }) => {
      const google = await typeInto(page, lang, mode)
      await tapGoogle(page)
      await expect.poll(() => google.questions).toBe(1)
      await page.clock.runFor(9_000)
      await expectForm(page, lang, 'locked')
      await expect(message(page)).toHaveCount(0)

      await page.clock.runFor(2_000)
      await expectForm(page, lang, 'usable')
      await expect(message(page)).toHaveText(say(lang, 'login.googleUnreachable'))
      await expect(message(page)).toBeInViewport({ ratio: 1 })
      // A box shows a text that the page has changed only a moment later, so time passes first.
      await page.clock.runFor(1_000)
      await expect(emailBox(page, lang)).toHaveValue(SIGN_IN_EMAIL)
      await expect(passwordBox(page)).toHaveValue(PASSWORD)

      // Another try starts without the message of the last one, and asks again.
      await tapGoogle(page)
      await expectForm(page, lang, 'locked')
      await expect(message(page)).toHaveCount(0)
      await expect.poll(() => google.questions).toBe(2)
      expect(google.trips, 'the page left for a Google that does not answer').toBe(0)
    })
  }

  test('a line that is cut at once is told at once', async ({ page }) => {
    const google = await typeInto(page, 'en', 'login')
    await page.unroute(QUESTION)
    await page.route(QUESTION, route => route.abort('connectionreset'))
    // The clock stands still: nothing here may wait for the ten seconds.
    await tapGoogle(page)
    await expect(message(page)).toHaveText(say('en', 'login.googleUnreachable'))
    await expectForm(page, 'en', 'usable')
    expect(google.trips).toBe(0)
  })

  test('an answer that comes after the message leaves the page and what was typed alone', async ({ page }) => {
    const google = await typeInto(page, 'en', 'login')
    await tapGoogle(page)
    await expect.poll(() => google.questions).toBe(1)
    await page.clock.runFor(11_000)
    await expect(message(page)).toBeVisible()

    google.answer()
    await expect.poll(() => google.answered).toBe(1)
    await page.clock.runFor(1_000)
    await page.waitForTimeout(SETTLE)
    expect(google.trips, 'the late answer took the browser away').toBe(0)
    await expect(emailBox(page, 'en')).toHaveValue(SIGN_IN_EMAIL)
    await expect(passwordBox(page)).toHaveValue(PASSWORD)
  })

  test('whoever goes back during the wait stays there when the answer comes', async ({ page }) => {
    await anonymous(page)
    const google = await holdGoogle(page)
    await page.goto('/#/pages/profile/index')
    await page.getByRole('button', { name: 'Sign In', exact: true }).click()
    await expect(googleButton(page)).toBeVisible()
    await tapGoogle(page)
    await expect.poll(() => google.questions).toBe(1)
    await page.goBack()
    await expect(page).toHaveURL(/pages\/profile\/index$/)
    google.answer()
    await expect.poll(() => google.answered).toBe(1)
    await page.waitForTimeout(SETTLE)
    expect(google.trips).toBe(0)
    await expect(page).toHaveURL(/pages\/profile\/index$/)
  })

  test('back from Google on the page as it was left, the form is usable at once and without a message', async ({ page }) => {
    const google = await typeInto(page, 'en', 'login')
    // The trip comes to nothing here, so that the page stays open to look at.
    await page.unroute(AUTHORIZE)
    await page.route(AUTHORIZE, route => { google.trips++; return route.abort('aborted') })
    google.answer()
    await tapGoogle(page)
    await expect.poll(() => google.trips).toBe(1)
    await expectForm(page, 'en', 'locked')
    // A page that was not kept says nothing about a way back.
    await showPage(page, false)
    await expectForm(page, 'en', 'locked')
    await showPage(page, true)
    await expectForm(page, 'en', 'usable')
    await expect(message(page)).toHaveCount(0)
  })

  test('back on the page during the wait, the answer to the question from before leaves it alone', async ({ page }) => {
    const google = await typeInto(page, 'en', 'login')
    await tapGoogle(page)
    await expect.poll(() => google.questions).toBe(1)
    await showPage(page, true)
    await expectForm(page, 'en', 'usable')

    google.answer()
    await expect.poll(() => google.answered).toBe(1)
    await page.clock.runFor(1_000)
    await page.waitForTimeout(SETTLE)
    expect(google.trips, 'the old answer took the browser away').toBe(0)
    await expect(message(page)).toHaveCount(0)
    await expect(emailBox(page, 'en')).toHaveValue(SIGN_IN_EMAIL)

    // The next tap asks again, and its answer counts.
    await tapGoogle(page)
    await expect(page).toHaveTitle('Google')
    expect(google).toMatchObject({ questions: 2, trips: 1 })
  })

  test('a trip that comes to nothing gives the form back after ten seconds, without a message', async ({ page }) => {
    const google = await typeInto(page, 'en', 'login')
    await page.unroute(AUTHORIZE)
    await page.route(AUTHORIZE, route => { google.trips++; return route.abort('aborted') })
    google.answer()
    await tapGoogle(page)
    await expect.poll(() => google.trips).toBe(1)
    await page.clock.runFor(9_000)
    await expectForm(page, 'en', 'locked')
    await page.clock.runFor(2_000)
    await expectForm(page, 'en', 'usable')
    await expect(message(page)).toHaveCount(0)
    await page.clock.runFor(1_000)
    await expect(emailBox(page, 'en')).toHaveValue(SIGN_IN_EMAIL)
    await expect(passwordBox(page)).toHaveValue(PASSWORD)
  })

  test('a page left after the ten seconds keeps what was typed for the way back', async ({ page }) => {
    const google = await typeInto(page, 'en', 'login')
    await page.unroute(AUTHORIZE)
    await page.route(AUTHORIZE, route => { google.trips++; return route.abort('aborted') })
    google.answer()
    await tapGoogle(page)
    await expect.poll(() => google.trips).toBe(1)
    await page.clock.runFor(11_000)
    await expectForm(page, 'en', 'usable')
    await emailBox(page, 'en').fill(SIGN_IN_EMAIL)
    await passwordBox(page).fill(PASSWORD)

    await hidePage(page)
    await expectForm(page, 'en', 'locked')
    await expect(passwordBox(page)).toBeEditable({ editable: false })
    await showPage(page, true)
    await expectForm(page, 'en', 'usable')
    await expect(passwordBox(page)).toBeEditable()
    await page.clock.runFor(1_000)
    await expect(emailBox(page, 'en')).toHaveValue(SIGN_IN_EMAIL)
    await expect(passwordBox(page)).toHaveValue(PASSWORD)
  })

  test('a second trip keeps the form locked for ten seconds of its own', async ({ page }) => {
    const google = await typeInto(page, 'en', 'login')
    await page.unroute(AUTHORIZE)
    await page.route(AUTHORIZE, route => { google.trips++; return route.abort('aborted') })
    google.answer()
    const first = await pageTime(page)
    await tapGoogle(page)
    await expect.poll(() => google.trips).toBe(1)
    await page.clock.runFor(5_000)
    await showPage(page, true)
    await expectForm(page, 'en', 'usable')

    const second = await pageTime(page)
    await tapGoogle(page)
    await expect.poll(() => google.trips).toBe(2)
    await page.clock.runFor(first + 11_000 - await pageTime(page))
    await expectForm(page, 'en', 'locked')
    await page.clock.runFor(second + 11_000 - await pageTime(page))
    await expectForm(page, 'en', 'usable')
  })

  test("control: an answer takes the browser to Google, under the site's own Content-Security-Policy", async ({ page }) => {
    const { headers } = JSON.parse(readFileSync('../vercel.json', 'utf8'))
    const policy = headers[0].headers.find((header: { key: string }) => header.key === 'Content-Security-Policy').value
    await anonymous(page)
    const google = await holdGoogle(page)
    google.answer()
    await page.route(url => url.pathname === '/', async route => {
      const response = await route.fetch()
      await route.fulfill({ response, headers: { ...response.headers(), 'content-security-policy': policy } })
    })
    await page.goto(LOGIN, { waitUntil: 'networkidle' })
    await tapGoogle(page)
    await expect(page).toHaveURL(/\/auth\/v1\/authorize\?provider=google/)
    await expect(page).toHaveTitle('Google')
    expect(google).toMatchObject({ questions: 1, trips: 1 })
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
