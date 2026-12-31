import { test, expect, type Page } from '@playwright/test'
import { ITEM, TITLE, seedShareListing, openCardShareMenu } from './listing-share-fixture'
import { installTopicFixture, text, TOPIC, topicUrl } from './community-topic-fixture'

async function clipboard(page: Page, options: {
  writeFails?: boolean
  fallbackFails?: boolean
  native?: 'fails' | 'cancel' | 'success'
} = {}) {
  await page.addInitScript(options => {
    const host = window as unknown as {
      listingCopies: string[]
      listingShares: ShareData[]
      fallbackCopies: string[]
    }
    host.listingCopies = []
    host.listingShares = []
    host.fallbackCopies = []
    Object.defineProperty(navigator, 'share', {
      configurable: true,
      value: options.native ? async (data: ShareData) => {
        host.listingShares.push(data)
        if (options.native === 'cancel') throw new DOMException('Cancelled', 'AbortError')
        if (options.native === 'fails') throw new Error('Share unavailable')
      } : undefined,
    })
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: async (text: string) => {
        host.listingCopies.push(text)
        if (options.writeFails) throw new Error('Clipboard unavailable')
      } },
    })
    document.execCommand = (command: string) => {
      if (command.toLowerCase() !== 'copy') return false
      host.fallbackCopies.push((document.activeElement as HTMLTextAreaElement)?.value || '')
      return !options.fallbackFails
    }
  }, options)
}

async function copies(page: Page) {
  return page.evaluate(() => (window as unknown as { listingCopies: string[] }).listingCopies)
}

async function shares(page: Page) {
  return page.evaluate(() => (window as unknown as { listingShares: ShareData[] }).listingShares)
}

// The next message task observes the promise handlers after the native boundary settles.
function nextTask(page: Page) {
  return page.evaluate(() => new Promise<void>(resolve => {
    const channel = new MessageChannel()
    channel.port1.onmessage = () => {
      channel.port1.close()
      channel.port2.close()
      resolve()
    }
    channel.port2.postMessage(null)
  }))
}

for (const lang of ['zh', 'en'] as const) {
  test(`the seller bar shares the displayed listing in ${lang}`, async ({ page }) => {
    const copy = await seedShareListing(page, { lang })
    await clipboard(page)
    await page.goto(`/#/pages/detail/index?id=${ITEM}`)
    const buttons = page.locator('.action-bar [role="button"]')
    await expect(buttons).toHaveCount(4)
    await expect(buttons.first()).toHaveAttribute('aria-label', copy['a11y.share'])
    await buttons.first().click()
    await expect(page.locator('uni-toast')).toContainText(copy['detail.shareCopied'])
    const origin = new URL(page.url()).origin
    expect(await copies(page)).toEqual([
      `$80 \u00b7 ${lang === 'zh' ? TITLE : 'IKEA desk'}\n${origin}/share/${ITEM}${lang === 'zh' ? '?lang=zh' : ''}`,
    ])
  })

  test(`the detail share copies the displayed title and address in ${lang}`, async ({ page }) => {
    await seedShareListing(page, { lang })
    await clipboard(page)
    await page.goto(`/#/pages/detail/index?id=${ITEM}`)
    await page.locator('.img-share').click()
    await expect(page.locator('uni-toast')).toBeVisible()
    const origin = new URL(page.url()).origin
    expect(await copies(page)).toEqual([
      `$80 \u00b7 ${lang === 'zh' ? TITLE : 'IKEA desk'}\n${origin}/share/${ITEM}${lang === 'zh' ? '?lang=zh' : ''}`,
    ])
  })

  test(`the card menu shares the displayed wanted budget in ${lang}`, async ({ page }) => {
    const copy = await seedShareListing(page, { lang, listingType: 'wanted' })
    await clipboard(page)
    await page.goto('/#/pages/index/index')
    await page.getByRole('tab', { name: copy['home.tabWanted'], exact: true }).click()
    const price = page.locator('.card-price').first()
    await expect(price).toBeVisible()
    const displayedPrice = await price.innerText()
    await openCardShareMenu(page)
    await page.locator('.uni-actionsheet__cell').filter({ hasText: copy['home.shareItem'] }).click()
    await expect(page.locator('uni-toast')).toBeVisible()
    const origin = new URL(page.url()).origin
    expect(await copies(page)).toEqual([
      `${displayedPrice} \u00b7 ${lang === 'zh' ? TITLE : 'IKEA desk'}\n${origin}/share/${ITEM}${lang === 'zh' ? '?lang=zh' : ''}`,
    ])
  })
}

test('a copy failure reports the action result', async ({ page }) => {
  const copy = await seedShareListing(page)
  await clipboard(page, { writeFails: true, fallbackFails: true })
  await page.goto(`/#/pages/detail/index?id=${ITEM}`)
  await page.locator('.img-share').click()
  await expect(page.locator('uni-toast')).toContainText(copy['error.actionFailed'])
  await expect(page.locator('uni-toast')).not.toContainText(copy['detail.linkCopied'])
  await expect(page.locator('uni-toast')).not.toContainText(copy['detail.shareCopied'])
  expect(await copies(page)).toHaveLength(1)
  expect(await page.evaluate(() => (window as unknown as { fallbackCopies: string[] }).fallbackCopies)).toHaveLength(1)
})

test('an unavailable share sheet continues with copying', async ({ page }) => {
  await seedShareListing(page)
  await clipboard(page, { native: 'fails' })
  await page.goto(`/#/pages/detail/index?id=${ITEM}`)
  await page.locator('.img-share').click()
  await expect(page.locator('uni-toast')).toBeVisible()
  expect(await copies(page)).toEqual([`$80 \u00b7 IKEA desk\n${new URL(page.url()).origin}/share/${ITEM}`])
})

test('a clipboard fallback confirms its completed copy', async ({ page }) => {
  const copy = await seedShareListing(page)
  await clipboard(page, { writeFails: true })
  await page.goto(`/#/pages/detail/index?id=${ITEM}`)
  await page.locator('.img-share').click()
  await expect(page.locator('uni-toast')).toBeVisible()
  const expected = `$80 \u00b7 IKEA desk\n${new URL(page.url()).origin}/share/${ITEM}`
  expect(await page.evaluate(() => (window as unknown as { fallbackCopies: string[] }).fallbackCopies)).toEqual([expected])
  await expect(page.locator('uni-toast')).toContainText(copy['detail.shareCopied'])
})

for (const result of ['success', 'cancel'] as const) {
  test(`control: a native share ${result} leaves the clipboard and feedback alone`, async ({ page }) => {
    await seedShareListing(page)
    await clipboard(page, { native: result })
    await page.goto(`/#/pages/detail/index?id=${ITEM}`)
    await page.locator('.img-share').click()
    await nextTask(page)
    expect(await shares(page)).toHaveLength(1)
    expect(await copies(page)).toEqual([])
    await expect(page.locator('uni-toast')).toHaveCount(0)
  })
}

// A topic or an update is shared by its first 60 characters, with an ellipsis only when there were more.
const LONG = 'Sublet near the quad, '.repeat(4).slice(0, 70)
const SHORT = 'Desk lamp for free'
const sharedLine = (words: string) => words.length > 60 ? `${words.slice(0, 60)}\u2026` : words
const topicShareButton = (page: Page) => page.locator(`.stat-btn[aria-label="${text('a11y.share')}"]`)

async function openUpdates(page: Page, contents: string[]) {
  const updates = contents.map((content, index) => ({
    ...TOPIC, id: `66666666-6666-4666-8666-${String(index).padStart(12, '0')}`, title: null, category: null, content,
  }))
  await page.route('**/rest/v1/posts?**', route => route.fulfill({
    status: 200, contentType: 'application/json', headers: { 'content-range': `0-${updates.length - 1}/${updates.length}` },
    body: JSON.stringify(updates),
  }))
  await page.goto('/#/pages/plaza/index?view=all', { waitUntil: 'networkidle' })
  await expect(page.locator('.post-card')).toHaveCount(updates.length)
  return updates.map((update, index) => ({
    id: update.id,
    share: page.locator('.post-card').nth(index).getByRole('button', { name: text('a11y.share'), exact: true }),
  }))
}

for (const result of ['success', 'cancel'] as const) {
  test(`the topic page hands its line and address to the share sheet (${result})`, async ({ page }) => {
    const fixture = await installTopicFixture(page)
    fixture.topic.title = LONG
    await clipboard(page, { native: result })
    await page.goto(topicUrl(), { waitUntil: 'networkidle' })
    await topicShareButton(page).click()
    await nextTask(page)
    const url = `${new URL(page.url()).origin}/share-post/${TOPIC.id}`
    expect(await shares(page)).toEqual([{ title: sharedLine(LONG), text: sharedLine(LONG), url }])
    expect(await copies(page)).toEqual([])
    await expect(page.locator('uni-toast')).toHaveCount(0)
  })

  test(`the share button of an update in the list hands its line and address to the share sheet (${result})`, async ({ page }) => {
    await installTopicFixture(page)
    await clipboard(page, { native: result })
    const [long, short] = await openUpdates(page, [LONG, SHORT])
    await long.share.click()
    await nextTask(page)
    await short.share.click()
    await nextTask(page)
    const origin = new URL(page.url()).origin
    expect(await shares(page)).toEqual([
      { title: sharedLine(LONG), text: sharedLine(LONG), url: `${origin}/share-post/${long.id}` },
      { title: SHORT, text: SHORT, url: `${origin}/share-post/${short.id}` },
    ])
    expect(await copies(page)).toEqual([])
    await expect(page.locator('uni-toast')).toHaveCount(0)
  })
}

test('a short topic title is shared without an ellipsis', async ({ page }) => {
  const fixture = await installTopicFixture(page)
  fixture.topic.title = SHORT
  await clipboard(page, { native: 'success' })
  await page.goto(topicUrl(), { waitUntil: 'networkidle' })
  await topicShareButton(page).click()
  await nextTask(page)
  expect((await shares(page)).map(data => data.title)).toEqual([SHORT])
})

test('control: without a share sheet the topic page and the list copy the line and address', async ({ page }) => {
  const fixture = await installTopicFixture(page)
  fixture.topic.title = LONG
  await clipboard(page)
  await page.goto(topicUrl(), { waitUntil: 'networkidle' })
  await topicShareButton(page).click()
  await expect(page.locator('uni-toast')).toContainText(text('plaza.contentCopied'))
  const origin = new URL(page.url()).origin
  expect(await copies(page)).toEqual([`${LONG.slice(0, 60)}\u2026\n${origin}/share-post/${TOPIC.id}`])

  const [long] = await openUpdates(page, [LONG])
  await long.share.click()
  await expect.poll(() => copies(page)).toHaveLength(2)
  expect((await copies(page))[1]).toBe(`${LONG.slice(0, 60)}\u2026\n${origin}/share-post/${long.id}`)
  await expect(page.locator('uni-toast')).toContainText(text('plaza.contentCopied'))
})

test('control: buyer and reserved seller bars retain their first action', async ({ page }) => {
  const copy = await seedShareListing(page, { status: 'reserved' })
  await page.goto(`/#/pages/detail/index?id=${ITEM}`)
  await expect(page.locator('.action-bar [role="button"]').first()).toHaveAttribute('aria-label', copy['detail.save'])
  await expect(page.locator('.action-bar [role="button"]')).toHaveCount(3)
})

test('control: the buyer bar keeps its save and contact entries', async ({ page }) => {
  const copy = await seedShareListing(page, { owner: false })
  await page.goto(`/#/pages/detail/index?id=${ITEM}`)
  await expect(page.locator('.action-bar [role="button"]').first()).toHaveAttribute('aria-label', copy['detail.save'])
  await expect(page.locator('.action-bar').getByRole('button', { name: copy['detail.chat'], exact: true })).toBeVisible()
})
