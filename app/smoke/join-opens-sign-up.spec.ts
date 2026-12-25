import { test, expect, type Page } from '@playwright/test'
import en from '../src/composables/i18n/messages/en'
import zh from '../src/composables/i18n/messages/zh'
import { installTopicFixture, TOPIC } from './community-topic-fixture'
import { serveSignIn, signInWithPassword, SIGN_IN_EMAIL } from './sign-in-fixture'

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
const DESKTOP = { viewport: { width: 1280, height: 800 }, screen: { width: 1280, height: 800 }, isMobile: false, deviceScaleFactor: 1 }
const HOME = '/pages/plaza/index'
const LOGIN = '/pages/login/index'
const SIGN_IN_ADDRESS = /pages\/login\/index\?intent=[A-Za-z0-9_-]{12,80}$/
const SIGN_UP_ADDRESS = /pages\/login\/index\?intent=[A-Za-z0-9_-]{12,80}&mode=signup$/
// The same reader at the campus domain. The address is typed into the form and never sent.
const CAMPUS_ADDRESS = SIGN_IN_EMAIL.replace('example.test', 'illinois.edu')

const tab = (page: Page, key: LoginTab, lang: Lang = 'en') => page.getByRole('tab', { name: say(lang, key), exact: true })
const emailBox = (page: Page, lang: Lang) => page.getByRole('textbox', { name: say(lang, 'login.email'), exact: true })
const note = (page: Page) => page.locator('.illini-hint')
const tick = (page: Page) => note(page).locator('.u-icon')
// Where a sign-in from here goes back to, as the login return keeps it.
const returnRoute = (page: Page): Promise<unknown> =>
  page.evaluate(() => JSON.parse(sessionStorage['caaci.login-return.v1']).route)

async function openSignedOut(page: Page, address: string, lang: Lang = 'en') {
  await installTopicFixture(page, { user: null, lang })
  await serveSignIn(page)
  await page.goto(`/#${address}`, { waitUntil: 'networkidle' })
}
async function expectTab(page: Page, selected: LoginTab) {
  await expect(tab(page, selected)).toHaveAttribute('aria-selected', 'true')
  await expect(tab(page, selected === 'login.signIn' ? 'login.signUp' : 'login.signIn')).toHaveAttribute('aria-selected', 'false')
}
// The whole sentence is on screen, inside the form: nothing of it is cut off or pushed out.
async function expectWholeNote(page: Page, lang: Lang) {
  const sentence = note(page).locator('.ih-text')
  await expect(sentence).toHaveText(say(lang, 'login.illiniEmail'))
  await expect(note(page)).toBeInViewport({ ratio: 1 })
  expect(await sentence.evaluate(el => {
    const form = el.closest('.form')!.getBoundingClientRect(), box = el.getBoundingClientRect()
    return el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight
      && box.left >= form.left - 0.5 && box.right <= form.right + 0.5
  })).toBe(true)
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
    // What the login page keeps while a sign-up waits for its code; uni storage is localStorage on H5.
    await page.addInitScript(email => {
      localStorage.setItem('signup-pending-confirm', JSON.stringify({
        email, expiresAt: Date.now() + 30 * 60_000, cooldownUntil: 0,
      }))
    }, SIGN_IN_EMAIL)
    await openSignedOut(page, HOME)
    await page.locator('.ch-guest .ch-btn-line').click()
    await expect(page).toHaveURL(/pages\/login\/index\?/)
    await expect(page.locator('.confirm-title')).toBeVisible()
    await expect(page.locator('.tab-bar')).toHaveCount(0)
  })

  for (const [mode, selected] of [['signup', 'login.signUp'], ['SIGNUP', 'login.signIn'], ['login', 'login.signIn']] as const) {
    test(`${selected === 'login.signUp' ? '' : 'control: '}the login address with mode=${mode} opens the ${selected === 'login.signUp' ? 'sign-up' : 'sign-in'} tab`, async ({ page }) => {
      await openSignedOut(page, `${LOGIN}?mode=${mode}`)
      await expectTab(page, selected)
    })
  }

  for (const lang of ['zh', 'en'] as const) {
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
