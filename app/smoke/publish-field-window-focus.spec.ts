import { test, expect, devices } from '@playwright/test'
import { openPublishForm, publishWords } from './publish-field-fixture'

// The rest of the smoke suite runs the WebKit iPhone profile, where the framework's own keyboard
// handling blurs any field that gets a blur event. This case runs a Chromium phone instead.
test.use({ browserName: 'chromium', ...devices['Pixel 7'], viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' })

for (const language of ['en', 'zh'] as const) {
  test(`a field focused for its problem takes the typing again when the window returns ${language}`, async ({ page }) => {
    await openPublishForm(page, language)
    const words = publishWords[language]
    await page.locator('.ph-title').click()
    await page.locator('.submit-bar').getByRole('button', { name: words['publish.submit'], exact: true }).click()
    const title = page.getByRole('textbox', { name: words['publish.titlePlaceholder'], exact: true })
    await expect(title).toBeFocused()
    // The window loses focus: its focused field gets a blur event and stays the active element.
    await page.evaluate(() => {
      Object.defineProperty(document, 'hasFocus', { configurable: true, value: () => false })
      const field = document.activeElement!
      window.dispatchEvent(new FocusEvent('blur'))
      field.dispatchEvent(new FocusEvent('blur'))
    })
    // toBeFocused also asks document.hasFocus(), so while the window is away the active element is read itself.
    expect(await title.evaluate(field => document.activeElement === field), 'the field stays active while the window is away').toBe(true)
    // The window comes back and gives its active element the focus event again.
    await page.evaluate(() => {
      Reflect.deleteProperty(document, 'hasFocus')
      window.dispatchEvent(new FocusEvent('focus'))
      document.activeElement!.dispatchEvent(new FocusEvent('focus'))
    })
    await expect(title).toBeFocused()
    await page.keyboard.type('Desk lamp')
    await expect(title).toHaveValue('Desk lamp')
    await expect(page.locator('#publish-title-error')).toHaveCount(0)
  })
}
