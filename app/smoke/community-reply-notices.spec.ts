import { test, expect } from '@playwright/test'
import { installTopicFixture, text, AUTHOR, READER, TOPIC } from './community-topic-fixture'

/*
 * P3.3 (SPEC 6.8): reply notices in "我的 → 通知". Replies in a watched topic
 * are one line per topic with a count, a reply to a reply names who wrote it,
 * a line opens its topic at the reply, and a topic that can no longer be read
 * says so instead of opening.
 */
const GONE = '66666666-6666-4666-8666-666666666666'
const at = (second: number) => `2026-11-02T00:00:${String(second).padStart(2, '0')}.123456+00:00`
const id = (n: number) => `77777777-7777-4777-8777-${String(n).padStart(12, '0')}`
const notice = (n: number, body: string, is_read = false) => ({
  id: id(n), user_id: READER, type: 'post_comment', title: '收到新评论 · New comment', body,
  item_id: null, conversation_id: null, is_read, created_at: at(n),
})
// A reply on the topic page, written at the instant its notice carries.
const reply = (n: number) => ({
  id: `44444444-4444-4444-8444-${String(n).padStart(12, '0')}`, post_id: TOPIC.id, user_id: AUTHOR, content: `Reply ${n}`,
  content_i18n: null, parent_comment_id: null, like_count: 0, created_at: at(n),
  profile: { id: AUTHOR, nickname: 'Bob', avatar_url: null, is_illini_verified: true, uid: 'bob' },
})
const fill = (key: string, values: Record<string, string | number>, form = 0) => text(key).split('|')[form]
  .replace(/\{(\w+)\}/g, (_, name) => String(values[name]))

// SPEC 6.8 says a line whose topic is gone says so and stays. That has to hold when the list could not
// look its topics up: the line is plain then, and a tap asks about its own topic before it opens anything.
test('when the list could not look its topics up, a tapped line still finds out whether its topic is gone', async ({ page }) => {
  await installTopicFixture(page)
  const rows = [notice(9, `followed_post_reply:${TOPIC.id}`), notice(4, `followed_post_reply:${GONE}`)]
  await page.route(/\/rest\/v1\/notifications(?:\?|$)/, route => route.request().method() === 'PATCH'
    ? route.fulfill({ status: 204 })
    : route.fulfill({
      status: 200, contentType: 'application/json', headers: { 'content-range': `0-${rows.length - 1}/${rows.length}` }, body: JSON.stringify(rows),
    }))
  await page.route('**/rest/v1/post_comments?**', route => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([reply(9)]) }))
  // The list's own lookup of titles fails; one made for a single line later works.
  let down = true
  await page.route('**/rest/v1/posts?**', route => {
    const title = new URL(route.request().url()).searchParams.get('select') === 'id,title,content'
    return down && title
      ? route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ code: '57014', message: 'canceling statement due to statement timeout' }) })
      : route.fallback()
  })
  await page.goto('/#/pages/notifications/index', { waitUntil: 'networkidle' })
  const lines = page.locator('.notif-item')
  await expect(lines.locator('.notif-body')).toHaveText([text('notif.followedReplyPlain'), text('notif.followedReplyPlain')])

  down = false
  await lines.nth(1).click()
  const goneToast = page.locator('.uni-simple-toast__text')
  await expect(goneToast).toHaveText(text('notif.targetGone'))
  await expect(goneToast).toBeVisible()
  await expect(page).toHaveURL(/pages\/notifications\/index/)
  await lines.nth(0).click()
  await expect(page).toHaveURL(new RegExp(`pages/post/index\\?id=${TOPIC.id}&reply_at=`))
})

test('reply notices are merged per watched topic, name the replier, and open the topic at the reply', async ({ page }) => {
  const fixture = await installTopicFixture(page)
  fixture.topic.title = 'Where to buy a cheap desk near campus'
  const title = 'Where to buy a cheap'
  const rows = [
    notice(9, `followed_post_reply:${TOPIC.id}`),
    notice(8, `comment_reply:${TOPIC.id}`),
    notice(7, `followed_post_reply:${TOPIC.id}`),
    notice(5, `followed_post_reply:${TOPIC.id}`),
    notice(4, `followed_post_reply:${GONE}`),
    notice(3, `followed_post_reply:${TOPIC.id}`, true),
  ]
  const read: string[] = []
  await page.route(/\/rest\/v1\/notifications(?:\?|$)/, route => {
    const request = route.request()
    if (request.method() === 'PATCH') {
      const filter = new URL(request.url()).searchParams.get('id') || ''
      const ids = filter.startsWith('in.(') ? filter.slice(4, -1).split(',') : [filter.replace(/^eq\./, '')]
      for (const row of rows.filter(candidate => ids.includes(candidate.id))) {
        row.is_read = true; read.push(row.id)
      }
      return route.fulfill({ status: 204 })
    }
    return route.fulfill({
      status: 200, contentType: 'application/json',
      headers: { 'content-range': `0-${rows.length - 1}/${rows.filter(row => !row.is_read).length}` },
      body: JSON.stringify(rows),
    })
  })
  // The list asks only who wrote the reply at one instant; the topic page asks for the replies themselves.
  await page.route('**/rest/v1/post_comments?**', route => {
    const select = new URL(route.request().url()).searchParams.get('select') || ''
    return route.fulfill({
      status: 200, contentType: 'application/json',
      body: JSON.stringify(select.includes('content')
        ? [5, 7, 8, 9].map(reply)
        : [{ post_id: TOPIC.id, created_at: at(8), profile: { nickname: 'Bob' } }]),
    })
  })

  await page.goto('/#/pages/notifications/index', { waitUntil: 'networkidle' })
  const lines = page.locator('.notif-item')
  await expect(lines.locator('.notif-body')).toHaveText([
    fill('notif.followedReply', { n: 3, title }, 1),
    fill('notif.commentReply', { name: 'Bob', title }),
    text('notif.followedReplyPlain'),
    fill('notif.followedReply', { n: 1, title }, 0),
  ])
  await expect(lines.nth(0)).toHaveClass(/unread/)
  await expect(lines.nth(3)).not.toHaveClass(/unread/)
  await expect(lines.nth(0)).toHaveAttribute('aria-label', new RegExp(fill('notif.followedReply', { n: 3, title }, 1).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')))

  // The hidden or deleted topic keeps its line; a tap says it is gone and stays here.
  await lines.nth(2).click()
  const goneToast = page.locator('.uni-simple-toast__text')
  await expect(goneToast).toHaveText(text('notif.targetGone'))
  await expect(goneToast).toBeVisible()
  await expect(page).toHaveURL(/pages\/notifications\/index/)
  await expect.poll(() => read).toEqual([id(4)])

  // The merged line opens the topic at the earliest reply not yet read, and reads all three.
  await lines.nth(0).click()
  await expect(page).toHaveURL(new RegExp(`pages/post/index\\?id=${TOPIC.id}&reply_at=`))
  await expect(page.locator(`[id="reply-${reply(5).id}"]`)).toHaveClass(/cs-item--anchor/)
  await expect.poll(() => [...read].sort()).toEqual([id(4), id(5), id(7), id(9)])

  // Back in the list the line is still one line: read, with the earlier read reply counted in.
  await page.goBack()
  await expect(lines.locator('.notif-body')).toHaveText([
    fill('notif.followedReply', { n: 4, title }, 1),
    fill('notif.commentReply', { name: 'Bob', title }),
    text('notif.followedReplyPlain'),
  ])
  await expect(lines.nth(0)).not.toHaveClass(/unread/)
  await expect(lines.nth(1)).toHaveClass(/unread/)
})

// No notice is written between two people with a block. One that is older than the block stays in the
// list, and says no more than that it is from somebody the reader has blocked.
test('a line about a reply by somebody the reader has blocked does not name them', async ({ page }) => {
  const BOB = '88888888-8888-4888-8888-888888888888'
  const fixture = await installTopicFixture(page)
  const { title } = fixture.topic
  const rows = [notice(8, `comment_reply:${TOPIC.id}`), notice(7, `comment_reply:${TOPIC.id}`)]
  await page.route(/\/rest\/v1\/notifications(?:\?|$)/, route => route.fulfill({
    status: 200, contentType: 'application/json', headers: { 'content-range': '0-1/2' }, body: JSON.stringify(rows),
  }))
  await page.route('**/rest/v1/post_comments?**', route => route.fulfill({
    status: 200, contentType: 'application/json', body: JSON.stringify([
      { post_id: TOPIC.id, created_at: at(8), user_id: BOB, profile: { nickname: 'Bob Blocked' } },
      { post_id: TOPIC.id, created_at: at(7), user_id: AUTHOR, profile: { nickname: 'Carol' } },
    ]),
  }))
  let blocked = true
  await page.route(/\/rest\/v1\/blocks(?:\?|$)/, route => {
    if (route.request().method() === 'DELETE') blocked = false
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(blocked ? [{ blocked_id: BOB }] : []) })
  })

  await page.goto('/#/pages/notifications/index', { waitUntil: 'networkidle' })
  const lines = page.locator('.notif-item')
  await expect(lines.locator('.notif-body')).toHaveText([
    fill('notif.commentReply', { name: text('plaza.blockedUser'), title }),
    fill('notif.commentReply', { name: 'Carol', title }),
  ])
  await expect(lines.nth(0)).toHaveAttribute('aria-label', /Someone you blocked replied/)
  expect(await page.locator('.secondary-content').evaluate(el => el.outerHTML)).not.toContain('Bob Blocked')

  await page.evaluate(async id => {
    const modulePath = '/src/composables/useModeration.ts'
    const { useModeration } = await import(modulePath)
    await useModeration().unblockUser(id)
  }, BOB)
  await expect(lines.nth(0).locator('.notif-body')).toHaveText(fill('notif.commentReply', { name: 'Bob Blocked', title }))
})

// More unread notices than the newest page holds. The route answers the three reads the list makes
// the way PostgREST does: the newest rows of everything, the exact unread count, and unread rows a
// page at a time below a (created_at, id) cursor.
test('more unread replies than one page holds are one line, opened at the earliest, and stay read', async ({ page }) => {
  const fixture = await installTopicFixture(page)
  fixture.topic.title = 'Where to buy a cheap desk near campus'
  const title = 'Where to buy a cheap'
  const rows = Array.from({ length: 51 }, (_, index) => notice(51 - index, `followed_post_reply:${TOPIC.id}`))
  const read: string[] = []
  const batchSizes: number[] = []
  await page.route(/\/rest\/v1\/notifications(?:\?|$)/, route => {
    const request = route.request()
    const params = new URL(request.url()).searchParams
    if (request.method() === 'PATCH') {
      const filter = params.get('id') || ''
      const ids = filter.startsWith('in.(') ? filter.slice(4, -1).split(',') : [filter.replace(/^eq\./, '')]
      batchSizes.push(ids.length)
      for (const row of rows.filter(candidate => ids.includes(candidate.id))) {
        row.is_read = true; read.push(row.id)
      }
      return route.fulfill({ status: 204 })
    }
    const unread = rows.filter(row => !row.is_read)
    // Older than the cursor for the list's pages, newer than it for the poll that stands in for the socket.
    const cursor = params.get('or')?.match(/^\(created_at\.(gt|lt)\.([^,]+),and\(created_at\.eq\.[^,]+,id\.(?:gt|lt)\.([^)]+)\)\)$/)
    const past = (row: typeof rows[number]) => {
      if (!cursor) return true
      const [, direction, instant, last] = cursor
      return direction === 'lt'
        ? row.created_at < instant || (row.created_at === instant && row.id < last)
        : row.created_at > instant || (row.created_at === instant && row.id > last)
    }
    const found = (params.get('is_read') === 'eq.false' ? unread : rows).filter(past)
      .slice(0, Number(params.get('limit') || rows.length))
    return route.fulfill({
      status: 200, contentType: 'application/json',
      // The badge is the exact count, which the page can only read when the header is exposed.
      headers: { 'content-range': `0-${Math.max(found.length - 1, 0)}/${unread.length}`, 'access-control-expose-headers': 'content-range' },
      body: JSON.stringify(found),
    })
  })
  await page.route('**/rest/v1/post_comments?**', route => route.fulfill({
    status: 200, contentType: 'application/json', body: JSON.stringify([1, 2, 51].map(reply)),
  }))

  await page.goto('/#/pages/notifications/index', { waitUntil: 'networkidle' })
  const lines = page.locator('.notif-item')
  await expect(lines.locator('.notif-body')).toHaveText([fill('notif.followedReply', { n: 51, title }, 1)])
  await expect(page.locator('.asb-dot')).toHaveCount(1)

  // The line opens the topic at the earliest of the 51, and reads every one of them.
  await lines.nth(0).click()
  await expect(page).toHaveURL(new RegExp(`pages/post/index\\?id=${TOPIC.id}&reply_at=`))
  await expect(page.locator(`[id="reply-${reply(1).id}"]`)).toHaveClass(/cs-item--anchor/)
  await expect.poll(() => read.length).toBe(51)
  expect(batchSizes).toEqual([50, 1])

  // Loaded again from nothing: no notice is left unread behind the list, so the badge is gone.
  await page.goto('/#/pages/notifications/index')
  await page.reload({ waitUntil: 'networkidle' })
  await expect(lines).toHaveCount(1)
  await expect(lines.nth(0)).not.toHaveClass(/unread/)
  await expect(page.locator('.asb-dot')).toHaveCount(0)
})
