import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import ts from 'typescript'

/**
 * A conversation longer than one page can be read back to its first message.
 *
 * The thread opens on its latest page. Each read further back takes the page
 * before the oldest message on screen, in the same (created_at, id) order the
 * first page uses, and is merged into the thread by id. A read that asks for
 * it is also told how many rows match in all, which is how a thread knows
 * whether anything older is left without asking again. Offers and meetups are
 * read for the whole conversation, so a card from a page that has not been
 * read yet waits for it, unless there is still something to do on the card.
 *
 * The shipped composable and the shipped thread declarations run here. The
 * database is a table in memory that answers the same filters, order, limit
 * and count; the account is a user id and a generation.
 */

const require = createRequire(import.meta.url)
const Vue = require('vue')
const compiler = require('@vue/compiler-sfc')
const source = path => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8')

const ME = '11111111-1111-4111-8111-111111111111'
const PEER = '22222222-2222-4222-8222-222222222222'
const CONV = '33333333-3333-4333-8333-333333333333'
const OTHER = '44444444-4444-4444-8444-444444444444'

let moduleSequence = 0

async function loadMessages(runtime) {
  const key = `__chat_earlier_messages_${++moduleSequence}`
  globalThis[key] = runtime
  const input = source('composables/useMessages.ts')
    .replace(/^import[\s\S]*?\sfrom\s['"][^'"]+['"]\s*$/gm, '')
  const compiled = ts.transpileModule(
    `const { ${Object.keys(runtime).join(', ')} } = globalThis.${key};\n${input}`,
    { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 } },
  ).outputText
  try {
    return await import(
      `data:text/javascript;base64,${Buffer.from(compiled).toString('base64')}#${moduleSequence}`
    )
  } finally {
    delete globalThis[key]
  }
}

const rowId = (conversationId, n) => `${conversationId.slice(0, 8)}-0000-4000-8000-${String(n).padStart(12, '0')}`

/* One row a minute, written the way PostgREST writes a timestamptz. Rows 250
   and 251 share a timestamp, so the first page boundary falls between two rows
   only their ids tell apart; rows 100 and 101 share a millisecond and differ
   in microseconds. */
function row(conversationId, n) {
  const minute = n === 251 ? 250 : n === 101 ? 100 : n
  const micros = n === 100 ? '000100' : n === 101 ? '000900' : '000000'
  const second = new Date(Date.UTC(2026, 11, 1, 10, minute)).toISOString().slice(0, 19)
  return {
    id: rowId(conversationId, n),
    conversation_id: conversationId,
    sender_id: n % 2 ? ME : PEER,
    content: `message ${n}`,
    message_type: 'text',
    is_read: true,
    created_at: `${second}.${micros}+00:00`,
  }
}

const rows = (conversationId, count) => Array.from({ length: count }, (_, index) => row(conversationId, index + 1))

function messagesTable(initialRows) {
  const table = { rows: initialRows, requests: [], holds: {}, failures: {}, reportsCount: true }
  const kindOf = request => (request.before ? 'earlier' : 'latest')
  const isBefore = (candidate, before) => candidate.created_at < before.created_at
    || (candidate.created_at === before.created_at && candidate.id < before.id)

  async function answer(request) {
    table.requests.push(request)
    const matching = table.rows
      .filter(candidate => candidate.conversation_id === request.conversation)
      .filter(candidate => !request.before || isBefore(candidate, request.before))
    const page = matching
      .sort((left, right) => (isBefore(left, right) ? 1 : -1))
      .slice(0, request.limit)
      .map(candidate => ({ ...candidate, sender: { id: candidate.sender_id, nickname: 'n', avatar_url: null } }))
    const hold = table.holds[kindOf(request)]
    if (hold) {
      hold.reached()
      await hold.released
    }
    if (table.failures[kindOf(request)]) {
      table.failures[kindOf(request)] = false
      return { data: null, error: { code: '503', message: 'unavailable' } }
    }
    // Like PostgREST, the total is reported only to a read that asked for it.
    const count = request.counted && table.reportsCount ? matching.length : null
    return { data: page, error: null, count }
  }

  table.from = (name) => {
    assert.equal(name, 'messages')
    const request = { conversation: null, before: null, order: [], limit: Number.MAX_SAFE_INTEGER, counted: false }
    const query = {
      select(_columns, options) {
        request.counted = options?.count === 'exact'
        return query
      },
      eq(column, value) {
        assert.equal(column, 'conversation_id')
        request.conversation = value
        return query
      },
      or(filter) {
        const cursor = /^created_at\.lt\.([^,]+),and\(created_at\.eq\.([^,]+),id\.lt\.([^)]+)\)$/.exec(filter)
        assert.ok(cursor && cursor[1] === cursor[2], `not a page cursor: ${filter}`)
        request.before = { created_at: cursor[1], id: cursor[3] }
        return query
      },
      order(column, options) {
        request.order.push(`${column}.${options?.ascending === false ? 'desc' : 'asc'}`)
        return query
      },
      limit(count) {
        request.limit = count
        return query
      },
      then(resolve, reject) { return answer(request).then(resolve, reject) },
    }
    return query
  }

  /** Keeps every answer of one kind back until release(); `asked` settles when one is waiting. */
  table.hold = (kind) => {
    let reached, release
    const asked = new Promise((resolve) => { reached = resolve })
    const released = new Promise((resolve) => { release = resolve })
    table.holds[kind] = { reached, released }
    return { asked, release() { delete table.holds[kind]; release() } }
  }
  table.failNext = (kind) => { table.failures[kind] = true }
  return table
}

async function thread(count, otherCount = 0, { reportsCount = true } = {}) {
  const table = messagesTable([...rows(CONV, count), ...rows(OTHER, otherCount)])
  table.reportsCount = reportsCount
  const account = {
    userId: ME,
    generation: 1,
    listeners: [],
    switchTo(userId) {
      account.userId = userId
      account.generation += 1
      for (const listener of account.listeners) listener({ userId })
    },
  }
  const token = () => ({ userId: account.userId, generation: account.generation })
  const module = await loadMessages({
    validChatMediaPath: () => true,
    ref: Vue.ref,
    useSupabase: () => ({ supabase: { from: table.from } }),
    useModeration: () => ({ blockedIds: { value: new Set() }, ensureLoaded: async () => ({ ok: true }) }),
    useI18n: () => ({ t: key => key, lang: { value: 'en' } }),
    subscribeToConversationFallback: () => () => {},
    MESSAGE_FIELDS: 'id, conversation_id, sender_id, content, message_type, is_read, created_at',
    friendlyErrorMessage: error => String(error?.message || error),
    checkContent: () => ({ ok: true }),
    isLocalDuplicate: () => false,
    clearLocalDuplicate() {},
    remoteModerate: async () => ({ flagged: false, categories: [] }),
    mpTextGate: async () => {},
    parseStickerToken: () => null,
    isDefinitiveMutationRejection: () => false,
    mutationCommitState: () => null,
    mutationOutcomeError: error => error,
    shouldCompensateMutationFailure: () => false,
    captureAccountRequest: userId => ({ userId, generation: account.generation }),
    captureActiveAccountRequest: () => (account.userId ? token() : null),
    getActiveAccountId: () => account.userId,
    isAccountRequestCurrent: candidate => (
      candidate?.userId === account.userId && candidate?.generation === account.generation
    ),
    onAccountTransition: (listener) => { account.listeners.push(listener); return () => {} },
    createClientMessageId: () => rowId(CONV, 999999),
    assertWritesAllowed() {},
    fetchArchivedConversationIds: async () => new Set(),
    readAllAscendingKeyset: async () => [],
    sanitizeConversationResources: value => value,
    sanitizeMessageResources: value => value,
  })
  return { api: module.useMessages(), table, account, module }
}

const ids = list => list.map(entry => entry.id)

function assertWayBack(api) {
  assert.equal(typeof api.fetchEarlierMessages, 'function', 'nothing reads the messages before the latest page')
}

function assertInOrderOnce(api, expected) {
  assert.deepEqual(ids(api.messages.value), ids(expected))
  assert.equal(new Set(ids(api.messages.value)).size, expected.length)
}

test('a conversation of 450 messages is read in three pages, in order, with nothing twice', async () => {
  const { api, table } = await thread(450)
  assert.equal(await api.fetchMessages(CONV), true)
  assertInOrderOnce(api, table.rows.slice(250))
  assertWayBack(api)
  assert.equal(api.hasEarlierMessages.value, true)

  assert.equal(await api.fetchEarlierMessages(CONV), true)
  assertInOrderOnce(api, table.rows.slice(50))
  assert.equal(api.hasEarlierMessages.value, true)

  assert.equal(await api.fetchEarlierMessages(CONV), true)
  assertInOrderOnce(api, table.rows)
  assert.equal(api.hasEarlierMessages.value, false)

  // The first message is on screen: there is nothing left to ask for.
  assert.equal(await api.fetchEarlierMessages(CONV), false)
  assert.deepEqual(
    table.requests.map(request => request.before?.id ?? null),
    [null, rowId(CONV, 251), rowId(CONV, 51)],
  )
  for (const request of table.requests) {
    assert.deepEqual(request.order, ['created_at.desc', 'id.desc'])
    assert.equal(request.conversation, CONV)
    assert.equal(request.limit, 200)
    assert.equal(request.counted, true)
  }
})

test('an earlier page identifies its rows before they join the visible messages', async () => {
  const { api, table } = await thread(450)
  await api.fetchMessages(CONV)
  let pageRows
  assert.equal(await api.fetchEarlierMessages(CONV, (fetched) => {
    assertInOrderOnce(api, table.rows.slice(250))
    pageRows = ids(fetched).sort()
  }), true)
  assert.deepEqual(pageRows, ids(table.rows.slice(50, 250)).sort())
  assertInOrderOnce(api, table.rows.slice(50))
})

test('a conversation that fits one page asks for nothing more', async () => {
  const { api, table } = await thread(200)
  assert.equal(await api.fetchMessages(CONV), true)
  assertInOrderOnce(api, table.rows)
  assertWayBack(api)
  assert.equal(api.hasEarlierMessages.value, false)
  assert.equal(await api.fetchEarlierMessages(CONV), false)
  assert.equal(table.requests.length, 1)
})

test('one message more than a page is enough to offer the way back', async () => {
  const { api, table } = await thread(201)
  assert.equal(await api.fetchMessages(CONV), true)
  assert.equal(api.messages.value.length, 200)
  assertWayBack(api)
  assert.equal(api.hasEarlierMessages.value, true)
  assert.equal(await api.fetchEarlierMessages(CONV), true)
  assertInOrderOnce(api, table.rows)
  assert.equal(api.hasEarlierMessages.value, false)
  assert.equal(table.requests.length, 2)
})

test('without a count from the server, a full page is taken to have more behind it', async () => {
  const full = await thread(200, 0, { reportsCount: false })
  assert.equal(await full.api.fetchMessages(CONV), true)
  assertWayBack(full.api)
  assert.equal(full.api.hasEarlierMessages.value, true)
  // Asking finds nothing, and the thread stops offering.
  assert.equal(await full.api.fetchEarlierMessages(CONV), true)
  assertInOrderOnce(full.api, full.table.rows)
  assert.equal(full.api.hasEarlierMessages.value, false)
  assert.equal(full.table.requests.length, 2)

  const short = await thread(199, 0, { reportsCount: false })
  assert.equal(await short.api.fetchMessages(CONV), true)
  assert.equal(short.api.hasEarlierMessages.value, false)
  assert.equal(await short.api.fetchEarlierMessages(CONV), false)
  assert.equal(short.table.requests.length, 1)
})

test('a message that arrives while an earlier page is being read is kept', async () => {
  const { api, table } = await thread(450)
  await api.fetchMessages(CONV)
  assertWayBack(api)
  const hold = table.hold('earlier')
  const page = api.fetchEarlierMessages(CONV)
  await hold.asked
  // The thread appends a live row to the shared list as it arrives.
  const arrived = row(CONV, 451)
  table.rows.push(arrived)
  api.messages.value.push({ ...arrived })
  hold.release()
  assert.equal(await page, true)
  assertInOrderOnce(api, table.rows.slice(50))
  assert.equal(api.messages.value.at(-1).id, arrived.id)
  assert.equal(api.hasEarlierMessages.value, true)
})

for (const first of ['earlier', 'latest']) {
  test(`a refresh of the latest page and a read further back both land (${first} page answered first)`, async () => {
    const { api, table } = await thread(450)
    await api.fetchMessages(CONV)
    assertWayBack(api)
    const earlier = table.hold('earlier')
    const latest = table.hold('latest')
    const page = api.fetchEarlierMessages(CONV)
    await earlier.asked
    table.rows.push(row(CONV, 451))
    const refresh = api.fetchMessages(CONV)
    await latest.asked
    if (first === 'earlier') {
      earlier.release()
      assert.equal(await page, true)
      latest.release()
      assert.equal(await refresh, true)
    } else {
      latest.release()
      assert.equal(await refresh, true)
      earlier.release()
      assert.equal(await page, true)
    }
    assertInOrderOnce(api, table.rows.slice(50))
    assert.equal(api.hasEarlierMessages.value, true)
    // The refresh says nothing about how far back the thread has been read, so it does not ask.
    assert.deepEqual(table.requests.filter(request => !request.before).map(request => request.counted), [true, false])
    assert.equal(await api.fetchEarlierMessages(CONV), true)
    assertInOrderOnce(api, table.rows)
    assert.equal(api.hasEarlierMessages.value, false)
    assert.equal(await api.fetchMessages(CONV), true)
    assert.equal(api.hasEarlierMessages.value, false)
  })
}

test('a page still on its way when another conversation opens is dropped', async () => {
  const { api, table } = await thread(450, 3)
  await api.fetchMessages(CONV)
  assertWayBack(api)
  const hold = table.hold('earlier')
  const page = api.fetchEarlierMessages(CONV, () => assert.fail('an earlier page is prepared only for the current conversation'))
  await hold.asked
  assert.equal(await api.fetchMessages(OTHER), true)
  hold.release()
  assert.equal(await page, false)
  assertInOrderOnce(api, table.rows.filter(candidate => candidate.conversation_id === OTHER))
  assert.equal(api.hasEarlierMessages.value, false)

  // Coming back starts from the latest page again, and the way back works.
  assert.equal(await api.fetchMessages(CONV), true)
  assert.equal(api.messages.value.length, 200)
  assert.equal(api.hasEarlierMessages.value, true)
  assert.equal(await api.fetchEarlierMessages(CONV), true)
  assertInOrderOnce(api, table.rows.filter(candidate => candidate.conversation_id === CONV).slice(50))
})

test('a page asked for before leaving a conversation is dropped after coming back to it', async () => {
  const { api, table } = await thread(450, 3)
  await api.fetchMessages(CONV)
  assertWayBack(api)
  const hold = table.hold('earlier')
  const page = api.fetchEarlierMessages(CONV)
  await hold.asked
  await api.fetchMessages(OTHER)
  // Three more messages while away: the latest page now starts three rows later.
  const here = () => table.rows.filter(candidate => candidate.conversation_id === CONV)
  table.rows.push(row(CONV, 451), row(CONV, 452), row(CONV, 453))
  assert.equal(await api.fetchMessages(CONV), true)
  hold.release()
  assert.equal(await page, false)
  assertInOrderOnce(api, here().slice(253))
  assert.equal(api.hasEarlierMessages.value, true)
  assert.equal(await api.fetchEarlierMessages(CONV), true)
  assertInOrderOnce(api, here().slice(53))
})

test('a page still on its way when the account changes is dropped', async () => {
  const { api, table, account } = await thread(450)
  await api.fetchMessages(CONV)
  assertWayBack(api)
  const hold = table.hold('earlier')
  const page = api.fetchEarlierMessages(CONV)
  await hold.asked
  account.switchTo(PEER)
  hold.release()
  assert.equal(await page, false)
  assert.deepEqual(api.messages.value, [])
  assert.equal(api.hasEarlierMessages.value, false)
  assert.equal(await api.fetchEarlierMessages(CONV), false)
  assert.equal(table.requests.length, 2)
})

test('a page that could not be read leaves the thread as it was and can be asked for again', async () => {
  const { api, table } = await thread(450)
  await api.fetchMessages(CONV)
  assertWayBack(api)
  table.failNext('earlier')
  await assert.rejects(api.fetchEarlierMessages(CONV))
  assertInOrderOnce(api, table.rows.slice(250))
  assert.equal(api.hasEarlierMessages.value, true)
  assert.equal(await api.fetchEarlierMessages(CONV), true)
  assertInOrderOnce(api, table.rows.slice(50))
})

for (const [what, count, readBack] of [['with earlier pages still unread', 450, 0], ['after every earlier page was read', 250, 1]]) {
  test(`more than a page that arrives unseen ${what} can still be read back, every message once`, async () => {
    const { api, table } = await thread(count)
    assert.equal(await api.fetchMessages(CONV), true)
    for (let reads = 0; reads < readBack; reads += 1) assert.equal(await api.fetchEarlierMessages(CONV), true)
    // 250 more are written while the thread is not listening; then it reads its latest page again.
    for (let n = count + 1; n <= count + 250; n += 1) table.rows.push(row(CONV, n))
    assert.equal(await api.fetchMessages(CONV), true)
    assert.equal(api.hasEarlierMessages.value, true)
    for (let reads = 0; reads < 10 && api.hasEarlierMessages.value; reads += 1) {
      assert.equal(await api.fetchEarlierMessages(CONV), true)
    }
    assertInOrderOnce(api, table.rows)
    assert.equal(api.hasEarlierMessages.value, false)
  })
}

test('an earlier page still on its way when the latest page starts again is dropped, and every message can still be read', async () => {
  const { api, table } = await thread(450)
  assert.equal(await api.fetchMessages(CONV), true)
  for (let n = 451; n <= 700; n += 1) table.rows.push(row(CONV, n))
  const hold = table.hold('earlier')
  const page = api.fetchEarlierMessages(CONV)
  await hold.asked
  // The latest page is read again meanwhile, and starts after everything read so far.
  assert.equal(await api.fetchMessages(CONV), true)
  hold.release()
  assert.equal(await page, false)
  for (let reads = 0; reads < 10 && api.hasEarlierMessages.value; reads += 1) {
    assert.equal(await api.fetchEarlierMessages(CONV), true)
  }
  assertInOrderOnce(api, table.rows)
  assert.equal(api.hasEarlierMessages.value, false)
})

test('an earlier page is counted from the oldest message the server has confirmed', async () => {
  const { api, table } = await thread(450)
  await api.fetchMessages(CONV)
  assertWayBack(api)
  // A send still on its way, stamped by a device clock that is years behind.
  api.addPendingMessage({
    ...row(CONV, 999), sender_id: ME, created_at: '2020-01-01T00:00:00.000Z', _pending: true,
  })
  assert.equal(await api.fetchEarlierMessages(CONV), true)
  assert.equal(table.requests.at(-1).before.id, rowId(CONV, 251))
  assert.equal(api.messages.value.filter(message => !message._pending).length, 400)
})

/* ---- What the thread draws: messages, offers and meetups in one list ---- */

const threadFile = compiler.parse(source('components/ChatThread.vue')).descriptor
const threadAst = ts.createSourceFile('ChatThread.ts', threadFile.scriptSetup.content, ts.ScriptTarget.Latest, true)

function declaration(name) {
  const node = threadAst.statements.find(statement => (
    (ts.isFunctionDeclaration(statement) && statement.name?.text === name)
    || (ts.isVariableStatement(statement)
      && statement.declarationList.declarations.some(declared => declared.name.getText(threadAst) === name))
  ))
  return node ? node.getText(threadAst) : ''
}

/* The list the template iterates, evaluated from the shipped declarations. */
async function drawn({ messages, offers = [], meetups = [], hasEarlierMessages, itemStatus = 'active' }) {
  const list = /v-for="\(entry, idx\) in (\w+)"/.exec(threadFile.template.content)?.[1]
  assert.ok(list, 'the thread no longer draws its entries from one list')
  const names = new Set([
    'timeline', list, 'offerStillOpen', 'meetupStillOpen', 'offerExpired', 'meetupExpired', 'itemAllowsTransaction',
  ])
  const code = ts.transpileModule([...names].map(declaration).join('\n'), {
    compilerOptions: { target: ts.ScriptTarget.ES2022 },
  }).outputText
  const { module } = await thread(0)
  const scope = {
    computed: Vue.computed,
    comparePostgresTimestamps: module.comparePostgresTimestamps,
    messages: Vue.ref(messages),
    offers: Vue.ref(offers),
    meetups: Vue.ref(meetups),
    hasEarlierMessages: Vue.ref(hasEarlierMessages),
    itemInfo: Vue.ref(itemStatus ? { status: itemStatus } : null),
  }
  return new Function(...Object.keys(scope), `${code}\nreturn ${list}`)(...Object.values(scope)).value
}

const NOW = Date.parse('2026-12-01T18:00:00Z')
const HOUR = 3_600_000
const iso = ms => new Date(ms).toISOString()
// The second page of the conversation above is on screen: rows 51 to 250.
const onScreen = () => rows(CONV, 250).slice(50)
// Cards sit half a minute off the messages, so no card shares a timestamp with one.
const EARLIER = '2026-12-01T10:20:30.000000+00:00'

function offer(id, status, extra = {}) {
  return {
    id, conversation_id: CONV, item_id: 'item', from_user: PEER, to_user: ME, price: 10, status,
    parent_offer_id: null, note: null, expires_at: iso(NOW + HOUR), created_at: EARLIER, updated_at: EARLIER,
    ...extra,
  }
}

function meetup(id, status, extra = {}) {
  return {
    id, conversation_id: CONV, item_id: 'item', from_user: PEER, to_user: ME, spot: 'Library', status,
    meet_at: iso(NOW + 7 * 24 * HOUR), parent_meetup_id: null, note: null,
    expires_at: iso(NOW + HOUR), created_at: EARLIER, updated_at: EARLIER, ...extra,
  }
}

const cards = entries => entries.filter(entry => entry.kind !== 'msg').map(entry => entry.key)

test('cards from a page not read yet wait for it once nothing is left to do on them', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: NOW })
  const finished = await drawn({
    messages: onScreen(),
    hasEarlierMessages: true,
    offers: [
      offer('declined', 'declined'),
      offer('countered', 'countered'),
      offer('expired', 'expired'),
      offer('cancelled', 'cancelled'),
      offer('lapsed', 'pending', { expires_at: iso(NOW - HOUR) }),
    ],
    meetups: [
      meetup('declined', 'declined'),
      meetup('rescheduled', 'rescheduled'),
      meetup('expired', 'expired'),
      meetup('lapsed', 'pending', { expires_at: iso(NOW - HOUR) }),
      meetup('passed', 'accepted', { meet_at: iso(NOW - HOUR) }),
    ],
  })
  assert.deepEqual(cards(finished), [])
  assert.equal(finished.length, 200)

  for (const itemStatus of ['sold', 'deleted', null]) {
    const closed = await drawn({
      messages: onScreen(), hasEarlierMessages: true, itemStatus, offers: [offer('agreed', 'accepted')],
    })
    assert.deepEqual(cards(closed), [], `an agreed offer on a listing that is ${itemStatus}`)
  }
})

test('cards that can still be acted on are drawn before their page is read, oldest first', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: NOW })
  for (const itemStatus of ['active', 'reserved']) {
    const open = await drawn({
      messages: onScreen(),
      hasEarlierMessages: true,
      itemStatus,
      offers: [
        offer('waiting', 'pending', { created_at: '2026-12-01T10:05:30.000000+00:00' }),
        offer('agreed', 'accepted', { created_at: '2026-12-01T10:30:30.000000+00:00' }),
      ],
      meetups: [
        meetup('proposed', 'pending', { created_at: '2026-12-01T10:40:30.000000+00:00' }),
        meetup('next-week', 'accepted', { created_at: '2026-12-01T10:10:30.000000+00:00' }),
      ],
    })
    assert.deepEqual(
      open.slice(0, 5).map(entry => entry.key),
      ['o-waiting', 'mt-next-week', 'o-agreed', 'mt-proposed', `m-${rowId(CONV, 51)}`],
    )
    assert.equal(open.length, 204)
  }
})

test('once its page is read, or nothing earlier is left, a card takes its place in time', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: NOW })
  const history = {
    offers: [offer('declined', 'declined'), offer('waiting', 'pending', { created_at: '2026-12-01T10:05:30.000000+00:00' })],
    meetups: [meetup('passed', 'accepted', { meet_at: iso(NOW - HOUR), created_at: '2026-12-01T12:00:30.000000+00:00' })],
  }
  // A card made after the oldest message on screen never waited.
  const partly = await drawn({ messages: onScreen(), hasEarlierMessages: true, ...history })
  assert.deepEqual(cards(partly), ['o-waiting', 'mt-passed'])
  const passedAt = partly.findIndex(entry => entry.key === 'mt-passed')
  assert.equal(partly[passedAt - 1].key, `m-${rowId(CONV, 120)}`)
  assert.equal(partly[passedAt + 1].key, `m-${rowId(CONV, 121)}`)

  // The whole conversation is on screen.
  const whole = await drawn({ messages: rows(CONV, 250), hasEarlierMessages: false, ...history })
  assert.deepEqual(cards(whole), ['o-waiting', 'o-declined', 'mt-passed'])
  const declinedAt = whole.findIndex(entry => entry.key === 'o-declined')
  assert.equal(whole[declinedAt - 1].key, `m-${rowId(CONV, 20)}`)
  assert.equal(whole[declinedAt + 1].key, `m-${rowId(CONV, 21)}`)

  // Nothing earlier is left even though the cards are older than every message.
  const short = await drawn({ messages: onScreen(), hasEarlierMessages: false, ...history })
  assert.deepEqual(cards(short), ['o-waiting', 'o-declined', 'mt-passed'])
  assert.deepEqual(short.slice(0, 2).map(entry => entry.key), ['o-waiting', 'o-declined'])
})
