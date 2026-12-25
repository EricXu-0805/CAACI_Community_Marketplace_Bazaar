import { test, expect, type Page } from '@playwright/test'
import { openPublishForm, publishWords } from './publish-field-fixture'

test.use({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' })

async function submit(page: Page, name: string) {
  await page.locator('.ph-title').click()
  await page.locator('.submit-bar').getByRole('button', { name, exact: true }).click()
}

for (const language of ['en', 'zh'] as const) {
  const words = publishWords[language]
  test(`category choices start open and condition follows the choice ${language}`, async ({ page }) => {
    await openPublishForm(page, language)
    const category = page.getByRole('button', { name: words['publish.category'], exact: true })
    const condition = page.getByRole('button', { name: words['publish.condition'], exact: true })
    await expect(category).toHaveAttribute('aria-expanded', 'true')
    await expect(page.locator('#publish-category-options')).toBeVisible()
    await expect(page.locator('.sel-pill.active')).toHaveCount(0)
    await expect(condition).toHaveAttribute('aria-expanded', 'false')
    await page.getByRole('button', { name: words['cat.electronics'], exact: true }).click()
    await expect(category).toHaveAttribute('aria-expanded', 'false')
    await expect(condition).toHaveAttribute('aria-expanded', 'true')
    await expect(page.locator('#publish-condition-options')).toBeVisible()
  })

  test(`an empty form shows its field problems together ${language}`, async ({ page }) => {
    const writes = await openPublishForm(page, language)
    await submit(page, words['publish.submit'])
    await expect(page.locator('.field-error')).toHaveCount(3)
    for (const field of ['title', 'price', 'category']) {
      await expect(page.locator(`#publish-${field}-error`)).toHaveAttribute('role', 'alert')
    }
    const title = page.getByRole('textbox', { name: words['publish.titlePlaceholder'], exact: true })
    await expect(title).toBeFocused()
    await expect(title).toHaveAttribute('aria-invalid', 'true')
    await expect(title).toHaveAttribute('aria-describedby', 'publish-title-error')
    await expect(page.locator('uni-toast')).toHaveCount(0)
    expect(writes).toEqual([])
    await title.fill('Desk lamp')
    await expect(page.locator('#publish-title-error')).toHaveCount(0)
    await expect(title).toHaveAttribute('aria-invalid', 'false')
    await expect(title).not.toHaveAttribute('aria-describedby')
    await expect(page.locator('.field-error')).toHaveCount(2)
    await page.getByRole('button', { name: words['publish.typeWanted'], exact: true }).click()
    await expect(page.locator('.field-error')).toHaveCount(0)
  })

  test(`the category problem is visible and focused ${language}`, async ({ page }) => {
    const writes = await openPublishForm(page, language)
    await page.getByRole('textbox', { name: words['publish.titlePlaceholder'], exact: true }).fill('Desk lamp')
    await page.getByRole('spinbutton', { name: words['publish.price'], exact: true }).fill('25')
    await submit(page, words['publish.submit'])
    await expect(page.locator('.field-error')).toHaveCount(1)
    const category = page.getByRole('button', { name: words['publish.category'], exact: true })
    await expect(category).toBeFocused()
    await expect(category).toHaveAttribute('aria-describedby', 'publish-category-error')
    await expect(category).not.toHaveAttribute('aria-invalid')
    const error = page.locator('#publish-category-error')
    await expect(error).toBeInViewport()
    const line = await error.boundingBox()
    const bar = await page.locator('.submit-bar').boundingBox()
    expect(line!.y + line!.height).toBeLessThan(bar!.y)
    await expect(page.locator('uni-toast')).toHaveCount(0)
    expect(writes).toEqual([])
  })

  test(`description follows the category fields ${language}`, async ({ page }) => {
    await openPublishForm(page, language)
    const ordered = await page.locator('.form').evaluate(form => {
      const fields = ['.title-group', '.price-input', '[aria-controls="publish-category-options"]', '[aria-controls="publish-condition-options"]', '.description-group']
        .map(selector => form.querySelector(selector)!)
      return fields.every((field, index) => index === 0 || !!(fields[index - 1].compareDocumentPosition(field) & Node.DOCUMENT_POSITION_FOLLOWING))
    })
    expect(ordered).toBe(true)
    await expect(page.locator('.description-group textarea')).toHaveAttribute('aria-label', words['publish.descPlaceholder'])
  })

  test(`community navigation asks about a draft ${language}`, async ({ page }) => {
    await openPublishForm(page, language)
    await page.getByRole('textbox', { name: words['publish.titlePlaceholder'], exact: true }).fill('Desk lamp')
    await expect(page.locator('.ask-community')).toBeVisible()
    await page.locator('.ask-community').click()
    await expect(page.locator('.uni-modal')).toBeVisible()
    await expect(page).toHaveURL(/pages\/publish\/index/)
    await page.locator('.uni-modal__btn').filter({ hasText: words['publish.draftDiscard'] }).click()
    await expect(page).toHaveURL(/pages\/plaza\/index/)
  })
}

test('title and description checks each keep their own line', async ({ page }) => {
  await openPublishForm(page)
  await page.getByRole('textbox', { name: 'Title (required)', exact: true }).fill('x')
  await page.locator('.description-group textarea').fill('casino')
  await submit(page, publishWords.en['publish.submit'])
  await expect(page.locator('.field-error')).toHaveCount(4)
  await expect(page.locator('#publish-title-error')).toBeVisible()
  await expect(page.locator('#publish-description-error')).toBeVisible()
  await page.locator('.description-group textarea').fill('A working lamp')
  await expect(page.locator('#publish-description-error')).toHaveCount(0)
  await expect(page.locator('#publish-title-error')).toBeVisible()
})

test('the condition line stays while another category without details is chosen', async ({ page }) => {
  await openPublishForm(page)
  const words = publishWords.en
  await page.getByRole('textbox', { name: words['publish.titlePlaceholder'], exact: true }).fill('Desk lamp')
  await page.getByRole('spinbutton', { name: words['publish.price'], exact: true }).fill('25')
  await page.getByRole('button', { name: words['cat.electronics'], exact: true }).click()
  await submit(page, words['publish.submit'])
  await expect(page.locator('#publish-condition-error')).toHaveText(words['publish.needCondition'])
  await page.getByRole('button', { name: words['publish.category'], exact: true }).click()
  await page.getByRole('button', { name: words['cat.furniture'], exact: true }).click()
  await expect(page.getByRole('button', { name: words['publish.category'], exact: true })).toHaveAttribute('aria-expanded', 'false')
  await expect(page.locator('#publish-condition-error')).toHaveText(words['publish.needCondition'])
})

test('the price advisory still asks for confirmation', async ({ page }) => {
  const writes = await openPublishForm(page)
  await page.getByRole('textbox', { name: 'Title (required)', exact: true }).fill('Desk lamp')
  await page.getByRole('spinbutton', { name: 'Price', exact: true }).fill('100001')
  await page.getByRole('button', { name: 'Category', exact: true }).click()
  await page.getByRole('button', { name: 'Electronics', exact: true }).click()
  await page.getByRole('button', { name: 'Condition', exact: true }).click()
  await page.getByRole('button', { name: publishWords.en['condition.good'], exact: true }).click()
  await submit(page, publishWords.en['publish.submit'])
  await expect(page.locator('.uni-modal')).toBeVisible()
  await page.locator('.uni-modal__btn').filter({ hasText: publishWords.en['publish.priceTooHighCancel'] }).click()
  expect(writes).toEqual([])
  await expect(page.locator('.title-input input')).toHaveValue('Desk lamp')
})

async function setVisibility(page: Page, state: 'hidden' | 'visible') {
  await page.evaluate(state => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state })
    document.dispatchEvent(new Event('visibilitychange'))
  }, state)
  if (state === 'hidden') await expect(page.locator('.form')).toHaveCount(0)
  else await expect(page.locator('.form')).toBeVisible()
}

test('a corrected field does not take the focus back when the page returns', async ({ page }) => {
  await openPublishForm(page)
  const words = publishWords.en
  await submit(page, words['publish.submit'])
  const title = page.getByRole('textbox', { name: words['publish.titlePlaceholder'], exact: true })
  await expect(title).toBeFocused()
  await title.fill('Desk lamp')
  const description = page.locator('.description-group textarea')
  await description.click()
  await expect(description).toBeFocused()
  await setVisibility(page, 'hidden')
  await setVisibility(page, 'visible')
  await expect(title).not.toBeFocused()
  await expect(page.locator('.submit-bar')).toBeVisible()
  await expect(page.locator('.tabbar').filter({ visible: true })).toHaveCount(1)
})

test('the next field with a problem keeps the focus it is given', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await openPublishForm(page)
  const words = publishWords.en
  const publish = page.locator('.submit-bar').getByRole('button', { name: words['publish.submit'], exact: true })
  await publish.click()
  const title = page.getByRole('textbox', { name: words['publish.titlePlaceholder'], exact: true })
  await expect(title).toBeFocused()
  await title.fill('Desk lamp')
  await publish.click()
  const price = page.getByRole('spinbutton', { name: words['publish.price'], exact: true })
  await expect(price).toBeFocused()
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
  await expect(price).toBeFocused()
})

for (const category of ['housing', 'rideshare'] as const) {
  test(`the ${category} details line stays above the publish bar on a short phone`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 553 })
    await openPublishForm(page)
    const words = publishWords.en
    await page.getByRole('textbox', { name: words['publish.titlePlaceholder'], exact: true }).fill('Spring term offer')
    await page.getByRole('spinbutton', { name: words['publish.price'], exact: true }).fill('500')
    await page.getByRole('button', { name: words[`cat.${category}`], exact: true }).click()
    await submit(page, words['publish.submit'])
    const error = page.locator('#publish-details-error')
    await expect(error).toBeInViewport()
    const line = await error.boundingBox()
    const bar = await page.locator('.submit-bar').boundingBox()
    expect(line!.y + line!.height).toBeLessThan(bar!.y)
  })
}

test('the trip details line stays until a trip detail changes', async ({ page }) => {
  await openPublishForm(page)
  const words = publishWords.en
  await page.getByRole('textbox', { name: words['publish.titlePlaceholder'], exact: true }).fill('Ride to Chicago')
  await page.getByRole('spinbutton', { name: words['publish.price'], exact: true }).fill('20')
  await page.getByRole('button', { name: words['cat.rideshare'], exact: true }).click()
  await submit(page, words['publish.submit'])
  const error = page.locator('#publish-details-error')
  await expect(error).toBeVisible()
  const origin = page.getByRole('textbox', { name: words['listingDetails.origin'], exact: true })
  await origin.focus()
  await origin.blur()
  await expect(error).toBeVisible()
  await origin.fill('Chicago')
  await expect(error).toHaveCount(0)
})

test('an untouched form left for another tab returns without its old problem lines', async ({ page }) => {
  await openPublishForm(page)
  const words = publishWords.en
  await submit(page, words['publish.submit'])
  await expect(page.locator('.field-error')).toHaveCount(3)
  await page.locator('.ph-title').click()
  await page.locator('.tabbar').filter({ visible: true }).getByRole('button', { name: words['nav.home'], exact: true }).click()
  await expect(page).not.toHaveURL(/pages\/publish\/index/)
  await page.locator('.tabbar').filter({ visible: true }).getByRole('button', { name: words['nav.post'], exact: true }).click()
  await expect(page).toHaveURL(/pages\/publish\/index/)
  await expect(page.locator('.form')).toBeVisible()
  await expect(page.locator('.field-error')).toHaveCount(0)
  await expect(page.getByRole('textbox', { name: words['publish.titlePlaceholder'], exact: true })).toHaveAttribute('aria-invalid', 'false')
})

test('problem lines stay while the app is only in the background', async ({ page }) => {
  await openPublishForm(page)
  await submit(page, publishWords.en['publish.submit'])
  await expect(page.locator('.field-error')).toHaveCount(3)
  await setVisibility(page, 'hidden')
  await setVisibility(page, 'visible')
  await expect(page.locator('.field-error')).toHaveCount(3)
})
