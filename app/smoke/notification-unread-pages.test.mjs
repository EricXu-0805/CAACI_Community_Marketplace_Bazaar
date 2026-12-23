import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'
import { watchPostEffect } from 'vue'

/*
 * The notifications list is the newest 50 rows plus every older unread notice.
 * Before this, only the newest 50 were read while the badge counted every
 * unread one: 51 replies in a watched topic showed as "50", opened at the
 * second reply, and left one notice that could never be read.
 *
 * The composable, the account guard, the row helpers and the line rules run
 * here as shipped; loadApp lists what stands in for the rest of the app. The
 * database is a small table that answers the filters, the ordering and the
 * limits the way PostgREST does, so what is asserted is the rows the app ends
 * up with and the requests it made.
 */
const SRC = fileURLToPath(new URL('../src/', import.meta.url))
const source = path => readFileSync(resolve(SRC, path), 'utf8')
const compile = input => ts.transpileModule(input, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
}).outputText

const ME = '11111111-1111-4111-8111-111111111111'
const OTHER = '22222222-2222-4222-8222-222222222222'
const TOPIC = '33333333-3333-4333-8333-333333333333'
const FIRST_PAGE = 50
const LIST_CAP = 1000

// Three notices share every instant, so each page boundary below falls inside a tie and only
// the id can decide which row comes next.
const at = (n) => {
  const second = Math.floor(n / 3)
  const part = value => String(value).padStart(2, '0')
  return `2026-12-01T${part(Math.floor(second / 3600))}:${part(Math.floor(second / 60) % 60)}:${part(second % 60)}.000000+00:00`
}
const id = n => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const notice = (n, extra = {}) => ({
  id: id(n), user_id: ME, type: 'post_comment', title: 'New comment', body: `followed_post_reply:${TOPIC}`,
  item_id: null, conversation_id: null, is_read: false, created_at: at(n), ...extra,
})
const newestFirst = (a, b) => (
  a.created_at === b.created_at ? (a.id < b.id ? 1 : a.id > b.id ? -1 : 0) : (a.created_at < b.created_at ? 1 : -1)
)

/** The notifications table. Every request is logged; `during` can act while one is in flight. */
function notificationTable() {
  const table = { rows: [], log: [], maxRows: Infinity, inFlight: 0, interceptors: [],
    refusals: new Map(), activeWrites: 0, peakWrites: 0, slow: false }
  const kindOf = (q) => {
    if (q.action !== 'select') return q.action
    if (q.head) return 'count'
    if (q.fields === 'id, user_id, is_read') return 'point-read'
    return q.filters.some(([column]) => column === 'is_read') ? 'unread-page' : 'first-page'
  }
  const matching = (q) => {
    let found = table.rows.filter(row => q.filters.every(([column, value]) => row[column] === value))
    if (q.ids) found = found.filter(row => q.ids.includes(row.id))
    if (q.or) {
      const cursor = /^created_at\.lt\.([^,]+),and\(created_at\.eq\.([^,]+),id\.lt\.([^)]+)\)$/.exec(q.or)
      assert.ok(cursor && cursor[1] === cursor[2], `not a newest-first keyset: ${q.or}`)
      found = found.filter(row => row.created_at < cursor[1] || (row.created_at === cursor[1] && row.id < cursor[3]))
    }
    return found
  }
  async function answer(q) {
    const entry = { kind: kindOf(q), ...q }
    entry.n = table.log.filter(logged => logged.kind === entry.kind).length + 1
    table.log.push(entry)
    table.inFlight += 1
    const writing = entry.kind === 'update' || entry.kind === 'delete'
    if (writing) table.peakWrites = Math.max(table.peakWrites, ++table.activeWrites)
    try {
      const refusal = table.refusals.get(`${entry.kind}:${entry.n}`)
      if (refusal) return { data: null, error: refusal }
      // The answer is what the table held when the request was made. Whatever happens while it is
      // in flight reaches the app first, which is the order the app has to cope with.
      let result
      if (entry.kind === 'update') {
        for (const row of matching(q)) Object.assign(row, q.patch)
        result = { data: null, error: null }
      } else if (entry.kind === 'delete') {
        const gone = new Set(matching(q))
        table.rows = table.rows.filter(row => !gone.has(row))
        result = { data: null, error: null }
      } else if (entry.kind === 'count') {
        result = { data: null, count: matching(q).length, error: null }
      } else {
        const found = matching(q).sort((a, b) => {
          for (const [column, ascending] of q.orders) {
            if (a[column] !== b[column]) return (a[column] < b[column] ? -1 : 1) * (ascending ? 1 : -1)
          }
          return 0
        }).slice(0, Math.min(q.limit ?? Infinity, table.maxRows))
        result = { data: found.map(row => ({ ...row })), error: null }
      }
      // A slow table answers a turn of the event loop later, the way a network round trip does.
      if (table.slow) await new Promise(resolvePromise => setImmediate(resolvePromise))
      for (const interceptor of [...table.interceptors]) {
        const replaced = await interceptor(entry, result)
        if (replaced) result = replaced
      }
      return result
    } finally {
      table.inFlight -= 1
      if (writing) table.activeWrites -= 1
    }
  }
  table.from = (name) => {
    assert.equal(name, 'notifications')
    const q = { action: 'select', fields: null, head: false, filters: [], or: null, orders: [], limit: null, patch: null }
    const builder = {
      select(fields, options) { q.fields = fields; q.head = !!options?.head; return builder },
      update(patch) { q.action = 'update'; q.patch = patch; return builder },
      delete() { q.action = 'delete'; return builder },
      eq(column, value) { q.filters.push([column, value]); return builder },
      in(column, values) { assert.equal(column, 'id'); q.ids = [...values]; return builder },
      or(expression) { q.or = expression; return builder },
      order(column, options) { q.orders.push([column, options?.ascending !== false]); return builder },
      limit(rows) { q.limit = rows; return builder },
      then(onFulfilled, onRejected) { return answer(q).then(onFulfilled, onRejected) },
    }
    return builder
  }
  /** Runs `act` while the n-th request of that kind is in flight; what it returns replaces the answer. */
  table.during = (kind, n, act) => {
    const interceptor = async (entry, result) => {
      if (entry.kind !== kind || entry.n !== n) return undefined
      table.interceptors.splice(table.interceptors.indexOf(interceptor), 1)
      return act(entry, result)
    }
    table.interceptors.push(interceptor)
  }
  table.seed = (count, extra) => { for (let n = 1; n <= count; n += 1) table.rows.push(notice(n, extra)) }
  table.kinds = (from = 0) => table.log.slice(from).map(entry => entry.kind)
  table.count = kind => table.log.filter(entry => entry.kind === kind).length
  /** What the list has to be: the newest page, then every older unread notice, newest first. */
  table.expectedList = (userId = ME) => table.rows
    .filter(row => row.user_id === userId).sort(newestFirst)
    .filter((row, index) => index < FIRST_PAGE || !row.is_read).slice(0, LIST_CAP).map(row => row.id)
  /** Nothing in flight and nothing about to be: every request here is answered by promises alone. */
  table.idle = async () => {
    for (let quiet = 0; quiet < 2;) {
      await new Promise(resolvePromise => setImmediate(resolvePromise))
      quiet = table.inFlight === 0 ? quiet + 1 : 0
    }
  }
  return table
}

/** A freshly loaded app: its own module state, as after a page load. */
function loadApp(table) {
  const timers = new Map()
  let timerId = 0
  const watchers = []
  const currentUser = { value: null }
  const app = { toasts: [], transport: null, lookups: [], topics: new Map(), refuseNextLookup: new Set() }
  const cache = new Map()
  /**
   * The two tables the notifications page reads titles and names from. Every request is logged.
   * `topics` gives a topic another title, or null once it can no longer be read; a table named in
   * `refuseNextLookup` refuses its next request.
   */
  const lookupTable = (name) => {
    assert.ok(name === 'posts' || name === 'post_comments', name)
    const q = { table: name, in: {} }
    const builder = {
      select() { return builder },
      in(column, values) { q.in[column] = [...values]; return builder },
      then(onFulfilled, onRejected) {
        app.lookups.push(q)
        const replies = table.rows.flatMap(row => {
          const [key, post] = (row.body || '').split(':')
          return key === 'comment_reply' ? [{ post, row }] : []
        })
        const data = name === 'posts'
          ? q.in.id.filter(post => app.topics.get(post) !== null)
            .map(post => ({ id: post, title: app.topics.get(post) ?? `Topic ${post.slice(-3)}`, content: '' }))
          : replies
            .filter(({ post, row }) => q.in.post_id.includes(post) && q.in.created_at.includes(row.created_at))
            .map(({ post, row }) => ({ post_id: post, created_at: row.created_at, profile: { nickname: `Reader ${row.id}` } }))
        const answer = app.refuseNextLookup.delete(name)
          ? { data: null, error: { message: 'lookup unavailable' } }
          : { data, error: null }
        return Promise.resolve(answer).then(onFulfilled, onRejected)
      },
    }
    return builder
  }
  const supabase = {
    auth: { getSession: async () => ({ data: { session: app.scope.getActiveAccountId()
      ? { user: { id: app.scope.getActiveAccountId() } } : null } }) },
    from: name => (name === 'notifications' ? table.from(name) : lookupTable(name)),
  }
  function load(path) {
    path = resolve(SRC, path)
    if (cache.has(path)) return cache.get(path)
    const module = { exports: {} }
    cache.set(path, module.exports)
    function requireModule(name) {
      if (name === 'vue') return { ref: value => ({ value }), watch: (_source, callback) => { watchers.push(callback) }, watchPostEffect }
      if (name.endsWith('/useSupabase')) return { useSupabase: () => ({ supabase }) }
      if (name.endsWith('/useAuth')) return { useAuth: () => ({ currentUser }) }
      if (name.endsWith('/useRealtimeFallback')) {
        return { subscribeToUserNotifications: (userId, onNew, onReady, onReconcile) => {
          const transport = { userId, onNew, onReady, onReconcile, stopped: false }
          app.transport = transport
          return () => { transport.stopped = true }
        } }
      }
      if (name.endsWith('/useAppToast')) return { pushToast: toast => app.toasts.push(toast) }
      if (name.endsWith('/useI18n')) return { useI18n: () => ({ t: key => key, tc: key => key }) }
      if (name.endsWith('/useMessages')) {
        return { invalidateConversations() {}, useMessages: () => ({ fetchConversations: async () => true }) }
      }
      if (name.endsWith('/sentry')) return { captureException() {} }
      if (name === '../utils') return { formatPrice: value => String(value) }
      return load(resolve(dirname(path), `${name}.ts`))
    }
    new Function('module', 'exports', 'require', 'getCurrentPages', 'setTimeout', 'clearTimeout', compile(source(path)))(
      module, module.exports, requireModule, () => [{ route: 'pages/index/index' }],
      (callback, ms = 0) => { timers.set(++timerId, { callback, ms }); return timerId },
      timer => { timers.delete(timer) },
    )
    return module.exports
  }
  app.scope = load('composables/accountScope.ts')
  app.lines = load('composables/replyNotices.ts')
  Object.assign(app, load('composables/useNotifications.ts').useNotifications())
  /** The session becomes this account's, the way useAuth announces it. */
  app.signIn = (userId = ME) => { app.scope.transitionAccount(userId); currentUser.value = { id: userId } }
  /** The app's own start: the first read, and the listener whose reconcile reports a failed read. */
  app.start = async (userId = ME) => {
    app.signIn(userId)
    for (const callback of watchers) callback(currentUser.value, null)
    await table.idle()
  }
  app.pendingTimers = () => [...timers.values()].map(timer => timer.ms)
  app.runTimers = () => { for (const [timer, { callback }] of [...timers]) { timers.delete(timer); callback() } }
  /** A row committed by someone else and delivered over the live channel. */
  app.live = async (n, extra) => {
    const row = notice(n, extra)
    table.rows.push(row)
    await app.transport.onNew({ ...row })
    return row
  }
  app.ids = () => app.notifications.value.map(row => row.id)
  /**
   * The notifications page as shipped, on this app. While it is showing, its refs record what it
   * shows each time one is set, and `flush` stands in for Vue's scheduler: each watcher whose source
   * moved runs once.
   */
  app.openNotificationsPage = () => {
    const pagePath = resolve(SRC, 'pages/notifications/index.vue')
    const script = source('pages/notifications/index.vue').match(/<script setup[^>]*>([\s\S]*?)<\/script>/)[1]
    const hooks = {}, watchers = [], views = []
    let refs = null
    let showing = false
    const box = (initial) => {
      let current = initial
      return {
        get value() { return current },
        set value(next) {
          current = next
          if (showing) views.push({ loading: refs.loading.value, loadError: refs.loadError.value, rows: app.notifications.value.length })
        },
      }
    }
    const vue = {
      ref: box,
      shallowRef: box,
      computed: getter => ({ get value() { return getter() } }),
      watch(getter, callback, options) {
        const watcher = { getter, callback, last: getter() }
        watchers.push(watcher)
        if (options?.immediate) callback(watcher.last, undefined)
      },
      onUnmounted(callback) { hooks.unmounted = callback },
    }
    const requirePage = (name) => {
      if (name === 'vue') return vue
      if (name === '@dcloudio/uni-app') return { onShow: callback => { hooks.show = callback }, onHide: callback => { hooks.hide = callback } }
      if (name.endsWith('.vue')) return { default: {} }
      if (name.endsWith('/useMpChrome')) return { mpChromeVars: () => ({}), mpThemeClass: '' }
      if (name.endsWith('/useAuth')) return { useAuth: () => ({ awaitAuthReady: async () => 'authenticated', requireAuth() {} }) }
      if (name.endsWith('/useI18n')) return { useI18n: () => ({ t: key => key, tc: key => key, lang: { value: 'en' } }) }
      if (name === '../../utils') return { formatTime: () => '', friendlyErrorMessage: () => 'load_failed', navigateBackOr() {} }
      return load(resolve(dirname(pagePath), `${name}.ts`))
    }
    const module = { exports: {} }
    new Function('module', 'exports', 'require', 'uni', compile(`${script}\nmodule.exports = { loading, loadError, replyContext }`))(
      module, module.exports, requirePage, { showToast() {}, pageScrollTo() {}, navigateTo() {}, switchTab() {} },
    )
    refs = module.exports
    return {
      ...refs,
      views,
      show() { showing = true; hooks.show() },
      hide() { showing = false; hooks.hide() },
      flush() {
        for (const watcher of watchers) {
          const next = watcher.getter()
          if (next === watcher.last) continue
          const previous = watcher.last
          watcher.last = next
          watcher.callback(next, previous)
        }
      },
    }
  }
  return app
}

const unreadPages = table => table.log.filter(entry => entry.kind === 'unread-page')
/** The reads a stretch of the log made: 'newest' is the first page with its count, 'older' one older page. */
function reads(table, from = 0) {
  const kinds = table.kinds(from)
  const made = []
  for (let index = 0; index < kinds.length; index += 1) {
    if ([kinds[index], kinds[index + 1]].sort().join() === 'count,first-page') {
      made.push('newest')
      index += 1
    } else {
      made.push(kinds[index] === 'unread-page' ? 'older' : kinds[index])
    }
  }
  return made
}

function heldResponse() {
  let entered, release
  const requested = new Promise(resolve => { entered = resolve })
  const response = new Promise(resolve => { release = resolve })
  return { requested, release, respond: () => { entered(); return response } }
}

// Extract the shipped page handlers, so the red test exercises the existing per-row fan-out
// rather than failing because a proposed batch API does not exist yet.
function notificationPage(app) {
  const input = source('pages/notifications/index.vue').match(/<script setup[^>]*>([\s\S]*?)<\/script>/)[1]
  const ast = ts.createSourceFile('notifications.ts', input, ts.ScriptTarget.Latest, true)
  const functions = ['onTap', 'onLongPress'].map(name => {
    const node = ast.statements.find(node => ts.isFunctionDeclaration(node) && node.name?.text === name)
    assert.ok(node, `missing page handler ${name}`)
    return node.getText(ast)
  }).join('\n')
  const errors = [], destinations = []
  const runtime = {
    ...app, ...app.scope, ...app.lines, errors, destinations,
    replyContext: { value: null }, lang: { value: 'en' }, t: key => key,
    friendlyErrorMessage: () => 'mutation_failed',
    noticeTargetGone: async () => false,
    uni: {
      showActionSheet: options => options.success({ tapIndex: 0 }),
      showToast: options => errors.push(options.title),
      navigateTo: options => destinations.push(options.url),
      switchTab: options => destinations.push(options.url),
    },
  }
  return new Function('runtime', `
    const {${Object.keys(runtime).join(',')}} = runtime
    let openingLine = false, pageVisible = true, pageLoadEpoch = 1
    ${compile(functions)}
    return { errors, destinations, tap: onTap, remove: onLongPress }
  `)(runtime)
}

test('a refused merged read still opens the notice it was tapped for', async () => {
  const table = notificationTable()
  table.seed(120)
  const app = loadApp(table)
  await app.start()
  const page = notificationPage(app)
  const [line] = app.lines.notificationLines(app.notifications.value)
  table.refusals.set('update:1', { code: '42501', message: 'request refused' })
  await page.tap(line)
  await table.idle()
  assert.equal(table.count('update'), 1)
  assert.deepEqual(page.destinations, [app.lines.notificationLineDestination(line).url])
})

for (const action of ['read', 'delete']) {
  const kind = action === 'read' ? 'update' : 'delete'
  const operate = (page, line) => action === 'read' ? page.tap(line) : page.remove(line)

  test(`a merged line of 1000 notices uses 20 sequential ${action} batches and one final reconcile`, async () => {
    const table = notificationTable()
    table.seed(1000)
    const app = loadApp(table)
    await app.start()
    const page = notificationPage(app)
    const [line] = app.lines.notificationLines(app.notifications.value)
    for (let n = 1; n <= 20; n++) {
      table.during(kind, n, () => { app.runTimers() })
    }
    const from = table.log.length
    await operate(page, line)
    await table.idle()
    const writes = table.log.slice(from).filter(entry => entry.kind === kind)
    assert.equal(writes.length, 20, 'one request per notice escaped the page')
    assert.equal(table.peakWrites, 1, 'the group floods the native request queue')
    assert.equal(table.log.slice(from).some(entry => entry.kind === 'first-page'), false,
      'a partial batch triggered a snapshot')
    assert.deepEqual(writes.flatMap(entry => entry.ids), line.rows.map(row => row.id))
    for (const entry of writes) {
      assert.ok(entry.ids.length <= 50)
      assert.ok(entry.filters.some(([key, value]) => key === 'user_id' && value === ME))
      if (action === 'read') assert.ok(entry.filters.some(([key, value]) => key === 'is_read' && value === false))
    }
    assert.deepEqual(app.pendingTimers(), [0])
    const after = table.log.length
    app.runTimers()
    await table.idle()
    assert.deepEqual(reads(table, after), ['newest'])
    assert.deepEqual(app.pendingTimers(), [])
    assert.equal(app.unreadNotifCount.value, 0)
    assert.deepEqual(app.ids(), table.expectedList())
    assert.deepEqual(page.errors, [])
  })

  test(`a merged ${action} failure retains failed and unattempted rows and reports partial completion`, async () => {
    const table = notificationTable()
    table.seed(300)
    const app = loadApp(table)
    await app.start()
    const page = notificationPage(app)
    const [line] = app.lines.notificationLines(app.notifications.value)
    table.refusals.set(`${kind}:3`, { code: '42501', message: 'request refused' })
    await operate(page, line)
    await table.idle()
    assert.equal(table.count(kind), 3, 'the operation did not stop at the failed chunk')
    assert.equal(table.peakWrites, 1)
    assert.deepEqual(page.errors, ['mutation_failed'], 'partial completion was silently reported as success')
    const remaining = app.notifications.value.filter(row => !row.is_read).map(row => row.id)
    assert.deepEqual(remaining, line.rows.slice(100).map(row => row.id))
    assert.deepEqual(app.pendingTimers(), [0])
    app.runTimers()
    await table.idle()
    assert.equal(app.unreadNotifCount.value, 200)
    assert.deepEqual(app.ids(), table.expectedList())
    assert.deepEqual(app.pendingTimers(), [])
  })

  test(`an account switch during a merged ${action} stops the remaining chunks and all old UI work`, async () => {
    const table = notificationTable()
    table.seed(300)
    const app = loadApp(table)
    await app.start()
    const page = notificationPage(app)
    const [line] = app.lines.notificationLines(app.notifications.value)
    table.during(kind, 1, () => { app.signIn(OTHER) })
    await operate(page, line)
    await table.idle()
    assert.equal(table.count(kind), 1, 'old-account chunks continued after the identity changed')
    assert.deepEqual(app.ids(), [])
    assert.equal(app.unreadNotifCount.value, 0)
    assert.deepEqual(page.errors, [])
    assert.deepEqual(app.pendingTimers(), [])
  })

  test(`a paged snapshot continues through a merged ${action} without reviving any of its 1000 rows`, async () => {
    const table = notificationTable()
    table.seed(1200)
    const app = loadApp(table)
    await app.start()
    const page = notificationPage(app)
    const [line] = app.lines.notificationLines(app.notifications.value)
    table.rows.find(row => row.id === id(1)).is_read = true
    let release, started
    const held = new Promise(resolve => { release = resolve })
    const entered = new Promise(resolve => { started = resolve })
    table.during('unread-page', table.count('unread-page') + 2, async () => { started(); await held })
    const reading = app.fetchNotifications()
    await entered
    await operate(page, line)
    release()
    assert.equal(await reading, true, 'the batch discarded the in-flight pages')
    // The action-sheet callback starts the delete but does not return its
    // promise. Let its sequential writes settle before firing their repair.
    await table.idle()
    app.runTimers()
    await table.idle()
    assert.deepEqual(app.ids(), table.expectedList())
    assert.equal(app.unreadNotifCount.value, 199)
    assert.equal(app.notifications.value.some(row => line.rows.some(old => old.id === row.id) && !row.is_read), false)
  })

  test(`600 unread: a merged ${action} during page two keeps the cursor and the listener reconcile succeeds`, async () => {
    const table = notificationTable()
    table.seed(601)
    for (const row of table.rows) {
      const inGroup = row.id >= id(202) && row.id <= id(401)
      row.body = `followed_post_reply:${inGroup ? TOPIC : OTHER}`
    }
    const app = loadApp(table)
    await app.start()
    // One read elsewhere leaves 600 unread and makes the cached older rows need a scan.
    table.rows.find(row => row.id === id(1)).is_read = true
    const line = app.lines.notificationLines(app.notifications.value)
      .find(line => line.head.body === `followed_post_reply:${TOPIC}`)
    assert.equal(line.rows.length, 200)
    const page = heldResponse(), write = heldResponse()
    table.during('unread-page', table.count('unread-page') + 2, page.respond)
    table.during(kind, 1, write.respond)
    const from = table.log.length
    const flight = app.transport.onReady()
    let settled = false
    const outcome = flight.then(
      () => { settled = true; return null },
      error => { settled = true; return error },
    )
    await page.requested
    const ids = line.rows.map(row => row.id)
    const mutation = action === 'read' ? app.markReadMany(ids) : app.deleteNotifications(ids)
    await write.requested
    assert.equal(app.transport.onReady(), flight, 'a second readiness check did not join the paging flight')
    page.release()
    // Dispatch the released promise replies while the write remains explicitly held.
    await new Promise(resolve => setImmediate(resolve))
    const settledDuringWrite = settled
    const readsDuringWrite = reads(table, from).filter(kind => kind !== 'update' && kind !== 'delete')
    write.release()
    await mutation
    assert.ifError(await outcome)
    assert.equal(settledDuringWrite, false, 'paging settled before the whole batch')
    assert.deepEqual(readsDuringWrite, ['newest', 'older', 'older'])
    assert.deepEqual(app.ids(), table.expectedList())
    assert.equal(app.unreadNotifCount.value, 400)
    assert.equal(table.count(kind), 4)
    assert.equal(table.peakWrites, 1)
    const older = table.log.slice(from).filter(entry => entry.kind === 'unread-page')
    assert.equal(older.length, 3)
    assert.equal(new Set(older.map(entry => entry.or)).size, 3, 'an older page was read twice')
    assert.equal(table.log.slice(from).filter(entry => entry.kind === 'first-page').length, 2)
    assert.equal(table.log.slice(from).filter(entry => entry.kind === 'count').length, 2)

    // The batch asks for one later repair; it reuses the older rows already obtained.
    assert.deepEqual(app.pendingTimers(), [0])
    const after = table.log.length
    app.runTimers()
    await table.idle()
    assert.deepEqual(reads(table, after), ['newest'])
    assert.deepEqual(app.pendingTimers(), [], 'notification_reconcile_failed left a retry behind')
  })

  test(`a 12-chunk ${action} holds an already-started head read without spending its three-restart budget`, async () => {
    const table = notificationTable()
    table.seed(600)
    const app = loadApp(table)
    await app.start()
    const head = heldResponse()
    table.during('first-page', table.count('first-page') + 1, head.respond)
    const chunks = Array.from({ length: 12 }, () => heldResponse())
    chunks.forEach((chunk, index) => table.during(kind, index + 1, chunk.respond))
    const from = table.log.length
    let settled = false
    const outcome = app.transport.onReady().then(
      () => { settled = true; return null },
      error => { settled = true; return error },
    )
    await head.requested
    const ids = app.ids()
    const mutation = action === 'read' ? app.markReadMany(ids) : app.deleteNotifications(ids)
    await chunks[0].requested
    chunks[0].release()
    await chunks[1].requested
    head.release()
    let settledDuringWrite = false
    let partialHeads = 0
    for (const chunk of chunks.slice(1)) {
      await chunk.requested
      await new Promise(resolve => setImmediate(resolve))
      settledDuringWrite ||= settled
      partialHeads = Math.max(partialHeads,
        table.log.slice(from).filter(entry => entry.kind === 'first-page').length)
      chunk.release()
    }
    await mutation
    assert.ifError(await outcome)
    assert.equal(settledDuringWrite, false, 'a partial batch settled the snapshot')
    assert.equal(partialHeads, 1, 'acknowledged chunks made the head restart')
    assert.equal(table.count(kind), 12)
    assert.equal(table.peakWrites, 1)
    assert.deepEqual(reads(table, from).filter(kind => kind !== 'update' && kind !== 'delete'), ['newest', 'newest'])
    assert.deepEqual(app.ids(), table.expectedList())
    assert.equal(app.unreadNotifCount.value, 0)
    assert.deepEqual(app.pendingTimers(), [0])
    app.runTimers()
    await table.idle()
    assert.deepEqual(app.pendingTimers(), [])
  })
}

test('a toast single-row read during paging keeps the cursor and the listener reconcile succeeds', async () => {
  const table = notificationTable()
  table.seed(601)
  const app = loadApp(table)
  await app.start()
  const row = table.rows.find(row => row.id === id(300))
  // Deliver the real toast and use its callback, rather than the unused list API.
  await app.transport.onNew({ ...row })
  assert.equal(app.toasts.length, 1)
  assert.equal(typeof app.toasts[0].onTap, 'function')
  table.rows.find(row => row.id === id(1)).is_read = true

  const page = heldResponse(), write = heldResponse()
  table.during('unread-page', table.count('unread-page') + 2, page.respond)
  table.during('update', 1, write.respond)
  const from = table.log.length
  const flight = app.transport.onReady()
  const outcome = flight.then(() => null, error => error)
  await page.requested
  // The delivery's queued check joins this read; the toast write then asks for
  // one later check of its own.
  app.runTimers()
  assert.equal(app.transport.onReady(), flight)
  app.toasts[0].onTap()
  await write.requested
  write.release()
  // Dispatch the released write reply while the older page remains held.
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(app.notifications.value.find(notice => notice.id === row.id).is_read, true)
  page.release()
  assert.ifError(await outcome)

  assert.equal(table.count('update'), 1)
  const mutation = table.log.find(entry => entry.kind === 'update')
  assert.deepEqual(mutation.filters, [['id', row.id], ['user_id', ME]])
  assert.deepEqual(app.ids(), table.expectedList())
  assert.equal(app.unreadNotifCount.value, 599)
  assert.equal(app.ids().includes(row.id), false)
  const older = table.log.slice(from).filter(entry => entry.kind === 'unread-page')
  assert.equal(older.length, 3)
  assert.equal(new Set(older.map(entry => entry.or)).size, 3, 'the toast made an older page be read twice')
  assert.equal(table.log.slice(from).filter(entry => entry.kind === 'first-page').length, 2)
  assert.equal(table.log.slice(from).filter(entry => entry.kind === 'count').length, 2)
  assert.deepEqual(app.pendingTimers(), [0])
  const after = table.log.length
  app.runTimers()
  await table.idle()
  assert.deepEqual(reads(table, after), ['newest'])
  assert.deepEqual(app.pendingTimers(), [], 'the single-row read left a reconcile retry')
})

test('51 unread replies in one watched topic are one line that opens at the earliest, and reading it clears the badge for good', async () => {
  const table = notificationTable()
  table.seed(51)
  let app = loadApp(table)
  app.signIn()
  assert.equal(await app.fetchNotifications(), true)

  const lines = app.lines.notificationLines(app.notifications.value)
  assert.deepEqual(lines.map(line => line.rows.length), [51], 'the line does not stand for every unread reply')
  assert.equal(app.unreadNotifCount.value, 51)
  assert.equal(
    app.lines.notificationLineDestination(lines[0]).url,
    `/pages/post/index?id=${TOPIC}&reply_at=${encodeURIComponent(at(1))}`,
    'the line does not open at the earliest unread reply',
  )

  // What tapping the line does: every notice it stands for is read.
  await app.markReadMany(lines[0].rows.map(row => row.id))
  assert.equal(table.rows.filter(row => !row.is_read).length, 0, 'an unread notice is left that no line could reach')

  app = loadApp(table)
  app.signIn()
  assert.equal(await app.fetchNotifications(), true)
  assert.equal(app.unreadNotifCount.value, 0)
  assert.equal(app.notifications.value.some(row => !row.is_read), false)
})

test('when every unread notice is on the first page the read costs what it always did', async () => {
  for (const [total, unread] of [[0, 0], [12, 12], [50, 50], [120, 7], [120, 0]]) {
    const table = notificationTable()
    table.seed(total, { is_read: true })
    for (const row of table.rows.slice(total - unread)) row.is_read = false
    const app = loadApp(table)
    app.signIn()
    assert.equal(await app.fetchNotifications(), true)
    assert.equal(await app.fetchNotifications(), true)

    assert.deepEqual(reads(table), ['newest', 'newest'], `${unread} unread of ${total}`)
    const page = table.log.find(entry => entry.kind === 'first-page')
    assert.deepEqual(
      { filters: page.filters, orders: page.orders, limit: page.limit, or: page.or },
      { filters: [['user_id', ME]], orders: [['created_at', false], ['id', false]], limit: FIRST_PAGE, or: null },
    )
    assert.deepEqual(app.ids(), table.expectedList())
    assert.equal(app.unreadNotifCount.value, unread)
  }
})

test('older unread notices are read a page at a time, each page starting after the last row of the one before', async () => {
  const table = notificationTable()
  table.seed(451)
  const app = loadApp(table)
  app.signIn()
  assert.equal(await app.fetchNotifications(), true)

  assert.deepEqual(app.ids(), table.expectedList())
  assert.equal(new Set(app.ids()).size, 451, 'a notice is in the list twice')
  assert.equal(app.unreadNotifCount.value, 451)
  const pages = unreadPages(table)
  assert.deepEqual(reads(table), ['newest', 'older', 'older', 'older'])
  const unreadNewestFirst = table.rows.filter(row => !row.is_read).sort(newestFirst)
  pages.forEach((page, index) => {
    assert.deepEqual(page.filters, [['user_id', ME], ['is_read', false]])
    assert.deepEqual(page.orders, [['created_at', false], ['id', false]])
    assert.equal(page.limit, 200)
    const last = unreadNewestFirst[index * 200 - 1]
    assert.equal(page.or, index === 0
      ? null
      : `created_at.lt.${last.created_at},and(created_at.eq.${last.created_at},id.lt.${last.id})`)
  })
})

test('a server that returns shorter pages than asked for is read to the end all the same', async () => {
  const table = notificationTable()
  table.maxRows = 120
  table.seed(451)
  const app = loadApp(table)
  app.signIn()
  assert.equal(await app.fetchNotifications(), true)
  assert.deepEqual(app.ids(), table.expectedList())
  assert.equal(app.unreadNotifCount.value, 451)
  assert.equal(new Set(unreadPages(table).map(page => page.or)).size, unreadPages(table).length, 'a page was read twice')
})

test('when a page of older unread notices cannot be read, the list stays as it was', async (t) => {
  for (const failing of [1, 2, 3]) {
    await t.test(`unread page ${failing} fails`, async () => {
      const table = notificationTable()
      table.seed(10)
      const app = loadApp(table)
      app.signIn()
      assert.equal(await app.fetchNotifications(), true)
      const before = app.ids()
      assert.equal(before.length, 10)

      for (let n = 11; n <= 451; n += 1) table.rows.push(notice(n))
      table.during('unread-page', failing, () => ({
        data: null, error: { code: '57014', message: 'canceling statement due to statement timeout' },
      }))
      await assert.rejects(app.fetchNotifications(), error => error.code === '57014')
      assert.deepEqual(app.ids(), before, 'part of a list was put in place of the old one')
      assert.equal(app.unreadNotifCount.value, 10)

      // The next read is whole.
      assert.equal(await app.fetchNotifications(), true)
      assert.deepEqual(app.ids(), table.expectedList())
      assert.equal(app.unreadNotifCount.value, 451)
    })
  }
})

test('600 unread and three live notices during the read: nothing starts over, and the list and the badge agree', async () => {
  const table = notificationTable()
  const app = loadApp(table)
  await app.start()
  assert.deepEqual(app.ids(), [])
  table.seed(600)

  // One notice is committed and delivered while each of the three older pages is in flight. The
  // listener's own timer fires in the middle as well, as it would in a browser.
  for (const page of [1, 2, 3]) {
    table.during('unread-page', page, async () => {
      await app.live(600 + page)
      app.runTimers()
    })
  }
  const from = table.log.length
  // The subscription is ready: this is the reconcile that throws notification_reconcile_failed
  // when a read does not apply.
  await assert.doesNotReject(Promise.resolve(app.transport.onReady()))

  assert.deepEqual(app.ids(), table.expectedList())
  assert.equal(app.notifications.value.length, 603)
  assert.equal(new Set(app.ids()).size, 603, 'a notice is in the list twice')
  assert.equal(app.unreadNotifCount.value, 603)
  assert.equal(app.notifications.value.filter(row => !row.is_read).length, app.unreadNotifCount.value)
  // Only what the three arrivals can have changed is read again: the newest page and the count.
  assert.deepEqual(reads(table, from), ['newest', 'older', 'older', 'older', 'newest'])
  assert.equal(new Set(unreadPages(table).map(page => page.or)).size, 3, 'an older page was read twice')

  // The three arrivals asked for a reconcile each; they are one, and it has nothing older to read.
  const afterRead = table.log.length
  assert.deepEqual(app.pendingTimers(), [0])
  app.runTimers()
  await table.idle()
  assert.deepEqual(reads(table, afterRead), ['newest'])
  assert.deepEqual(app.pendingTimers(), [], 'a failed reconcile left a retry behind')
  assert.deepEqual(app.ids(), table.expectedList())
  assert.equal(app.unreadNotifCount.value, 603)
  assert.equal(app.toasts.length, 3)
})

test('a notice that arrives after the list is loaded keeps every unread notice in it', async () => {
  const table = notificationTable()
  const app = loadApp(table)
  await app.start()
  table.seed(600)
  await app.transport.onReady()
  assert.equal(app.notifications.value.length, 600)

  const from = table.log.length
  await app.live(601)
  assert.equal(app.notifications.value.length, 601, 'an arrival pushed unread notices out of the list')
  assert.equal(app.ids()[0], id(601))
  assert.equal(app.unreadNotifCount.value, 601)

  app.runTimers()
  await table.idle()
  assert.deepEqual(reads(table, from), ['newest'], 'one arrival made the whole list be read again')
  assert.deepEqual(app.ids(), table.expectedList())
  assert.equal(app.unreadNotifCount.value, 601)
})

test('an arrival still drops a read notice off the end of a full first page', async () => {
  const table = notificationTable()
  table.seed(50, { is_read: true })
  const app = loadApp(table)
  await app.start()
  assert.equal(app.notifications.value.length, 50)
  await app.live(51)
  assert.deepEqual(app.ids(), table.expectedList())
  assert.equal(app.notifications.value.length, 50)
})

test('a later read takes only the first page while the older notices in hand still add up', async () => {
  const table = notificationTable()
  table.seed(600)
  const app = loadApp(table)
  app.signIn()
  assert.equal(await app.fetchNotifications(), true)
  assert.equal(unreadPages(table).length, 3)

  let from = table.log.length
  assert.equal(await app.fetchNotifications(), true)
  assert.deepEqual(reads(table, from), ['newest'])
  assert.deepEqual(app.ids(), table.expectedList())

  // Read on another device: nothing here was told, but the count no longer adds up.
  for (const n of [10, 11, 300, 301, 302]) table.rows.find(row => row.id === id(n)).is_read = true
  from = table.log.length
  assert.equal(await app.fetchNotifications(), true)
  assert.deepEqual(reads(table, from), ['newest', 'older', 'older', 'older'])
  assert.deepEqual(app.ids(), table.expectedList())
  assert.equal(app.unreadNotifCount.value, 595)

  // Deleted on another device, the same.
  table.rows = table.rows.filter(row => row.id !== id(20))
  assert.equal(await app.fetchNotifications(), true)
  assert.deepEqual(app.ids(), table.expectedList())
  assert.equal(app.unreadNotifCount.value, 594)
})

test('a notice read while older pages are in flight is not brought back as unread', async () => {
  const table = notificationTable()
  table.seed(451)
  const app = loadApp(table)
  app.signIn()
  // id(300) came back unread on the first older page; it is read here while the second is in flight.
  table.during('unread-page', 2, async () => { await app.markReadMany([id(300)]) })
  assert.equal(await app.fetchNotifications(), true)

  assert.deepEqual(app.ids(), table.expectedList())
  assert.equal(app.ids().includes(id(300)), false)
  assert.equal(app.unreadNotifCount.value, 450)
  assert.equal(app.notifications.value.filter(row => !row.is_read).length, 450)
  assert.equal(table.count('first-page'), 2, 'the newest page and the count are what a read changes')
  assert.equal(new Set(unreadPages(table).map(page => page.or)).size, unreadPages(table).length, 'an older page was read twice')
})

test('a notice deleted while older pages are in flight does not come back', async () => {
  const table = notificationTable()
  table.seed(451)
  const app = loadApp(table)
  app.signIn()
  table.during('unread-page', 2, async () => { await app.deleteNotifications([id(300)]) })
  assert.equal(await app.fetchNotifications(), true)

  assert.deepEqual(app.ids(), table.expectedList())
  assert.equal(app.ids().includes(id(300)), false)
  assert.equal(app.unreadNotifCount.value, 450)
})

test('"mark all read" while older pages are in flight leaves nothing unread behind', async () => {
  const table = notificationTable()
  table.seed(451)
  const app = loadApp(table)
  app.signIn()
  let marking
  table.during('unread-page', 2, () => { marking = app.markAllRead() })
  await app.fetchNotifications()
  await marking
  await table.idle()

  assert.equal(table.rows.some(row => !row.is_read), false)
  assert.equal(app.unreadNotifCount.value, 0)
  assert.deepEqual(app.ids(), table.expectedList())
  assert.equal(app.notifications.value.some(row => !row.is_read), false)
})

test('switching account while older pages are being read applies nothing and reads no further', async () => {
  const table = notificationTable()
  table.seed(451)
  for (let n = 1; n <= 3; n += 1) table.rows.push(notice(900 + n, { user_id: OTHER }))
  const app = loadApp(table)
  app.signIn()
  table.during('unread-page', 2, () => { app.signIn(OTHER) })
  assert.equal(await app.fetchNotifications(), false)

  assert.deepEqual(app.ids(), [], 'the first account\'s notices reached the second account\'s list')
  assert.equal(app.unreadNotifCount.value, 0)
  assert.equal(unreadPages(table).length, 2)

  assert.equal(await app.fetchNotifications(), true)
  assert.deepEqual(app.ids(), table.expectedList(OTHER))
  assert.equal(app.notifications.value.every(row => row.user_id === OTHER), true)
  assert.equal(app.unreadNotifCount.value, 3)
})

test('past 1000 rows the list stops growing, the badge stays exact, and "mark all read" still clears everything', async () => {
  const table = notificationTable()
  table.seed(1200)
  const app = loadApp(table)
  app.signIn()
  assert.equal(await app.fetchNotifications(), true)
  assert.equal(app.notifications.value.length, LIST_CAP)
  assert.deepEqual(app.ids(), table.expectedList())
  assert.equal(app.unreadNotifCount.value, 1200)
  assert.equal(unreadPages(table).length, 5)

  // A list that is full is not read again just because the count is larger than it can hold.
  const from = table.log.length
  assert.equal(await app.fetchNotifications(), true)
  assert.deepEqual(reads(table, from), ['newest'])

  await app.markAllRead()
  assert.equal(table.count('update'), 1)
  assert.equal(table.rows.some(row => !row.is_read), false, 'notices beyond the list were left unread')
  assert.equal(app.unreadNotifCount.value, 0)
  assert.deepEqual(app.ids(), table.expectedList())
  assert.equal(app.notifications.value.length, FIRST_PAGE)
})

test('a full list stays exact through an arrival, a read made elsewhere, and reads made here', async () => {
  const table = notificationTable()
  const app = loadApp(table)
  await app.start()
  table.seed(1200)
  await app.transport.onReady()
  assert.equal(app.notifications.value.length, LIST_CAP)

  // An arrival pushes the oldest row out of the full list; the read that follows is the first page only.
  let from = table.log.length
  await app.live(1201)
  app.runTimers()
  await table.idle()
  assert.deepEqual(reads(table, from), ['newest'])
  assert.deepEqual(app.ids(), table.expectedList())
  assert.equal(app.unreadNotifCount.value, 1201)

  // A listed notice read on another device: nothing here was told, but the count gives it away.
  table.rows.find(row => row.id === id(700)).is_read = true
  assert.equal(await app.fetchNotifications(), true)
  assert.deepEqual(app.ids(), table.expectedList())
  assert.equal(app.unreadNotifCount.value, 1200)

  // Reading here makes room, and the list takes in the unread notices it could not hold before.
  await app.markReadMany(app.notifications.value.slice(100, 130).map(row => row.id))
  app.runTimers()
  await table.idle()
  assert.equal(await app.fetchNotifications(), true)
  assert.equal(app.notifications.value.length, LIST_CAP)
  assert.deepEqual(app.ids(), table.expectedList())
  assert.equal(app.unreadNotifCount.value, 1170)
})

/*
 * D-70 item 13: one read at a time for an account. A call made while a read is in flight waits for
 * that read, which reads the newest page and the count once more before its list goes in; the older
 * pages it already has are kept.
 */
const tick = () => new Promise(resolvePromise => setImmediate(resolvePromise))
const outcome = promise => Promise.resolve(promise).then(value => ({ value }), error => ({ error }))

for (const [where, kind, n, order] of [
  ['the first page', 'first-page', 1, ['page', 'subscription']],
  ['the second older page', 'unread-page', 2, ['subscription', 'page']],
]) {
  test(`cold start with 600 unread: the start, the page and the subscription overlapping on ${where} read each older page once and never show an empty list`, async () => {
    const table = notificationTable()
    table.seed(600)
    table.slow = true
    const app = loadApp(table)
    let page, ready
    table.during(kind, n, async () => {
      for (const caller of order) {
        if (caller === 'page') page.show()
        else ready = outcome(app.transport.onReady())
        await tick()
      }
    })
    const started = app.start()
    page = app.openNotificationsPage()
    await started

    assert.deepEqual(await ready, { value: undefined }, 'the subscription reconcile failed')
    assert.deepEqual(page.views.filter(view => !view.loading && !view.loadError && view.rows === 0), [],
      'the page said there were no notifications while they were still being read')
    assert.equal(page.loading.value, false)
    assert.equal(page.loadError.value, false)
    assert.deepEqual(app.ids(), table.expectedList())
    assert.equal(app.unreadNotifCount.value, 600)
    assert.equal(unreadPages(table).length, 3, 'an older page was read more than once')
    assert.equal(new Set(unreadPages(table).map(entry => entry.or)).size, 3)
  })
}

test('a read goes on for the callers waiting on it when the one that started it is no longer current', async () => {
  const table = notificationTable()
  table.seed(600)
  const app = loadApp(table)
  app.signIn()
  let firstCurrent = true
  let second
  table.during('unread-page', 1, async () => { second = outcome(app.fetchNotifications()); await tick() })
  table.during('unread-page', 2, () => { firstCurrent = false })

  assert.deepEqual(await outcome(app.fetchNotifications(() => firstCurrent)), { value: false })
  assert.deepEqual(await second, { value: true })
  assert.deepEqual(app.ids(), table.expectedList())
  assert.equal(app.unreadNotifCount.value, 600)
  assert.equal(unreadPages(table).length, 3, 'the read started over for the second caller')
})

test('a failed read fails every caller waiting on it, and the next call reads again', async () => {
  const table = notificationTable()
  table.seed(600)
  const app = loadApp(table)
  app.signIn()
  let second
  table.during('first-page', 1, async () => { second = outcome(app.fetchNotifications()); await tick() })
  table.during('unread-page', 1, () => ({
    data: null, error: { code: '57014', message: 'canceling statement due to statement timeout' },
  }))

  const first = await outcome(app.fetchNotifications())
  assert.equal(first.error?.code, '57014', 'the caller that started the read was not told it failed')
  assert.equal((await second).error?.code, '57014', 'a caller waiting on the read was not told it failed')
  assert.deepEqual(app.ids(), [])
  assert.equal(await app.fetchNotifications(), true)
  assert.deepEqual(app.ids(), table.expectedList())
  assert.equal(app.unreadNotifCount.value, 600)
})

test('switching account during a read applies nothing of the old account, and the new account reads without waiting for it', async () => {
  const table = notificationTable()
  table.seed(451)
  for (let n = 1; n <= 3; n += 1) table.rows.push(notice(900 + n, { user_id: OTHER }))
  const app = loadApp(table)
  app.signIn()
  const held = heldResponse()
  let joined
  table.during('unread-page', 1, async () => { joined = outcome(app.fetchNotifications()); await tick() })
  table.during('unread-page', 2, held.respond)
  const first = outcome(app.fetchNotifications())
  await held.requested

  app.signIn(OTHER)
  assert.equal(await app.fetchNotifications(), true, 'the new account waited for the old account\'s read')
  assert.deepEqual(app.ids(), table.expectedList(OTHER))
  held.release()
  assert.deepEqual(await first, { value: false })
  assert.deepEqual(await joined, { value: false })
  assert.deepEqual(app.ids(), table.expectedList(OTHER), 'the old account\'s read was put in place')
  assert.equal(app.unreadNotifCount.value, 3)
})

test('"mark all read" during a read two callers share leaves every notice read and the badge at zero', async () => {
  const table = notificationTable()
  table.seed(451)
  const app = loadApp(table)
  app.signIn()
  let second, marking
  table.during('first-page', 1, async () => { second = outcome(app.fetchNotifications()); await tick() })
  table.during('unread-page', 2, () => { marking = app.markAllRead() })

  assert.deepEqual(await outcome(app.fetchNotifications()), { value: true })
  assert.deepEqual(await second, { value: true })
  await marking
  await table.idle()
  assert.equal(table.rows.some(row => !row.is_read), false)
  assert.equal(app.unreadNotifCount.value, 0)
  assert.deepEqual(app.ids(), table.expectedList())
  assert.equal(app.notifications.value.some(row => !row.is_read), false)
})

/*
 * D-70 item 13: reading or deleting notices the list already knows tells the app nothing about the
 * notices that arrive afterwards, so those are shown as they come. Only "mark all read" covers rows
 * the app has not seen, and only after it does a live notice need a point read first.
 */
for (const action of ['read', 'delete']) {
  test(`after one known notice is ${action === 'read' ? 'read' : 'deleted'} from the list, the next live notice is shown without a point read`, async () => {
    const table = notificationTable()
    table.seed(10, { type: 'price_drop', body: '$25.00' })
    const app = loadApp(table)
    await app.start()
    const page = notificationPage(app)
    const [line] = app.lines.notificationLines(app.notifications.value)
    assert.equal(line.rows.length, 1)
    await (action === 'read' ? page.tap(line) : page.remove(line))
    await table.idle()
    app.runTimers()
    await table.idle()

    const from = table.log.length
    const toasts = app.toasts.length
    await app.live(11, { type: 'price_drop', body: '$25.00' })
    await table.idle()
    assert.deepEqual(table.kinds(from).filter(kind => kind === 'point-read'), [],
      'a notice the list knew made every later live notice wait for a point read')
    assert.equal(app.toasts.length, toasts + 1)
    assert.equal(app.ids()[0], id(11))
    assert.equal(app.unreadNotifCount.value, 10)
  })
}

test('after "mark all read" a live notice is still checked with a point read before it is shown', async () => {
  const table = notificationTable()
  table.seed(10, { type: 'price_drop', body: '$25.00' })
  const app = loadApp(table)
  await app.start()
  await app.markAllRead()
  await table.idle()

  const from = table.log.length
  const toasts = app.toasts.length
  await app.live(11, { type: 'price_drop', body: '$25.00' })
  await table.idle()
  assert.deepEqual(table.kinds(from).filter(kind => kind === 'point-read'), ['point-read'])
  assert.equal(app.toasts.length, toasts + 1)
  assert.equal(app.ids()[0], id(11))
  assert.equal(app.unreadNotifCount.value, 1)
})

/*
 * D-70 item 13: the notifications page looks up titles and names for the whole list when it is
 * entered or retried, and after that only for the topics and replies it has not looked up yet.
 */
test('600 notices in 300 topics: an arrival looks up only what is new, and entering the page again looks up the whole list', async () => {
  const table = notificationTable()
  table.seed(600)
  const topic = n => `44444444-4444-4444-8444-${String(n).padStart(12, '0')}`
  table.rows.forEach((row, index) => {
    row.body = `${index % 2 ? 'comment_reply' : 'followed_post_reply'}:${topic(Math.floor(index / 2) + 1)}`
  })
  const app = loadApp(table)
  await app.start()
  const page = app.openNotificationsPage()
  const settle = async () => { await table.idle(); page.flush(); await table.idle() }
  const asked = (from) => {
    const made = app.lookups.slice(from)
    const names = made.filter(q => q.table === 'post_comments')
    return {
      topics: made.filter(q => q.table === 'posts').flatMap(q => q.in.id),
      replies: names.flatMap(q => q.in.post_id),
      ats: names.flatMap(q => q.in.created_at),
    }
  }

  page.show()
  await settle()
  let lookedUp = asked(0)
  assert.equal(lookedUp.topics.length, 300)
  assert.equal(new Set(lookedUp.topics).size, 300)
  assert.equal(new Set(lookedUp.replies).size, 300)

  let from = app.lookups.length
  await app.live(601, { body: `comment_reply:${topic(301)}` })
  await settle()
  assert.deepEqual(asked(from), { topics: [topic(301)], replies: [topic(301)], ats: [at(601)] },
    'one arrival looked up the titles and names of the whole list again')
  assert.equal(page.replyContext.value.titles.get(topic(301)), 'Topic 301')
  assert.equal(page.replyContext.value.titles.get(topic(1)), 'Topic 001')

  from = app.lookups.length
  await app.live(602, { body: `comment_reply:${topic(5)}` })
  await settle()
  // D-71 item 13 g: the arrival asks about its own topic again, and about nothing else.
  assert.deepEqual(asked(from), { topics: [topic(5)], replies: [topic(5)], ats: [at(602)] },
    'an arrival in a topic already looked up asked about more than its own topic and reply')
  assert.equal(page.replyContext.value.names.get(app.lines.replyNoticeKey(topic(5), at(602))), `Reader ${id(602)}`)

  page.hide()
  from = app.lookups.length
  page.show()
  await settle()
  lookedUp = asked(from)
  assert.equal(lookedUp.topics.length, 301, 'entering the page again did not look up the whole list')
  assert.equal(new Set(lookedUp.topics).size, 301)
  assert.equal(new Set(lookedUp.replies).size, 301)
})

/*
 * D-71 item 13 g: restarts are counted for each caller that joins a read, starting with the first
 * pass asked for after it joined, so a caller is not refused on restarts spent before it was there.
 */
test('a caller that joins a read which has already started over twice still gets its own restarts', async () => {
  const table = notificationTable()
  table.seed(10)
  const app = loadApp(table)
  let joined
  // A notice arrives while each of these first pages is in flight, so each of these passes starts over.
  table.during('first-page', 1, async () => { await app.live(101) })
  table.during('first-page', 2, async () => { await app.live(102) })
  table.during('first-page', 3, async () => {
    joined = outcome(app.fetchNotifications())
    await app.live(103)
  })
  table.during('first-page', 4, async () => { await app.live(104) })
  await app.start()

  assert.deepEqual(await joined, { value: true }, 'the caller was refused on restarts spent before it joined')
  assert.deepEqual(app.ids(), table.expectedList())
  assert.equal(app.unreadNotifCount.value, 14)
})

test('a caller that joins a read is still refused once the restarts counted for it are spent', async () => {
  const table = notificationTable()
  table.seed(10)
  const app = loadApp(table)
  let joined
  table.during('first-page', 1, async () => {
    joined = outcome(app.fetchNotifications())
    await app.live(101)
  })
  for (const n of [2, 3, 4, 5, 6]) table.during('first-page', n, async () => { await app.live(100 + n) })
  await app.start()

  assert.deepEqual(await joined, { value: false })
  // At most the pass it joined during and the three counted for it.
  assert.ok(table.count('first-page') <= 4, 'the read went on past the restarts counted for the caller')
})

/*
 * D-71 item 13 g: a notice the page has not looked up before asks about its topic even when the
 * topic was looked up earlier, so a topic renamed or deleted since does not keep its old title.
 */
const lookedUpTopic = n => `44444444-4444-4444-8444-${String(n).padStart(12, '0')}`

test('an arrival in a topic already looked up shows the title the topic has now, or none once it is gone', async () => {
  const table = notificationTable()
  table.seed(4)
  table.rows.forEach((row, index) => { row.body = `followed_post_reply:${lookedUpTopic(index % 2 + 1)}` })
  const app = loadApp(table)
  await app.start()
  const page = app.openNotificationsPage()
  const settle = async () => { await table.idle(); page.flush(); await table.idle() }
  const titles = () => page.replyContext.value.titles
  const askedSince = from => app.lookups.slice(from).map(q => [q.table, q.in.id])

  page.show()
  await settle()
  assert.deepEqual([titles().get(lookedUpTopic(1)), titles().get(lookedUpTopic(2))], ['Topic 001', 'Topic 002'])

  app.topics.set(lookedUpTopic(1), 'Renamed since')
  let from = app.lookups.length
  await app.live(5, { body: `followed_post_reply:${lookedUpTopic(1)}` })
  await settle()
  assert.deepEqual(askedSince(from), [['posts', [lookedUpTopic(1)]]],
    'the arrival has to ask about its own topic, and about no other')
  assert.deepEqual([titles().get(lookedUpTopic(1)), titles().get(lookedUpTopic(2))], ['Renamed since', 'Topic 002'])

  // A lookup that fails leaves the list as it was, and the same question is asked at the next change.
  app.topics.set(lookedUpTopic(1), null)
  app.refuseNextLookup.add('posts')
  await app.live(6, { body: `followed_post_reply:${lookedUpTopic(1)}` })
  await settle()
  assert.equal(titles().get(lookedUpTopic(1)), 'Renamed since')
  from = app.lookups.length
  await app.live(7, { type: 'price_drop', body: '$25.00' })
  await settle()
  assert.deepEqual(askedSince(from), [['posts', [lookedUpTopic(1)]]])
  assert.equal(titles().has(lookedUpTopic(1)), false, 'a topic that can no longer be read kept its old title')
  assert.equal(titles().get(lookedUpTopic(2)), 'Topic 002')
  const line = app.lines.notificationLines(app.notifications.value)
    .find(candidate => candidate.head.body === `followed_post_reply:${lookedUpTopic(1)}`)
  assert.equal(await app.lines.noticeTargetGone(line, page.replyContext.value), true)

  // An arrival that is about no topic asks for nothing.
  from = app.lookups.length
  await app.live(8, { type: 'price_drop', body: '$25.00' })
  await settle()
  assert.deepEqual(askedSince(from), [])
})

/*
 * D-71 item 13 g: the two ways a lookup on the notifications page can fail. A whole lookup that
 * fails is made whole again, and a name that could not be read is asked for again.
 */
test('a whole lookup that fails is made whole again at the next change to the list', async () => {
  const table = notificationTable()
  table.seed(6)
  table.rows.forEach((row, index) => { row.body = `followed_post_reply:${lookedUpTopic(index % 3 + 1)}` })
  const app = loadApp(table)
  await app.start()
  const page = app.openNotificationsPage()
  const settle = async () => { await table.idle(); page.flush(); await table.idle() }

  page.show()
  await settle()
  page.hide()
  app.topics.set(lookedUpTopic(1), 'Renamed while away')
  app.refuseNextLookup.add('posts')
  page.show()
  await settle()
  assert.equal(page.replyContext.value.titles.get(lookedUpTopic(1)), 'Topic 001',
    'a lookup that failed replaced what the list already had')

  const from = app.lookups.length
  await app.live(7, { type: 'price_drop', body: '$25.00' })
  await settle()
  assert.deepEqual(app.lookups.slice(from).flatMap(q => q.in.id).sort(), [1, 2, 3].map(lookedUpTopic),
    'after a whole lookup failed, the next one did not ask about the whole list')
  assert.equal(page.replyContext.value.titles.get(lookedUpTopic(1)), 'Renamed while away')
})

test('a name that could not be read is asked for again at the next change to the list', async () => {
  const table = notificationTable()
  table.seed(1, { body: `comment_reply:${lookedUpTopic(1)}` })
  const app = loadApp(table)
  await app.start()
  const page = app.openNotificationsPage()
  const settle = async () => { await table.idle(); page.flush(); await table.idle() }
  const reply = app.lines.replyNoticeKey(lookedUpTopic(1), at(1))

  app.refuseNextLookup.add('post_comments')
  page.show()
  await settle()
  assert.equal(page.replyContext.value.titles.get(lookedUpTopic(1)), 'Topic 001',
    'a name that could not be read cost the line its title')
  assert.equal(page.replyContext.value.names.has(reply), false)

  const from = app.lookups.length
  await app.live(2, { type: 'price_drop', body: '$25.00' })
  await settle()
  assert.deepEqual(app.lookups.slice(from).map(q => [q.table, q.in.post_id, q.in.created_at]),
    [['post_comments', [lookedUpTopic(1)], [at(1)]]], 'the name has to be asked for again, and nothing else')
  assert.equal(page.replyContext.value.names.get(reply), `Reader ${id(1)}`)
})
