import { test, expect, type Locator, type Page } from '@playwright/test'
import { installTopicFixture, announced, text, topicUrl, AUTHOR, READER, TOPIC } from './community-topic-fixture'
import { returnFromProvider, serveSignIn, signInWithPassword, type SignInFixture } from './sign-in-fixture'
import { CURRENT_CONSENT_VERSION } from '../src/legal'

/*
 * D-70 V4: a reply written before signing in is still there after signing in.
 *
 * The reply box of a topic, and of an update's reply sheet in the community list, takes text from
 * a signed-out reader. Only "send", or "reply" under another reply, asks for an account. Signing
 * in changes the account, and a change of account empties the box, so the text was gone when the
 * reader came back, and the reply they had tapped "reply" under had never been noted at all.
 *
 * Each case below is walked the way a reader walks it: on the real login page, through the real
 * return. Only the password grant, the provider's part and the tables are answered by the test.
 * Nothing is sent on the reader's behalf: the box is filled again and waits for "send".
 */
const TYPED = 'Written before signing in'
const THIRD = '99999999-9999-4999-8999-999999999999'
const profile = (id: string, nickname: string) => ({ id, nickname, avatar_url: null, is_illini_verified: true, uid: nickname.toLowerCase() })
const UPDATE = { ...TOPIC, id: '66666666-6666-4666-8666-666666666666', title: null, category: null, content: 'A campus update without a title', comment_count: 2 }
const NEWER_UPDATE = { ...UPDATE, id: '66666666-6666-4666-8666-666666666667', content: 'A newer update', comment_count: 0 }
const OTHER_TOPIC = { ...TOPIC, id: '33333333-3333-4333-8333-333333333334', title: 'Another topic altogether' }
const LOGIN_PAGE = /pages\/login\/index\?intent=[A-Za-z0-9_-]{12,80}$/

// Two replies, one under the other, and a record of every reply the page sends.
async function serveReplies(page: Page) {
  const top = {
    id: '44444444-4444-4444-8444-000000000001', user_id: AUTHOR, content: 'The first reply',
    content_i18n: null, parent_comment_id: null as string | null, like_count: 0, created_at: '2026-11-02T00:00:00Z',
    profile: profile(AUTHOR, 'Thread Starter'),
  }
  const nested = {
    ...top, id: '44444444-4444-4444-8444-000000000002', user_id: THIRD, content: 'A reply inside the thread',
    parent_comment_id: top.id, created_at: '2026-11-02T00:01:00Z', profile: profile(THIRD, 'Nested Author'),
  }
  const state = { top, nested, rows: [nested, top], writes: [] as Record<string, unknown>[] }
  await page.route('**/rest/v1/post_comments?**', route => {
    const request = route.request()
    if (request.method() !== 'POST') {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(state.rows) })
    }
    const body = request.postDataJSON()
    state.writes.push(body)
    return route.fulfill({
      status: 201, contentType: 'application/json',
      body: JSON.stringify({
        id: '44444444-4444-4444-8444-000000000101', post_id: body.post_id, user_id: body.user_id, content: body.content,
        content_i18n: null, parent_comment_id: body.parent_comment_id, like_count: 0,
        created_at: new Date().toISOString(), profile: profile(READER, 'Reader'),
      }),
    })
  })
  return state
}
type Replies = Awaited<ReturnType<typeof serveReplies>>

/** The ways a sign-in ends on the page it started from. */
const SIGN_INS: Record<string, (page: Page, signIn: SignInFixture) => Promise<void>> = {
  'a password': page => signInWithPassword(page),
  'a new password': async page => {
    const { sessionFor, SIGN_IN_EMAIL } = await import('./sign-in-fixture')
    const session = sessionFor()
    session.expires_at = Math.floor(Date.now() / 1000) + 365 * 86_400
    session.access_token = [{ alg: 'HS256', typ: 'JWT' }, { sub: READER, exp: session.expires_at }, 'synthetic']
      .map(part => Buffer.from(JSON.stringify(part)).toString('base64url')).join('.')
    await page.route('**/auth/v1/recover**', route => route.fulfill({ contentType: 'application/json', body: '{}' }))
    await page.route('**/auth/v1/verify**', route => route.fulfill({ contentType: 'application/json', body: JSON.stringify(session) }))
    await page.route('**/auth/v1/user**', route => route.fulfill({ contentType: 'application/json', body: JSON.stringify(session.user) }))
    await page.getByRole('textbox', { name: text('login.email'), exact: true }).fill(SIGN_IN_EMAIL)
    await page.locator('.forgot-link').click()
    await expect(page).toHaveURL(/pages\/reset-password\/index\?email=/)
    await page.clock.install()
    await page.getByRole('spinbutton', { name: text('resetPw.code'), exact: true }).fill('123456')
    for (const key of ['resetPw.newPassword', 'resetPw.confirm']) {
      await page.getByRole('textbox', { name: text(key), exact: true }).fill('Synthetic-pass-2')
    }
    await page.locator('.submit-btn').click()
    await expect(page.locator('uni-toast')).toContainText(text('resetPw.success'))
    await page.clock.runFor(1_600)
    await expect(page).toHaveURL(/pages\/login\/index/)
    await page.getByRole('textbox', { name: text('login.password'), exact: true }).fill('Synthetic-pass-2')
    await page.locator('.submit-btn').click()
  },
  // The provider is another site: the app is loaded again, signed in, when it sends the reader back.
  'a provider that reloads the app': page => returnFromProvider(page),
  // A new account has agreed to nothing yet: the consent page stands between the sign-in and the return.
  'a password and the consent page': async (page, signIn) => {
    signIn.profile.tos_version = '0'
    await signInWithPassword(page)
    await expect(page).toHaveURL(/pages\/reconsent\/index/)
    await page.getByRole('button', { name: text('reconsent.accept'), exact: true }).click()
  },
}

const box = (page: Page) => page.locator('.input-wrapper textarea')
const TOPIC_PAGE = new RegExp(`pages/post/index\\?id=${TOPIC.id}$`)

async function openTopicSignedOut(page: Page) {
  await installTopicFixture(page, { user: null })
  const replies = await serveReplies(page)
  const signIn = await serveSignIn(page)
  await page.goto(topicUrl(), { waitUntil: 'networkidle' })
  await expect(page.locator('.cs-item-child')).toContainText(replies.nested.content)
  return { replies, signIn }
}
// Types a reply and asks for it to go out: by "send", or by "reply" under the reply in the thread.
async function typeAndAsk(page: Page, entry: 'send' | 'reply') {
  await box(page).fill(TYPED)
  if (entry === 'send') await page.locator('.send-btn').click()
  else await page.locator('.cs-item-child .cs-reply-btn').click()
  // The address of the login page carries the one-time id and nothing of what was typed.
  await expect(page).toHaveURL(LOGIN_PAGE)
}

for (const entry of ['send', 'reply'] as const) {
  for (const [way, signInBy] of Object.entries(SIGN_INS)) {
    test(`a reply typed signed out is back in the box after "${entry}" and ${way}`, async ({ page }) => {
      const { replies, signIn } = await openTopicSignedOut(page)
      await typeAndAsk(page, entry)
      await signInBy(page, signIn)
      await expect(page).toHaveURL(TOPIC_PAGE)
      await expect(box(page)).toHaveValue(TYPED)
      // "reply" was tapped under one reply: that reply is the one being answered again.
      if (entry === 'reply') await expect(page.locator('.reply-bar')).toContainText('Nested Author')
      else await expect(page.locator('.reply-bar')).toHaveCount(0)
      // Signing in sent nothing. The reader still decides.
      expect(replies.writes).toEqual([])
    })
  }
}

test('the reply that comes back is sent by the reader, to the reply that was being answered', async ({ page }) => {
  const { replies, signIn } = await openTopicSignedOut(page)
  await typeAndAsk(page, 'reply')
  await SIGN_INS['a password'](page, signIn)
  await expect(page.locator('.reply-bar')).toContainText('Nested Author')
  expect(replies.writes).toEqual([])
  await page.locator('.send-btn').click()
  await expect.poll(() => replies.writes.length).toBe(1)
  expect(replies.writes[0]).toMatchObject({
    post_id: TOPIC.id, user_id: READER, parent_comment_id: replies.top.id, reply_to_comment_id: replies.nested.id,
  })
  expect(String(replies.writes[0].content)).toContain(TYPED)
})

test('when the reply that was being answered is gone, the text stays and the reader is told', async ({ page }) => {
  const { replies, signIn } = await openTopicSignedOut(page)
  await typeAndAsk(page, 'reply')
  // Removed while the reader was signing in.
  replies.rows = [replies.top]
  await SIGN_INS['a password'](page, signIn)
  await expect(page).toHaveURL(TOPIC_PAGE)
  await expect(box(page)).toHaveValue(TYPED)
  await expect(page.locator('.cs-item').first()).toContainText(replies.top.content)
  await expect(page.locator('.reply-bar')).toHaveCount(0)
  await expect.poll(() => announced(page)).toContain(text('plaza.replyTargetGone'))
  expect(replies.writes).toEqual([])
})

/*
 * FA2 and its follow-ups: the text is back as soon as the topic or the sheet is, the reply it
 * answered only with the replies. In between, "send" must not send it to the topic itself, and
 * says that it is waiting. Every read of the replies made after holdReplies() waits until the test
 * answers it, with the rows or with a failure; holdAgain() makes the reads after it wait for a new
 * answer. Nothing here waits on a timer.
 */
type RepliesAnswer = 'rows' | 'failure'
async function holdReplies(page: Page) {
  let answer!: (how: RepliesAnswer) => void
  let answered!: Promise<RepliesAnswer>
  const holdAgain = () => { answered = new Promise<RepliesAnswer>(resolve => { answer = resolve }) }
  holdAgain()
  await page.route('**/rest/v1/post_comments?**', async route => {
    if (route.request().method() !== 'GET') return route.fallback()
    if (await answered === 'rows') return route.fallback()
    return route.fulfill({ status: 500, contentType: 'application/json', body: '{"message":"boom"}' })
  })
  return { answer: (how: RepliesAnswer) => answer(how), holdAgain }
}

test.describe('while the replies are still on their way', () => {
  // Back from the sign-in: the topic and the text are there, the replies are not.
  async function returnBeforeTheReplies(page: Page) {
    const { replies, signIn } = await openTopicSignedOut(page)
    await typeAndAsk(page, 'reply')
    const held = await holdReplies(page)
    await SIGN_INS['a password'](page, signIn)
    await expect(page).toHaveURL(TOPIC_PAGE)
    await expect(box(page)).toHaveValue(TYPED)
    await expect(page.locator('.cs-item')).toHaveCount(0)
    await expect(page.locator('.reply-bar')).toHaveCount(0)
    return { replies, held, send: page.locator('.send-btn') }
  }

  test('"send" is shown as held and sends nothing until the reply being answered is back, then sends to that reply', async ({ page }, testInfo) => {
    const { replies, held, send } = await returnBeforeTheReplies(page)
    // The text is there and the reply it answers is not yet: "send" says so, to the eye and to a
    // screen reader. A button in that state takes no taps.
    await expect(send).toHaveAttribute('aria-disabled', 'true')
    await expect(send).toHaveClass(/\bdisabled\b/)
    await page.screenshot({ path: testInfo.outputPath('held-send-topic.png') })
    // The keyboard's send key still asks. It sends nothing.
    await box(page).press('Enter')
    held.answer('rows')
    await expect(page.locator('.reply-bar')).toContainText('Nested Author')
    // Had the send key sent anything, the button would be busy now or the box empty. It is ready,
    // the text is still there and nothing was written.
    await expect.poll(async () => ({
      held: await send.getAttribute('aria-disabled'), typed: await box(page).inputValue(), written: replies.writes.length,
    })).toEqual({ held: 'false', typed: TYPED, written: 0 })
    await send.click()
    await expect.poll(() => replies.writes.length).toBe(1)
    expect(replies.writes[0]).toMatchObject({
      post_id: TOPIC.id, user_id: READER, parent_comment_id: replies.top.id, reply_to_comment_id: replies.nested.id,
    })
    expect(String(replies.writes[0].content)).toContain(TYPED)
    // The reply was answered, and it is the only one that was ever sent.
    await expect(box(page)).toHaveValue('')
    expect(replies.writes).toHaveLength(1)
  })

  test('when the replies cannot be read, "send" sends the text as it stands, and that ends the wait for the answered reply', async ({ page }) => {
    const { replies, held, send } = await returnBeforeTheReplies(page)
    held.answer('failure')
    await expect(page.locator('.cs-error')).toBeVisible()
    await expect(box(page)).toHaveValue(TYPED)
    await expect(page.locator('.reply-bar')).toHaveCount(0)
    await expect(send).toHaveAttribute('aria-disabled', 'false')
    await send.click()
    await expect.poll(() => replies.writes.length).toBe(1)
    expect(replies.writes[0]).toMatchObject({
      post_id: TOPIC.id, user_id: READER, content: TYPED, parent_comment_id: null, reply_to_comment_id: null,
    })
    await expect(box(page)).toHaveValue('')
    // The reader writes something new and asks for the replies again. They are held once more.
    held.holdAgain()
    await box(page).fill('A reply written afterwards')
    await page.locator('.cs-error .cs-retry').click()
    await expect(page.locator('.cs-error')).toHaveCount(0)
    // The returned draft has been sent, so nothing waits for the reply it answered: "send" is ready
    // while the replies are on their way, and sends.
    await expect(send).toHaveAttribute('aria-disabled', 'false')
    await send.click()
    await expect.poll(() => replies.writes.length).toBe(2)
    expect(replies.writes[1]).toMatchObject({
      content: 'A reply written afterwards', parent_comment_id: null, reply_to_comment_id: null,
    })
    // And when the replies arrive, the reply the sent draft answered is not put on what comes next.
    held.answer('rows')
    await expect(page.locator('.cs-item-child')).toContainText(replies.nested.content)
    await expect(page.locator('.reply-bar')).toHaveCount(0)
  })
})

test.describe('the reply sheet of an update in the community list', () => {
  // The list as the server has it now, and every time the page asked for one update by its id.
  async function openSheetSignedOut(page: Page) {
    await installTopicFixture(page, { user: null })
    const feed = { rows: [UPDATE], known: [UPDATE, NEWER_UPDATE], readsById: [] as string[] }
    await page.route('**/rest/v1/posts?**', route => {
      const wanted = new URL(route.request().url()).searchParams.get('id')?.replace(/^eq\./, '')
      if (wanted) feed.readsById.push(wanted)
      return route.fulfill({
        status: 200, contentType: 'application/json', headers: { 'content-range': '0-0/1' },
        body: JSON.stringify(wanted ? feed.known.filter(row => row.id === wanted) : feed.rows),
      })
    })
    const replies = await serveReplies(page)
    const signIn = await serveSignIn(page)
    await page.goto('/#/pages/plaza/index?view=all', { waitUntil: 'networkidle' })
    await page.locator('.post-card').getByRole('button', { name: text('a11y.comment'), exact: true }).click()
    const sheet = page.locator('.comment-sheet')
    await expect(sheet.locator('.cs-item-child')).toContainText(replies.nested.content)
    return { feed, replies, signIn, sheet }
  }
  async function typeAndAskInSheet(page: Page, entry: 'send' | 'reply') {
    const sheet = page.locator('.comment-sheet')
    await sheet.locator('textarea').fill(TYPED)
    if (entry === 'send') await sheet.locator('.ci-send').click()
    else await sheet.locator('.cs-item-child .cs-reply-btn').click()
    await expect(page).toHaveURL(LOGIN_PAGE)
  }

  for (const entry of ['send', 'reply'] as const) {
    test(`the sheet opens again on its update with the reply typed before "${entry}"`, async ({ page }) => {
      const { feed, replies, signIn, sheet } = await openSheetSignedOut(page)
      await typeAndAskInSheet(page, entry)
      await SIGN_INS['a password'](page, signIn)
      await expect(page).toHaveURL(/pages\/plaza\/index\?view=all$/)
      await expect(sheet.locator('textarea')).toHaveValue(TYPED)
      await expect(sheet.locator('.cs-item-child')).toContainText(replies.nested.content)
      if (entry === 'reply') await expect(sheet.locator('.ci-reply-bar')).toContainText('Nested Author')
      else await expect(sheet.locator('.ci-reply-bar')).toHaveCount(0)
      // The update was in the list that was read, so it was not asked for again by its id.
      expect(feed.readsById).toEqual([])
      expect(replies.writes).toEqual([])
    })
  }

  test('the sheet\'s "send" is shown as held until the reply being answered is back, then sends to that reply', async ({ page }, testInfo) => {
    const { replies, signIn, sheet } = await openSheetSignedOut(page)
    await typeAndAskInSheet(page, 'reply')
    const held = await holdReplies(page)
    await SIGN_INS['a password'](page, signIn)
    await expect(page).toHaveURL(/pages\/plaza\/index\?view=all$/)
    // The sheet is open again with the text in its box. Its replies are not there yet.
    const typed = sheet.locator('textarea')
    const send = sheet.locator('.ci-send')
    await expect(typed).toHaveValue(TYPED)
    await expect(sheet.locator('.cs-item')).toHaveCount(0)
    await expect(sheet.locator('.ci-reply-bar')).toHaveCount(0)
    await expect(send).toHaveAttribute('aria-disabled', 'true')
    await expect(send).toHaveClass(/\bdisabled\b/)
    await page.screenshot({ path: testInfo.outputPath('held-send-sheet.png') })
    // The keyboard's send key still asks. It sends nothing.
    await typed.press('Enter')
    held.answer('rows')
    await expect(sheet.locator('.ci-reply-bar')).toContainText('Nested Author')
    // Had the send key sent anything, the box would be empty now. The text is there, "send" is
    // ready and nothing was written.
    await expect.poll(async () => ({
      held: await send.getAttribute('aria-disabled'), typed: await typed.inputValue(), written: replies.writes.length,
    })).toEqual({ held: 'false', typed: TYPED, written: 0 })
    await send.click()
    await expect.poll(() => replies.writes.length).toBe(1)
    expect(replies.writes[0]).toMatchObject({
      post_id: UPDATE.id, user_id: READER, parent_comment_id: replies.top.id, reply_to_comment_id: replies.nested.id,
    })
    expect(replies.writes).toHaveLength(1)
  })

  test('an update that is no longer on the first page is read once by its id, and its sheet opens', async ({ page }) => {
    const { feed, replies, signIn, sheet } = await openSheetSignedOut(page)
    await typeAndAskInSheet(page, 'reply')
    // Newer updates have pushed it off the page the list reads first.
    feed.rows = [NEWER_UPDATE]
    await SIGN_INS['a password'](page, signIn)
    await expect(page).toHaveURL(/pages\/plaza\/index\?view=all$/)
    await expect(sheet.locator('textarea')).toHaveValue(TYPED)
    await expect(sheet.locator('.ci-reply-bar')).toContainText('Nested Author')
    await expect(page.locator('.post-card')).toHaveCount(1)
    await expect(page.locator('.post-card')).toContainText(NEWER_UPDATE.content)
    expect(feed.readsById).toEqual([UPDATE.id])
    expect(replies.writes).toEqual([])
  })

  test('a blocked author found by id does not reopen the returned draft sheet', async ({ page }, testInfo) => {
    const { feed, replies, signIn, sheet } = await openSheetSignedOut(page)
    await typeAndAskInSheet(page, 'reply')
    // The signed-in feed has no copy of this update, while the public by-id read still has it.
    feed.rows = []
    const blockReaders: string[] = []
    await page.route('**/rest/v1/blocks?**', route => {
      blockReaders.push(new URL(route.request().url()).searchParams.get('blocker_id') || '')
      return route.fulfill({
        status: 200, contentType: 'application/json', body: JSON.stringify([{ blocked_id: AUTHOR }]),
      })
    })
    let replyReads = 0
    await page.route('**/rest/v1/post_comments?**', route => {
      replyReads += 1
      return route.fallback()
    })
    await SIGN_INS['a password'](page, signIn)
    await expect(page).toHaveURL(/pages\/plaza\/index\?view=all$/)
    const notice = page.locator('uni-modal')
    await expect(notice.locator('.uni-modal__title')).toHaveText(text('plaza.replyDraftPostGone'))
    await expect(notice.locator('.uni-modal__bd')).toHaveText(TYPED)
    await expect(sheet).toHaveCount(0)
    expect(blockReaders).toContain(`eq.${READER}`)
    expect(feed.readsById).toEqual([UPDATE.id])
    expect(replyReads).toBe(0)
    expect(replies.writes).toEqual([])
    await page.screenshot({ path: testInfo.outputPath('blocked-draft.png') })
  })

  test('an update that can no longer be seen gives the reader their text back and says why', async ({ page }) => {
    const { feed, replies, signIn, sheet } = await openSheetSignedOut(page)
    await typeAndAskInSheet(page, 'send')
    // Hidden or deleted while the reader was signing in: neither the list nor a read by id has it.
    feed.rows = [NEWER_UPDATE]
    feed.known = [NEWER_UPDATE]
    await SIGN_INS['a password'](page, signIn)
    await expect(page).toHaveURL(/pages\/plaza\/index\?view=all$/)
    const notice = page.locator('uni-modal')
    await expect(notice.locator('.uni-modal__title')).toHaveText(text('plaza.replyDraftPostGone'))
    await expect(notice.locator('.uni-modal__bd')).toHaveText(TYPED)
    await expect(sheet).toHaveCount(0)
    expect(feed.readsById).toEqual([UPDATE.id])
    expect(replies.writes).toEqual([])
  })
})

test.describe('what ends a draft', () => {
  test('leaving the sign-in page ends it, even if the reader goes back to that page and signs in', async ({ page }) => {
    const { replies, signIn } = await openTopicSignedOut(page)
    await typeAndAsk(page, 'reply')
    const signInPage = new URL(page.url()).hash
    await page.getByRole('button', { name: text('a11y.back'), exact: true }).click()
    await expect(page).toHaveURL(TOPIC_PAGE)
    // Use the browser route entry: compiled builds do not expose window.uni.
    await page.evaluate(hash => { window.location.hash = hash }, signInPage)
    await expect(page).toHaveURL(LOGIN_PAGE)
    await SIGN_INS['a password'](page, signIn)
    // The return still works. The draft does not come with it.
    await expect(page).toHaveURL(TOPIC_PAGE)
    await expect(page.locator('.cs-item-child')).toContainText(replies.nested.content)
    await expect(box(page)).toHaveValue('')
    await expect(page.locator('.reply-bar')).toHaveCount(0)
  })

  test('a reply written under one topic is not shown under another', async ({ page }) => {
    const { replies, signIn } = await openTopicSignedOut(page)
    const topics = [TOPIC, OTHER_TOPIC]
    await page.route('**/rest/v1/posts?**', route => {
      const wanted = new URL(route.request().url()).searchParams.get('id')?.replace(/^eq\./, '')
      return route.fulfill({
        status: 200, contentType: 'application/json', headers: { 'content-range': '0-0/1' },
        body: JSON.stringify(topics.filter(row => !wanted || row.id === wanted)),
      })
    })
    await typeAndAsk(page, 'send')
    // The reader does not sign in there. They open another topic from a link and sign in from it.
    // A link is a fresh load: the same page with another id in its address does not load again.
    const open = async (id: string) => {
      await page.goto('about:blank')
      await page.goto(`/#/pages/post/index?id=${id}`)
    }
    const otherTopic = new RegExp(`pages/post/index\\?id=${OTHER_TOPIC.id}$`)
    await open(OTHER_TOPIC.id)
    await expect(page.getByRole('heading', { level: 2, name: OTHER_TOPIC.title, exact: true })).toBeVisible()
    await page.locator('.stats-row .stat-btn').first().click()
    await expect(page).toHaveURL(LOGIN_PAGE)
    await SIGN_INS['a password'](page, signIn)
    await expect(page).toHaveURL(otherTopic)
    await expect(page.getByRole('heading', { level: 2, name: OTHER_TOPIC.title, exact: true })).toBeVisible()
    await expect(box(page)).toHaveValue('')
    // And the first topic, opened again by the account that signed in, has nothing waiting either.
    await open(TOPIC.id)
    await expect(page.getByRole('heading', { level: 2, name: TOPIC.title, exact: true })).toBeVisible()
    await expect(box(page)).toHaveValue('')
    expect(replies.writes).toEqual([])
  })

  test('a sign-in that started from something else leaves the box empty', async ({ page }) => {
    const { replies, signIn } = await openTopicSignedOut(page)
    await page.locator('.stats-row .stat-btn').first().click()
    await expect(page).toHaveURL(LOGIN_PAGE)
    await SIGN_INS['a password'](page, signIn)
    await expect(page).toHaveURL(TOPIC_PAGE)
    await expect(page.locator('.cs-item-child')).toContainText(replies.nested.content)
    await expect(box(page)).toHaveValue('')
    await expect(page.locator('.reply-bar')).toHaveCount(0)
    expect(await announced(page)).not.toContain(text('plaza.replyTargetGone'))
    expect(replies.writes).toEqual([])
  })
})

/*
 * D-75 item 2: what a signed-in reader typed under a topic or in an update's reply sheet and did not
 * send is still there when they come back to it: after Back, after closing the sheet, after a reload,
 * and after a send that was refused while they were elsewhere.
 */
test.describe('a reply a signed-in reader did not send', () => {
  const KEPT = 'Typed and not sent yet'
  const keptInStorage = (page: Page) => page.evaluate(() => localStorage.getItem('kept_input_v1') || '')
  // In-app route change: the page memory of the app stays, only the topic page is opened anew.
  const openTopicAgain = async (page: Page) => {
    await page.evaluate(hash => { window.location.hash = hash }, `#/pages/post/index?id=${TOPIC.id}`)
    await expect(page).toHaveURL(TOPIC_PAGE)
  }
  const leaveTopic = async (page: Page) => {
    await page.getByRole('button', { name: text('a11y.back'), exact: true }).click()
    await expect(page).toHaveURL(/pages\/plaza\/index/)
  }
  async function openTopicSignedIn(page: Page) {
    await installTopicFixture(page)
    const replies = await serveReplies(page)
    await page.goto(topicUrl(), { waitUntil: 'networkidle' })
    await expect(page.locator('.cs-item-child')).toContainText(replies.nested.content)
    return replies
  }
  // Holds the next reply that is sent until the test answers it: refused, or written.
  async function holdSend(page: Page) {
    let arrive!: () => void
    const arrived = new Promise<void>(resolve => { arrive = resolve })
    let answer!: (how: 'refuse' | 'write') => void
    const answered = new Promise<'refuse' | 'write'>(resolve => { answer = resolve })
    await page.route('**/rest/v1/post_comments?**', async route => {
      if (route.request().method() !== 'POST') return route.fallback()
      arrive()
      if (await answered === 'write') return route.fallback()
      return route.fulfill({
        status: 403, contentType: 'application/json',
        body: JSON.stringify({ code: '42501', message: 'new row violates row-level security policy' }),
      })
    })
    return { arrived, answer }
  }

  // The next reply sent gets no answer: lost on the way, or stored and its answer lost.
  async function loseSends(page: Page, replies: Replies) {
    let mode: 'lose' | 'store and lose' | 'answer' | 'refuse' = 'lose'
    let held: { arrive: () => void; gate: Promise<void> } | null = null
    await page.route('**/rest/v1/post_comments?**', async route => {
      const request = route.request()
      if (request.method() !== 'POST' || mode === 'answer') return route.fallback()
      if (mode === 'refuse') {
        return route.fulfill({ status: 403, contentType: 'application/json', body: JSON.stringify({ code: '42501', message: 'new row violates row-level security policy' }) })
      }
      if (held) {
        const { arrive, gate } = held
        held = null
        arrive()
        await gate
      }
      if (mode === 'store and lose') {
        const body = request.postDataJSON()
        replies.rows.push({ ...replies.top, id: '44444444-4444-4444-8444-000000000201', user_id: body.user_id, content: body.content, parent_comment_id: body.parent_comment_id ?? null, created_at: '2026-11-02T00:05:00Z', profile: profile(READER, 'Reader') })
      }
      return route.fulfill({ status: 503, contentType: 'application/json', body: '{"message":"unavailable"}' })
    })
    return {
      set: (next: typeof mode) => { mode = next },
      // The next send waits until open() is called; arrived settles once it is out.
      hold: () => {
        let arrive!: () => void
        let open!: () => void
        const arrived = new Promise<void>(resolve => { arrive = resolve })
        held = { arrive, gate: new Promise<void>(resolve => { open = resolve }) }
        return { arrived, open }
      },
    }
  }

  test('text typed under a topic is there again after Back and opening the topic again', async ({ page }) => {
    await openTopicSignedIn(page)
    await box(page).fill(KEPT)
    await leaveTopic(page)
    await openTopicAgain(page)
    await expect(box(page)).toHaveValue(KEPT)
    await expect(page.locator('.reply-bar')).toHaveCount(0)
  })

  test('text typed under a topic is there again after a reload', async ({ page }) => {
    await openTopicSignedIn(page)
    await box(page).fill(KEPT)
    await expect.poll(() => keptInStorage(page)).toContain(KEPT)
    await page.reload({ waitUntil: 'networkidle' })
    await expect(box(page)).toHaveValue(KEPT)
  })

  test('an answer to a reply inside the thread names that reply again when the topic opens again', async ({ page }) => {
    const replies = await openTopicSignedIn(page)
    await page.locator('.cs-item-child .cs-reply-btn').click()
    await expect(page.locator('.reply-bar')).toContainText('Nested Author')
    await box(page).fill(KEPT)
    await leaveTopic(page)
    await openTopicAgain(page)
    await expect(page.locator('.cs-item-child')).toContainText(replies.nested.content)
    await expect(box(page)).toHaveValue(KEPT)
    await expect(page.locator('.reply-bar')).toContainText('Nested Author')
  })

  test('a send refused after the reader left the topic gives the text back on the next visit', async ({ page }) => {
    const replies = await openTopicSignedIn(page)
    const held = await holdSend(page)
    await box(page).fill(KEPT)
    await page.locator('.send-btn').click()
    await held.arrived
    await leaveTopic(page)
    const refused = page.waitForResponse(response => response.request().method() === 'POST'
      && response.url().includes('/rest/v1/post_comments'))
    held.answer('refuse')
    await refused
    await expect.poll(() => keptInStorage(page)).toContain(KEPT)
    await openTopicAgain(page)
    await expect(page.locator('.cs-item-child')).toContainText(replies.nested.content)
    await expect(box(page)).toHaveValue(KEPT)
  })

  test('control: a reply that was sent leaves the box empty on the next visit', async ({ page }) => {
    const replies = await openTopicSignedIn(page)
    await box(page).fill(KEPT)
    await page.locator('.send-btn').click()
    await expect.poll(() => replies.writes.length).toBe(1)
    await expect(box(page)).toHaveValue('')
    await leaveTopic(page)
    await openTopicAgain(page)
    await expect(page.locator('.cs-item-child')).toContainText(replies.nested.content)
    await expect(box(page)).toHaveValue('')
  })

  test('control: a send still out when the topic is opened again leaves the box empty, also after its answer', async ({ page }) => {
    const replies = await openTopicSignedIn(page)
    const held = await holdSend(page)
    await box(page).fill(KEPT)
    await page.locator('.send-btn').click()
    await held.arrived
    await leaveTopic(page)
    await openTopicAgain(page)
    await expect(page.locator('.cs-item-child')).toContainText(replies.nested.content)
    await expect(box(page)).toHaveValue('')
    held.answer('write')
    await expect.poll(() => replies.writes.length).toBe(1)
    await expect(box(page)).toHaveValue('')
    await page.reload({ waitUntil: 'networkidle' })
    await expect(page.locator('.cs-item-child')).toContainText(replies.nested.content)
    await expect(box(page)).toHaveValue('')
  })

  test('a kept answer to a reply keeps its target when its send fails while the replies cannot be read', async ({ page }) => {
    const replies = await openTopicSignedIn(page)
    await page.locator('.cs-item-child .cs-reply-btn').click()
    await box(page).fill(KEPT)
    await expect.poll(() => keptInStorage(page)).toContain(replies.nested.id)
    await leaveTopic(page)
    const unread = await holdReplies(page)
    unread.answer('failure')
    const held = await holdSend(page)
    await openTopicAgain(page)
    await expect(page.locator('.cs-error')).toBeVisible()
    await expect(box(page)).toHaveValue(KEPT)
    const refused = page.waitForResponse(response => response.request().method() === 'POST'
      && response.url().includes('/rest/v1/post_comments'))
    await page.locator('.send-btn').click()
    await held.arrived
    held.answer('refuse')
    await refused
    // The send emptied what was kept; the refusal writes it back.
    await expect.poll(() => keptInStorage(page)).toContain(replies.nested.id)
    await leaveTopic(page)
    unread.holdAgain()
    unread.answer('rows')
    await openTopicAgain(page)
    // A fresh load: the page reads what is kept from storage.
    await page.reload({ waitUntil: 'networkidle' })
    await expect(page.locator('.cs-item-child')).toContainText(replies.nested.content)
    await expect(box(page)).toHaveValue(KEPT)
    await expect(page.locator('.reply-bar')).toContainText('Nested Author')
  })

  test('a kept answer to a reply keeps its target through a visit while the topic is locked', async ({ page }) => {
    const fixture = await installTopicFixture(page)
    const replies = await serveReplies(page)
    await page.goto(topicUrl(), { waitUntil: 'networkidle' })
    await expect(page.locator('.cs-item-child')).toContainText(replies.nested.content)
    await page.locator('.cs-item-child .cs-reply-btn').click()
    await box(page).fill(KEPT)
    await expect.poll(() => keptInStorage(page)).toContain(replies.nested.id)
    await leaveTopic(page)
    fixture.topic.locked_at = '2026-11-03T00:00:00Z'
    await openTopicAgain(page)
    await expect(page.locator('[data-test="reply-locked"]')).toBeVisible()
    await expect(page.locator('.cs-item-child')).toContainText(replies.nested.content)
    await leaveTopic(page)
    fixture.topic.locked_at = null
    await openTopicAgain(page)
    // A fresh load: the page reads what is kept from storage.
    await page.reload({ waitUntil: 'networkidle' })
    await expect(page.locator('.cs-item-child')).toContainText(replies.nested.content)
    await expect(box(page)).toHaveValue(KEPT)
    await expect(page.locator('.reply-bar')).toContainText('Nested Author')
  })

  for (const written of [false, true]) {
    test(`a kept answer to a reply whose send got no answer is settled when its retry row is tapped again (${written ? 'it was written' : 'it was lost'})`, async ({ page }) => {
      const replies = await openTopicSignedIn(page)
      await page.locator('.cs-item-child .cs-reply-btn').click()
      await box(page).fill(KEPT)
      await expect.poll(() => keptInStorage(page)).toContain(replies.nested.id)
      await leaveTopic(page)
      const unread = await holdReplies(page)
      unread.answer('failure')
      const sends = await loseSends(page, replies)
      if (written) sends.set('store and lose')
      await openTopicAgain(page)
      await expect(page.locator('.cs-error')).toBeVisible()
      await expect(box(page)).toHaveValue(KEPT)
      await page.locator('.send-btn').click()
      await expect(page.locator('.reply-failed')).toBeVisible()
      // The network is back.
      unread.holdAgain()
      unread.answer('rows')
      sends.set('answer')
      await page.locator('.reply-failed').click()
      if (!written) {
        await expect.poll(() => replies.writes.length).toBe(1)
        expect(replies.writes[0]).toMatchObject({ parent_comment_id: replies.top.id })
        await expect(box(page)).toHaveValue('')
        return
      }
      await expect(box(page)).toHaveValue('')
      await box(page).fill('The next reply')
      await page.locator('.send-btn').click()
      await expect.poll(() => replies.writes.length).toBe(1)
      expect(replies.writes[0]).toMatchObject({ content: 'The next reply' })
    })
  }

  /*
   * The retry path of a kept answer to a reply, row by row (evidence table of D-75 item 2, round 3):
   * the first send went out while the replies could not be read and got no answer. Each row says whether
   * it was stored, whether the replies were read again before the retry row was tapped, and what the
   * reader did meanwhile; then the row is tapped.
   */
  // 'removed': the reader took the found reply off the box; 'send': the reader taps Send, not the row;
  // 'deleted after': the reply was found, then deleted, and the server refuses a reply to it;
  // 'other send' / 'removed send': the reader picked another reply or took it off, then tapped Send.
  type Reader = 'nothing' | 'edited' | 'other' | 'deleted' | 'removed' | 'send' | 'deleted after' | 'other send' | 'removed send'
  // true: read again before the tap; false: read by the tap; 'pending': read while the first send is out.
  type Read = boolean | 'pending'
  const EDITED = 'Edited before trying again'
  const RETRY_ROWS: { stored: boolean; before: Read; reader: Reader }[] = []
  for (const stored of [true, false]) {
    for (const reader of ['nothing', 'edited', 'other', 'deleted', 'removed', 'send', 'other send', 'removed send'] as const) RETRY_ROWS.push({ stored, before: true, reader })
    // Another reply cannot be picked while the replies cannot be read; "nothing" is covered above.
    for (const reader of ['edited', 'deleted'] as const) RETRY_ROWS.push({ stored, before: false, reader })
    for (const reader of ['nothing', 'send'] as const) RETRY_ROWS.push({ stored, before: 'pending', reader })
  }
  RETRY_ROWS.push({ stored: false, before: true, reader: 'deleted after' })
  const readWhen = (before: Read) => before === 'pending' ? 'while the first send was out' : before ? 'before the tap' : 'by the tap'
  const retryTitle = (where: string, row: typeof RETRY_ROWS[number]) =>
    `a kept answer to a reply is settled when its retry row ${where}is tapped again: ${row.stored ? 'written' : 'lost'}, replies read ${readWhen(row.before)}, reader ${row.reader}`
  interface RetryBox { box: Locator; bar: Locator; barClose: Locator; send: Locator; retryRow: Locator; repliesRetry: Locator; item: (text: string) => Locator }
  async function settleRetry(page: Page, ui: RetryBox, replies: Replies, unread: Awaited<ReturnType<typeof holdReplies>>,
    sends: Awaited<ReturnType<typeof loseSends>>, row: typeof RETRY_ROWS[number]) {
    const held = row.before === 'pending' ? sends.hold() : null
    await ui.send.click()
    if (held) {
      // While the first send is out, the network comes back and the reader reads the replies again.
      await held.arrived
      unread.holdAgain()
      unread.answer('rows')
      await ui.repliesRetry.click()
      await expect(ui.item(replies.top.content)).toBeVisible()
      held.open()
    }
    await expect(ui.retryRow).toBeVisible()
    const drop = () => { replies.rows = replies.rows.filter(reply => reply.id !== replies.nested.id) }
    if (!row.before) {
      if (row.reader === 'edited') await ui.box.fill(EDITED)
      if (row.reader === 'deleted') drop()
    }
    // The line belongs to the text that failed: typing closes it, and there is nothing to tap.
    // The network is back.
    unread.holdAgain()
    unread.answer('rows')
    sends.set('answer')
    if (row.before) {
      if (row.reader === 'deleted') drop()
      if (row.before === true) await ui.repliesRetry.click()
      await expect(ui.item(replies.top.content)).toBeVisible()
      if (row.reader === 'deleted') await expect(ui.bar).toHaveCount(0)
      else await expect(ui.bar).toContainText('Nested Author')
      if (row.reader === 'edited') await ui.box.fill(EDITED)
      if (row.reader === 'other' || row.reader === 'other send') {
        await ui.item(replies.top.content).locator('.cs-reply-btn').first().click()
        await expect(ui.bar).toContainText('Thread Starter')
      }
      if (row.reader === 'removed' || row.reader === 'removed send') {
        await ui.barClose.click()
        await expect(ui.bar).toHaveCount(0)
      }
      if (row.reader === 'deleted after') {
        drop()
        sends.set('refuse')
      }
    }
    const refused = row.reader === 'deleted after'
      ? page.waitForResponse(response => response.request().method() === 'POST' && response.url().includes('/rest/v1/post_comments'))
      : null
    if (row.reader === 'send' || row.reader.endsWith(' send')) await ui.send.click()
    else if (row.reader !== 'edited') await ui.retryRow.click()
    if (refused) await refused
    await expect(ui.retryRow).toBeHidden()
    // Whom a send goes to, if one goes out: the reply kept for, the reply picked instead, or the topic.
    const sentTo = !row.stored && (row.reader === 'nothing' || row.reader === 'send') ? 'Nested Author'
      : row.reader === 'other send' ? 'Thread Starter'
        : !row.stored && row.reader === 'removed send' ? 'topic' : null
    const sent = sentTo !== null
    const text = row.reader === 'edited' ? EDITED
      : sent || (row.stored && row.reader !== 'other') ? '' : KEPT
    await expect(ui.box).toHaveValue(text)
    const bar = row.reader === 'edited' ? (row.before ? 'Nested Author' : null)
      : row.reader === 'other' ? 'Thread Starter' : row.reader === 'deleted after' ? 'Nested Author' : null
    if (bar) await expect(ui.bar).toContainText(bar)
    else await expect(ui.bar).toHaveCount(0)
    if (sentTo) {
      await expect.poll(() => replies.writes.length).toBe(1)
      if (sentTo === 'topic') {
        expect(replies.writes[0]).toMatchObject({ content: KEPT })
        expect(replies.writes[0].parent_comment_id ?? null).toBeNull()
      } else expect(replies.writes[0]).toMatchObject({ content: `@${sentTo} ${KEPT}`, parent_comment_id: replies.top.id })
    } else expect(replies.writes).toEqual([])
    const kept = () => keptInStorage(page)
    if (!text) await expect.poll(kept).not.toContain(KEPT)
    else {
      await expect.poll(kept).toContain(text)
      const target = row.reader === 'edited' || row.reader === 'deleted after' ? replies.nested.id
        : row.reader === 'other' ? replies.top.id : null
      if (target) expect(await kept()).toContain(target)
      else expect(await kept()).not.toContain(replies.nested.id)
      // Nothing holds Send: the box goes out as it is.
      await expect(ui.send).not.toHaveClass(/disabled/)
    }
  }

  for (const row of RETRY_ROWS) {
    test(retryTitle('', row), async ({ page }) => {
      const replies = await openTopicSignedIn(page)
      await page.locator('.cs-item-child .cs-reply-btn').click()
      await box(page).fill(KEPT)
      await expect.poll(() => keptInStorage(page)).toContain(replies.nested.id)
      await leaveTopic(page)
      const unread = await holdReplies(page)
      unread.answer('failure')
      const sends = await loseSends(page, replies)
      if (row.stored) sends.set('store and lose')
      await openTopicAgain(page)
      await expect(page.locator('.cs-error')).toBeVisible()
      await expect(box(page)).toHaveValue(KEPT)
      await settleRetry(page, {
        box: box(page), bar: page.locator('.reply-bar'), barClose: page.locator('.reply-bar .reply-x'), send: page.locator('.send-btn'),
        retryRow: page.locator('.reply-failed'), repliesRetry: page.locator('.cs-retry'),
        item: text => page.locator('.cs-item').filter({ hasText: text }).first(),
      }, replies, unread, sends, row)
    })
  }

  // The account is restricted, then no longer, while the page stays open: App.onShow reads the profile again.
  async function restrictable(page: Page) {
    let level = 0
    await page.route('**/rest/v1/rpc/get_my_profile', route => route.fulfill({
      status: 200, contentType: 'application/json',
      body: JSON.stringify({
        id: READER, nickname: 'Reader', avatar_url: null, tos_version: CURRENT_CONSENT_VERSION, bio: '', location: 'UIUC',
        is_illini_verified: true, suspension_level: level, suspended_until: level ? '2100-12-03T12:34:56Z' : null,
      }),
    }))
    return {
      restrict: () => { level = 2 },
      lift: async () => {
        level = 0
        const read = page.waitForResponse(response => response.url().includes('/rpc/get_my_profile'))
        await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
        await read
      },
    }
  }

  test('a kept answer to a reply goes to that reply once a restriction is lifted with the topic open', async ({ page }) => {
    await installTopicFixture(page)
    const account = await restrictable(page)
    const replies = await serveReplies(page)
    await page.goto(topicUrl(), { waitUntil: 'networkidle' })
    await expect(page.locator('.cs-item-child')).toContainText(replies.nested.content)
    await page.locator('.cs-item-child .cs-reply-btn').click()
    await box(page).fill(KEPT)
    await expect.poll(() => keptInStorage(page)).toContain(replies.nested.id)
    account.restrict()
    await page.reload({ waitUntil: 'networkidle' })
    await expect(page.locator('.reply-restricted')).toBeVisible()
    await expect(page.locator('.cs-item-child')).toContainText(replies.nested.content)
    await account.lift()
    await expect(box(page)).toHaveValue(KEPT)
    await expect(page.locator('.reply-bar')).toContainText('Nested Author')
    await expect(page.locator('.send-btn')).not.toHaveClass(/disabled/)
  })

  // Every send the page starts, as it starts it: its moderation check or its write. A case reads the count once the
  // retry has ended: every read it makes answered and Send free again.
  async function spySends(page: Page) {
    await page.addInitScript(() => {
      const started: string[] = []
      ;(window as unknown as { __sendsStarted: string[] }).__sendsStarted = started
      const sending = (url: string, method: string) =>
        url.includes('/api/moderate') || (url.includes('/rest/v1/post_comments') && method.toUpperCase() === 'POST')
      const fetchBefore = window.fetch.bind(window)
      window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
        const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
        const method = init?.method || (input instanceof Request ? input.method : 'GET')
        if (sending(url, method)) started.push(url)
        return fetchBefore(input, init)
      }
      const openBefore = XMLHttpRequest.prototype.open
      XMLHttpRequest.prototype.open = function (this: XMLHttpRequest, method: string, url: string | URL, ...rest: unknown[]) {
        if (sending(String(url), method)) started.push(String(url))
        return (openBefore as (...args: unknown[]) => void).call(this, method, url, ...rest)
      } as typeof XMLHttpRequest.prototype.open
    })
    return () => page.evaluate(() => (window as unknown as { __sendsStarted: string[] }).__sendsStarted.length)
  }
  // The retry has ended: Send is free again.
  const sendFree = (send: Locator) => expect(send).not.toHaveClass(/disabled/)
  const loadFailedSaid = async (page: Page) => (await announced(page)).filter(said => said === text('error.loadFailed')).length
  const TYPED_ON = `${KEPT} and a few more words`

  // The thread now holds a full page of newer replies, by its starter; the reply answered is further back,
  // and its lookup by id waits until the test releases it.
  async function lengthenThread(page: Page, replies: Replies, postId: string) {
    const newer = Array.from({ length: 100 }, (_, n) => ({
      ...replies.top, id: `44444444-4444-4444-8444-${String(300 + n).padStart(12, '0')}`, content: `Newer reply ${n}`,
      created_at: new Date(Date.UTC(2026, 10, 3, 0, n)).toISOString(),
    }))
    let arrive!: () => void
    let release!: () => void
    const lookupOut = new Promise<void>(resolve => { arrive = resolve })
    const lookupGate = new Promise<void>(resolve => { release = resolve })
    await page.route('**/rest/v1/post_comments?**', async route => {
      const request = route.request()
      if (request.method() !== 'GET') return route.fallback()
      const url = new URL(request.url())
      const one = (request.headers().accept || '').includes('vnd.pgrst.object')
      if (url.searchParams.get('id') === `eq.${replies.nested.id}`) {
        arrive()
        await lookupGate
        return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(one ? replies.nested : [replies.nested]) })
      }
      // The page before the newest one holds the two older replies.
      const earlier = url.searchParams.has('or')
      const rows = url.searchParams.get('post_id') !== `eq.${postId}` ? [] : earlier ? [replies.nested, replies.top] : [...newer].reverse()
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(rows) })
    })
    const answered = () => page.waitForResponse(response => response.url().includes(`id=eq.${replies.nested.id}`))
    return { lookupOut, release, answered, newest: newer[newer.length - 1] }
  }

  for (const written of [false, true]) for (const change of ['typed on', 'picked another reply'] as const) {
    test(`Send for a kept answer to a reply sends nothing when the reader ${change} while it reads the replies again (${written ? 'it was written' : 'it was lost'})`, async ({ page }) => {
      const started = await spySends(page)
      const replies = await openTopicSignedIn(page)
      await page.locator('.cs-item-child .cs-reply-btn').click()
      await box(page).fill(KEPT)
      await expect.poll(() => keptInStorage(page)).toContain(replies.nested.id)
      await leaveTopic(page)
      const unread = await holdReplies(page)
      unread.answer('failure')
      const sends = await loseSends(page, replies)
      if (written) sends.set('store and lose')
      await openTopicAgain(page)
      await expect(page.locator('.cs-error')).toBeVisible()
      await page.locator('.send-btn').click()
      await expect(page.locator('.reply-failed')).toBeVisible()
      sends.set('answer')
      if (change === 'picked another reply') {
        // The replies are read first, so that another one can be picked.
        unread.holdAgain()
        unread.answer('rows')
        await page.locator('.cs-retry').click()
        await expect(page.locator('.reply-bar')).toContainText('Nested Author')
      }
      // The network is back, but the read Send makes of the replies waits; the reader changes the box meanwhile.
      unread.holdAgain()
      const reread = page.waitForRequest(request => request.method() === 'GET' && request.url().includes('/rest/v1/post_comments'))
      await page.locator('.send-btn').click()
      await reread
      if (change === 'typed on') await box(page).fill(TYPED_ON)
      else {
        await page.locator('.cs-item').filter({ hasText: replies.top.content }).first().locator('.cs-reply-btn').first().click()
        await expect(page.locator('.reply-bar')).toContainText('Thread Starter')
      }
      const before = await started()
      unread.answer('rows')
      // Done reading: a stored send says so; a lost one finds the reply it answers, or keeps the one picked.
      if (written) await expect.poll(async () => (await announced(page)).includes(text('plaza.commented'))).toBe(true)
      else await expect(page.locator('.reply-bar')).toContainText(change === 'typed on' ? 'Nested Author' : 'Thread Starter')
      await sendFree(page.locator('.send-btn'))
      expect(await started()).toBe(before)
      await expect(box(page)).toHaveValue(change === 'typed on' ? TYPED_ON : KEPT)
      expect(replies.writes).toEqual([])
    })
  }

  test('Send for a kept answer to a reply whose replies still cannot be read says so and keeps the text', async ({ page }) => {
    const replies = await openTopicSignedIn(page)
    await page.locator('.cs-item-child .cs-reply-btn').click()
    await box(page).fill(KEPT)
    await expect.poll(() => keptInStorage(page)).toContain(replies.nested.id)
    await leaveTopic(page)
    const unread = await holdReplies(page)
    unread.answer('failure')
    const sends = await loseSends(page, replies)
    await openTopicAgain(page)
    await expect(page.locator('.cs-error')).toBeVisible()
    await page.locator('.send-btn').click()
    await expect(page.locator('.reply-failed')).toBeVisible()
    sends.set('answer')
    const before = await loadFailedSaid(page)
    await page.locator('.send-btn').click()
    await expect.poll(() => loadFailedSaid(page)).toBe(before + 1)
    await expect(page.locator('.reply-failed')).toBeVisible()
    await expect(box(page)).toHaveValue(KEPT)
    expect(replies.writes).toEqual([])
  })

  test('Send for a kept answer to an older reply sends nothing once the reader picks another reply during its lookup', async ({ page }) => {
    const started = await spySends(page)
    const replies = await openTopicSignedIn(page)
    await page.locator('.cs-item-child .cs-reply-btn').click()
    await box(page).fill(KEPT)
    await expect.poll(() => keptInStorage(page)).toContain(replies.nested.id)
    await leaveTopic(page)
    const unread = await holdReplies(page)
    unread.answer('failure')
    const sends = await loseSends(page, replies)
    await openTopicAgain(page)
    await expect(page.locator('.cs-error')).toBeVisible()
    await page.locator('.send-btn').click()
    await expect(page.locator('.reply-failed')).toBeVisible()
    unread.holdAgain()
    unread.answer('rows')
    sends.set('answer')
    const thread = await lengthenThread(page, replies, TOPIC.id)
    await page.locator('.send-btn').click()
    await thread.lookupOut
    await page.locator('.cs-item').filter({ hasText: thread.newest.content }).first().locator('.cs-reply-btn').first().click()
    await expect(page.locator('.reply-bar')).toContainText('Thread Starter')
    const before = await started()
    const answered = thread.answered()
    thread.release()
    await answered
    await sendFree(page.locator('.send-btn'))
    expect(await started()).toBe(before)
    await expect(box(page)).toHaveValue(KEPT)
    await expect(page.locator('.reply-bar')).toContainText('Thread Starter')
    expect(replies.writes).toEqual([])
  })

  test('Send for a kept answer to a reply leaves the box as it is when the reader removes that reply during the read (it was written)', async ({ page }) => {
    const started = await spySends(page)
    const replies = await openTopicSignedIn(page)
    await page.locator('.cs-item-child .cs-reply-btn').click()
    await box(page).fill(KEPT)
    await expect.poll(() => keptInStorage(page)).toContain(replies.nested.id)
    await leaveTopic(page)
    const unread = await holdReplies(page)
    unread.answer('failure')
    const sends = await loseSends(page, replies)
    sends.set('store and lose')
    await openTopicAgain(page)
    await expect(page.locator('.cs-error')).toBeVisible()
    await page.locator('.send-btn').click()
    await expect(page.locator('.reply-failed')).toBeVisible()
    sends.set('answer')
    unread.holdAgain()
    unread.answer('rows')
    await page.locator('.cs-retry').click()
    await expect(page.locator('.reply-bar')).toContainText('Nested Author')
    unread.holdAgain()
    const reread = page.waitForRequest(request => request.method() === 'GET' && request.url().includes('/rest/v1/post_comments'))
    await page.locator('.send-btn').click()
    await reread
    await page.locator('.reply-bar .reply-x').click()
    await expect(page.locator('.reply-bar')).toHaveCount(0)
    const before = await started()
    unread.answer('rows')
    await expect.poll(async () => (await announced(page)).includes(text('plaza.commented'))).toBe(true)
    await sendFree(page.locator('.send-btn'))
    expect(await started()).toBe(before)
    await expect(box(page)).toHaveValue(KEPT)
    await expect(page.locator('.reply-bar')).toHaveCount(0)
    expect(replies.writes).toEqual([])
  })

  test.describe('in the reply sheet of an update', () => {
    async function openSheetSignedIn(page: Page) {
      await installTopicFixture(page)
      await page.route('**/rest/v1/posts?**', route => route.fulfill({
        status: 200, contentType: 'application/json', headers: { 'content-range': '0-0/1' }, body: JSON.stringify([UPDATE]),
      }))
      const replies = await serveReplies(page)
      await page.goto('/#/pages/plaza/index?view=all', { waitUntil: 'networkidle' })
      const sheet = page.locator('.comment-sheet')
      const open = async () => {
        await page.locator('.post-card').getByRole('button', { name: text('a11y.comment'), exact: true }).click()
        await expect(sheet).toHaveCount(1)
      }
      // A tap beside the sheet, on the dimmed page above it.
      const close = async () => {
        await page.locator('.comment-mask').click({ position: { x: 10, y: 10 } })
        await expect(sheet).toHaveCount(0)
      }
      await open()
      await expect(sheet.locator('.cs-item-child')).toContainText(replies.nested.content)
      return { replies, sheet, open, close }
    }

    test('text typed in the sheet is there again after a tap beside it and opening it again', async ({ page }) => {
      const { replies, sheet, open, close } = await openSheetSignedIn(page)
      await sheet.locator('textarea').fill(KEPT)
      await close()
      await open()
      await expect(sheet.locator('.cs-item-child')).toContainText(replies.nested.content)
      await expect(sheet.locator('textarea')).toHaveValue(KEPT)
      await expect(sheet.locator('.ci-reply-bar')).toHaveCount(0)
    })

    test('an answer to a reply inside the thread survives an opening whose replies could not be read', async ({ page }) => {
      const { replies, sheet, open, close } = await openSheetSignedIn(page)
      await sheet.locator('.cs-item-child .cs-reply-btn').click()
      await expect(sheet.locator('.ci-reply-bar')).toContainText('Nested Author')
      await sheet.locator('textarea').fill(KEPT)
      await close()
      const held = await holdReplies(page)
      held.answer('failure')
      await open()
      await expect(sheet.locator('.ci-error')).toBeVisible()
      await expect(sheet.locator('textarea')).toHaveValue(KEPT)
      await close()
      held.holdAgain()
      held.answer('rows')
      await open()
      await expect(sheet.locator('.cs-item-child')).toContainText(replies.nested.content)
      await expect(sheet.locator('textarea')).toHaveValue(KEPT)
      await expect(sheet.locator('.ci-reply-bar')).toContainText('Nested Author')
      expect(replies.writes).toEqual([])
    })

    test('a kept answer to a reply keeps its target when its send fails while the sheet cannot read the replies', async ({ page }) => {
      const { replies, sheet, open, close } = await openSheetSignedIn(page)
      await sheet.locator('.cs-item-child .cs-reply-btn').click()
      await sheet.locator('textarea').fill(KEPT)
      await expect.poll(() => keptInStorage(page)).toContain(replies.nested.id)
      await close()
      const unread = await holdReplies(page)
      unread.answer('failure')
      const held = await holdSend(page)
      await open()
      await expect(sheet.locator('.ci-error')).toBeVisible()
      await expect(sheet.locator('textarea')).toHaveValue(KEPT)
      const refused = page.waitForResponse(response => response.request().method() === 'POST'
        && response.url().includes('/rest/v1/post_comments'))
      await sheet.locator('.ci-send').click()
      await held.arrived
      held.answer('refuse')
      await refused
      await expect(sheet.locator('textarea')).toHaveValue(KEPT)
      await expect.poll(() => keptInStorage(page)).toContain(replies.nested.id)
      await close()
      unread.holdAgain()
      unread.answer('rows')
      await open()
      await expect(sheet.locator('.cs-item-child')).toContainText(replies.nested.content)
      await expect(sheet.locator('textarea')).toHaveValue(KEPT)
      await expect(sheet.locator('.ci-reply-bar')).toContainText('Nested Author')
    })

    test('a kept answer to a reply keeps its target through an opening of the sheet while the update is locked', async ({ page }) => {
      const { replies, sheet, open, close } = await openSheetSignedIn(page)
      let lockedAt: string | null = null
      await page.route('**/rest/v1/posts?**', route => route.fulfill({
        status: 200, contentType: 'application/json', headers: { 'content-range': '0-0/1' },
        body: JSON.stringify([{ ...UPDATE, locked_at: lockedAt }]),
      }))
      await sheet.locator('.cs-item-child .cs-reply-btn').click()
      await sheet.locator('textarea').fill(KEPT)
      await expect.poll(() => keptInStorage(page)).toContain(replies.nested.id)
      await close()
      lockedAt = '2026-11-03T00:00:00Z'
      await page.reload({ waitUntil: 'networkidle' })
      await open()
      await expect(sheet.locator('[data-test="reply-locked"]')).toBeVisible()
      await expect(sheet.locator('.cs-item-child')).toContainText(replies.nested.content)
      await close()
      lockedAt = null
      await page.reload({ waitUntil: 'networkidle' })
      await open()
      await expect(sheet.locator('.cs-item-child')).toContainText(replies.nested.content)
      await expect(sheet.locator('textarea')).toHaveValue(KEPT)
      await expect(sheet.locator('.ci-reply-bar')).toContainText('Nested Author')
    })

    for (const written of [false, true]) {
      test(`a kept answer to a reply whose send got no answer is settled when its retry row in the sheet is tapped again (${written ? 'it was written' : 'it was lost'})`, async ({ page }) => {
        const { replies, sheet, open, close } = await openSheetSignedIn(page)
        await sheet.locator('.cs-item-child .cs-reply-btn').click()
        await sheet.locator('textarea').fill(KEPT)
        await expect.poll(() => keptInStorage(page)).toContain(replies.nested.id)
        await close()
        const unread = await holdReplies(page)
        unread.answer('failure')
        const sends = await loseSends(page, replies)
        if (written) sends.set('store and lose')
        await open()
        await expect(sheet.locator('.ci-error')).toBeVisible()
        await expect(sheet.locator('textarea')).toHaveValue(KEPT)
        await sheet.locator('.ci-send').click()
        await expect(sheet.locator('.reply-failed')).toBeVisible()
        unread.holdAgain()
        unread.answer('rows')
        sends.set('answer')
        await sheet.locator('.reply-failed').click()
        if (!written) {
          await expect.poll(() => replies.writes.length).toBe(1)
          expect(replies.writes[0]).toMatchObject({ parent_comment_id: replies.top.id })
          await expect(sheet.locator('textarea')).toHaveValue('')
          return
        }
        await expect(sheet.locator('textarea')).toHaveValue('')
        await sheet.locator('textarea').fill('The next reply')
        await sheet.locator('.ci-send').click()
        await expect.poll(() => replies.writes.length).toBe(1)
        expect(replies.writes[0]).toMatchObject({ content: 'The next reply' })
      })
    }

    for (const row of RETRY_ROWS) {
      test(retryTitle('in the sheet ', row), async ({ page }) => {
        const { replies, sheet, open, close } = await openSheetSignedIn(page)
        await sheet.locator('.cs-item-child .cs-reply-btn').click()
        await sheet.locator('textarea').fill(KEPT)
        await expect.poll(() => keptInStorage(page)).toContain(replies.nested.id)
        await close()
        const unread = await holdReplies(page)
        unread.answer('failure')
        const sends = await loseSends(page, replies)
        if (row.stored) sends.set('store and lose')
        await open()
        await expect(sheet.locator('.ci-error')).toBeVisible()
        await expect(sheet.locator('textarea')).toHaveValue(KEPT)
        await settleRetry(page, {
          box: sheet.locator('textarea'), bar: sheet.locator('.ci-reply-bar'), barClose: sheet.locator('.ci-reply-x'), send: sheet.locator('.ci-send'),
          retryRow: sheet.locator('.reply-failed'), repliesRetry: sheet.locator('.ci-retry'),
          item: text => sheet.locator('.cs-item').filter({ hasText: text }).first(),
        }, replies, unread, sends, row)
      })
    }

    test('a kept answer to a reply whose retry row is tapped again while the sheet still reads its replies says so and keeps the row', async ({ page }) => {
      const { replies, sheet, open, close } = await openSheetSignedIn(page)
      await sheet.locator('.cs-item-child .cs-reply-btn').click()
      await sheet.locator('textarea').fill(KEPT)
      await expect.poll(() => keptInStorage(page)).toContain(replies.nested.id)
      await close()
      const unread = await holdReplies(page)
      unread.answer('failure')
      const sends = await loseSends(page, replies)
      await open()
      await expect(sheet.locator('.ci-error')).toBeVisible()
      await sheet.locator('.ci-send').click()
      await expect(sheet.locator('.reply-failed')).toBeVisible()
      unread.holdAgain()
      unread.answer('rows')
      sends.set('answer')
      // The read the reader starts in the reply area waits; later reads are answered.
      let openRead!: () => void
      let readArrived!: () => void
      const readOut = new Promise<void>(resolve => { readArrived = resolve })
      const readGate = new Promise<void>(resolve => { openRead = resolve })
      let holdNext = true
      await page.route('**/rest/v1/post_comments?**', async route => {
        if (route.request().method() !== 'GET' || !holdNext) return route.fallback()
        holdNext = false
        readArrived()
        await readGate
        return route.fallback()
      })
      const loadFailed = async () => (await announced(page)).filter(said => said === text('error.loadFailed')).length
      const before = await loadFailed()
      await sheet.locator('.ci-retry').click()
      await readOut
      await sheet.locator('.reply-failed').click()
      await expect.poll(loadFailed).toBe(before + 1)
      await expect(sheet.locator('.reply-failed')).toBeVisible()
      expect(replies.writes).toEqual([])
      openRead()
      await expect(sheet.locator('.ci-reply-bar')).toContainText('Nested Author')
      await sheet.locator('.reply-failed').click()
      await expect.poll(() => replies.writes.length).toBe(1)
      expect(replies.writes[0]).toMatchObject({ parent_comment_id: replies.top.id })
    })

    test('a kept answer to a reply in the sheet goes to that reply once a restriction is lifted with the sheet open', async ({ page }) => {
      const { replies, sheet, open, close } = await openSheetSignedIn(page)
      const account = await restrictable(page)
      await sheet.locator('.cs-item-child .cs-reply-btn').click()
      await sheet.locator('textarea').fill(KEPT)
      await expect.poll(() => keptInStorage(page)).toContain(replies.nested.id)
      await close()
      account.restrict()
      await page.reload({ waitUntil: 'networkidle' })
      await open()
      await expect(sheet.locator('.reply-restricted')).toBeVisible()
      await expect(sheet.locator('.cs-item-child')).toContainText(replies.nested.content)
      await account.lift()
      await expect(sheet.locator('textarea')).toHaveValue(KEPT)
      await expect(sheet.locator('.ci-reply-bar')).toContainText('Nested Author')
      await expect(sheet.locator('.ci-send')).not.toHaveClass(/disabled/)
    })

    for (const written of [false, true]) for (const change of ['typed on', 'picked another reply'] as const) {
      test(`Send for a kept answer to a reply in the sheet sends nothing when the reader ${change} while it reads the replies again (${written ? 'it was written' : 'it was lost'})`, async ({ page }) => {
        const started = await spySends(page)
        const { replies, sheet, open, close } = await openSheetSignedIn(page)
        await sheet.locator('.cs-item-child .cs-reply-btn').click()
        await sheet.locator('textarea').fill(KEPT)
        await expect.poll(() => keptInStorage(page)).toContain(replies.nested.id)
        await close()
        const unread = await holdReplies(page)
        unread.answer('failure')
        const sends = await loseSends(page, replies)
        if (written) sends.set('store and lose')
        await open()
        await expect(sheet.locator('.ci-error')).toBeVisible()
        await sheet.locator('.ci-send').click()
        await expect(sheet.locator('.reply-failed')).toBeVisible()
        sends.set('answer')
        if (change === 'picked another reply') {
          unread.holdAgain()
          unread.answer('rows')
          await sheet.locator('.ci-retry').click()
          await expect(sheet.locator('.ci-reply-bar')).toContainText('Nested Author')
        }
        unread.holdAgain()
        const reread = page.waitForRequest(request => request.method() === 'GET' && request.url().includes('/rest/v1/post_comments'))
        await sheet.locator('.ci-send').click()
        await reread
        if (change === 'typed on') await sheet.locator('textarea').fill(TYPED_ON)
        else {
          await sheet.locator('.cs-item').filter({ hasText: replies.top.content }).first().locator('.cs-reply-btn').first().click()
          await expect(sheet.locator('.ci-reply-bar')).toContainText('Thread Starter')
        }
        const before = await started()
        unread.answer('rows')
        if (written) await expect.poll(async () => (await announced(page)).includes(text('plaza.commented'))).toBe(true)
        else await expect(sheet.locator('.ci-reply-bar')).toContainText(change === 'typed on' ? 'Nested Author' : 'Thread Starter')
        await sendFree(sheet.locator('.ci-send'))
        expect(await started()).toBe(before)
        await expect(sheet.locator('textarea')).toHaveValue(change === 'typed on' ? TYPED_ON : KEPT)
        expect(replies.writes).toEqual([])
      })
    }

    test('Send for a kept answer to a reply in the sheet whose replies still cannot be read says so and keeps the text', async ({ page }) => {
      const { replies, sheet, open, close } = await openSheetSignedIn(page)
      await sheet.locator('.cs-item-child .cs-reply-btn').click()
      await sheet.locator('textarea').fill(KEPT)
      await expect.poll(() => keptInStorage(page)).toContain(replies.nested.id)
      await close()
      const unread = await holdReplies(page)
      unread.answer('failure')
      const sends = await loseSends(page, replies)
      await open()
      await expect(sheet.locator('.ci-error')).toBeVisible()
      await sheet.locator('.ci-send').click()
      await expect(sheet.locator('.reply-failed')).toBeVisible()
      sends.set('answer')
      const before = await loadFailedSaid(page)
      await sheet.locator('.ci-send').click()
      await expect.poll(() => loadFailedSaid(page)).toBe(before + 1)
      await expect(sheet.locator('.reply-failed')).toBeVisible()
      await expect(sheet.locator('textarea')).toHaveValue(KEPT)
      expect(replies.writes).toEqual([])
    })

    test('Send for a kept answer to a reply sends nothing from another update opened while it looks that reply up', async ({ page }) => {
      const started = await spySends(page)
      await installTopicFixture(page)
      const OTHER = { ...UPDATE, id: '66666666-6666-4666-8666-666666666668', content: 'Another campus update', comment_count: 0 }
      await page.route('**/rest/v1/posts?**', route => route.fulfill({
        status: 200, contentType: 'application/json', headers: { 'content-range': '0-1/2' }, body: JSON.stringify([UPDATE, OTHER]),
      }))
      const replies = await serveReplies(page)
      await page.goto('/#/pages/plaza/index?view=all', { waitUntil: 'networkidle' })
      const sheet = page.locator('.comment-sheet')
      const openOn = async (index: number) => {
        await page.locator('.post-card').nth(index).getByRole('button', { name: text('a11y.comment'), exact: true }).click()
        await expect(sheet).toHaveCount(1)
      }
      const close = async () => {
        await page.locator('.comment-mask').click({ position: { x: 10, y: 10 } })
        await expect(sheet).toHaveCount(0)
      }
      await openOn(0)
      await expect(sheet.locator('.cs-item-child')).toContainText(replies.nested.content)
      await sheet.locator('.cs-item-child .cs-reply-btn').click()
      await sheet.locator('textarea').fill(KEPT)
      await expect.poll(() => keptInStorage(page)).toContain(replies.nested.id)
      await close()
      // The other update keeps a draft of its own.
      await openOn(1)
      await sheet.locator('textarea').fill('A draft under the other update')
      await expect.poll(() => keptInStorage(page)).toContain('A draft under the other update')
      await close()
      const unread = await holdReplies(page)
      unread.answer('failure')
      const sends = await loseSends(page, replies)
      await openOn(0)
      await expect(sheet.locator('.ci-error')).toBeVisible()
      await sheet.locator('.ci-send').click()
      await expect(sheet.locator('.reply-failed')).toBeVisible()
      unread.holdAgain()
      unread.answer('rows')
      sends.set('answer')
      const thread = await lengthenThread(page, replies, UPDATE.id)
      await sheet.locator('.ci-send').click()
      await thread.lookupOut
      await close()
      await openOn(1)
      await expect(sheet.locator('textarea')).toHaveValue('A draft under the other update')
      await sheet.locator('textarea').fill('A draft under the other update, typed on')
      const before = await started()
      const answered = thread.answered()
      thread.release()
      await answered
      await sendFree(sheet.locator('.ci-send'))
      expect(await started()).toBe(before)
      await expect(sheet.locator('textarea')).toHaveValue('A draft under the other update, typed on')
      expect(replies.writes).toEqual([])
    })

    test('Send for a kept answer to an older reply in the sheet sends nothing once the reader picks another reply during its lookup', async ({ page }) => {
      const started = await spySends(page)
      const { replies, sheet, open, close } = await openSheetSignedIn(page)
      await sheet.locator('.cs-item-child .cs-reply-btn').click()
      await sheet.locator('textarea').fill(KEPT)
      await expect.poll(() => keptInStorage(page)).toContain(replies.nested.id)
      await close()
      const unread = await holdReplies(page)
      unread.answer('failure')
      const sends = await loseSends(page, replies)
      await open()
      await expect(sheet.locator('.ci-error')).toBeVisible()
      await sheet.locator('.ci-send').click()
      await expect(sheet.locator('.reply-failed')).toBeVisible()
      unread.holdAgain()
      unread.answer('rows')
      sends.set('answer')
      const thread = await lengthenThread(page, replies, UPDATE.id)
      await sheet.locator('.ci-send').click()
      await thread.lookupOut
      await sheet.locator('.cs-item').filter({ hasText: thread.newest.content }).first().locator('.cs-reply-btn').first().click()
      await expect(sheet.locator('.ci-reply-bar')).toContainText('Thread Starter')
      const before = await started()
      const answered = thread.answered()
      thread.release()
      await answered
      await sendFree(sheet.locator('.ci-send'))
      expect(await started()).toBe(before)
      await expect(sheet.locator('textarea')).toHaveValue(KEPT)
      await expect(sheet.locator('.ci-reply-bar')).toContainText('Thread Starter')
      expect(replies.writes).toEqual([])
    })

    test('Send for a kept answer to a reply in the sheet leaves the box as it is when the reader removes that reply during the read (it was written)', async ({ page }) => {
      const started = await spySends(page)
      const { replies, sheet, open, close } = await openSheetSignedIn(page)
      await sheet.locator('.cs-item-child .cs-reply-btn').click()
      await sheet.locator('textarea').fill(KEPT)
      await expect.poll(() => keptInStorage(page)).toContain(replies.nested.id)
      await close()
      const unread = await holdReplies(page)
      unread.answer('failure')
      const sends = await loseSends(page, replies)
      sends.set('store and lose')
      await open()
      await expect(sheet.locator('.ci-error')).toBeVisible()
      await sheet.locator('.ci-send').click()
      await expect(sheet.locator('.reply-failed')).toBeVisible()
      sends.set('answer')
      unread.holdAgain()
      unread.answer('rows')
      await sheet.locator('.ci-retry').click()
      await expect(sheet.locator('.ci-reply-bar')).toContainText('Nested Author')
      unread.holdAgain()
      const reread = page.waitForRequest(request => request.method() === 'GET' && request.url().includes('/rest/v1/post_comments'))
      await sheet.locator('.ci-send').click()
      await reread
      await sheet.locator('.ci-reply-x').click()
      await expect(sheet.locator('.ci-reply-bar')).toHaveCount(0)
      const before = await started()
      unread.answer('rows')
      await expect.poll(async () => (await announced(page)).includes(text('plaza.commented'))).toBe(true)
      await sendFree(sheet.locator('.ci-send'))
      expect(await started()).toBe(before)
      await expect(sheet.locator('textarea')).toHaveValue(KEPT)
      await expect(sheet.locator('.ci-reply-bar')).toHaveCount(0)
      expect(replies.writes).toEqual([])
    })
  })

  /*
   * D-78 item 30: a retry whose reads are still out when the reader leaves the topic does nothing more once they are
   * answered. What is kept for the topic is what the reader typed and picked last, there or on the topic opened again.
   */
  test.describe('a retry still out when the topic is left', () => {
    const CHANGED = 'Changed on the topic opened again'
    // From the community list, as a reader opens a topic: Back then leaves that page.
    const openFromList = async (page: Page) => {
      await page.evaluate(url => { (window as unknown as { uni: { navigateTo(to: { url: string }): void } }).uni.navigateTo({ url }) },
        `/pages/post/index?id=${TOPIC.id}`)
      await expect(page).toHaveURL(TOPIC_PAGE)
    }
    // The next read of the replies waits until release(), which resolves once its answer has been read whole.
    async function holdNextRead(page: Page) {
      let arrive!: () => void
      let open!: () => void
      const asked = new Promise<void>(resolve => { arrive = resolve })
      const gate = new Promise<void>(resolve => { open = resolve })
      let holding = true
      await page.route('**/rest/v1/post_comments?**', async route => {
        if (route.request().method() !== 'GET' || !holding) return route.fallback()
        holding = false
        arrive()
        await gate
        return route.fallback()
      })
      return {
        asked,
        release: async () => {
          const answered = page.waitForResponse(response => response.request().method() === 'GET' && response.url().includes('/rest/v1/post_comments'))
          open()
          await (await answered).finished()
        },
      }
    }
    // An answer to the reply in the thread, sent while the replies can be read, whose answer was lost.
    async function lostAnswer(page: Page) {
      const replies = await openTopicSignedIn(page)
      await page.locator('.cs-item-child .cs-reply-btn').click()
      await box(page).fill(KEPT)
      await expect.poll(() => keptInStorage(page)).toContain(replies.nested.id)
      const sends = await loseSends(page, replies)
      await page.locator('.send-btn').click()
      await expect(page.locator('.reply-failed')).toBeVisible()
      sends.set('answer')
      return replies
    }

    test('the text changed on the topic opened again stays kept, and nothing is sent', async ({ page }) => {
      const replies = await lostAnswer(page)
      const read = await holdNextRead(page)
      await page.locator('.reply-failed').click()
      await read.asked
      await leaveTopic(page)
      await openTopicAgain(page)
      await expect(page.locator('.reply-bar')).toContainText('Nested Author')
      await box(page).fill(CHANGED)
      await expect.poll(() => keptInStorage(page)).toContain(CHANGED)
      await read.release()
      await expect(page.locator('.send-btn')).not.toHaveClass(/disabled/)
      await expect.poll(() => keptInStorage(page)).toContain(CHANGED)
      await expect(box(page)).toHaveValue(CHANGED)
      expect(replies.writes).toEqual([])
      expect(await announced(page)).not.toContain(text('plaza.commented'))
    })

    test('another reply picked while the retry reads is the one answered on the topic opened again', async ({ page }) => {
      const replies = await lostAnswer(page)
      const read = await holdNextRead(page)
      await page.locator('.reply-failed').click()
      await read.asked
      await page.locator('.cs-item').filter({ hasText: replies.top.content }).first().locator('.cs-reply-btn').first().click()
      await expect(page.locator('.reply-bar')).toContainText('Thread Starter')
      await leaveTopic(page)
      await openTopicAgain(page)
      await expect(box(page)).toHaveValue(KEPT)
      await expect(page.locator('.reply-bar')).toContainText('Thread Starter')
      await read.release()
      expect(replies.writes).toEqual([])
    })

    test('a retry that looks up an earlier reply once the topic is left says nothing on the page in front and sends nothing', async ({ page }) => {
      const replies = await openTopicSignedIn(page)
      await page.locator('.cs-item-child .cs-reply-btn').click()
      await box(page).fill(KEPT)
      await expect.poll(() => keptInStorage(page)).toContain(replies.nested.id)
      await leaveTopic(page)
      const unread = await holdReplies(page)
      unread.answer('failure')
      const sends = await loseSends(page, replies)
      await openFromList(page)
      await expect(page.locator('.cs-error')).toBeVisible()
      await page.locator('.send-btn').click()
      await expect(page.locator('.reply-failed')).toBeVisible()
      unread.holdAgain()
      unread.answer('rows')
      sends.set('answer')
      const thread = await lengthenThread(page, replies, TOPIC.id)
      let lookupsAnswered = 0
      page.on('requestfinished', request => { if (request.url().includes(`id=eq.${replies.nested.id}`)) lookupsAnswered += 1 })
      await page.locator('.reply-failed').click()
      await thread.lookupOut
      await leaveTopic(page)
      await openFromList(page)
      await expect(box(page)).toHaveValue(KEPT)
      const before = await loadFailedSaid(page)
      thread.release()
      // The lookup of the retry left behind, and the one of the topic opened again.
      await expect.poll(() => lookupsAnswered).toBe(2)
      await expect(page.locator('.reply-bar')).toContainText('Nested Author')
      await expect(page.locator('.send-btn')).not.toHaveClass(/disabled/)
      expect(await loadFailedSaid(page)).toBe(before)
      await expect(box(page)).toHaveValue(KEPT)
      expect(await keptInStorage(page)).toContain(replies.nested.id)
      expect(replies.writes).toEqual([])
    })
  })
})
