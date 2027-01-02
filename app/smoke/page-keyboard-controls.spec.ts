import { test, expect, type Locator, type Page, type Route } from '@playwright/test'
import { installTopicFixture, text, AUTHOR, READER, TOPIC, topicUrl } from './community-topic-fixture'

const CONVERSATION = '77777777-7777-4777-8777-777777777777'
const MESSAGE = '88888888-8888-4888-8888-888888888888'
const PARENT = '44444444-4444-4444-8444-444444444444'
const CHILD = '44444444-4444-4444-8444-444444444445'
const UPDATE = { ...TOPIC, title: null, category: null, comment_count: 2 }
const answer = (route: Route, body: unknown) => route.fulfill({
  contentType: 'application/json', headers: { 'content-range': '0-0/1' }, body: JSON.stringify(body),
})
const wantsOne = (route: Route) => (route.request().headers().accept || '').includes('vnd.pgrst.object+json')

async function fixture(page: Page, guest = false) {
  await installTopicFixture(page, guest ? { user: null } : {})
  await page.route('**/rest/v1/profiles?**', route => answer(route, wantsOne(route) ? {
    ...TOPIC.profile, bio: '', location: 'UIUC', rating_count: 0, avg_rating: null,
  } : [TOPIC.profile]))
  await page.route('**/rest/v1/conversations?**', route => {
    if (new URL(route.request().url()).searchParams.get('id')?.startsWith('gt.')) return answer(route, [])
    const row = {
      id: CONVERSATION, is_direct: true, item_id: null, buyer_id: READER, seller_id: AUTHOR,
      created_at: TOPIC.created_at, last_message_at: TOPIC.created_at,
      is_pinned_buyer: false, is_pinned_seller: false, is_muted_buyer: false, is_muted_seller: false,
      is_unread_buyer: false, is_unread_seller: false, latest_messages: [],
      item: null, buyer: { id: READER, nickname: 'Reader', avatar_url: null }, seller: TOPIC.profile,
    }
    return answer(route, wantsOne(route) ? row : [row])
  })
  await page.route('**/rest/v1/messages?**', route => answer(route, [{
    id: MESSAGE, conversation_id: CONVERSATION, sender_id: AUTHOR, content: 'A keyboard test message',
    message_type: 'text', created_at: TOPIC.created_at, is_read: true, sender: TOPIC.profile,
  }]))
  await page.route('**/rest/v1/notifications?**', route => answer(route, [{
    id: MESSAGE, user_id: READER, type: 'system', title: 'report_resolved',
    body: 'report_outcome_resolved', item_id: null, conversation_id: null,
    is_read: true, created_at: TOPIC.created_at,
  }]))
  await page.route('**/rest/v1/post_comments?**', route => answer(route, [
    { id: PARENT, parent_comment_id: null, reply_to_user_id: null },
    { id: CHILD, parent_comment_id: PARENT, reply_to_user_id: AUTHOR },
  ].map(row => ({
    ...row, post_id: TOPIC.id, user_id: AUTHOR, content: 'A keyboard test reply', images: [],
    created_at: TOPIC.created_at, like_count: 0, profile: TOPIC.profile, reply_to: TOPIC.profile,
  }))))
}

async function open(page: Page, route: string) {
  await page.goto(`/#/${route}`, { waitUntil: 'networkidle' })
}

async function chat(page: Page) {
  await fixture(page)
  await open(page, `pages/chat/index?id=${CONVERSATION}`)
  await expect(page.locator('.msg-row')).toHaveCount(1)
}

async function plaza(page: Page, replies = false) {
  await fixture(page)
  await page.route('**/rest/v1/posts?**', route => answer(route, [UPDATE]))
  await open(page, 'pages/plaza/index?view=all')
  await expect(page.locator('.post-card')).toHaveCount(1)
  if (replies) {
    await page.locator('.post-card').getByRole('button', { name: text('a11y.comment'), exact: true }).click()
    await expect(page.locator('.comment-sheet textarea')).toBeVisible()
  }
}

async function topic(page: Page) {
  await fixture(page)
  await page.goto(topicUrl(), { waitUntil: 'networkidle' })
}

async function admin(page: Page) {
  await fixture(page, true)
  await page.route(url => url.pathname.startsWith('/api/'), route => {
    const resource = new URL(route.request().url()).searchParams.get('resource')
    let data: unknown = []
    if (resource === 'whoami') data = {
      admin_id: READER, token_id: AUTHOR, admin_name: 'Test moderator',
      admin_email: 'moderator@example.invalid', role: 'owner', source: 'token',
      expires_at: null, server_now: new Date().toISOString(),
      capabilities: ['apply_ban', 'resolve_target_reports', 'set_post_pinned', 'upsert_banner', 'delete_banner'],
    }
    if (resource === 'stats') data = {
      active_suspensions: 0, pending_reports: 0, pending_appeals: 0, shadow_banned: 0, oldest_pending_hours: null,
    }
    if (resource === 'tokens') data = {
      tokens: [], owner_recovery: {
        status: 'healthy', active_owner_tokens: 1, unverified_owner_tokens: 0,
        expiring_owner_tokens: 0, non_expiring_owner_tokens: 1, nearest_owner_expiry: null,
      },
    }
    return answer(route, { data })
  })
  await open(page, 'pages/admin/index')
  await page.locator('.gate-input input').fill(`iam_admin_${'a'.repeat(43)}`)
  await page.locator('.gate-btn').click()
  await expect(page.locator('#admin-tab-reports')).toBeVisible()
}

type Tabs = {
  name: string
  route?: string
  selector: string
  start?: number
  arrive?: (page: Page) => Promise<void>
}

const TAB_SITES: Tabs[] = [
  { name: 'emoji groups', selector: '.ep-tabs [role="tab"]', arrive: async page => {
    await chat(page)
    await page.locator('.emoji-btn').click()
  } },
  { name: 'community home sorting', selector: '.ch-tabs [role="tab"]', arrive: async page => {
    await fixture(page)
    await page.route('**/rest/v1/posts?**', route => answer(route, Array.from({ length: 12 }, (_, index) => ({
      ...TOPIC, id: `33333333-3333-4333-8333-${String(index).padStart(12, '0')}`,
      created_at: new Date(Date.now() - (index + 1) * 60_000).toISOString(),
    }))))
    await open(page, 'pages/plaza/index')
  } },
  { name: 'admin sections', selector: '.tabs [role="tab"]', arrive: admin },
  { name: 'history items', route: 'pages/history/index', selector: '[role="tablist"] [role="tab"]' },
  { name: 'history posts', route: 'pages/history/index', selector: '[role="tablist"] [role="tab"]', start: 1 },
  { name: 'market sale', route: 'pages/index/index', selector: '.feed-mode [role="tab"]' },
  { name: 'market wanted', route: 'pages/index/index', selector: '.feed-mode [role="tab"]', start: 1 },
  { name: 'legal documents', route: 'pages/legal/index', selector: '[role="tablist"] [role="tab"]' },
  { name: 'sign in', route: 'pages/login/index', selector: '[role="tablist"] [role="tab"]' },
  { name: 'sign up', route: 'pages/login/index', selector: '[role="tablist"] [role="tab"]', start: 1 },
  { name: 'inbox filters', route: 'pages/messages/index', selector: '.msg-filters [role="tab"]' },
  { name: 'own listing status', route: 'pages/my-items/index', selector: '.tabs:not(.saved-kinds) [role="tab"]' },
  { name: 'onboarding campus', selector: '.chips [role="radio"]', arrive: async page => {
    await fixture(page)
    await open(page, 'pages/onboarding/index')
    await page.locator('.btn-primary').click()
  } },
  { name: 'community feed sorting', route: 'pages/plaza/index?view=all', selector: '.feed-tabs [role="tab"]' },
  { name: 'profile pickup spots', route: 'pages/profile/edit', selector: '.spot-row [role="radio"]' },
  { name: 'profile active listings', route: 'pages/profile/index', selector: '.my-tabs [role="tab"]' },
  { name: 'profile sold listings', route: 'pages/profile/index', selector: '.my-tabs [role="tab"]', start: 1 },
  { name: 'seller sections', route: `pages/seller/index?id=${AUTHOR}`, selector: '.seller-tabs [role="tab"]' },
]

for (const site of TAB_SITES) {
  test(`${site.name} moves selection and focus with arrow keys`, async ({ page }) => {
    if (site.arrive) await site.arrive(page)
    else {
      await fixture(page, site.route === 'pages/login/index')
      await open(page, site.route!)
    }
    const tabs = page.locator(site.selector)
    const current = site.start ?? 0
    await expect(tabs.nth(current)).toBeVisible()
    await tabs.nth(current).click()
    await tabs.nth(current).focus()
    await expect(tabs.nth(current)).toBeFocused()
    const count = await tabs.count()
    await page.keyboard.press('ArrowRight')
    const next = tabs.nth((current + 1) % count)
    const selected = await next.getAttribute('role') === 'radio' ? 'aria-checked' : 'aria-selected'
    await expect(next).toHaveAttribute(selected, 'true')
    await expect(next).toBeFocused()
    await page.keyboard.press('ArrowRight')
    await expect(tabs.nth((current + 2) % count)).toBeFocused()
    await page.keyboard.press('Home')
    await expect(tabs.first()).toBeFocused()
    await page.keyboard.press('End')
    await expect(tabs.last()).toBeFocused()
    if (site.name === 'legal documents' && process.env.KEYBOARD_SCREENSHOTS === '1') {
      console.log(`KEYBOARD_SCREENSHOT ${test.info().project.name} ${(await page.screenshot()).toString('base64')}`)
    }
  })
}

const MENUS: { name: string; arrive: (page: Page) => Promise<void>; selector: string }[] = [
  { name: 'chat message', arrive: chat, selector: '.msg-row' },
  { name: 'inbox conversation', arrive: async page => { await fixture(page); await open(page, 'pages/messages/index') }, selector: '.conv-item' },
  { name: 'notification', arrive: async page => { await fixture(page); await open(page, 'pages/notifications/index') }, selector: '.notif-item' },
  { name: 'community update', arrive: page => plaza(page), selector: '.post-tappable' },
  { name: 'community parent reply', arrive: page => plaza(page, true), selector: '.comment-sheet .cs-item:not(.cs-item-child)' },
  { name: 'community child reply', arrive: page => plaza(page, true), selector: '.comment-sheet .cs-item-child' },
  { name: 'topic body', arrive: topic, selector: '.post-card' },
  { name: 'topic parent reply', arrive: topic, selector: '.cs-item:not(.cs-item-child)' },
  { name: 'topic child reply', arrive: topic, selector: '.cs-item-child' },
]

async function menuFromKey(page: Page, row: Locator, key: string) {
  await row.focus()
  await expect(row).toBeFocused()
  await page.keyboard.press(key)
  await expect(page.locator('uni-actionsheet .uni-actionsheet__menu').first()).toBeVisible()
}

for (const site of MENUS) {
  test(`${site.name} opens its actions with Shift+F10`, async ({ page }) => {
    await site.arrive(page)
    await menuFromKey(page, page.locator(site.selector).first(), 'Shift+F10')
  })
}

test('chat message actions have an Enter and Space entry', async ({ page }) => {
  await chat(page)
  for (const key of ['Enter', 'Space', 'ContextMenu']) {
    await menuFromKey(page, page.locator('.msg-row'), key)
    await page.keyboard.press('Escape')
    await expect(page.locator('uni-actionsheet .uni-actionsheet__menu')).toBeHidden()
  }
})

test('Reply in the menu of a reply leaves the cursor in the reply box', async ({ page }) => {
  await plaza(page, true)
  await menuFromKey(page, page.locator('.comment-sheet .cs-item').first(), 'Shift+F10')
  await expect(page.locator('uni-actionsheet .uni-actionsheet__cell').first()).toBeFocused()
  await page.keyboard.press('Enter', { delay: 120 })
  // The menu gives focus back as it goes, after the box has already taken it.
  await expect(page.locator('.uni-actionsheet_toggle')).toHaveCount(0)
  await page.waitForTimeout(500)
  const input = page.locator('.comment-sheet textarea')
  await expect(input).toBeFocused()
  await page.keyboard.type('On my way')
  await expect(input).toHaveValue('On my way')
})

test('community reply keeps modified Enter in the draft and sends plain Enter', async ({ page }) => {
  await plaza(page, true)
  const input = page.locator('.comment-sheet textarea')
  await expect(input).toHaveAttribute('enterkeyhint', 'send')
  const writes: unknown[] = []
  await input.evaluate(element => {
    document.addEventListener('keydown', event => {
      if (event.target === element && event.key === 'Enter') {
        element.setAttribute('data-enter-prevented', String(event.defaultPrevented))
      }
    })
  })
  await page.route('**/rest/v1/post_comments?**', route => {
    if (route.request().method() !== 'POST') return answer(route, [])
    const body = route.request().postDataJSON()
    writes.push(body)
    return answer(route, { ...body, id: '44444444-4444-4444-8444-444444444446', created_at: TOPIC.created_at, profile: TOPIC.profile })
  })
  await input.fill('First line')
  await input.press('Shift+Enter')
  await expect(input).toHaveAttribute('data-enter-prevented', 'false')
  await expect(input).toHaveValue('First line\n')
  await input.press('Control+Enter')
  await expect(input).toHaveAttribute('data-enter-prevented', 'false')
  await input.press('Meta+Enter')
  await expect(input).toHaveAttribute('data-enter-prevented', 'false')
  expect(writes).toEqual([])
  const sent = page.waitForRequest(request => request.method() === 'POST' && request.url().includes('/rest/v1/post_comments'))
  await input.press('Enter')
  await sent
  await expect(page.locator('.comment-sheet [data-id="44444444-4444-4444-8444-444444444446"]')).toHaveCount(1)
  await expect(input).toHaveValue('')
  expect(writes).toHaveLength(1)
})

test('topic reply keeps modified Enter in the draft and sends plain Enter', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await topic(page)
  const input = page.locator('.input-wrapper textarea')
  await expect(input).toBeVisible()
  await expect(input).toHaveAttribute('enterkeyhint', 'send')
  const writes: unknown[] = []
  await input.evaluate(element => {
    document.addEventListener('keydown', event => {
      if (event.target === element && event.key === 'Enter') {
        element.setAttribute('data-enter-prevented', String(event.defaultPrevented))
      }
    })
  })
  await page.route('**/rest/v1/post_comments?**', route => {
    if (route.request().method() !== 'POST') return answer(route, [])
    const body = route.request().postDataJSON()
    writes.push(body)
    return answer(route, { ...body, id: '44444444-4444-4444-8444-444444444446', created_at: TOPIC.created_at, profile: TOPIC.profile })
  })
  await input.fill('First line')
  await input.press('Shift+Enter')
  await expect(input).toHaveAttribute('data-enter-prevented', 'false')
  await expect(input).toHaveValue('First line\n')
  await input.press('Control+Enter')
  await expect(input).toHaveAttribute('data-enter-prevented', 'false')
  await input.press('Meta+Enter')
  await expect(input).toHaveAttribute('data-enter-prevented', 'false')
  expect(writes).toEqual([])
  // Five lines: the box grows past one line and stops at its limit, and Send stays in the window.
  await input.fill(['One', 'Two', 'Three', 'Four', 'Five'].join('\n'))
  const box = page.locator('.input-wrapper .input')
  await expect.poll(() => box.evaluate(element => element.getBoundingClientRect().height)).toBeGreaterThan(40)
  expect(await box.evaluate(element => element.getBoundingClientRect().height)).toBeLessThanOrEqual(100)
  const send = await page.locator('.input-wrapper .send-btn').evaluate(element => {
    const rect = element.getBoundingClientRect()
    return { top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right }
  })
  expect(send.top).toBeGreaterThanOrEqual(0)
  expect(send.bottom).toBeLessThanOrEqual(844)
  expect(send.left).toBeGreaterThanOrEqual(0)
  expect(send.right).toBeLessThanOrEqual(390)
  const sent = page.waitForRequest(request => request.method() === 'POST' && request.url().includes('/rest/v1/post_comments'))
  await input.press('Enter')
  await sent
  await expect(page.locator('[data-id="44444444-4444-4444-8444-444444444446"]')).toHaveCount(1)
  await expect(input).toHaveValue('')
  expect(writes).toHaveLength(1)
})

/*
 * uni's textarea hands what is typed to the page at most every 100 ms. With the page's clock paused,
 * the hand-over of the last keys before Enter waits until the test moves the clock, after the send.
 */
for (const where of ['topic', 'community'] as const) {
  test(`${where} reply sent by an Enter right after the last key leaves the box empty`, async ({ page }) => {
    await page.clock.install()
    if (where === 'topic') {
      await page.setViewportSize({ width: 390, height: 844 })
      await topic(page)
    } else await plaza(page, true)
    const scope = where === 'topic' ? '.input-wrapper' : '.comment-sheet'
    const input = page.locator(`${scope} textarea`)
    await expect(input).toBeVisible()
    const writes: { content?: string }[] = []
    await page.route('**/rest/v1/post_comments?**', route => {
      if (route.request().method() !== 'POST') return answer(route, [])
      const body = route.request().postDataJSON()
      writes.push(body)
      return answer(route, { ...body, id: '44444444-4444-4444-8444-444444444446', created_at: TOPIC.created_at, profile: TOPIC.profile })
    })
    await input.fill('First line')
    await page.clock.pauseAt(new Date(Date.now() + 5_000))
    await input.pressSequentially(' and more')
    await input.press('Enter')
    await expect(page.locator(`${where === 'topic' ? '' : '.comment-sheet '}[data-id="44444444-4444-4444-8444-444444444446"]`)).toHaveCount(1)
    expect(writes.map(write => write.content)).toEqual(['First line and more'])
    await page.clock.runFor(300)
    await expect(input).toHaveValue('')
    // What is typed after the send stays.
    await input.pressSequentially('Next')
    await page.clock.runFor(300)
    await expect(input).toHaveValue('Next')
  })
}

for (const index of [0, 1]) {
  test(`admin banner date ${index + 1} opens with Enter`, async ({ page }) => {
    await admin(page)
    await page.locator('#admin-tab-plaza').click()
    const picker = page.locator('.bf-picker').nth(index)
    const native = picker.locator('input[type="date"]')
    // count() does not wait: read before the tab is drawn, it is 0 and nobody marks the picker.
    await expect(picker).toBeVisible()
    if (await native.count()) {
      await native.evaluate(element => {
        const input = element as HTMLInputElement
        const show = input.showPicker.bind(input)
        input.showPicker = () => {
          show()
          input.setAttribute('data-picker-opened', 'true')
        }
      })
    }
    await picker.focus()
    await expect(picker).toBeFocused()
    await page.keyboard.down('Enter')
    if (await native.count()) await expect(native).toHaveAttribute('data-picker-opened', 'true')
    else {
      // Let go only once uni's wheel is up. The end of the press must not answer it.
      const wheel = page.locator('.uni-picker-toggle')
      await expect(wheel).toBeVisible()
      await page.keyboard.up('Enter')
      await page.waitForTimeout(500)
      await expect(wheel).toBeVisible()
    }
  })
}

test('admin page role buttons activate once from the keyboard', async ({ page }) => {
  await admin(page)
  const button = page.locator('.admin-refresh')
  await expect(button).toHaveAttribute('aria-disabled', 'false')
  await button.focus()
  await expect(button).toBeFocused()
  const reads: string[] = []
  page.on('request', request => {
    if (new URL(request.url()).searchParams.get('resource') === 'stats') reads.push(request.url())
  })
  const refreshed = page.waitForResponse(response => new URL(response.url()).searchParams.get('resource') === 'stats')
  await page.keyboard.press('Enter')
  await refreshed
  expect(reads).toHaveLength(1)
})
