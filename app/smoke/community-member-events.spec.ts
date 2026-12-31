import { test, expect } from '@playwright/test'
import { AUTHOR, READER, TOPIC, announced, storeTopicEdit, text } from './community-topic-fixture'
import { CONVERSATION_ID, EVENT_ID, failMemberDraftStorage, fillMemberForm, installMemberEvents, openFresh } from './community-member-event-fixture'

const CREATE = 'pages/event/create/index'
const DETAIL = `pages/event/detail/index?id=${EVENT_ID}`
const organize = /^Organize(?: an event)?$/
const errors = {
  titleRequired: 'Add a title.',
  titleLong: 'Titles can be up to 60 characters.',
  content: 'Add details, up to 2,000 characters.',
  location: 'Add a location, up to 80 characters.',
  links: "Member events can't include links. Use the discussion or messages instead.",
  wording: 'Member events can\'t say "official" or "hosted by". Ask the site team to share an organization\'s event.',
  time: 'The start time must be within 60 days.',
  end: "The end can't be before the start or more than 30 days after it.",
  closed: "Organizing events isn't open yet.",
  limit: 'You already have 2 upcoming events. End or cancel one first.',
} as const

const invalid = [
  ['empty title', 'title', 'input', '', errors.titleRequired],
  ['long title', 'title', 'input', 'x'.repeat(61), errors.titleLong],
  ['empty details', 'content', 'textarea', '', errors.content],
  ['long details', 'content', 'textarea', 'x'.repeat(2001), errors.content],
  ['empty location', 'location', 'input', '', errors.location],
  ['long location', 'location', 'input', 'x'.repeat(81), errors.location],
  ['title link', 'title', 'input', 'Meet at https://example.test', errors.links],
  ['details link', 'content', 'textarea', 'Read https://example.test', errors.links],
  ['location link', 'location', 'input', 'www.example.org', errors.links],
  ['reserved title', 'title', 'input', 'OFFICIAL badminton', errors.wording],
  ['reserved location', 'location', 'input', 'Hosted by someone', errors.wording],
  ['missing start', 'startsAt', 'input[type="date"]', '', errors.time],
  ['past start', 'startsAt', 'input[type="date"]', '2026-11-21', errors.time],
  ['distant start', 'startsAt', 'input[type="date"]', '2027-02-01', errors.time],
  ['end before start', 'endsAt', 'input[type="date"]', '2026-11-23', errors.end],
  ['end beyond thirty days', 'endsAt', 'input[type="date"]', '2026-12-25', errors.end],
  ['incomplete end', 'endsAt', 'input[type="time"]', '', errors.end],
] as const

for (const width of [390, 1280]) {
  test.describe(`member events at ${width}px`, () => {
    test.use({
      viewport: { width, height: 900 }, isMobile: width === 390, hasTouch: width === 390,
      timezoneId: 'Asia/Shanghai',
    })

    test('closed entries stay absent, while the open switch shows every applicable entry', async ({ page }, testInfo) => {
      const fixture = await installMemberEvents(page, { open: false })
      await openFresh(page, 'pages/events/index')
      await expect(page.locator('[data-test="events-empty"]')).toBeVisible()
      const seen = await page.evaluate(() => new Promise<boolean>(resolve => {
        const start = performance.now()
        let found = false
        const sample = () => {
          found ||= document.querySelector('[data-test="member-event-start"]') !== null
          if (performance.now() - start >= 1500) resolve(found)
          else requestAnimationFrame(sample)
        }
        sample()
      }))
      expect(seen).toBe(false)
      fixture.open = true
      await page.reload({ waitUntil: 'networkidle' })
      await expect(page.getByRole('button', { name: organize })).toHaveCount(width === 390 ? 2 : 3)
      await page.screenshot({ path: testInfo.outputPath(`events-${width}-light-en.png`), animations: 'disabled' })
      await page.getByRole('tab', { name: 'Members', exact: true }).click()
      await expect(page.locator('[data-test="events-empty"]').getByRole('button', { name: organize })).toBeVisible()
    })

    test('the list renders while the creation switch response is pending', async ({ page }, testInfo) => {
      const fixture = await installMemberEvents(page)
      fixture.rows = [fixture.member]
      let releaseSwitch: (() => void) | undefined
      const heldSwitch = new Promise<void>(resolve => { releaseSwitch = resolve })
      let listRequested = false
      await page.route('**/rest/v1/rpc/community_member_events_open', async route => {
        await heldSwitch
        await route.fallback()
      })
      await page.route('**/rest/v1/rpc/list_community_events', async route => {
        listRequested = true
        await route.fallback()
      })
      try {
        await page.goto('/#/pages/events/index', { waitUntil: 'domcontentloaded' })
        await expect.poll(() => listRequested).toBe(true)
        await expect(page.getByText('Saturday badminton', { exact: true })).toBeVisible()
        await expect(page.getByRole('button', { name: organize })).toHaveCount(0)
        await page.screenshot({ path: testInfo.outputPath(`events-list-pending-${width}-light-en.png`), animations: 'disabled' })
        releaseSwitch?.()
        await expect(page.getByRole('button', { name: organize }).first()).toBeVisible()
        await page.screenshot({ path: testInfo.outputPath(`events-list-open-${width}-light-en.png`), animations: 'disabled' })
      } finally {
        releaseSwitch?.()
      }
    })

    test('draft storage failure does not block a successful publication', async ({ page }) => {
      const fixture = await installMemberEvents(page)
      await failMemberDraftStorage(page)
      await openFresh(page, CREATE)
      await fillMemberForm(page)
      await page.locator('.me-form').getByRole('button', { name: 'Organize an event', exact: true }).click()
      await expect(page).toHaveURL(new RegExp(DETAIL.replace('?', '\\?') + '$'))
      expect(fixture.createCalls).toHaveLength(1)
    })

    for (const theme of ['light', 'dark'] as const) {
      test(`draft storage failure keeps edits and retry identity in ${theme}`, async ({ page }, testInfo) => {
        await page.emulateMedia({ colorScheme: theme })
        const fixture = await installMemberEvents(page, { theme })
        fixture.createError = 'member_event_active_limit'
        await failMemberDraftStorage(page)
        await openFresh(page, CREATE)
        await fillMemberForm(page)
        const form = page.locator('.me-form')
        const submit = form.getByRole('button', { name: 'Organize an event', exact: true })
        await submit.click()
        await expect(form.getByText(text('publish.draftSaveFailed'), { exact: true })).toBeVisible()
        try {
          await expect.poll(() => fixture.createCalls.length).toBe(1)
          await expect(form.getByText(errors.limit, { exact: true })).toBeVisible()
          await expect(form.getByText(text('publish.draftSaveFailed'), { exact: true })).toBeVisible()
        } finally {
          await submit.scrollIntoViewIfNeeded()
          await page.screenshot({ path: testInfo.outputPath(`draft-storage-error-${width}-${theme}-en.png`), animations: 'disabled' })
        }
        await expect(form.getByRole('textbox', { name: 'Title', exact: true })).toHaveValue('Saturday badminton')
        fixture.createError = ''
        await submit.click()
        await expect(page).toHaveURL(new RegExp(DETAIL.replace('?', '\\?') + '$'))
        expect(fixture.createCalls).toHaveLength(2)
        expect(fixture.createCalls[1]).toEqual(fixture.createCalls[0])
      })
    }

    test('a guest follows the existing login flow', async ({ page }) => {
      await installMemberEvents(page, { reader: 'guest' })
      await openFresh(page, 'pages/events/index')
      await expect(page.getByRole('button', { name: organize }).first()).toBeVisible()
      await page.getByRole('button', { name: organize }).first().click()
      await expect(page).toHaveURL(/pages\/login\/index\?intent=[A-Za-z0-9_-]{12,80}$/)
      const route: unknown = await page.evaluate(() => JSON.parse(sessionStorage['caaci.login-return.v1']).route)
      expect(route).toMatchObject({ path: '/' + CREATE })
    })

    test('a guest opening the form directly retains the form login return', async ({ page }) => {
      await installMemberEvents(page, { reader: 'guest', open: true })
      await openFresh(page, CREATE)
      await expect(page).toHaveURL(/pages\/login\/index\?intent=[A-Za-z0-9_-]{12,80}$/)
      const route: unknown = await page.evaluate(() => JSON.parse(sessionStorage['caaci.login-return.v1']).route)
      expect(route).toEqual({ path: '/' + CREATE, params: {} })
    })

    test('an unverified member is sent to campus verification', async ({ page }) => {
      await installMemberEvents(page, { reader: 'unverified' })
      await openFresh(page, 'pages/events/index')
      await expect(page.getByRole('button', { name: organize }).first()).toBeVisible()
      await page.getByRole('button', { name: organize }).first().click()
      const sheet = page.locator('uni-actionsheet')
      await expect(sheet).toContainText('Verify your campus email to organize an event.')
      await sheet.getByRole('menuitem', { name: 'Go verify', exact: true }).click()
      await expect(page).toHaveURL(/pages\/illini-verify\/index/)
    })

    test('a verified member reaches the form', async ({ page }) => {
      await installMemberEvents(page)
      await openFresh(page, 'pages/events/index')
      await expect(page.getByRole('button', { name: organize }).first()).toBeVisible()
      await page.getByRole('button', { name: organize }).first().click()
      await expect(page).toHaveURL(/pages\/event\/create\/index/)
      await expect(page.locator('.me-form')).toBeVisible()
    })

    test('a direct form link stays closed when the switch is off', async ({ page }) => {
      const fixture = await installMemberEvents(page, { open: false })
      await openFresh(page, CREATE)
      await expect(page.getByText(errors.closed, { exact: true })).toBeVisible()
      await expect(page.locator('.me-form')).toHaveCount(0)
      expect(fixture.createCalls).toHaveLength(0)
    })

    for (const [name, field, selector, value, message] of invalid) {
      test(`local validation: ${name}`, async ({ page }) => {
        const fixture = await installMemberEvents(page)
        await openFresh(page, CREATE)
        await fillMemberForm(page)
        const group = page.locator(`.me-form [data-field="${field}"]`)
        await group.locator(selector).fill(value)
        await page.locator('.me-form').getByRole('button', { name: 'Organize an event', exact: true }).click()
        await expect(group.getByRole('alert')).toHaveText(message)
        expect(fixture.createCalls).toHaveLength(0)
      })
    }

    test('submission sends one complete payload in campus time and opens the event', async ({ page }) => {
      const fixture = await installMemberEvents(page)
      await openFresh(page, CREATE)
      await fillMemberForm(page)
      await page.locator('.me-form').getByRole('button', { name: 'Organize an event', exact: true }).click()
      await expect(page).toHaveURL(new RegExp(`pages/event/detail/index\\?id=${EVENT_ID}`))
      expect(fixture.createCalls).toEqual([{
        post_id_in: expect.stringMatching(/^[0-9a-f-]{36}$/),
        title_in: 'Saturday badminton',
        content_in: 'Bring a racket. Split court costs in person.',
        event_in: { starts_at: '2026-11-24T16:00:00.000Z', ends_at: '2026-11-24T18:00:00.000Z', location: 'ARC' },
      }])
      await expect(page.getByRole('heading', { name: 'Saturday badminton', exact: true })).toBeVisible()
      // The list gives a member's event no summary: what its organizer wrote is read from the topic.
      await expect(page.locator('.ed-summary')).toHaveText('Bring a racket. Split court costs in person.')
    })

    test('an omitted end is sent as null', async ({ page }) => {
      const fixture = await installMemberEvents(page)
      await openFresh(page, CREATE)
      await fillMemberForm(page)
      await page.locator('[data-field="endsAt"] input[type="date"]').fill('')
      await page.locator('[data-field="endsAt"] input[type="time"]').fill('')
      await page.locator('.me-form').getByRole('button', { name: 'Organize an event', exact: true }).click()
      await expect(page).toHaveURL(/pages\/event\/detail\/index/)
      expect(fixture.createCalls).toHaveLength(1)
      expect(fixture.createCalls[0]).toMatchObject({ event_in: { ends_at: null } })
    })

    test('an uncertain result survives reload and retries the same post id', async ({ page }) => {
      const fixture = await installMemberEvents(page)
      fixture.abortCreateOnce = true
      await openFresh(page, CREATE)
      await fillMemberForm(page)
      await page.locator('.me-form').getByRole('button', { name: 'Organize an event', exact: true }).click()
      await expect(page.locator('.me-form > [role="alert"]')).toBeVisible()
      expect(fixture.createCalls).toHaveLength(1)
      await page.reload({ waitUntil: 'networkidle' })
      await expect(page.locator('[data-field="title"] input')).toHaveValue('Saturday badminton')
      await page.locator('.me-form').getByRole('button', { name: 'Organize an event', exact: true }).click()
      await expect(page).toHaveURL(/pages\/event\/detail\/index/)
      expect(fixture.createCalls).toHaveLength(2)
      expect(fixture.createCalls[1]).toEqual(fixture.createCalls[0])
    })

    for (const [code, message] of [['member_event_active_limit', errors.limit], ['member_events_closed', errors.closed]] as const) {
      test(`server rejection: ${code}`, async ({ page }) => {
        const fixture = await installMemberEvents(page)
        fixture.createError = code
        await openFresh(page, CREATE)
        await fillMemberForm(page)
        await page.locator('.me-form').getByRole('button', { name: 'Organize an event', exact: true }).click()
        await expect(page.locator('.me-form > [role="alert"]')).toHaveText(message)
        expect(fixture.createCalls).toHaveLength(1)
      })
    }

    for (const reader of ['owner', 'restricted-owner'] as const) {
      test(`${reader} can cancel while creation is closed`, async ({ page }, testInfo) => {
        const fixture = await installMemberEvents(page, { reader, open: false })
        fixture.rows = [fixture.member]
        await openFresh(page, DETAIL)
        await expect(page.getByRole('button', { name: 'Message organizer', exact: true })).toHaveCount(0)
        await expect(page.getByRole('button', { name: 'Message', exact: true })).toHaveCount(0)
        await page.screenshot({ path: testInfo.outputPath(`event-${reader}-${width}-light-en.png`), animations: 'disabled' })
        await expect(page.locator('.ed-more')).toBeVisible()
        await page.locator('.ed-more').click()
        const menu = page.locator('uni-actionsheet')
        await expect(menu.getByRole('menuitem', { name: 'Copy link', exact: true })).toBeVisible()
        await expect(menu.getByRole('menuitem', { name: 'Report', exact: true })).toHaveCount(0)
        await menu.getByRole('menuitem', { name: 'Cancel event', exact: true }).click()
        const modal = page.locator('uni-modal')
        await expect(modal).toContainText("This can't be undone.")
        await modal.getByRole('button', { name: 'Confirm', exact: true }).click()
        await expect(page.getByText(text('events.status.cancelled'), { exact: true })).toBeVisible()
        await page.screenshot({ path: testInfo.outputPath(`event-${reader}-cancelled-${width}-light-en.png`), animations: 'disabled' })
        expect(fixture.cancelCalls).toHaveLength(1)
        for (const call of fixture.cancelCalls) {
          expect(call.body).toEqual({ cancelled_at: expect.any(String) })
          const url = new URL(call.url)
          expect(url.searchParams.get('id')).toBe(`eq.${EVENT_ID}`)
          expect(url.searchParams.get('organizer_user_id')).toBe(`eq.${READER}`)
        }
      })
    }

    test('another member can report and message but cannot cancel', async ({ page }, testInfo) => {
      const fixture = await installMemberEvents(page)
      fixture.rows = [fixture.member]
      await openFresh(page, DETAIL)
      await expect(page.getByRole('button', { name: 'Message organizer', exact: true })).toBeVisible()
      await expect(page.getByRole('button', { name: 'Message', exact: true })).toBeVisible()
      await page.screenshot({ path: testInfo.outputPath(`event-member-${width}-light-en.png`), animations: 'disabled' })
      await page.locator('.ed-more').click()
      const menu = page.locator('uni-actionsheet')
      await expect(menu.getByRole('menuitem', { name: 'Report', exact: true })).toBeVisible()
      await expect(menu.getByRole('menuitem', { name: 'Cancel event', exact: true })).toHaveCount(0)
      await menu.getByRole('menuitem', { name: 'Report', exact: true }).click()
      const reason = menu.getByRole('menuitem', { name: text('report.reasonSpam'), exact: true })
      await expect(reason).toBeVisible()
      await page.screenshot({ path: testInfo.outputPath(`event-report-${width}-light-en.png`), animations: 'disabled' })
      await reason.click()
      await page.getByRole('button', { name: text('welcome.skip'), exact: true }).click()
      await expect.poll(() => announced(page)).toContain(text('report.thanksCommunity'))
      expect(fixture.reportCalls).toEqual([{
        reporter_id: READER, target_type: 'post', target_id: TOPIC.id,
        reason: text('report.reasonSpam'), note: '',
      }])
      await page.getByRole('button', { name: 'Message organizer', exact: true }).click()
      await expect(page).toHaveURL(new RegExp(`pages/chat/index\\?id=${CONVERSATION_ID}$`))
      expect(fixture.conversationCalls).toEqual([{
        item_id: null, buyer_id: READER, seller_id: AUTHOR, is_direct: true,
      }])
    })

    for (const theme of ['light', 'dark'] as const) {
      test(`create form ${theme} Chinese evidence`, async ({ page }, testInfo) => {
        await page.emulateMedia({ colorScheme: theme })
        await installMemberEvents(page, { lang: 'zh', theme })
        await openFresh(page, CREATE)
        await expect(page.locator('.me-form')).toBeVisible()
        await expect(page.getByPlaceholder('周六下午 ARC 羽毛球，3 缺 3')).toBeVisible()
        await expect(page.getByPlaceholder('ARC（公共场所）')).toBeVisible()
        await expect(page.getByPlaceholder('费用怎么分、要带什么、怎么联系你')).toBeVisible()
        await expect(page.getByText('私人住所只写大致区域，不要写门牌号和房间号', { exact: true })).toBeVisible()
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
        await page.screenshot({ path: testInfo.outputPath(`create-${width}-${theme}-zh.png`), animations: 'disabled' })
      })
    }
  })
}

// D-68: list_community_events gives a member's event no summary. What its organizer wrote is the content of
// the discussion topic, which the event page reads as the reader, the way the topic page does.
test.describe('member event description', () => {
  const isTopicRead = (url: URL) => url.pathname === '/rest/v1/posts' && url.searchParams.get('id') === `eq.${TOPIC.id}`

  test("shows the topic text in the reader's language, as plain text that keeps its line breaks", async ({ page }) => {
    const fixture = await installMemberEvents(page, { lang: 'zh' })
    fixture.rows = [fixture.member]
    const written = 'Bring a racket.\n<b>Split court costs in person.</b>'
    const translated = '\u5e26\u4e0a\u7403\u62cd\u3002\n<b>\u573a\u5730\u8d39\u73b0\u573a\u5e73\u644a\u3002</b>'
    await page.route(isTopicRead, route => route.fulfill({
      contentType: 'application/json', body: JSON.stringify([{ content: written, content_i18n: { en: written, zh: translated } }]),
    }))
    await openFresh(page, DETAIL)
    const description = page.locator('.ed-summary')
    await expect(description).toBeVisible()
    expect(await description.evaluate(node => (node as HTMLElement).innerText)).toBe(translated)
    await expect(description.locator('b')).toHaveCount(0)
  })

  test('without a usable answer the page has no description and no error', async ({ page }) => {
    const fixture = await installMemberEvents(page)
    fixture.rows = [fixture.member]
    let reply: { status: number; body: string } | undefined
    await page.route(isTopicRead, route => reply
      ? route.fulfill({ status: reply.status, contentType: 'application/json', body: reply.body })
      : route.fallback())
    const description = page.locator('.ed-summary')
    const actions = () => page.locator('[data-action]').evaluateAll(nodes => nodes.map(node => node.getAttribute('data-action')))
    await openFresh(page, DETAIL)
    await expect(description).toHaveText(TOPIC.content)
    const shown = await actions()
    for (const next of [
      // Row security returns no row for a topic that is hidden or deleted.
      { status: 200, body: '[]' },
      { status: 500, body: '{"message":"Synthetic failure"}' },
    ]) {
      reply = next
      const response = page.waitForResponse(candidate => isTopicRead(new URL(candidate.url())))
      await page.reload({ waitUntil: 'networkidle' })
      await (await response).finished()
      // Absence is judged after the answer has arrived and the page has drawn the frames after it.
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve(null)))))
      await expect(page.getByRole('heading', { name: 'Saturday badminton', exact: true })).toBeVisible()
      expect(await actions(), next.body).toEqual(shown)
      expect(await description.count(), next.body).toBe(0)
      expect(await page.getByRole('alert').count(), next.body).toBe(0)
      expect(await announced(page), next.body).toEqual([])
    }
  })

  test('a pending topic read never holds the event page, and the description appears once it arrives', async ({ page }) => {
    const fixture = await installMemberEvents(page)
    fixture.rows = [fixture.member]
    let release = () => {}
    const pending = new Promise<void>(resolve => { release = resolve })
    await page.route(isTopicRead, async route => {
      await pending
      await route.fallback()
    })
    const asked = page.waitForRequest(request => isTopicRead(new URL(request.url())))
    const description = page.locator('.ed-summary')
    try {
      await page.goto(`/#/${DETAIL}`, { waitUntil: 'domcontentloaded' })
      await asked
      await expect(page.getByRole('heading', { name: 'Saturday badminton', exact: true })).toBeVisible()
      await expect(page.locator('[data-test="event-wrong-info"]')).toBeVisible()
      expect(await description.count()).toBe(0)
    } finally {
      release()
    }
    await expect(description).toHaveText(TOPIC.content)
  })

  test('an answer asked for before its organizer changed the text does not bring the old one back', async ({ page }) => {
    const fixture = await installMemberEvents(page, { reader: 'owner' })
    fixture.rows = [fixture.member]
    const topic = { ...TOPIC, user_id: READER, category: 'events-social' }
    let release = () => {}
    const first = { sent: false, held: new Promise<void>(resolve => { release = resolve }) }
    await page.route(isTopicRead, async route => {
      const row = { ...topic }
      if (!first.sent) { first.sent = true; await first.held }
      return route.fulfill({ contentType: 'application/json', body: JSON.stringify([row]) })
    })
    await page.route('**/rest/v1/community_events?**', route => route.fulfill({ contentType: 'application/json', body: JSON.stringify(fixture.rows) }))
    await page.route('**/rest/v1/rpc/edit_my_topic', route => {
      const { status, body } = storeTopicEdit(topic, route.request().postDataJSON())
      return route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
    })
    const asked = page.waitForRequest(request => isTopicRead(new URL(request.url())))
    await page.goto(`/#/${DETAIL}`, { waitUntil: 'domcontentloaded' })
    await asked
    await page.locator('[data-action="discuss"]').click()
    await page.locator('.header .more-btn').click()
    await page.locator('.uni-actionsheet__cell').getByText('Edit', { exact: true }).click()
    await page.locator('.topic-editor textarea').fill('Bring a racket and water.')
    await page.locator('.topic-editor').getByRole('button', { name: 'Save Changes', exact: true }).click()
    await expect(page.locator('.content-wrap .content')).toHaveText('Bring a racket and water.')
    await page.goBack()
    const description = page.locator('.ed-summary')
    await expect(description).toHaveText('Bring a racket and water.')
    const answered = page.waitForResponse(response => isTopicRead(new URL(response.url())))
    release()
    await (await answered).finished()
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve(null)))))
    await expect(description).toHaveText('Bring a racket and water.')
  })

  // The discussion of another source's event is opened by the site with a stock sentence, not by its organizer.
  test("another source's discussion topic is not read as its description", async ({ context }) => {
    for (const source of ['caaci', 'partner', 'campus'] as const) {
      const page = await context.newPage()
      const fixture = await installMemberEvents(page, { reader: 'guest' })
      fixture.rows = [{ ...fixture.member, source_type: source, title_en: 'Synthetic event', organizer_user_id: null, organizer_nickname: null }]
      let asks = 0
      page.on('request', request => {
        if (isTopicRead(new URL(request.url()))) asks += 1
      })
      await page.goto(`/#/${DETAIL}`, { waitUntil: 'networkidle' })
      await expect(page.locator('.ed-title')).toBeVisible()
      expect(asks, source).toBe(0)
      expect(await page.locator('.ed-summary').count(), source).toBe(0)
      await page.close()
    }
  })
})
