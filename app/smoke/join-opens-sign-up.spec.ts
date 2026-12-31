import { test, expect, type Locator, type Page, type Route } from '@playwright/test'
import en from '../src/composables/i18n/messages/en'
import zh from '../src/composables/i18n/messages/zh'
import { installTopicFixture, READER, TOPIC } from './community-topic-fixture'
import { serveSignIn, sessionFor, signInWithPassword, SIGN_IN_EMAIL } from './sign-in-fixture'

/*
 * D-72 item 2 (SPEC 5.2): "Join" opens the login page on its sign-up tab and "Sign in" on its
 * sign-in tab, and both come back to the page they were pressed on. Under its e-mail box the
 * sign-up tab says that a campus address is not needed, before anything is typed; the sign-in tab
 * says nothing about it.
 *
 * Every page here is opened signed out. Nothing reaches a real Supabase project.
 */
type Lang = 'en' | 'zh'
type LoginTab = 'login.signIn' | 'login.signUp'
const say = (lang: Lang, key: string) => ((lang === 'zh' ? zh : en) as Record<string, string>)[key]

const PHONE = { viewport: { width: 390, height: 844 }, screen: { width: 390, height: 844 }, isMobile: true, deviceScaleFactor: 2 }
// What an iPhone 13 shows of a page between the bars of its browser.
const PHONE_BARS = { ...PHONE, viewport: { width: 390, height: 664 } }
const DESKTOP = { viewport: { width: 1280, height: 800 }, screen: { width: 1280, height: 800 }, isMobile: false, deviceScaleFactor: 1 }
const HOME = '/pages/plaza/index'
const LOGIN = '/pages/login/index'
const SIGN_IN_ADDRESS = /pages\/login\/index\?intent=[A-Za-z0-9_-]{12,80}$/
const SIGN_UP_ADDRESS = /pages\/login\/index\?intent=[A-Za-z0-9_-]{12,80}&mode=signup$/
// The same reader at the campus domain. The address is typed into the form and never sent.
const CAMPUS_ADDRESS = SIGN_IN_EMAIL.replace('example.test', 'illinois.edu')
// As long as an address with a full name in it gets: 35 characters.
const LONG_ADDRESS = SIGN_IN_EMAIL.padStart(35, 'someone.')
// Where the login page keeps the address of a sign-up that waits for its code.
const PENDING = 'signup-pending-confirm'

const tab = (page: Page, key: LoginTab, lang: Lang = 'en') => page.getByRole('tab', { name: say(lang, key), exact: true })
const emailBox = (page: Page, lang: Lang) => page.getByRole('textbox', { name: say(lang, 'login.email'), exact: true })
const note = (page: Page) => page.locator('.illini-hint')
const tick = (page: Page) => note(page).locator('.u-icon')
// Where a sign-in from here goes back to, as the login return keeps it.
const returnRoute = (page: Page): Promise<unknown> =>
  page.evaluate(() => JSON.parse(sessionStorage['caaci.login-return.v1']).route)
const codeScreen = (page: Page) => page.locator('.confirm-title')
const kept = (page: Page) => page.evaluate(key => JSON.parse(localStorage.getItem(key) || 'null'), PENDING)
const resend = (page: Page) => page.locator('.resend')
const submit = (page: Page) => page.locator('.submit-btn')

const answer = (route: Route, body: unknown, status = 200) =>
  route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
const refuse = (route: Route, status: number, code: string, message: string) =>
  answer(route, { code: status, error_code: code, msg: message }, status)

async function openSignedOut(page: Page, address: string, lang: Lang = 'en') {
  await installTopicFixture(page, { user: null, lang })
  await serveSignIn(page)
  await page.goto(`/#${address}`, { waitUntil: 'networkidle' })
}
async function expectTab(page: Page, selected: LoginTab, lang: Lang = 'en') {
  await expect(tab(page, selected, lang)).toHaveAttribute('aria-selected', 'true')
  await expect(tab(page, selected === 'login.signIn' ? 'login.signUp' : 'login.signIn', lang)).toHaveAttribute('aria-selected', 'false')
}
// The whole sentence is on screen, inside the form: nothing of it is cut off or pushed out.
async function expectWhole(sentence: Locator) {
  await expect(sentence).toBeInViewport({ ratio: 1 })
  expect(await sentence.evaluate(el => {
    const form = el.closest('.form')!.getBoundingClientRect(), box = el.getBoundingClientRect()
    // Lines of 15.4 or 20.8 px add up to a fraction, which the two heights may round differently.
    return el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight + 1
      && box.left >= form.left - 0.5 && box.right <= form.right + 0.5
  })).toBe(true)
}
async function expectWholeNote(page: Page, lang: Lang) {
  const sentence = note(page).locator('.ih-text')
  await expect(sentence).toHaveText(say(lang, 'login.illiniEmail'))
  await expect(note(page)).toBeInViewport({ ratio: 1 })
  await expectWhole(sentence)
}
/** Leaves what the login page keeps while a sign-up waits for its code; uni storage is localStorage on H5. */
const leaveCodeToEnter = (page: Page, address: string) => page.addInitScript(([key, email]) => {
  localStorage.setItem(key, JSON.stringify({ email, expiresAt: Date.now() + 30 * 60_000, cooldownUntil: 0 }))
}, [PENDING, address] as const)
/** Fills the sign-up tab that is on screen and sends it. */
async function signUp(page: Page, lang: Lang) {
  await page.getByRole('textbox', { name: say(lang, 'login.nickname'), exact: true }).fill('Reader')
  await page.getByRole('checkbox').click()
  await signInWithPassword(page, key => say(lang, key))
}
/** A new account whose address waits for its code: no session comes with it. */
const acceptSignUp = (route: Route) => answer(route, {
  id: READER, email: SIGN_IN_EMAIL, aud: 'authenticated', role: 'authenticated', identities: [{ provider: 'email' }],
})
/**
 * Refuses the password because the address still waits for its code, and answers the code with a
 * session. Returns the mails and the codes that were sent off.
 */
async function serveUnconfirmed(page: Page) {
  const sent = { mails: [] as unknown[], codes: [] as unknown[] }
  const read = (route: Route) => {
    const { type, email, token } = route.request().postDataJSON()
    return { type, email, token }
  }
  await page.route('**/auth/v1/token?grant_type=password', route => refuse(route, 400, 'email_not_confirmed', 'Email not confirmed'))
  await page.route('**/auth/v1/resend**', route => {
    sent.mails.push(read(route))
    return answer(route, {})
  })
  await page.route('**/auth/v1/verify**', route => {
    sent.codes.push(read(route))
    return answer(route, sessionFor())
  })
  return sent
}

test.describe('at 390px', () => {
  test.use(PHONE)

  test('Join above the community home opens the sign-up tab and keeps the way back to the home', async ({ page }) => {
    await openSignedOut(page, HOME)
    await page.locator('.ch-guest .ch-btn-line').click()
    await expect(page).toHaveURL(SIGN_UP_ADDRESS)
    await expectTab(page, 'login.signUp')
    expect(await returnRoute(page)).toEqual({ path: HOME, params: {} })
  })

  test('control: New topic opens the sign-in tab', async ({ page }) => {
    await openSignedOut(page, HOME)
    await page.locator('.community-fab').click()
    await expect(page).toHaveURL(SIGN_IN_ADDRESS)
    await expectTab(page, 'login.signIn')
  })

  test('control: the button under Following opens the sign-in tab', async ({ page }) => {
    await openSignedOut(page, `${HOME}?view=all`)
    await page.getByRole('tab', { name: say('en', 'plaza.tab.following'), exact: true }).click()
    await page.locator('.state-btn', { hasText: say('en', 'login.signIn') }).click()
    await expect(page).toHaveURL(SIGN_IN_ADDRESS)
    await expectTab(page, 'login.signIn')
  })

  test('control: with an e-mail code still to enter, Join shows the code step', async ({ page }) => {
    await leaveCodeToEnter(page, SIGN_IN_EMAIL)
    await openSignedOut(page, HOME)
    await page.locator('.ch-guest .ch-btn-line').click()
    await expect(page).toHaveURL(/pages\/login\/index\?/)
    await expect(codeScreen(page)).toBeVisible()
    await expect(page.locator('.tab-bar')).toHaveCount(0)
  })

  for (const [mode, selected] of [['signup', 'login.signUp'], ['SIGNUP', 'login.signIn'], ['login', 'login.signIn']] as const) {
    test(`${selected === 'login.signUp' ? '' : 'control: '}the login address with mode=${mode} opens the ${selected === 'login.signUp' ? 'sign-up' : 'sign-in'} tab`, async ({ page }) => {
      await openSignedOut(page, `${LOGIN}?mode=${mode}`)
      await expectTab(page, selected)
    })
  }

  for (const lang of ['zh', 'en'] as const) {
    for (const field of ['email', 'password', 'nickname'] as const) {
      test(`${lang}: validation focuses the ${field} input`, async ({ page }) => {
        await openSignedOut(page, LOGIN, lang)
        if (field === 'nickname') await tab(page, 'login.signUp', lang).click()
        if (field !== 'email') await emailBox(page, lang).fill(SIGN_IN_EMAIL)
        if (field === 'nickname') {
          await page.getByRole('textbox', { name: say(lang, 'login.password'), exact: true }).fill('Synthetic-pass-1')
        }
        await submit(page).click()
        await expect(page.getByRole('textbox', { name: say(lang, `login.${field}`), exact: true })).toBeFocused()
      })
    }

    test(`${lang}: the sign-up tab shows the campus note whole, before and after a campus address is typed`, async ({ page }) => {
      await openSignedOut(page, LOGIN, lang)
      await tab(page, 'login.signUp', lang).click()
      await expect(emailBox(page, lang)).toHaveValue('')
      await expectWholeNote(page, lang)
      await expect(tick(page)).toHaveCount(0)
      await emailBox(page, lang).fill(CAMPUS_ADDRESS)
      // The tick shows that the note has taken the address in.
      await expect(tick(page)).toBeVisible()
      await expectWholeNote(page, lang)
    })

    test(`${lang}: the sign-in tab shows no campus note, also with a campus address typed`, async ({ page }) => {
      await openSignedOut(page, LOGIN, lang)
      await expect(tab(page, 'login.signIn', lang)).toHaveAttribute('aria-selected', 'true')
      await expect(note(page)).toHaveCount(0)
      await emailBox(page, lang).fill(CAMPUS_ADDRESS)
      // The sign-up tab has the address: its note carries the tick. Back on the sign-in tab the address stays.
      await tab(page, 'login.signUp', lang).click()
      await expect(tick(page)).toBeVisible()
      await tab(page, 'login.signIn', lang).click()
      await expect(tab(page, 'login.signIn', lang)).toHaveAttribute('aria-selected', 'true')
      await expect(emailBox(page, lang)).toHaveValue(CAMPUS_ADDRESS)
      await expect(note(page)).toHaveCount(0)
    })
  }
})

test.describe('at 1280px', () => {
  test.use(DESKTOP)

  test('Join in the header opens the sign-up tab and keeps the way back to the home', async ({ page }) => {
    await openSignedOut(page, HOME)
    await page.locator('.cx-hdr .cx-join').click()
    await expect(page).toHaveURL(SIGN_UP_ADDRESS)
    await expectTab(page, 'login.signUp')
    expect(await returnRoute(page)).toEqual({ path: HOME, params: {} })
  })

  test('control: Sign in in the header opens the sign-in tab with the same way back', async ({ page }) => {
    await openSignedOut(page, HOME)
    await page.locator('.cx-hdr .cx-login').click()
    await expect(page).toHaveURL(SIGN_IN_ADDRESS)
    await expectTab(page, 'login.signIn')
    expect(await returnRoute(page)).toEqual({ path: HOME, params: {} })
  })

  test('Join on a board, then a sign-in on the other tab, comes back to that board', async ({ page }) => {
    await openSignedOut(page, `${HOME}?board=${TOPIC.category}`)
    await page.locator('.cx-hdr .cx-join').click()
    await expect(page).toHaveURL(SIGN_UP_ADDRESS)
    await tab(page, 'login.signIn').click()
    await expectTab(page, 'login.signIn')
    await signInWithPassword(page)
    await expect(page).toHaveURL(new RegExp(`pages/plaza/index\\?board=${TOPIC.category}$`))
    await expect(
      page.getByRole('heading', { level: 1, name: say('en', `plaza.category.${TOPIC.category}`), exact: true }),
    ).toBeVisible()
  })
})

/*
 * A code that does not come is often in the spam folder, or went to a mistyped address. The pages
 * that wait for one say so, and the code screen leads back to the address. These words are the
 * point here, so they are written out.
 */
const SPAM_FOLDER = { zh: '垃圾箱', en: 'spam folder' }
const NO_NETWORK = { zh: '连不上服务器。请检查网络，或过几分钟再试', en: "Couldn't reach the server. Check your connection, or try again in a few minutes." }
const TOO_MANY_CODES = {
  zh: '现在要验证码的人太多，请稍后再试，最多等一小时',
  en: 'Too many people are asking for codes right now. Try again later; it can take up to an hour.',
}
// A mail nobody asked for would have been sent within this time.
const SETTLE = 1_000

for (const [size, device] of [['390x664', PHONE_BARS], ['1280x800', DESKTOP]] as const) {
  test.describe(`waiting for a code at ${size}`, () => {
    test.use(device)

    for (const lang of ['zh', 'en'] as const) {
      for (const address of [SIGN_IN_EMAIL, LONG_ADDRESS]) {
        test(`${lang}: the code screen names the spam folder and keeps its button and Back in view, with an address of ${address.length} characters`, async ({ page }) => {
          await leaveCodeToEnter(page, address)
          await openSignedOut(page, LOGIN, lang)
          const hint = page.locator('.confirm-sub')
          await expect(hint).toContainText(SPAM_FOLDER[lang])
          await expect(hint).toContainText(address)
          await expectWhole(hint)
          await expect(submit(page)).toBeInViewport({ ratio: 1 })
          await expect(page.locator('.back-link')).toBeInViewport({ ratio: 1 })
        })
      }

      test(`${lang}: after a reload too, Back on the code screen opens the sign-up tab with the address in its box`, async ({ page }) => {
        await openSignedOut(page, LOGIN, lang)
        await page.route('**/auth/v1/signup**', acceptSignUp)
        await tab(page, 'login.signUp', lang).click()
        await signUp(page, lang)
        await expect(codeScreen(page)).toBeVisible()
        // Nothing that was typed outlives this. Only the kept record still knows the address.
        await page.reload({ waitUntil: 'networkidle' })
        await expect(codeScreen(page)).toBeVisible()
        await page.locator('.back-link').click()
        await expectTab(page, 'login.signUp', lang)
        await expect(emailBox(page, lang)).toHaveValue(SIGN_IN_EMAIL)
        await expect(emailBox(page, lang)).toBeEditable()
      })

      for (const query of [`?email=${encodeURIComponent(SIGN_IN_EMAIL)}`, '']) {
        test(`${lang}: the reset page names the spam folder ${query ? 'after the address' : 'without an address too'}`, async ({ page }) => {
          await openSignedOut(page, `/pages/reset-password/index${query}`, lang)
          const hint = page.locator('.code-hint')
          await expect(hint).toContainText(SPAM_FOLDER[lang])
          if (query) await expect(hint).toContainText(SIGN_IN_EMAIL)
          await expectWhole(hint)
        })
      }

      test(`${lang}: signing in with an address that waits for its code opens the code screen, and only Resend sends a mail`, async ({ page }) => {
        await openSignedOut(page, LOGIN, lang)
        const sent = await serveUnconfirmed(page)
        await signInWithPassword(page, key => say(lang, key))
        await expect(codeScreen(page)).toBeVisible()
        const hint = page.locator('.confirm-sub')
        // Nothing was mailed yet, so the screen does not say so, and the next visitor is not shown this address.
        await expect(hint).toHaveText(say(lang, 'login.confirmNoCodeHint').replace('{email}', SIGN_IN_EMAIL))
        await expectWhole(hint)
        await expect(submit(page)).toBeInViewport({ ratio: 1 })
        await expect(resend(page)).not.toHaveClass(/disabled/)
        await page.waitForTimeout(SETTLE)
        expect(sent, 'the page asked for a mail by itself').toEqual({ mails: [], codes: [] })
        expect(await kept(page)).toBeNull()

        await resend(page).click()
        await expect.poll(() => sent.mails).toEqual([{ type: 'signup', email: SIGN_IN_EMAIL }])
        await expect(hint).toHaveText(say(lang, 'login.confirmCodeHint').replace('{email}', SIGN_IN_EMAIL))
        await expect(resend(page)).toHaveClass(/disabled/)
        // Now there is a mail to come back from.
        expect(await kept(page)).toMatchObject({ email: SIGN_IN_EMAIL })
        await page.getByRole('spinbutton', { name: say(lang, 'resetPw.code'), exact: true }).fill('123456')
        await submit(page).click()
        // Signed in: the page goes where every sign-in from here goes.
        await expect(page).toHaveURL(/#\/(pages\/index\/index)?$/)
        expect(sent.codes).toEqual([{ type: 'signup', email: SIGN_IN_EMAIL, token: '123456' }])
        expect(sent.mails).toHaveLength(1)
      })

      test(`${lang}: the code screen also opens where the browser will not keep the address`, async ({ page }) => {
        await page.addInitScript(key => {
          const write = Storage.prototype.setItem
          Storage.prototype.setItem = function (this: Storage, name: string, value: string) {
            if (name === key) {
              ;(window as unknown as { __refused: boolean }).__refused = true
              throw new DOMException('Quota exceeded', 'QuotaExceededError')
            }
            write.call(this, name, value)
          }
        }, PENDING)
        await openSignedOut(page, `${LOGIN}?mode=signup`, lang)
        await page.route('**/auth/v1/signup**', acceptSignUp)
        await signUp(page, lang)
        await expect(codeScreen(page)).toBeVisible()
        await expect(page.locator('.confirm-sub')).toContainText(SIGN_IN_EMAIL)
        expect(await page.evaluate(() => (window as unknown as { __refused?: boolean }).__refused),
          'the page did not try to keep the address').toBe(true)
      })

      test(`${lang}: a sign-up refused because too many people ask for codes says so, and can be sent again`, async ({ page }) => {
        await openSignedOut(page, `${LOGIN}?mode=signup`, lang)
        let asked = 0
        await page.route('**/auth/v1/signup**', route => ++asked === 1
          ? refuse(route, 429, 'over_email_send_rate_limit', 'email rate limit exceeded')
          : acceptSignUp(route))
        await signUp(page, lang)
        const message = page.locator('.form-error')
        await expect(message).toHaveText(TOO_MANY_CODES[lang])
        await expect(message).toBeInViewport({ ratio: 1 })
        await expect(submit(page)).toBeEnabled()
        await submit(page).click()
        await expect(codeScreen(page)).toBeVisible()
        expect(asked).toBe(2)
      })
    }
  })
}

test.describe('a code that was typed', () => {
  test.use(PHONE_BARS)

  const wifiLogin = (route: Route) => route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Wi-Fi login</title>' })
  const wrongCode = (route: Route) => refuse(route, 403, 'otp_expired', 'Token has expired or is invalid')
  const typeCode = (page: Page, lang: Lang) =>
    page.getByRole('spinbutton', { name: say(lang, 'resetPw.code'), exact: true }).fill('123456')

  for (const lang of ['zh', 'en'] as const) {
    for (const [name, reply, said] of [
      ['a web page in place of an answer is not taken for a wrong code', wifiLogin, NO_NETWORK[lang]],
      ['control: a wrong code is called wrong', wrongCode, say(lang, 'resetPw.codeInvalid')],
    ] as const) {
      test(`${lang}: code screen: ${name}`, async ({ page }) => {
        await leaveCodeToEnter(page, SIGN_IN_EMAIL)
        await openSignedOut(page, LOGIN, lang)
        await page.route('**/auth/v1/verify**', reply)
        await typeCode(page, lang)
        await submit(page).click()
        await expect(page.locator('uni-toast')).toContainText(said)
        await expect(codeScreen(page)).toBeVisible()
      })

      test(`${lang}: reset page: ${name}`, async ({ page }) => {
        await openSignedOut(page, `/pages/reset-password/index?email=${encodeURIComponent(SIGN_IN_EMAIL)}`, lang)
        await page.route('**/auth/v1/verify**', reply)
        await typeCode(page, lang)
        for (const key of ['resetPw.newPassword', 'resetPw.confirm']) {
          await page.getByRole('textbox', { name: say(lang, key), exact: true }).fill('Synthetic-pass-2')
        }
        await submit(page).click()
        await expect(page.locator('uni-toast')).toContainText(said)
      })
    }

    test(`${lang}: Back after a sign-in opens the sign-up tab with the address, without the password`, async ({ page }) => {
      await openSignedOut(page, LOGIN, lang)
      await serveUnconfirmed(page)
      await signInWithPassword(page, key => say(lang, key))
      await expect(codeScreen(page)).toBeVisible()
      await page.locator('.back-link').click()
      await expectTab(page, 'login.signUp', lang)
      await expect(emailBox(page, lang)).toHaveValue(SIGN_IN_EMAIL)
      await expect(page.getByRole('textbox', { name: say(lang, 'login.password'), exact: true })).toHaveValue('')
    })
  }
})

test.describe('left while a new code is asked for', () => {
  const PROFILE = /pages\/profile\/index$/
  const signIn = (page: Page) => page.getByRole('button', { name: say('en', 'login.signIn'), exact: true })

  /** Asks for a new code and goes back to the profile page before the answer, which the returned function lets through. */
  async function leaveEarly(page: Page) {
    await openSignedOut(page, '/pages/profile/index')
    await signIn(page).click()
    await serveUnconfirmed(page)
    let letThrough = () => {}
    const held = new Promise<void>(resolve => { letThrough = resolve })
    await page.route('**/auth/v1/resend**', async route => { await held; await answer(route, {}) })
    await signInWithPassword(page)
    await expect(codeScreen(page)).toBeVisible()
    const asked = page.waitForRequest('**/auth/v1/resend**')
    await resend(page).click()
    await asked
    await page.goBack()
    await expect(page).toHaveURL(PROFILE)
    return async () => {
      const answered = page.waitForResponse('**/auth/v1/resend**')
      letThrough()
      await answered
    }
  }
  // An answer that still counted would have been written down within this time.
  const SETTLE = 1_000

  test('the code screen is there again', async ({ page }) => {
    const answerResend = await leaveEarly(page)
    await answerResend()
    await expect.poll(() => kept(page)).toMatchObject({ email: SIGN_IN_EMAIL })
    await signIn(page).click()
    await expect(codeScreen(page)).toBeVisible()
    await expect(resend(page)).toHaveClass(/disabled/)
  })

  test('a sign-up with another address since then keeps its place', async ({ page }) => {
    const answerResend = await leaveEarly(page)
    await page.route('**/auth/v1/signup**', acceptSignUp)
    await signIn(page).click()
    await tab(page, 'login.signUp').click()
    await page.getByRole('textbox', { name: say('en', 'login.nickname'), exact: true }).fill('Reader')
    await page.getByRole('checkbox').click()
    await emailBox(page, 'en').fill(LONG_ADDRESS)
    await page.locator('input[type="password"]').fill('Synthetic-pass-1')
    await submit(page).click()
    await expect(codeScreen(page)).toBeVisible()
    await expect.poll(() => kept(page)).toMatchObject({ email: LONG_ADDRESS })
    await answerResend()
    await page.waitForTimeout(SETTLE)
    expect(await kept(page)).toMatchObject({ email: LONG_ADDRESS })
  })

  test('a sign-in since then leaves nothing to come back to', async ({ page }) => {
    const answerResend = await leaveEarly(page)
    // The next password is taken.
    await page.unroute('**/auth/v1/token?grant_type=password')
    await signIn(page).click()
    await signInWithPassword(page)
    await expect(page).toHaveURL(PROFILE)
    await expect(signIn(page)).toHaveCount(0)
    await answerResend()
    await page.waitForTimeout(SETTLE)
    expect(await kept(page)).toBeNull()
  })
})

test.describe('controls for the code screen', () => {
  test.use(PHONE_BARS)

  for (const lang of ['zh', 'en'] as const) {
    test(`${lang}: control: Back right after the sign-up opens the sign-up tab with the address in its box`, async ({ page }) => {
      await openSignedOut(page, `${LOGIN}?mode=signup`, lang)
      await page.route('**/auth/v1/signup**', acceptSignUp)
      await signUp(page, lang)
      await expect(codeScreen(page)).toBeVisible()
      await page.locator('.back-link').click()
      await expectTab(page, 'login.signUp', lang)
      await expect(emailBox(page, lang)).toHaveValue(SIGN_IN_EMAIL)
    })

    test(`${lang}: control: a wrong password stays on the sign-in tab with its own message`, async ({ page }) => {
      await openSignedOut(page, LOGIN, lang)
      await page.route('**/auth/v1/token?grant_type=password', route => refuse(route, 400, 'invalid_credentials', 'Invalid login credentials'))
      await signInWithPassword(page, key => say(lang, key))
      await expect(page.locator('#login-password-error')).toHaveText(say(lang, 'login.invalidCredentials'))
      await expect(codeScreen(page)).toHaveCount(0)
    })
  }
})
