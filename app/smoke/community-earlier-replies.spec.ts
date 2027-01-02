import { test, expect, type Locator, type Page } from '@playwright/test'
import zh from '../src/composables/i18n/messages/zh'
import { announced, installTopicFixture, text, topicUrl, AUTHOR, READER, TOPIC } from './community-topic-fixture'
import { serveSignIn, signInWithPassword } from './sign-in-fixture'

/*
 * D-71 W1: a topic's replies are read a page at a time, the newest page first, and the earlier
 * pages can be read too, on the topic page and in the reply sheet of the community list.
 *
 * The replies are answered here the way the server answers them: the rows of one topic, before
 * the reply a request names, newest first, as many as the request asks for. An earlier page asked
 * for in a way the server would not understand is refused. What the page sends for each read is
 * checked word for word in community-earlier-replies.test.mjs.
 */
const PAGE = 100
const FIFTH = 'Fifth Author'
const replyId = (n: number) => `44444444-4444-4444-8444-${String(n).padStart(12, '0')}`
const numbered = (id: string) => Number(id.slice(-12))
// Reply n was written n seconds into the hour, stamped to the microsecond as the server stamps it.
const writtenAt = (n: number) =>
  `2026-11-02T00:${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}.123456+00:00`
const profile = (id: string, nickname: string) => ({ id, nickname, avatar_url: null, is_illini_verified: true, uid: 'member' })
// `under` hangs a reply under another one: { 200: 120 } puts reply 200 in the thread of reply 120.
function replies(postId: string, count: number, under: Record<number, number> = {}) {
  return Array.from({ length: count }, (_, index) => {
    const n = index + 1
    return {
      id: replyId(n), post_id: postId, user_id: AUTHOR, content: `Reply number ${n}`, content_i18n: null,
      parent_comment_id: under[n] ? replyId(under[n]) : null as string | null, like_count: 0, created_at: writtenAt(n),
      profile: profile(AUTHOR, n === 5 ? FIFTH : 'Topic Author'),
    }
  })
}
type Reply = ReturnType<typeof replies>[number]

interface ReplyServer {
  rows: Reply[]
  /** Every read of the replies, in order: 'newest', 'before <n>' or 'id <n>'. */
  reads: string[]
  /** How often the reader's own likes of the replies were asked for. */
  likeReads: number
  writes: Record<string, unknown>[]
  /** A read named here is answered with a failure, once. */
  failOnce: Set<string>
  /** Makes every read named so wait. `asked` settles when the page first makes one; `release` answers them all. */
  hold(read: string): Held
  /** Makes the next reply sent wait in the same way. Then it is stored and answered, or its answer is lost, stored or not. */
  holdNextWrite(outcome: 'answered' | 'stored, answer lost' | 'not stored'): Held
}
interface Held { asked: Promise<void>; release: () => void }

async function serveReplyPages(page: Page, rows: Reply[]): Promise<ReplyServer> {
  interface Gate { noteAsked: () => void; released: Promise<void> }
  const gate = (): [Gate, Held] => {
    let noteAsked!: () => void
    let release!: () => void
    const asked = new Promise<void>(resolve => { noteAsked = resolve })
    return [{ noteAsked, released: new Promise<void>(resolve => { release = resolve }) }, { asked, release }]
  }
  const held = new Map<string, Gate>()
  let heldWrite: (Gate & { outcome: string }) | null = null
  const server: ReplyServer = {
    rows, reads: [], likeReads: 0, writes: [], failOnce: new Set(),
    hold(read) {
      const [waiting, control] = gate()
      held.set(read, waiting)
      return control
    },
    holdNextWrite(outcome) {
      const [waiting, control] = gate()
      heldWrite = { ...waiting, outcome }
      return control
    },
  }
  const json = (body: unknown, status = 200) => ({ status, contentType: 'application/json', body: JSON.stringify(body) })
  await page.route('**/rest/v1/post_comment_likes?**', route => {
    server.likeReads += 1
    return route.fulfill(json([]))
  })
  await page.route('**/rest/v1/post_comments?**', async route => {
    const request = route.request()
    if (request.method() === 'POST') {
      const body = request.postDataJSON()
      server.writes.push(body)
      const written = {
        id: replyId(Math.max(0, ...server.rows.map(row => numbered(row.id))) + server.writes.length),
        post_id: body.post_id, user_id: body.user_id, content: body.content,
        content_i18n: null, parent_comment_id: body.parent_comment_id, like_count: 0,
        created_at: new Date().toISOString(), profile: profile(READER, 'Reader'),
      }
      const waiting = heldWrite
      heldWrite = null
      if (waiting) {
        waiting.noteAsked()
        await waiting.released
        if (waiting.outcome !== 'not stored') server.rows = [...server.rows, written]
        if (waiting.outcome !== 'answered') return route.abort()
      }
      return route.fulfill(json(written, 201))
    }
    const query = new URL(request.url()).searchParams
    const ofTopic = server.rows.filter(row => `eq.${row.post_id}` === query.get('post_id'))
    const one = query.get('id')
    const before = /^\(created_at\.lt\.([^,]+),and\(created_at\.eq\.([^,]+),id\.lt\.([0-9a-f-]+)\)\)$/.exec(query.get('or') || '')
    const read = one ? `id ${numbered(one)}` : before ? `before ${numbered(before[3])}` : 'newest'
    server.reads.push(read)
    const waiting = held.get(read)
    if (waiting) {
      waiting.noteAsked()
      await waiting.released
    }
    if (server.failOnce.delete(read)) return route.fulfill(json({ code: '57014', message: 'canceling statement due to statement timeout' }, 500))
    if (one) return route.fulfill(json(ofTopic.filter(row => `eq.${row.id}` === one)))
    // An earlier page names one reply, by the time it was written and by its id.
    if (query.has('or') && (!before || before[1] !== before[2])) {
      return route.fulfill(json({ code: 'PGRST100', message: 'unexpected reply read' }, 400))
    }
    const earlier = before
      ? ofTopic.filter(row => row.created_at < before[1] || (row.created_at === before[1] && row.id < before[3]))
      : ofTopic
    return route.fulfill(json([...earlier].reverse().slice(0, Number(query.get('limit')) || earlier.length)))
  })
  return server
}

// The reader's block of one person, there from the start or made in the app.
async function serveBlockedAuthor(page: Page, person: string = AUTHOR, blocked = true) {
  // The request that blocks somebody has no query; the read and the one that unblocks have.
  await page.route(/\/rest\/v1\/blocks(?:\?|$)/, route => {
    const method = route.request().method()
    if (method === 'POST') blocked = true
    if (method === 'DELETE') blocked = false
    return route.fulfill({
      status: method === 'POST' ? 201 : 200, contentType: 'application/json',
      body: JSON.stringify(blocked ? [{ blocked_id: person }] : []),
    })
  })
}

// What the rows the page draws say, top to bottom, when it has read the replies from `oldest` on:
// replies to the topic oldest first, each followed by the replies under it. A reply whose thread
// has not been read yet stands on its own.
function drawn(rows: Reply[], oldest: number) {
  const read = rows.filter(row => numbered(row.id) >= oldest)
  const have = new Set(read.map(row => row.id))
  return read
    .filter(row => !row.parent_comment_id || !have.has(row.parent_comment_id))
    .flatMap(row => [row, ...read.filter(child => child.parent_comment_id === row.id)])
    .map(row => row.content)
}
const shown = async (page: Page, list: string) => (await page.locator(`${list} .cs-item .cs-content`).allTextContents()).map(said => said.trim())

const UPDATE = { ...TOPIC, id: '66666666-6666-4666-8666-666666666666', title: null, category: null, content: 'A campus update without a title' }
const saying = { en: text, zh: (key: string) => (zh as Record<string, string>)[key] }
async function openSheet(page: Page, rows: Reply[], options: Parameters<typeof installTopicFixture>[1] = {}, alsoServe = async () => {}) {
  await installTopicFixture(page, options)
  const server = await serveReplyPages(page, rows)
  await alsoServe()
  await page.route('**/rest/v1/posts?**', route => route.fulfill({
    status: 200, contentType: 'application/json', headers: { 'content-range': '0-0/1' },
    body: JSON.stringify([{ ...UPDATE, comment_count: server.rows.length }]),
  }))
  await page.goto('/#/pages/plaza/index?view=all', { waitUntil: 'networkidle' })
  await page.locator('.post-card').getByRole('button', { name: saying[options.lang ?? 'en']('a11y.comment'), exact: true }).click()
  return { server, sheet: page.locator('.comment-sheet') }
}

test('a topic with 250 replies shows every one of them, a page at a time, in order and once each', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const fixture = await installTopicFixture(page)
  fixture.topic.comment_count = 250
  // Two replies hang under a reply that is on an earlier page than they are.
  const rows = replies(TOPIC.id, 250, { 200: 120, 160: 10 })
  const server = await serveReplyPages(page, rows)
  await page.goto(topicUrl(), { waitUntil: 'networkidle' })
  const list = '.comments-section'
  const earlier = page.locator(`${list} [data-test=earlier-replies]`)
  await expect(page.locator(`${list} .cs-title`)).toContainText('(250)')

  // The newest page is there, and the page offers the ones before it.
  await expect(page.locator(`${list} .cs-item`)).toHaveCount(100)
  expect(await shown(page, list)).toEqual(drawn(rows, 151))
  await expect(earlier).toBeVisible()
  // Reply 200 answers reply 120, which has not been read yet: it stands on its own for now.
  const answer = page.locator(`[id="reply-${replyId(200)}"]`)
  await expect(answer).not.toHaveClass(/cs-item-child/)

  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: 844 })
    await earlier.scrollIntoViewIfNeeded()
    await expect(earlier).toBeInViewport()
    await expect(page.locator(`${list} .cs-item`).first()).toHaveCSS('opacity', '1')
    await expect(page.locator(`${list} .cs-item`).first()).toBeInViewport()
    await page.screenshot({ path: testInfo.outputPath(`earlier-replies-${width}.png`), animations: 'disabled' })
  }
  await earlier.getByRole('button').click()
  await expect(page.locator(`${list} .cs-item`)).toHaveCount(200)
  expect(await shown(page, list)).toEqual(drawn(rows, 51))
  // Reply 120 has been read: reply 200 is drawn under it.
  await expect(answer).toHaveClass(/cs-item-child/)
  await expect(earlier).toBeVisible()

  await earlier.getByRole('button').click()
  await expect(page.locator(`${list} .cs-item`)).toHaveCount(250)
  expect(await shown(page, list)).toEqual(drawn(rows, 1))
  await expect(page.locator(`[id="reply-${replyId(160)}"]`)).toHaveClass(/cs-item-child/)
  // The first reply has been read: nothing earlier is offered.
  await expect(earlier).toHaveCount(0)
  expect(server.reads).toEqual(['newest', 'before 151', 'before 51'])
})

for (const [named, link, reads] of [
  ['its id', `&comment=${replyId(5)}`, ['newest', 'id 5', 'before 151', 'before 51']],
  ['the instant it was written', `&reply_at=${encodeURIComponent(writtenAt(5))}`, ['newest', 'before 151', 'before 51']],
] as const) {
  test(`a link that names the fifth of 250 replies by ${named} opens on that reply`, async ({ page }) => {
    await installTopicFixture(page)
    const server = await serveReplyPages(page, replies(TOPIC.id, 250))
    await page.goto(topicUrl(link))
    const target = page.locator(`[id="reply-${replyId(5)}"]`)
    await expect(target).toHaveClass(/cs-item--anchor/)
    await expect(target).toBeInViewport()
    expect(await announced(page)).not.toContain(text('plaza.replyNotFound'))
    expect(server.reads).toEqual(reads)
  })
}

test('a link to a reply that is no longer there says it was not found, after asking for it by its id', async ({ page }) => {
  await installTopicFixture(page)
  const server = await serveReplyPages(page, replies(TOPIC.id, 250))
  await page.goto(topicUrl(`&comment=${replyId(999)}`), { waitUntil: 'networkidle' })
  await expect.poll(() => announced(page)).toEqual([text('plaza.replyNotFound')])
  await expect(page.locator('.cs-item--anchor')).toHaveCount(0)
  await expect(page.locator('.comments-section .cs-item')).toHaveCount(100)
  // It was asked for once, by its id. No earlier page was read to look for it.
  expect(server.reads).toEqual(['newest', 'id 999'])
})

test('a page of earlier replies that cannot be read is offered again, and the replies shown stay', async ({ page }) => {
  await installTopicFixture(page)
  const rows = replies(TOPIC.id, 250)
  const server = await serveReplyPages(page, rows)
  await page.goto(topicUrl(), { waitUntil: 'networkidle' })
  const list = '.comments-section'
  const earlier = page.locator(`${list} [data-test=earlier-replies]`)
  await expect(page.locator(`${list} .cs-item`)).toHaveCount(100)
  await expect(earlier).toBeVisible()
  server.failOnce.add('before 151')
  await earlier.getByRole('button').click()
  await expect(earlier).toContainText(text('error.loadFailed'))
  expect(await shown(page, list)).toEqual(drawn(rows, 151))
  await earlier.getByRole('button', { name: text('home.retry'), exact: true }).click()
  await expect(page.locator(`${list} .cs-item`)).toHaveCount(200)
  expect(await shown(page, list)).toEqual(drawn(rows, 51))
  expect(server.reads).toEqual(['newest', 'before 151', 'before 151'])
})

test('a topic with fewer replies than a page asks for them once and offers nothing earlier', async ({ page }) => {
  await installTopicFixture(page)
  const server = await serveReplyPages(page, replies(TOPIC.id, 60))
  await page.goto(topicUrl(), { waitUntil: 'networkidle' })
  await expect(page.locator('.comments-section .cs-item')).toHaveCount(60)
  await expect(page.locator('[data-test=earlier-replies]')).toHaveCount(0)
  // One read of the replies and one of the reader's likes of them, as before.
  expect([server.reads, server.likeReads]).toEqual([['newest'], 1])
})

test('the reply sheet of an update with 250 replies shows every one, and says there are no more only at the end', async ({ page }) => {
  const rows = replies(UPDATE.id, 250, { 200: 120 })
  const { server, sheet } = await openSheet(page, rows)
  const earlier = sheet.locator('[data-test=earlier-replies]')
  const title = sheet.locator('#plaza-comments-title')
  await expect(sheet.locator('.cs-item')).toHaveCount(100)
  // The title counts the update's replies, not the ones read so far.
  await expect(title).toHaveText(text('plaza.commentCount').replace('{count}', '250'))
  expect(await shown(page, '.comment-sheet')).toEqual(drawn(rows, 151))
  await expect(earlier).toBeVisible()
  await expect(sheet.locator('.cmt-end')).toHaveCount(0)

  await earlier.getByRole('button').click()
  await expect(sheet.locator('.cs-item')).toHaveCount(200)
  expect(await shown(page, '.comment-sheet')).toEqual(drawn(rows, 51))
  await expect(sheet.locator('.cmt-end')).toHaveCount(0)

  await earlier.getByRole('button').click()
  await expect(sheet.locator('.cs-item')).toHaveCount(250)
  expect(await shown(page, '.comment-sheet')).toEqual(drawn(rows, 1))
  await expect(earlier).toHaveCount(0)
  await expect(sheet.locator('.cmt-end')).toBeVisible()
  await expect(title).toHaveText(text('plaza.commentCount').replace('{count}', '250'))
  expect(server.reads).toEqual(['newest', 'before 151', 'before 51'])
})

test('the reply sheet of an update with two replies counts them, and a reply sent there once', async ({ page }) => {
  const { server, sheet } = await openSheet(page, replies(UPDATE.id, 2))
  const title = sheet.locator('#plaza-comments-title')
  await expect(sheet.locator('.cs-item')).toHaveCount(2)
  await expect(title).toHaveText(text('plaza.commentCount').replace('{count}', '2'))
  await sheet.locator('textarea').fill('One more reply')
  // The sheet shows the reply before it is stored, so the count is read once the write has answered.
  const sent = page.waitForResponse(response => response.request().method() === 'POST'
    && response.url().includes('/rest/v1/post_comments'))
  await sheet.locator('.ci-send').click()
  await sent
  await expect(sheet.locator('.cs-item')).toHaveCount(3)
  await expect(title).toHaveText(text('plaza.commentCount').replace('{count}', '3'))
  expect(server.writes).toHaveLength(1)
})

test('the reply sheet of an update with exactly one page of replies learns from one more read that it has them all', async ({ page }) => {
  const { server, sheet } = await openSheet(page, replies(UPDATE.id, PAGE))
  const earlier = sheet.locator('[data-test=earlier-replies]')
  await expect(sheet.locator('.cs-item')).toHaveCount(100)
  // Opening the sheet costs what it always did: one read of the replies, one of the reader's likes.
  expect([server.reads, server.likeReads]).toEqual([['newest'], 1])
  // The read was full, so there may be earlier replies: the sheet does not say there are no more.
  await expect(earlier).toBeVisible()
  await expect(sheet.locator('.cmt-end')).toHaveCount(0)
  await earlier.getByRole('button').click()
  await expect(earlier).toHaveCount(0)
  await expect(sheet.locator('.cmt-end')).toBeVisible()
  await expect(sheet.locator('.cs-item')).toHaveCount(100)
  expect(server.reads).toEqual(['newest', 'before 1'])
})

/*
 * D-70 V4 keeps what a signed-out reader typed, and the reply they were answering, through a
 * sign-in. That reply may be on a page the topic does not read first. It is asked for by its id and
 * read back to, and "send" waits until it is back, so the text is not sent to the topic instead.
 */
test('a reply written to the fifth of 250 replies before signing in still answers it afterwards, and is not sent before it is back', async ({ page }) => {
  const TYPED = 'Written before signing in'
  await installTopicFixture(page, { user: null })
  const server = await serveReplyPages(page, replies(TOPIC.id, 250))
  await serveSignIn(page)
  await page.goto(topicUrl(), { waitUntil: 'networkidle' })
  const earlier = page.locator('[data-test=earlier-replies]')
  await expect(earlier).toBeVisible()
  await earlier.getByRole('button').click()
  await expect(page.locator('.comments-section .cs-item')).toHaveCount(200)
  await earlier.getByRole('button').click()
  await expect(page.locator('.comments-section .cs-item')).toHaveCount(250)
  const box = page.locator('.input-wrapper textarea')
  const send = page.locator('.send-btn')
  await box.fill(TYPED)
  await page.locator(`[id="reply-${replyId(5)}"] .cs-reply-btn`).click()
  await expect(page).toHaveURL(/pages\/login\/index\?intent=[A-Za-z0-9_-]{12,80}$/)

  // Back from the sign-in the topic reads its newest page again. The page that has the fifth reply waits.
  const lastPage = server.hold('before 51')
  server.failOnce.add('before 51')
  await signInWithPassword(page)
  await expect(page).toHaveURL(new RegExp(`pages/post/index\\?id=${TOPIC.id}$`))
  await lastPage.asked
  await expect(box).toHaveValue(TYPED)
  await expect(page.locator('.reply-bar')).toHaveCount(0)
  // The reply being answered is not back yet: "send" says so and sends nothing.
  await expect(send).toHaveAttribute('aria-disabled', 'true')
  await box.press('Enter')
  lastPage.release()
  await expect(earlier).toContainText(text('error.loadFailed'))
  await expect(send).toHaveAttribute('aria-disabled', 'true')
  await box.press('Enter')
  expect(server.writes).toEqual([])
  await earlier.getByRole('button', { name: text('home.retry'), exact: true }).click()
  await expect(page.locator('.reply-bar')).toContainText(FIFTH)
  await expect.poll(async () => ({
    held: await send.getAttribute('aria-disabled'), typed: await box.inputValue(), written: server.writes.length,
  })).toEqual({ held: 'false', typed: TYPED, written: 0 })
  expect(await announced(page)).not.toContain(text('plaza.replyTargetGone'))
  await send.click()
  await expect.poll(() => server.writes.length).toBe(1)
  expect(server.writes[0]).toMatchObject({
    post_id: TOPIC.id, user_id: READER, parent_comment_id: replyId(5), reply_to_comment_id: replyId(5),
  })
  expect(String(server.writes[0].content)).toContain(TYPED)
})

for (const removed of [false, true]) {
  test(`unblocking resolves a returned draft whose earlier target is ${removed ? 'removed' : 'available'} and permits sending`, async ({ page }, testInfo) => {
    const width = removed ? 1280 : 390
    await page.setViewportSize({ width, height: 844 })
    await installTopicFixture(page, { user: null })
    const server = await serveReplyPages(page, replies(TOPIC.id, 250))
    await serveSignIn(page)
    await serveBlockedAuthor(page)
    await page.goto(topicUrl(), { waitUntil: 'networkidle' })
    const earlier = page.locator('[data-test=earlier-replies]')
    for (const count of [200, 250]) {
      await earlier.getByRole('button').click()
      await expect(page.locator('.comments-section .cs-item')).toHaveCount(count)
    }
    const input = page.locator('.input-wrapper textarea')
    const typed = 'A reply kept while its author was blocked'
    await input.fill(typed)
    await page.locator(`[id="reply-${replyId(5)}"] .cs-reply-btn`).click()
    await expect(page).toHaveURL(/pages\/login\/index\?intent=[A-Za-z0-9_-]{12,80}$/)
    await signInWithPassword(page)
    await expect(page).toHaveURL(new RegExp(`pages/post/index\\?id=${TOPIC.id}$`))
    const notice = page.locator('uni-modal')
    await expect(notice.locator('.uni-modal__bd')).toHaveText(typed)
    await notice.getByText(text('a11y.close'), { exact: true }).click()
    await expect(notice).not.toBeVisible()
    if (removed) server.rows = server.rows.filter(row => row.id !== replyId(5))

    await page.getByRole('button', { name: text('plaza.unblock'), exact: true }).click()
    if (removed) {
      await expect.poll(() => announced(page)).toContain(text('plaza.replyTargetGone'))
      await expect(page.locator('.reply-bar')).toHaveCount(0)
    } else {
      await expect(page.locator('.reply-bar')).toContainText(FIFTH)
      expect(await announced(page)).not.toContain(text('plaza.replyTargetGone'))
    }
    const send = page.locator('.send-btn')
    await expect(send).toHaveAttribute('aria-disabled', 'false')
    await expect(input).toHaveValue(typed)
    expect(server.writes).toEqual([])
    await page.screenshot({ path: testInfo.outputPath(`unblocked-draft-${removed ? 'removed' : 'found'}-${width}.png`), animations: 'disabled' })
    await send.click()
    await expect.poll(() => server.writes.length).toBe(1)
    expect(server.writes[0]).toMatchObject({
      post_id: TOPIC.id, user_id: READER,
      parent_comment_id: removed ? null : replyId(5),
      reply_to_comment_id: removed ? null : replyId(5),
    })
    expect(String(server.writes[0].content)).toContain(typed)
  })
}

test('unblocking resumes a comment link to an earlier reply', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await installTopicFixture(page)
  const server = await serveReplyPages(page, replies(TOPIC.id, 250))
  await serveBlockedAuthor(page)
  await page.goto(topicUrl(`&comment=${replyId(5)}`), { waitUntil: 'networkidle' })
  await page.getByRole('button', { name: text('plaza.unblock'), exact: true }).click()
  const target = page.locator(`[id="reply-${replyId(5)}"]`)
  await expect(target).toHaveClass(/cs-item--anchor/)
  await expect(target).toBeInViewport()
  expect(await announced(page)).not.toContain(text('plaza.replyNotFound'))
  expect(server.reads).toEqual(['newest', 'id 5', 'before 151', 'before 51'])
  await page.screenshot({ path: testInfo.outputPath('unblocked-link-390.png'), animations: 'disabled' })
})

for (const width of [390, 1280]) {
  for (const by of ['id', 'instant']) {
    test(`a linked reply on the latest page is shown after unblocking at ${width} by ${by}`, async ({ page }, testInfo) => {
      await page.setViewportSize({ width, height: 844 })
      await page.clock.install({ time: new Date('2026-12-24T12:00:00Z') })
      await installTopicFixture(page)
      const server = await serveReplyPages(page, replies(TOPIC.id, 250))
      await serveBlockedAuthor(page)
      const link = by === 'id' ? `&comment=${replyId(245)}`
        : `&reply_at=${encodeURIComponent(writtenAt(245))}`
      await page.goto(topicUrl(link), { waitUntil: 'networkidle' })
      const unblock = page.getByRole('button', { name: text('plaza.unblock'), exact: true })
      await expect(unblock).toBeVisible()
      await expect(page.locator('.comments-section')).toHaveCount(0)
      expect(server.reads).toEqual(['newest'])
      await page.clock.pauseAt(new Date('2026-12-24T12:10:00Z'))
      await page.screenshot({ path: testInfo.outputPath(`latest-link-blocked-${width}-${by}.png`), animations: 'disabled' })

      await unblock.click()
      await expect(page.locator('.comments-section .cs-item')).toHaveCount(100)
      const target = page.locator(`[id="reply-${replyId(245)}"]`)
      try {
        await expect.soft(target).toHaveClass(/cs-item--anchor/)
        await expect.soft(target).toBeInViewport()
        expect(await announced(page)).not.toContain(text('plaza.replyNotFound'))
        expect(server.reads).toEqual(['newest'])
      } finally {
        await page.screenshot({ path: testInfo.outputPath(`latest-link-unblocked-${width}-${by}.png`), animations: 'disabled' })
      }
      expect(await page.evaluate(() => Date.now())).toBe(Date.parse('2026-12-24T12:10:00Z'))
      await page.clock.runFor(2000)
      await expect(target).not.toHaveClass(/cs-item--anchor/)
    })
  }
}

for (const inSheet of [false, true]) {
  for (const width of [390, 1440]) {
    for (const theme of ['light', 'dark'] as const) {
      test(`a bounded returned-draft search keeps sending held in ${inSheet ? 'the sheet' : 'the topic'} at ${width} in ${theme}`, async ({ page }, testInfo) => {
        await page.setViewportSize({ width, height: 844 })
        const typed = 'A reply kept through the sign-in'
        const postId = inSheet ? UPDATE.id : TOPIC.id
        const fixture = inSheet ? null : await installTopicFixture(page, { user: null, theme })
        const server = inSheet
          ? (await openSheet(page, replies(postId, 250), { user: null, theme })).server
          : await serveReplyPages(page, replies(postId, 250))
        if (fixture) {
          fixture.topic.comment_count = 250
          await page.goto(topicUrl(), { waitUntil: 'networkidle' })
        }
        await serveSignIn(page)
        const list = inSheet ? '.comment-sheet' : '.comments-section'
        const earlier = page.locator(`${list} [data-test=earlier-replies]`)
        const input = page.locator(inSheet ? '.comment-sheet textarea' : '.input-wrapper textarea')
        const send = page.locator(inSheet ? '.comment-sheet .ci-send' : '.send-btn')
        const target = page.locator(`${list} .cs-item[aria-label="Reply number 5"]`)
        for (const count of [200, 250]) {
          await earlier.getByRole('button').click()
          await expect(page.locator(`${list} .cs-item`)).toHaveCount(count)
        }
        await input.fill(typed)
        await target.locator('.cs-reply-btn').click()
        await expect(page).toHaveURL(/pages\/login\/index\?intent=[A-Za-z0-9_-]{12,80}$/)
        server.rows = replies(postId, 1300)
        if (fixture) fixture.topic.comment_count = server.rows.length
        const lastSeekPage = server.hold('before 301')

        await signInWithPassword(page)
        await expect(input).toHaveValue(typed)
        await lastSeekPage.asked
        lastSeekPage.release()
        await expect(page.locator(`${list} .cs-item`)).toHaveCount(1100)
        await expect(earlier.getByRole('button')).toBeVisible()
        await earlier.scrollIntoViewIfNeeded()
        await page.screenshot({ path: testInfo.outputPath('bounded-draft.png'), animations: 'disabled' })
        await expect(target).toHaveCount(0)
        await expect(send).toHaveAttribute('aria-disabled', 'true')
        await input.press('Enter')
        expect(server.writes).toEqual([])

        await earlier.getByRole('button').click()
        await expect(target).toBeVisible()
        await expect(send).toHaveAttribute('aria-disabled', 'false')
        await target.scrollIntoViewIfNeeded()
        await page.screenshot({ path: testInfo.outputPath('resolved-draft.png'), animations: 'disabled' })
        const sent = page.waitForResponse(response => response.request().method() === 'POST'
          && response.url().includes('/rest/v1/post_comments'))
        await send.click()
        await sent
        expect(server.writes).toHaveLength(1)
        expect(server.writes[0]).toMatchObject({
          post_id: postId, user_id: READER, parent_comment_id: replyId(5), reply_to_comment_id: replyId(5),
        })
      })
    }
  }
}

/*
 * A reply by somebody the reader has blocked is one line that says so and nothing else, on the topic
 * page and in the reply sheet. Bob is neither the reader nor the author of the topic.
 */
const BOB = '88888888-8888-4888-8888-888888888888'
const BOB_NAME = 'Bob Blocked'
const BOB_SAID = 'What the blocked person wrote'
const byBob = (rows: Reply[], ...numbers: number[]) => rows.map(row => (numbers.includes(numbered(row.id))
  ? { ...row, user_id: BOB, content: `${BOB_SAID} ${numbered(row.id)}`, profile: profile(BOB, BOB_NAME) } : row))

// The same replies on the topic page or in the reply sheet, and the parts of its reply box.
async function openReplies(page: Page, inSheet: boolean, rowsOf: (postId: string) => Reply[],
  alsoServe: () => Promise<void>, options: Parameters<typeof installTopicFixture>[1] = {}) {
  if (inSheet) {
    const { server, sheet } = await openSheet(page, rowsOf(UPDATE.id), options, alsoServe)
    return {
      server, list: sheet.locator('.cmt-scroll'), title: sheet.locator('#plaza-comments-title'), bar: sheet.locator('.ci-reply-bar'),
      box: sheet.locator('textarea'), send: sheet.locator('.ci-send'), line: sheet.locator('.reply-failed'),
    }
  }
  const rows = rowsOf(TOPIC.id)
  const fixture = await installTopicFixture(page, options)
  fixture.topic.comment_count = rows.length
  const server = await serveReplyPages(page, rows)
  await alsoServe()
  await page.goto(topicUrl(), { waitUntil: 'networkidle' })
  return {
    server, list: page.locator('.comments-section'), title: page.locator('.comments-section .cs-title'), bar: page.locator('.reply-bar'),
    box: page.locator('.input-wrapper textarea'), send: page.locator('.send-btn'), line: page.locator('.reply-failed'),
  }
}

for (const inSheet of [false, true]) {
  const where = inSheet ? 'in the reply sheet' : 'on the topic page'

  for (const [width, theme, lang] of [[320, 'light', 'zh'], [1280, 'dark', 'en']] as const) {
    test(`replies of a blocked person are one line each ${where} at ${width} in ${theme} and ${lang}`, async ({ page }, testInfo) => {
      await page.setViewportSize({ width, height: 844 })
      // Bob wrote reply 1, which reply 2 answers, and reply 4, the first of four answers to reply 3.
      const { list, title } = await openReplies(page, inSheet, postId => byBob(replies(postId, 8, { 2: 1, 4: 3, 5: 3, 6: 3, 7: 3 }), 1, 4),
        () => serveBlockedAuthor(page, BOB), { theme, lang })
      const folded = saying[lang]('plaza.blockedUser')
      const rows = list.locator('.cs-item')
      const said = async () => (await rows.allTextContents()).map(row => (row.trim() === folded ? folded : /Reply number \d+/.exec(row)?.[0] ?? row))
      // Every reply keeps its place, and a folded one counts among the three a thread shows at first.
      await expect.poll(said).toEqual([folded, 'Reply number 2', 'Reply number 3', folded, 'Reply number 5', 'Reply number 6', 'Reply number 8'])
      await expect(title).toHaveText(inSheet ? saying[lang]('plaza.commentCount').replace('{count}', '8') : /\(8\)$/)

      for (const line of [rows.nth(0), rows.nth(3)]) {
        // The line is no control and holds none, and no part of it is named for a screen reader.
        await expect(line.locator('[role], [tabindex], [aria-label], [data-id]')).toHaveCount(0)
        expect(await line.evaluate(el => ['role', 'tabindex', 'aria-label', 'data-id'].filter(name => el.hasAttribute(name)))).toEqual([])
        await expect(line.locator('.cs-folded')).toHaveCSS('font-size', '13px')
        await expect(line.locator('.cs-folded')).toHaveCSS('color', await rows.nth(1).locator('.cs-time').evaluate(el => getComputedStyle(el).color))
      }
      await expect(rows.nth(3)).toHaveClass(/cs-item-child/)
      const markup = await list.evaluate(el => el.outerHTML)
      expect(markup).not.toContain(BOB_NAME)
      expect(markup).not.toContain(BOB_SAID)
      // What somebody else answered stays as it was, with everything that can be done with it.
      await expect(rows.nth(1)).toHaveClass(/cs-item-child/)
      for (const action of ['.cs-reply-btn', '.cs-like-btn', ...(inSheet ? [] : ['.cs-more'])]) await expect(rows.nth(1).locator(action)).toBeVisible()

      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
      expect(await list.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
      await page.screenshot({ path: testInfo.outputPath(`blocked-replies-${inSheet ? 'sheet' : 'topic'}-${width}-${theme}-${lang}.png`), animations: 'disabled' })

      await list.locator('.cs-expand-link').click()
      await expect.poll(said).toEqual([folded, 'Reply number 2', 'Reply number 3', folded, 'Reply number 5', 'Reply number 6', 'Reply number 7', 'Reply number 8'])
    })
  }

  test(`somebody's answer to a blocked person keeps its words and can be answered ${where}`, async ({ page }) => {
    const answered = `@${BOB_NAME} there is one on Green Street`
    const { server, list, bar, box, send } = await openReplies(page, inSheet,
      postId => byBob(replies(postId, 2, { 2: 1 }), 1).map(row => (numbered(row.id) === 2 ? { ...row, content: answered } : row)),
      () => serveBlockedAuthor(page, BOB))
    await expect(list.locator('.cs-item').first()).toHaveText(text('plaza.blockedUser'))
    const answer = list.locator('.cs-item-child')
    await expect(answer.locator('.cs-content')).toHaveText(answered)
    await answer.locator('.cs-reply-btn').click()
    await expect(bar).toContainText('@Topic Author')
    await box.fill('Thank you')
    await send.click()
    await expect.poll(() => server.writes.length).toBe(1)
    expect(server.writes[0]).toMatchObject({ parent_comment_id: replyId(1), reply_to_comment_id: replyId(2) })
  })

  for (const [when, user, exists] of [['nobody is blocked', READER, false], ['nobody is signed in', null, true]] as const) {
    test(`every reply shows in full ${where} when ${when}`, async ({ page }) => {
      const { list } = await openReplies(page, inSheet, postId => byBob(replies(postId, 2), 1), () => serveBlockedAuthor(page, BOB, exists), { user })
      const bobs = list.locator('.cs-item').first()
      await expect(bobs.locator('.cs-name')).toHaveText(BOB_NAME)
      await expect(bobs.locator('.cs-content')).toHaveText(`${BOB_SAID} 1`)
      await expect(bobs.locator('.cs-reply-btn')).toBeVisible()
      await expect(list.locator('.cs-item')).toHaveCount(2)
      await expect(list.locator('.cs-folded')).toHaveCount(0)
    })
  }
}

for (const [named, n, link] of [
  ['its id', 5, `&comment=${replyId(5)}`],
  ['the instant it was written', 6, `&reply_at=${encodeURIComponent(writtenAt(6))}`],
] as const) {
  test(`a link that names a blocked person's reply by ${named} opens on its line`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await installTopicFixture(page)
    // Reply 5 is the fourth answer to reply 1, so its thread has to be opened. Reply 6 stands on its own.
    await serveReplyPages(page, byBob(replies(TOPIC.id, 250, { 2: 1, 3: 1, 4: 1, 5: 1 }), 5, 6))
    await serveBlockedAuthor(page, BOB)
    await page.goto(topicUrl(link))
    const target = page.locator(`[id="reply-${replyId(n)}"]`)
    await expect(target).toHaveClass(/cs-item--anchor/)
    await expect(target).toBeInViewport()
    await expect(target).toHaveText(text('plaza.blockedUser'))
    expect(await announced(page)).not.toContain(text('plaza.replyNotFound'))
  })
}

test('signing out shows the replies of a blocked person again at once', async ({ page }) => {
  const { server, list } = await openReplies(page, false, postId => byBob(replies(postId, 2), 1), () => serveBlockedAuthor(page, BOB))
  const row = list.locator('.cs-item').first()
  await expect(row).toHaveText(text('plaza.blockedUser'))
  // The replies are not read again while this looks, so what is seen is the change of the reader itself.
  server.hold('newest')
  await page.evaluate(async () => {
    const modulePath = '/src/composables/useAuth.ts'
    const { useAuth } = await import(modulePath)
    await useAuth().signOut({ redirect: false })
  })
  await expect(row.locator('.cs-content')).toHaveText(`${BOB_SAID} 1`)
})

test('replies show in full while the list of blocked people cannot be read, and fold once it has been', async ({ page }) => {
  let down = true
  const { list } = await openReplies(page, false, postId => byBob(replies(postId, 2), 1), async () => {
    await serveBlockedAuthor(page, BOB)
    await page.route(/\/rest\/v1\/blocks\?/, route => (down
      ? route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ code: 'XX000', message: 'down' }) })
      : route.fallback()))
  })
  const row = list.locator('.cs-item').first()
  await expect(row.locator('.cs-content')).toHaveText(`${BOB_SAID} 1`)
  await expect(row.locator('.cs-reply-btn')).toBeVisible()
  down = false
  // The page with the reader's blocked people reads the list. The topic stays open under it.
  await page.evaluate(() => { (window as unknown as { uni: { navigateTo(to: { url: string }): void } }).uni.navigateTo({ url: '/pages/blocked/index' }) })
  await expect(page.locator('.secondary-page--list .back-btn')).toBeVisible()
  await expect(page.locator('.secondary-page--list .u-sk')).toHaveCount(0)
  await page.locator('.secondary-page--list .back-btn').click()
  await expect(row).toHaveText(text('plaza.blockedUser'))
})

/*
 * The reply box, when the person whose reply is being answered gets blocked. What was typed is never
 * lost and never sent twice; it goes to the topic once nothing is left to find out about an earlier send.
 */
const TYPED = 'What the reader has to say'
const LATER = 'Other words, typed later'
const replyingTo = (whom: string) => `${text('plaza.replyingTo')} ${whom}`
// Blocks somebody while the page stays as it is, as another page of the app does.
const block = (page: Page, person: string) => page.evaluate(async id => {
  const modulePath = '/src/composables/useModeration.ts'
  const { useModeration } = await import(modulePath)
  await useModeration().blockUser(id)
}, person)
// Whether the toast can be read or lies under something. Taps go through a toast, so it takes them for this look.
const toastInSight = (page: Page) => page.locator('.uni-simple-toast__text').evaluate(toast => {
  const host = toast.closest<HTMLElement>('uni-toast')!
  host.style.pointerEvents = 'auto'
  const box = toast.getBoundingClientRect()
  const top = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)
  host.style.pointerEvents = ''
  return toast.contains(top)
})
const navigateTo = (page: Page, url: string) => page.evaluate(to => {
  (window as unknown as { uni: { navigateTo(target: { url: string }): void } }).uni.navigateTo({ url: to })
}, url)
// What the profile page and the list of blocked people read about somebody.
async function serveProfiles(page: Page) {
  const people = [profile(AUTHOR, 'Topic Author'), profile(BOB, BOB_NAME)]
  await page.route('**/rest/v1/profiles?**', route => {
    const named = people.filter(person => new URL(route.request().url()).searchParams.get('id')?.includes(person.id))
    const one = route.request().headers().accept?.includes('vnd.pgrst.object')
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(one ? named[0] : named) })
  })
}
// Opens somebody's profile over the page, blocks them there and goes back.
async function blockOnProfile(page: Page, person: string) {
  await navigateTo(page, `/pages/seller/index?id=${person}`)
  const theirs = page.locator('.secondary-page--seller')
  await theirs.locator('.seller-actions').getByRole('button', { name: text('a11y.more'), exact: true }).click()
  await page.getByText(text('chat.blockUser'), { exact: true }).click()
  await page.locator('uni-modal .uni-modal__btn_primary').click()
  await expect(theirs.locator('.blocked-state')).toBeVisible()
  await theirs.locator('.back-btn').click()
}
// Opens the list of blocked people over the page, unblocks the only one there and goes back, after `beforeBack` if given.
async function unblockInList(page: Page, beforeBack?: () => Promise<void>) {
  await navigateTo(page, '/pages/blocked/index')
  const list = page.locator('.secondary-page--list')
  await list.locator('.row .unblock-btn').click()
  await page.locator('uni-modal .uni-modal__btn_primary').click()
  await expect(list.locator('.row')).toHaveCount(0)
  await beforeBack?.()
  await list.locator('.back-btn').click()
}
// Back on the topic page its replies are read again (D-78 item 20). That read waits here until answer(), and carries a
// reply written meanwhile: answer() returns once the page shows that reply, so what was checked while the read was out can
// be checked again with the read taken in.
function holdReturnRead(page: Page, server: ReplyServer) {
  const held = server.hold('newest')
  const n = Math.max(...server.rows.map(row => numbered(row.id))) + server.writes.length + 1
  server.rows = [...server.rows, { ...replies(server.rows[0].post_id, n)[n - 1], content: 'Written while the reader was away' }]
  return {
    asked: held.asked,
    async answer() {
      held.release()
      await expect(page.locator(`[id="reply-${replyId(n)}"]`)).toHaveCount(1)
    },
  }
}
// Wait for webfonts and the one-shot entrance animations, so boxes are final. The replies rise into place as they are
// drawn and again when their page is shown on a return, and a list scrolled to its end takes its last place once they have.
async function settle(page: Page) {
  await page.evaluate(async () => {
    await document.fonts.ready
    await Promise.all(document.getAnimations()
      .filter(animation => Number.isFinite(Number(animation.effect?.getComputedTiming().endTime)))
      .map(animation => animation.finished.catch(() => undefined)))
  })
}

for (const inSheet of [false, true]) {
  const where = inSheet ? 'in the reply sheet' : 'on the topic page'

  test(`somebody blocked on their profile while a reply to them is being written is folded, and the text goes to the topic ${where}`, async ({ page }) => {
    const { server, list, bar, box, send } = await openReplies(page, inSheet, postId => byBob(replies(postId, 2), 1), async () => {
      await serveBlockedAuthor(page, BOB, false)
      await serveProfiles(page)
    })
    const row = list.locator('.cs-item').first()
    await row.locator('.cs-reply-btn').click()
    await expect(bar).toHaveText(replyingTo(`@${BOB_NAME}`))
    await box.fill(TYPED)

    // The topic page reads its replies again on each return; the reply sheet does not. Blocking and unblocking show while
    // that read is out, and stay as they are once it is in.
    let reread = inSheet ? null : holdReturnRead(page, server)
    await blockOnProfile(page, BOB)
    await reread?.asked
    await expect(row).toHaveText(text('plaza.blockedUser'))
    await expect(bar).toHaveCount(0)
    await expect(box).toHaveValue(TYPED)
    await settle(page)
    const place = Math.round((await row.boundingBox())!.y)
    await reread?.answer()
    await expect(row).toHaveText(text('plaza.blockedUser'))
    await expect(bar).toHaveCount(0)
    await expect(box).toHaveValue(TYPED)
    await settle(page)
    expect(Math.round((await row.boundingBox())!.y)).toBe(place)
    await expect(send).toHaveAttribute('aria-disabled', 'false')
    await send.click()
    await expect.poll(() => server.writes.length).toBe(1)
    expect(server.writes[0]).toMatchObject({ content: TYPED, parent_comment_id: null, reply_to_comment_id: null })

    reread = inSheet ? null : holdReturnRead(page, server)
    await unblockInList(page)
    await reread?.asked
    await expect(row.locator('.cs-content')).toHaveText(`${BOB_SAID} 1`)
    await expect(row.locator('.cs-reply-btn')).toBeVisible()
    await reread?.answer()
    await expect(row.locator('.cs-content')).toHaveText(`${BOB_SAID} 1`)
    await expect(row.locator('.cs-reply-btn')).toBeVisible()
    // The replies were read when they were opened, and on the topic page again on each return.
    expect(server.reads).toEqual(inSheet ? ['newest'] : ['newest', 'newest', 'newest'])
  })

  // What was typed stays in this browser with the reply it answers (D-75 item 2), and may be read back long after.
  test(`an answer kept in this browser goes to the topic when its person is blocked before it is opened again ${where}`, async ({ page }) => {
    const { server, list, bar, box, send } = await openReplies(page, inSheet, postId => byBob(replies(postId, 2), 1),
      () => serveBlockedAuthor(page, BOB, false))
    const kept = () => page.evaluate(() => localStorage.getItem('kept_input_v1') || '')
    await list.locator('.cs-item').first().locator('.cs-reply-btn').click()
    await box.fill(TYPED)
    await expect.poll(kept).toContain(replyId(1))
    if (inSheet) await page.locator('.comment-mask').click({ position: { x: 10, y: 10 } })
    else await page.getByRole('button', { name: text('a11y.back'), exact: true }).click()
    await expect(box).toHaveCount(0)
    await block(page, BOB)
    if (inSheet) await page.locator('.post-card').getByRole('button', { name: text('a11y.comment'), exact: true }).click()
    else await page.evaluate(hash => { window.location.hash = hash }, `#/pages/post/index?id=${TOPIC.id}`)

    await expect(box).toHaveValue(TYPED)
    await expect.poll(() => announced(page)).toContain(text('plaza.replyTargetBlocked'))
    await expect(bar).toHaveCount(0)
    // What is kept from now on is the text alone.
    await expect.poll(kept).not.toContain(replyId(1))
    expect(await kept()).toContain(TYPED)
    await send.click()
    await expect.poll(() => server.writes.length).toBe(1)
    expect(server.writes[0]).toMatchObject({ content: TYPED, parent_comment_id: null, reply_to_comment_id: null })
  })

  // The same topic can be open twice, one page above the other, and both keep what is typed under one name.
  test(`a text typed later on another page of the topic stays kept when the person answered here is blocked ${where}`, async ({ page }) => {
    const { list, bar, box } = await openReplies(page, inSheet, postId => byBob(replies(postId, 2), 1),
      () => serveBlockedAuthor(page, BOB, false))
    const kept = () => page.evaluate(() => localStorage.getItem('kept_input_v1') || '')
    await list.locator('.cs-item').first().locator('.cs-reply-btn').click()
    await box.fill(TYPED)
    await expect.poll(kept).toContain(replyId(1))

    // The page above opens with the text kept below. There its reader answers the topic, in other words.
    await navigateTo(page, `/pages/post/index?id=${(inSheet ? UPDATE : TOPIC).id}`)
    await expect.poll(() => page.evaluate(() => (window as unknown as { getCurrentPages(): unknown[] }).getCurrentPages().length)).toBe(2)
    const above = page.locator('.input-wrapper')
    await expect(above.locator('textarea')).toHaveValue(TYPED)
    await expect(above.locator('.reply-bar')).toHaveText(replyingTo(`@${BOB_NAME}`))
    await above.locator('.reply-x').click()
    await above.locator('textarea').fill(LATER)
    await expect.poll(kept).toContain(LATER)
    expect(await kept()).not.toContain(replyId(1))

    await block(page, BOB)
    await expect(page.locator('.comments-section .cs-item').first()).toHaveText(text('plaza.blockedUser'))
    expect(await kept()).toContain(LATER)

    // The page below has let go of the person and holds its own text. Answering somebody else there types nothing.
    await page.goBack()
    await expect(bar).toHaveCount(0)
    await expect(box).toHaveValue(TYPED)
    await list.locator('.cs-item').nth(1).locator('.cs-reply-btn').click()
    await expect(bar).toHaveCount(1)
    expect(await kept()).toContain(LATER)
    await page.reload({ waitUntil: 'networkidle' })
    if (inSheet) await page.locator('.post-card').getByRole('button', { name: text('a11y.comment'), exact: true }).click()
    await expect(box).toHaveValue(LATER)
    await expect(bar).toHaveCount(0)
  })

  for (const [what, sends, blocks] of [
    ['another reply picked there for the same text stays', false, true],
    ['a text sent from there is not kept again', true, true],
    ['the text sent from there, another reply picked for what this box still holds is kept', true, false],
  ] as const) {
    test(`the topic open above as well, ${blocks ? 'the person answered here is blocked' : 'the reader goes on here'}: ${what} ${where}`, async ({ page }) => {
      const { server, list, bar, box } = await openReplies(page, inSheet, postId => byBob(replies(postId, 2), 1),
        () => serveBlockedAuthor(page, BOB, false))
      const kept = () => page.evaluate(() => localStorage.getItem('kept_input_v1') || '')
      await list.locator('.cs-item').first().locator('.cs-reply-btn').click()
      await box.fill(TYPED)
      await expect.poll(kept).toContain(replyId(1))
      await navigateTo(page, `/pages/post/index?id=${(inSheet ? UPDATE : TOPIC).id}`)
      await expect.poll(() => page.evaluate(() => (window as unknown as { getCurrentPages(): unknown[] }).getCurrentPages().length)).toBe(2)
      const above = page.locator('.input-wrapper')
      await expect(above.locator('textarea')).toHaveValue(TYPED)
      await expect(above.locator('.reply-bar')).toHaveText(replyingTo(`@${BOB_NAME}`))
      if (sends) {
        await above.locator('.send-btn').click()
        await expect(above.locator('textarea')).toHaveValue('')
        expect(server.writes).toHaveLength(1)
        expect(await kept()).not.toContain(TYPED)
      } else {
        await page.locator('.comments-section .cs-item').nth(1).locator('.cs-reply-btn').click()
        await expect.poll(kept).toContain(replyId(2))
      }

      if (blocks) {
        await block(page, BOB)
        await expect(page.locator('.comments-section .cs-item').first()).toHaveText(text('plaza.blockedUser'))
        if (sends) return expect(await kept()).not.toContain(TYPED)
        expect(await kept()).toContain(replyId(2))
      }
      await page.goBack()
      await expect(box).toHaveValue(TYPED)
      if (!blocks) await list.locator('.cs-item').nth(1).locator('.cs-reply-btn').click()
      await expect.poll(kept).toContain(replyId(2))
      await page.reload({ waitUntil: 'networkidle' })
      if (inSheet) await page.locator('.post-card').getByRole('button', { name: text('a11y.comment'), exact: true }).click()
      await expect(box).toHaveValue(TYPED)
      await expect(bar).toHaveText(replyingTo('@Topic Author'))
    })
  }

  test(`the author of the topic is blocked on their profile while a reply is being written: nothing goes to them, and the text stays ${where}`, async ({ page }) => {
    const { server, box, send } = await openReplies(page, inSheet, postId => byBob(replies(postId, 2), 1), async () => {
      await serveBlockedAuthor(page, AUTHOR, false)
      await serveProfiles(page)
    })
    await box.fill(TYPED)
    await blockOnProfile(page, AUTHOR)
    if (inSheet) {
      await send.click()
      await expect.poll(() => announced(page)).toContain(text('plaza.blockedAuthor'))
      await expect(box).toHaveValue(TYPED)
    } else await expect(box).toHaveCount(0)
    expect(server.writes).toEqual([])
    expect(await page.evaluate(() => localStorage.getItem('kept_input_v1') || '')).toContain(TYPED)
  })

  test(`a reply that is on its way when its person gets blocked is sent, and leaves the box ${where}`, async ({ page }) => {
    const { server, list, bar, box, send, line } = await openReplies(page, inSheet, postId => byBob(replies(postId, 2), 1),
      () => serveBlockedAuthor(page, BOB, false))
    await list.locator('.cs-item').first().locator('.cs-reply-btn').click()
    await box.fill(TYPED)
    const write = server.holdNextWrite('answered')
    await send.click()
    await write.asked
    await block(page, BOB)
    await expect(list.locator('.cs-item').first()).toHaveText(text('plaza.blockedUser'))
    write.release()
    await expect.poll(() => announced(page)).toContain(text('plaza.commented'))
    await expect(box).toHaveValue('')
    for (const part of [bar, line]) await expect(part).toHaveCount(0)
    await expect(list.locator('.cs-item', { hasText: TYPED })).toHaveCount(1)
    expect(server.writes).toHaveLength(1)
    expect(server.writes[0]).toMatchObject({ parent_comment_id: replyId(1), reply_to_comment_id: replyId(1) })
  })

  for (const [during, by] of [[false, 'the line'], [false, 'Send'], [false, 'Enter'], [true, 'the line']] as const) {
    for (const outcome of ['stored, answer lost', 'not stored'] as const) {
      const stored = outcome !== 'not stored'
      test(`a reply that got no answer and was ${stored ? 'stored' : 'not stored'} is ${stored ? 'found' : 'not sent again'} by ${by} once its person is blocked ${during ? 'while it is sent' : 'afterwards'} ${where}`, async ({ page }) => {
        if (by === 'Enter') await page.setViewportSize({ width: 1280, height: 800 })
        const { server, list, bar, box, send, line } = await openReplies(page, inSheet, postId => byBob(replies(postId, 2), 1),
          () => serveBlockedAuthor(page, BOB, false))
        await list.locator('.cs-item').first().locator('.cs-reply-btn').click()
        await box.fill(TYPED)
        const write = server.holdNextWrite(outcome)
        await send.click()
        await write.asked
        if (during) await block(page, BOB)
        write.release()
        await expect(line).toBeVisible()
        if (!during) await block(page, BOB)

        // Nothing says yet whether it was stored, so all of it stays. Only the name is gone.
        await expect(bar).toHaveText(replyingTo(text('plaza.blockedUser')))
        await expect(list.locator('.cs-item').first()).toHaveText(text('plaza.blockedUser'))
        await expect(box).toHaveValue(TYPED)
        await expect(line).toBeVisible()
        if (by === 'the line') await line.click()
        else if (by === 'Send') await send.click()
        else await box.press('Enter')
        await expect(line).toHaveCount(0)
        await expect(bar).toHaveCount(0)
        // The thread was read once more to find out, and nothing was sent.
        expect(server.reads).toEqual(['newest', 'newest'])
        expect(server.writes).toHaveLength(1)
        const own = list.locator('.cs-item', { hasText: TYPED })
        if (stored) {
          await expect.poll(() => announced(page)).toEqual([text('plaza.commented')])
          await expect(own).toHaveCount(1)
          await expect(box).toHaveValue('')
          expect(server.writes).toHaveLength(1)
          return
        }
        await expect.poll(() => announced(page)).toEqual([text('plaza.replyTargetBlocked')])
        expect(await toastInSight(page)).toBe(true)
        await expect(own).toHaveCount(0)
        await expect(box).toHaveValue(TYPED)
        await expect(send).toHaveAttribute('aria-disabled', 'false')
        await send.click()
        await expect.poll(() => server.writes.length).toBe(2)
        await expect(own).toHaveCount(1)
        await expect(box).toHaveValue('')
        expect(server.writes[1]).toMatchObject({ content: TYPED, parent_comment_id: null, reply_to_comment_id: null })
      })
    }
  }
}

// Only the topic page shows the text while it is being sent, with the replies under it to pick from.
test('another reply picked while a send is out, and another once it has been answered: what the box still holds is kept', async ({ page }) => {
  const { server, bar, box, send } = await openReplies(page, false, postId => byBob(replies(postId, 3), 1),
    () => serveBlockedAuthor(page, BOB, false))
  const kept = () => page.evaluate(() => localStorage.getItem('kept_input_v1') || '')
  // By its id: the reply that is sent takes its place under the first one.
  const answer = (n: number) => page.locator(`[id="reply-${replyId(n)}"] .cs-reply-btn`).click()
  await answer(1)
  await box.fill(TYPED)
  const write = server.holdNextWrite('answered')
  await send.click()
  await write.asked
  await answer(2)
  write.release()
  await expect.poll(() => announced(page)).toContain(text('plaza.commented'))
  await expect(box).toHaveValue(TYPED)
  await answer(3)
  await expect.poll(kept).toContain(replyId(3))
  await page.reload({ waitUntil: 'networkidle' })
  await expect(box).toHaveValue(TYPED)
  await expect(bar).toHaveCount(1)
})

test('a reply being written to the author of the topic is there again once they are unblocked on the page', async ({ page }) => {
  const { server, list, bar, box, send } = await openReplies(page, false, postId => replies(postId, 2), async () => {
    await serveBlockedAuthor(page, AUTHOR, false)
    await serveProfiles(page)
  })
  await list.locator('.cs-item').nth(1).locator('.cs-reply-btn').click()
  await box.fill(TYPED)
  await blockOnProfile(page, AUTHOR)
  const unblock = page.getByRole('button', { name: text('plaza.unblock'), exact: true })
  await expect(unblock).toBeVisible()
  await expect(page.locator('.input-wrapper')).toHaveCount(0)
  await unblock.click()
  await expect(bar).toHaveText(replyingTo('@Topic Author'))
  await expect(box).toHaveValue(TYPED)
  await send.click()
  await expect.poll(() => server.writes.length).toBe(1)
  expect(server.writes[0]).toMatchObject({ content: `@Topic Author ${TYPED}`, parent_comment_id: replyId(2), reply_to_comment_id: replyId(2) })
})

for (const elsewhere of [false, true]) {
  const way = elsewhere ? 'in the list of blocked people' : 'on the page'

  test(`a draft that came back to the blocked author's own reply answers it once they are unblocked ${way}`, async ({ page }) => {
    await installTopicFixture(page, { user: null })
    // All the replies are on the newest page.
    const server = await serveReplyPages(page, replies(TOPIC.id, 6))
    await serveSignIn(page)
    await serveBlockedAuthor(page)
    await serveProfiles(page)
    await page.goto(topicUrl(), { waitUntil: 'networkidle' })
    const box = page.locator('.input-wrapper textarea')
    await box.fill(TYPED)
    await page.locator(`[id="reply-${replyId(5)}"] .cs-reply-btn`).click()
    await expect(page).toHaveURL(/pages\/login\/index\?intent=[A-Za-z0-9_-]{12,80}$/)
    await signInWithPassword(page)
    // The page shows this once it has read the replies and looked for the one the draft answered.
    const notice = page.locator('uni-modal')
    await expect(notice.locator('.uni-modal__bd')).toHaveText(TYPED)
    await notice.getByText(text('a11y.close'), { exact: true }).click()

    const unblock = page.getByRole('button', { name: text('plaza.unblock'), exact: true })
    await expect(unblock).toBeVisible()
    if (elsewhere) await unblockInList(page)
    else await unblock.click()
    await expect(page.locator('.reply-bar')).toHaveText(replyingTo(`@${FIFTH}`))
    await expect(box).toHaveValue(TYPED)
    // Everything the page has said since it was opened: nothing about the reply or its author.
    const said = await announced(page)
    for (const key of ['plaza.replyTargetBlocked', 'plaza.blockedAuthor', 'plaza.replyTargetGone']) expect(said).not.toContain(text(key))
    await page.locator('.send-btn').click()
    await expect.poll(() => server.writes.length).toBe(1)
    expect(server.writes[0]).toMatchObject({ parent_comment_id: replyId(5), reply_to_comment_id: replyId(5) })
  })
}

test('a link to a reply opens on it after its topic author is unblocked in the list of blocked people', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.clock.install({ time: new Date('2026-12-24T12:00:00Z') })
  await installTopicFixture(page)
  const server = await serveReplyPages(page, replies(TOPIC.id, 60))
  await serveBlockedAuthor(page)
  await serveProfiles(page)
  await page.goto(topicUrl(`&comment=${replyId(55)}`), { waitUntil: 'networkidle' })
  await expect(page.getByRole('button', { name: text('plaza.unblock'), exact: true })).toBeVisible()
  // The page opens on the reply while the read on the return is out, and stays on it once that read is in. The reply is
  // marked for two seconds from the return: the clock stands still from then on, so the mark lasts to the end.
  const reread = holdReturnRead(page, server)
  await unblockInList(page, async () => {
    await expect(page.getByRole('dialog')).toBeHidden()
    await page.clock.pauseAt(new Date('2026-12-24T12:10:00Z'))
  })
  await reread.asked
  const target = page.locator(`[id="reply-${replyId(55)}"]`)
  await expect(target).toHaveClass(/cs-item--anchor/)
  await expect(target).toBeInViewport()
  await settle(page)
  const place = Math.round((await target.boundingBox())!.y)
  await reread.answer()
  await expect(target).toHaveClass(/cs-item--anchor/)
  await expect(target).toBeInViewport()
  await settle(page)
  expect(Math.round((await target.boundingBox())!.y)).toBe(place)
  expect(server.reads).toEqual(['newest', 'newest'])
})

/*
 * In the reply sheet a long press or Shift+F10 opens the menu of a reply. The menu lies over the sheet,
 * in a wide window and on a phone held sideways as well, and the dialog an entry leads to lies over the menu.
 */
const menu = (page: Page) => page.locator('.uni-actionsheet_toggle')
const entry = (page: Page, key: string) => menu(page).getByText(text(key), { exact: true })
// What a press in the middle of each entry meets: the words of the entry, or what lies over it.
const pressMeets = (page: Page) => menu(page).locator('.uni-actionsheet__cell:not(:empty)').filter({ visible: true })
  .evaluateAll(cells => cells.map(cell => {
    const box = cell.getBoundingClientRect()
    const top = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)
    return cell.contains(top) ? cell.textContent : `${cell.textContent} under ${top?.tagName}.${top?.className}`
  }))
async function menuFromKey(page: Page, reply: Locator) {
  await reply.focus()
  await page.keyboard.press('Shift+F10')
  await expect(menu(page)).toHaveCount(1)
}

for (const [width, height] of [[390, 844], [844, 390], [768, 1024], [1280, 800]] as const) {
  // uni hides its Cancel from 500 by 500 px on.
  const labels = (...keys: string[]) => [...keys.map(text), ...(Math.min(width, height) < 500 ? ['Cancel'] : [])]

  test(`every entry of a reply's menu can be pressed over the reply sheet at ${width} by ${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    const reports: string[] = []
    const { list } = await openReplies(page, true, postId => replies(postId, 2), async () => {
      await page.route('**/rest/v1/reports**', route => {
        const sent = route.request().method() === 'POST' ? route.request().postDataJSON() : null
        if (sent) reports.push(`${sent.target_type} ${numbered(sent.target_id)}: ${sent.reason}`)
        return route.fulfill({ status: 201, contentType: 'application/json', body: '[]' })
      })
    })
    await menuFromKey(page, list.locator('.cs-item').first())
    await expect.poll(() => pressMeets(page)).toEqual(labels('plaza.reply', 'plaza.reportComment', 'plaza.reportUser'))
    await entry(page, 'plaza.reportComment').click()
    await expect.poll(() => pressMeets(page)).toEqual(labels('report.reasonSpam', 'report.reasonProhibited', 'report.reasonMisleading', 'report.reasonOther'))
    await entry(page, 'report.reasonOther').click()
    await page.getByRole('button', { name: text('welcome.skip'), exact: true }).click()
    await expect.poll(() => reports).toEqual([`comment 1: ${text('report.reasonOther')}`])
  })

  test(`a press beside a reply's menu closes the menu and leaves the reply sheet open at ${width} by ${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    const { list, bar } = await openReplies(page, true, postId => replies(postId, 2), async () => {})
    const reply = list.locator('.cs-item').first()
    await reply.dispatchEvent('touchstart')
    await expect(menu(page)).toHaveCount(1)
    // Here a press that gets past the menu closes the sheet.
    await page.mouse.click(4, 4)
    await expect(menu(page)).toHaveCount(0)
    await menuFromKey(page, reply)
    await entry(page, 'plaza.reply').click()
    await expect(bar).toHaveText(replyingTo('@Topic Author'))
  })
}

test('whether to delete a reply is asked over its menu', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  const { list } = await openReplies(page, true, postId => replies(postId, 2).map(row => ({ ...row, user_id: READER })), async () => {})
  await menuFromKey(page, list.locator('.cs-item').first())
  // A menu that closes stays a moment longer. Here its mask stays for good.
  await page.addStyleTag({ content: '.uni-actionsheet__mask { display: block !important; }' })
  await entry(page, 'plaza.delete').click()
  const question = page.locator('uni-modal')
  await expect(question).toContainText(text('plaza.commentDeleteConfirm'))
  await expect(page.locator('.uni-actionsheet__mask')).toBeVisible()
  await question.locator('.uni-modal__btn_default').click()
  await expect(question).toBeHidden()
})

/*
 * D-78 item 20: back on a topic from another page, its replies and its count are read again. What the reader has on
 * the page (the earlier replies read, the text typed, the reply answered, a thread unfolded, the place in the list) stays.
 */
test.describe('back on a topic, its replies are read again', () => {
  // Reply 230 has four replies under it, on the newest page: one of them is folded until its thread is unfolded.
  const threaded = () => replies(TOPIC.id, 250, { 241: 230, 242: 230, 243: 230, 244: 230 })
  const row = (page: Page, n: number) => page.locator(`[id="reply-${replyId(n)}"]`)
  const written = (n: number) => ({ ...replies(TOPIC.id, n)[n - 1], content: 'Written while the reader was away' })

  async function openAndSettle(page: Page) {
    await page.setViewportSize({ width: 390, height: 844 })
    const fixture = await installTopicFixture(page)
    fixture.topic.comment_count = 250
    const server = await serveReplyPages(page, threaded())
    await serveProfiles(page)
    await page.goto(topicUrl(), { waitUntil: 'networkidle' })
    await page.locator('[data-test=earlier-replies]').getByRole('button').click()
    await expect(row(page, 51)).toHaveCount(1)
    await row(page, 200).locator('.cs-reply-btn').click()
    await page.locator('.input-wrapper textarea').fill(TYPED)
    await page.locator('.cs-expand-link').click()
    await expect(row(page, 244)).toBeVisible()
    await row(page, 120).scrollIntoViewIfNeeded()
    // The same element after the return: the rows were not drawn anew.
    await row(page, 120).evaluate(element => { element.dataset.seen = 'before' })
    await settle(page)
    const place = (await row(page, 120).boundingBox())!.y
    const count = await page.locator('.comments-section .cs-item').count()
    return { fixture, server, place, count }
  }
  async function awayAndBack(page: Page, meanwhile: () => void) {
    await navigateTo(page, `/pages/seller/index?id=${AUTHOR}`)
    const theirs = page.locator('.secondary-page--seller')
    await expect(theirs.locator('.back-btn')).toBeVisible()
    meanwhile()
    await theirs.locator('.back-btn').click()
    await expect(theirs).toHaveCount(0)
  }

  for (const closed of [true, false]) {
    test(`a reply written while the reader was on another page is there on the return${closed ? ', and so is the closing of the topic' : ''}`, async ({ page }) => {
      const { fixture, server, place, count } = await openAndSettle(page)
      await awayAndBack(page, () => {
        server.rows = [...server.rows, written(251)]
        fixture.topic.comment_count = 251
        if (closed) fixture.topic.locked_at = '2026-11-03T00:00:00Z'
      })
      await expect(page.locator('.comments-section .cs-title')).toContainText('(251)')
      await expect(row(page, 251)).toHaveCount(1)
      await expect(page.locator('.comments-section .cs-item')).toHaveCount(count + 1)
      if (closed) {
        await expect(page.locator('[data-test="reply-locked"]')).toBeVisible()
      } else {
        await expect(page.locator('.input-wrapper textarea')).toHaveValue(TYPED)
        await expect(page.locator('.reply-bar')).toHaveText(replyingTo('@Topic Author'))
      }
      await expect(row(page, 244)).toBeVisible()
      await expect(row(page, 120)).toHaveAttribute('data-seen', 'before')
      // A closed topic draws no Reply in the rows, which moves them a little: the row is still in view.
      if (closed) await expect(row(page, 120)).toBeInViewport()
      else await expect.poll(async () => Math.round((await row(page, 120).boundingBox())!.y)).toBe(Math.round(place))
      expect(server.reads).toEqual(['newest', 'before 151', 'newest'])
    })
  }

  test('a read on the return that fails leaves the replies as they were and says nothing', async ({ page }) => {
    const { server, place, count } = await openAndSettle(page)
    const failedRead = await countAnswersRead(page, 'post_comments', 500)
    await awayAndBack(page, () => { server.failOnce.add('newest') })
    // The page has read the failed answer, and has done with it what it does.
    await expect(failedRead).toHaveAttribute('data-answers-read', '1')
    expect(server.reads).toEqual(['newest', 'before 151', 'newest'])
    await expect(page.locator('.comments-section .cs-item')).toHaveCount(count)
    await expect(page.locator('.cs-error')).toHaveCount(0)
    await expect(page.locator('.input-wrapper textarea')).toHaveValue(TYPED)
    await expect(row(page, 120)).toHaveAttribute('data-seen', 'before')
    await settle(page)
    expect(Math.round((await row(page, 120).boundingBox())!.y)).toBe(Math.round(place))
    expect(await announced(page)).toEqual([])
  })
})

/*
 * D-78 item 30 e: the reply box keeps what the reader picked while a send or the read of a retry was out, and a reply
 * noted in the sheet is looked up again once the author of its update is unblocked.
 */
test.describe('what the reply box keeps around a send', () => {
  const kept = (page: Page) => page.evaluate(() => localStorage.getItem('kept_input_v1') || '')
  const unblock = (page: Page, person: string) => page.evaluate(async id => {
    const modulePath = '/src/composables/useModeration.ts'
    const { useModeration } = await import(modulePath)
    await useModeration().unblockUser(id)
  }, person)

  // The topic page only: the sheet empties its box when the send starts, so no text waits there for another reply.
  for (const outcome of ['answered', 'not stored'] as const) {
    test(`another reply picked while a send is out is answered on the topic opened again (send ${outcome})`, async ({ page }) => {
      const { server, bar, box, send, line } = await openReplies(page, false, postId => byBob(replies(postId, 3), 2), async () => {})
      const answer = (n: number) => page.locator(`[id="reply-${replyId(n)}"] .cs-reply-btn`).click()
      await answer(1)
      await box.fill(TYPED)
      const write = server.holdNextWrite(outcome)
      await send.click()
      await write.asked
      await answer(2)
      await expect(bar).toHaveText(replyingTo(`@${BOB_NAME}`))
      write.release()
      if (outcome === 'answered') await expect.poll(() => announced(page)).toContain(text('plaza.commented'))
      else await expect(line).toBeVisible()
      await expect(send).not.toHaveClass(/disabled/)
      await page.getByRole('button', { name: text('a11y.back'), exact: true }).click()
      await expect(box).toHaveCount(0)
      await page.evaluate(hash => { window.location.hash = hash }, `#/pages/post/index?id=${TOPIC.id}`)
      await expect(box).toHaveValue(TYPED)
      await expect(bar).toHaveText(replyingTo(`@${BOB_NAME}`))
    })
  }

  test('a reply noted in the sheet is looked up once the author of its update is unblocked, and Send works', async ({ page }) => {
    const { server, list, bar, box, send } = await openReplies(page, true, postId => replies(postId, 250), () => serveBlockedAuthor(page, AUTHOR, false))
    await list.locator('[data-test=earlier-replies]').getByRole('button').click()
    await list.locator(`[data-id="${replyId(120)}"] .cs-reply-btn`).click()
    await box.fill(TYPED)
    await expect.poll(() => kept(page)).toContain(replyId(120))
    await page.locator('.comment-mask').click({ position: { x: 10, y: 10 } })
    await expect(box).toHaveCount(0)
    const first = server.hold('newest')
    await page.locator('.post-card').getByRole('button', { name: text('a11y.comment'), exact: true }).click()
    await first.asked
    await block(page, AUTHOR)
    first.release()
    await expect(box).toHaveValue(TYPED)
    await expect(send).toHaveAttribute('aria-disabled', 'true')
    await unblock(page, AUTHOR)
    await expect(bar).toHaveText(replyingTo('@Topic Author'))
    await expect(send).toHaveAttribute('aria-disabled', 'false')
    await send.click()
    await expect.poll(() => server.writes.length).toBe(1)
    expect(server.writes[0]).toMatchObject({ content: `@Topic Author ${TYPED}`, reply_to_comment_id: replyId(120) })
  })

  test('the lookup of a retry that ends after the author of the topic is blocked says nothing', async ({ page }) => {
    const { server, list, box, send, line } = await openReplies(page, false, postId => replies(postId, 250), () => serveBlockedAuthor(page, AUTHOR, false))
    await list.locator('[data-test=earlier-replies]').getByRole('button').click()
    await page.locator(`[id="reply-${replyId(120)}"] .cs-reply-btn`).click()
    await box.fill(TYPED)
    await expect.poll(() => kept(page)).toContain(replyId(120))
    // Opened again while the replies cannot be read: the reply answered stays noted, and Send goes to the topic.
    server.failOnce.add('newest')
    await page.reload({ waitUntil: 'networkidle' })
    await expect(page.locator('.cs-error')).toBeVisible()
    await expect(box).toHaveValue(TYPED)
    const write = server.holdNextWrite('not stored')
    await send.click()
    await write.asked
    write.release()
    await expect(line).toBeVisible()
    const lookup = server.hold('id 120')
    await line.click()
    await lookup.asked
    await block(page, AUTHOR)
    const said = (await announced(page)).filter(message => message === text('error.loadFailed')).length
    const answered = page.waitForResponse(response => response.url().includes(`id=eq.${replyId(120)}`))
    lookup.release()
    await (await answered).finished()
    await expect(page.getByRole('button', { name: text('plaza.unblock'), exact: true })).toBeVisible()
    expect((await announced(page)).filter(message => message === text('error.loadFailed')).length).toBe(said)
    expect(server.writes).toHaveLength(1)
  })
})

/*
 * D-78 item 30 e 3 and e 4: where the page itself empties or fills the reply box again, what the same topic open on
 * another page has kept since stays kept; the x on the bar over the box lets the reply go as the reader's own choice.
 */
test.describe('what the page itself does to the reply box', () => {
  const kept = (page: Page) => page.evaluate(() => localStorage.getItem('kept_input_v1') || '')
  const pagesOpen = (page: Page) => page.evaluate(() => (window as unknown as { getCurrentPages(): unknown[] }).getCurrentPages().length)
  async function openAgain(page: Page, inSheet: boolean) {
    await page.reload({ waitUntil: 'networkidle' })
    if (inSheet) await page.locator('.post-card').getByRole('button', { name: text('a11y.comment'), exact: true }).click()
  }

  for (const inSheet of [false, true]) {
    const where = inSheet ? 'in the reply sheet' : 'on the topic page'
    // The topic page empties its box once the send is answered. The sheet empties it when the send starts, and fills it
    // again when the send fails.
    const outcome = inSheet ? 'not stored' : 'answered'

    test(`a text kept by the topic opened above while a send is out below stays kept when that send ends ${where}`, async ({ page }) => {
      const { server, box, send, line } = await openReplies(page, inSheet, postId => replies(postId, 2), async () => {})
      await box.fill(TYPED)
      const write = server.holdNextWrite(outcome)
      await send.click()
      await write.asked
      await navigateTo(page, `/pages/post/index?id=${(inSheet ? UPDATE : TOPIC).id}`)
      await expect.poll(() => pagesOpen(page)).toBe(2)
      const above = page.locator('.input-wrapper textarea')
      await expect(above).toHaveValue('')
      await above.fill(LATER)
      await expect.poll(() => kept(page)).toContain(LATER)

      write.release()
      if (!inSheet) await expect.poll(() => announced(page)).toContain(text('plaza.commented'))
      await page.goBack()
      if (inSheet) {
        await expect(line).toBeVisible()
        await expect(box).toHaveValue(TYPED)
      } else await expect(box).toHaveValue('')
      expect(await kept(page)).toContain(LATER)
      await openAgain(page, inSheet)
      await expect(box).toHaveValue(LATER)
    })

    test(`the x on the bar lets the reply go for the reader after the reply answered below is deleted ${where}`, async ({ page }) => {
      let server!: ReplyServer
      const parts = await openReplies(page, inSheet,
        postId => replies(postId, 2).map(row => (numbered(row.id) === 1 ? { ...row, user_id: READER } : row)), async () => {
          // A reply the reader deletes is not in what the server answers next.
          await page.route('**/rest/v1/post_comments?**', route => {
            if (route.request().method() !== 'DELETE') return route.fallback()
            const gone = new URL(route.request().url()).searchParams.get('id')
            server.rows = server.rows.filter(row => `eq.${row.id}` !== gone)
            return route.fulfill({ status: 204, body: '' })
          })
        })
      server = parts.server
      const { list, bar, box } = parts
      // Below, the reader answers their own reply. Above, the same text answers another one.
      await list.locator('.cs-item').first().locator('.cs-reply-btn').click()
      await box.fill(TYPED)
      await expect.poll(() => kept(page)).toContain(replyId(1))
      await navigateTo(page, `/pages/post/index?id=${(inSheet ? UPDATE : TOPIC).id}`)
      await expect.poll(() => pagesOpen(page)).toBe(2)
      await expect(page.locator('.input-wrapper textarea')).toHaveValue(TYPED)
      await expect(page.locator('.reply-bar')).toHaveCount(1)
      await page.locator('.comments-section .cs-item').nth(1).locator('.cs-reply-btn').click()
      await expect.poll(() => kept(page)).toContain(replyId(2))
      await page.goBack()
      await expect(box).toHaveValue(TYPED)

      const own = list.locator('.cs-item').first()
      if (inSheet) await menuFromKey(page, own)
      else await own.locator('.cs-more').click()
      await entry(page, 'plaza.delete').click()
      await page.locator('uni-modal .uni-modal__btn_primary').click()
      await expect(list.locator('.cs-item')).toHaveCount(1)
      await expect(bar).toHaveCount(1)
      await bar.locator(inSheet ? '.ci-reply-x' : '.reply-x').click()
      await expect(bar).toHaveCount(0)
      await expect.poll(() => kept(page)).not.toContain(replyId(2))
      expect(await kept(page)).toContain(TYPED)
      await openAgain(page, inSheet)
      await expect(box).toHaveValue(TYPED)
      await expect(list.locator('.cs-item')).toHaveCount(1)
      await expect(bar).toHaveCount(0)
    })

    for (const by of ['the line', 'Send'] as const) {
      test(`a retry by ${by} that finds its reply stored keeps the text the topic opened above kept since ${where}`, async ({ page }) => {
        const { server, box, send, line } = await openReplies(page, inSheet, postId => replies(postId, 2), async () => {})
        await box.fill(TYPED)
        const write = server.holdNextWrite('stored, answer lost')
        await send.click()
        await write.asked
        write.release()
        await expect(line).toBeVisible()
        await navigateTo(page, `/pages/post/index?id=${(inSheet ? UPDATE : TOPIC).id}`)
        await expect.poll(() => pagesOpen(page)).toBe(2)
        const above = page.locator('.input-wrapper textarea')
        await expect(above).toHaveValue(TYPED)
        await above.fill(LATER)
        await expect.poll(() => kept(page)).toContain(LATER)
        const readsBefore = server.reads.length
        await page.goBack()
        await expect(box).toHaveValue(TYPED)
        // The topic page reads its replies again on the return; the retry comes after that read.
        if (!inSheet) await expect.poll(() => server.reads.length).toBe(readsBefore + 1)

        if (by === 'the line') await line.click()
        else await send.click()
        await expect.poll(() => announced(page)).toContain(text('plaza.commented'))
        await expect(line).toHaveCount(0)
        await expect(box).toHaveValue('')
        expect(server.writes).toHaveLength(1)
        expect(await kept(page)).toContain(LATER)
        await openAgain(page, inSheet)
        await expect(box).toHaveValue(LATER)
      })
    }
  }
})

/*
 * D-78 item 20: what the return to a topic does not read again. A topic whose author the reader has blocked shows none
 * of it; a topic found gone while a reply is being sent stays as it is until that send has ended.
 */
test.describe('back on a topic, what is not read again', () => {
  test('back on a topic after blocking its author on their profile, its replies are not read again', async ({ page }) => {
    const { server, box } = await openReplies(page, false, postId => replies(postId, 2), async () => {
      await serveBlockedAuthor(page, AUTHOR, false)
      await serveProfiles(page)
    })
    await blockOnProfile(page, AUTHOR)
    const unblock = page.getByRole('button', { name: text('plaza.unblock'), exact: true })
    await expect(unblock).toBeVisible()
    await unblock.click()
    await expect(box).toBeVisible()
    expect(server.reads).toEqual(['newest'])
  })

  test('a topic found gone by the read on the return is not opened anew while a reply is being sent', async ({ page }) => {
    const fixture = await installTopicFixture(page)
    fixture.topic.comment_count = 2
    const server = await serveReplyPages(page, replies(TOPIC.id, 2))
    await serveProfiles(page)
    await page.goto(topicUrl(), { waitUntil: 'networkidle' })
    const list = page.locator('.comments-section')
    const box = page.locator('.input-wrapper textarea')
    const likesRead = await countAnswersRead(page, 'post_comment_likes', 200)
    await box.fill(TYPED)
    await navigateTo(page, `/pages/seller/index?id=${AUTHOR}`)
    const theirs = page.locator('.secondary-page--seller')
    await expect(theirs.locator('.back-btn')).toBeVisible()
    // Removed meanwhile: the read on the return finds no topic.
    const reread = server.hold('newest')
    fixture.topic.visible = false
    fixture.state = 'missing'
    await theirs.locator('.back-btn').click()
    await reread.asked
    const write = server.holdNextWrite('answered')
    await page.locator('.send-btn').click()
    await write.asked
    reread.release()
    // The replies read on the return come with the reader's likes of them: once those are read, the read has ended.
    await expect(likesRead).toHaveAttribute('data-answers-read', '1')
    write.release()
    await expect.poll(() => announced(page)).toContain(text('plaza.commented'))
    await expect(list.locator('.cs-item', { hasText: TYPED })).toHaveCount(1)
    await expect(box).toHaveValue('')
  })
})

// Counts on <html> the answers of one table with one status that the page has read. What the page does with such an
// answer follows before the next look.
async function countAnswersRead(page: Page, table: string, status: number) {
  await page.evaluate(([path, code]) => {
    const read = Response.prototype.text
    Response.prototype.text = async function text(this: Response) {
      const body = await read.call(this)
      if (this.status === code && this.url.includes(`/rest/v1/${path}?`)) {
        const marks = document.documentElement.dataset
        marks.answersRead = String(Number(marks.answersRead || 0) + 1)
      }
      return body
    }
  }, [table, status] as const)
  return page.locator('html')
}

/*
 * D-78 item 20: a like or an unlike given to a reply while the read on the return is out is what the reply shows once that
 * read is in, whichever of the two is answered first. A reply nobody touched shows what the server read.
 */
test.describe('a like given while the replies are read again on the return', () => {
  const row = (page: Page, n: number) => page.locator(`[id="reply-${replyId(n)}"]`)
  // The reader's likes as the server keeps them, with the counts of the replies. `frozen` answers the read of the likes as
  // they were when the read of the replies was asked; holdNext() makes the next like or unlike wait for its release.
  async function serveLikes(page: Page, server: ReplyServer, liked: number[]) {
    let next: { noteAsked: () => void; released: Promise<void> } | null = null
    const likes = {
      liked: new Set(liked.map(replyId)), frozen: null as Set<string> | null, writes: 0,
      holdNext(): Held {
        let noteAsked!: () => void
        let release!: () => void
        const asked = new Promise<void>(resolve => { noteAsked = resolve })
        next = { noteAsked, released: new Promise<void>(resolve => { release = resolve }) }
        return { asked, release }
      },
    }
    await page.route(/\/rest\/v1\/post_comment_likes(?:\?|$)/, async route => {
      const request = route.request()
      if (request.method() === 'GET') {
        const ids = [...(likes.frozen ?? likes.liked)].map(comment_id => ({ comment_id }))
        return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(ids) })
      }
      likes.writes += 1
      const adds = request.method() === 'POST'
      const id = adds ? request.postDataJSON().comment_id : new URL(request.url()).searchParams.get('comment_id')!.replace(/^eq\./, '')
      const waiting = next
      next = null
      if (waiting) {
        waiting.noteAsked()
        await waiting.released
      }
      if (adds) likes.liked.add(id)
      else likes.liked.delete(id)
      // New rows: a read of the replies already asked answers the counts it was asked for.
      server.rows = server.rows.map(reply => reply.id === id ? { ...reply, like_count: reply.like_count + (adds ? 1 : -1) } : reply)
      return route.fulfill({ status: adds ? 201 : 204, body: '' })
    })
    return likes
  }

  for (const undo of [false, true]) for (const likeFirst of [true, false]) {
    const what = undo ? 'an unlike' : 'a like'
    test(`${what} answered ${likeFirst ? 'before' : 'after'} the read on the return stays, counted once`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 })
      const fixture = await installTopicFixture(page)
      fixture.topic.comment_count = 2
      // Reply 1 has likes of others; reply 2 is the one the reader likes, or liked before.
      const rows = replies(TOPIC.id, 2).map(reply => ({ ...reply, like_count: numbered(reply.id) === 1 ? 3 : undo ? 1 : 0 }))
      const server = await serveReplyPages(page, rows)
      await serveProfiles(page)
      const likes = await serveLikes(page, server, undo ? [2] : [])
      await page.goto(topicUrl(), { waitUntil: 'networkidle' })
      const heart = row(page, 2).locator('.cs-like-btn')
      await expect(heart).toHaveAttribute('aria-pressed', undo ? 'true' : 'false')

      await navigateTo(page, `/pages/seller/index?id=${AUTHOR}`)
      const theirs = page.locator('.secondary-page--seller')
      await expect(theirs.locator('.back-btn')).toBeVisible()
      // Meanwhile somebody else likes reply 1.
      server.rows = server.rows.map(reply => numbered(reply.id) === 1 ? { ...reply, like_count: 4 } : reply)
      const reread = holdReturnRead(page, server)
      await theirs.locator('.back-btn').click()
      await reread.asked
      likes.frozen = new Set(likes.liked)
      if (likeFirst) {
        await heart.click()
        await expect(heart).toHaveAttribute('aria-pressed', undo ? 'false' : 'true')
        await reread.answer()
      } else {
        const write = likes.holdNext()
        await heart.click()
        await write.asked
        await reread.answer()
        write.release()
      }
      await expect(heart).toHaveAttribute('aria-pressed', undo ? 'false' : 'true')
      if (undo) await expect(row(page, 2).locator('.cs-like-num')).toHaveCount(0)
      else await expect(row(page, 2).locator('.cs-like-num')).toHaveText('1')
      // Control: the reply nobody touched here shows the count read.
      await expect(row(page, 1).locator('.cs-like-num')).toHaveText('4')
      expect(likes.writes).toBe(1)
    })
  }
})

/*
 * D-78 item 20 c: a topic found gone on the return opens anew, as on opening. A text left unsent in its box is offered
 * once with a way to copy it, as a returned draft is.
 */
test.describe('back on a topic that is gone', () => {
  for (const typed of [true, false]) {
    test(`${typed ? 'the unsent text of the box is offered to copy' : 'control: with an empty box nothing is offered'}`, async ({ page }) => {
      const fixture = await installTopicFixture(page)
      fixture.topic.comment_count = 2
      const server = await serveReplyPages(page, replies(TOPIC.id, 2))
      await serveProfiles(page)
      await page.goto(topicUrl(), { waitUntil: 'networkidle' })
      if (typed) await page.locator('.input-wrapper textarea').fill(TYPED)
      await navigateTo(page, `/pages/seller/index?id=${AUTHOR}`)
      const theirs = page.locator('.secondary-page--seller')
      await expect(theirs.locator('.back-btn')).toBeVisible()
      fixture.topic.visible = false
      fixture.state = 'missing'
      await theirs.locator('.back-btn').click()
      await expect(page.locator('.not-found')).toContainText(text('plaza.notFound'))
      expect(server.reads[1]).toBe('newest')
      const dialog = page.locator('uni-modal').filter({ visible: true })
      if (typed) {
        await expect(dialog.locator('.uni-modal__title')).toHaveText(text('plaza.replyDraftUnsent'))
        await expect(dialog.locator('.uni-modal__bd')).toHaveText(TYPED)
        await expect(dialog.locator('.uni-modal__btn_primary')).toHaveText(text('chat.copy'))
      } else {
        await expect(dialog).toHaveCount(0)
      }
    })
  }
})

// A text left in the box of a topic found gone on the return keeps the reply it answers, for when the topic is back.
test.describe('back on a topic that is gone, the reply being written', () => {
  for (const picked of [true, false]) {
    test(`${picked ? 'still answers the reply it was written to once the topic is back' : 'control: written to the topic, still goes to the topic once it is back'}`, async ({ page }) => {
      const fixture = await installTopicFixture(page)
      fixture.topic.comment_count = 2
      await serveReplyPages(page, replies(TOPIC.id, 2))
      await serveProfiles(page)
      await page.goto(topicUrl(), { waitUntil: 'networkidle' })
      if (picked) await page.locator(`[id="reply-${replyId(2)}"] .cs-reply-btn`).click()
      await page.locator('.input-wrapper textarea').fill(TYPED)
      await expect(page.locator('.reply-bar')).toHaveCount(picked ? 1 : 0)
      await navigateTo(page, `/pages/seller/index?id=${AUTHOR}`)
      const theirs = page.locator('.secondary-page--seller')
      await expect(theirs.locator('.back-btn')).toBeVisible()
      fixture.topic.visible = false
      fixture.state = 'hidden'
      await theirs.locator('.back-btn').click()
      await expect(page.locator('[data-test=hidden-notice]')).toBeVisible()
      const dialog = page.locator('uni-modal').filter({ visible: true })
      await dialog.locator('.uni-modal__btn_default').click()
      await expect(dialog).toHaveCount(0)

      fixture.topic.visible = true
      fixture.state = 'active'
      await page.reload({ waitUntil: 'networkidle' })
      await expect(page.locator('.input-wrapper textarea')).toHaveValue(TYPED)
      if (picked) await expect(page.locator('.reply-bar')).toHaveText(replyingTo('@Topic Author'))
      else await expect(page.locator('.reply-bar')).toHaveCount(0)
    })
  }
})
