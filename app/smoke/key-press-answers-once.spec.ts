import { test, expect, type Page, type Route } from '@playwright/test'
import { installTopicFixture, topicUrl, text, AUTHOR, READER, TOPIC } from './community-topic-fixture'

/*
 * uni answers its own dialog and wheel picker when Enter or Escape is released, and the press that
 * opens one is released a moment later. Each of these was answered by the end of the press that
 * asked for it, so the question was never seen (App.vue, installKeyReleaseGuard).
 *
 * Every press here lasts as long as a person's. With no time between down and up a wheel is not up
 * yet when the key is released, and the fault hides unless the machine is slow.
 */
const PRESS = { delay: 120 }
// "It did not run" only means something once there has been time for it to run.
const SETTLE = 500

const LISTING = '88888888-8888-4888-8888-888888888888'
const CONVERSATION = '77777777-7777-4777-8777-777777777777'
const MESSAGE = '99999999-9999-4999-8999-999999999999'
const REPLY = '44444444-4444-4444-8444-444444444444'

const dialog = (page: Page) => page.locator('uni-modal')
const focused = (page: Page) => page.evaluate(() => (document.activeElement?.textContent || '').trim())
const answer = (route: Route, body: unknown, status = 200) => route.fulfill({
  status, contentType: 'application/json', headers: { 'content-range': '0-0/1' }, body: JSON.stringify(body),
})
// PostgREST marks a read of one row with this Accept header; every other read expects a list.
const wantsOneRow = (route: Route) => (route.request().headers().accept || '').includes('vnd.pgrst.object+json')

async function expectQuestion(page: Page, title: string) {
  await expect(dialog(page)).toBeVisible()
  await expect(dialog(page).locator('.uni-modal__title')).toHaveText(title)
}

/*
 * Holds a key until `opened` is true, and on through its repeats. Playwright sends a second down()
 * without an up() as the repeat of a held key.
 *
 * What is open at the end does not show that nothing was answered: one repeat can close a dialog
 * and the next, back on the control under it, open it again. So the answers are counted.
 */
async function hold(page: Page, key: string, opened: () => Promise<unknown>) {
  await page.evaluate(() => {
    const count = window as unknown as { answers: number }
    count.answers = 0
    document.addEventListener('click', (event) => {
      if ((event.target as Element).closest('uni-modal, uni-actionsheet')) count.answers++
    }, true)
  })
  await page.keyboard.down(key)
  await opened()
  for (let repeat = 0; repeat < 5; repeat++) {
    await page.keyboard.down(key)
    await page.waitForTimeout(40)
  }
  await page.waitForTimeout(SETTLE)
  await page.keyboard.up(key)
  await page.waitForTimeout(SETTLE)
  expect(await page.evaluate(() => (window as unknown as { answers: number }).answers),
    'a repeat of the held key answered what it had opened').toBe(0)
}

test('deleting the account waits for an answer', async ({ page }) => {
  await installTopicFixture(page)
  const asked: string[] = []
  await page.route('**/api/auth/delete-account', route => {
    asked.push(route.request().method())
    return answer(route, { error: 'not_authenticated' }, 401)
  })
  await page.goto('/#/pages/settings/index', { waitUntil: 'networkidle' })
  const row = page.getByRole('button', { name: text('settings.deleteAccount'), exact: true })

  await row.focus()
  await page.keyboard.press('Enter', PRESS)
  await expectQuestion(page, text('settings.deleteAccountConfirm'))
  await expect.poll(() => focused(page)).toBe('Cancel')
  await page.waitForTimeout(SETTLE)
  expect(asked, 'the account was deleted by the key press that asked about it').toEqual([])
  await expect(dialog(page)).toBeVisible()

  // Enter belongs to the focused button. With none focused it must not mean OK.
  await dialog(page).locator('.uni-modal__bd').click()
  await page.keyboard.press('Enter', PRESS)
  await page.waitForTimeout(SETTLE)
  expect(asked, 'Enter confirmed a dialog with no button focused').toEqual([])
  await expect(dialog(page)).toBeVisible()

  await dialog(page).locator('.uni-modal__btn_default').focus()
  await page.keyboard.press('Enter', PRESS)
  await expect(dialog(page)).toBeHidden()
  await expect(row).toBeFocused()
  expect(asked, 'Cancel deleted the account').toEqual([])

  await page.keyboard.press('Enter', PRESS)
  await expectQuestion(page, text('settings.deleteAccountConfirm'))
  await expect.poll(() => focused(page)).toBe('Cancel')
  await page.keyboard.press('Tab')
  await page.keyboard.press('Enter', PRESS)
  await expect.poll(() => asked).toEqual(['POST'])
})

test('a key held down does not answer the dialog it opened', async ({ page }) => {
  await installTopicFixture(page)
  await page.goto('/#/pages/settings/index', { waitUntil: 'networkidle' })
  await page.locator('[role="button"][aria-label="Sign Out"]').first().focus()
  await hold(page, 'Enter', () => expect.poll(() => focused(page)).toBe('Cancel'))
  await expectQuestion(page, text('settings.signOutTitle'))
})

test('a dialog with one button still closes on Escape', async ({ page }) => {
  await installTopicFixture(page)
  await page.goto('/#/pages/index/index', { waitUntil: 'networkidle' })
  // Not returned: showModal settles only when the dialog is closed.
  await page.evaluate(() => {
    (window as unknown as { uni: { showModal: (options: unknown) => void } }).uni
      .showModal({ title: 'Received', content: 'We will reply here.', showCancel: false })
  })
  await expectQuestion(page, 'Received')
  await expect.poll(() => focused(page)).toBe('OK')
  await page.keyboard.press('Escape', PRESS)
  await expect(dialog(page)).toBeHidden()
})

test('Escape in the composer asks before it drops what was typed', async ({ page }) => {
  const TYPED = 'A guide that took an evening to write'
  await installTopicFixture(page)
  await page.goto('/#/pages/plaza/index', { waitUntil: 'networkidle' })
  await page.getByRole('button', { name: /Post the first one/ }).first().click()
  const editor = page.locator('.composer-fullpage')
  const box = editor.locator('textarea').first()
  await box.fill(TYPED)
  await box.focus()
  await hold(page, 'Escape', () => expect.poll(() => focused(page)).toBe(text('plaza.draftDiscard')))
  await expect(dialog(page), 'the draft was dropped by the key press that asked about it').toBeVisible()
  await expectQuestion(page, text('plaza.draftCloseTitle'))
  await expect(box).toHaveValue(TYPED)

  await page.keyboard.press('Tab')
  expect(await focused(page)).toBe(text('plaza.draftKeep'))
  await page.keyboard.press('Enter', PRESS)
  await expect(editor).toHaveCount(0)
  expect(await page.evaluate(typed => Object.values(localStorage).some(value => String(value).includes(typed)), TYPED),
    'the kept draft was not stored').toBe(true)
})

test('More on your own topic asks before it deletes', async ({ page }) => {
  await installTopicFixture(page, { user: AUTHOR })
  const writes: string[] = []
  page.on('request', request => {
    if (request.method() !== 'GET' && /\/rest\/v1\/(posts|rpc\/[a-z_]*delete)/.test(request.url())) writes.push(request.method())
  })
  await page.goto(topicUrl(), { waitUntil: 'networkidle' })
  const more = page.locator('.more-btn')
  await more.focus()
  await page.keyboard.press('Enter', PRESS)
  await expectQuestion(page, text('plaza.deleteConfirm'))
  await page.waitForTimeout(SETTLE)
  expect(writes, 'the topic was deleted by the key press that asked about it').toEqual([])

  await expect.poll(() => focused(page)).toBe('Cancel')
  await page.keyboard.press('Escape', PRESS)
  await expect(dialog(page)).toBeHidden()
  await expect(more).toBeFocused()
  expect(writes).toEqual([])

  await page.keyboard.press('Enter', PRESS)
  await expect.poll(() => focused(page)).toBe('Cancel')
  await page.keyboard.press('Tab')
  await page.keyboard.press('Enter', PRESS)
  await expect.poll(() => writes.length).toBe(1)
})

async function topicWithReply(page: Page, by: string): Promise<string[]> {
  await installTopicFixture(page)
  const writes: string[] = []
  const reply = {
    id: REPLY, post_id: TOPIC.id, user_id: by, content: 'Try the second-hand shop', parent_comment_id: null,
    reply_to_user_id: null, like_count: 0, created_at: TOPIC.created_at, status: 'active',
    profile: { ...TOPIC.profile, id: by, nickname: by === READER ? 'Reader' : 'Topic Author' },
  }
  await page.route('**/rest/v1/post_comments?**', route => {
    if (route.request().method() === 'GET') return answer(route, [reply])
    writes.push(`${route.request().method()} post_comments`)
    return answer(route, [reply])
  })
  await page.route('**/rest/v1/reports**', route => {
    if (route.request().method() !== 'GET') writes.push(`report: ${route.request().postDataJSON()?.reason}`)
    return answer(route, [], 201)
  })
  await page.goto(topicUrl(), { waitUntil: 'networkidle' })
  return writes
}

for (const key of ['Enter', 'Space']) {
  test(`${key} picks a menu item, and the question it leads to waits`, async ({ page }) => {
    const writes = await topicWithReply(page, READER)
    const reply = page.locator('.cs-item').first()
    await reply.focus()
    await page.keyboard.press('Shift+F10')
    const menu = page.locator('.uni-actionsheet_toggle')
    await expect(menu).toBeVisible()
    await expect.poll(() => focused(page)).toBe(text('plaza.delete'))
    await page.keyboard.press(key, PRESS)
    await expect(menu).toHaveCount(0)
    await expectQuestion(page, text('plaza.commentDeleteConfirm'))
    await page.waitForTimeout(SETTLE)
    expect(writes).toEqual([])
    await expect.poll(() => focused(page)).toBe('Cancel')
    await page.keyboard.press(key, PRESS)
    await expect(dialog(page)).toBeHidden()
    await expect(reply, 'focus did not come back to the reply').toBeFocused()
    expect(writes).toEqual([])
  })
}

test('a reply can be reported with the keyboard alone', async ({ page }) => {
  const writes = await topicWithReply(page, AUTHOR)
  await page.locator('.cs-item').first().focus()
  await page.keyboard.press('Shift+F10')
  await expect.poll(() => focused(page)).toBe(text('plaza.reply'))
  await page.keyboard.press('ArrowDown')
  expect(await focused(page)).toBe(text('plaza.reportComment'))
  await page.keyboard.press('Enter', PRESS)
  // The reasons replace the first menu in place, and there are more of them.
  await expect.poll(() => focused(page)).toBe(text('report.reasonSpam'))
  for (const reason of ['report.reasonProhibited', 'report.reasonMisleading', 'report.reasonOther']) {
    await page.keyboard.press('ArrowDown')
    expect(await focused(page)).toBe(text(reason))
  }
  await page.keyboard.press('Enter', PRESS)
  await expect.poll(() => writes).toEqual([`report: ${text('report.reasonOther')}`])
})

async function conversation(page: Page) {
  await installTopicFixture(page)
  const item = {
    id: LISTING, user_id: AUTHOR, title: 'Desk lamp', title_i18n: null, description: 'A lamp', price: 15,
    category: 'furniture', condition: 'mint', status: 'active', listing_type: 'sell', location: 'UIUC',
    location_verified: true, negotiable: true, images: [], image_dimensions: [], view_count: 5, favorite_count: 1,
    created_at: TOPIC.created_at, updated_at: TOPIC.created_at, profile: TOPIC.profile,
  }
  const row = {
    id: CONVERSATION, item_id: LISTING, buyer_id: READER, seller_id: AUTHOR, created_at: TOPIC.created_at,
    last_message_at: TOPIC.created_at, is_pinned_buyer: false, is_pinned_seller: false, is_muted_buyer: false,
    is_muted_seller: false, item, buyer: { id: READER, nickname: 'Reader', avatar_url: null }, seller: TOPIC.profile,
  }
  await page.route('**/rest/v1/conversations?**', route => answer(route, wantsOneRow(route) ? row : []))
  await page.route('**/rest/v1/messages?**', route => answer(route, [{
    id: MESSAGE, conversation_id: CONVERSATION, sender_id: AUTHOR, content: 'Still have the lamp?',
    message_type: 'text', created_at: TOPIC.created_at, is_read: true, sender: TOPIC.profile,
  }]))
  await page.goto(`/#/pages/chat/index?id=${CONVERSATION}`, { waitUntil: 'networkidle' })
}

test('a key held down does not pick from the menu it opened', async ({ page }) => {
  await conversation(page)
  await page.locator('.msg-row').first().focus()
  const cells = page.locator('.uni-actionsheet_toggle .uni-actionsheet__cell')
  await hold(page, 'Enter', async () => {
    await expect(cells.first()).toBeVisible()
    await expect(cells.first()).toBeFocused()
  })
  await expect(cells.first(), 'the first item was picked by the key press that opened the menu').toBeVisible()
})

test('a time wheel opened with Enter stays until it is answered', async ({ page }) => {
  await conversation(page)
  await page.locator('.meetup-btn').click()
  const time = page.locator('.mt-picker').nth(1)
  const wheel = page.locator('.uni-picker-toggle')
  await expect(time).toHaveText(text('chat.meetupPickTime'))

  await time.focus()
  await page.keyboard.press('Enter', PRESS)
  await expect(wheel).toBeVisible()
  await page.waitForTimeout(SETTLE)
  await expect(wheel, 'the wheel was answered by the key press that opened it').toBeVisible()
  await expect(time).toHaveText(text('chat.meetupPickTime'))

  await page.keyboard.press('Escape', PRESS)
  await expect(wheel).toHaveCount(0)
  await page.waitForTimeout(SETTLE)
  await expect(time, 'Escape on the wheel closed the sheet under it').toHaveText(text('chat.meetupPickTime'))

  await time.focus()
  await page.keyboard.press('Enter', PRESS)
  await expect(wheel).toBeVisible()
  await page.keyboard.press('Enter', PRESS)
  await expect(wheel).toHaveCount(0)
  await expect(time).toHaveText(/^\d\d:\d\d$/)
})
