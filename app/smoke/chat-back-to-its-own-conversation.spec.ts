import { test, expect, type Page, type WebSocketRoute } from '@playwright/test'
import { CURRENT_CONSENT_VERSION } from '../src/legal'
import { supabaseRefForBuild } from './supabase-ref'
import en from '../src/composables/i18n/messages/en'

/*
 * A chat page stays open under the pages opened from it. Its header opens the
 * other person's profile, and Message there opens the direct chat: a second
 * chat page, or the chat it came from when that is the direct chat. Back on
 * the first chat it shows its own conversation again: only its own messages,
 * what is sent there and what arrives there, and no new-message notice for the
 * conversation on screen. While it lies under another page it leaves that
 * page's messages alone and writes no read receipt; it still learns what
 * became of its listing. Back in front, what arrived meanwhile comes into view
 * and is read, and a chat closed by a block lifted meanwhile opens again.
 * A history that does not load, on opening or back in front, is reported as
 * not loaded.
 *
 * Everything here is synthetic. A message arrives the way the hosted service
 * delivers it, as a Postgres Changes frame on a socket that completes the
 * SDK's own handshake.
 */
test.use({ viewport: { width: 390, height: 844 } })

const ME = '11111111-1111-4111-8111-111111111111'
const PEER = '22222222-2222-4222-8222-222222222222'
const ITEM = '33333333-3333-4333-8333-333333333333'
const LISTING = '44444444-4444-4444-8444-444444444444'
const DIRECT = '55555555-5555-4555-8555-555555555555'
const INBOX_TOPIC = `realtime:user-${ME}-new-messages`
const threadTopic = (conversation: string) => `realtime:messages:${conversation}`
let nextMessage = 0
const messageId = () => `66666666-6666-4666-8666-${String(++nextMessage).padStart(12, '0')}`

interface Binding { id: number; event: string; table: string; filter?: string }
interface Row {
  id: string; conversation_id: string; sender_id: string; content: string
  message_type: string; is_read: boolean; created_at: string
}

async function chats(page: Page) {
  const me = {
    id: ME, nickname: 'Buyer', avatar_url: null, bio: '', location: 'UIUC', tos_version: CURRENT_CONSENT_VERSION,
    suspension_level: 0, suspended_until: null, is_illini_verified: false, created_at: '2026-08-01T00:00:00Z',
  }
  const peer = { ...me, id: PEER, nickname: 'Seller', created_at: '2026-09-15T12:00:00Z' }
  const item = {
    id: ITEM, user_id: PEER, title: 'Study desk', title_i18n: null, description: 'An adjustable desk.', price: 80,
    category: 'furniture', listing_type: 'sell', condition: 'good', status: 'active', negotiable: true,
    images: [], image_dimensions: [], location: 'UIUC', listing_details: null,
    created_at: '2026-09-10T18:00:00Z', view_count: 1, favorite_count: 0, profile: peer,
  }
  const rows: Row[] = []
  const seed = (conversation: string, content: string, minute: number) => rows.push({
    id: messageId(), conversation_id: conversation, sender_id: PEER, content, message_type: 'text', is_read: true,
    created_at: `2026-09-16T10:${String(minute).padStart(2, '0')}:00.000Z`,
  })
  // Enough of the listing conversation to scroll.
  for (let n = 1; n <= 24; n++) seed(LISTING, `Listing message ${n}`, n)
  seed(DIRECT, 'Direct message 1', 30)
  // Conversations the reader marked as unread by hand: every message is read.
  const markedUnread = new Set<string>()

  const conversation = (id: string) => {
    const direct = id === DIRECT
    const latest = rows.filter(row => row.conversation_id === id).at(-1)!
    return {
      id, is_direct: direct, item_id: direct ? null : ITEM, item: direct ? null : item, buyer_id: ME, seller_id: PEER,
      buyer: me, seller: peer, created_at: '2026-09-16T10:00:00Z', last_message_at: latest.created_at,
      is_pinned_buyer: false, is_pinned_seller: false, is_muted_buyer: false, is_muted_seller: false,
      is_unread_buyer: markedUnread.has(id), is_unread_seller: false, latest_messages: [latest], unread_messages: [],
    }
  }
  // PostgREST's own predicates, so a poll that takes over from the socket does not replay history.
  const messageRows = (url: URL) => {
    const params = url.searchParams
    const eq = (key: string) => params.get(key)?.match(/^eq\.(.+)$/)?.[1]
    const cursor = params.get('or')?.match(/^\(created_at\.(gt|lt)\.([^,]+),and\(created_at\.eq\.[^,]+,id\.(?:gt|lt)\.([^)]+)\)\)$/)
    const sender = params.get('sender_id')
    const order = (params.get('order') || 'created_at.desc,id.desc').split(',')
    return rows.filter((row) => {
      if (eq('conversation_id') && row.conversation_id !== eq('conversation_id')) return false
      if (eq('id') && row.id !== eq('id')) return false
      if (sender?.startsWith('neq.') && row.sender_id === sender.slice(4)) return false
      if (cursor) {
        const delta = Date.parse(row.created_at) - Date.parse(cursor[2]) || row.id.localeCompare(cursor[3])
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
    }).slice(0, Number(params.get('limit') || 200))
      .map(row => ({ ...row, sender: row.sender_id === ME ? me : peer }))
  }

  const sockets = new Set<{ route: WebSocketRoute; joined: Map<string, Binding[]> }>()
  const reads = new Map<string, number>()
  const held = new Map<string, Promise<void>>()
  const failing = new Set<string>()
  const heldJoins = new Map<string, Promise<void>>()
  let heldSend: Promise<void> | null = null
  // In the order the page asks for them.
  const readStates: string[] = []
  page.on('request', (request) => {
    if (request.method() === 'POST' && new URL(request.url()).pathname.endsWith('/rpc/set_conversation_read_state')) {
      readStates.push(request.postDataJSON().conversation_id_in)
    }
  })

  await page.addInitScript(([ref, id]) => {
    localStorage.setItem('welcomed', '1'); localStorage.setItem('lang', 'en'); localStorage.setItem('theme_pref', 'light')
    const generation = 'chat-back-to-its-own-conversation'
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
    route.onMessage(async (message) => {
      if (typeof message !== 'string') return
      const [joinRef, ref, topic, event, payload] = JSON.parse(message)
      let response: object = {}
      if (event === 'phx_join') {
        const wait = heldJoins.get(topic)
        if (wait) await wait
        const bindings = (payload.config?.postgres_changes || [])
          .map((filter: object, index: number) => ({ ...filter, id: index + 1 }))
        socket.joined.set(topic, bindings)
        response = { postgres_changes: bindings }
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
    if (path.endsWith('/rpc/get_my_profile')) data = me
    else if (path.includes('/rpc/')) data = null
    else if (path.endsWith('/profiles')) data = [me, peer].filter(p => !eq('id') || p.id === eq('id'))
    else if (path.endsWith('/items') || path.endsWith('/items_visible')) {
      data = [item].filter(i => (!eq('id') || i.id === eq('id')) && (!eq('user_id') || i.user_id === eq('user_id')))
    } else if (path.endsWith('/conversations')) {
      if (url.searchParams.get('id')?.startsWith('gt.')) data = []
      else if (eq('id')) data = [conversation(eq('id')!)]
      else if (eq('is_direct') === 'true') data = [conversation(DIRECT)]
      // The listing's contact button looks its conversation up by listing.
      else if (eq('item_id')) data = eq('item_id') === ITEM ? [conversation(LISTING)] : []
      // In id order, as the keyset read of the conversation list expects.
      else data = [conversation(LISTING), conversation(DIRECT)]
    } else if (path.endsWith('/messages')) {
      if (request.method() === 'POST') {
        if (heldSend) await heldSend
        const body = request.postDataJSON()
        const row: Row = { ...body, is_read: false, created_at: new Date().toISOString() }
        rows.push(row)
        data = [{ ...row, sender: me }]
      } else if (request.method() === 'GET') {
        const conversationId = eq('conversation_id')
        if (conversationId && url.searchParams.get('select')?.includes('sender:')) {
          reads.set(conversationId, (reads.get(conversationId) || 0) + 1)
          const wait = held.get(conversationId)
          if (wait) await wait
          if (failing.has(conversationId)) {
            return route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ message: 'unavailable' }) })
          }
        }
        data = messageRows(url)
      }
    }
    if (request.headers().accept?.includes('vnd.pgrst.object') && Array.isArray(data)) data = data[0] ?? null
    return route.fulfill({ contentType: 'application/json', body: JSON.stringify(data) })
  })

  return {
    joined: () => [...sockets].flatMap(socket => [...socket.joined.keys()]),
    /** Reads of a conversation's own history. */
    reads: (conversation: string) => reads.get(conversation) || 0,
    /** Leaves every history read of the conversation unanswered until the returned function is called. */
    holdReads(conversation: string) {
      let release!: () => void
      held.set(conversation, new Promise<void>((resolve) => { release = resolve }))
      return () => { held.delete(conversation); release() }
    },
    /** Leaves every join of the topic unanswered until the returned function is called. */
    holdJoin(topic: string) {
      let release!: () => void
      heldJoins.set(topic, new Promise<void>((resolve) => { release = resolve }))
      return () => { heldJoins.delete(topic); release() }
    },
    /** Every history read of the conversation fails from here on. */
    failReads(conversation: string) { failing.add(conversation) },
    /** Leaves every sent message unanswered until the returned function is called. */
    holdSends() {
      let release!: () => void
      heldSend = new Promise<void>((resolve) => { release = resolve })
      return () => { heldSend = null; release() }
    },
    /** Read receipts the page has asked for in a conversation. */
    receipts: (conversation: string) => readStates.filter(id => id === conversation).length,
    /** The reader marks the conversation as unread by hand. */
    markUnread(conversation: string) { markedUnread.add(conversation) },
    /** The seller sells the listing from another screen. Nothing pushes that to the page. */
    sellItem() { item.status = 'sold' },
    /** The sale is taken back. Nothing pushes that to the page either. */
    takeBackSale() { item.status = 'active' },
    /** The other person sends a message: stored, then pushed to every channel that subscribed to it. */
    deliver(conversation: string, content: string): Row {
      const row: Row = {
        id: messageId(), conversation_id: conversation, sender_id: PEER, content,
        message_type: 'text', is_read: false, created_at: new Date().toISOString(),
      }
      rows.push(row)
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
  }
}

// Only the page on screen.
const shown = (page: Page, selector: string) => page.locator(selector).filter({ visible: true })
const openPages = (page: Page) => page.evaluate(() => (window as unknown as { getCurrentPages: () => unknown[] }).getCurrentPages().length)
const scroller = (page: Page) => shown(page, '.message-list').locator('.uni-scroll-view-content')

/** Records every toast the app asks for from here on. */
async function recordToasts(page: Page) {
  await page.evaluate(() => {
    const host = window as unknown as { uni: { showToast: (options: { title?: string }) => unknown }; __toasts: string[] }
    host.__toasts = []
    const show = host.uni.showToast
    host.uni.showToast = (options) => { host.__toasts.push(String(options?.title ?? '')); return show.call(host.uni, options) }
  })
  return () => page.evaluate(() => (window as unknown as { __toasts: string[] }).__toasts)
}

/*
 * The inbox moves a conversation's preview in the same step in which it decides
 * whether to show a new-message notice, so a changed preview means that
 * decision has been made.
 */
function readInbox(page: Page) {
  return page.evaluate(async (me) => {
    const modulePath = '/src/composables/useMessages.ts'
    const { useMessages } = await import(modulePath)
    return useMessages().fetchConversations(me, { force: true, silent: true })
  }, ME)
}

function inboxPreview(page: Page, conversation: string) {
  return page.evaluate(async (id) => {
    const modulePath = '/src/composables/useMessages.ts'
    const { useMessages } = await import(modulePath)
    const row = useMessages().conversations.value.find((c: { id: string }) => c.id === id)
    return (row?.last_message_preview as string | undefined) ?? null
  }, conversation)
}

/** The browser tab goes to the background or comes back, as the document reports it. */
async function setTab(page: Page, state: DocumentVisibilityState) {
  await page.evaluate((next) => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => next })
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => next === 'hidden' })
    document.dispatchEvent(new Event('visibilitychange'))
  }, state)
}

/** The browser tab goes to the background and comes back. */
async function hideAndShowTab(page: Page) {
  await setTab(page, 'hidden')
  await setTab(page, 'visible')
}

/** Whether the shared timeline holds a message, so the thread that owns it has taken it in. */
const inTimeline = (page: Page, id: string) => page.evaluate(async (messageId) => {
  const modulePath = '/src/composables/useMessages.ts'
  const { useMessages } = await import(modulePath)
  return useMessages().messages.value.some((message: { id: string }) => message.id === messageId)
}, id)

/*
 * Read-state writes of one conversation run one after another, so this settles
 * only after every receipt the page has already asked for there. It writes none
 * itself.
 */
const receiptsSettled = (page: Page, conversation: string) => page.evaluate(async ([id, me]) => {
  const modulePath = '/src/composables/useMessages.ts'
  const { useMessages } = await import(modulePath)
  await useMessages().markAsRead(id, me, () => false)
}, [conversation, ME] as const)

/** How far the visible list is from its newest message. */
const distanceFromNewest = (page: Page) => scroller(page).evaluate((content) => {
  const list = content.parentElement!
  return list.scrollHeight - list.clientHeight - list.scrollTop
})

/** From the open chat: its header, the profile's Message, and the second chat page. */
async function openSecondChat(page: Page, second: string) {
  await shown(page, '.ch-info[role="button"]').click()
  await expect(page).toHaveURL(new RegExp(`pages/seller/index\\?id=${PEER}`))
  await page.getByRole('button', { name: en['seller.message'], exact: true }).click()
  await expect(page).toHaveURL(new RegExp(`pages/chat/index\\?id=${second}`))
  await expect.poll(() => openPages(page)).toBe(3)
  await expect(shown(page, '.msg-input textarea')).toBeVisible()
}

/** Back from the second chat to the profile, then back to the first chat. */
async function backTwice(page: Page, first: string) {
  await shown(page, '.ch-back').click()
  await expect(page).toHaveURL(new RegExp(`pages/seller/index\\?id=${PEER}`))
  await shown(page, '.secondary-page--seller .back-btn').click()
  await expect(page).toHaveURL(new RegExp(`pages/chat/index\\?id=${first}`))
  await expect.poll(() => openPages(page)).toBe(1)
}

test('back from a direct chat, a listing chat shows only its own messages and sends and receives there', async ({ page }) => {
  const state = await chats(page)
  await page.goto(`/#/pages/chat/index?id=${LISTING}`)
  await expect(shown(page, '.message-list')).toContainText('Listing message 24')
  await expect.poll(() => state.joined()).toEqual(expect.arrayContaining([INBOX_TOPIC, threadTopic(LISTING)]))
  await shown(page, '.msg-input textarea').fill('A draft for later')
  // Somewhere in the middle of the conversation; set again until the opening scroll has finished.
  await expect.poll(() => scroller(page).evaluate(async (content) => {
    const list = content.parentElement!
    list.scrollTop = 200
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    return list.scrollTop
  })).toBe(200)

  await openSecondChat(page, DIRECT)
  await expect(shown(page, '.message-list')).toContainText('Direct message 1')

  const release = state.holdReads(LISTING)
  const readsBefore = state.reads(LISTING)
  await backTwice(page, LISTING)
  // While its history is read again, the first chat shows its own messages and nothing else.
  await expect(shown(page, '.message-list')).toBeVisible()
  await expect(shown(page, '.message-list'), 'the first chat shows another conversation').not.toContainText('Direct message 1')
  await expect(shown(page, '.message-list')).toContainText('Listing message 24')
  await expect.poll(() => state.reads(LISTING), 'the first chat did not read its own history again').toBeGreaterThan(readsBefore)
  const reread = page.waitForResponse(response => {
    const url = new URL(response.url())
    return url.pathname.endsWith('/messages') && url.searchParams.get('conversation_id') === `eq.${LISTING}`
  })
  release()
  await reread
  await expect(shown(page, '.message-list')).toContainText('Listing message 1')
  await expect(shown(page, '.message-list')).not.toContainText('Direct message 1')
  await expect(shown(page, '.msg-input textarea')).toHaveValue('A draft for later')
  expect(await scroller(page).evaluate(content => content.parentElement!.scrollTop)).toBe(200)

  await shown(page, '.msg-input textarea').fill('Sent after coming back')
  await page.getByRole('button', { name: en['a11y.sendMessage'], exact: true }).click()
  await expect(shown(page, '.message-list')).toContainText('Sent after coming back')

  const arrived = state.deliver(LISTING, 'Arrived after coming back')
  await expect(shown(page, '.message-list')).toContainText(arrived.content)
  await expect(shown(page, '.message-list')).not.toContainText('Direct message 1')
})

test('Message on the profile of a direct chat goes back to that chat, with its draft and its live thread', async ({ page }) => {
  const state = await chats(page)
  await page.goto(`/#/pages/chat/index?id=${DIRECT}`)
  await expect(shown(page, '.message-list')).toContainText('Direct message 1')
  await expect.poll(() => state.joined()).toEqual(expect.arrayContaining([INBOX_TOPIC, threadTopic(DIRECT)]))
  // The conversation list is read, as the messages page reads it, so its previews move as messages arrive.
  // The inbox may read it at the same time; then that read is the one that lands.
  await readInbox(page)
  await expect.poll(() => inboxPreview(page, DIRECT)).toBe('Direct message 1')
  await shown(page, '.msg-input textarea').fill('A draft for this chat')

  await shown(page, '.ch-info[role="button"]').click()
  await expect(page).toHaveURL(new RegExp(`pages/seller/index\\?id=${PEER}`))
  await page.getByRole('button', { name: en['seller.message'], exact: true }).click()
  await expect(page).toHaveURL(new RegExp(`pages/chat/index\\?id=${DIRECT}`))
  await expect.poll(() => openPages(page), 'the chat was opened a second time').toBe(1)
  await expect(shown(page, '.msg-input textarea')).toHaveValue('A draft for this chat')
  expect(state.joined()).toContain(threadTopic(DIRECT))

  const toasts = await recordToasts(page)
  const arrived = state.deliver(DIRECT, 'Direct message 2')
  await expect(shown(page, '.message-list')).toContainText(arrived.content)
  await expect.poll(() => inboxPreview(page, DIRECT)).toBe('Direct message 2')
  expect(await toasts(), 'a notice for the conversation on screen').toEqual([])

  // Control: a message in a conversation that is not on screen still brings the notice.
  state.deliver(LISTING, 'Listing message 25')
  await expect.poll(() => inboxPreview(page, LISTING)).toBe('Listing message 25')
  expect(await toasts()).toEqual([en['msg.newMessage']])
})

test('back on a chat left at its newest message, what arrived meanwhile is in view', async ({ page }) => {
  const state = await chats(page)
  await page.goto(`/#/pages/chat/index?id=${LISTING}`)
  await expect(shown(page, '.message-list')).toContainText('Listing message 24')
  await expect.poll(() => state.joined()).toEqual(expect.arrayContaining([INBOX_TOPIC, threadTopic(LISTING)]))
  // At the newest message once the opening scroll has finished.
  await expect.poll(() => distanceFromNewest(page)).toBeLessThan(1)

  await openSecondChat(page, DIRECT)
  await expect(shown(page, '.message-list')).toContainText('Direct message 1')
  const arrived = state.deliver(LISTING, 'Arrived while away')
  await backTwice(page, LISTING)
  await expect(shown(page, '.message-list').getByText(arrived.content, { exact: true })).toBeInViewport({ ratio: 1 })
})

test('a chat under another chat leaves it alone when the tab comes back', async ({ page }) => {
  const state = await chats(page)
  await page.goto(`/#/pages/chat/index?id=${LISTING}`)
  await expect(shown(page, '.message-list')).toContainText('Listing message 24')
  await expect.poll(() => state.joined()).toEqual(expect.arrayContaining([INBOX_TOPIC, threadTopic(LISTING)]))
  await openSecondChat(page, DIRECT)
  await expect(shown(page, '.message-list')).toContainText('Direct message 1')
  // The second chat writes its own receipt on opening.
  await expect.poll(() => state.receipts(DIRECT)).toBe(1)
  const listingReceipts = state.receipts(LISTING)

  await hideAndShowTab(page)
  // The chat in front still reads its conversation again and writes its receipt when the tab comes back.
  await expect.poll(() => state.receipts(DIRECT)).toBe(2)
  expect(state.receipts(LISTING), 'a receipt from the chat under the one in front').toBe(listingReceipts)
  await expect(shown(page, '.message-list')).toContainText('Direct message 1')
  await expect(shown(page, '.message-list')).not.toContainText('Listing message')
})

test('a send that settles under another chat stays in its own conversation', async ({ page }) => {
  const state = await chats(page)
  await page.goto(`/#/pages/chat/index?id=${LISTING}`)
  await expect(shown(page, '.message-list')).toContainText('Listing message 24')
  await expect.poll(() => state.joined()).toEqual(expect.arrayContaining([INBOX_TOPIC, threadTopic(LISTING)]))
  const release = state.holdSends()
  const sendArrived = page.waitForRequest(request => request.method() === 'POST' && new URL(request.url()).pathname.endsWith('/messages'))
  await shown(page, '.msg-input textarea').fill('Sent before the next chat')
  await page.getByRole('button', { name: en['a11y.sendMessage'], exact: true }).click()
  await expect(shown(page, '.message-list')).toContainText('Sent before the next chat')
  await sendArrived

  // Nothing the second chat reads can redraw its list until it is let go.
  const releaseSecond = state.holdReads(DIRECT)
  await openSecondChat(page, DIRECT)
  const listingReceipts = state.receipts(LISTING)
  const sendAnswered = page.waitForResponse(response => (
    response.request().method() === 'POST' && new URL(response.url()).pathname.endsWith('/messages')
  ))
  release()
  await (await sendAnswered).finished()
  await receiptsSettled(page, LISTING)
  expect(state.receipts(LISTING), 'a receipt from the chat under the one in front').toBe(listingReceipts)
  await expect(shown(page, '.message-list'), 'the second chat shows a message of the first').not.toContainText('Sent before the next chat')
  releaseSecond()
  await expect(shown(page, '.message-list')).toContainText('Direct message 1')
  await expect(shown(page, '.message-list')).not.toContainText('Sent before the next chat')
  await receiptsSettled(page, LISTING)
  expect(state.receipts(LISTING), 'a receipt from the chat under the one in front').toBe(listingReceipts)

  const reread = page.waitForResponse(response => {
    const url = new URL(response.url())
    return url.pathname.endsWith('/messages') && url.searchParams.get('conversation_id') === `eq.${LISTING}`
  })
  await backTwice(page, LISTING)
  await reread
  await expect(shown(page, '.message-list').getByText('Sent before the next chat', { exact: true })).toHaveCount(1)
  await expect(shown(page, '.message-list')).not.toContainText('Direct message 1')
})

/** From the listing chat: its item card, and the listing page on top of it. */
async function openListingPage(page: Page) {
  await shown(page, '.item-card').click()
  await expect(page).toHaveURL(new RegExp(`pages/detail/index\\?id=${ITEM}`))
  await expect.poll(() => openPages(page)).toBe(2)
}

/** Back from the listing page to the listing chat. */
async function backFromListingPage(page: Page) {
  await shown(page, '.img-back').click()
  await expect(page).toHaveURL(new RegExp(`pages/chat/index\\?id=${LISTING}`))
  await expect.poll(() => openPages(page)).toBe(1)
}

test('a listing sold while its chat lies under the listing page is shown sold back on the chat', async ({ page }) => {
  const state = await chats(page)
  await page.goto(`/#/pages/chat/index?id=${LISTING}`)
  await expect(shown(page, '.message-list')).toContainText('Listing message 24')
  await expect(shown(page, '.offer-btn')).toBeVisible()
  await openListingPage(page)

  await setTab(page, 'hidden')
  state.sellItem()
  await setTab(page, 'visible')
  await backFromListingPage(page)
  await expect(shown(page, '.item-card .ic-sold')).toHaveText(en['status.sold'])
  await expect(shown(page, '.offer-btn')).toHaveCount(0)
})

test('a listing sold, then taken back, on the page above its chat is shown so back on the chat', async ({ page }) => {
  const state = await chats(page)
  await page.goto(`/#/pages/chat/index?id=${LISTING}`)
  await expect(shown(page, '.message-list')).toContainText('Listing message 24')
  await expect(shown(page, '.offer-btn')).toBeVisible()

  await openListingPage(page)
  state.sellItem()
  await backFromListingPage(page)
  await expect(shown(page, '.item-card .ic-sold')).toHaveText(en['status.sold'])
  await expect(shown(page, '.offer-btn')).toHaveCount(0)

  await openListingPage(page)
  state.takeBackSale()
  await backFromListingPage(page)
  await expect(shown(page, '.offer-btn')).toBeVisible()
  await expect(shown(page, '.item-card .ic-sold')).toHaveCount(0)
})

test('a message that arrives under the listing page is read once the chat is back in front', async ({ page }) => {
  const state = await chats(page)
  await page.goto(`/#/pages/chat/index?id=${LISTING}`)
  await expect(shown(page, '.message-list')).toContainText('Listing message 24')
  await expect.poll(() => state.joined()).toEqual(expect.arrayContaining([INBOX_TOPIC, threadTopic(LISTING)]))
  // The chat writes its own receipt on opening.
  await expect.poll(() => state.receipts(LISTING)).toBe(1)
  await openListingPage(page)

  const toasts = await recordToasts(page)
  const arrived = state.deliver(LISTING, 'Arrived on the listing page')
  await expect.poll(() => inTimeline(page, arrived.id)).toBe(true)
  await expect.poll(() => inboxPreview(page, LISTING)).toBe(arrived.content)
  expect(await toasts(), 'a notice while the listing page is in front').toEqual([en['msg.newMessage']])
  await receiptsSettled(page, LISTING)
  expect(state.receipts(LISTING), 'a receipt while the listing page is in front').toBe(1)

  await backFromListingPage(page)
  await expect(shown(page, '.message-list').getByText(arrived.content, { exact: true })).toBeInViewport({ ratio: 1 })
  await expect.poll(() => state.receipts(LISTING)).toBe(2)
  expect(await toasts()).toEqual([en['msg.newMessage']])
})

test('a chat closed by a block opens again when the block is lifted before coming back', async ({ page }) => {
  const state = await chats(page)
  await page.goto(`/#/pages/chat/index?id=${DIRECT}`)
  await expect(shown(page, '.message-list')).toContainText('Direct message 1')
  await expect.poll(() => state.joined()).toEqual(expect.arrayContaining([INBOX_TOPIC, threadTopic(DIRECT)]))

  await shown(page, '.ch-info[role="button"]').click()
  await expect(page).toHaveURL(new RegExp(`pages/seller/index\\?id=${PEER}`))
  await shown(page, '.seller-actions').getByRole('button', { name: en['a11y.more'], exact: true }).click()
  await page.getByText(en['chat.blockUser'], { exact: true }).click()
  await page.locator('.uni-modal__btn_primary').click()
  await expect(shown(page, '.blocked-state')).toBeVisible()
  // The block is lifted in the shared block list directly; this test covers only the chat following it.
  await page.evaluate(async (id) => {
    const modulePath = '/src/composables/useModeration.ts'
    const { useModeration } = await import(modulePath)
    await useModeration().unblockUser(id)
  }, PEER)

  await shown(page, '.secondary-page--seller .back-btn').click()
  await expect(page).toHaveURL(new RegExp(`pages/chat/index\\?id=${DIRECT}`))
  await expect.poll(() => openPages(page)).toBe(1)
  await expect(shown(page, '.msg-input textarea'), 'the chat stays closed').toBeVisible()
  await shown(page, '.msg-input textarea').fill('Sent after the block was lifted')
  await page.getByRole('button', { name: en['a11y.sendMessage'], exact: true }).click()
  await expect(shown(page, '.message-list')).toContainText('Sent after the block was lifted')
})

test('a conversation marked unread, covered before it has opened, is read once the chat is back in front', async ({ page }) => {
  const state = await chats(page)
  state.markUnread(LISTING)
  const release = state.holdReads(LISTING)
  await page.goto(`/#/pages/chat/index?id=${LISTING}`)
  await expect(shown(page, '.item-card')).toBeVisible()
  await expect.poll(() => state.reads(LISTING)).toBeGreaterThan(0)
  await openListingPage(page)

  release()
  // The opening joins the conversation's presence channel right after it asks for its receipt.
  await expect.poll(() => state.joined()).toContain(`realtime:conversation:${LISTING}`)
  await receiptsSettled(page, LISTING)
  expect(state.receipts(LISTING), 'a receipt while the listing page is in front').toBe(0)

  await backFromListingPage(page)
  await expect.poll(() => state.receipts(LISTING)).toBe(1)
  await receiptsSettled(page, LISTING)
  expect(state.receipts(LISTING)).toBe(1)
})

test('contact on a listing opened from its chat goes back to that chat, with its draft', async ({ page }) => {
  await chats(page)
  await page.goto(`/#/pages/chat/index?id=${LISTING}`)
  await expect(shown(page, '.message-list')).toContainText('Listing message 24')
  await shown(page, '.msg-input textarea').fill('A draft for the listing chat')
  await openListingPage(page)

  await page.getByRole('button', { name: en['detail.chat'], exact: true }).filter({ visible: true }).click()
  await expect(page).toHaveURL(new RegExp(`pages/chat/index\\?id=${LISTING}`))
  await expect.poll(() => openPages(page), 'the chat was opened a second time').toBe(1)
  await expect(shown(page, '.msg-input textarea')).toHaveValue('A draft for the listing chat')
})

test('a history that does not load on opening is reported as not loaded', async ({ page }) => {
  const state = await chats(page)
  // Until its own channel is joined, the opening read is the conversation's only history read.
  const releaseJoin = state.holdJoin(threadTopic(LISTING))
  const release = state.holdReads(LISTING)
  await page.goto(`/#/pages/chat/index?id=${LISTING}`)
  await expect.poll(() => state.reads(LISTING)).toBe(1)
  const toasts = await recordToasts(page)
  state.failReads(LISTING)
  release()
  await expect.poll(toasts).toEqual([en['error.loadFailed']])
  expect(state.reads(LISTING)).toBe(1)
  releaseJoin()
  await expect(shown(page, '.msg-input textarea')).toBeVisible()
})

test('a history that does not load when the chat is back in front is reported as not loaded', async ({ page }) => {
  const state = await chats(page)
  await page.goto(`/#/pages/chat/index?id=${LISTING}`)
  await expect(shown(page, '.message-list')).toContainText('Listing message 24')
  await openSecondChat(page, DIRECT)
  const readsBefore = state.reads(LISTING)
  state.failReads(LISTING)
  const toasts = await recordToasts(page)
  await backTwice(page, LISTING)
  await expect.poll(() => state.reads(LISTING)).toBeGreaterThan(readsBefore)
  await expect.poll(toasts).toEqual([en['error.loadFailed']])
  // What the chat showed before stays on screen.
  await expect(shown(page, '.message-list')).toContainText('Listing message 24')
})
