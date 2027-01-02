import { test, expect, type Locator, type Page } from '@playwright/test'
import { supabaseRefForBuild } from './supabase-ref'
import { CURRENT_CONSENT_VERSION } from '../src/legal'
import en from '../src/composables/i18n/messages/en'
import zh from '../src/composables/i18n/messages/zh'
import { CAMPUS_SPOTS } from '../src/composables/useCampusSpots'

// Mocked HTTP sessions must never reach the hosted Realtime service.
test.beforeEach(async ({ page }) => {
  await page.routeWebSocket(/\.supabase\.co(?:[:/]|$)/, socket => socket.close())
})

/**
 * A meetup proposal can be answered for 24 hours, whatever time it names.
 *
 * One sent in the morning for the same morning still offered "Confirm" that
 * evening, and confirming it told both people a meetup was set for a time
 * that had already gone by. The server now refuses to accept once the time is
 * more than two hours past (meetup_time_passed, the grace a rescheduled time
 * already gets). The card stops offering the one answer that can no longer
 * succeed and says why; declining and rescheduling stay as they were, and so
 * does a proposal that is still inside the two hours.
 *
 * The sentence the card shows and the sentence a refusal from the server
 * turns into are one catalog entry, so they cannot drift apart.
 */

const REF = supabaseRefForBuild()
const ME = '11111111-1111-4111-8111-111111111111'
const SELLER = '22222222-2222-4222-8222-222222222222'
const CONV = '33333333-3333-4333-8333-333333333333'
const ITEM = '44444444-4444-4444-8444-444444444444'
const MEETUP = '55555555-5555-4555-8555-555555555555'
const GEN = 'chat-meetup-generation-0001'
const HOUR = 3_600_000
const catalogs = { en, zh }
type Lang = keyof typeof catalogs

const ME_PROFILE = {
  id: ME, nickname: 'Me', avatar_url: null, tos_version: CURRENT_CONSENT_VERSION,
  suspension_level: 0, suspended_until: null, is_illini_verified: true, bio: '', location: 'UIUC',
}
const SELLER_PROFILE = { id: SELLER, nickname: 'Seller', avatar_url: null }
const CONVERSATION = {
  id: CONV, item_id: ITEM, buyer_id: ME, seller_id: SELLER,
  last_message_at: '2026-08-18T00:00:00Z', created_at: '2026-08-18T00:00:00Z',
  is_pinned_buyer: false, is_pinned_seller: false, is_muted_buyer: false, is_muted_seller: false,
  item: {
    id: ITEM, title: 'Desk lamp', title_i18n: null, images: [], price: 15,
    status: 'active', negotiable: true, user_id: SELLER,
    category: 'other', listing_type: 'sell', location: 'UIUC',
  },
  buyer: ME_PROFILE, seller: SELLER_PROFILE,
}

type Thread = { answers: string[]; meetup: Record<string, unknown> }

/* The seller proposed a meetup twelve hours ago for a time `hoursPast` hours
   before now; the reply window has twelve hours left. */
async function openThread(page: Page, hoursPast: number, lang: Lang = 'en', refuseAccept = false, spot = 'Main Library'): Promise<Thread> {
  const now = Date.now()
  const proposed = new Date(now - 12 * HOUR).toISOString()
  const meetup = {
    id: MEETUP, conversation_id: CONV, item_id: ITEM, from_user: SELLER, to_user: ME,
    spot, meet_at: new Date(now - hoursPast * HOUR).toISOString(), status: 'pending',
    parent_meetup_id: null, note: null, expires_at: new Date(now + 12 * HOUR).toISOString(),
    created_at: proposed, updated_at: proposed,
  }
  const answers: string[] = []

  await page.addInitScript(([ref, uid, gen, language]) => {
    localStorage.setItem('welcomed', '1')
    localStorage.setItem('lang', language)
    localStorage.setItem('theme_pref', 'light')
    localStorage.setItem(`sb-${ref}-auth-token`, JSON.stringify({
      tag: 'caaci-auth-value-v2', generation: gen,
      value: JSON.stringify({
        access_token: 'stub', token_type: 'bearer', expires_in: 3600,
        expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: 'r',
        user: { id: uid, email: 'member@example.test', aud: 'authenticated', role: 'authenticated' },
      }),
    }))
    localStorage.setItem(`sb-${ref}-auth-token-auth-boundary-v2`, JSON.stringify({
      v: 2, mode: 'allowed', generation: gen,
    }))
  }, [REF, ME, GEN, lang] as const)

  // The instant email after an answer is best-effort and not under test.
  await page.route('**/api/meetup-notify', route => route.fulfill({
    status: 200, contentType: 'application/json', body: '{}',
  }))
  await page.route('**/*.supabase.co/**', async route => {
    const url = new URL(route.request().url())
    const path = url.pathname + url.search
    if (path.includes('/rpc/respond_to_meetup')) {
      const action = String((route.request().postDataJSON() as { p_action?: unknown }).p_action)
      answers.push(action)
      if (action === 'accept' && refuseAccept) {
        return route.fulfill({
          status: 400, contentType: 'application/json',
          body: JSON.stringify({ code: '55000', message: 'meetup_time_passed' }),
        })
      }
      meetup.status = action === 'accept' ? 'accepted' : 'declined'
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(meetup) })
    }
    let body: unknown = []
    if (path.includes('/rpc/get_my_profile')) body = ME_PROFILE
    else if (path.includes('/rest/v1/conversations')) body = CONVERSATION
    else if (path.includes('/rest/v1/profiles')) body = [ME_PROFILE]
    else if (path.includes('/rest/v1/meetups')) body = [meetup]
    await route.fulfill({
      status: 200, contentType: 'application/json',
      headers: { 'content-range': '0-0/1' }, body: JSON.stringify(body),
    })
  })

  await page.goto(`/#/pages/chat/index?id=${CONV}`, { waitUntil: 'networkidle' })
  await expect(page.locator('.meetup-card')).toBeVisible({ timeout: 15_000 })
  return { answers, meetup }
}

const answered = (page: Page) => page.waitForRequest(request => request.url().includes('/rpc/respond_to_meetup'))

for (const lang of ['en', 'zh'] as const) {
  test(`a proposal long past its time offers no confirm and says why (${lang})`, async ({ page }) => {
    await openThread(page, 3, lang)
    const card = page.locator('.meetup-card')

    await expect(card.locator('.oc-accept'), 'the card still offers to confirm a meetup three hours gone')
      .toHaveCount(0)
    await expect(card.locator('.oc-decline')).toBeVisible()
    await expect(card.locator('.oc-counter')).toBeVisible()
    await expect(card.locator('.oc-meta')).toHaveText(catalogs[lang]['error.meetup_time_passed'])
  })
}

test('a proposal long past its time can still be rescheduled or declined', async ({ page }) => {
  const thread = await openThread(page, 3)
  const card = page.locator('.meetup-card')

  await card.locator('.oc-counter').click()
  const sheet = page.locator('.offer-sheet.open')
  await expect(sheet.locator('.os-title')).toHaveText(en['chat.meetupRescheduleTitle'])
  await sheet.locator('.os-close').click()
  await expect(sheet).toHaveCount(0)

  const sent = answered(page)
  await card.locator('.oc-decline').click()
  expect(((await sent).postDataJSON() as { p_action: string }).p_action).toBe('decline')
  await expect(card.locator('.oc-actions'), 'the declined proposal still shows its buttons').toHaveCount(0)
  expect(thread.answers).toEqual(['decline'])
})

test('a proposal inside the two hours can still be confirmed', async ({ page }) => {
  // The control: without it, a card that never offers confirm passes everything above.
  const thread = await openThread(page, 1)
  const card = page.locator('.meetup-card')

  await expect(card.locator('.oc-meta'), 'the card explains a refusal that does not apply yet').toHaveCount(0)
  const sent = answered(page)
  await card.locator('.oc-accept').click()
  expect(((await sent).postDataJSON() as { p_action: string }).p_action).toBe('accept')
  await expect(card.locator('.oc-actions'), 'the confirmed proposal still shows its buttons').toHaveCount(0)
  expect(thread.answers).toEqual(['accept'])
})

for (const lang of ['en', 'zh'] as const) {
  test(`a refusal that comes from the server reads the same sentence (${lang})`, async ({ page }) => {
    // The card was drawn inside the two hours and tapped after them, so only the server can refuse.
    const thread = await openThread(page, 1, lang, true)
    const card = page.locator('.meetup-card')

    const sent = answered(page)
    await card.locator('.oc-accept').click()
    await sent
    const toast = page.locator('uni-toast')
    await expect(toast).toContainText(/\S/)
    expect((await toast.innerText()).trim()).toBe(catalogs[lang]['error.meetup_time_passed'])
    expect(thread.answers).toEqual(['accept'])
    await expect(card.locator('.oc-decline'), 'the refused proposal can no longer be answered').toBeVisible()
  })
}

/* An answer to a meeting that the server stored is shown as done, also when the read after it fails. */
test.describe('a meeting answer stored before the next read fails', () => {
  // Only a good read after the answer carries this note: once the card shows it, that read has been handled.
  const READ_NOTE = 'by the north door'
  // The first read of the meetings asked for after the answer, with its status.
  async function readAfterAnswer(page: Page, thread: Thread, fails: boolean): Promise<number> {
    if (fails) {
      // Retry-After 0, readable across origins: the client asks again at once, so the notice follows the failed read.
      await page.route('**/rest/v1/meetups?**', route => (thread.answers.length
        ? route.fulfill({
          status: 503, contentType: 'application/json', body: JSON.stringify({ message: 'unavailable' }),
          headers: { 'Retry-After': '0', 'Access-Control-Expose-Headers': 'Retry-After' },
        })
        : route.fallback()))
    } else {
      await page.route('**/rest/v1/meetups?**', route => (thread.answers.length
        ? route.fulfill({ json: [{ ...thread.meetup, note: READ_NOTE }] })
        : route.fallback()))
    }
    const request = await page.waitForRequest(request => (
      thread.answers.length > 0 && request.method() === 'GET' && new URL(request.url()).pathname.endsWith('/meetups')
    ))
    return (await request.response())!.status()
  }

  for (const lang of ['en', 'zh'] as const) {
    for (const action of ['accept', 'decline'] as const) {
      test(`${action} stays done when the next read fails (${lang})`, async ({ page }) => {
        const thread = await openThread(page, 1, lang)
        const card = page.locator('.meetup-card')
        const read = readAfterAnswer(page, thread, true)
        await card.locator(action === 'accept' ? '.oc-accept' : '.oc-decline').click()
        expect(await read).toBe(503)
        await expect(card.locator('.oc-actions'), 'the stored answer still offers its buttons').toHaveCount(0)
        await expect(card.locator('.oc-status')).toHaveText(catalogs[lang][`chat.meetupStatus.${action === 'accept' ? 'accepted' : 'declined'}`])
        await expect(page.locator('uni-toast')).toContainText(catalogs[lang]['chat.doneRefreshPending'])
        expect(thread.answers).toEqual([action])
      })
    }
  }

  test('control: a good read after an answer adds no notice', async ({ page }) => {
    const thread = await openThread(page, 1)
    const card = page.locator('.meetup-card')
    const read = readAfterAnswer(page, thread, false)
    await card.locator('.oc-accept').click()
    expect(await read).toBe(200)
    await expect(card.locator('.oc-status')).toHaveText(en['chat.meetupStatus.accepted'])
    await expect(card.locator('.oc-note')).toHaveText(READ_NOTE)
    await expect(page.getByText(en['chat.doneRefreshPending'])).toHaveCount(0)
  })
})

/* Another time for a meeting that was not sent is still in its sheet. */
test.describe('another time that was not sent', () => {
  const grainger = CAMPUS_SPOTS.find(spot => spot.id === 'grainger')!
  const union = CAMPUS_SPOTS.find(spot => spot.id === 'illini_union')!
  const sheet = (page: Page) => page.locator('.offer-sheet.open')
  const tapBeside = (page: Page) => page.locator('.offer-mask').click({ position: { x: 20, y: 20 } })
  async function openSheet(page: Page) {
    await page.locator('.meetup-card .oc-counter').click()
    await expect(sheet(page)).toBeVisible()
  }
  async function confirmPicker(page: Page, control: Locator) {
    await control.click()
    const wheel = page.locator('.uni-picker-toggle')
    await expect(wheel).toBeVisible()
    await wheel.locator('.uni-picker-action-confirm').click()
    await expect(wheel).toHaveCount(0)
  }

  for (const lang of ['en', 'zh'] as const) {
    test(`spot, date, time and note left beside the sheet are there again (${lang})`, async ({ page }) => {
      await openThread(page, 1, lang)
      await openSheet(page)
      const label = grainger[lang]
      await sheet(page).locator('.os-quick-chip', { hasText: label }).click()
      await sheet(page).locator('input').nth(1).fill('by the north door')
      await confirmPicker(page, sheet(page).locator('.mt-picker').nth(0))
      await confirmPicker(page, sheet(page).locator('.mt-picker').nth(1))
      const pickers = sheet(page).locator('.mt-picker-label')
      const date = await pickers.nth(0).innerText()
      const time = await pickers.nth(1).innerText()
      expect(date).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      expect(time).toMatch(/^\d{2}:\d{2}$/)

      const expectKept = async () => {
        await expect(sheet(page).locator('input').nth(0)).toHaveValue(label)
        await expect(sheet(page).locator('input').nth(1)).toHaveValue('by the north door')
        await expect(pickers.nth(0)).toHaveText(date)
        await expect(pickers.nth(1)).toHaveText(time)
      }
      await tapBeside(page)
      await expect(sheet(page)).toHaveCount(0)
      await openSheet(page)
      await expectKept()

      await tapBeside(page)
      // The inbox reads the conversations page by page; the page after this one is empty.
      await page.route('**/rest/v1/conversations?**', route => (
        (route.request().headers().accept || '').includes('vnd.pgrst.object')
          ? route.fallback()
          : route.fulfill({ json: new URL(route.request().url()).searchParams.get('id')?.startsWith('gt.') ? [] : [CONVERSATION] })
      ))
      // Back: the chat was the first page, so its back control leads to the inbox.
      await page.locator('.ch-back').click()
      await page.locator('.conv-item').click()
      await expect(page.locator('.meetup-card')).toBeVisible()
      await openSheet(page)
      await expectKept()
    })
  }

  test('a known spot kept in Chinese comes back in English after the language changed', async ({ page }) => {
    await openThread(page, 1, 'zh')
    await openSheet(page)
    await sheet(page).locator('.os-quick-chip', { hasText: grainger.zh }).click()
    await expect(sheet(page).locator('input').nth(0)).toHaveValue(grainger.zh)
    await tapBeside(page)
    await page.goto('/#/pages/index/index')
    await page.locator('.mh-lang').first().click()
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')
    await page.goto(`/#/pages/chat/index?id=${CONV}`)
    await expect(page.locator('.meetup-card')).toBeVisible()
    await openSheet(page)
    await expect(sheet(page).locator('input').nth(0)).toHaveValue(grainger.en)
    await expect(sheet(page).locator('.os-quick-chip', { hasText: grainger.en })).toHaveAttribute('aria-pressed', 'true')
  })

  /* What was sent is no longer kept. */
  test.describe('and then sent', () => {
    // A picker opens on the device's own date and time. Read as campus time, that is hours from now,
    // so the composer sends it as it stands.
    test.use({ timezoneId: 'UTC' })

    // The other time is stored without changing the card, so the same sheet opens again. hold() keeps it unanswered until released.
    async function rescheduleThread(page: Page, lang: Lang = 'en', spot?: string) {
      await openThread(page, 1, lang, false, spot)
      let gate: Promise<void> | null = null
      await page.route('**/rest/v1/rpc/respond_to_meetup', async route => {
        if ((route.request().postDataJSON() as { p_action?: unknown }).p_action !== 'reschedule') return route.fallback()
        if (gate) await gate
        await route.fulfill({ json: { id: '66666666-6666-4666-8666-666666666666', status: 'pending' } })
      })
      return {
        hold() {
          let open!: () => void
          gate = new Promise<void>(done => { open = done })
          return () => { gate = null; open() }
        },
      }
    }
    // Spot, note, date and time as the sheet shows them.
    const shown = (page: Page) => Promise.all([
      sheet(page).locator('input').nth(0).inputValue(),
      sheet(page).locator('input').nth(1).inputValue(),
      sheet(page).locator('.mt-picker-label').nth(0).innerText(),
      sheet(page).locator('.mt-picker-label').nth(1).innerText(),
    ])
    async function fill(page: Page) {
      await sheet(page).locator('.os-quick-chip', { hasText: grainger.en }).click()
      await sheet(page).locator('input').nth(1).fill('by the north door')
      await confirmPicker(page, sheet(page).locator('.mt-picker').nth(0))
      await confirmPicker(page, sheet(page).locator('.mt-picker').nth(1))
    }
    const answered = (page: Page) => page.waitForResponse(response => response.url().includes('/rpc/respond_to_meetup'))

    test('a sent meeting sheet opens as it did before anything was kept', async ({ page }) => {
      await rescheduleThread(page)
      await openSheet(page)
      const blank = await shown(page)
      await fill(page)
      const filled = await shown(page)
      await tapBeside(page)
      await openSheet(page)
      await expect.poll(() => shown(page)).toEqual(filled)

      const stored = answered(page)
      await sheet(page).locator('.os-submit').click()
      await stored
      await expect(sheet(page)).toHaveCount(0)
      await openSheet(page)
      await expect.poll(() => shown(page)).toEqual(blank)
    })

    test('a meeting sheet opened again while it was out closes when it is stored', async ({ page }) => {
      const thread = await rescheduleThread(page)
      await openSheet(page)
      const blank = await shown(page)
      await fill(page)
      const filled = await shown(page)
      const release = thread.hold()
      const sent = page.waitForRequest(request => request.url().includes('/rpc/respond_to_meetup'))
      await sheet(page).locator('.os-submit').click()
      await sent
      await tapBeside(page)
      await expect(sheet(page)).toHaveCount(0)
      await openSheet(page)
      await expect.poll(() => shown(page)).toEqual(filled)

      const stored = answered(page)
      release()
      await stored
      await expect(sheet(page)).toHaveCount(0)
      await openSheet(page)
      await expect.poll(() => shown(page)).toEqual(blank)
    })

    test('a meeting sheet opened again after Back to the inbox while it was out closes when it is stored', async ({ page }) => {
      const thread = await rescheduleThread(page)
      // The inbox reads the conversations page by page; the page after this one is empty.
      await page.route('**/rest/v1/conversations?**', route => (
        (route.request().headers().accept || '').includes('vnd.pgrst.object')
          ? route.fallback()
          : route.fulfill({ json: new URL(route.request().url()).searchParams.get('id')?.startsWith('gt.') ? [] : [CONVERSATION] })
      ))
      await openSheet(page)
      const blank = await shown(page)
      await fill(page)
      const filled = await shown(page)
      const release = thread.hold()
      const sent = page.waitForRequest(request => request.url().includes('/rpc/respond_to_meetup'))
      await sheet(page).locator('.os-submit').click()
      await sent
      await tapBeside(page)
      await expect(sheet(page)).toHaveCount(0)
      await page.locator('.ch-back').click()
      await page.locator('.conv-item').click()
      await expect(page.locator('.meetup-card')).toBeVisible()
      await openSheet(page)
      await expect.poll(() => shown(page)).toEqual(filled)

      const stored = answered(page)
      release()
      await stored
      await expect(sheet(page)).toHaveCount(0)
      await openSheet(page)
      await expect.poll(() => shown(page)).toEqual(blank)
    })

    test('a known spot kept in Chinese and sent unchanged in English opens as it did before anything was kept', async ({ page }) => {
      await rescheduleThread(page)
      await openSheet(page)
      const blank = await shown(page)
      await tapBeside(page)
      const switchLanguage = async (lang: Lang) => {
        await page.goto('/#/pages/index/index')
        await page.locator('.mh-lang').first().click()
        await expect(page.locator('html')).toHaveAttribute('lang', lang)
        await page.goto(`/#/pages/chat/index?id=${CONV}`)
        await expect(page.locator('.meetup-card')).toBeVisible()
      }
      await switchLanguage('zh')
      await openSheet(page)
      await sheet(page).locator('.os-quick-chip', { hasText: union.zh }).click()
      await sheet(page).locator('input').nth(1).fill('by the north door')
      await confirmPicker(page, sheet(page).locator('.mt-picker').nth(0))
      await confirmPicker(page, sheet(page).locator('.mt-picker').nth(1))
      await tapBeside(page)
      await switchLanguage('en')
      await openSheet(page)
      await expect(sheet(page).locator('input').nth(0)).toHaveValue(union.en)

      const stored = answered(page)
      await sheet(page).locator('.os-submit').click()
      await stored
      await expect(sheet(page)).toHaveCount(0)
      await openSheet(page)
      await expect.poll(() => shown(page)).toEqual(blank)
    })

    /* A known spot shown in the label of the current language is the spot that was sent. */
    test.describe('opened again while it was out with a known spot in the other language', () => {
      const main = CAMPUS_SPOTS.find(spot => spot.id === 'main_library')!
      // A sheet with nothing kept, as the English interface shows it.
      const blankIn = (spot: string) => [spot, '', en['chat.meetupPickDate'], en['chat.meetupPickTime']]
      // Sent and held, then the sheet is closed; the returned function lets the answer through.
      async function sendHeld(page: Page, thread: { hold(): () => void }) {
        const release = thread.hold()
        const sent = page.waitForRequest(request => request.url().includes('/rpc/respond_to_meetup'))
        await sheet(page).locator('.os-submit').click()
        await sent
        await tapBeside(page)
        await expect(sheet(page)).toHaveCount(0)
        return release
      }

      test('a spot stored in Chinese and rescheduled in English closes when it is stored', async ({ page }) => {
        const thread = await rescheduleThread(page, 'en', main.zh)
        await openSheet(page)
        await expect.poll(() => shown(page)).toEqual(blankIn(main.zh))
        await confirmPicker(page, sheet(page).locator('.mt-picker').nth(0))
        await confirmPicker(page, sheet(page).locator('.mt-picker').nth(1))
        const release = await sendHeld(page, thread)
        await openSheet(page)
        await expect(sheet(page).locator('input').nth(0)).toHaveValue(main.en)

        const stored = answered(page)
        release()
        await stored
        await expect(sheet(page)).toHaveCount(0)
        await openSheet(page)
        await expect.poll(() => shown(page)).toEqual(blankIn(main.zh))
      })

      test('a sheet sent in Chinese and opened unchanged in English closes when it is stored', async ({ page }) => {
        const thread = await rescheduleThread(page, 'zh')
        // The inbox reads the conversations page by page; the page after this one is empty.
        await page.route('**/rest/v1/conversations?**', route => (
          (route.request().headers().accept || '').includes('vnd.pgrst.object')
            ? route.fallback()
            : route.fulfill({ json: new URL(route.request().url()).searchParams.get('id')?.startsWith('gt.') ? [] : [CONVERSATION] })
        ))
        await openSheet(page)
        await sheet(page).locator('.os-quick-chip', { hasText: union.zh }).click()
        await sheet(page).locator('input').nth(1).fill('by the north door')
        await confirmPicker(page, sheet(page).locator('.mt-picker').nth(0))
        await confirmPicker(page, sheet(page).locator('.mt-picker').nth(1))
        const [, note, date, time] = await shown(page)
        const release = await sendHeld(page, thread)
        await page.locator('.ch-back').click()
        await expect(page.locator('.conv-item')).toBeVisible()
        await page.goto('/#/pages/index/index')
        await page.locator('.mh-lang').first().click()
        await expect(page.locator('html')).toHaveAttribute('lang', 'en')
        await page.goto(`/#/pages/chat/index?id=${CONV}`)
        await expect(page.locator('.meetup-card')).toBeVisible()
        await openSheet(page)
        await expect.poll(() => shown(page)).toEqual([union.en, note, date, time])

        const stored = answered(page)
        release()
        await stored
        await expect(sheet(page)).toHaveCount(0)
        await openSheet(page)
        await expect.poll(() => shown(page)).toEqual(blankIn(main.en))
      })

      test('control: a sheet given another note after it opened again stays open and keeps it', async ({ page }) => {
        const thread = await rescheduleThread(page, 'en', main.zh)
        await openSheet(page)
        await sheet(page).locator('input').nth(1).fill('by the north door')
        await confirmPicker(page, sheet(page).locator('.mt-picker').nth(0))
        await confirmPicker(page, sheet(page).locator('.mt-picker').nth(1))
        const release = await sendHeld(page, thread)
        await openSheet(page)
        await expect(sheet(page).locator('input').nth(0)).toHaveValue(main.en)
        await sheet(page).locator('input').nth(1).fill('by the south door')
        const changed = await shown(page)
        expect(changed[1]).toBe('by the south door')

        // The meetings are read again once the answer has been handled.
        let released = false
        const reread = page.waitForRequest(request => (
          released && request.method() === 'GET' && new URL(request.url()).pathname.endsWith('/meetups')
        ))
        released = true
        release()
        await reread
        await expect(sheet(page)).toBeVisible()
        await expect.poll(() => shown(page)).toEqual(changed)
        await tapBeside(page)
        await expect(sheet(page)).toHaveCount(0)
        await openSheet(page)
        await expect.poll(() => shown(page)).toEqual(changed)
      })
    })
  })
})
