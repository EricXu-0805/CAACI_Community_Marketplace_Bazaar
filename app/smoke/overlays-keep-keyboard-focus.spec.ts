import { test, expect, type Locator, type Page, type Route } from '@playwright/test'
import { installTopicFixture, text, AUTHOR, READER, TOPIC } from './community-topic-fixture'

/*
 * Four panels say they are modal dialogs: the reply sheet in the community list, the offer and
 * meetup sheets in a conversation, and the rating sheet on a listing. Each kept Tab inside itself
 * from a template @keydown. On H5 a template listener on a uni element is handed uni's own event
 * object: its currentTarget is a plain record without querySelectorAll, and it carries no
 * shiftKey. So the reply sheet did nothing on Tab, the other three threw, and focus walked out to
 * the page behind a dialog that claims to be modal.
 *
 * Everything here is done from the keyboard in the running H5 page: the panel is opened with Enter
 * on its button, and Tab, Shift+Tab and Escape are real key presses.
 */
const CONVERSATION = '77777777-7777-4777-8777-777777777777'
const LISTING = '88888888-8888-4888-8888-888888888888'
const UPDATE = { ...TOPIC, id: '66666666-6666-4666-8666-666666666666', title: null, category: null, content: 'A campus update without a title' }

const answer = (route: Route, body: unknown) => route.fulfill({
  status: 200, contentType: 'application/json', headers: { 'content-range': '0-0/1' }, body: JSON.stringify(body),
})
// PostgREST marks a read of one row with this Accept header; every other read expects a list.
const wantsOneRow = (route: Route) => (route.request().headers().accept || '').includes('vnd.pgrst.object+json')

function listing(status: 'active' | 'sold') {
  return {
    id: LISTING, user_id: AUTHOR, title: 'Desk lamp', title_i18n: null, description: 'A lamp', price: 15,
    category: 'furniture', condition: 'mint', status, listing_type: 'sell', location: 'UIUC', location_verified: true,
    negotiable: true, images: [], image_dimensions: [], view_count: 5, favorite_count: 1,
    created_at: '2026-11-01T00:00:00Z', updated_at: '2026-11-01T00:00:00Z', profile: TOPIC.profile,
  }
}

// Each of these loads a page as the signed-in reader and returns the button that opens the panel.
async function replyButton(page: Page): Promise<Locator> {
  await installTopicFixture(page)
  await page.route('**/rest/v1/posts?**', route => answer(route, [UPDATE]))
  await page.goto('/#/pages/plaza/index?view=all', { waitUntil: 'networkidle' })
  return page.locator('.post-card').getByRole('button', { name: text('a11y.comment'), exact: true })
}

async function conversationButton(page: Page, button: string): Promise<Locator> {
  await installTopicFixture(page)
  const row = {
    id: CONVERSATION, item_id: LISTING, buyer_id: READER, seller_id: AUTHOR,
    created_at: '2026-11-01T00:00:00Z', last_message_at: '2026-11-01T00:00:00Z',
    is_pinned_buyer: false, is_pinned_seller: false, is_muted_buyer: false, is_muted_seller: false,
    item: listing('active'), buyer: { id: READER, nickname: 'Reader', avatar_url: null }, seller: TOPIC.profile,
  }
  await page.route('**/rest/v1/conversations?**', route => answer(route, wantsOneRow(route) ? row : []))
  await page.goto(`/#/pages/chat/index?id=${CONVERSATION}`, { waitUntil: 'networkidle' })
  return page.locator(button)
}

async function rateButton(page: Page): Promise<Locator> {
  await installTopicFixture(page)
  await page.route('**/rest/v1/items?**', route => answer(route, wantsOneRow(route) ? listing('sold') : []))
  await page.route('**/rest/v1/rpc/get_transaction_rating_eligibility', route => answer(route, {
    eligible: true, ratee_id: AUTHOR, ratee_nickname: TOPIC.profile.nickname, already_rated: false,
  }))
  await page.goto(`/#/pages/detail/index?id=${LISTING}`, { waitUntil: 'networkidle' })
  return page.locator('.chat-btn-rate')
}

interface Panel {
  readonly name: string
  readonly arrive: (page: Page) => Promise<Locator>
  readonly sheet: string
  readonly first: string
  readonly last: string
  /** What a member does before the last control is a stop: a send button with nothing to send is disabled. */
  readonly ready?: (sheet: Locator) => Promise<void>
}

const PANELS: readonly Panel[] = [
  {
    name: 'the reply sheet of an update', arrive: replyButton,
    sheet: '.comment-sheet', first: '.as-close', last: '.ci-send',
    ready: sheet => sheet.locator('textarea').fill('Is it still available?'),
  },
  {
    name: 'the offer sheet of a conversation', arrive: page => conversationButton(page, '.offer-btn'),
    sheet: '.offer-sheet', first: '.os-close', last: '.os-submit',
    ready: sheet => sheet.locator('input.uni-input-input').first().fill('12'),
  },
  {
    // Nothing is filled in here, so the send button stays disabled and the time picker is the last stop.
    name: 'the meetup sheet of a conversation', arrive: page => conversationButton(page, '.meetup-btn'),
    sheet: '.offer-sheet', first: '.os-close', last: '.mt-cell:last-child .mt-picker',
  },
  {
    name: 'the rating sheet of a sold listing', arrive: rateButton,
    sheet: '.rating-sheet', first: '.rs-close', last: '.rs-submit',
    ready: sheet => sheet.locator('[role="radio"]').nth(3).click(),
  },
]

/*
 * Errors from here on: console errors, uncaught exceptions, and what reaches the app's error hook.
 * The hook is where the exception of a template listener ends up: uni catches it and hands it to
 * uni.onError, so it shows neither on the console nor as an uncaught exception. Compiled builds do
 * not expose window.uni; there only the console and uncaught exceptions are watched, which is where
 * a DOM keydown listener's exception lands.
 */
async function watchErrors(page: Page): Promise<() => Promise<string[]>> {
  const seen: string[] = []
  page.on('console', message => { if (message.type() === 'error') seen.push(message.text()) })
  page.on('pageerror', error => seen.push(`uncaught: ${error.message}`))
  await page.evaluate(() => {
    const host = window as unknown as { uni?: { onError?: (hook: (error: unknown) => void) => void }; __hooked: string[] }
    host.__hooked = []
    host.uni?.onError?.(error => { host.__hooked.push(String((error as Error | null)?.message ?? error)) })
  })
  return async () => [...seen, ...await page.evaluate(() => (window as unknown as { __hooked: string[] }).__hooked)]
}

// Where focus is now, for the failure message: a wrong stop is easier to fix when it is named.
const focusedElement = (page: Page) => page.evaluate(() => {
  const element = document.activeElement
  return element ? `<${element.tagName.toLowerCase()} class="${element.getAttribute('class') || ''}">` : 'nothing'
})

for (const panel of PANELS) {
  test(`${panel.name} keeps Tab inside, and Escape hands focus back`, async ({ page }) => {
    const opener = await panel.arrive(page)
    const errors = await watchErrors(page)
    // A role=button becomes a tab stop once App.vue has seen it; before that it cannot take focus.
    await expect(opener).toHaveAttribute('tabindex', '0')
    await opener.focus()
    await expect(opener).toBeFocused()
    await page.keyboard.press('Enter')

    const sheet = page.locator(panel.sheet)
    const first = sheet.locator(panel.first)
    const last = sheet.locator(panel.last)
    // Each of these panels puts focus on its close button once it is up.
    await expect(first).toBeFocused()
    await panel.ready?.(sheet)
    await expect(last).toHaveAttribute('tabindex', '0')

    await last.focus()
    await expect(last).toBeFocused()
    await page.keyboard.press('Tab')
    await expect.soft(first, `Tab on the last control went to ${await focusedElement(page)}`).toBeFocused()

    await first.focus()
    await expect(first).toBeFocused()
    await page.keyboard.press('Shift+Tab')
    await expect.soft(last, `Shift+Tab on the first control went to ${await focusedElement(page)}`).toBeFocused()

    // Escape is pressed from inside the panel, whatever the two steps above left focused.
    await first.focus()
    await expect(first).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(sheet).toHaveCount(0)
    await expect(opener).toBeFocused()

    expect(await errors(), 'errors while the panel was used from the keyboard').toEqual([])
  })
}

/*
 * D-75 item 27: a rating half written is still there when its sheet opens again, after a tap beside
 * it and after a reload, for that listing only, until it is stored.
 */
test.describe('a rating that was not sent yet', () => {
  const SENTENCE = 'Kind and on time'
  const OTHER_LISTING = '88888888-8888-4888-8888-888888888889'
  const keptInStorage = (page: Page) => page.evaluate(() => localStorage.getItem('kept_input_v1') || '')
  const sheetOf = (page: Page) => page.locator('.rating-sheet')
  async function open(page: Page, opener: Locator) {
    await opener.click()
    await expect(sheetOf(page)).toBeVisible()
    return sheetOf(page)
  }
  async function writeHalf(page: Page, opener: Locator) {
    const sheet = await open(page, opener)
    await sheet.locator('[role="radio"]').nth(3).click()
    await sheet.locator('textarea').fill(SENTENCE)
    return sheet
  }
  // A tap beside the sheet, on the dimmed page above it.
  async function closeBeside(page: Page) {
    await page.locator('.sheet-mask').click({ position: { x: 10, y: 10 } })
    await expect(sheetOf(page)).toHaveCount(0)
  }
  async function expectWritten(sheet: Locator, stars: number, sentence: string) {
    await expect(sheet.locator('[role="radio"][aria-checked="true"]')).toHaveCount(stars ? 1 : 0)
    if (stars) await expect(sheet.locator('[role="radio"]').nth(stars - 1)).toHaveAttribute('aria-checked', 'true')
    await expect(sheet.locator('textarea')).toHaveValue(sentence)
  }
  const answerRating = (page: Page, status: number) => page.route('**/rest/v1/rpc/submit_transaction_rating', route => route.fulfill({
    status, contentType: 'application/json',
    body: JSON.stringify(status === 200 ? { id: 'rating-1' } : { code: 'P0001', message: 'rating_not_allowed' }),
  }))

  test('four stars and a sentence are there again after a tap beside the sheet', async ({ page }) => {
    const opener = await rateButton(page)
    await writeHalf(page, opener)
    await closeBeside(page)
    await expectWritten(await open(page, opener), 4, SENTENCE)
  })

  test('four stars and a sentence are there again after a reload', async ({ page }) => {
    const opener = await rateButton(page)
    await writeHalf(page, opener)
    await expect.poll(() => keptInStorage(page)).toContain(SENTENCE)
    await page.reload({ waitUntil: 'networkidle' })
    await expectWritten(await open(page, opener), 4, SENTENCE)
  })

  test('the rating of another listing opens empty', async ({ page }) => {
    const opener = await rateButton(page)
    await page.route('**/rest/v1/items?**', route => {
      const id = new URL(route.request().url()).searchParams.get('id')?.replace(/^eq\./, '') || LISTING
      return answer(route, wantsOneRow(route) ? { ...listing('sold'), id } : [])
    })
    await writeHalf(page, opener)
    await closeBeside(page)
    await page.goto('about:blank')
    await page.goto(`/#/pages/detail/index?id=${OTHER_LISTING}`, { waitUntil: 'networkidle' })
    await expectWritten(await open(page, opener), 0, '')
  })

  test('a stored rating is not kept', async ({ page }) => {
    const opener = await rateButton(page)
    await answerRating(page, 200)
    await writeHalf(page, opener)
    await sheetOf(page).locator('.rs-submit').click()
    await expect(sheetOf(page)).toHaveCount(0)
    await page.reload({ waitUntil: 'networkidle' })
    await expectWritten(await open(page, opener), 0, '')
  })

  test('control: a refused rating keeps its stars and sentence', async ({ page }) => {
    const opener = await rateButton(page)
    await answerRating(page, 400)
    const sheet = await writeHalf(page, opener)
    const refused = page.waitForResponse(response => response.url().includes('/rpc/submit_transaction_rating'))
    await sheet.locator('.rs-submit').click()
    await refused
    await expect(sheet.locator('.rs-submit')).toHaveAttribute('aria-disabled', 'false')
    await expectWritten(sheet, 4, SENTENCE)
  })
})
