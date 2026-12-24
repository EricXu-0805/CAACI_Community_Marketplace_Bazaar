import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { test, expect, type Locator, type Page, type WebSocketRoute } from '@playwright/test'
import { CURRENT_CONSENT_VERSION } from '../src/legal'
import { supabaseRefForBuild } from './supabase-ref'

test.use({ browserName: process.env.CHAT_AUDIT_BROWSER === 'chromium' ? 'chromium' : 'webkit' })

/*
 * A conversation longer than one page can be read back to its first message.
 *
 * The thread opens on its latest 200 messages. Scrolling up to the top, or
 * using the row at the top, reads the 200 before them, and the message being
 * read stays where it is while they go in above it. Offers and meetups are
 * read for the whole conversation: one from a page that has not been read yet
 * waits for that page, unless there is still something to do on it.
 *
 * Everything here is synthetic. The database answers PostgREST's own filters,
 * order, limit and count, so each read gets exactly the rows it asked for, and a
 * message arrives the way the hosted service delivers it: as a Postgres
 * Changes frame on a socket that completes the SDK's handshake. A case can
 * keep the answer to an earlier page back, so it decides what happens while
 * that page is on its way.
 */
const ME = '11111111-1111-4111-8111-111111111111'
const PEER = '22222222-2222-4222-8222-222222222222'
const OTHER_PEER = '55555555-5555-4555-8555-555555555555'
const OTHER_ACCOUNT = '77777777-7777-4777-8777-777777777777'
const CONV = '44444444-4444-4444-8444-444444444444'
const OTHER_CONV = '99999999-9999-4999-8999-999999999999'
const ITEM = '88888888-8888-4888-8888-888888888888'
const THREAD_TOPIC = `realtime:messages:${CONV}`
const MINUTE = 60_000
const DAY = 24 * 60 * MINUTE
const NOW = Date.parse('2026-12-24T00:10:00Z')

const messageId = (n: number, conversation = CONV) => `${conversation.slice(0, 8)}-6666-4666-8666-${String(n).padStart(12, '0')}`
const cardId = (n: number) => `aaaaaaaa-aaaa-4aaa-8aaa-${String(n).padStart(12, '0')}`
const NEXT_WEEK_MEETUP = cardId(1)
const WAITING_OFFER = cardId(2)
const DECLINED_OFFER = cardId(3)
const COUNTERED_OFFER = cardId(4)
const NEW_PROPOSAL = cardId(5)

interface Binding { id: number; event: string; table: string; filter?: string }
interface Message {
  id: string; conversation_id: string; sender_id: string; content: string
  message_type: string; is_read: boolean; created_at: string
}
type Card = Record<string, unknown> & { id: string; conversation_id: string; status: string; created_at: string }

async function within<T>(signal: Promise<T>, label: string): Promise<T> {
  let timeout!: ReturnType<typeof setTimeout>
  try {
    return await Promise.race([
      signal,
      new Promise<never>((_, reject) => {
        timeout = setTimeout(() => reject(new Error(`No ${label} signal`)), 10_000)
      }),
    ])
  } finally {
    clearTimeout(timeout)
  }
}

async function conversation(page: Page, options: { count: number; other?: number; cards?: boolean }) {
  await page.clock.setFixedTime(new Date(NOW))
  const profile = {
    id: ME, nickname: 'Buyer', avatar_url: null, tos_version: CURRENT_CONSENT_VERSION,
    suspension_level: 0, suspended_until: null,
  }
  const peer = { id: PEER, nickname: 'Long thread', avatar_url: null }
  const otherPeer = { id: OTHER_PEER, nickname: 'Short thread', avatar_url: null }
  const otherProfile = { ...profile, id: OTHER_ACCOUNT, nickname: 'Second reader' }
  let signedInAs = ME

  // One message a minute, the last of them a few minutes ago.
  const opened = NOW
  const start = opened - (options.count + 5) * MINUTE
  const at = (n: number, seconds = 0) => new Date(start + n * MINUTE + seconds * 1000).toISOString()
  const messages: Message[] = []
  for (let n = 1; n <= options.count; n++) {
    messages.push({
      id: messageId(n), conversation_id: CONV, sender_id: n % 2 ? PEER : ME, content: `Message ${n}`,
      message_type: 'text', is_read: true, created_at: at(n),
    })
  }
  for (let n = 1; n <= (options.other || 0); n++) {
    messages.push({
      id: messageId(n, OTHER_CONV), conversation_id: OTHER_CONV, sender_id: OTHER_PEER, content: `Other ${n}`,
      message_type: 'text', is_read: true, created_at: at(n),
    })
  }
  const inConversation = (id: string) => messages.filter(message => message.conversation_id === id)

  // Cards sit half a minute after the message they are numbered by.
  const card = (id: string, n: number, status: string, extra: Record<string, unknown>): Card => ({
    id, conversation_id: CONV, item_id: ITEM, from_user: PEER, to_user: ME, status, note: null,
    expires_at: new Date(opened + 12 * 60 * MINUTE).toISOString(), created_at: at(n, 30), updated_at: at(n, 30),
    ...extra,
  })
  const meetups: Card[] = options.cards ? [
    card(NEXT_WEEK_MEETUP, 10, 'accepted', {
      spot: 'Main Library', meet_at: new Date(opened + 7 * DAY).toISOString(), parent_meetup_id: null,
    }),
  ] : []
  const offers: Card[] = options.cards ? [
    card(WAITING_OFFER, 40, 'pending', { price: 12, parent_offer_id: null }),
    card(DECLINED_OFFER, 30, 'declined', { price: 5, parent_offer_id: null }),
    card(COUNTERED_OFFER, 120, 'countered', { price: 8, parent_offer_id: null }),
  ] : []

  const conversationRow = (id: string, counterpart: typeof peer) => {
    const latest = inConversation(id).at(-1)
    return {
      id, buyer_id: ME, seller_id: counterpart.id, is_direct: false, item_id: ITEM,
      item: {
        id: ITEM, title: 'Desk lamp', title_i18n: null, images: [], price: 15, status: 'active',
        negotiable: true, user_id: counterpart.id, category: 'other', listing_type: 'sell', location: 'UIUC',
      },
      buyer: profile, seller: counterpart, created_at: at(0), last_message_at: latest?.created_at ?? at(0),
      is_pinned_buyer: false, is_pinned_seller: false, is_muted_buyer: false, is_muted_seller: false,
      is_unread_buyer: false, is_unread_seller: false, latest_messages: latest ? [latest] : [], unread_messages: [],
    }
  }
  const conversations = () => [
    conversationRow(CONV, peer),
    ...(options.other ? [conversationRow(OTHER_CONV, otherPeer)] : []),
  ]

  // PostgREST's own predicates: the cursor, the order and the limit each read asked for.
  const pageCursor = (url: URL) => url.searchParams.get('or')
    ?.match(/^\(created_at\.(gt|lt)\.([^,]+),and\(created_at\.eq\.[^,]+,id\.(?:gt|lt)\.([^)]+)\)\)$/)
  const messageRows = (url: URL) => {
    const params = url.searchParams
    const eq = (key: string) => params.get(key)?.match(/^eq\.(.+)$/)?.[1]
    const cursor = pageCursor(url)
    const order = (params.get('order') || 'created_at.desc,id.desc').split(',')
    const matching = messages.filter((m) => {
      if (eq('conversation_id') && m.conversation_id !== eq('conversation_id')) return false
      if (eq('id') && m.id !== eq('id')) return false
      if (cursor) {
        const delta = Date.parse(m.created_at) - Date.parse(cursor[2]) || m.id.localeCompare(cursor[3])
        if (cursor[1] === 'gt' ? delta <= 0 : delta >= 0) return false
      }
      return true
    }).sort((a, b) => {
      for (const clause of order) {
        const [field, direction] = clause.split('.')
        const delta = field === 'id' ? a.id.localeCompare(b.id) : a.created_at.localeCompare(b.created_at)
        if (delta) return direction === 'desc' ? -delta : delta
      }
      return 0
    })
    return {
      total: matching.length,
      rows: matching.slice(0, Number(params.get('limit') || 200))
        .map(m => ({ ...m, sender: m.sender_id === ME ? profile : m.sender_id === PEER ? peer : otherPeer })),
    }
  }

  // Reads of an earlier page, in the order they were asked for.
  const earlierReads: Array<{ before: string; limit: number }> = []
  let gate: { waiting: boolean; reached: () => void; released: Promise<void>; answered: () => void } | null = null
  let earlierUnavailable = false
  const reschedules: Array<Record<string, unknown>> = []
  const sockets = new Set<{ route: WebSocketRoute; joined: Map<string, Binding[]> }>()
  let channelJoined!: () => void
  const joinedThread = new Promise<void>(resolve => { channelJoined = resolve })

  await page.addInitScript(([ref, id]) => {
    localStorage.setItem('welcomed', '1'); localStorage.setItem('lang', 'en'); localStorage.setItem('theme_pref', 'light')
    const generation = 'chat-earlier-messages-fixture-01'
    localStorage.setItem(`sb-${ref}-auth-token`, JSON.stringify({ tag: 'caaci-auth-value-v2', generation,
      value: JSON.stringify({ access_token: 'stub', refresh_token: 'stub', token_type: 'bearer', expires_in: 3600,
        expires_at: Math.floor(Date.now() / 1000) + 3600,
        user: { id, email: 'fixture@example.invalid', aud: 'authenticated', role: 'authenticated' } }) }))
    localStorage.setItem(`sb-${ref}-auth-token-auth-boundary-v2`, JSON.stringify({ v: 2, mode: 'allowed', generation }))
  }, [supabaseRefForBuild(), ME] as const)
  // The SDK's Phoenix v2 handshake: every join, leave and heartbeat is acknowledged.
  await page.routeWebSocket(/supabase\.co/, (route) => {
    const socket = { route, joined: new Map<string, Binding[]>() }
    sockets.add(socket)
    route.onMessage((message) => {
      if (typeof message !== 'string') return
      const [joinRef, ref, topic, event, payload] = JSON.parse(message)
      let response: object = {}
      if (event === 'phx_join') {
        const bindings = (payload.config?.postgres_changes || [])
          .map((filter: object, index: number) => ({ ...filter, id: index + 1 }))
        socket.joined.set(topic, bindings)
        response = { postgres_changes: bindings }
        if (topic === THREAD_TOPIC) channelJoined()
      } else if (event === 'phx_leave') {
        socket.joined.delete(topic)
      }
      route.send(JSON.stringify([joinRef, ref, topic, 'phx_reply', { status: 'ok', response }]))
    })
  })
  await page.route(url => url.pathname.startsWith('/api/'), route => route.fulfill({ contentType: 'application/json',
    body: JSON.stringify({ flagged: false, categories: [], messages: [], events: [] }) }))
  await page.route('**/*.supabase.co/**', async (route) => {
    const request = route.request(), url = new URL(request.url()), path = url.pathname
    const eq = (key: string) => url.searchParams.get(key)?.match(/^eq\.(.+)$/)?.[1]
    if (request.method() === 'HEAD') {
      return route.fulfill({ status: 200, body: '',
        headers: { 'content-range': '*/0', 'access-control-expose-headers': 'content-range' } })
    }
    let data: unknown = []
    let headers: Record<string, string> | undefined
    if (path.endsWith('/rpc/get_my_profile')) data = signedInAs === ME ? profile : otherProfile
    else if (path.endsWith('/rpc/reschedule_accepted_meetup')) {
      const body = request.postDataJSON() as Record<string, unknown>
      reschedules.push(body)
      const previous = meetups.find(meetup => meetup.id === body.p_meetup_id)!
      previous.status = 'rescheduled'
      const now = new Date(opened).toISOString()
      const proposal: Card = {
        ...previous, id: NEW_PROPOSAL, status: 'pending', from_user: ME, to_user: PEER, spot: body.p_new_spot,
        meet_at: body.p_new_meet_at, parent_meetup_id: previous.id, created_at: now, updated_at: now,
        expires_at: new Date(opened + DAY).toISOString(),
      }
      meetups.push(proposal)
      data = proposal
    } else if (path.includes('/rpc/')) data = null
    else if (path.endsWith('/profiles')) data = [profile, peer, otherPeer]
    else if (path.endsWith('/conversations')) {
      const mine = signedInAs === ME ? conversations() : []
      const id = eq('id')
      data = id ? mine.filter(row => row.id === id) : url.searchParams.get('id')?.startsWith('gt.') ? [] : mine
    } else if (path.endsWith('/meetups')) {
      data = signedInAs === ME ? meetups.filter(meetup => meetup.conversation_id === eq('conversation_id')) : []
    } else if (path.endsWith('/offers')) {
      data = signedInAs === ME ? offers.filter(offer => offer.conversation_id === eq('conversation_id')) : []
    } else if (path.endsWith('/messages') && request.method() === 'GET') {
      // The answer is what the table held when the read was asked for.
      const read = signedInAs === ME ? messageRows(url) : { total: 0, rows: [] }
      data = read.rows
      // A counted read is also told how many rows matched in all, the way PostgREST tells it.
      if (request.headers().prefer?.includes('count=exact')) {
        headers = {
          'content-range': `${read.rows.length ? `0-${read.rows.length - 1}` : '*'}/${read.total}`,
          'access-control-expose-headers': 'content-range',
        }
      }
      const cursor = pageCursor(url)
      if (cursor?.[1] === 'lt' && url.searchParams.get('select')?.includes('sender:profiles')) {
        earlierReads.push({ before: cursor[3], limit: Number(url.searchParams.get('limit')) })
        const held = gate
        if (held) {
          held.waiting = true
          held.reached()
          await held.released
        }
        if (earlierUnavailable) {
          await route.fulfill({ status: 503, contentType: 'application/json',
            body: JSON.stringify({ code: '503', message: 'unavailable' }) })
        } else {
          await route.fulfill({ contentType: 'application/json', headers, body: JSON.stringify(data) })
        }
        held?.answered()
        return
      }
    }
    if (request.headers().accept?.includes('vnd.pgrst.object') && Array.isArray(data)) data = data[0] ?? null
    return route.fulfill({ contentType: 'application/json', headers, body: JSON.stringify(data) })
  })

  return {
    messages: () => inConversation(CONV),
    earlierReads: () => [...earlierReads],
    reschedules: () => [...reschedules],
    joined: () => within(joinedThread, 'thread channel join'),
    failEarlier(unavailable: boolean) { earlierUnavailable = unavailable },
    /** Keeps the answer to every earlier page back until release(). */
    holdEarlier() {
      let release!: () => void, answered!: () => void, reached!: () => void
      const released = new Promise<void>((resolve) => { release = resolve })
      const done = new Promise<void>((resolve) => { answered = resolve })
      const asked = new Promise<void>((resolve) => { reached = resolve })
      const held = { waiting: false, reached, released, answered }
      gate = held
      return {
        asked: () => within(asked, 'earlier-page request'),
        /** Answers the held request; callers await the resulting state on screen. */
        async release() {
          gate = null
          release()
          if (held.waiting) await within(done, 'earlier-page response')
        },
      }
    },
    /** The other person sends a message: stored, then pushed to every channel that subscribed to it. */
    deliver(n: number, createdAt = new Date(opened).toISOString()): Message {
      const row: Message = {
        id: messageId(n), conversation_id: CONV, sender_id: PEER, content: `Message ${n}`,
        message_type: 'text', is_read: false, created_at: createdAt,
      }
      messages.push(row)
      const matches = (filter = '') => {
        const [, column, operator, value] = /^(\w+)=(eq|neq)\.(.+)$/.exec(filter) || []
        const actual = (row as unknown as Record<string, string>)[column]
        return operator === 'eq' ? actual === value : operator === 'neq' ? actual !== value : false
      }
      for (const socket of sockets) {
        for (const [topic, bindings] of socket.joined) {
          const ids = bindings
            .filter(binding => binding.table === 'messages' && binding.event === 'INSERT' && matches(binding.filter))
            .map(binding => binding.id)
          if (!ids.length) continue
          socket.route.send(JSON.stringify([null, null, topic, 'postgres_changes', { ids, data: {
            schema: 'public', table: 'messages', commit_timestamp: row.created_at, type: 'INSERT',
            columns: [], record: row, errors: null,
          } }]))
        }
      }
      return row
    },
    async signInAsOther() {
      signedInAs = OTHER_ACCOUNT
      // Another tab installs the second account's session, then broadcasts the same event as auth-js.
      await page.evaluate(([ref, id]) => {
        const key = `sb-${ref}-auth-token`
        const stored = JSON.parse(localStorage.getItem(key) || '{}')
        const previous = JSON.parse(stored.value || '{}')
        const session = { ...previous, access_token: 'stub-second', refresh_token: 'stub-second',
          token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600,
          user: { ...previous.user, id, aud: 'authenticated', role: 'authenticated' } }
        localStorage.setItem(key, JSON.stringify({ ...stored, value: JSON.stringify(session) }))
        const channel = new BroadcastChannel(key)
        channel.postMessage({ event: 'SIGNED_IN', session })
        channel.close()
      }, [supabaseRefForBuild(), OTHER_ACCOUNT] as const)
    },
  }
}

type Thread = Awaited<ReturnType<typeof conversation>>

const rows = (page: Page) => page.locator('.message-list .msg-row')
const earlierRow = (page: Page) => page.locator('.message-list .earlier-row')
// The element that scrolls inside uni's scroll-view.
const scroller = (page: Page) => page.locator('.message-list .uni-scroll-view-scrollbar-hidden')
const drawnMessages = (page: Page) => rows(page).evaluateAll(nodes => nodes.map(node => node.id))
const expectedMessages = (state: Thread, from = 1) => state.messages().slice(from - 1).map(message => `m-${message.id}`)
// Every message and card, top to bottom.
const drawnEntries = (page: Page) => page.locator('.message-list').locator('.msg-row, .offer-entry')
  .evaluateAll(nodes => nodes.map(node => node.id))

/** Subscribe to scroll changes, including the current position if the opening scroll has finished. */
async function atEnd(list: Locator) {
  await list.evaluate(element => new Promise<void>((resolve, reject) => {
    const content = element.querySelector<HTMLElement>('.uni-scroll-view-content')!
    let frame: number | undefined
    const observer = new MutationObserver(() => check())
    observer.observe(content, { attributes: true, attributeFilter: ['style'] })
    const timeout = setTimeout(() => {
      if (frame !== undefined) cancelAnimationFrame(frame)
      observer.disconnect()
      element.removeEventListener('scroll', changed)
      const last = [...element.querySelectorAll<HTMLElement>('.msg-row, .offer-entry')].at(-1)!
      reject(new Error('The opening scroll did not reach the end: ' + JSON.stringify({
        top: element.scrollTop, height: element.scrollHeight,
        clientHeight: element.clientHeight, offsetHeight: (element as HTMLElement).offsetHeight,
        transform: content.style.transform, overflow: (element as HTMLElement).style.overflowY,
        last: last.id, lastTop: last.getBoundingClientRect().top - element.getBoundingClientRect().top,
      })))
    }, 10_000)
    function changed() {
      check()
    }
    function atRest() {
      return element.scrollHeight - element.clientHeight - element.scrollTop <= 1
        && !content.style.transform
    }
    function check() {
      if (!atRest() || frame !== undefined) return
      // A rendered boundary lets the native scroll event reach uni before the
      // case performs its next upward scroll, including an already-resting list.
      frame = requestAnimationFrame(() => {
        frame = undefined
        if (!atRest()) return
        clearTimeout(timeout)
        observer.disconnect()
        element.removeEventListener('scroll', changed)
        resolve()
      })
    }
    element.addEventListener('scroll', changed)
    check()
  }))
}

/** Opens the thread on its own page and waits until it rests at its end, subscribed. */
async function openThread(page: Page, state: Thread, expectedRows = 200) {
  await page.goto(`/#/pages/chat/index?id=${CONV}`)
  await expect(page.locator('.msg-input textarea')).toBeVisible()
  await expect(rows(page)).toHaveCount(expectedRows)
  await state.joined()
  await expect(page.locator('.message-list')).toHaveAttribute('aria-live', 'polite')
  await atEnd(scroller(page))
}

const scrollToTop = (page: Page) => scroller(page).evaluate((element) => { element.scrollTop = 0 })

// The earlier-page control is busy until its rows have been drawn.
const readSettled = (page: Page) => expect(page.locator('.message-list .earlier-row[aria-busy="true"]')).toHaveCount(0)

/** The first message with any part of it inside the list, and how far it is from the list's top edge. */
function firstMessageInView(page: Page) {
  return scroller(page).evaluate((element) => {
    const box = element.getBoundingClientRect()
    for (const row of element.querySelectorAll<HTMLElement>('.msg-row')) {
      const rect = row.getBoundingClientRect()
      if (rect.bottom > box.top + 1) return { id: row.id, top: rect.top - box.top }
    }
    throw new Error('no message in view')
  })
}

const topOf = (page: Page, id: string) => scroller(page).evaluate((element, rowId) => (
  document.getElementById(rowId)!.getBoundingClientRect().top - element.getBoundingClientRect().top
), id)

/** Lets an earlier page land and checks the message that was being read has not moved. */
async function landHolding(page: Page, held: ReturnType<Thread['holdEarlier']>, expectedRows: number) {
  const reading = await firstMessageInView(page)
  await held.release()
  await expect(rows(page)).toHaveCount(expectedRows)
  const moved = Math.abs(await topOf(page, reading.id) - reading.top)
  expect(moved, `the message being read moved ${moved}px when the earlier page went in`).toBeLessThanOrEqual(8)
  await readSettled(page)
}

test('450 messages are read in three pages, each landing without moving the message being read', async ({ page }, testInfo) => {
  const state = await conversation(page, { count: 450 })
  await openThread(page, state)
  expect(await drawnMessages(page)).toEqual(expectedMessages(state, 251))
  await expect(page.locator(`#m-${messageId(450)}`)).toBeInViewport()

  // Scrolling up to the top asks for the page before.
  let held = state.holdEarlier()
  await scrollToTop(page)
  await held.asked()
  await landHolding(page, held, 400)
  expect(await drawnMessages(page)).toEqual(expectedMessages(state, 51))
  await page.screenshot({ path: testInfo.outputPath('phone-history.png') })

  // The row at the top asks for the next one, from wherever the list is.
  await expect(earlierRow(page)).toHaveAttribute('tabindex', '0')
  held = state.holdEarlier()
  await earlierRow(page).evaluate(row => (row as HTMLElement).focus({ preventScroll: true }))
  await page.keyboard.press('Enter')
  await held.asked()
  await landHolding(page, held, 450)

  expect(await drawnMessages(page)).toEqual(expectedMessages(state))
  expect(new Set(await drawnMessages(page)).size).toBe(450)
  await expect(earlierRow(page)).toHaveCount(0)
  expect(state.earlierReads()).toEqual([
    { before: messageId(251), limit: 200 },
    { before: messageId(51), limit: 200 },
  ])
})

test('450 messages keep the reading position while older photo and video addresses arrive', async ({ page, browserName }, testInfo) => {
  // Exercise the app's position preservation without browser scroll anchoring.
  await page.addInitScript(() => {
    const style = document.createElement('style')
    style.textContent = '.message-list, .message-list * { overflow-anchor: none !important; }'
    const attach = () => {
      if (!document.head) return
      document.head.appendChild(style)
      observer.disconnect()
    }
    const observer = new MutationObserver(attach)
    observer.observe(document, { childList: true, subtree: true })
    attach()
  })
  const state = await conversation(page, { count: 450 })
  const media = [state.messages()[199], state.messages()[200]]
  media.forEach((message, index) => {
    message.message_type = index === 0 ? 'image' : 'video'
    message.content = `items/${message.sender_id}/${CONV}/${message.id}.${index === 0 ? 'png' : 'mp4'}`
  })
  const holdAddresses = (status: number) => {
    let release!: () => void, reached!: () => void
    return {
      status, seen: new Set<string>(),
      ready: new Promise<void>(resolve => { reached = resolve }),
      wait: new Promise<void>(resolve => { release = resolve }),
      release: () => release(), reached: () => reached(),
    }
  }
  let addresses = holdAddresses(503)
  await page.route('**/storage/v1/object/sign/chat-media/**', async route => {
    const path = new URL(route.request().url()).pathname
    if (route.request().method() === 'POST') {
      const held = addresses
      held.seen.add(path)
      if (held.seen.size === media.length) held.reached()
      await held.wait
      return route.fulfill({
        status: held.status, contentType: 'application/json',
        body: JSON.stringify(held.status === 200
          ? { signedURL: path.replace('/storage/v1', '') + '?token=synthetic-history' }
          : { statusCode: String(held.status), message: 'Media address unavailable' }),
      })
    }
    return route.fulfill(path.endsWith('.mp4') ? {
      contentType: 'video/mp4', body: readFileSync(resolve(process.cwd(), 'smoke/fixtures/media/chat-sample.mp4')),
    } : {
      contentType: 'image/png',
      body: readFileSync(resolve(process.cwd(), 'src/static/app-icon-192.png')),
    })
  })

  await openThread(page, state)
  const held = state.holdEarlier()
  await scrollToTop(page)
  await held.asked()
  const reading = await firstMessageInView(page)
  await held.release()
  await expect(rows(page)).toHaveCount(400)
  await within(addresses.ready, 'both media address requests')
  await readSettled(page)
  const slots = page.locator('.message-list .chat-media')
  const slotSizes = () => slots.evaluateAll(nodes => nodes.map(node => {
    const { width, height } = node.getBoundingClientRect()
    return { width, height }
  }))
  const loading = await slotSizes()
  expect(Math.abs(await topOf(page, reading.id) - reading.top)).toBeLessThanOrEqual(8)

  addresses.release()
  for (const message of media) await expect(page.locator(`#m-${message.id} .media-retry`)).toBeEnabled()
  const retry = await slotSizes()
  expect(Math.abs(await topOf(page, reading.id) - reading.top)).toBeLessThanOrEqual(8)

  addresses = holdAddresses(200)
  // Activating these controls does not move the viewport to the older rows.
  for (const message of media) {
    await page.locator(`#m-${message.id} .media-retry`).evaluate(button => (button as HTMLButtonElement).click())
  }
  await within(addresses.ready, 'both retried media address requests')
  const reloading = await slotSizes()
  addresses.release()
  await expect(page.locator('.message-list .chat-photo')).toHaveCount(1)
  await expect(page.locator('.message-list .chat-video')).toHaveCount(1)
  await page.locator('.chat-photo img').evaluate(image => (image as HTMLImageElement).decode())
  await within(page.locator('.chat-video video').evaluate(element => new Promise<void>((resolve, reject) => {
    const video = element as HTMLVideoElement
    if (video.readyState >= 1) return resolve()
    video.addEventListener('loadedmetadata', () => resolve(), { once: true })
    video.addEventListener('error', () => reject(new Error('The video did not load')), { once: true })
  })), 'video metadata')
  const loaded = await slotSizes()
  const moved = Math.abs(await topOf(page, reading.id) - reading.top)
  console.log(JSON.stringify({ browser: browserName, loading, retry, reloading, loaded, moved }))
  await page.screenshot({ path: testInfo.outputPath('earlier-media-reading-position.png') })
  expect(moved, `the message being read moved ${moved}px when media became ready`).toBeLessThanOrEqual(8)
  for (const phase of [loading, retry, reloading]) {
    expect(phase).toHaveLength(2)
    phase.forEach((slot, index) => {
      expect.soft(Math.abs(slot.height - loaded[index].height), 'valid media reserves its final height').toBeLessThanOrEqual(1)
      expect.soft(Math.abs(slot.width - loaded[index].width), 'valid media reserves its final width').toBeLessThanOrEqual(1)
    })
  }
  expect(await slots.evaluateAll(nodes => nodes.map(node => (
    node.closest('[aria-live]')?.getAttribute('aria-live')
  ))), 'media from an earlier page stays quiet when its address arrives').toEqual(['off', 'off'])
  expect(await drawnMessages(page)).toEqual(expectedMessages(state, 51))
})

test('a conversation of exactly 200 messages shows no way further back and asks for nothing more', async ({ page }) => {
  const state = await conversation(page, { count: 200 })
  await openThread(page, state)
  expect(await drawnMessages(page)).toEqual(expectedMessages(state))
  await expect(earlierRow(page)).toHaveCount(0)

  await scrollToTop(page)
  // A later read of the thread comes and goes: anything the scroll asked for was sent before it.
  const refreshed = page.waitForResponse((response) => {
    const url = new URL(response.url())
    return url.pathname.endsWith('/messages') && !!url.searchParams.get('select')?.includes('sender:profiles')
  })
  await page.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')) })
  await refreshed
  expect(state.earlierReads()).toEqual([])
  await expect(earlierRow(page)).toHaveCount(0)
  await expect(rows(page)).toHaveCount(200)
})

test('a message that arrives while an earlier page is on its way is kept, and the page still goes in', async ({ page }) => {
  const state = await conversation(page, { count: 450 })
  await openThread(page, state)
  const held = state.holdEarlier()
  await scrollToTop(page)
  await held.asked()

  const arrived = state.deliver(451)
  // A new message brings the thread to its end, as it always has.
  await expect(page.locator(`#m-${arrived.id}`)).toBeInViewport()
  await held.release()
  await expect(rows(page)).toHaveCount(401)
  expect(await drawnMessages(page)).toEqual(expectedMessages(state, 51))
  await expect(page.locator(`#m-${arrived.id}`)).toBeInViewport()
  await expect(earlierRow(page)).toHaveCount(1)
})

test('an earlier page that could not be read can be asked for again from the row', async ({ page }, testInfo) => {
  const state = await conversation(page, { count: 450 })
  await openThread(page, state)
  // Keep the outage in place through the SDK's automatic GET retries.
  state.failEarlier(true)
  await scrollToTop(page)
  await expect(earlierRow(page)).toHaveClass(/(^|\s)failed(\s|$)/)
  await readSettled(page)
  await expect(rows(page)).toHaveCount(200)
  await page.screenshot({ path: testInfo.outputPath('earlier-retry.png') })
  const failedReads = state.earlierReads().length
  expect(failedReads).toBeGreaterThan(0)

  // The list is already at its top, so this is the row and nothing else.
  state.failEarlier(false)
  await earlierRow(page).click()
  await expect(rows(page)).toHaveCount(400)
  await expect(earlierRow(page)).not.toHaveClass(/(^|\s)failed(\s|$)/)
  expect(await drawnMessages(page)).toEqual(expectedMessages(state, 51))
  expect(state.earlierReads()).toHaveLength(failedReads + 1)
})

test('earlier messages stay quiet while new arrivals are announced', async ({ page }) => {
  const state = await conversation(page, { count: 450 })
  await openThread(page, state)
  const log = page.locator('.message-list')
  // Record the live region that applies at the moment each row is inserted.
  await log.evaluate((element) => {
    const record: Array<{ id: string; live: string | null }> = []
    ;(window as unknown as { __log: typeof record }).__log = record
    new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        for (const node of mutation.addedNodes) {
          if (!(node instanceof Element)) continue
          const found = node.classList.contains('msg-row') ? [node] : [...node.querySelectorAll('.msg-row')]
          for (const row of found) {
            record.push({ id: row.id, live: row.closest('[aria-live]')?.getAttribute('aria-live') ?? null })
          }
        }
      }
    }).observe(element, { subtree: true, childList: true })
  })

  const held = state.holdEarlier()
  await scrollToTop(page)
  await held.asked()
  await expect(log).toHaveAttribute('aria-live', 'polite')
  await expect(earlierRow(page)).toHaveAttribute('aria-busy', 'true')
  await held.release()
  await expect(rows(page)).toHaveCount(400)
  await readSettled(page)
  await expect(log).toHaveAttribute('aria-live', 'polite')

  const added = await page.evaluate(() => (
    (window as unknown as { __log: Array<{ id: string; live: string | null }> }).__log
  ))
  expect(added.map(entry => entry.id).sort()).toEqual(expectedMessages(state, 51).slice(0, 200).sort())
  expect(added.map(entry => entry.live), 'earlier rows are quiet at the moment they are inserted')
    .toEqual(added.map(() => 'off'))
  expect(await rows(page).evaluateAll(nodes => nodes.slice(0, 200).map(row => ({
    id: row.id, live: row.closest('[aria-live]')?.getAttribute('aria-live'),
  })))).toEqual(expectedMessages(state, 51).slice(0, 200).map(id => ({ id, live: 'off' })))

  const arrived = state.deliver(451)
  await expect(page.locator(`#m-${arrived.id}`)).toHaveCount(1)
  expect(await page.evaluate(id => (
    (window as unknown as { __log: Array<{ id: string; live: string | null }> }).__log.find(entry => entry.id === id)?.live
  ), `m-${arrived.id}`), 'a new arrival is announced after the earlier page has been drawn').toBe('polite')
})

test('cards from pages not read yet wait for them unless they can still be acted on', async ({ page }, testInfo) => {
  const state = await conversation(page, { count: 450, cards: true })
  await openThread(page, state)

  // Before any earlier page: the two cards that still need an answer lead the list, oldest first,
  // each under its own time divider, and the finished ones are not drawn at all.
  const entries = await drawnEntries(page)
  expect(entries.slice(0, 3)).toEqual([`mt-${NEXT_WEEK_MEETUP}`, `o-${WAITING_OFFER}`, `m-${messageId(251)}`])
  expect(entries).toHaveLength(202)
  for (const id of [`mt-${NEXT_WEEK_MEETUP}`, `o-${WAITING_OFFER}`]) {
    expect(await page.locator(`#${id}`).evaluate(entry => entry.previousElementSibling?.className))
      .toContain('time-divider')
  }
  await expect(page.locator(`#o-${WAITING_OFFER} .oc-accept`)).toHaveCount(1)

  const neighbours = async (id: string) => {
    const all = await drawnEntries(page)
    const index = all.indexOf(id)
    return index < 0 ? null : [all[index - 1], all[index + 1]]
  }

  // The second page brings the card made during it; the one from the first page still waits.
  let held = state.holdEarlier()
  await scrollToTop(page)
  await held.asked()
  await page.screenshot({ path: testInfo.outputPath('actionable-history-cards.png') })
  await landHolding(page, held, 400)
  expect(await neighbours(`o-${COUNTERED_OFFER}`)).toEqual([`m-${messageId(120)}`, `m-${messageId(121)}`])
  expect(await neighbours(`o-${DECLINED_OFFER}`)).toBeNull()
  expect((await drawnEntries(page)).slice(0, 3))
    .toEqual([`mt-${NEXT_WEEK_MEETUP}`, `o-${WAITING_OFFER}`, `m-${messageId(51)}`])

  // The first page puts every card where it happened.
  held = state.holdEarlier()
  await scrollToTop(page)
  await held.asked()
  await landHolding(page, held, 450)
  expect(await neighbours(`mt-${NEXT_WEEK_MEETUP}`)).toEqual([`m-${messageId(10)}`, `m-${messageId(11)}`])
  expect(await neighbours(`o-${DECLINED_OFFER}`)).toEqual([`m-${messageId(30)}`, `m-${messageId(31)}`])
  expect(await neighbours(`o-${WAITING_OFFER}`)).toEqual([`m-${messageId(40)}`, `m-${messageId(41)}`])
  expect(await drawnEntries(page)).toHaveLength(454)
})

test.describe('with the device clock on UTC', () => {
  // A picker opens on the device's own date and time. Read as campus time, that is hours from now,
  // so the composer accepts it as it stands.
  test.use({ timezoneId: 'UTC' })

  async function confirmPicker(page: Page, control: Locator) {
    await control.click()
    const wheel = page.locator('.uni-picker-toggle')
    await expect(wheel).toBeVisible()
    await wheel.locator('.uni-picker-action-confirm').click()
    await expect(wheel).toHaveCount(0)
  }

  test('a meetup confirmed in the first page for next week can be rescheduled with only the latest page read', async ({ page }) => {
    const state = await conversation(page, { count: 450, cards: true })
    await openThread(page, state)
    // Nothing earlier lands in this case: the card is reached while only the latest page is on screen.
    const held = state.holdEarlier()
    const confirmed = page.locator(`#mt-${NEXT_WEEK_MEETUP}`)
    await expect(confirmed).toHaveCount(1)

    await page.locator('.message-list .deal-reschedule').click()
    const sheet = page.locator('.offer-sheet.open')
    await expect(sheet).toBeVisible()
    await confirmPicker(page, sheet.locator('.mt-picker').nth(0))
    await confirmPicker(page, sheet.locator('.mt-picker').nth(1))
    const sent = page.waitForRequest(request => request.url().includes('/rpc/reschedule_accepted_meetup'))
    await sheet.locator('.os-submit').click()
    const body = (await sent).postDataJSON() as { p_meetup_id: string; p_new_meet_at: string }
    expect(body.p_meetup_id).toBe(NEXT_WEEK_MEETUP)
    expect(Date.parse(body.p_new_meet_at)).toBeGreaterThan(NOW)

    // The new proposal is the latest entry; the one it replaced now waits for its page like any finished card.
    await expect(page.locator(`#mt-${NEW_PROPOSAL}`)).toBeVisible()
    await expect(confirmed).toHaveCount(0)
    await expect(rows(page)).toHaveCount(200)
    expect(state.reschedules()).toHaveLength(1)
    await held.release()
  })
})

test.describe('desktop two-pane', () => {
  test.use({ viewport: { width: 1440, height: 900 }, screen: { width: 1440, height: 900 }, isMobile: false, hasTouch: false })

  test('a page still on its way when the account changes never reaches the next account', async ({ page }) => {
    const state = await conversation(page, { count: 450 })
    await page.goto('/#/pages/messages/index')
    await page.locator('.conv-item').filter({ hasText: 'Long thread' }).click()
    await expect(rows(page)).toHaveCount(200)
    await state.joined()
    await atEnd(scroller(page))
    const held = state.holdEarlier()
    await scrollToTop(page)
    await held.asked()

    // The pane stays in the same document, so the late response is delivered
    // after the second account's profile and empty inbox have appeared.
    await state.signInAsOther()
    await expect(page.locator('.app-sidebar .asb-me-nm')).toHaveText('Second reader')
    await expect(page.locator('.chat-thread')).toHaveCount(0)
    await held.release()
    await expect(page.locator('.msg-row')).toHaveCount(0)
    await expect(page.locator('.conv-item')).toHaveCount(0)
    expect(state.earlierReads()).toHaveLength(1)
  })

  test('a page still on its way when another conversation is opened stays out of it', async ({ page }, testInfo) => {
    const state = await conversation(page, { count: 450, other: 3 })
    await page.goto('/#/pages/messages/index')
    const pane = page.locator('.msg-thread-pane .chat-thread')
    const paneRows = pane.locator('.message-list .msg-row')
    const paneScroller = pane.locator('.message-list .uni-scroll-view-scrollbar-hidden')
    const open = (name: string) => page.locator('.conv-item').filter({ hasText: name }).click()

    await open('Long thread')
    await expect(paneRows).toHaveCount(200)
    await state.joined()
    await atEnd(paneScroller)
    const held = state.holdEarlier()
    await paneScroller.evaluate((element) => { element.scrollTop = 0 })
    await held.asked()

    await open('Short thread')
    await expect(paneRows).toHaveCount(3)
    await held.release()
    await expect(paneRows).toHaveCount(3)
    expect(await paneRows.evaluateAll(nodes => nodes.map(node => node.id)))
      .toEqual([1, 2, 3].map(n => `m-${messageId(n, OTHER_CONV)}`))
    await expect(pane.locator('.earlier-row')).toHaveCount(0)

    // Coming back starts from the latest page again, and the way back still works.
    await open('Long thread')
    await expect(paneRows).toHaveCount(200)
    await expect(pane.locator('.earlier-row')).toHaveCount(1)
    await atEnd(paneScroller)
    const reopened = state.holdEarlier()
    await paneScroller.evaluate((element) => { element.scrollTop = 0 })
    await reopened.asked()
    await reopened.release()
    await expect(paneRows).toHaveCount(400)
    expect(await paneRows.evaluateAll(nodes => nodes.map(node => node.id))).toEqual(expectedMessages(state, 51))
    await page.screenshot({ path: testInfo.outputPath('desktop-history.png') })
  })
})

for (const [title, earlierTimestamp] of [
  ['new messages are announced while an earlier page is on its way', false],
  ['late live messages are announced while an earlier page is on its way', true],
] as const) test(title, async ({ page }) => {
  const state = await conversation(page, { count: 450 })
  await openThread(page, state)
  await page.locator('.message-list').evaluate((element, id) => {
    const announcement = new Promise<string | null>(resolve => {
      const observer = new MutationObserver(mutations => {
        for (const mutation of mutations) {
          for (const node of mutation.addedNodes) {
            if (!(node instanceof Element)) continue
            const row = node.id === id ? node : node.querySelector(`#${id}`)
            if (!row) continue
            observer.disconnect()
            resolve(row.closest('[aria-live]')?.getAttribute('aria-live') ?? null)
          }
        }
      })
      observer.observe(element, { subtree: true, childList: true })
    })
    ;(window as unknown as { __arrivalAnnouncement: typeof announcement }).__arrivalAnnouncement = announcement
  }, `m-${messageId(451)}`)
  const held = state.holdEarlier()
  await scrollToTop(page)
  await held.asked()
  try {
    state.deliver(451, earlierTimestamp ? state.messages()[99].created_at : new Date(NOW).toISOString())
    const live = await within(page.evaluate(() => (
      (window as unknown as { __arrivalAnnouncement: Promise<string | null> }).__arrivalAnnouncement
    )), 'new message insertion')
    expect(live, 'a new message is announced at insertion while the earlier page is pending').toBe('polite')
  } finally {
    await held.release()
  }
})
