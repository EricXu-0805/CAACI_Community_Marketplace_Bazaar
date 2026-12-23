import { test, expect, devices, type Page } from '@playwright/test'
import en from '../src/composables/i18n/messages/en'
import zh from '../src/composables/i18n/messages/zh'
import { notificationDestination } from '../src/api/notifications'
import { installTopicFixture, AUTHOR, READER, TOPIC } from './community-topic-fixture'
import { installMemberEvents, EVENT_ID } from './community-member-event-fixture'
import { serveSignIn, signInWithPassword } from './sign-in-fixture'

/*
 * D-70 V3 (SPEC 4.4): a shared link is where its reader ends up.
 *
 * Somebody opening this site for the first time is shown the welcome pages before anything else,
 * and somebody who signs in from a page is sent back to it afterwards. Both returns keep only an
 * address they recognize. An event, a board, all discussions and a topic opened at one reply were
 * not recognized, so the first visit ended on the marketplace home with "that destination is
 * unavailable", and a sign-in from a board came back to the community home.
 *
 * Every link here is opened the way a reader opens it. Nothing reaches a real Supabase project.
 */
type Lang = 'en' | 'zh'
const say = (lang: Lang, key: string) => ((lang === 'zh' ? zh : en) as Record<string, string>)[key]

const REPLY = {
  id: '44444444-4444-4444-8444-000000000009', post_id: TOPIC.id, user_id: AUTHOR, content: 'A reply worth linking to',
  content_i18n: null, parent_comment_id: null, like_count: 0, created_at: '2026-11-02T00:00:09.123456+00:00',
  profile: { id: AUTHOR, nickname: 'Bob', avatar_url: null, is_illini_verified: true, uid: 'bob' },
}
const REPLY_NOTICE = {
  id: '77777777-7777-4777-8777-000000000009', user_id: READER, type: 'post_comment', title: '',
  body: `comment_reply:${TOPIC.id}`, item_id: null, is_read: false, created_at: REPLY.created_at,
} as const
// The address a reply notice opens, as the notification list builds it.
const replyNotice = notificationDestination(REPLY_NOTICE).url

const replyIsMarked = (page: Page) => expect(page.locator(`[id="reply-${REPLY.id}"]`)).toHaveClass(/cs-item--anchor/)
const likeTheTopic = (page: Page) => page.locator('.stats-row .stat-btn').first().click()
const headerSignIn = (page: Page) => page.locator('.cx-login:visible').click()

interface SharedLink {
  readonly name: string
  readonly path: string
  /** The page shows what the link names, where the link names it. */
  readonly landed: (page: Page, lang: Lang) => Promise<void>
  /** A way to the login page that a signed-out reader of this page has. */
  readonly signIn: (page: Page) => Promise<void>
}
const LINKS: readonly SharedLink[] = [
  {
    name: 'an event', path: `/pages/event/detail/index?id=${EVENT_ID}`,
    landed: page => expect(page.locator(`.ed[data-event-id="${EVENT_ID}"]`)).toBeVisible(),
    signIn: headerSignIn,
  },
  {
    name: 'a board', path: `/pages/plaza/index?board=${TOPIC.category}`,
    landed: (page, lang) => expect(
      page.getByRole('heading', { level: 1, name: say(lang, `plaza.category.${TOPIC.category}`), exact: true }),
    ).toBeVisible(),
    signIn: headerSignIn,
  },
  {
    name: 'all discussions', path: '/pages/plaza/index?view=all',
    landed: (page, lang) => expect(
      page.getByRole('heading', { level: 1, name: say(lang, 'plaza.allDiscussions'), exact: true }),
    ).toHaveCount(1),
    signIn: headerSignIn,
  },
  {
    name: 'a reply in a topic', path: `/pages/post/index?id=${TOPIC.id}&comment=${REPLY.id}`,
    landed: replyIsMarked, signIn: likeTheTopic,
  },
  { name: 'a reply notice', path: replyNotice, landed: replyIsMarked, signIn: likeTheTopic },
]

async function install(page: Page, link: SharedLink, lang: Lang) {
  if (link.path.includes('/pages/event/')) {
    const events = await installMemberEvents(page, { reader: 'guest', lang })
    events.rows = [events.member]
  } else {
    await installTopicFixture(page, { user: null, lang })
  }
  await page.route('**/rest/v1/post_comments?**', route => route.fulfill({
    status: 200, contentType: 'application/json', body: JSON.stringify([REPLY]),
  }))
}

// Read query values once, just as the return parser does. A twice-encoded address is wrong.
const address = (target: string) => {
  const [path, query = ''] = target.split('?')
  return [path, Object.fromEntries(new URLSearchParams(query))]
}
const expectAddress = (page: Page, link: SharedLink) => expect
  .poll(() => address(new URL(page.url()).hash.slice(1)))
  .toEqual(address(link.path))

for (const lang of ['zh', 'en'] as const) {
  test(`a copied notification address returns a new visitor to its reply (${lang})`, async ({ page, browser, baseURL }, testInfo) => {
    await installTopicFixture(page, { lang })
    let read = false
    await page.route('**/rest/v1/notifications?**', route => {
      if (route.request().method() === 'PATCH') {
        read = true
        return route.fulfill({ status: 204 })
      }
      const params = new URL(route.request().url()).searchParams
      const rows = read && params.get('is_read') === 'eq.false' ? [] : [{ ...REPLY_NOTICE, is_read: read }]
      return route.fulfill({
        status: 200, contentType: 'application/json',
        headers: { 'content-range': `0-0/${read ? 0 : 1}`, 'access-control-expose-headers': 'content-range' },
        body: JSON.stringify(rows),
      })
    })
    await page.route('**/rest/v1/post_comments?**', route => route.fulfill({
      status: 200, contentType: 'application/json', body: JSON.stringify([REPLY]),
    }))
    await page.goto('/#/pages/notifications/index')
    await page.locator('.notif-item').click()
    await replyIsMarked(page)
    expect(new URL(page.url()).hash).toBe(`#${replyNotice}`)
    // Leaving the topic in the app and coming back must not bring the twice-encoded address back:
    // the router rewrites the page it leaves from its own history state.
    await page.evaluate(() => (window as unknown as { uni: { navigateTo: (options: { url: string }) => void } })
      .uni.navigateTo({ url: '/pages/legal/index' }))
    await expect(page).toHaveURL(/pages\/legal\/index/)
    await page.goBack()
    await replyIsMarked(page)
    // Copy what a member actually sees after the notification's navigateTo, not its input URL.
    const copied = page.url()
    const context = await browser.newContext({ ...devices['iPhone 13'], baseURL })
    try {
      const visitor = await context.newPage()
      await installTopicFixture(visitor, { user: null, lang })
      await visitor.addInitScript(() => localStorage.removeItem('welcomed'))
      await visitor.route('**/rest/v1/post_comments?**', route => route.fulfill({
        status: 200, contentType: 'application/json', body: JSON.stringify([REPLY]),
      }))
      await visitor.goto(copied)
      await expect(visitor).toHaveURL(/pages\/welcome\/index/)
      await visitor.getByRole('button', { name: say(lang, 'welcome.skip'), exact: true }).click()
      await expect.poll(() => address(new URL(visitor.url()).hash.slice(1))).toEqual(address(replyNotice))
      await replyIsMarked(visitor)
      await expect(visitor.locator(`[id="reply-${REPLY.id}"]`)).toBeVisible()
      // The return itself must also leave a usable address for the next person who copies it.
      expect(new URL(copied).hash).toBe(`#${replyNotice}`)
      expect(new URL(visitor.url()).hash).toBe(`#${replyNotice}`)
      await visitor.screenshot({ path: testInfo.outputPath(`copied-reply-${lang}.png`) })
    } finally {
      await context.close()
    }
  })

  for (const link of LINKS) {
    test(`a first visit to ${link.name} lands there once the welcome pages are done (${lang})`, async ({ page }) => {
      await install(page, link, lang)
      // The fixture marks the welcome pages as seen. This visitor has not seen them.
      await page.addInitScript(() => localStorage.removeItem('welcomed'))
      await page.goto(`/#${link.path}`)
      await expect(page).toHaveURL(/pages\/welcome\/index/)
      await page.getByRole('button', { name: say(lang, 'welcome.skip'), exact: true }).click()
      await expectAddress(page, link)
      await link.landed(page, lang)
    })
  }
}

test.describe('a sign-in comes back to the address it started from', () => {
  // The community and event pages offer "Sign in" in their header from 1024px.
  test.use({ viewport: { width: 1280, height: 800 }, screen: { width: 1280, height: 800 }, isMobile: false, deviceScaleFactor: 1 })
  for (const link of LINKS) {
    test(`from ${link.name}`, async ({ page }) => {
      await install(page, link, 'en')
      await serveSignIn(page)
      await page.goto(`/#${link.path}`)
      await link.landed(page, 'en')
      await link.signIn(page)
      await expect(page).toHaveURL(/pages\/login\/index/)
      await signInWithPassword(page)
      await expectAddress(page, link)
      await link.landed(page, 'en')
    })
  }
})
