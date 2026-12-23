import { test, expect, type Locator } from '@playwright/test'
import { installTopicFixture } from './community-topic-fixture'
import { regionLabel } from '../src/utils/region'
import zh from '../src/composables/i18n/messages/zh'
import en from '../src/composables/i18n/messages/en'

/*
 * D-68: the line under the wordmark names the region instead of the product's former name, in the
 * phone header of the home page and in the desktop rail, and the campus verification badge takes its
 * word from the catalogs. Each of them stays one line inside the box that holds it.
 */
const catalogs: Record<'zh' | 'en', Record<string, string>> = { zh, en }

// What the layout did with a line: whether its words wrap (their box is taller than it is with wrapping
// switched off) and where they end against the inner edge of the box that holds them.
const measure = (line: Locator, holder: string) => line.evaluate((element, selector) => {
  const box = element.closest(selector)
  if (!(element instanceof HTMLElement) || !box) throw new TypeError(`Expected ${selector} around the line`)
  const words = document.createRange()
  words.selectNodeContents(element)
  const shown = words.getBoundingClientRect()
  const wrapping = element.style.whiteSpace
  element.style.whiteSpace = 'nowrap'
  const unwrapped = words.getBoundingClientRect().height
  element.style.whiteSpace = wrapping
  return {
    wraps: shown.height > unwrapped + 0.5,
    right: shown.right,
    edge: box.getBoundingClientRect().right - Number.parseFloat(getComputedStyle(box).paddingRight),
  }
}, holder)

async function expectOneLineInside(line: Locator, holder: string) {
  const geometry = await measure(line, holder)
  expect(geometry.wraps, JSON.stringify(geometry)).toBe(false)
  expect(geometry.right, JSON.stringify(geometry)).toBeLessThanOrEqual(geometry.edge + 0.5)
}

for (const lang of ['zh', 'en'] as const) {
  test.describe(`${lang} at 390px`, () => {
    // uni-h5 reads the window width from the screen, so both have to move.
    test.use({ viewport: { width: 390, height: 844 }, screen: { width: 390, height: 844 }, isMobile: true, hasTouch: true })

    test('the home header names the region under the wordmark', async ({ page }, testInfo) => {
      await installTopicFixture(page, { lang })
      await page.goto('/#/pages/index/index', { waitUntil: 'networkidle' })
      const line = page.locator('.mobile-header .mh-eyebrow')
      await expect(line).toHaveText(regionLabel(lang))
      await expectOneLineInside(line, '.mh-brand')
      await page.screenshot({ path: testInfo.outputPath(`home-390-${lang}.png`), animations: 'disabled' })
    })

    test('the campus verification badge takes its word from the catalogs', async ({ page }, testInfo) => {
      await installTopicFixture(page, { lang })
      await page.goto('/#/pages/illini-verify/index', { waitUntil: 'networkidle' })
      const badge = page.locator('.hero-badge .hero-illini')
      await expect(badge).toHaveText(catalogs[lang]['profile.verifiedShort'])
      await expectOneLineInside(badge, '.hero-badge')
      await page.screenshot({ path: testInfo.outputPath(`verify-390-${lang}.png`), animations: 'disabled' })
    })
  })

  for (const width of [768, 1280]) {
    test.describe(`${lang} rail at ${width}px`, () => {
      test.use({ viewport: { width, height: 800 }, screen: { width, height: 800 }, isMobile: false, hasTouch: false, deviceScaleFactor: 1 })

      test('the rail names the region under the wordmark', async ({ page }, testInfo) => {
        await installTopicFixture(page, { lang })
        await page.goto('/#/pages/index/index', { waitUntil: 'networkidle' })
        const line = page.locator('.app-sidebar .asb-eyebrow')
        await expect(line).toBeVisible()
        await expect(line).toHaveText(regionLabel(lang))
        await expectOneLineInside(line, '.asb-brand')
        await page.screenshot({ path: testInfo.outputPath(`rail-${width}-${lang}.png`), animations: 'disabled' })
      })
    })
  }
}

test.describe('control', () => {
  test.use({ viewport: { width: 768, height: 800 }, screen: { width: 768, height: 800 }, isMobile: false, hasTouch: false, deviceScaleFactor: 1 })

  // Without it the geometry above could be satisfied by a measurement that never reports a wrap.
  test('the measurement reports a wrap once the rail is too narrow for the line', async ({ page }) => {
    await installTopicFixture(page, { lang: 'en' })
    await page.goto('/#/pages/index/index', { waitUntil: 'networkidle' })
    const line = page.locator('.app-sidebar .asb-eyebrow')
    await expect(line).toHaveText(regionLabel('en'))
    expect((await measure(line, '.asb-brand')).wraps).toBe(false)
    await page.addStyleTag({ content: '.app-sidebar .asb-word { max-width: 60px; }' })
    expect((await measure(line, '.asb-brand')).wraps).toBe(true)
  })
})
