import { test, expect, type Locator, type Page, type Route } from '@playwright/test'
import { installTopicFixture, topicUrl, text, AUTHOR, READER, TOPIC } from './community-topic-fixture'

/*
 * uni turns a touch on a menu item into clicks of its own, one for each time a menu has opened or
 * closed. "Report" leads from one menu to the next in the same items, so one tap could answer both.
 * A mouse click never did that: these cases only mean something with a real tap.
 */
const SETTLE = 700
const REPLY = '44444444-4444-4444-8444-444444444444'
const LISTING = '22222222-2222-4222-8222-000000000001'
const reasons = ['report.reasonSpam', 'report.reasonProhibited', 'report.reasonMisleading', 'report.reasonOther'].map(text)

const answer = (route: Route, body: unknown, status = 200) => route.fulfill({
  status, contentType: 'application/json', headers: { 'content-range': '0-0/1' }, body: JSON.stringify(body),
})
const menu = (page: Page) => page.locator('.uni-actionsheet_toggle')
const items = (page: Page) => menu(page).locator('.uni-actionsheet__cell:not(:empty)')
const item = (page: Page, label: string) => items(page).filter({ hasText: new RegExp(`^${label}$`) })

async function open(page: Page, url: string) {
  const reports: string[] = []
  await installTopicFixture(page, { user: READER })
  await page.route('**/rest/v1/post_comments?**', route => answer(route, [{
    id: REPLY, post_id: TOPIC.id, user_id: AUTHOR, content: 'Try the second-hand shop', parent_comment_id: null,
    reply_to_user_id: null, like_count: 0, created_at: TOPIC.created_at, status: 'active', profile: { ...TOPIC.profile, id: AUTHOR },
  }]))
  await page.route('**/rest/v1/rpc/browse_listing_ids', route => answer(route, [{ id: LISTING, reason: 'recent' }]))
  await page.route('**/rest/v1/items?**', route => answer(route, [{
    id: LISTING, user_id: AUTHOR, title: 'Desk lamp', title_i18n: { en: 'Desk lamp' }, source_lang: 'en', description: '',
    description_i18n: null, price: 12, view_count: 0, status: 'active', category: 'furniture', condition: 'good',
    listing_type: 'sell', location: '', location_verified: false, images: [], image_dimensions: [], favorite_count: 0,
    negotiable: false, created_at: TOPIC.created_at, listing_details: null, profile: { ...TOPIC.profile, id: AUTHOR },
  }]))
  await page.route('**/rest/v1/reports**', route => {
    const body = route.request().method() === 'GET' ? null : route.request().postDataJSON()
    if (body) reports.push(`${body.target_type}: ${body.reason}`)
    return answer(route, [], 201)
  })
  await page.goto(url, { waitUntil: 'networkidle' })
  return reports
}

/** Tapped to its end: the menu is up, it has stopped moving, and the touch has had time to do more than it should. */
async function tap(page: Page, target: Locator) {
  await target.tap()
  await page.waitForTimeout(SETTLE)
}

const places = {
  'a reply': {
    url: topicUrl(), report: 'plaza.reportComment', sent: 'comment',
    openMenu: async (page: Page) => {
      await page.locator('.cs-item').first().focus()
      await page.keyboard.press('Shift+F10', { delay: 120 })
    },
  },
  'a listing on the market home': {
    url: '/#/pages/index/index', report: 'report.reportItem', sent: 'item',
    openMenu: (page: Page) => page.locator('.feed .card-more').first().tap(),
  },
}

for (const [place, { url, report, sent, openMenu }] of Object.entries(places)) {
  for (const later of [false, true]) {
    test(`${place}: a tap on Report asks for the reason ${later ? 'also in a later menu' : 'in the first menu of a visit'}`, async ({ page }) => {
      const reports = await open(page, url)
      if (later) {
        await openMenu(page)
        await expect(menu(page)).toBeVisible()
        await page.waitForTimeout(SETTLE)
        await tap(page, items(page).last())
        await expect(menu(page)).toHaveCount(0)
      }
      await openMenu(page)
      await expect(item(page, text(report))).toBeVisible()
      await page.waitForTimeout(SETTLE)

      await tap(page, item(page, text(report)))
      expect(reports, 'the tap on Report also chose a reason').toEqual([])
      await expect(items(page)).toHaveText([...reasons, 'Cancel'])

      await tap(page, item(page, text('report.reasonOther')))
      await tap(page, page.getByRole('button', { name: text('welcome.skip'), exact: true }))
      await expect(menu(page)).toHaveCount(0)
      expect(reports).toEqual([`${sent}: ${text('report.reasonOther')}`])
    })
  }
}

test('a menu without a title does not show the title of the one before', async ({ page }) => {
  await open(page, topicUrl())
  const show = (options: Record<string, unknown>) => page.evaluate(given => {
    (window as unknown as { uni: { showActionSheet: (options: unknown) => void } }).uni.showActionSheet({ ...given, fail() {} })
  }, options)
  const title = menu(page).locator('.uni-actionsheet__title')

  await show({ title: 'Which one?', itemList: ['Alpha'] })
  await expect(title).toHaveText('Which one?')
  await tap(page, items(page).last())
  await expect(menu(page)).toHaveCount(0)
  await show({ itemList: ['Beta'] })
  await expect(item(page, 'Beta')).toBeVisible()
  await expect(title).toHaveCount(0)
  await expect(page.locator('uni-actionsheet')).not.toHaveAttribute('aria-labelledby')
})
