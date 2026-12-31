import { test, expect, devices, type Locator, type Page, type Route } from '@playwright/test'
import en from '../src/composables/i18n/messages/en'
import zh from '../src/composables/i18n/messages/zh'
import { notificationDestination } from '../src/api/notifications'
import { installTopicFixture, announced, AUTHOR, READER, TOPIC } from './community-topic-fixture'
import { installMemberEvents, EVENT_ID } from './community-member-event-fixture'
import { returnFromProvider, serveSignIn, signInWithPassword } from './sign-in-fixture'

/*
 * D-70 V3 (SPEC 4.4), D-72 item 1: a shared link is where its reader ends up.
 *
 * Somebody who opens a link sees what it points to, on a first visit too: the welcome pages are
 * for a visit that starts at the home page. Somebody who signs in from a page is sent back to it
 * afterwards. Both keep only an address they recognize, and an event, a board, all discussions and
 * a topic opened at one reply are among them.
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

interface OpenedLink {
  readonly name: string
  readonly path: string
  /** What the page reads that the topic fixture does not answer. */
  readonly serve?: (page: Page) => Promise<void>
  /** The page shows what the link names, where the link names it. */
  readonly landed: (page: Page, lang: Lang) => Promise<void>
}
interface SharedLink extends OpenedLink {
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

const LISTING = {
  id: '88888888-8888-4888-8888-888888888888', user_id: AUTHOR, title: 'Desk lamp', title_i18n: null, description: 'A lamp',
  price: 15, category: 'furniture', condition: 'mint', status: 'active', listing_type: 'sell', location: 'UIUC',
  location_verified: true, negotiable: true, images: [], image_dimensions: [], view_count: 5, favorite_count: 1,
  created_at: '2026-11-01T00:00:00Z', updated_at: '2026-11-01T00:00:00Z', profile: TOPIC.profile,
}
const SELLER = { ...TOPIC.profile, bio: '', location: 'UIUC', created_at: '2026-08-01T00:00:00Z', rating_count: 0, avg_rating: null }
// PostgREST marks a read of one row with this Accept header; every other read expects a list.
const serveRows = (one: unknown, list: unknown[]) => (route: Route) => route.fulfill({
  status: 200, contentType: 'application/json',
  body: JSON.stringify((route.request().headers().accept || '').includes('vnd.pgrst.object+json') ? one : list),
})
// A first visit opens these three as well. Their own specs cover a sign-in from them.
const FIRST_VISIT_LINKS: readonly OpenedLink[] = [
  ...LINKS,
  {
    name: 'a topic', path: `/pages/post/index?id=${TOPIC.id}`,
    landed: page => expect(page.locator('.post-topic-title')).toHaveText(TOPIC.title),
  },
  {
    name: 'a listing', path: `/pages/detail/index?id=${LISTING.id}`,
    serve: page => page.route('**/rest/v1/items?**', serveRows(LISTING, [])),
    landed: page => expect(page.getByRole('heading', { level: 1, name: LISTING.title, exact: true })).toBeVisible(),
  },
  {
    name: 'a seller', path: `/pages/seller/index?id=${AUTHOR}`,
    serve: page => page.route('**/rest/v1/profiles?**', serveRows(SELLER, [SELLER])),
    landed: page => expect(page.locator('.nickname')).toHaveText(SELLER.nickname),
  },
]

async function install(page: Page, link: OpenedLink, lang: Lang | null, signedIn = false) {
  if (link.path.includes('/pages/event/')) {
    const events = await installMemberEvents(page, { reader: signedIn ? 'member' : 'guest', lang })
    events.rows = [events.member]
  } else {
    await installTopicFixture(page, { ...(signedIn ? {} : { user: null }), lang })
  }
  await page.route('**/rest/v1/post_comments?**', route => route.fulfill({
    status: 200, contentType: 'application/json', body: JSON.stringify([REPLY]),
  }))
  await link.serve?.(page)
}

// Whatever the launch does with a first visit, it has done before the page is idle.
const SETTLED = { waitUntil: 'networkidle' } as const
/** Every address the page is taken to from now on, in order. */
function addressesOf(page: Page): string[] {
  const seen: string[] = []
  page.on('framenavigated', frame => { if (frame === page.mainFrame()) seen.push(frame.url()) })
  return seen
}
const viaWelcome = (addresses: readonly string[]) => addresses.filter(url => url.includes('/pages/welcome/index'))
const welcomed = (page: Page) => page.evaluate(() => localStorage.getItem('welcomed'))
const marketHome = async (page: Page, lang: Lang) => {
  await expect.poll(() => new URL(page.url()).hash).toMatch(/^#\/(pages\/index\/index)?$/)
  await expect(page.getByRole('heading', { level: 1, name: say(lang, 'nav.home'), exact: true })).toHaveCount(1)
}

// Read query values once, just as the return parser does. A twice-encoded address is wrong.
const address = (target: string) => {
  const [path, query = ''] = target.split('?')
  return [path, Object.fromEntries(new URLSearchParams(query))]
}
const expectAddress = (page: Page, link: OpenedLink) => expect
  .poll(() => address(new URL(page.url()).hash.slice(1)))
  .toEqual(address(link.path))

for (const lang of ['zh', 'en'] as const) {
  test(`a copied notification address takes a new visitor to its reply (${lang})`, async ({ page, browser, baseURL }, testInfo) => {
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
      await visitor.goto(copied, SETTLED)
      await expect.poll(() => address(new URL(visitor.url()).hash.slice(1))).toEqual(address(replyNotice))
      await replyIsMarked(visitor)
      await expect(visitor.locator(`[id="reply-${REPLY.id}"]`)).toBeVisible()
      // The visit itself must also leave a usable address for the next person who copies it.
      expect(new URL(copied).hash).toBe(`#${replyNotice}`)
      expect(new URL(visitor.url()).hash).toBe(`#${replyNotice}`)
      await visitor.screenshot({ path: testInfo.outputPath(`copied-reply-${lang}.png`) })
    } finally {
      await context.close()
    }
  })

  for (const link of FIRST_VISIT_LINKS) {
    test(`a first visit to ${link.name} opens it at once (${lang})`, async ({ page }) => {
      await install(page, link, lang)
      // The fixture marks the welcome pages as seen. This visitor has not seen them.
      await page.addInitScript(() => localStorage.removeItem('welcomed'))
      const visited = addressesOf(page)
      await page.goto(`/#${link.path}`, SETTLED)
      await link.landed(page, lang)
      await expectAddress(page, link)
      // The link was this visitor's introduction: the welcome pages are marked as seen, so they do
      // not come up on a later visit either.
      await expect.poll(() => welcomed(page)).toBe('1')
      expect(viaWelcome(visited)).toEqual([])
    })
  }

  // The button of a meetup mail leads to the inbox, which asks a signed-out reader to sign in.
  test(`a first visit to the inbox shows its own sign-in prompt (${lang})`, async ({ page }) => {
    await installTopicFixture(page, { user: null, lang })
    await page.addInitScript(() => localStorage.removeItem('welcomed'))
    const visited = addressesOf(page)
    await page.goto('/#/pages/messages/index', SETTLED)
    await expect(page.locator('.login-prompt .prompt-text')).toHaveText(say(lang, 'msg.signIn'))
    expect(viaWelcome(visited)).toEqual([])
    expect(await announced(page)).not.toContain(say(lang, 'navigation.returnUnavailable'))
    // Like the other pages that open without them, this one leaves the welcome pages for the home page.
    expect(await welcomed(page)).toBeNull()
  })

  // The address in the mail about a new report opens the console, which asks for its own key.
  test(`a first visit to the console shows its own key field (${lang})`, async ({ page }) => {
    await installTopicFixture(page, { user: null, lang })
    await page.addInitScript(() => localStorage.removeItem('welcomed'))
    const visited = addressesOf(page)
    await page.goto('/#/pages/admin/index', SETTLED)
    await expect(page.locator('.gate .gate-input')).toBeVisible()
    expect(new URL(page.url()).hash).toBe('#/pages/admin/index')
    expect(viaWelcome(visited)).toEqual([])
    expect(await welcomed(page)).toBeNull()
  })

  test(`a first visit to the bare address goes through the welcome pages to the market home (${lang})`, async ({ page }) => {
    await installTopicFixture(page, { user: null, lang })
    await page.addInitScript(() => localStorage.removeItem('welcomed'))
    await page.goto('/')
    await expect(page).toHaveURL(/pages\/welcome\/index/)
    await page.getByRole('button', { name: say(lang, 'welcome.skip'), exact: true }).click()
    await marketHome(page, lang)
    expect(await welcomed(page)).toBe('1')
  })

  // The same bare address, with the code of a sign-in in it. A provider sends people there from a
  // login page that was opened by its own address: that page has nothing to come back to.
  test(`a first visit that signs in through a provider comes back to the market home, not to the welcome pages (${lang})`, async ({ page }) => {
    await installTopicFixture(page, { user: null, lang })
    await serveSignIn(page)
    await page.addInitScript(() => localStorage.removeItem('welcomed'))
    await page.goto('/#/pages/login/index', SETTLED)
    await expect(page.locator('.google-btn')).toBeVisible()
    expect(await welcomed(page)).toBeNull()
    const visited = addressesOf(page)
    await returnFromProvider(page, READER, '/')
    await page.waitForLoadState(SETTLED.waitUntil)
    await marketHome(page, lang)
    await expect.poll(() => welcomed(page)).toBe('1')
    expect(viaWelcome(visited)).toEqual([])
  })

  test(`a first visit to an address that names no topic ends on the market home with a notice (${lang})`, async ({ page }) => {
    await installTopicFixture(page, { user: null, lang })
    await page.addInitScript(() => localStorage.removeItem('welcomed'))
    await page.goto('/#/pages/post/index?id=not-a-topic-id')
    await expect(page).toHaveURL(/pages\/welcome\/index/)
    await page.getByRole('button', { name: say(lang, 'welcome.skip'), exact: true }).click()
    await marketHome(page, lang)
    await expect.poll(() => announced(page)).toContain(say(lang, 'navigation.returnUnavailable'))
  })
}

test('a reader who signs in from the inbox keeps the profile after a reload', async ({ page }) => {
  await installTopicFixture(page, { user: null, lang: 'en' })
  await serveSignIn(page)
  await page.addInitScript(() => localStorage.removeItem('welcomed'))
  const visited = addressesOf(page)
  await page.goto('/#/pages/messages/index', SETTLED)
  await expect(page.locator('.login-prompt .prompt-text')).toHaveText(say('en', 'msg.signIn'))
  expect(await welcomed(page)).toBeNull()
  await page.locator('.login-prompt .login-btn').click()
  await expect(page).toHaveURL(/pages\/login\/index/)
  await signInWithPassword(page)
  await expect(page).toHaveURL(/pages\/messages\/index/)
  await page.getByRole('button', { name: say('en', 'nav.profile'), exact: true }).click()
  await expect(page).toHaveURL(/pages\/profile\/index/)
  await expect(page.locator('.nickname')).toHaveText('Reader')
  // Keep the app's stored value across the reload instead of reseeding it from the fixture.
  await page.addInitScript(value => {
    if (value === null) localStorage.removeItem('welcomed')
    else localStorage.setItem('welcomed', value)
  }, await welcomed(page))
  await page.reload(SETTLED)
  await expect(page).toHaveURL(/pages\/profile\/index/)
  await expect(page.locator('.nickname')).toHaveText('Reader')
  expect(viaWelcome(visited)).toEqual([])
  expect(await welcomed(page)).toBe('1')
})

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

// D-72 item 1 f: a shared topic opens without the welcome pages, so its own header lets a signed-out
// reader change the language. Below 768px only: from there the sidebar has the button.
test.describe('a signed-out reader changes the language on the topic page', () => {
  test.use({ locale: 'en-US', viewport: { width: 390, height: 844 } })
  // A topic written in Chinese. Its body and its reply also have the English stored for them.
  const TOPIC_ZH = {
    ...TOPIC, source_lang: 'zh',
    title: '\u5bbf\u820d\u9644\u8fd1\u54ea\u91cc\u4e70\u4e66\u684c',
    content: '\u521a\u642c\u6765\uff0c\u60f3\u627e\u4e00\u5f20\u4fbf\u5b9c\u7684\u4e66\u684c\u3002',
    content_i18n: { en: 'I just moved in and am looking for a cheap desk.' },
  }
  const REPLY_ZH = { ...REPLY, content: '\u53ef\u4ee5\u770b\u770b\u4e8c\u624b\u7248\u3002', content_i18n: { en: 'Have a look at the Market tab.' } }

  async function openTopic(page: Page, reader: Parameters<typeof installTopicFixture>[1]) {
    await installTopicFixture(page, reader)
    await page.route('**/rest/v1/posts?**', serveRows(TOPIC_ZH, [TOPIC_ZH]))
    await page.route('**/rest/v1/post_comments?**', serveRows(REPLY_ZH, [REPLY_ZH]))
    await page.goto(`/#/pages/post/index?id=${TOPIC.id}`)
  }
  // The header in the reader's language, and the body and the reply as that language reads them.
  async function reads(page: Page, lang: Lang) {
    await expect(page.locator('.header-title')).toHaveText(say(lang, 'plaza.title'))
    await expect(page.locator('.content-wrap .content')).toHaveText(lang === 'zh' ? TOPIC_ZH.content : TOPIC_ZH.content_i18n.en)
    await expect(page.locator('.cs-content')).toHaveText(lang === 'zh' ? REPLY_ZH.content : REPLY_ZH.content_i18n.en)
  }
  const toggle = (page: Page) => page.locator('.header .language-choice')

  test('one tap shows the header, the body and the reply in Chinese, and a reload keeps them so', async ({ page }) => {
    // No language is saved: the browser's decides until the reader chooses one.
    await openTopic(page, { user: null, lang: null })
    await reads(page, 'en')
    const button = toggle(page).getByRole('button', { name: say('en', 'a11y.langToggle'), exact: true })
    await expect(button).toHaveText(say('en', 'lang.switch'))
    // 44px high with no padding around it, on one line with the back button and the title.
    await expect(button).toHaveCSS('height', '44px')
    await expect(toggle(page)).toHaveCSS('padding', '0px')
    const middle = async (selector: string) => {
      const box = await page.locator(selector).boundingBox()
      return box ? box.y + box.height / 2 : NaN
    }
    for (const part of ['.header .back-btn', '.header .header-title']) {
      expect(Math.abs(await middle(part) - await middle('.header .language-choice'))).toBeLessThanOrEqual(1)
    }
    await button.click()
    await reads(page, 'zh')
    await page.reload()
    await reads(page, 'zh')
  })

  test('a signed-in reader has no language button in the header', async ({ page }) => {
    await openTopic(page, {})
    await reads(page, 'en')
    await expect(toggle(page)).toHaveCount(0)
  })
})

// D-73 item 5: the other pages a shared link opens have the same button on a phone.
interface LanguagePage extends OpenedLink {
  /** The part of the page that holds the button. */
  readonly at: string
  /** What stands beside the button there. */
  readonly beside: readonly string[]
  /** Words of the page's own, in the language it shows. */
  readonly reads: (page: Page, lang: Lang) => Promise<void>
}
const LANGUAGE_BOARD = 'events-social'
const openedLink = (name: string) => FIRST_VISIT_LINKS.find(link => link.name === name)!
const LANGUAGE_PAGES: readonly LanguagePage[] = [
  {
    ...openedLink('an event'), at: '.header',
    beside: ['.header .back-btn', '.header .header-title', '.header .ed-more'],
    reads: (page, lang) => expect(page.locator('.header .header-title')).toHaveText(say(lang, 'nav.events')),
  },
  {
    ...openedLink('a seller'), at: '.header',
    beside: ['.header .back-btn', '.header .header-title'],
    reads: (page, lang) => expect(page.locator('.seller-tabs .st-label').first()).toHaveText(say(lang, 'seller.tabItems')),
  },
  {
    ...openedLink('a listing'), at: '.info-card',
    beside: ['.info-card .price-row', '.info-card .posted-at', '.info-card .title-row .title'],
    reads: (page, lang) => expect(page.locator('.info-card .tags')).toContainText(say(lang, `cat.${LISTING.category}`)),
  },
  {
    name: 'a board', path: `/pages/plaza/index?board=${LANGUAGE_BOARD}`, at: '.board-head',
    beside: ['.board-head .bh-name', '.board-head .bh-scope', '.board-head .bh-compose', '.board-head .bh-events'],
    landed: (page, lang) => expect(
      page.getByRole('heading', { level: 1, name: say(lang, `plaza.category.${LANGUAGE_BOARD}`), exact: true }),
    ).toBeVisible(),
    reads: async (page, lang) => {
      await expect(page.locator('.board-head .bh-name')).toHaveText(say(lang, `plaza.category.${LANGUAGE_BOARD}`))
      await expect(page.locator('.board-head .bh-compose')).toHaveText(say(lang, 'plaza.write'))
    },
  },
]
const languageChoice = (page: Page, shown: LanguagePage) => page.locator(`${shown.at} .language-choice`)
type Box = { readonly x: number, readonly y: number, readonly width: number, readonly height: number }
const overlaps = (a: Box, b: Box) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height
/** For its middle, then for a point near each corner: whether the element found there is this one. */
const ownsItsPoints = (target: Locator) => target.evaluate(element => {
  const { left, right, top, bottom } = element.getBoundingClientRect()
  const inset = 4
  return [
    [(left + right) / 2, (top + bottom) / 2],
    [left + inset, top + inset], [right - inset, top + inset], [left + inset, bottom - inset], [right - inset, bottom - inset],
  ].map(([x, y]) => element.contains(document.elementFromPoint(x, y)))
})

test.describe('a signed-out reader changes the language where a shared link leads', () => {
  test.use({ locale: 'en-US' })
  for (const width of [390, 360]) {
    for (const shown of LANGUAGE_PAGES) {
      test(`on ${shown.name} at ${width}px one tap shows the page in Chinese, and a reload keeps it so`, async ({ page }) => {
        await page.setViewportSize({ width, height: 844 })
        // No language is saved: the browser's decides until the reader chooses one.
        await install(page, shown, null)
        await page.goto(`/#${shown.path}`)
        await shown.landed(page, 'en')
        await shown.reads(page, 'en')
        const button = languageChoice(page, shown).getByRole('button', { name: say('en', 'a11y.langToggle'), exact: true })
        await expect(button).toBeVisible()
        await expect(button).toHaveCSS('height', '44px')
        // Nothing lies over it, and it lies over none of its neighbours.
        expect(await ownsItsPoints(languageChoice(page, shown))).toEqual([true, true, true, true, true])
        const box = (await button.boundingBox())!
        expect(box.x).toBeGreaterThanOrEqual(0)
        expect(box.x + box.width).toBeLessThanOrEqual(width)
        for (const part of shown.beside) {
          const other = page.locator(part)
          await expect(other).toBeVisible()
          expect(overlaps(box, (await other.boundingBox())!), part).toBe(false)
        }
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
        await button.click()
        await shown.reads(page, 'zh')
        await page.reload()
        await shown.landed(page, 'zh')
        await shown.reads(page, 'zh')
      })
    }
  }

  // The top bar of a board and of all discussions keeps its icons in the window; the region label gives way.
  for (const width of [360, 375, 390]) {
    for (const link of LINKS.filter(link => link.path.startsWith('/pages/plaza/'))) {
      test(`on ${link.name} in English at ${width}px the whole bell is in the window`, async ({ page }) => {
        await page.setViewportSize({ width, height: 844 })
        await install(page, link, null)
        await page.goto(`/#${link.path}`)
        await link.landed(page, 'en')
        const bell = page.locator('.cx-m').getByRole('button', { name: say('en', 'notif.title'), exact: true })
        await expect(bell).toBeVisible()
        const box = (await bell.boundingBox())!
        expect(box.x).toBeGreaterThanOrEqual(0)
        expect(box.x + box.width).toBeLessThanOrEqual(width)
        expect((await ownsItsPoints(bell))[0]).toBe(true)
      })
    }
  }

  for (const shown of LANGUAGE_PAGES) {
    test(`a signed-in reader of ${shown.name} has no language button there`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 })
      await install(page, shown, null, true)
      await page.goto(`/#${shown.path}`)
      await shown.landed(page, 'en')
      await shown.reads(page, 'en')
      // Sign-in has settled: the sidebar of every one of these pages names the fixtures' reader once
      // the profile is in, and the page counts the reader as signed in from then on.
      await expect(page.locator('.app-sidebar .asb-me-nm')).toHaveText('Reader')
      await expect(languageChoice(page, shown)).toHaveCount(0)
    })
  }
})

test.describe('from 768px the pages a shared link leads to leave the language to the sidebar', () => {
  test.use({ locale: 'en-US', viewport: { width: 1280, height: 800 }, screen: { width: 1280, height: 800 }, isMobile: false, deviceScaleFactor: 1 })
  for (const shown of LANGUAGE_PAGES) {
    test(`${shown.name} at 1280px has no language button there`, async ({ page }) => {
      await install(page, shown, null)
      await page.goto(`/#${shown.path}`)
      await shown.landed(page, 'en')
      await shown.reads(page, 'en')
      // The page has a button for this signed-out reader, and from 768px it is not shown.
      await expect(languageChoice(page, shown)).toHaveCount(1)
      await expect(languageChoice(page, shown)).toHaveCSS('display', 'none')
    })
  }
})

// A price for the whole term with its negotiable mark leaves the least room beside the button.
const TERM_LISTING = {
  ...LISTING, title: 'Room for the spring term', category: 'housing', price: 850, negotiable: true,
  listing_details: { kind: 'housing', available_from: '2027-01-15', available_to: '2027-05-15', price_unit: 'total', room_type: 'private' },
}
const termListing: LanguagePage = {
  ...openedLink('a listing'),
  serve: page => page.route('**/rest/v1/items?**', serveRows(TERM_LISTING, [])),
  landed: page => expect(page.getByRole('heading', { level: 1, name: TERM_LISTING.title, exact: true })).toBeVisible(),
  at: '.info-card', beside: [], reads: async () => {},
}
/** How many lines the text of an element takes, or the first `part` of that text. */
const linesOf = (target: Locator, part?: string) => target.evaluate((element, part) => {
  const tops: number[] = []
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = node.textContent || ''
    const start = part ? text.indexOf(part) : 0
    if (start < 0 || !text.trim()) continue
    const range = document.createRange()
    range.setStart(node, start)
    range.setEnd(node, part ? start + part.length : text.length)
    for (const rect of range.getClientRects()) if (rect.width > 0) tops.push(rect.top)
  }
  // Glyphs of two scripts on one line can start a pixel or two apart.
  tops.sort((a, b) => a - b)
  return tops.filter((top, index) => index === 0 || top - tops[index - 1] > 8).length
}, part)

test.describe('a price for the whole term keeps its mark and the language button in place', () => {
  for (const lang of ['zh', 'en'] as const) {
    for (const width of [320, 375, 390]) {
      test(`in ${lang} at ${width}px the price row leaves the button where it is`, async ({ page }) => {
        await page.setViewportSize({ width, height: 844 })
        await install(page, termListing, lang)
        await page.goto(`/#${termListing.path}`)
        await termListing.landed(page, lang)
        const price = page.locator('.info-card .price')
        const mark = page.locator('.info-card .obo')
        const choice = languageChoice(page, termListing)
        await expect(mark).toHaveText(say(lang, 'publish.obo'))
        await expect(choice.getByRole('button')).toHaveCSS('height', '44px')

        // The mark is one line high, and may stand on a row of its own.
        expect(await linesOf(mark)).toBe(1)
        // The price breaks only where it does not fit beside the button, and never inside the number.
        const number = /\$[\d,]+/.exec((await price.textContent()) || '')![0]
        expect(await linesOf(price, number)).toBe(1)
        if (lang === 'en' || width >= 375) expect(await linesOf(price)).toBe(1)

        // The button stands at the top right of the card's first row.
        const top = (await page.locator('.info-card .info-top').boundingBox())!
        const button = (await choice.boundingBox())!
        expect(Math.abs(button.x + button.width - (top.x + top.width))).toBeLessThanOrEqual(1)
        expect(Math.abs(button.y - (top.y - 4))).toBeLessThanOrEqual(1)

        // Nothing overlaps, and nothing leaves the window.
        const parts = ['.info-card .price', '.info-card .obo', '.info-card .posted-at', '.info-card .title-row .title']
        const boxes = [button, ...await Promise.all(parts.map(async part => (await page.locator(part).boundingBox())!))]
        const names = ['button', ...parts]
        boxes.forEach((box, i) => {
          expect(box.x, names[i]).toBeGreaterThanOrEqual(0)
          expect(box.x + box.width, names[i]).toBeLessThanOrEqual(width)
          boxes.slice(i + 1).forEach((other, j) => expect(overlaps(box, other), `${names[i]} / ${names[i + j + 1]}`).toBe(false))
        })
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
      })
    }
  }
})

test.describe('the language button of the event page stays where it is while the event loads', () => {
  test.use({ locale: 'en-US' })
  test('at 390px the button stands in the same place before and after the event has come', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    const shown = LANGUAGE_PAGES.find(entry => entry.name === 'an event')!
    await install(page, shown, null)
    let release!: () => void
    const held = new Promise<void>(resolve => { release = resolve })
    await page.route('**/rest/v1/rpc/list_community_events', async route => { await held; await route.fallback() })
    const asked = page.waitForRequest('**/rest/v1/rpc/list_community_events')
    await page.goto(`/#${shown.path}`)
    await asked
    const button = languageChoice(page, shown).getByRole('button', { name: say('en', 'a11y.langToggle'), exact: true })
    await expect(button).toBeVisible()
    await expect(page.locator('.ed-state[aria-busy="true"]')).toBeVisible()
    const before = (await button.boundingBox())!

    release()
    await shown.landed(page, 'en')
    await expect(page.locator('.header .ed-more')).toBeVisible()
    expect((await button.boundingBox())!).toEqual(before)
    // A tap where the button stood is a tap on the button, not on the menu.
    await page.mouse.click(before.x + before.width / 2, before.y + before.height / 2)
    await shown.reads(page, 'zh')
  })
})
