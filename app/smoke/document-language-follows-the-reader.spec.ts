import { test, expect } from '@playwright/test'
import { installTopicFixture, READER } from './community-topic-fixture'
import en from '../src/composables/i18n/messages/en'
import zh from '../src/composables/i18n/messages/zh'

/**
 * The document has to say which language it is actually in.
 *
 * app/index.html declares lang="en" and explains why: the CSP allows no inline
 * script, so the shell cannot follow the reader's saved choice before any
 * script has run. That is a fine starting value. What was missing is anything
 * correcting it afterwards — so a reader who picked English got the whole app,
 * on every route, still declared as Chinese.
 *
 * That is not cosmetic. A screen reader chooses its voice and its
 * pronunciation rules from this attribute, so every English string on every
 * page was announced by a Chinese voice; and the crawler that renders a shared
 * link reads the same wrong declaration.
 *
 * syncUniLocale is the one choke point: ensureLangInit calls it for the saved
 * or detected language, and setLang calls it on every switch.
 */

const docLang = (page: import('@playwright/test').Page) =>
  page.evaluate(() => document.documentElement.lang)

test('a saved English preference is declared on the document', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('welcomed', '1')
    localStorage.setItem('lang', 'en')
  })
  await page.goto('/#/pages/index/index', { waitUntil: 'domcontentloaded' })

  await expect.poll(() => docLang(page), {
    message: 'an English reader is still served a document declared as Chinese',
    timeout: 20_000,
  }).toBe('en')
})

test('a saved Chinese preference is declared too, so this is not a constant', async ({ page }) => {
  // Control. Without it the assertion above is satisfied by hardcoding 'en',
  // which would be exactly the same bug pointing the other way.
  await page.addInitScript(() => {
    localStorage.setItem('welcomed', '1')
    localStorage.setItem('lang', 'zh')
  })
  await page.goto('/#/pages/index/index', { waitUntil: 'domcontentloaded' })

  await expect.poll(() => docLang(page), {
    message: 'a Chinese reader must keep the Chinese declaration',
    timeout: 20_000,
  }).toBe('zh')
})

test('language selection updates labels and title and survives a reload', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('welcomed', '1')
    if (!localStorage.getItem('lang')) localStorage.setItem('lang', 'zh')
  })
  await page.goto('/#/pages/index/index', { waitUntil: 'domcontentloaded' })
  await expect.poll(() => docLang(page), { timeout: 20_000 }).toBe('zh')

  // .mh-lang is the header toggle on Home, wired straight to toggleLang.
  await expect(page).toHaveTitle('首页 · 玉米地')
  const toggle = page.locator('.mh-lang').first()
  await expect(toggle).toBeVisible({ timeout: 15_000 })
  await toggle.click()

  await expect.poll(() => docLang(page), {
    message: 'the declaration did not follow the switch the reader just made',
    timeout: 20_000,
  }).toBe('en')
  await expect(page).toHaveTitle('Home · Cornfield')
  await page.reload()
  await expect.poll(() => docLang(page)).toBe('en')
  await expect(page).toHaveTitle('Home · Cornfield')
  await toggle.click()
  await expect(page).toHaveTitle('首页 · 玉米地')
})

for (const [device, viewport] of [
  ['phone', { width: 390, height: 844 }],
  ['tablet', { width: 1024, height: 768 }],
  ['desktop', { width: 1440, height: 900 }],
] as const) {
  test(`${device}: a new visitor can change language on welcome and sign-in`, async ({ page }) => {
    await page.setViewportSize(viewport)
    await page.addInitScript(() => {
      if (!localStorage.getItem('lang')) localStorage.setItem('lang', 'en')
    })
    await page.goto('/#/pages/welcome/index', { waitUntil: 'domcontentloaded' })
    const language = page.locator('.language-choice')
    await language.getByRole('button', { name: 'Switch to Chinese' }).click()
    await expect.poll(() => docLang(page)).toBe('zh')
    await expect(page).toHaveTitle('玉米地')
    await page.goto('/#/pages/login/index', { waitUntil: 'domcontentloaded' })
    await language.getByRole('button', { name: '切换到英文' }).click()
    await expect(page).toHaveTitle('Sign In · Cornfield')
    await expect(page.locator('.tab-bar')).toContainText('Sign In')
    await page.reload()
    await expect.poll(() => docLang(page)).toBe('en')
    await expect(language.getByRole('button', { name: 'Switch to Chinese' })).toBeVisible()
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  })
}

// D-78 item 24: on a phone the terms and the consent page can be read in the other language.
test.describe('the terms and the consent page change language on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } })
  const languageButton = (page: import('@playwright/test').Page) => page.locator('.header .language-choice [role=button]').filter({ visible: true })

  for (const signedIn of [false, true]) {
    test(`one tap shows the terms in Chinese and the privacy tab stays open (${signedIn ? 'signed in' : 'signed out'})`, async ({ page }) => {
      await installTopicFixture(page, { user: signedIn ? READER : null, lang: 'en' })
      await page.goto('/#/pages/legal/index?type=terms', { waitUntil: 'networkidle' })
      await page.getByRole('tab', { name: en['legal.privacy'], exact: true }).click()
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(en['legal.privacy'])
      await expect(languageButton(page)).toHaveCount(1)
      await languageButton(page).click()
      await expect.poll(() => docLang(page)).toBe('zh')
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(zh['legal.privacy'])
      await expect(page.getByRole('tab', { selected: true })).toHaveText(zh['legal.privacy'])
    })
  }

  test('one tap shows the consent page in Chinese', async ({ page }) => {
    await installTopicFixture(page, { lang: 'en' })
    // A member who has not agreed yet.
    await page.route('**/rest/v1/rpc/get_my_profile', route => route.fulfill({
      status: 200, contentType: 'application/json',
      body: JSON.stringify({
        id: READER, nickname: 'Reader', avatar_url: null, tos_version: '0', bio: '', location: 'UIUC',
        is_illini_verified: true, suspension_level: 0, suspended_until: null,
      }),
    }))
    await page.goto('/#/pages/reconsent/index', { waitUntil: 'networkidle' })
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(en['reconsent.firstTitle'])
    await expect(languageButton(page)).toHaveCount(1)
    await languageButton(page).click()
    await expect.poll(() => docLang(page)).toBe('zh')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(zh['reconsent.firstTitle'])
  })

  test('at 1280px the terms page has one language button, the one of the sidebar', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 })
    await installTopicFixture(page, { user: null, lang: 'en' })
    await page.goto('/#/pages/legal/index?type=terms', { waitUntil: 'networkidle' })
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(en['legal.terms'])
    await expect(page.locator(`[aria-label="${en['a11y.langToggle']}"]`).filter({ visible: true })).toHaveCount(1)
  })
})

// D-78 item 28: uni's own words (the Cancel of a menu, the buttons of a dialog) are in the app's language.
test.describe('uni follows the language of the app', () => {
  test.use({ viewport: { width: 390, height: 844 } })
  const lastRowOfMenu = async (page: import('@playwright/test').Page, saved: string | null) => {
    await page.addInitScript((lang) => {
      localStorage.setItem('welcomed', '1')
      if (lang) localStorage.setItem('lang', lang)
    }, saved)
    await page.goto('/#/pages/index/index', { waitUntil: 'networkidle' })
    // Not returned: the menu's promise settles only when it is closed.
    await page.evaluate(() => { (window as any).uni.showActionSheet({ itemList: ['Alpha', 'Beta'] }) })
    const rows = page.locator('.uni-actionsheet__cell').filter({ visible: true })
    await expect(rows.first()).toHaveText('Alpha')
    return rows.last()
  }

  test.describe('a Traditional Chinese browser', () => {
    test.use({ locale: 'zh-TW' })
    test('with nothing saved, the app is in English and so is the Cancel of a menu', async ({ page }) => {
      const cancel = await lastRowOfMenu(page, null)
      await expect.poll(() => docLang(page)).toBe('en')
      await expect(cancel).toHaveText('Cancel')
    })
    test('a saved language wins over the browser', async ({ page }) => {
      const cancel = await lastRowOfMenu(page, 'zh')
      await expect.poll(() => docLang(page)).toBe('zh')
      await expect(cancel).toHaveText('\u53d6\u6d88')
    })
    test('when the browser refuses to store uni\'s language, uni keeps the browser\'s words and the app still opens', async ({ page }) => {
      await page.addInitScript(() => {
        const setItem = Storage.prototype.setItem
        Storage.prototype.setItem = function (key: string, value: string) {
          if (key === 'UNI_LOCALE') throw new DOMException('The quota has been exceeded.', 'QuotaExceededError')
          return setItem.call(this, key, value)
        }
      })
      const cancel = await lastRowOfMenu(page, null)
      await expect.poll(() => docLang(page)).toBe('en')
      await expect(cancel).toHaveText('\u53d6\u6d88')
    })
  })

  test.describe('a Simplified Chinese browser', () => {
    test.use({ locale: 'zh-CN' })
    test('with nothing saved, the Cancel of a menu is in Chinese', async ({ page }) => {
      const cancel = await lastRowOfMenu(page, null)
      await expect.poll(() => docLang(page)).toBe('zh')
      await expect(cancel).toHaveText('\u53d6\u6d88')
    })
  })
})
