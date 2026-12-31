import { test, expect, type Page } from '@playwright/test'
import { installTopicFixture, text, AUTHOR, TOPIC } from './community-topic-fixture'

/*
 * Somebody who has been here before and is signed out comes back.
 *
 * Their browser has the scripts, so the page is on screen before the stored session has been read. The
 * first answer about the session is announced to every page even when it is "nobody is signed in, as
 * before": each page drops what it was reading and empties what it shows. It then has to read again.
 * A page that waits for the account to change does not: the account was nobody and still is.
 *
 * A test that answers requests itself runs without the browser's cache, where the answer comes before
 * the page. So here the session's lock is held until the page is on screen.
 */
type Held = Window & { __asked?: boolean; __answer?: () => void; __announced?: boolean }

const holdSession = (page: Page) => page.addInitScript(() => {
  const held = window as Held
  const answered = new Promise<void>(done => { held.__answer = done })
  const request = navigator.locks.request.bind(navigator.locks) as (...args: unknown[]) => Promise<unknown>
  Object.defineProperty(navigator, 'locks', {
    value: {
      request: (...args: unknown[]) => {
        held.__asked = true
        return answered.then(() => request(...args))
      },
    },
  })
})
const pageIsWaiting = (page: Page) => page.waitForFunction(() => (
  !!(window as Held).__asked && !!(document.querySelector('uni-page-body') as HTMLElement | null)?.innerText.trim()
))
const sessionAnswers = (page: Page) => page.evaluate(() => (window as Held).__answer?.())

const LISTING = {
  id: '88888888-8888-4888-8888-888888888888', user_id: AUTHOR, title: 'Desk lamp', title_i18n: null, description: 'A lamp',
  description_i18n: null, price: 15, category: 'furniture', condition: 'mint', status: 'active', listing_type: 'sell',
  location: 'UIUC', location_verified: true, negotiable: true, images: [], image_dimensions: [], view_count: 5,
  favorite_count: 1, listing_details: {}, created_at: '2026-11-01T00:00:00Z', updated_at: '2026-11-01T00:00:00Z', profile: TOPIC.profile,
}
async function serveListing(page: Page) {
  await page.route('**/rest/v1/items?**', route => {
    const one = (route.request().headers().accept || '').includes('vnd.pgrst.object')
    return route.fulfill({
      status: 200, contentType: 'application/json', headers: { 'content-range': '0-0/1' }, body: JSON.stringify(one ? LISTING : [LISTING]),
    })
  })
}

const shows = (words: string) => async (page: Page) => {
  await expect(page.locator('uni-page-body').getByText(words, { exact: true }).first()).toBeVisible()
}
interface Opened { readonly name: string; readonly path: string; readonly landed: (page: Page) => Promise<void> }
const PAGES: readonly Opened[] = [
  { name: 'a topic', path: `/pages/post/index?id=${TOPIC.id}`, landed: shows(TOPIC.content) },
  { name: 'the community home', path: '/pages/plaza/index', landed: shows(TOPIC.title) },
  { name: 'all discussions', path: '/pages/plaza/index?view=all', landed: shows(TOPIC.title) },
  { name: 'a board', path: `/pages/plaza/index?board=${TOPIC.category}`, landed: shows(TOPIC.title) },
  { name: 'saved searches', path: '/pages/saved-searches/index', landed: page => expect(page).toHaveURL(/#\/pages\/login\/index/) },
  // These read again by themselves. They are here so that they go on doing so.
  { name: 'the market', path: '/pages/index/index', landed: shows(LISTING.title) },
  { name: 'a listing', path: `/pages/detail/index?id=${LISTING.id}`, landed: shows(LISTING.title) },
  { name: 'a member', path: `/pages/seller/index?id=${AUTHOR}`, landed: shows(LISTING.title) },
]

for (const { name, path, landed } of PAGES) {
  test(`${name}, opened signed out before the session has answered, is read once it has`, async ({ page }) => {
    await installTopicFixture(page, { user: null })
    await serveListing(page)
    await holdSession(page)
    const reads: string[] = []
    page.on('request', request => { if (/\/rest\/v1\/(?:posts|items)\?/.test(request.url())) reads.push(request.url()) })
    await page.goto(`/#${path}`)
    await pageIsWaiting(page)
    expect(reads).toEqual([])
    await sessionAnswers(page)
    await landed(page)
    await expect(page.getByText(text('home.loading'), { exact: true })).toHaveCount(0)
    // Reading again is not reading twice: every address was asked for once.
    expect(reads.filter((url, i) => reads.indexOf(url) !== i)).toEqual([])
  })
}

for (const { name, path, landed } of PAGES.slice(0, 4)) {
  test(`${name}, opened by a member before the session has answered, is read once it has`, async ({ page }) => {
    await installTopicFixture(page)
    await holdSession(page)
    const reads: string[] = []
    page.on('request', request => { if (request.url().includes('/rest/v1/posts?')) reads.push(request.url()) })
    await page.goto(`/#${path}`)
    await pageIsWaiting(page)
    await sessionAnswers(page)
    await landed(page)
    await expect(page.getByText(text('home.loading'), { exact: true })).toHaveCount(0)
    expect(reads.filter((url, i) => reads.indexOf(url) !== i)).toEqual([])
  })
}

/*
 * The account link page asks the server what it offers as it opens. Here the session is announced while
 * that question is still out, and the page has to finish checking all the same. useAuth reconciles the
 * account's stored data right after each announcement: that write tells the test it has happened.
 */
const noteAnnouncements = (page: Page) => page.addInitScript(() => {
  const held = window as Held
  const { setItem, removeItem } = Storage.prototype
  Storage.prototype.setItem = function (key: string, value: string) {
    if (key === 'account_private_storage_owner_v1') held.__announced = true
    return setItem.call(this, key, value)
  }
  Storage.prototype.removeItem = function (key: string) {
    if (key === 'account_private_storage_owner_v1') held.__announced = true
    return removeItem.call(this, key)
  }
})

for (const member of [false, true]) {
  test(`the account link page, opened ${member ? 'by a member' : 'signed out'} before the session has answered, finishes checking`, async ({ page }) => {
    await installTopicFixture(page, member ? {} : { user: null })
    await holdSession(page)
    await noteAnnouncements(page)
    await page.route('**/api/auth/wechat-login', async route => {
      const { action } = route.request().postDataJSON() as { action: string }
      await page.waitForFunction(() => !!(window as Held).__announced)
      return route.fulfill({
        status: 200, contentType: 'application/json',
        body: JSON.stringify(action === 'capabilities' ? { login: true, account_link: true } : { linked: false }),
      })
    })
    await page.goto('/#/pages/account-link/index')
    await pageIsWaiting(page)
    await sessionAnswers(page)
    await expect(page.getByRole('button', { name: text(member ? 'wechat.generate' : 'wechat.signin'), exact: true })).toBeVisible()
    await expect(page.getByText(text('wechat.checking'), { exact: true })).toHaveCount(0)
  })
}

// Here the session has answered long before: the member opens the page from inside the app.
test('the account link page, opened by a member who signs out while it asks, finishes checking', async ({ page }) => {
  await installTopicFixture(page)
  await noteAnnouncements(page)
  let answer!: () => void
  const answered = new Promise<void>(done => { answer = done })
  let hold = false
  await page.route('**/api/auth/wechat-login', async route => {
    const { action } = route.request().postDataJSON() as { action: string }
    if (action === 'capabilities' && hold) {
      hold = false
      await answered
    }
    return route.fulfill({
      status: 200, contentType: 'application/json',
      body: JSON.stringify(action === 'capabilities' ? { login: true, account_link: true } : { linked: false }),
    })
  })
  // The settings page asks the same question as it opens. That one is answered: the next is the page's own.
  const settingsAnswered = page.waitForResponse(response => response.url().includes('/api/auth/wechat-login'))
  await page.goto('/#/pages/settings/index')
  await settingsAnswered
  expect(await page.evaluate(async () => {
    const modulePath = '/src/composables/useAuth.ts'
    const { useAuth } = await import(modulePath)
    const auth = useAuth()
    await auth.awaitAuthReady()
    return auth.isLoggedIn.value
  })).toBe(true)
  hold = true
  const asking = page.waitForRequest(request => request.url().includes('/api/auth/wechat-login'))
  await page.evaluate(() => {
    const api = (window as unknown as { uni: { navigateTo: (value: { url: string }) => void } }).uni
    api.navigateTo({ url: '/pages/account-link/index' })
  })
  await asking
  await expect(page.getByText(text('wechat.checking'), { exact: true })).toBeVisible()
  await page.evaluate(async () => {
    (window as Held).__announced = false
    const modulePath = '/src/composables/useAuth.ts'
    const { useAuth } = await import(modulePath)
    await useAuth().signOut({ redirect: false })
  })
  await page.waitForFunction(() => !!(window as Held).__announced)
  answer()
  await expect(page.getByRole('button', { name: text('wechat.signin'), exact: true })).toBeVisible()
  await expect(page.getByText(text('wechat.checking'), { exact: true })).toHaveCount(0)
})
