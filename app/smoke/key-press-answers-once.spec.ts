import { test, expect, type Page, type Route } from '@playwright/test'
import { installTopicFixture, topicUrl, text, AUTHOR, READER, TOPIC } from './community-topic-fixture'

/*
 * uni answers its own dialog and wheel picker when Enter or Escape is released, and the press that
 * opens one is released a moment later. Each of these was answered by the end of the press that
 * asked for it, so the question was never seen (App.vue, installKeyReleaseGuard).
 *
 * No Enter, Space or Escape that opens something is let go here before that is up. Released at once,
 * a key can be up again before a wheel has come, and the fault hides.
 */
const PRESS = { delay: 120 }
// "It did not run" only means something once there has been time for it to run.
const SETTLE = 500

const LISTING = '88888888-8888-4888-8888-888888888888'
const CONVERSATION = '77777777-7777-4777-8777-777777777777'
const MESSAGE = '99999999-9999-4999-8999-999999999999'
const REPLY = '44444444-4444-4444-8444-444444444444'

const dialog = (page: Page) => page.locator('uni-modal')
const menu = (page: Page) => page.locator('.uni-actionsheet_toggle')
const focused = (page: Page) => page.evaluate(() => (document.activeElement?.textContent || '').trim())
const answer = (route: Route, body: unknown, status = 200) => route.fulfill({
  status, contentType: 'application/json', headers: { 'content-range': '0-0/1' }, body: JSON.stringify(body),
})
// PostgREST marks a read of one row with this Accept header; every other read expects a list.
const wantsOneRow = (route: Route) => (route.request().headers().accept || '').includes('vnd.pgrst.object+json')
// Not returned: a dialog settles only when it is closed.
const showDialog = (page: Page, options: Record<string, unknown>) => page.evaluate((given) => {
  (window as unknown as { uni: { showModal: (options: unknown) => void } }).uni.showModal(given)
}, options)

async function expectQuestion(page: Page, title: string) {
  await expect(dialog(page)).toBeVisible()
  await expect(dialog(page).locator('.uni-modal__title')).toHaveText(title)
}

const waitForFocus = (page: Page, label: string) => () => expect.poll(() => focused(page)).toBe(label)

/** Sends the repeats of a key that is already down: Playwright's down() without an up() before it. */
async function repeat(page: Page, key: string) {
  for (let count = 0; count < 5; count++) {
    await page.keyboard.down(key)
    await page.waitForTimeout(40)
  }
}

/*
 * Presses a key, lets go only when `opened` holds, and expects that nothing answered what came up:
 * not the release, and not the repeats if the key is `held`.
 *
 * What is open at the end does not show that: one repeat can close a dialog and the next, back on
 * the control under it, open it again. So the clicks on its buttons and items are counted.
 */
async function pressToOpen(page: Page, key: string, opened: () => Promise<unknown>, held = false) {
  await page.keyboard.down(key)
  await opened()
  await page.evaluate(() => {
    const count = window as unknown as { answers?: number }
    if (count.answers === undefined) {
      document.addEventListener('click', (event) => {
        if ((event.target as Element).closest('uni-modal, uni-actionsheet')) count.answers = (count.answers || 0) + 1
      }, true)
    }
    count.answers = 0
  })
  if (held) await repeat(page, key)
  await page.keyboard.up(key)
  await page.waitForTimeout(SETTLE)
  expect(await page.evaluate(() => (window as unknown as { answers: number }).answers),
    'the key press answered what it had opened').toBe(0)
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
  const question = text('settings.deleteAccountConfirm')

  await row.focus()
  await pressToOpen(page, 'Enter', waitForFocus(page, 'Cancel'))
  await expectQuestion(page, question)
  expect(asked, 'the account was deleted by the key press that asked about it').toEqual([])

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

  await pressToOpen(page, 'Enter', waitForFocus(page, 'Cancel'))
  await expectQuestion(page, question)
  await page.keyboard.press('Tab')
  await page.keyboard.press('Enter', PRESS)
  await expect.poll(() => asked).toEqual(['POST'])
})

test('a key held down does not answer the dialog it opened', async ({ page }) => {
  await installTopicFixture(page)
  await page.goto('/#/pages/settings/index', { waitUntil: 'networkidle' })
  await page.locator('[role="button"][aria-label="Sign Out"]').first().focus()
  await pressToOpen(page, 'Enter', waitForFocus(page, 'Cancel'), true)
  // Read once: an answered dialog is there until it has faded, but the session is gone by then.
  expect(await page.evaluate(() => Object.keys(localStorage).some(name => name.endsWith('-auth-token'))),
    'the held key signed the account out').toBe(true)
  await expectQuestion(page, text('settings.signOutTitle'))
})

test('a key held on OK does not answer the dialog that comes next', async ({ page }) => {
  await installTopicFixture(page)
  await page.route('**/auth/v1/recover**', route => answer(route,
    { code: 429, error_code: 'over_email_send_rate_limit', msg: 'email rate limit exceeded' }, 429))
  await page.goto('/#/pages/settings/index', { waitUntil: 'networkidle' })
  await page.getByRole('button', { name: text('settings.changePassword'), exact: true }).focus()
  await pressToOpen(page, 'Enter', waitForFocus(page, 'Cancel'))
  await page.keyboard.press('Tab')
  await pressToOpen(page, 'Enter', () => expectQuestion(page, text('login.resetFailTitle')), true)
  await expectQuestion(page, text('login.resetFailTitle'))
  await page.keyboard.press('Enter', PRESS)
  await expect(dialog(page)).toBeHidden()
})

test('an Escape that declines one dialog leaves the next one open', async ({ page }) => {
  await installTopicFixture(page)
  await page.goto('/#/pages/index/index', { waitUntil: 'networkidle' })
  await page.evaluate(() => {
    const { uni } = window as unknown as { uni: { showModal: (options: unknown) => void } }
    const second = () => uni.showModal({ title: 'Second', content: 'Two?' })
    // While the first is still fading out. uni loses one that is asked for in the very same tick.
    uni.showModal({ title: 'First', content: 'One?', success: () => setTimeout(second, 50) })
  })
  await waitForFocus(page, 'Cancel')()
  await pressToOpen(page, 'Escape', () => expectQuestion(page, 'Second'), true)
  await expectQuestion(page, 'Second')
})

test('a dialog with one button still closes on Escape', async ({ page }) => {
  await installTopicFixture(page)
  await page.goto('/#/pages/index/index', { waitUntil: 'networkidle' })
  await showDialog(page, { title: 'Received', content: 'We will reply here.', showCancel: false })
  await expectQuestion(page, 'Received')
  await waitForFocus(page, 'OK')()
  await page.keyboard.press('Escape', PRESS)
  await expect(dialog(page)).toBeHidden()
})

test('Escape in the composer asks before it drops what was typed', async ({ page }) => {
  const TYPED = 'A guide that took an evening to write'
  await installTopicFixture(page)
  await page.goto('/#/pages/plaza/index', { waitUntil: 'networkidle' })
  await page.getByRole('button', { name: text('home.firstPost') }).first().click()
  const editor = page.locator('.composer-fullpage')
  const box = editor.locator('textarea').first()
  await box.fill(TYPED)
  await box.focus()
  await pressToOpen(page, 'Escape', waitForFocus(page, text('plaza.draftDiscard')), true)
  await expectQuestion(page, text('plaza.draftCloseTitle'))
  await expect(box, 'the draft was dropped by the key press that asked about it').toHaveValue(TYPED)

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
  // The menu of an own topic has "Edit" first and "Delete" under it.
  const chooseDelete = async () => {
    await pressToOpen(page, 'Enter', waitForFocus(page, text('profile.edit')))
    await page.keyboard.press('ArrowDown')
    expect(await focused(page)).toBe(text('plaza.delete'))
  }
  await more.focus()
  await chooseDelete()
  await pressToOpen(page, 'Enter', waitForFocus(page, 'Cancel'))
  await expectQuestion(page, text('plaza.deleteConfirm'))
  expect(writes, 'the topic was deleted by the key press that asked about it').toEqual([])

  await page.keyboard.press('Escape', PRESS)
  await expect(dialog(page)).toBeHidden()
  await expect(more).toBeFocused()
  expect(writes).toEqual([])

  await chooseDelete()
  await pressToOpen(page, 'Enter', waitForFocus(page, 'Cancel'))
  await page.keyboard.press('Tab')
  await page.keyboard.press('Enter', PRESS)
  await expect.poll(() => writes.length).toBe(1)
})

test('the key that opens the editor of a topic writes nothing in it, and the editor can be left with keys', async ({ page }) => {
  await installTopicFixture(page, { user: AUTHOR })
  await page.goto(topicUrl(), { waitUntil: 'networkidle' })
  const more = page.locator('.more-btn')
  const box = page.locator('.topic-editor textarea')
  await more.focus()
  await pressToOpen(page, 'Enter', waitForFocus(page, text('profile.edit')))
  await pressToOpen(page, 'Enter', () => expect(box).toBeFocused())
  await expect(box).toHaveValue(TOPIC.content)
  await page.keyboard.press('Tab')
  expect(await focused(page)).toBe(text('plaza.cancel'))
  await page.keyboard.press('Enter', PRESS)
  await expect(box).toHaveCount(0)
  await expect(more).toBeFocused()
})

async function topicWithReply(page: Page, by: string, locked = false): Promise<string[]> {
  const fixture = await installTopicFixture(page)
  if (locked) fixture.topic.locked_at = TOPIC.created_at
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
    // Twice: uni builds its dialog with the first one, and from the second on it is up a moment sooner.
    for (const round of ['first', 'second']) {
      await page.keyboard.press('Shift+F10')
      await waitForFocus(page, text('plaza.delete'))()
      await pressToOpen(page, key, waitForFocus(page, 'Cancel'), true)
      await expect(menu(page)).toHaveCount(0)
      await expectQuestion(page, text('plaza.commentDeleteConfirm'))
      await page.keyboard.press(key, PRESS)
      await expect(dialog(page)).toBeHidden()
      await expect(reply, `focus did not come back to the reply after the ${round} question`).toBeFocused()
    }
    expect(writes).toEqual([])
  })
}

test('a reply can be reported with the keyboard alone', async ({ page }) => {
  const writes = await topicWithReply(page, AUTHOR)
  await page.locator('.cs-item').first().focus()
  await page.keyboard.press('Shift+F10')
  await waitForFocus(page, text('plaza.reply'))()
  await page.keyboard.press('ArrowDown')
  expect(await focused(page)).toBe(text('plaza.reportComment'))
  // The reasons replace the first menu in place, and there are more of them.
  await pressToOpen(page, 'Enter', waitForFocus(page, text('report.reasonSpam')), true)
  for (const reason of ['report.reasonProhibited', 'report.reasonMisleading', 'report.reasonOther']) {
    await page.keyboard.press('ArrowDown')
    expect(await focused(page)).toBe(text(reason))
  }
  await pressToOpen(page, 'Enter', () => expect(dialog(page).locator('.uni-modal__textarea')).toBeFocused())
  await page.keyboard.press('Tab')
  await expect(dialog(page).getByRole('button', { name: text('welcome.skip'), exact: true })).toBeFocused()
  await page.keyboard.press('Enter', PRESS)
  await expect.poll(() => writes).toEqual([`report: ${text('report.reasonOther')}`])
})

test('a report note keeps focus, line breaks and composition until answered', async ({ page }) => {
  const writes = await topicWithReply(page, AUTHOR, true)
  const reports: unknown[] = []
  await page.route('**/rest/v1/reports**', route => {
    if (route.request().method() === 'POST') reports.push(route.request().postDataJSON())
    return answer(route, [], 201)
  })
  await page.locator('.cs-item').first().focus()
  await page.keyboard.down('Shift')
  await pressToOpen(page, 'F10', waitForFocus(page, text('plaza.reportComment')))
  await page.keyboard.up('Shift')
  await pressToOpen(page, 'Enter', waitForFocus(page, text('report.reasonSpam')))
  const field = dialog(page).locator('.uni-modal__textarea')
  await pressToOpen(page, 'Enter', () => expect(field).toBeFocused())
  await expect(field).toHaveValue('')
  await expect(field).toHaveAccessibleName(text('report.noteTitle'))
  await page.keyboard.type('First line')
  await page.keyboard.press('Enter')
  await page.keyboard.type('Second line')
  await expect(field).toHaveValue('First line\nSecond line')
  for (const composition of [{ isComposing: true }, { keyCode: 229 }]) {
    for (const key of ['Escape', 'Enter']) {
      await field.dispatchEvent('keydown', { key, ...composition, bubbles: true })
      await field.dispatchEvent('keyup', { key, bubbles: true })
      await expect(field).toBeVisible()
      await expect(field).toHaveValue('First line\nSecond line')
    }
  }
  await page.keyboard.press('Tab')
  await expect(dialog(page).getByRole('button', { name: text('welcome.skip'), exact: true })).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(dialog(page).getByRole('button', { name: text('report.submit'), exact: true })).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(field).toBeFocused()
  await page.keyboard.press('Shift+Tab')
  await expect(dialog(page).locator('.uni-modal__btn_primary')).toBeFocused()
  await page.keyboard.press('Tab')
  const sent = page.waitForResponse(response => response.request().method() === 'POST' && new URL(response.url()).pathname.endsWith('/reports'))
  await page.keyboard.press('Escape')
  await sent
  expect(reports).toEqual([{
    reporter_id: READER, target_type: 'comment', target_id: REPLY,
    reason: text('report.reasonSpam'), note: '',
  }])
  expect(writes).toEqual([])
})

for (const composition of ['isComposing', 'keyCode'] as const) {
  test(`report note composition with ${composition} waits for an answer`, async ({ page }) => {
    await installTopicFixture(page)
    await page.goto(topicUrl())
    await page.clock.install()
    await showDialog(page, { title: 'Optional note', editable: true })
    const field = dialog(page).locator('.uni-modal__textarea')
    await field.fill('Keep this sentence.')
    await field.focus()
    await field.dispatchEvent('keydown', {
      key: 'Escape', bubbles: true, ...(composition === 'isComposing' ? { isComposing: true } : { keyCode: 229 }),
    })
    await field.dispatchEvent('keyup', { key: 'Escape', bubbles: true })
    await page.clock.runFor(500)
    await expect(dialog(page)).toBeVisible()
    await expect(field).toHaveValue('Keep this sentence.')
    await page.keyboard.press('Escape')
    await expect(dialog(page)).toBeHidden()
  })
}

test('a key held on Report does not choose the reason too', async ({ page }) => {
  // In a closed topic Report is the first item, in the very place where the first reason comes up.
  const writes = await topicWithReply(page, AUTHOR, true)
  await page.locator('.cs-item').first().focus()
  await page.keyboard.press('Shift+F10')
  await waitForFocus(page, text('plaza.reportComment'))()
  await pressToOpen(page, 'Enter', waitForFocus(page, text('report.reasonSpam')), true)
  await expect(menu(page)).toBeVisible()
  expect(writes).toEqual([])
})

test('a menu picked from with a held key stays closed', async ({ page }) => {
  await installTopicFixture(page)
  await page.goto('/#/pages/settings/index', { waitUntil: 'networkidle' })
  const row = page.locator(`[role="button"][aria-label^="${text('settings.appearance')}:"]`)
  const items = menu(page).locator('.uni-actionsheet__cell')
  await row.focus()
  await pressToOpen(page, 'Enter', () => expect(items.first()).toBeFocused())
  await page.keyboard.down('Enter')
  await expect(menu(page)).toHaveCount(0)
  await expect(row).toBeFocused()
  await repeat(page, 'Enter')
  await page.keyboard.up('Enter')
  await page.waitForTimeout(SETTLE)
  await expect(menu(page), 'the held key opened the menu again').toHaveCount(0)
})

test('a dialog over an open menu gives the keyboard back to the menu', async ({ page }) => {
  await installTopicFixture(page)
  await page.goto('/#/pages/settings/index', { waitUntil: 'networkidle' })
  const row = page.locator(`[role="button"][aria-label^="${text('settings.appearance')}:"]`)
  const first = menu(page).locator('.uni-actionsheet__cell').first()
  await row.focus()
  await pressToOpen(page, 'Enter', () => expect(first).toBeFocused())
  // It comes up by itself, such as the notice of a new version.
  await showDialog(page, { title: 'Update', content: 'Reload now?' })
  await waitForFocus(page, 'Cancel')()
  await page.keyboard.press('Escape', PRESS)
  await expect(dialog(page)).toBeHidden()
  await page.waitForTimeout(SETTLE)
  await expect(menu(page), 'the answer to the dialog closed the menu under it').toHaveCount(1)
  await expect(first).toBeFocused()
  await page.keyboard.press('Escape', PRESS)
  await expect(menu(page)).toHaveCount(0)
  await expect(row).toBeFocused()
})

test('an Escape that closes a dialog and the menu under it goes back to what opened the menu', async ({ page }) => {
  await installTopicFixture(page)
  await page.goto('/#/pages/settings/index', { waitUntil: 'networkidle' })
  const row = page.locator(`[role="button"][aria-label^="${text('settings.appearance')}:"]`)
  await row.focus()
  await pressToOpen(page, 'Enter', () => expect(menu(page).locator('.uni-actionsheet__cell').first()).toBeFocused())
  // It has no Cancel to take the key, so uni closes both.
  await showDialog(page, { title: 'Received', content: 'We will reply here.', showCancel: false })
  await waitForFocus(page, 'OK')()
  await page.keyboard.press('Escape', PRESS)
  await expect(menu(page)).toHaveCount(0)
  await expect(dialog(page)).toBeHidden()
  await page.waitForTimeout(SETTLE)
  await expect(row).toBeFocused()
})

test('a dialog put in the place of an open one can be answered with the keyboard', async ({ page }) => {
  await installTopicFixture(page)
  await page.goto('/#/pages/index/index', { waitUntil: 'networkidle' })
  // The answer to an earlier request can come while another dialog is open.
  await showDialog(page, { content: 'Saved.', showCancel: false })
  await waitForFocus(page, 'OK')()
  await showDialog(page, { title: 'Delete?', content: 'This cannot be undone.' })
  await waitForFocus(page, 'Cancel')()
  await expect(page.getByRole('dialog', { name: 'Delete?', exact: true })).toBeVisible()
  await page.keyboard.press('Tab')
  expect(await focused(page)).toBe('OK')
  await page.keyboard.press('Tab')
  expect(await focused(page)).toBe('Cancel')

  // The next question has the same title and the same two buttons.
  await page.keyboard.press('Tab')
  expect(await focused(page)).toBe('OK')
  await showDialog(page, { title: 'Delete?', content: 'Its replies go too.' })
  await waitForFocus(page, 'Cancel')()

  await showDialog(page, { content: 'Saved.', showCancel: false })
  await waitForFocus(page, 'OK')()
  await expect(dialog(page), 'the name of the dialog before').not.toHaveAttribute('aria-labelledby')
  await page.keyboard.press('Enter', PRESS)
  await expect(dialog(page)).toBeHidden()
})

test('a menu with a title starts at its first item', async ({ page }) => {
  await installTopicFixture(page, { verified: false })
  await page.route('**/rest/v1/rpc/community_member_events_open', route => answer(route, true))
  await page.goto('/#/pages/events/index', { waitUntil: 'networkidle' })
  await page.locator('[data-test="member-event-start"]:visible').first().focus()
  await pressToOpen(page, 'Enter', waitForFocus(page, text('events.goVerify')))
  await expect(page.getByRole('dialog', { name: text('events.needVerify'), exact: true })).toHaveCount(1)
  await page.keyboard.press('Enter', PRESS)
  await expect(page).toHaveURL(/pages\/illini-verify\/index/)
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
  const first = menu(page).locator('.uni-actionsheet__cell').first()
  await pressToOpen(page, 'Enter', () => expect(first).toBeFocused(), true)
  await expect(first).toBeVisible()
})

test('a time wheel opened with Enter stays until it is answered', async ({ page }) => {
  await conversation(page)
  await page.locator('.meetup-btn').click()
  const time = page.locator('.mt-picker').nth(1)
  const wheel = page.locator('.uni-picker-toggle')
  const untouched = text('chat.meetupPickTime')
  await expect(time).toHaveText(untouched)

  await time.focus()
  await pressToOpen(page, 'Enter', async () => {
    await expect(wheel).toBeVisible()
    // Another key that goes down in between is a press of its own, and does not make this one an answer.
    await page.keyboard.down('Space')
  })
  await page.keyboard.up('Space')
  await expect(wheel, 'the wheel was answered by the key press that opened it').toBeVisible()
  await expect(time).toHaveText(untouched)

  // A dialog can come up over it, such as the notice of a new version. Its answer is not the wheel's.
  await showDialog(page, { title: 'Update', content: 'Reload now?' })
  await waitForFocus(page, 'Cancel')()
  await page.keyboard.press('Escape', PRESS)
  await expect(dialog(page)).toBeHidden()
  await page.waitForTimeout(SETTLE)
  await expect(wheel, 'the answer to the dialog closed the wheel under it').toBeVisible()

  // Held down, it closes the wheel and still leaves the sheet under it.
  await expect(time).toBeFocused()
  await page.keyboard.down('Escape')
  await repeat(page, 'Escape')
  await page.keyboard.up('Escape')
  await expect(wheel).toHaveCount(0)
  await page.waitForTimeout(SETTLE)
  await expect(time, 'Escape on the wheel closed the sheet under it').toHaveText(untouched)

  await time.focus()
  await pressToOpen(page, 'Enter', () => expect(wheel).toBeVisible())
  await page.keyboard.press('Enter', PRESS)
  await expect(wheel).toHaveCount(0)
  await expect(time).toHaveText(/^\d\d:\d\d$/)

  // A release whose press went to another window is no answer either.
  await time.click()
  await expect(wheel).toBeVisible()
  await page.evaluate(() => document.body.dispatchEvent(new KeyboardEvent('keyup', { key: 'Enter', bubbles: true })))
  await page.waitForTimeout(SETTLE)
  await expect(wheel, 'a release without its press answered the wheel').toBeVisible()
})
