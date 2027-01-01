import assert from 'node:assert/strict'
import test from 'node:test'
import { readFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

const APP_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
let moduleSequence = 0

async function loadTsModule(relativePath, runtime = {}) {
  const runtimeKey = `__conversation_pagination_${++moduleSequence}`
  globalThis[runtimeKey] = runtime
  let input = await readFile(resolve(APP_ROOT, relativePath), 'utf8')
  input = input.replace(
    /^import[\s\S]*?\sfrom\s['"][^'"]+['"]\s*$/gm,
    '',
  )
  const importedNames = Object.keys(runtime)
  if (importedNames.length > 0) {
    input = `const { ${importedNames.join(', ')} } = globalThis.${runtimeKey};
${input}`
  }
  const compiled = ts.transpileModule(input, {
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.ES2022,
    },
  }).outputText
  try {
    return await import(
      `data:text/javascript;base64,${Buffer.from(compiled).toString('base64')}#${moduleSequence}`
    )
  } finally {
    delete globalThis[runtimeKey]
  }
}

function deferred() {
  let resolve
  const promise = new Promise(done => { resolve = done })
  return { promise, resolve }
}

function makeAscendingQuery(rows, {
  key = 'id',
  serverMax = 500,
  mapRow = row => row,
  onPage = () => {},
  firstPageGate = null,
} = {}) {
  const state = {
    after: null,
    requested: Number.MAX_SAFE_INTEGER,
    childLimit: null,
    orders: [],
  }
  let readStarted = false
  const query = {
    select() { return query },
    eq() { return query },
    neq() { return query },
    or() { return query },
    in() { return query },
    gt(column, value) {
      assert.equal(column, key)
      state.after = value
      return query
    },
    order(column, options) {
      state.orders.push([column, options])
      return query
    },
    limit(value, options) {
      if (options?.referencedTable) {
        state.childLimit = { value, options }
      } else {
        state.requested = value
      }
      return query
    },
    then(resolve, reject) {
      const run = async () => {
        if (!readStarted && firstPageGate) {
          readStarted = true
          await firstPageGate.promise
        }
        const page = rows
          .filter(row => state.after === null || row[key] > state.after)
          .slice(0, Math.min(state.requested, serverMax))
          .map(mapRow)
        onPage({ ...state, length: page.length })
        return { data: page, error: null }
      }
      return run().then(resolve, reject)
    },
  }
  return query
}

const ids = (count, prefix = 'row') => Array.from(
  { length: count },
  (_, index) => `${prefix}-${String(index + 1).padStart(5, '0')}`,
)

test('ascending keyset reader drains 501 rows through a server clamp smaller than its request', async () => {
  const { readAllAscendingKeyset } = await loadTsModule('src/api/paginatedRead.ts')
  const source = ids(501)
  const pageLengths = []
  const rows = await readAllAscendingKeyset({
    isOwnerCurrent: () => true,
    keyOf: row => row.id,
    fetchPage: (afterKey, requestedRows) => makeAscendingQuery(
      source.map(id => ({ id })),
      {
        serverMax: 137,
        onPage: page => pageLengths.push(page.length),
      },
    ).gt('id', afterKey || '').limit(requestedRows),
  })

  assert.deepEqual(rows.map(row => row.id), source)
  assert.deepEqual(pageLengths, [137, 137, 137, 90, 0])
})

test('ascending keyset reader fails closed on malformed or non-progressing keys', async () => {
  const { readAllAscendingKeyset } = await loadTsModule('src/api/paginatedRead.ts')
  await assert.rejects(
    readAllAscendingKeyset({
      isOwnerCurrent: () => true,
      keyOf: row => row.id,
      fetchPage: async () => ({
        data: [{ id: 'same' }, { id: 'same' }],
        error: null,
      }),
    }),
    /paginated_read_non_progress/,
  )
  await assert.rejects(
    readAllAscendingKeyset({
      isOwnerCurrent: () => true,
      keyOf: row => row.id,
      fetchPage: async () => ({ data: [{ id: null }], error: null }),
    }),
    /paginated_read_invalid_key/,
  )
})

test('archive pagination returns the 1001st archive and aborts after an account switch', async () => {
  const pagination = await loadTsModule('src/api/paginatedRead.ts')
  const archiveModule = await loadTsModule('src/api/conversationArchive.ts', pagination)
  const archiveRows = ids(1001, 'archive').map(conversation_id => ({ conversation_id }))
  const pageLengths = []
  const supabase = {
    from(table) {
      assert.equal(table, 'conversation_archives')
      return makeAscendingQuery(archiveRows, {
        key: 'conversation_id',
        serverMax: 500,
        onPage: page => pageLengths.push(page.length),
      })
    },
  }

  const archived = await archiveModule.fetchArchivedConversationIds(supabase, 'user-a')
  assert.equal(archived.size, 1001)
  assert.equal(archived.has('archive-01001'), true)
  assert.deepEqual(pageLengths, [500, 500, 1, 0])

  let ownerCurrent = true
  let switchedPageCount = 0
  const gate = deferred()
  const switchingSupabase = {
    from() {
      return makeAscendingQuery(archiveRows, {
        key: 'conversation_id',
        firstPageGate: gate,
        onPage: () => { switchedPageCount += 1 },
      })
    },
  }
  const pending = archiveModule.fetchArchivedConversationIds(
    switchingSupabase,
    'user-a',
    { isOwnerCurrent: () => ownerCurrent },
  )
  ownerCurrent = false
  gate.resolve()
  assert.equal(await pending, null)
  assert.equal(switchedPageCount, 1)
})

function unreadRuntime(supabase, pagination, accountState = { current: true }) {
  const userId = 'user-a'
  return {
    ref: value => ({ value }),
    watch: () => () => {},
    useSupabase: () => ({ supabase }),
    useAuth: () => ({ currentUser: { value: { id: userId } } }),
    useI18n: () => ({ t: key => key }),
    useModeration: () => ({
      blockedIds: { value: new Set() },
      ensureLoaded: async () => ({ ok: true }),
    }),
    subscribeToUserInbox: () => () => {},
    useMessages: () => ({ fetchConversations: async () => true }),
    captureAccountRequest: requestedUserId => ({ userId: requestedUserId }),
    getActiveAccountId: () => userId,
    isAccountRequestCurrent: token => accountState.current && token?.userId === userId,
    onAccountTransition: () => () => {},
    fetchArchivedConversationIds: async (_client, _uid, options) => (
      options?.isOwnerCurrent?.() === false ? null : new Set()
    ),
    ...pagination,
  }
}

test('useUnread keeps the per-parent witness and finds the only unread conversation on row 501', async () => {
  const pagination = await loadTsModule('src/api/paginatedRead.ts')
  const userId = 'user-a'
  const conversations = ids(501, 'conversation').map((id, index) => ({
    id,
    buyer_id: userId,
    seller_id: `seller-${index}`,
    is_muted_buyer: false,
    is_muted_seller: false,
    unread_messages: index === 500 ? [{ id: 'only-unread' }] : [],
  }))
  const pageEvidence = []
  const supabase = {
    from(table) {
      assert.equal(table, 'conversations')
      return makeAscendingQuery(conversations, {
        serverMax: 500,
        onPage: page => pageEvidence.push(page),
      })
    },
  }
  const module = await loadTsModule(
    'src/composables/useUnread.ts',
    unreadRuntime(supabase, pagination),
  )

  const unread = module.useUnread()
  const result = await unread.refreshUnreadCount()

  assert.equal(result.reconciled, true)
  assert.equal(unread.unreadCount.value, 1)
  assert.deepEqual([...unread.unreadConvIds.value], ['conversation-00501'])
  assert.deepEqual(pageEvidence.map(page => page.length), [500, 1, 0])
  assert.ok(pageEvidence.every(page => (
    page.childLimit?.value === 1
    && page.childLimit?.options?.referencedTable === 'unread_messages'
  )))
  assert.ok(pageEvidence.every(page => (
    page.orders.some(([column, options]) => (
      column === 'id' && options?.ascending === true
    ))
  )))
})

test('useUnread stops a paged snapshot after an account switch and applies no partial badge', async () => {
  const pagination = await loadTsModule('src/api/paginatedRead.ts')
  const accountState = { current: true }
  const gate = deferred()
  let pageCount = 0
  const conversations = ids(1001, 'conversation').map(id => ({
    id,
    buyer_id: 'user-a',
    seller_id: 'seller',
    is_muted_buyer: false,
    is_muted_seller: false,
    unread_messages: [{ id: `unread-${id}` }],
  }))
  const supabase = {
    from() {
      return makeAscendingQuery(conversations, {
        firstPageGate: gate,
        onPage: () => { pageCount += 1 },
      })
    },
  }
  const module = await loadTsModule(
    'src/composables/useUnread.ts',
    unreadRuntime(supabase, pagination, accountState),
  )
  const unread = module.useUnread()
  const pending = unread.refreshUnreadCount()
  accountState.current = false
  gate.resolve()
  const result = await pending

  assert.equal(result.reconciled, false)
  assert.equal(unread.unreadCount.value, 0)
  assert.deepEqual([...unread.unreadConvIds.value], [])
  assert.equal(pageCount, 1)
})

function messageRuntime(supabase, pagination, overrides = {}) {
  return {
    ref: value => ({ value }),
    useSupabase: () => ({ supabase }),
    useModeration: () => ({
      blockedIds: { value: new Set() },
      ensureLoaded: async () => ({ ok: true }),
    }),
    useI18n: () => ({ t: key => key, lang: { value: 'en' } }),
    subscribeToConversationFallback: () => () => {},
    MESSAGE_FIELDS: 'id, conversation_id, sender_id, content, message_type, is_read, created_at',
    friendlyErrorMessage: () => 'load failed',
    checkContent: () => ({ ok: true }),
    isLocalDuplicate: () => false,
    clearLocalDuplicate: () => {},
    remoteModerate: async () => ({ flagged: false, categories: [] }),
    mpTextGate: async () => {},
    parseStickerToken: () => null,
    isDefinitiveMutationRejection: () => false,
    mutationCommitState: () => 'unknown',
    mutationOutcomeError: error => error,
    shouldCompensateMutationFailure: () => false,
    captureAccountRequest: userId => ({ userId }),
    captureActiveAccountRequest: () => ({ userId: 'user-a' }),
    getActiveAccountId: () => 'user-a',
    isAccountRequestCurrent: token => token?.userId === 'user-a',
    onAccountTransition: () => () => {},
    createClientMessageId: () => 'message-id',
    fetchArchivedConversationIds: async (_client, _uid, options) => (
      options?.isOwnerCurrent?.() === false ? null : new Set()
    ),
    sanitizeConversationResources: row => row,
    sanitizeMessageResources: row => row,
    ...pagination,
    ...overrides,
  }
}

function conversationRow(id, lastMessageAt = '2026-07-31T00:00:00.000Z') {
  return {
    id,
    item_id: null,
    buyer_id: 'user-a',
    seller_id: 'seller',
    last_message_at: lastMessageAt,
    created_at: lastMessageAt,
    is_pinned_buyer: false,
    is_pinned_seller: false,
    is_muted_buyer: false,
    is_muted_seller: false,
    latest_messages: [{
      id: `message-${id}`,
      content: `preview-${id}`,
      message_type: 'text',
      created_at: lastMessageAt,
    }],
  }
}

test('useMessages reads 1001 conversations with one per-parent latest preview and no giant message filter', async () => {
  const pagination = await loadTsModule('src/api/paginatedRead.ts')
  const conversations = ids(1001, 'conversation').map(id => conversationRow(id))
  const pageEvidence = []
  const supabase = {
    from(table) {
      assert.equal(table, 'conversations')
      return makeAscendingQuery(conversations, {
        serverMax: 500,
        onPage: page => pageEvidence.push(page),
      })
    },
  }
  const module = await loadTsModule(
    'src/composables/useMessages.ts',
    messageRuntime(supabase, pagination),
  )
  const messages = module.useMessages()

  assert.equal(await messages.fetchConversations('user-a', { force: true }), true)
  assert.equal(messages.conversations.value.length, 1001)
  assert.deepEqual(
    messages.conversations.value.map(row => row.id),
    conversations.map(row => row.id),
  )
  assert.equal(messages.conversations.value[0].last_message_preview, 'preview-conversation-00001')
  assert.equal(messages.conversations.value.at(-1).last_message_preview, 'preview-conversation-01001')
  assert.deepEqual(pageEvidence.map(page => page.length), [500, 500, 1, 0])
  assert.ok(pageEvidence.every(page => (
    page.childLimit?.value === 1
    && page.childLimit?.options?.referencedTable === 'latest_messages'
  )))
  assert.ok(pageEvidence.every(page => (
    page.orders.some(([column, options]) => (
      column === 'created_at'
      && options?.ascending === false
      && options?.referencedTable === 'latest_messages'
    ))
    && page.orders.some(([column, options]) => (
      column === 'id'
      && options?.ascending === false
      && options?.referencedTable === 'latest_messages'
    ))
  )))
})

test('a newer conversation request cancels the older keyset scan before partial rows apply', async () => {
  const pagination = await loadTsModule('src/api/paginatedRead.ts')
  const firstGate = deferred()
  let conversationQueryCount = 0
  const supabase = {
    from(table) {
      assert.equal(table, 'conversations')
      conversationQueryCount += 1
      if (conversationQueryCount === 1) {
        return makeAscendingQuery([conversationRow('old-row')], {
          firstPageGate: firstGate,
        })
      }
      if (conversationQueryCount === 2) {
        return makeAscendingQuery([conversationRow('new-row')])
      }
      return makeAscendingQuery([])
    },
  }
  const module = await loadTsModule(
    'src/composables/useMessages.ts',
    messageRuntime(supabase, pagination),
  )
  const messages = module.useMessages()

  const older = messages.fetchConversations('user-a', { force: true })
  await Promise.resolve()
  const newer = messages.fetchConversations('user-a', { force: true })
  assert.equal(await newer, true)
  firstGate.resolve()
  assert.equal(await older, false)
  assert.deepEqual(messages.conversations.value.map(row => row.id), ['new-row'])
})

/*
 * A member's archive is a second list beside the open one. The two never share
 * a row, and what the member just did is not undone by a list that was read
 * before it.
 */
function archiveFixture(rows, { archived = [], blocked = [], blocksReadable = true } = {}) {
  const server = { rows, archived: new Set(archived), blocked: new Set(blocked), blocksReadable, fail: false }
  const reads = { started: 0, applied: 0 }
  const calls = []
  let hold = null, transition = () => {}
  const supabase = {
    from(table) {
      if (table === 'messages') {
        return {
          insert: row => ({ select: () => ({ async single() {
            server.archived.delete(row.conversation_id)
            return { data: row, error: null }
          } }) }),
        }
      }
      assert.equal(table, 'conversations')
      if (server.fail) throw new Error('network down')
      return makeAscendingQuery(structuredClone(server.rows))
    },
    async rpc(name, args) {
      calls.push([name, args])
      if (server.fail) return { data: null, error: new Error('network down') }
      if (name === 'archive_conversation') server.archived.add(args.conversation_id_in)
      else if (name === 'unarchive_conversation') server.archived.delete(args.conversation_id_in)
      else assert.fail(`unexpected ${name}`)
      return { data: null, error: null }
    },
  }
  const blockedIds = { value: server.blocked }
  return {
    server, reads, calls, blockedIds,
    /** The next list read has its archive ids and stops there until the returned gate opens. */
    holdNextRead() {
      hold = { reached: deferred(), gate: deferred() }
      return hold
    },
    changeAccount: () => transition(),
    async load() {
      const pagination = await loadTsModule('src/api/paginatedRead.ts')
      const module = await loadTsModule('src/composables/useMessages.ts', messageRuntime(supabase, pagination, {
        useModeration: () => ({ blockedIds, ensureLoaded: async () => ({ ok: server.blocksReadable }) }),
        onAccountTransition: handler => { transition = handler; return () => {} },
        assertWritesAllowed: () => {},
        fetchArchivedConversationIds: async () => {
          reads.started += 1
          const known = new Set(server.archived)
          if (hold) {
            const held = hold
            hold = null
            held.reached.resolve()
            await held.gate.promise
          }
          reads.applied += 1
          return known
        },
        uni: undefined,
      }))
      return module.useMessages()
    },
  }
}

const listed = list => list.value.map(row => row.id)
/** Every answer here is a microtask, so all that is due has happened by the next turn. */
const settledReads = () => new Promise(done => { setImmediate(done) })

test('archived conversations are kept in a list of their own, without the people who are blocked', async () => {
  const fixture = archiveFixture([
    conversationRow('a-open', '2026-07-01T00:00:00.000Z'),
    conversationRow('b-archived', '2026-07-02T00:00:00.000Z'),
    conversationRow('c-archived-newer', '2026-07-04T00:00:00.000Z'),
    conversationRow('d-open-newer', '2026-07-03T00:00:00.000Z'),
    { ...conversationRow('e-archived-blocked', '2026-07-05T00:00:00.000Z'), seller_id: 'blocked' },
    { ...conversationRow('f-archived-pinned', '2026-06-01T00:00:00.000Z'), is_pinned_buyer: true },
  ], { archived: ['b-archived', 'c-archived-newer', 'e-archived-blocked', 'f-archived-pinned'], blocked: ['blocked'] })
  const messages = await fixture.load()
  assert.equal(await messages.fetchConversations('user-a'), true)
  assert.deepEqual(listed(messages.conversations), ['d-open-newer', 'a-open'])
  assert.deepEqual(listed(messages.archivedConversations), ['f-archived-pinned', 'c-archived-newer', 'b-archived'])
  assert.equal(messages.archivedConversations.value[1].last_message_preview, 'preview-c-archived-newer')

  // Blocked a moment later: the list that is still fresh is not read again, and drops that person too.
  fixture.blockedIds.value = new Set(['blocked', 'seller-c'])
  messages.archivedConversations.value.find(row => row.id === 'c-archived-newer').seller_id = 'seller-c'
  const before = fixture.reads.started
  assert.equal(await messages.fetchConversations('user-a'), true)
  assert.equal(fixture.reads.started, before)
  assert.deepEqual(listed(messages.archivedConversations), ['f-archived-pinned', 'b-archived'])
})

test('neither list outlives its account or a block list that cannot be read', async () => {
  const rows = [conversationRow('a-open'), conversationRow('b-archived')]
  const fixture = archiveFixture(rows, { archived: ['b-archived'] })
  const messages = await fixture.load()
  await messages.fetchConversations('user-a', { silent: true })
  assert.deepEqual([listed(messages.conversations), listed(messages.archivedConversations)], [['a-open'], ['b-archived']])
  fixture.changeAccount()
  assert.deepEqual([listed(messages.conversations), listed(messages.archivedConversations)], [[], []])

  await messages.fetchConversations('user-a', { silent: true })
  assert.deepEqual(listed(messages.archivedConversations), ['b-archived'])
  fixture.server.blocksReadable = false
  assert.equal(await messages.fetchConversations('user-a', { silent: true }), false)
  assert.deepEqual([listed(messages.conversations), listed(messages.archivedConversations)], [[], []])
  assert.equal(messages.conversationsError.value, true)
})

test('a failed read is an error page only when neither list has anything to show', async () => {
  for (const [archived, error] of [[['only'], false], [[], true]]) {
    const fixture = archiveFixture(archived.map(id => conversationRow(id)), { archived })
    const messages = await fixture.load()
    await messages.fetchConversations('user-a', { silent: true })
    fixture.server.fail = true
    const { error: log } = console
    console.error = () => {}
    try {
      assert.equal(await messages.fetchConversations('user-a', { force: true, silent: true }), false)
    } finally { console.error = log }
    assert.equal(messages.conversationsError.value, error)
    assert.deepEqual(listed(messages.archivedConversations), archived)
  }
})

test('archiving and bringing back move the row at once, and only when the server took it', async () => {
  const fixture = archiveFixture([
    conversationRow('a', '2026-07-03T00:00:00.000Z'),
    conversationRow('b', '2026-07-02T00:00:00.000Z'),
    conversationRow('c', '2026-07-01T00:00:00.000Z'),
  ], { archived: ['c'] })
  const messages = await fixture.load()
  await messages.fetchConversations('user-a')

  const held = fixture.holdNextRead()
  await messages.archiveConversation('b')
  // The read that follows is still out: this is the row moved by hand, in its place by time.
  await held.reached.promise
  assert.deepEqual([listed(messages.conversations), listed(messages.archivedConversations)], [['a'], ['b', 'c']])
  held.gate.resolve()
  await settledReads()
  assert.deepEqual([listed(messages.conversations), listed(messages.archivedConversations)], [['a'], ['b', 'c']])

  const back = fixture.holdNextRead()
  await messages.unarchiveConversation('c')
  await back.reached.promise
  assert.deepEqual([listed(messages.conversations), listed(messages.archivedConversations)], [['a', 'c'], ['b']])
  back.gate.resolve()
  await settledReads()
  assert.deepEqual([listed(messages.conversations), listed(messages.archivedConversations)], [['a', 'c'], ['b']])
  assert.deepEqual(fixture.calls, [
    ['archive_conversation', { conversation_id_in: 'b', expected_user_id_in: 'user-a' }],
    ['unarchive_conversation', { conversation_id_in: 'c', expected_user_id_in: 'user-a' }],
  ])

  fixture.server.fail = true
  const reads = fixture.reads.started
  await assert.rejects(messages.unarchiveConversation('b'), /network down/)
  await settledReads()
  assert.equal(fixture.reads.started, reads)
  assert.deepEqual([listed(messages.conversations), listed(messages.archivedConversations)], [['a', 'c'], ['b']])
})

test('a list read before archiving or bringing back does not undo it', async () => {
  for (const [action, archived, expected] of [
    ['archiveConversation', [], [['a'], ['b']]],
    ['unarchiveConversation', ['b'], [['a', 'b'], []]],
  ]) {
    const fixture = archiveFixture([
      conversationRow('a', '2026-07-03T00:00:00.000Z'),
      conversationRow('b', '2026-07-02T00:00:00.000Z'),
    ], { archived })
    const messages = await fixture.load()
    await messages.fetchConversations('user-a')
    const older = fixture.holdNextRead()
    const olderRead = messages.fetchConversations('user-a', { force: true })
    await older.reached.promise
    await messages[action]('b')
    // The newer read answers first, so nothing comes after the older one to put it right.
    await settledReads()
    assert.equal(fixture.reads.applied, fixture.reads.started - 1, `${action}: no newer read was started`)
    older.gate.resolve()
    assert.equal(await olderRead, false)
    await settledReads()
    assert.deepEqual([listed(messages.conversations), listed(messages.archivedConversations)], expected, action)
  }
})

test('activity of the member reads the list again only for a conversation that was archived', async () => {
  const fixture = archiveFixture([conversationRow('a'), conversationRow('b')], { archived: ['b'] })
  const messages = await fixture.load()
  await messages.fetchConversations('user-a')
  const reads = fixture.reads.started
  messages.rereadIfArchived('a')
  messages.rereadIfArchived('unknown')
  await settledReads()
  assert.equal(fixture.reads.started, reads)

  // The server took it out of the archive when the message was stored.
  fixture.server.archived.delete('b')
  messages.rereadIfArchived('b')
  await settledReads()
  assert.equal(fixture.reads.started, reads + 1)
  assert.deepEqual([listed(messages.conversations), listed(messages.archivedConversations)], [['a', 'b'], []])
})

test('an own message has the list read again if the conversation was archived', async () => {
  const fixture = archiveFixture([conversationRow('a'), conversationRow('b')], { archived: ['b'] })
  const messages = await fixture.load()
  await messages.fetchConversations('user-a')
  const reads = fixture.reads.started
  await messages.sendMessage('a', 'user-a', 'On my way')
  await settledReads()
  assert.equal(fixture.reads.started, reads)
  await messages.sendMessage('b', 'user-a', 'On my way')
  await settledReads()
  assert.equal(fixture.reads.started, reads + 1)
  assert.deepEqual([listed(messages.conversations), listed(messages.archivedConversations)], [['a', 'b'], []])
})
