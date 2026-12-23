import { test, expect, type Page, type WebSocketRoute } from '@playwright/test'
import { CURRENT_CONSENT_VERSION } from '../src/legal'
import { supabaseRefForBuild } from './supabase-ref'
import { text } from './community-topic-fixture'

test.use({ browserName: 'webkit' })

/*
 * A read receipt says the recipient looked at the message. On the desktop
 * two-pane layout the messages page is a tab page, and H5 keeps a tab page
 * alive while another one is on screen. The thread inside it went on marking
 * arrivals read with nobody looking, and because it still counted as "being
 * read" the reader got no notice either.
 *
 * Everything here is synthetic. A message arrives the way the hosted service
 * delivers it, as a Postgres Changes frame on a socket that completes the
 * SDK's own handshake, so each case decides exactly when it arrives.
 */
const ME = '11111111-1111-4111-8111-111111111111'
const PEER = '22222222-2222-4222-8222-222222222222'
const OTHER_ACCOUNT = '77777777-7777-4777-8777-777777777777'
const CONV = '44444444-4444-4444-8444-444444444444'
const INBOX_TOPIC = `realtime:user-${ME}-new-messages`
const THREAD_TOPIC = `realtime:messages:${CONV}`
const messageId = (n: number) => `66666666-6666-4666-8666-${String(n).padStart(12, '0')}`

interface Binding { id: number; event: string; table: string; filter?: string }
interface Message {
  id: string; conversation_id: string; sender_id: string; content: string
  message_type: string; is_read: boolean; created_at: string
}

async function inbox(page: Page) {
  const profile = {
    id: ME, nickname: 'Buyer', avatar_url: null, tos_version: CURRENT_CONSENT_VERSION,
    suspension_level: 0, suspended_until: null,
  }
  const peer = { id: PEER, nickname: 'Demo seller', avatar_url: null }
  const otherProfile = { ...profile, id: OTHER_ACCOUNT, nickname: 'Second reader' }
  let signedInAs = ME
  const messages: Message[] = [{
    id: messageId(1), conversation_id: CONV, sender_id: PEER, content: 'Is this still available?',
    message_type: 'text', is_read: true, created_at: '2026-09-16T10:00:00.000Z',
  }]
  const sockets = new Set<{ route: WebSocketRoute; joined: Map<string, Binding[]> }>()
  // Which part of the journey a receipt was written in. A case names its own steps.
  let phase = 'open'
  const receipts: string[] = []
  let held: Promise<void> | null = null
  // Badge refreshes that ran to their last page since the latest receipt was answered. The app
  // refreshes the badge after every receipt, so one of these means that receipt has settled.
  let refreshesSinceReceipt = 0
  let refreshes = 0

  const conversation = () => {
    const latest = messages[messages.length - 1]
    return {
      id: CONV, buyer_id: ME, seller_id: PEER, is_direct: true, item_id: null, item: null,
      buyer: profile, seller: peer, created_at: '2026-09-16T10:00:00Z', last_message_at: latest.created_at,
      is_pinned_buyer: false, is_pinned_seller: false, is_muted_buyer: false, is_muted_seller: false,
      is_unread_buyer: false, is_unread_seller: false, latest_messages: [latest],
      // One witness is all the badge query asks for.
      unread_messages: messages.filter(m => m.sender_id === PEER && !m.is_read).slice(0, 1).map(m => ({ id: m.id })),
    }
  }
  // PostgREST's own predicates, so a poll that takes over from the socket does not replay history.
  const messageRows = (url: URL) => {
    const params = url.searchParams
    const eq = (key: string) => params.get(key)?.match(/^eq\.(.+)$/)?.[1]
    const cursor = params.get('or')?.match(/^\(created_at\.(gt|lt)\.([^,]+),and\(created_at\.eq\.[^,]+,id\.(?:gt|lt)\.([^)]+)\)\)$/)
    const sender = params.get('sender_id')
    const order = (params.get('order') || 'created_at.desc,id.desc').split(',')
    return messages.filter((m) => {
      if (eq('conversation_id') && m.conversation_id !== eq('conversation_id')) return false
      if (eq('id') && m.id !== eq('id')) return false
      if (sender?.startsWith('neq.') && m.sender_id === sender.slice(4)) return false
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
    }).slice(0, Number(params.get('limit') || 200))
      .map(m => ({ ...m, sender: m.sender_id === ME ? profile : peer }))
  }

  await page.addInitScript(([ref, id]) => {
    localStorage.setItem('welcomed', '1'); localStorage.setItem('lang', 'en'); localStorage.setItem('theme_pref', 'light')
    const generation = 'read-receipt-page-fixture-01'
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
    if (request.method() === 'HEAD') {
      return route.fulfill({ status: 200, body: '',
        headers: { 'content-range': '*/0', 'access-control-expose-headers': 'content-range' } })
    }
    let data: unknown = []
    if (path.endsWith('/rpc/set_conversation_read_state')) {
      const body = request.postDataJSON()
      expect(body.expected_user_id_in).toBe(ME); expect(body.conversation_id_in).toBe(CONV)
      if (!body.unread_in) receipts.push(phase)
      if (held) await held
      if (!body.unread_in) for (const m of messages) if (m.sender_id === PEER) m.is_read = true
      refreshesSinceReceipt = 0
      data = null
    } else if (path.endsWith('/rpc/get_my_profile')) data = signedInAs === ME ? profile : otherProfile
    else if (path.endsWith('/profiles')) data = [profile, peer]
    else if (path.endsWith('/conversations')) {
      const lastPage = !!url.searchParams.get('id')?.startsWith('gt.')
      if (lastPage && url.searchParams.get('select')?.includes('unread_messages')) {
        refreshes += 1; refreshesSinceReceipt += 1
      }
      data = lastPage || signedInAs !== ME ? [] : [conversation()]
    } else if (path.endsWith('/messages') && request.method() === 'GET') data = signedInAs === ME ? messageRows(url) : []
    if (request.headers().accept?.includes('vnd.pgrst.object') && Array.isArray(data)) data = data[0] ?? null
    return route.fulfill({ contentType: 'application/json', body: JSON.stringify(data) })
  })

  return {
    async signInAsOther() {
      signedInAs = OTHER_ACCOUNT
      // Another tab installs B's session, then broadcasts the same event as auth-js.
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
    step(name: string) { phase = name },
    /** Receipts written during one step. */
    receipts: (name: string) => receipts.filter(written => written === name).length,
    receiptSteps: () => [...receipts],
    receiptSettled: () => refreshesSinceReceipt > 0,
    refreshes: () => refreshes,
    joined: () => [...sockets].flatMap(socket => [...socket.joined.keys()]),
    /** Leaves every receipt unanswered until the returned function is called. */
    holdReceipts() {
      let release!: () => void
      held = new Promise<void>((resolve) => { release = resolve })
      return () => { held = null; release() }
    },
    /** The other person sends a message: stored, then pushed to every channel that subscribed to it. */
    deliver(n: number): Message {
      const row: Message = {
        id: messageId(n), conversation_id: CONV, sender_id: PEER, content: `Peer message ${n}`,
        message_type: 'text', is_read: false, created_at: new Date().toISOString(),
      }
      messages.push(row)
      const matches = (filter = '') => {
        const [, column, operator, value] = /^(\w+)=(eq|neq)\.(.+)$/.exec(filter) || []
        const actual = (row as unknown as Record<string, string>)[column]
        return operator === 'eq' ? actual === value : operator === 'neq' ? actual !== value : false
      }
      for (const socket of sockets) {
        // The thread's own channel goes first, so a receipt it writes is on the wire before the
        // badge refresh that the cases below wait for.
        const topics = [...socket.joined].sort(([a], [b]) => Number(b === THREAD_TOPIC) - Number(a === THREAD_TOPIC))
        for (const [topic, bindings] of topics) {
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

type Inbox = Awaited<ReturnType<typeof inbox>>

/** Runs `action`, then waits for the badge refresh the inbox makes for whatever it caused. */
async function afterBadgeRefresh<T>(state: Inbox, action: () => T): Promise<T> {
  const before = state.refreshes()
  const result = action()
  await expect.poll(() => state.refreshes()).toBeGreaterThan(before)
  return result
}

async function setTabVisibility(page: Page, visibility: 'hidden' | 'visible') {
  // Page lifecycle handlers only; this is not an OS-level suspension.
  await page.evaluate((value) => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, value })
    Object.defineProperty(document, 'hidden', { configurable: true, value: value === 'hidden' })
    document.dispatchEvent(new Event('visibilitychange'))
  }, visibility)
}

test.describe('desktop two-pane', () => {
  test.use({ viewport: { width: 1440, height: 900 }, screen: { width: 1440, height: 900 }, isMobile: false, hasTouch: false })

  // Sidebar items by position: home, community, messages, profile.
  const HOME = 0
  const MESSAGES = 2
  const nav = (page: Page, item: number) => page.locator('.app-sidebar .asb-nav .asb-item').nth(item)
  const thread = (page: Page) => page.locator('.msg-thread-pane .chat-thread')

  async function openThread(page: Page, state: Inbox, settle = true) {
    await page.goto('/#/pages/messages/index')
    await page.locator('.conv-item').click()
    await expect(thread(page).locator('.msg-input textarea')).toBeVisible()
    await expect.poll(() => state.joined()).toEqual(expect.arrayContaining([INBOX_TOPIC, THREAD_TOPIC]))
    // Opening a thread on screen reads what is in it.
    await expect.poll(() => state.receipts('open')).toBe(1)
    if (settle) await expect.poll(() => state.receiptSettled()).toBe(true)
  }
  async function leaveForHome(page: Page, state: Inbox) {
    state.step('away')
    await nav(page, HOME).click()
    await expect(nav(page, HOME)).toHaveClass(/(^|\s)on(\s|$)/)
    await expect(page.locator('.conv-item')).toHaveCount(0)
  }
  // The same node before and after means the thread was never torn down and reloaded.
  const rememberThread = (page: Page) => thread(page).evaluate((node) => { (window as unknown as { __thread: Element }).__thread = node })
  const isSameThread = (page: Page) => page.evaluate(() => (
    (window as unknown as { __thread: Element }).__thread === document.querySelector('.msg-thread-pane .chat-thread')
  ))

  test('a message that arrives after another tab is opened stays unread, and the reader is told', async ({ page }) => {
    const state = await inbox(page)
    await openThread(page, state)
    await leaveForHome(page, state)

    const arrived = await afterBadgeRefresh(state, () => state.deliver(2))
    expect(state.receipts('away'), 'a page nobody was looking at told the sender the message was read').toBe(0)
    await expect(page.locator('.uni-simple-toast__text')).toHaveText(text('msg.newMessage'))
    await expect(nav(page, MESSAGES).locator('.asb-badge')).toHaveText('1')
    expect(state.receipts('away')).toBe(0)

    // Coming back opens the same conversation again, and now it has been seen.
    state.step('back')
    await nav(page, MESSAGES).click()
    await expect(thread(page).locator('.message-list')).toContainText(arrived.content)
    await expect.poll(() => state.receipts('back')).toBeGreaterThan(0)
    await expect(nav(page, MESSAGES).locator('.asb-badge')).toHaveCount(0)
  })

  test('a receipt still waiting its turn when the page is left is never sent', async ({ page }) => {
    const state = await inbox(page)
    const answer = state.holdReceipts()
    await openThread(page, state, false)
    // Read on screen while the first receipt is unanswered: its own receipt queues behind that one.
    const arrived = state.deliver(2)
    await expect(thread(page).locator('.message-list')).toContainText(arrived.content)
    await leaveForHome(page, state)

    answer()
    await expect.poll(() => state.receiptSettled()).toBe(true)
    expect(state.receipts('away'), 'a receipt queued before leaving was sent from the hidden page').toBe(0)

    // The next receipt for this conversation waits behind the queued one, so by the time it is on
    // the wire the queued one has had its turn and was dropped.
    state.step('back')
    await nav(page, MESSAGES).click()
    await expect.poll(() => state.receipts('back')).toBeGreaterThan(0)
    expect(state.receiptSteps().filter(step => step !== 'back')).toEqual(['open'])
  })

  test('hiding the browser tab keeps the open thread and holds its receipt until the tab is back', async ({ page }) => {
    const state = await inbox(page)
    await openThread(page, state)
    await rememberThread(page)

    state.step('hidden')
    await setTabVisibility(page, 'hidden')
    const arrived = await afterBadgeRefresh(state, () => state.deliver(2))
    await expect(thread(page).locator('.message-list')).toContainText(arrived.content)
    expect(state.receipts('hidden')).toBe(0)

    state.step('visible')
    await setTabVisibility(page, 'visible')
    await expect.poll(() => state.receipts('visible')).toBeGreaterThan(0)
    expect(await isSameThread(page), 'the thread was reloaded because the browser tab was hidden').toBe(true)
  })

  test('choosing Messages again while it is open keeps the thread', async ({ page }) => {
    const state = await inbox(page)
    await openThread(page, state)
    await rememberThread(page)

    // uni-h5 reports this to the page as a hide that no show follows.
    state.step('again')
    await nav(page, MESSAGES).click()
    const arrived = state.deliver(2)
    await expect(thread(page).locator('.message-list')).toContainText(arrived.content)
    await expect.poll(() => state.receipts('again')).toBe(1)
    expect(await isSameThread(page)).toBe(true)
  })

  test('signing out and signing in as another account while away leaves no old thread or receipt', async ({ page }) => {
    const state = await inbox(page)
    await openThread(page, state)
    await leaveForHome(page, state)

    await page.evaluate((ref) => {
      const channel = new BroadcastChannel(`sb-${ref}-auth-token`)
      channel.postMessage({ event: 'SIGNED_OUT', session: null }); channel.close()
    }, supabaseRefForBuild())
    await expect(page.locator('.app-sidebar .asb-me-nm')).not.toHaveText('Buyer')
    await state.signInAsOther()
    await expect(page.locator('.app-sidebar .asb-me-nm')).toHaveText('Second reader')
    await expect.poll(() => state.joined()).toContain(`realtime:user-${OTHER_ACCOUNT}-new-messages`)
    const receiptsBeforeReturn = state.receiptSteps()
    await nav(page, MESSAGES).click()
    await expect(nav(page, MESSAGES)).toHaveClass(/(^|\s)on(\s|$)/)
    await expect(page.locator('.login-prompt')).toHaveCount(0)
    await expect(page.locator('.msg-thread-pane .thread-empty')).toBeVisible()
    await expect(thread(page)).toHaveCount(0)
    await expect(page.locator('.conv-item')).toHaveCount(0)
    expect(state.receiptSteps()).toEqual(receiptsBeforeReturn)
    expect(state.receipts('away')).toBe(0)
  })
})

test('on a phone the conversation is its own page: read while it is open, unread once it is closed', async ({ page }) => {
  const state = await inbox(page)
  await page.goto('/#/pages/messages/index')
  await page.locator('.conv-item').click()
  await expect(page).toHaveURL(/pages\/chat\/index\?id=/)
  await expect(page.locator('.msg-input textarea')).toBeVisible()
  await expect.poll(() => state.joined()).toEqual(expect.arrayContaining([INBOX_TOPIC, THREAD_TOPIC]))
  await expect.poll(() => state.receipts('open')).toBe(1)
  await expect.poll(() => state.receiptSettled()).toBe(true)

  state.step('chat')
  const seen = state.deliver(2)
  await expect(page.locator('.message-list')).toContainText(seen.content)
  await expect.poll(() => state.receipts('chat')).toBe(1)
  await expect.poll(() => state.receiptSettled()).toBe(true)

  state.step('list')
  await page.locator('.ch-back').click()
  await expect(page.locator('.conv-item')).toBeVisible()
  await afterBadgeRefresh(state, () => state.deliver(3))
  expect(state.receipts('list')).toBe(0)
  await expect(page.locator('.uni-simple-toast__text')).toHaveText(text('msg.newMessage'))
  await expect(page.locator('.conv-item .unread-dot')).toBeVisible()
})
