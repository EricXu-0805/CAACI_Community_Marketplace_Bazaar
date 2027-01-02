import { test, expect, type Page } from '@playwright/test'
import { supabaseRefForBuild } from './supabase-ref'
import { visualAudit } from './visual-audit'
import { CURRENT_CONSENT_VERSION } from '../src/legal'
import { readPosts, searchesPosts, withSearch } from './posts-table.mjs'
import zh from '../src/composables/i18n/messages/zh'
import en from '../src/composables/i18n/messages/en'

/*
 * HOME.5 (SPEC 6.1, 6.2, 7): a board page opens with its name, what belongs
 * there and a way to start a topic there, and the board page and "all
 * discussions" each say something definite while loading, when a read fails,
 * when there is nothing, and when a search finds nothing.
 */

const REF = supabaseRefForBuild()
const SHOTS = 'test-results/visual/HOME.5'
const MINUTE = 60_000, HOUR = 60 * MINUTE
const ago = (ms: number) => new Date(Date.now() - ms).toISOString()
const uuid = (prefix: string, n: number) => `${prefix}-0000-4000-8000-${String(n).padStart(12, '0')}`

test.beforeEach(async ({ page }) => {
  await page.routeWebSocket(/\.supabase\.co(?:[:/]|$)/, socket => socket.close())
})

const AUTHOR = { id: uuid('10000000', 2), nickname: 'Kevin Z.', avatar_url: null, is_illini_verified: false, uid: null }
type Row = Record<string, unknown> & { id: string; category: string | null; title: string | null }
const topic = (n: number, category: string, title: string, fields: Record<string, unknown> = {}): Row => {
  const posted = ago(n * 7 * MINUTE + HOUR)
  return {
    id: uuid('30000000', n), user_id: AUTHOR.id, title, category, content: '想听听大家的经验，先谢谢了。',
    images: [], image_dimensions: [], content_i18n: null, source_lang: 'zh', is_official: false, is_pinned: false,
    like_count: 0, comment_count: n % 4, status: 'active', created_at: posted, updated_at: ago(HOUR),
    // P3.1: last active when it was posted, and answered once somebody other than its author replied.
    last_activity_at: posted, answered_at: n % 4 ? posted : null, is_featured: false, locked_at: null,
    profile: AUTHOR, post_items: [], ...fields,
  }
}
const SETTLING = [
  '刚到香槟还没有 SSN，哪家银行能先开户？', 'Green Street 附近一居室月租 1200 美元算贵吗？',
  '伊利诺伊驾照笔试能选中文吗？在 Champaign 哪里考？', '两室公寓冬天暖气费一个月大概多少', 'MTD 22 路晚上 10 点以后还有车吗',
].map((title, i) => topic(i + 1, 'settling-market', title))
const BUDDIES = ['这周六去芝加哥中国城，有人一起拼车吗？', '找周末一起去 ARC 打羽毛球的搭子'].map((title, i) => topic(20 + i, 'events-social', title))
const MANY = Array.from({ length: 45 }, (_, i) => topic(100 + i, 'campus-life', `第 ${i + 1} 个话题：期末周怎么安排复习`))
// Someone the reader does not follow.
const STRANGER = { ...AUTHOR, id: uuid('10000000', 7), nickname: 'yuki_uiuc' }
const STRANGERS = ['CS 225 和 MATH 241 放同一学期会不会太累？', '附近有能订中式生日蛋糕的店吗？']
  .map((title, i) => topic(40 + i, i ? 'local-deals' : 'campus-life', title, { user_id: STRANGER.id, profile: STRANGER }))

interface Feed {
  rows: Row[]
  /** Reads that start at or past this row of the list answer 500. */
  failFrom: number
  /** Resolves when the first page may be answered. */
  hold: Promise<void> | null
  requests: number[]
  /** What the searches asked for; the reads of the lists stay in `requests`. */
  searches: URL[]
  /** Who the signed-in reader follows; null makes that read fail. */
  follows: string[] | null
  /** The user_id filter of each posts read, '' when it had none. */
  authors: string[]
  /** Whom the signed-in reader has blocked. */
  blocked?: string[]
}
const feed = (rows: Row[]): Feed => ({ rows, failFrom: Infinity, hold: null, requests: [], searches: [], follows: [], authors: [] })

async function serve(page: Page, state: Feed, profile?: Record<string, unknown>) {
  await page.route(url => url.pathname.startsWith('/api/'), route => route.fulfill({
    contentType: 'application/json', body: JSON.stringify({ flagged: false, categories: [] }),
  }))
  await page.route('**/*.supabase.co/**', async route => {
    const request = route.request(), url = new URL(request.url())
    const json = (body: unknown) => route.fulfill({ contentType: 'application/json', headers: { 'content-range': '0-0/0' }, body: JSON.stringify(body) })
    if (searchesPosts(url.href)) {
      state.searches.push(url)
      return json(readPosts(state.rows.map(row => ({ region: 'cu', ...row })), url.href))
    }
    if (url.pathname.endsWith('/rest/v1/posts')) {
      const limit = Number(url.searchParams.get('limit') || 20)
      const category = url.searchParams.get('category')?.replace(/^eq\./, '')
      const filter = url.searchParams.get('user_id') || ''
      const authors = /^in\.\((.*)\)$/.exec(filter)?.[1].split(',')
      const unanswered = url.searchParams.get('answered_at') === 'is.null'
      const rows = state.rows.filter(row => (!category || row.category === category)
        && (!authors || authors.includes(String(row.user_id))) && (!unanswered || row.answered_at === null))
      // From P3.4 a list names the row its next page starts after; 热门 still sends an offset.
      // The fixture rows are already newest first, so either one is a position in them.
      const after = /\.lt\.[^,]+,and\(\w+\.eq\.[^,]+,id\.lt\.([^)]+)\)/.exec(url.searchParams.get('or') || '')
      const offset = after ? rows.findIndex(row => row.id === after[1]) + 1 : Number(url.searchParams.get('offset') || 0)
      state.requests.push(offset)
      if (state.hold) await state.hold
      if (offset >= state.failFrom) return route.fulfill({ status: 500, contentType: 'application/json', body: '{"message":"boom"}' })
      state.authors.push(filter)
      return json(rows.slice(offset, offset + limit))
    }
    if (url.pathname.endsWith('/rest/v1/follows')) {
      if (!state.follows) return route.fulfill({ status: 500, contentType: 'application/json', body: '{"message":"boom"}' })
      return json(state.follows.map(followee_id => ({ followee_id })))
    }
    if (url.pathname.endsWith('/rest/v1/blocks')) return json((state.blocked || []).map(blocked_id => ({ blocked_id })))
    return json(url.pathname.endsWith('/rest/v1/rpc/get_my_profile') && profile ? profile : [])
  })
}

const UID = '11111111-1111-4111-8111-111111111111'
const PROFILE = {
  id: UID, nickname: 'Test User', avatar_url: null, tos_version: CURRENT_CONSENT_VERSION,
  suspension_level: 0, suspended_until: null, is_illini_verified: true, bio: 'hi', location: 'UIUC',
}
async function signIn(page: Page) {
  await page.addInitScript(([ref, uid]) => {
    const generation = 'community-board-generation-0001'
    localStorage.setItem(`sb-${ref}-auth-token`, JSON.stringify({
      tag: 'caaci-auth-value-v2', generation,
      value: JSON.stringify({
        access_token: 'stub', token_type: 'bearer', expires_in: 3600,
        expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: 'r',
        user: { id: uid, email: 'a@illinois.edu', aud: 'authenticated', role: 'authenticated' },
      }),
    }))
    localStorage.setItem(`sb-${ref}-auth-token-auth-boundary-v2`, JSON.stringify({ v: 2, mode: 'allowed', generation }))
  }, [REF, UID] as const)
}

async function open(page: Page, path: string, state: Feed, options: { theme?: 'light' | 'dark'; signedIn?: boolean; lang?: 'zh' | 'en' } = {}) {
  await page.addInitScript(([theme, lang]) => {
    localStorage.setItem('welcomed', '1')
    localStorage.setItem('lang', lang)
    localStorage.setItem('theme_pref', theme)
  }, [options.theme || 'light', options.lang || 'zh'] as const)
  await page.emulateMedia({ colorScheme: options.theme || 'light' })
  if (options.signedIn) await signIn(page)
  await serve(page, state, options.signedIn ? PROFILE : undefined)
  await page.goto(`/#/pages/plaza/index${path}`, { waitUntil: 'domcontentloaded' })
}

// uni's <scroll-view> scrolls on an inner element; reaching its end asks for the next page.
const scrollFeedToEnd = (page: Page) => page.locator('#plaza-feed-panel').evaluate(root => {
  const scroller = [root, ...root.querySelectorAll('*')].find(el =>
    /(auto|scroll)/.test(getComputedStyle(el).overflowY) && el.scrollHeight > el.clientHeight + 4)
  if (scroller) scroller.scrollTop = scroller.scrollHeight
})
const tabs = (page: Page) => page.locator('.feed-tabs [role="tab"]')
const composerBoard = (page: Page, name: string) => page.locator('.composer-fullpage').getByRole('button', { name, exact: true })

const PHONE = { width: 390, height: 844, scale: 2, mobile: true }
const DESKTOP = { width: 1280, height: 800, scale: 1, mobile: false }

for (const size of [PHONE, DESKTOP]) {
  test.describe(`board page and all discussions at ${size.width}px`, () => {
    // uni-h5 reads the window width from the screen, so both have to move.
    test.use({
      viewport: { width: size.width, height: size.height },
      screen: { width: size.width, height: size.height },
      deviceScaleFactor: size.scale, isMobile: size.mobile, hasTouch: size.mobile,
    })

    test('① a board page: its name, what belongs there, and 发话题 with the board chosen', async ({ page }) => {
      await open(page, '?board=settling-market', feed([...SETTLING, ...BUDDIES]), { signedIn: true })
      const head = page.locator('.board-head')
      await expect(head.getByRole('heading', { level: 1 })).toHaveText('落脚香槟')
      await expect(head.locator('.bh-name')).toHaveCSS('font-weight', '600')
      await expect(head.locator('.bh-scope')).toHaveText('租房、银行卡、驾照、公交。买卖东西请去「二手」。')
      await expect(head.locator('.bh-scope')).toHaveCSS('font-size', '13px')
      // Only this board's topics, and with three or more of them no filler.
      await expect(page.locator('.topic-row')).toHaveCount(5)
      await expect(page.locator('.board-fill')).toHaveCount(0)
      // Inside a board the rows do not repeat its name.
      await expect(page.locator('.topic-row').first().locator('.tr-meta-item').first()).toHaveText('Kevin Z.')

      await head.getByRole('button', { name: '发话题', exact: true }).click()
      await expect(composerBoard(page, '落脚香槟')).toHaveAttribute('aria-pressed', 'true')
      await expect(composerBoard(page, '校园日常')).toHaveAttribute('aria-pressed', 'false')
    })

    if (size.mobile) for (const [lang, words] of [['zh', zh], ['en', en]] as const) {
      test(`the buddy board says where a ride with a date and seats belongs, shown whole (${lang})`, async ({ page }) => {
        await open(page, '?board=events-social', feed([...SETTLING, ...BUDDIES]), { signedIn: true, lang })
        const scope = page.locator('.board-head .bh-scope')
        await expect(scope).toHaveText(words['plaza.boardScope.events-social'])
        // It names the place a ride goes by the words the app shows for it: the Market tab and its Rideshare category.
        await expect(scope).toContainText(words['home.navMarket'])
        await expect(scope).toContainText(words['cat.rideshare'])
        // Shown whole: not cut and inside the window. How many lines it takes depends on the fonts of the machine.
        const shown = await scope.evaluate(el => {
          const box = el.getBoundingClientRect()
          return { cut: el.scrollHeight > el.clientHeight + 1, inWindow: box.left >= 0 && box.right <= window.innerWidth }
        })
        expect(shown).toEqual({ cut: false, inWindow: true })
      })
    }

    test('① fewer than three topics: the filler follows the list and starts a topic in this board', async ({ page }) => {
      await open(page, '?board=events-social', feed([...SETTLING, ...BUDDIES]), { signedIn: true })
      await expect(page.locator('.topic-row')).toHaveCount(2)
      const filler = page.locator('.board-fill')
      await expect(filler).toHaveText('\u9002\u5408\u5728\u8fd9\u91cc\u95ee\uff1a\u62fc\u8f66\u3001\u996d\u642d\u5b50\u3001\u4e00\u8d77\u81ea\u4e60 \u53d1\u8bdd\u9898 \u203a')
      const [last, fill] = await Promise.all([page.locator('.topic-row').last().boundingBox(), filler.boundingBox()])
      expect(fill!.y).toBeGreaterThanOrEqual(last!.y + last!.height - 1)
      await filler.click()
      await expect(composerBoard(page, '找搭子')).toHaveAttribute('aria-pressed', 'true')
    })

    test('② all discussions has 最新回复｜新发布｜待回答｜热门｜关注的人; a board page has no 关注的人', async ({ page }) => {
      await open(page, '?view=all', feed([...SETTLING, ...BUDDIES]))
      await expect(tabs(page)).toHaveText(['最新回复', '新发布', '待回答', '热门', '关注的人'])
      await expect(tabs(page).first()).toHaveAttribute('aria-selected', 'true')
      await expect(page.locator('.topic-row')).toHaveCount(7)
      for (const label of await tabs(page).locator('.ft-label').all()) await expect(label).toHaveCSS('font-size', '14px')
      // Arrow keys still walk the tabs in the order shown.
      await tabs(page).first().focus()
      await page.keyboard.press('ArrowRight')
      await expect(tabs(page).nth(1)).toHaveAttribute('aria-selected', 'true')
      await page.keyboard.press('End')
      await expect(tabs(page).nth(4)).toHaveAttribute('aria-selected', 'true')
      // Nobody is signed in: the tab can only ask for that, and there is nothing to filter.
      const signIn = page.locator('#plaza-feed-panel .empty')
      await expect(signIn.locator('.empty-text')).toHaveText('登录后能看到你关注的人发的内容')
      await expect(signIn.getByRole('button', { name: '登录', exact: true })).toBeVisible()
      await expect(page.locator('.topic-row')).toHaveCount(0)
      await expect(page.locator('.board-filters')).toHaveCount(0)

      await page.goto('/#/pages/plaza/index?board=settling-market')
      await page.reload()
      await expect(tabs(page)).toHaveText(['最新回复', '新发布', '待回答', '热门'])
      await expect(tabs(page).first()).toHaveAttribute('aria-selected', 'true')
    })

    test('② 关注的人 lists what the people the reader follows have posted, and a board narrows it', async ({ page }) => {
      const state = feed([...SETTLING, ...BUDDIES, ...STRANGERS])
      state.follows = [AUTHOR.id]
      await open(page, '?view=all', state, { signedIn: true })
      await expect(page.locator('.topic-row')).toHaveCount(9)
      await tabs(page).nth(4).click()
      await expect(page.locator('.topic-row')).toHaveCount(7)
      expect(state.authors.at(-1)).toBe(`in.(${AUTHOR.id})`)
      await expect(page.locator('.topic-row .tr-author')).toHaveText(Array(7).fill('Kevin Z.'))
      // SPEC 6.2: the tab combines with the board filter.
      await page.locator('.board-filters').getByRole('button', { name: '找搭子', exact: true }).click()
      await expect(page.locator('.topic-row')).toHaveCount(2)
      expect(state.authors.at(-1)).toBe(`in.(${AUTHOR.id})`)
      // Back on 最新回复 the same board shows everyone again.
      await tabs(page).first().click()
      await expect.poll(() => state.authors.at(-1)).toBe('')
      await expect(page.locator('.topic-row')).toHaveCount(2)
    })

    test('② a search runs over everyone: it leaves 关注的人, and opening 关注的人 ends the search', async ({ page }) => {
      const state = feed([...SETTLING, ...STRANGERS])
      state.follows = [AUTHOR.id]
      await open(page, '?view=all', state, { signedIn: true })
      await expect(page.locator('.topic-row')).toHaveCount(7)
      await tabs(page).nth(4).click()
      await expect(page.locator('.topic-row')).toHaveCount(5)
      const field = page.locator(size.mobile ? '.sb-input input' : '.cx-search input')
      await withSearch(page)
      await field.fill('二手冰箱')
      // A search does not narrow by author, so the result is shown under the first tab.
      await expect(page.locator('#plaza-feed-panel .empty .empty-text')).toHaveText('没找到和「二手冰箱」有关的话题')
      await expect(tabs(page).first()).toHaveAttribute('aria-selected', 'true')
      expect(state.searches.length).toBeGreaterThan(0)
      expect(state.searches.filter(url => url.searchParams.has('user_id'))).toEqual([])
      await tabs(page).nth(4).click()
      await expect(field).toHaveValue('')
      await expect(page.locator('.topic-row')).toHaveCount(5)
      expect(state.authors.at(-1)).toBe(`in.(${AUTHOR.id})`)
    })

    test('② 关注的人 with nobody followed having posted says only that, and asks for nobody\'s posts', async ({ page }) => {
      const state = feed([...SETTLING, ...STRANGERS])
      await open(page, '?view=all', state, { signedIn: true })
      await expect(page.locator('.topic-row')).toHaveCount(7)
      const reads = state.requests.length
      await tabs(page).nth(4).click()
      const empty = page.locator('#plaza-feed-panel .empty')
      await expect(empty.locator('.empty-text')).toHaveText('你关注的人还没有发帖')
      await expect(empty.getByRole('button')).toHaveCount(0)
      await expect(page.locator('.topic-row')).toHaveCount(0)
      expect(state.requests.length, 'following nobody is not a read of everyone').toBe(reads)

      // Following only someone who has not posted is the same sentence, from a read that found nothing.
      state.follows = [uuid('10000000', 9)]
      await tabs(page).first().click()
      await expect(page.locator('.topic-row')).toHaveCount(7)
      await page.reload()
      await expect(page.locator('.topic-row')).toHaveCount(7)
      await tabs(page).nth(4).click()
      await expect(empty.locator('.empty-text')).toHaveText('你关注的人还没有发帖')
      expect(state.authors.at(-1)).toBe(`in.(${uuid('10000000', 9)})`)
    })

    test('② 关注的人 when who is followed cannot be read: a failed load, and 重试 recovers', async ({ page }) => {
      const state = feed([...SETTLING, ...STRANGERS])
      state.follows = null
      await open(page, '?view=all', state, { signedIn: true })
      await expect(page.locator('.topic-row')).toHaveCount(7)
      await tabs(page).nth(4).click()
      const failure = page.locator('#plaza-feed-panel').getByRole('alert')
      await expect(failure.locator('.empty-text')).toHaveText('没加载出来，检查网络后再试')
      await expect(page.getByText('你关注的人还没有发帖')).toHaveCount(0)
      await expect(page.locator('.topic-row')).toHaveCount(0)
      state.follows = [AUTHOR.id]
      await failure.getByRole('button', { name: '重试', exact: true }).click()
      await expect(page.locator('.topic-row')).toHaveCount(5)
      expect(state.authors.at(-1)).toBe(`in.(${AUTHOR.id})`)
    })

    test('③ loading: three skeleton rows and no words', async ({ page }) => {
      const state = feed(SETTLING)
      let release!: () => void
      state.hold = new Promise<void>(resolve => { release = resolve })
      await open(page, '?view=all', state)
      await expect(page.locator('.post-skel')).toHaveCount(3)
      expect((await page.locator('.post-skel-list').innerText()).trim()).toBe('')
      await expect(page.locator('#plaza-feed-panel .empty')).toHaveCount(0)
      release()
      await expect(page.locator('.topic-row')).toHaveCount(5)
      await expect(page.locator('.post-skel')).toHaveCount(0)
    })

    test('③ the first load fails: the message and 重试, which loads the list', async ({ page }) => {
      const state = feed(SETTLING)
      state.failFrom = 0
      await open(page, '?board=settling-market', state)
      const failure = page.locator('#plaza-feed-panel').getByRole('alert')
      await expect(failure.locator('.empty-text')).toHaveText('没加载出来，检查网络后再试')
      await expect(page.locator('.topic-row')).toHaveCount(0)
      // A failed read is not an empty board.
      await expect(page.getByText('这个板块还没有话题。')).toHaveCount(0)
      await expect(page.locator('.board-fill')).toHaveCount(0)
      state.failFrom = Infinity
      await failure.getByRole('button', { name: '重试', exact: true }).click()
      await expect(page.locator('.topic-row')).toHaveCount(5)
      await expect(page.locator('#plaza-feed-panel').getByRole('alert')).toHaveCount(0)
    })

    test('③ a later page fails: the rows stay and the line under them retries', async ({ page }) => {
      const state = feed(MANY)
      state.failFrom = 20
      await open(page, '?view=all', state)
      await expect(page.locator('.topic-row')).toHaveCount(20)
      await expect.poll(async () => {
        await scrollFeedToEnd(page)
        return state.requests.filter(offset => offset === 20).length
      }, { timeout: 15_000 }).toBeGreaterThan(0)
      const retry = page.locator('#plaza-feed-panel').getByRole('alert').getByRole('button', { name: '加载失败，点这里重试', exact: true })
      await expect(retry).toBeVisible()
      await expect(page.locator('.topic-row')).toHaveCount(20)
      await expect(page.getByText('没加载出来，检查网络后再试')).toHaveCount(0)
      const [lastRow, line] = await Promise.all([page.locator('.topic-row').last().boundingBox(), retry.boundingBox()])
      expect(line!.y).toBeGreaterThanOrEqual(lastRow!.y + lastRow!.height - 1)

      state.failFrom = Infinity
      await retry.click()
      await expect(page.locator('.topic-row')).toHaveCount(40)
      await expect(page.locator('#plaza-feed-panel').getByRole('alert')).toHaveCount(0)
    })

    test('③ nothing yet: the example question and 发话题; an empty board adds its filler', async ({ page }) => {
      await open(page, '?view=all', feed([]), { signedIn: true })
      const empty = page.locator('#plaza-feed-panel .empty')
      await expect(empty.locator('.empty-text')).toHaveText('还没有话题。可以问一个具体的问题，比如：Urbana 哪里能买到便宜的书桌？')
      await expect(empty).not.toHaveAttribute('role', 'alert')
      await empty.getByRole('button', { name: '发话题', exact: true }).click()
      await expect(page.locator('.composer-fullpage .topic-title-input')).toBeVisible()
      await page.locator('.comp-cancel').click()

      await page.goto('/#/pages/plaza/index?board=local-deals')
      await page.reload()
      const board = page.locator('#plaza-feed-panel .empty')
      await expect(board.locator('.empty-text')).toHaveText('这个板块还没有话题。')
      await expect(board.locator('.board-fill')).toHaveText('\u9002\u5408\u5728\u8fd9\u91cc\u95ee\uff1a\u706b\u9505\u3001\u8d85\u5e02\u3001\u751f\u65e5\u86cb\u7cd5 \u53d1\u8bdd\u9898 \u203a')
      await board.getByRole('button', { name: '发话题', exact: true }).click()
      await expect(composerBoard(page, '吃喝好店')).toHaveAttribute('aria-pressed', 'true')
    })

    test('③ a search that finds nothing offers to ask it, with the words already in the title', async ({ page }) => {
      const state = feed(SETTLING)
      await open(page, '?view=all', state, { signedIn: true })
      await expect(page.locator('.topic-row')).toHaveCount(5)
      const field = page.locator(size.mobile ? '.sb-input input' : '.cx-search input')
      await withSearch(page)
      await field.fill('二手冰箱')
      // The field reaches the model behind a throttle; the result line is drawn from the model.
      const empty = page.locator('#plaza-feed-panel .empty')
      await expect(empty.locator('.empty-text')).toHaveText('没找到和「二手冰箱」有关的话题')
      expect(state.searches.map(url => url.searchParams.get('region'))).toContain('eq.cu')
      expect(state.searches.filter(url => url.searchParams.get('region') !== 'eq.cu')).toEqual([])
      await empty.getByRole('button', { name: '发话题', exact: true }).click()
      await expect(page.locator('.topic-title-input input')).toHaveValue('二手冰箱')
    })

    for (const theme of ['light', 'dark'] as const) {
      test(`${theme}: a board page and all discussions pass the visual audit`, async ({ page }) => {
        await open(page, '?board=settling-market', feed([...SETTLING, ...BUDDIES]), { theme })
        await expect(page.locator('.topic-row')).toHaveCount(5)
        await page.evaluate(() => document.fonts.ready)
        const name = `board-${size.width}-${theme}-zh`
        await page.screenshot({ path: `${SHOTS}/${name}.png`, animations: 'disabled' })
        const board = await visualAudit(page, `HOME.5 ${name}`, { include: '.page', exclude: ['.tabbar'] })

        await page.goto('/#/pages/plaza/index?view=all')
        await page.reload()
        await expect(page.locator('.topic-row')).toHaveCount(7)
        await page.screenshot({ path: `${SHOTS}/all-${size.width}-${theme}-zh.png`, animations: 'disabled' })
        const all = await visualAudit(page, `HOME.5 all-${size.width}-${theme}-zh`, { include: '.page', exclude: ['.tabbar'] })

        for (const audit of [board, all]) {
          expect(audit.small, 'text under 12px').toEqual([])
          expect(audit.contrast, 'contrast').toEqual([])
          if (audit.axe) expect(audit.axe, 'axe color-contrast').toEqual([])
          expect(audit.overflow, 'horizontal overflow').toBe(0)
        }
      })
    }
  })
}

// Whether the rows reach past the bottom of the list's window, measured as the page does before it asks for more.
const feedFilled = (page: Page) => page.locator('#plaza-feed-panel').evaluate(root =>
  root.querySelector('.posts')!.getBoundingClientRect().bottom > root.getBoundingClientRect().bottom + 50)

// The page looks at the end of the list 250 ms after each page has arrived (loadAtEnd). With the clock installed
// before the page opens, listSettled runs that look at once and waits until what it asked for has been answered.
// A read of the list waits for the auth client's lock before it is sent, so a lock held or waited for counts too.
async function watchListReads(page: Page) {
  await page.clock.install()
  await page.addInitScript(() => {
    const host = window as unknown as { __listReads: number }
    const send = window.fetch
    host.__listReads = 0
    window.fetch = (input, init) => {
      if (!String(input instanceof Request ? input.url : input).includes('/rest/v1/posts?')) return send.call(window, input, init)
      host.__listReads += 1
      return send.call(window, input, init).finally(() => { host.__listReads -= 1 })
    }
  })
}
async function listSettled(page: Page) {
  await page.clock.runFor(300)
  await expect.poll(() => page.evaluate(async () => {
    const { held = [], pending = [] } = await navigator.locks.query()
    return held.length + pending.length + (window as unknown as { __listReads: number }).__listReads
  })).toBe(0)
}

test.describe('a first page that does not fill a tall window', () => {
  test.use({
    viewport: { width: 1280, height: 2400 }, screen: { width: 1280, height: 2400 },
    deviceScaleFactor: 1, isMobile: false, hasTouch: false,
  })

  test('the list reads on until the window is full, and a scroll reads the rest', async ({ page }) => {
    const state = feed(MANY)
    // A read past the second page would fail and leave the rows as they are: only the reads show it.
    state.failFrom = 40
    await watchListReads(page)
    await open(page, '?view=all', state)
    await expect(page.locator('.topic-row')).toHaveCount(40)
    expect(await feedFilled(page)).toBe(true)
    await listSettled(page)
    expect(state.requests).toEqual([0, 20])
    state.failFrom = Infinity
    await expect.poll(async () => {
      await scrollFeedToEnd(page)
      return page.locator('.topic-row').count()
    }, { timeout: 15_000 }).toBe(45)
    expect(state.requests).toEqual([0, 20, 40])
  })

  test('a first page only by someone the reader blocked goes on to the topics of the next', async ({ page }) => {
    // Newer than every topic of MANY, so they are the whole first page; MANY then fills the window with more to come.
    const hidden = Array.from({ length: 20 }, (_, i) => topic(50 + i, 'campus-life', `Topic ${i + 1}`, { user_id: STRANGER.id, profile: STRANGER }))
    const state = feed([...hidden, ...MANY])
    state.blocked = [STRANGER.id]
    state.failFrom = 60
    await watchListReads(page)
    await open(page, '?view=all', state, { signedIn: true })
    await expect(page.locator('.topic-row')).toHaveCount(40)
    await expect(page.locator('.topic-row .tr-author')).toHaveText(Array(40).fill(AUTHOR.nickname))
    await listSettled(page)
    expect(state.requests).toEqual([0, 20, 40])
  })
})

test.describe('a first page that fills the phone window', () => {
  test.use({
    viewport: { width: PHONE.width, height: PHONE.height }, screen: { width: PHONE.width, height: PHONE.height },
    deviceScaleFactor: PHONE.scale, isMobile: PHONE.mobile, hasTouch: PHONE.mobile,
  })

  test('control: the list reads one page', async ({ page }) => {
    const state = feed(MANY)
    state.failFrom = 20
    await watchListReads(page)
    await open(page, '?view=all', state)
    await expect(page.locator('.topic-row')).toHaveCount(20)
    expect(await feedFilled(page)).toBe(true)
    await listSettled(page)
    expect(state.requests).toEqual([0])
  })
})

// D-78 item 26 b: without a scroll the list reads at most ten pages in a row, the first one counted.
test.describe('a list whose pages never fill a tall window', () => {
  test.use({
    viewport: { width: 1280, height: 2400 }, screen: { width: 1280, height: 2400 },
    deviceScaleFactor: 1, isMobile: false, hasTouch: false,
  })

  test('it stops after ten pages, and a scroll reads on', async ({ page }) => {
    // Fifteen pages, each with two topics the reader sees and the rest by someone the reader blocked.
    const rows = Array.from({ length: 300 }, (_, i) => topic(200 + i, 'campus-life', `Topic ${i + 1}`,
      i % 20 < 2 ? {} : { user_id: STRANGER.id, profile: STRANGER }))
    const state = feed(rows)
    state.blocked = [STRANGER.id]
    await watchListReads(page)
    await open(page, '?view=all', state, { signedIn: true })
    await expect(page.locator('.topic-row').first()).toBeVisible()
    // Each look at the end of the list starts one more read: settle until a few looks in a row start none.
    let reads = -1, quiet = 0
    for (let round = 0; round < 40 && quiet < 3; round += 1) {
      await listSettled(page)
      quiet = state.requests.length === reads ? quiet + 1 : 0
      reads = state.requests.length
    }
    expect(state.requests).toEqual(Array.from({ length: 10 }, (_, i) => i * 20))
    await expect(page.locator('.topic-row')).toHaveCount(20)
    expect(await feedFilled(page)).toBe(false)
    // A shorter window the rows now overflow: a scroll to its end reads the next page.
    await page.setViewportSize({ width: 1280, height: 700 })
    await expect.poll(async () => {
      await scrollFeedToEnd(page)
      await listSettled(page)
      return state.requests.length
    }, { timeout: 15_000 }).toBeGreaterThan(10)
    expect(state.requests[10]).toBe(200)
  })
})
