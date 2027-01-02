import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import ts from 'typescript'

/*
 * D-71 W1: a topic's replies are read a page at a time, the newest page first, and the earlier
 * pages can be read too, on the topic page and in the reply sheet of the community list.
 *
 * Each page's own functions run here with the real usePlaza against a stand-in for the server that
 * keeps the replies of one topic and answers each read the way the server does: the rows before the
 * reply a request names, newest first, as many as it asks for. A test decides when a read is
 * answered, so what happens while one is on its way is not left to timing.
 */
const require = createRequire(import.meta.url)
const compiler = require('@vue/compiler-sfc')
const Vue = require('vue')
const source = path => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8')
const compile = input => ts.transpileModule(input, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 },
}).outputText
const run = (input, names, mocks = {}) => new Function(...Object.keys(mocks),
  `${compile(input).replace(/\bexport /g, '')}; return { ${names} }`)(...Object.values(mocks))
// What says whether a failed write may have been committed.
const mutation = run(source('api/mutationCommit.ts'),
  'mutationCommitState, mutationOutcomeError, isDefinitiveMutationRejection, shouldCompensateMutationFailure')

const PAGE = 100
const READER = 'reader'
const OTHER_READER = 'other-reader'
const AUTHOR = 'author'
const BLOCKED = 'blocked'
const TOPIC = 'topic-1'
const START = Date.parse('2026-12-01T00:00:00Z')
const id = n => `reply-${String(n).padStart(4, '0')}`
const numbered = replyId => Number(String(replyId).slice(-4))
const writtenAt = n => new Date(START + n * 1000).toISOString()
// Reply n of the topic, written n seconds in. `extra` names its author or the reply it hangs under.
const reply = (n, extra = {}) => ({
  id: id(n), post_id: TOPIC, user_id: AUTHOR, content: `Reply ${n}`, content_i18n: null, parent_comment_id: null,
  like_count: 0, created_at: writtenAt(n), ...extra,
  profile: { id: extra.user_id ?? AUTHOR, nickname: `${extra.user_id ?? AUTHOR}-${n}` },
})
// `changes` is what differs for single replies: { 200: { parent_comment_id: id(120) } }.
const thread = (count, changes = {}) => Array.from({ length: count }, (_, index) => reply(index + 1, changes[index + 1]))
const range = (from, to) => Array.from({ length: to - from + 1 }, (_, index) => from + index)
const bounded = { timeout: 8000 }

/*
 * The server: the replies of the topic, and every request made of it. A read is named 'newest',
 * 'before <n>', 'id <n>' or 'ids <n> <n>'. It is answered with what the server has when the request
 * arrives, however late a test lets the answer through.
 */
function replyServer(rows, { liked = [] } = {}) {
  const server = {
    rows: rows.map(row => ({ ...row })), reads: [], requests: [], writes: [], failOnce: new Set(),
    liked: new Set(liked.map(id)), loseNextWrite: false, removesThreads: false,
  }
  const gates = new Map()
  const steps = (request, name) => request.filter(step => step[0] === name)
  const equal = (request, column) => steps(request, 'eq').find(step => step[1] === column)?.[2]
  const fine = data => ({ data, error: null })
  const overTheWire = value => JSON.parse(JSON.stringify(value))

  async function replies(request) {
    if (steps(request, 'insert').length) {
      const written = steps(request, 'insert')[0][1]
      const n = Math.max(0, ...server.rows.map(row => numbered(row.id))) + 1
      const saved = reply(n, { user_id: written.user_id, content: written.content, parent_comment_id: written.parent_comment_id })
      server.rows.push(saved)
      server.writes.push(written)
      if (server.loseNextWrite) {
        // Saved, and the answer is lost on its way back.
        server.loseNextWrite = false
        throw new TypeError('Failed to fetch')
      }
      return fine(overTheWire(saved))
    }
    if (steps(request, 'delete').length) {
      const removed = equal(request, 'id')
      server.rows = server.rows.filter(row => row.id !== removed && !(server.removesThreads && row.parent_comment_id === removed))
      for (const row of server.rows) if (row.parent_comment_id === removed) row.parent_comment_id = null
      return fine(null)
    }
    const ofTopic = server.rows.filter(row => row.post_id === equal(request, 'post_id'))
    const one = equal(request, 'id')
    const several = steps(request, 'in').find(step => step[1] === 'id')?.[2]
    const before = /^created_at\.lt\.([^,]+),and\(created_at\.eq\.([^,]+),id\.lt\.([^)]+)\)$/.exec(steps(request, 'or')[0]?.[1] ?? '')
    const read = one ? `id ${numbered(one)}` : several ? `ids ${several.map(numbered).join(' ')}`
      : before ? `before ${numbered(before[3])}` : 'newest'
    server.reads.push(read)
    let answer
    if (one) answer = ofTopic.find(row => row.id === one) ?? null
    else if (several) answer = ofTopic.filter(row => several.includes(row.id))
    else {
      const earlier = before
        ? ofTopic.filter(row => row.created_at < before[1] || (row.created_at === before[1] && row.id < before[3]))
        : ofTopic
      const newestFirst = [...earlier].sort((a, b) => (
        a.created_at === b.created_at ? (a.id < b.id ? 1 : -1) : a.created_at < b.created_at ? 1 : -1))
      answer = newestFirst.slice(0, steps(request, 'limit')[0]?.[1] ?? newestFirst.length)
    }
    answer = overTheWire(answer)
    const gate = gates.get(read)
    if (gate) {
      gate.noteAsked()
      await gate.released
    }
    if (server.failOnce.delete(read)) return { data: null, error: { code: '57014', message: 'canceling statement due to statement timeout' } }
    return fine(answer)
  }
  async function answer(table, request) {
    server.requests.push({ table, request })
    if (table === 'post_comments') return replies(request)
    if (table === 'post_comment_likes') {
      const asked = steps(request, 'in')[0]?.[2] ?? []
      return fine(asked.filter(commentId => server.liked.has(commentId)).map(comment_id => ({ comment_id })))
    }
    if (table === 'posts') return fine(server.topic())
    return fine(null)
  }
  server.topic = () => ({
    id: TOPIC, user_id: AUTHOR, title: 'A topic', content: 'Body', comment_count: server.rows.length, locked_at: null, post_items: [],
  })
  server.supabase = {
    from(table) {
      const request = []
      const chain = new Proxy({}, {
        get: (_, name) => name === 'then'
          ? (resolve, reject) => answer(table, request).then(resolve, reject)
          : (...args) => { request.push([name, ...args]); return chain },
      })
      return chain
    },
  }
  // Every read named so waits. `asked` settles when the page first makes one; `release` answers them all.
  server.hold = read => {
    let noteAsked, release
    const asked = new Promise(resolve => { noteAsked = resolve })
    gates.set(read, { noteAsked, released: new Promise(resolve => { release = resolve }) })
    return { asked, release: () => { gates.delete(read); release() } }
  }
  // The requests made of one table, as the page chained them.
  server.asked = table => server.requests.filter(made => made.table === table).map(made => made.request)
  return server
}

// Everything usePlaza.ts exports, as shipped: what usePlaza() returns and the functions beside it.
function plaza(supabase, currentUser, account) {
  const mocks = {
    ref: Vue.ref, shallowRef: Vue.shallowRef, useSupabase: () => ({ supabase }), useAuth: () => ({ currentUser }),
    useI18n: () => ({ t: key => key, lang: Vue.ref('en') }),
    onAccountTransition: () => {}, sanitizePostResources: post => post, ...mutation, ...account,
    // The checks a reply goes through before it is written: each lets it pass.
    checkContent: () => ({ ok: true }), isLocalDuplicate: () => false, clearLocalDuplicate() {}, assertWritesAllowed() {},
    remoteModerate: async () => ({ flagged: false, categories: [] }), mpTextGate: async () => {},
  }
  const input = source('composables/usePlaza.ts').replace(/^import[\s\S]*?from ['"][^'"]+['"]\n/gm, '')
  const beside = [...input.matchAll(/^export (?:async )?function (\w+)/gm)].map(match => match[1])
    .filter(name => name !== 'usePlaza')
  return run(input, `...usePlaza(), ${beside.join(', ')}`, mocks)
}

// A page's script and template: the statements a test runs, cut by name, and what the template
// draws for earlier replies. A name the page does not have is left out, so that a test says what
// the page lacks in its own words.
function pageParts(path) {
  const { scriptSetup, template } = compiler.parse(source(path), { filename: path }).descriptor
  const ast = ts.createSourceFile(path, scriptSetup.content, ts.ScriptTarget.Latest, true)
  const declared = name => ast.statements.find(node => ts.isVariableStatement(node)
    && node.declarationList.declarations.some(declaration => declaration.name.getText(ast) === name))
  const declaredFunction = name => ast.statements.find(node => ts.isFunctionDeclaration(node) && node.name?.text === name)
  const find = (node, wanted) => (wanted(node) ? node : node.children?.map(child => find(child, wanted)).find(Boolean))
  const attribute = (node, name) => node.props?.find(prop => prop.type === 6 && prop.name === name)?.value?.content
  const directive = (node, name) => node?.props?.find(prop => prop.type === 7 && prop.name === name)?.exp?.content
  const row = find(template.ast, node => attribute(node, 'data-test') === 'earlier-replies')
  const end = find(template.ast, node => (attribute(node, 'class') || '').split(/\s+/).includes('cmt-end'))
  return {
    // The row that offers earlier replies: when it is drawn, and what a tap on its button calls.
    earlier: row && { shownWhen: directive(row, 'if'), tap: directive(find(row, node => attribute(node, 'role') === 'button'), 'on') },
    // The reply sheet's line that says there are no more replies: when it is drawn.
    endShownWhen: directive(end, 'if'),
    assemble(scope, state, functions) {
      const found = [...state.filter(declared), ...functions.filter(declaredFunction)]
      const text = [...state.map(declared), ...functions.map(declaredFunction)].filter(Boolean).map(node => node.getText(ast))
      return new Function(...Object.keys(scope), `${compile(text.join('\n'))}\nreturn { ${found.join(', ')} }`)(...Object.values(scope))
    },
  }
}

// Waits, for a bounded time, for something the page has to do.
async function within(promise, what) {
  let timer
  const late = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(`${what} did not happen`)), 4000) })
  try { return await Promise.race([promise, late]) } finally { clearTimeout(timer) }
}
// One turn of the event loop: everything the page chained on an answer it already has has run by then.
const turn = () => new Promise(resolve => setImmediate(resolve))

// Resolves when the page's state makes `met` true. It follows the state itself and gives up after a bounded time.
function until(met, what) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => { stop(); reject(new Error(`${what} did not happen`)) }, 4000)
    const stop = Vue.watch(met, now => {
      if (!now) return
      clearTimeout(timer)
      queueMicrotask(() => stop())
      resolve()
    }, { immediate: true, flush: 'sync' })
  })
}

// What both pages' handlers close over.
function shared(server, h) {
  const currentUser = Vue.ref({ id: READER })
  let active = { userId: READER }
  const account = {
    captureAccountRequest: () => active,
    isAccountRequestCurrent: candidate => candidate === active,
  }
  const api = plaza(server.supabase, currentUser, account)
  h.toasts = Vue.ref([])
  h.signInAs = userId => { active = { userId }; currentUser.value = { id: userId } }
  return {
    ...api, ...account, ...mutation, currentUser, ref: Vue.ref, computed: Vue.computed,
    nextTick: callback => callback(), setTimeout: () => 0,
    lang: Vue.ref('en'), t: key => key, awaitAuthReady: async () => {}, requireAuth: () => true,
    ensureBlockedLoaded: async () => ({ ok: true }), blockedIds: Vue.ref(new Set()),
    comments: Vue.ref([]), earlierComments: Vue.ref('end'), loadingComments: Vue.ref(false), commentsError: Vue.ref(false),
    expandedReplies: Vue.ref(new Set()), commentText: Vue.ref(''), replyTo: Vue.ref(null), replyRestricted: Vue.ref(false),
    replyFailed: Vue.ref(false), failedReply: null, submitting: Vue.ref(false), commentListEpoch: 0,
    hasVisibleText: text => text.trim() !== '', friendlyErrorMessage: error => String(error?.message),
    // The limit of what a reply sends, as shipped.
    MAX_COMMENT: Number(source('utils/contentSafety.ts').match(/export const MAX_COMMENT = (\d+)/)[1]),
    addPostToHistory() {}, promptReport() {}, promptReportUser() {}, DIALOG_DANGER: '', DIALOG_INK: '',
    reportLoading: { cancel() {} },
    uni: {
      showToast: toast => { h.toasts.value.push(toast.title) },
      showActionSheet: menu => { h.menu = menu },
      showModal: modal => { h.modal = modal },
    },
  }
}

// What a test does to either page, whichever it is.
function controls(h, scope, page, cut, path) {
  const template = (expression, what) => {
    assert.ok(expression, `${path}: ${what}`)
    return new Function('comments', 'earlierComments', 'loadingComments', `return (${expression})`)(
      scope.comments.value, scope.earlierComments.value, scope.loadingComments.value)
  }
  const flag = (name, what) => { assert.ok(page[name], `${path}: ${what}`); return page[name].value }
  Object.assign(h, {
    scope, page,
    // The replies in the list, oldest first, by their number.
    numbers: () => scope.comments.value.map(row => numbered(row.id)),
    // What the page draws: each reply to the topic with the replies under it, by their number.
    drawn: () => page.commentThreads.value.map(group => [numbered(group.parent.id), group.children.map(child => numbered(child.id))]),
    row: n => scope.comments.value.find(row => row.id === id(n)),
    liked: () => scope.comments.value.filter(row => row.liked_by_me).map(row => numbered(row.id)),
    // What the reader has been told, in order.
    told: () => [...h.toasts.value],
    state: () => scope.earlierComments.value,
    // Whether the page offers earlier replies, by its own template.
    offersEarlier: () => template(cut.earlier?.shownWhen, 'nothing on the page offers earlier replies'),
    // A tap on what it offers: "show earlier replies", or the retry of a read of them that failed.
    earlier() {
      assert.ok(cut.earlier?.tap && page[cut.earlier.tap], `${path}: nothing on the page asks for earlier replies`)
      return page[cut.earlier.tap]()
    },
    saysNoMore: () => template(cut.endShownWhen, 'the page has no line for the end of the replies'),
    // The page's own mark for a "send" that waits for the reply a returned draft answered.
    held: () => flag('replyTargetPending', 'the page keeps no mark for a held "send"'),
    answering: () => scope.replyTo.value?.id ?? null,
    // Type a reply, to the topic or to one of its replies, and send it.
    send(text, to = null) {
      scope.commentText.value = text
      if (to) scope.replyTo.value = to
      return page.onSubmitComment()
    },
    // Long-press the reply, choose "delete" in its menu and confirm. Resolves when the page has finished.
    async remove(n) {
      await page.onCommentLongPress(h.row(n))
      const choice = h.menu.itemList.indexOf('plaza.delete')
      assert.notEqual(choice, -1, 'the menu offers to delete the reply')
      h.menu.success({ tapIndex: choice })
      await h.modal.success({ confirm: true })
    },
    retry: () => page.retryReply(),
  })
  return h
}

function topicPage(server) {
  const path = 'pages/post/index.vue'
  const cut = pageParts(path)
  const h = { server, path }
  const scope = {
    ...shared(server, h),
    postId: Vue.ref(TOPIC), post: Vue.ref(null), loading: Vue.ref(true), loadError: Vue.ref(false),
    goneState: Vue.ref(null), ownHidden: Vue.ref(null), postLoadEpoch: 0, commentsLoadEpoch: 0, pageMounted: true,
    anchorQuery: { at: '', id: '' }, anchorId: Vue.ref(''), anchorTarget: Vue.ref(''), returnedReplyToId: Vue.ref(''),
    fetchGoneTopic: async () => ({ state: 'missing', own: null }),
    loadAttachPending: async () => {}, loadMarks: async () => {}, loadTopicEvent() {}, reopenEditor() {}, dropEditor() {},
    translated: Vue.ref(false), originalShown: Vue.ref(false), translationFailed: Vue.ref(false), translationEpoch: 0, translatedContent: Vue.ref(''),
    marks: Vue.ref({ watch: false, save: false }),
    unblocking: Vue.ref(false),
    unblockUser: async userId => { scope.blockedIds.value.delete(userId) },
    // A reply kept in this browser (D-75 item 2): nothing is kept here.
    keepToken: null, sendingText: null, keptReplyId: () => '', readKept: () => null, writeKept() {}, boxChangedBy: null,
    // The mark a read of the replies takes for the likes given meanwhile (D-78 item 20); no like is given here.
    commentLikesMark: () => 0,
  }
  const page = cut.assemble(scope, ['authorBlocked', 'replyTargetPending', 'returnedDraftWaits', 'commentThreads', 'replyPrefix', 'replyOver'], [
    'loadPostForCurrentAccount', 'retryComments', 'applyReplyAnchor', 'restoreReplyTarget', 'findNamedReplies',
    'repliesShown', 'findEarlierReply', 'offerReturnedDraft', 'onUnblockAuthor', cut.earlier?.tap, 'onCommentLongPress', 'rereadReplies', 'onSubmitComment', 'retryReply', 'resetPostAccountState',
  ].filter(Boolean))
  return Object.assign(controls(h, scope, page, cut, path), {
    open: () => page.loadPostForCurrentAccount(),
    // A link that names one reply, by its id or by the instant it was written.
    openLink(named) {
      Object.assign(scope.anchorQuery, named)
      return page.loadPostForCurrentAccount()
    },
    landedOn: () => scope.anchorId.value,
    // What the page's onLoad does with a draft that came back with a sign-in, and then its first read.
    returnWith(text, n) {
      scope.commentText.value = text
      scope.returnedReplyToId.value = id(n)
      return page.loadPostForCurrentAccount()
    },
    // The account changes: the page is told, and its watch of the account reads the topic again.
    changeAccount() {
      h.signInAs(OTHER_READER)
      page.resetPostAccountState()
      return page.loadPostForCurrentAccount()
    },
    block() { scope.blockedIds.value = new Set([AUTHOR]) },
    unblock: () => page.onUnblockAuthor(),
  })
}

function replySheet(server) {
  const path = 'pages/plaza/index.vue'
  const cut = pageParts(path)
  const h = { server, path }
  const scope = {
    ...shared(server, h),
    plazaAccountEpoch: 0, commentSheetEpoch: 0, commentingPost: Vue.ref(null), commentSubmitting: Vue.ref(false),
    inputFocused: Vue.ref(false), commentDialogOpener: null, activeElement: () => null,
    translationEpoch: 0, originalPosts: new Map(), resetComposer() {}, myActiveItems: Vue.ref([]),
    searchText: Vue.ref(''), searchDebounce: null, refreshing: Vue.ref(false), translatingId: Vue.ref(''),
    translations: {}, failedTranslations: new Set(), clearHome() {}, pageIdx: Vue.ref(0),
    // A reply kept in this browser (D-75 item 2): nothing is kept here.
    keepToken: null, readKept: () => null, writeKept() {}, boxChangedBy: null,
  }
  scope.posts.value = [server.topic()]
  const page = cut.assemble(scope, ['isPendingComment', 'returnedReplyTo', 'replyTargetPending', 'commentThreads', 'replyPrefix', 'replyOver'], [
    'openComments', 'loadCommentSheet', 'retryComments', 'restoreReplyTarget', 'reopenReplySheet', 'closeComments',
    'commentSheetShown', cut.earlier?.tap, 'onCommentLongPress', 'onSubmitComment', 'retryReply', 'resetPlazaAccountState',
  ].filter(Boolean))
  return Object.assign(controls(h, scope, page, cut, path), {
    open: () => page.openComments(scope.posts.value[0]),
    // A draft that came back with a sign-in: the sheet of its update opens again with it.
    returnWith: (text, n) => page.reopenReplySheet({ kind: 'reply', postId: TOPIC, text, replyToId: id(n) }),
    // The account changes: the page is told, which closes the sheet. The new reader opens it again.
    changeAccount() {
      h.signInAs(OTHER_READER)
      page.resetPlazaAccountState()
      scope.posts.value = [server.topic()]
      return page.openComments(scope.posts.value[0])
    },
  })
}

const PAGES = [['pages/post/index.vue', topicPage], ['pages/plaza/index.vue', replySheet]]
// The requests a page makes to show a topic's replies for the first time, by table.
const firstScreen = h => h.server.requests.map(made => made.table)

test('pages/post/index.vue: a reply named by time can be reached between retained pages', bounded, async () => {
  const h = topicPage(replyServer(thread(250)))
  await h.open()
  await h.earlier()
  await h.earlier()
  h.server.rows.push(...range(251, 450).map(n => reply(n)))
  h.scope.showNewestComments(h.scope, await h.scope.fetchComments(TOPIC), true)

  h.scope.anchorQuery.at = writtenAt(300)
  await h.page.findNamedReplies()

  assert.equal(h.landedOn(), id(300))
  assert.deepEqual(h.told(), [])
})

for (const [path, open] of PAGES) {
  test(`${path}: 250 replies are read in three pages, in order and once each, with the reader's likes of them`, bounded, async () => {
    // Replies 200 and 160 each hang under a reply that is on an earlier page than they are.
    const server = replyServer(thread(250, {
      200: { parent_comment_id: id(120) }, 160: { parent_comment_id: id(10) },
    }), { liked: [7, 170] })
    const h = open(server)
    await h.open()
    assert.deepEqual(h.numbers(), range(151, 250))
    assert.equal(h.offersEarlier(), true)
    // The reply that 200 answers has not been read yet: 200 stands on its own for now.
    assert.deepEqual(h.drawn().find(([parent]) => parent === 200), [200, []])

    await h.earlier()
    assert.deepEqual(h.numbers(), range(51, 250))
    assert.equal(h.offersEarlier(), true)
    assert.deepEqual(h.drawn().find(([parent]) => parent === 120), [120, [200]])
    assert.equal(h.drawn().some(([parent]) => parent === 200), false)
    assert.equal(h.row(200).reply_to_name, h.row(120).profile.nickname)

    await h.earlier()
    assert.deepEqual(h.numbers(), range(1, 250))
    assert.deepEqual(h.drawn().find(([parent]) => parent === 10), [10, [160]])
    // The first reply has been read: nothing earlier is offered, and nothing more is asked for.
    assert.equal(h.offersEarlier(), false)
    await h.earlier()
    assert.deepEqual(h.server.reads, ['newest', 'before 151', 'before 51'])
    assert.deepEqual(h.liked(), [7, 170])

    // What the second read asked the server for, word for word.
    const second = h.server.asked('post_comments')[1]
    assert.deepEqual(second.filter(step => ['eq', 'or', 'order', 'limit'].includes(step[0])), [
      ['eq', 'post_id', TOPIC],
      ['or', `created_at.lt.${writtenAt(151)},and(created_at.eq.${writtenAt(151)},id.lt.${id(151)})`],
      ['order', 'created_at', { ascending: false }],
      ['order', 'id', { ascending: false }],
      ['limit', PAGE],
    ])
  })

  test(`${path}: replies sharing a millisecond retain the server's fractional-time and id order`, bounded, async () => {
    const rows = thread(250).map(row => ({
      ...row,
      created_at: numbered(row.id) <= 125 ? '2026-12-01T00:00:00.123457+00:00' : '2026-12-01T00:00:00.123456+00:00',
    }))
    const h = open(replyServer(rows))
    await h.open()
    assert.deepEqual(h.numbers(), range(26, 125))
    await h.earlier()
    assert.deepEqual(h.numbers(), [...range(176, 250), ...range(1, 125)])
    await h.earlier()
    assert.deepEqual(h.numbers(), [...range(126, 250), ...range(1, 125)])
    assert.equal(h.state(), 'end')
  })

  for (const count of [60, PAGE]) {
    test(`${path}: a topic with ${count} replies costs the requests it always did to open`, bounded, async () => {
      const h = open(replyServer(thread(count)))
      await h.open()
      assert.deepEqual(h.numbers(), range(1, count))
      // The topic page reads the topic and the reader's like of it as well; the sheet has the update already.
      assert.deepEqual(firstScreen(h).sort(), [
        ...(path.includes('/post/') ? ['post_likes', 'posts'] : []), 'post_comment_likes', 'post_comments',
      ].sort())
      assert.deepEqual(h.server.reads, ['newest'])
    })
  }

  test(`${path}: earlier replies are offered only after a full read, and the end is known only once it has been read`, bounded, async () => {
    const short = open(replyServer(thread(60)))
    await short.open()
    assert.deepEqual([short.offersEarlier(), short.state()], [false, 'end'])

    // Exactly one page: the read was full, so there may be more. One more read says there are not.
    const full = open(replyServer(thread(PAGE)))
    await full.open()
    assert.deepEqual([full.offersEarlier(), full.state()], [true, 'more'])
    await full.earlier()
    assert.deepEqual([full.offersEarlier(), full.state(), full.numbers().length], [false, 'end', PAGE])
    assert.deepEqual(full.server.reads, ['newest', 'before 1'])
  })

  test(`${path}: a page of earlier replies that cannot be read is offered again, and what is shown stays`, bounded, async () => {
    const h = open(replyServer(thread(250)))
    await h.open()
    h.server.failOnce.add('before 151')
    await h.earlier()
    assert.deepEqual([h.state(), h.offersEarlier()], ['failed', true])
    assert.deepEqual(h.numbers(), range(151, 250))
    assert.equal(h.scope.commentsError.value, false)
    await h.earlier()
    assert.deepEqual([h.state(), h.numbers()], ['more', range(51, 250)])
    assert.deepEqual(h.server.reads, ['newest', 'before 151', 'before 151'])
  })

  test(`${path}: a reply can be sent while earlier replies are being read, and is there once when they arrive`, bounded, async () => {
    const h = open(replyServer(thread(250)))
    await h.open()
    const earlier = h.server.hold('before 151')
    const reading = h.earlier()
    await within(earlier.asked, 'the read of earlier replies')
    assert.equal(h.state(), 'loading')
    // No returned draft waits for a reply here: "send" is not held, and sends.
    assert.equal(h.held(), false)
    await h.send('Sent meanwhile')
    assert.equal(h.server.writes.length, 1)
    earlier.release()
    await reading
    assert.deepEqual(h.numbers(), range(51, 251))
  })

  test(`${path}: a reply that someone else writes while earlier replies are read is neither repeated nor lost`, bounded, async () => {
    const h = open(replyServer(thread(250)))
    await h.open()
    const earlier = h.server.hold('before 151')
    const reading = h.earlier()
    await within(earlier.asked, 'the read of earlier replies')
    h.server.rows.push(reply(251))
    earlier.release()
    await reading
    await h.earlier()
    // Every reply the topic had when it was opened is there once. The new one comes with the next read of the newest.
    assert.deepEqual(h.numbers(), range(1, 250))
  })

  test(`${path}: earlier replies read for one account are not shown to the next`, bounded, async () => {
    const h = open(replyServer(thread(250), { liked: [60] }))
    await h.open()
    const earlier = h.server.hold('before 151')
    const reading = h.earlier()
    await within(earlier.asked, 'the read of earlier replies')
    // The next reader has liked nothing.
    h.server.liked.clear()
    await h.changeAccount()
    earlier.release()
    await reading
    assert.deepEqual(h.numbers(), range(151, 250))
    assert.deepEqual([h.state(), h.liked()], ['more', []])
    await h.earlier()
    assert.deepEqual([h.numbers(), h.liked()], [range(51, 250), []])
  })

  test(`${path}: a reply removed while an earlier read that reaches it is out stays removed, and nothing else is lost`, bounded, async () => {
    const h = open(replyServer(thread(250, { 200: { user_id: READER } })))
    await h.open()
    await h.earlier()
    await h.earlier()
    // 220 more arrive and the newest page is read again: replies 251 to 370 have not been read.
    h.server.rows.push(...range(251, 470).map(n => reply(n)))
    h.scope.showNewestComments(h.scope, await h.scope.fetchComments(TOPIC), true)
    await h.earlier()
    // The next read of that interval reaches back past reply 250, to the shown reply 200.
    const earlier = h.server.hold('before 271')
    const reading = h.earlier()
    await within(earlier.asked, 'the read of the unread interval')
    // The reader removes reply 200; the read that was out answers before the newest page is read again.
    const reread = h.server.hold('newest')
    const removing = h.remove(200)
    await within(reread.asked, 'the reread after the removal')
    earlier.release()
    await reading
    reread.release()
    await removing
    for (let reads = 0; reads < 10 && h.offersEarlier(); reads += 1) await h.earlier()
    assert.deepEqual(h.numbers(), range(1, 470).filter(n => n !== 200))
    assert.equal(h.state(), 'end')
  })

  test(`${path}: an earlier child can still be answered after its parent is removed during the read`, bounded, async () => {
    const h = open(replyServer(thread(500, {
      450: { user_id: READER }, 150: { parent_comment_id: id(450) },
    })))
    await h.open()
    await h.earlier()
    await h.earlier()
    const earlier = h.server.hold('before 201')
    const reading = h.earlier()
    await within(earlier.asked, 'the read of the earlier child')
    await h.remove(450)
    earlier.release()
    await reading
    await h.earlier()

    await h.send('To the remaining reply', h.row(150))

    assert.deepEqual(h.server.writes.map(written => [written.parent_comment_id, written.reply_to_comment_id]),
      [[id(150), id(150)]])
  })

  for (const [removesThreads, newer] of [[false, 0], [true, 0], [false, 200], [true, 200]]) {
    test(`${path}: after three pages and ${newer} new replies, removing a reply keeps earlier pages and its children are ${removesThreads ? 'removed' : 'kept'} as the server says`, bounded, async () => {
      // The reader's fifth reply has one reply under it on its own page and one on the newest page.
      const server = replyServer(thread(250, {
        5: { user_id: READER }, 40: { parent_comment_id: id(5) }, 220: { parent_comment_id: id(5) },
      }))
      server.removesThreads = removesThreads
      const h = open(server)
      await h.open()
      await h.earlier()
      await h.earlier()
      assert.deepEqual(h.drawn().find(([parent]) => parent === 5), [5, [40, 220]])
      if (newer) h.server.rows.push(...range(251, 250 + newer).map(n => reply(n)))
      await h.remove(5)
      const remains = n => n !== 5 && !(removesThreads && [40, 220].includes(n))
      const left = [...range(1, 250), ...(newer ? range(151 + newer, 250 + newer) : [])].filter(remains)
      assert.deepEqual(h.numbers(), left)
      assert.equal(h.state(), newer ? 'more' : 'end')
      if (!removesThreads) {
        // Both are replies to the topic now, as the server has them: an answer to either names no removed reply.
        assert.deepEqual([h.row(40).parent_comment_id, h.row(220).parent_comment_id], [null, null])
        assert.deepEqual(h.drawn().filter(([parent]) => [40, 220].includes(parent)), [[40, []], [220, []]])
      }
      // The children outside the newest page are read again by their ids.
      assert.deepEqual(h.server.reads.slice(3), ['newest', newer ? 'ids 40 220' : 'ids 40'])
      assert.deepEqual(h.told(), [])
      if (newer) {
        await h.earlier()
        await h.earlier()
        assert.deepEqual(h.numbers(), range(1, 250 + newer).filter(remains))
        assert.equal(h.state(), 'end')
      }
    })
  }

  test(`${path}: a successful removal keeps its result when the older-child reread fails`, bounded, async () => {
    const h = open(replyServer(thread(250, { 5: { user_id: READER }, 40: { parent_comment_id: id(5) } })))
    await h.open()
    await h.earlier()
    await h.earlier()
    h.server.failOnce.add('ids 40')
    const reread = h.server.hold('ids 40')
    const removing = h.remove(5)
    await within(reread.asked, 'the reread of the older child')
    const shown = JSON.parse(JSON.stringify(h.scope.comments.value))
    reread.release()
    await removing
    assert.deepEqual(h.numbers(), range(1, 250).filter(n => n !== 5))
    assert.deepEqual(JSON.parse(JSON.stringify(h.scope.comments.value)), shown)
    assert.deepEqual(h.told(), [])
    assert.equal(h.state(), 'end')
  })

  for (const newer of [0, 200]) {
    test(`${path}: after three pages and ${newer} new replies, a send with no answer is recovered and earlier pages stay`, bounded, async () => {
      const h = open(replyServer(thread(250)))
      await h.open()
      await h.earlier()
      await h.earlier()
      if (newer) h.server.rows.push(...range(251, 250 + newer).map(n => reply(n)))
      h.server.loseNextWrite = true
      await h.send('On my way')
      assert.equal(h.scope.replyFailed.value, true)
      await h.retry()
      assert.deepEqual(h.told(), ['plaza.commented'])
      assert.deepEqual(h.numbers(), newer ? [...range(1, 250), ...range(152 + newer, 251 + newer)] : range(1, 251))
      assert.deepEqual([h.server.writes.length, h.state()], [1, newer ? 'more' : 'end'])
      if (newer) {
        await h.earlier()
        await h.earlier()
        assert.deepEqual(h.numbers(), range(1, 251 + newer))
        assert.equal(h.state(), 'end')
      }
    })
  }

  test(`${path}: successive newest reads keep every loaded interval reachable`, bounded, async () => {
    const h = open(replyServer(thread(250)))
    await h.open()
    await h.earlier()
    await h.earlier()
    h.server.rows.push(...range(251, 450).map(n => reply(n)))
    h.scope.showNewestComments(h.scope, await h.scope.fetchComments(TOPIC), true)
    await h.earlier()
    h.server.rows.push(...range(451, 750).map(n => reply(n)))
    h.scope.showNewestComments(h.scope, await h.scope.fetchComments(TOPIC), true)

    for (let reads = 0; reads < 10 && h.offersEarlier(); reads += 1) await h.earlier()

    assert.deepEqual(h.numbers(), range(1, 750))
    assert.equal(h.state(), 'end')
  })

  test(`${path}: an unread interval and its pending read do not carry over to another account`, bounded, async () => {
    const h = open(replyServer(thread(250), { liked: [7, 170] }))
    await h.open()
    await h.earlier()
    await h.earlier()
    h.server.rows.push(...range(251, 450).map(n => reply(n)))
    h.scope.showNewestComments(h.scope, await h.scope.fetchComments(TOPIC), true)
    const earlier = h.server.hold('before 351')
    const reading = h.earlier()
    await within(earlier.asked, 'the read of the unread interval')
    h.server.liked.clear()

    await h.changeAccount()
    earlier.release()
    await reading
    for (let reads = 0; reads < 10 && h.offersEarlier(); reads += 1) await h.earlier()

    assert.deepEqual(h.numbers(), range(1, 450))
    assert.deepEqual(h.liked(), [])
    assert.equal(h.state(), 'end')
  })

  test(`${path}: the reply a returning reader was answering is read back to; "send" waits for it and then answers it`, bounded, async () => {
    const h = open(replyServer(thread(250)))
    // The page that has the fifth reply waits until the test lets it through.
    const lastPage = h.server.hold('before 51')
    const returning = h.returnWith('A saved reply', 5)
    await within(lastPage.asked, 'the read of the page that has the fifth reply')
    assert.deepEqual([h.scope.commentText.value, h.answering(), h.held()], ['A saved reply', null, true])
    // "Send" is tapped while the reply is still being read back to: nothing is sent.
    await h.send('A saved reply')
    assert.deepEqual(h.server.writes, [])
    lastPage.release()
    await returning
    await until(() => h.answering() === id(5), 'the reply that was being answered was not put back')
    assert.equal(h.held(), false)
    assert.deepEqual(h.server.reads, ['newest', 'id 5', 'before 151', 'before 51'])
    assert.deepEqual(h.told(), [])
    await h.send('A saved reply')
    assert.deepEqual(h.server.writes.map(written => [written.parent_comment_id, written.reply_to_comment_id]), [[id(5), id(5)]])
  })

  test(`${path}: when that reply is not there to read, the reader is told and the text goes to the topic`, bounded, async () => {
    const h = open(replyServer(thread(250)))
    await h.returnWith('A saved reply', 999)
    await until(() => h.toasts.value.length > 0, 'the reader was not told')
    assert.deepEqual(h.told(), ['plaza.replyTargetGone'])
    // It was asked for by its id, once. No earlier page was read to look for it.
    assert.deepEqual(h.server.reads, ['newest', 'id 999'])
    assert.deepEqual([h.answering(), h.held(), h.scope.commentText.value], [null, false, 'A saved reply'])
    await h.send('A saved reply')
    assert.deepEqual(h.server.writes.map(written => [written.parent_comment_id, written.reply_to_comment_id]), [[null, null]])
  })

  test(`${path}: when that reply cannot be read just now nothing is claimed, and a later read of earlier replies finds it`, bounded, async () => {
    const h = open(replyServer(thread(250)))
    h.server.failOnce.add('id 5')
    await h.returnWith('A saved reply', 5)
    await until(() => h.state() === 'failed', 'the failed read was not shown')
    // The target is not known to be gone. Sending waits for the retry to resolve it.
    assert.deepEqual([h.told().includes('plaza.replyTargetGone'), h.answering(), h.held()], [false, null, true])
    await h.send('A saved reply')
    assert.deepEqual(h.server.writes, [])
    await h.earlier()
    await until(() => h.answering() === id(5), 'the reply that was being answered was not put back')
    assert.equal(h.held(), false)
  })

  test(`${path}: a returned draft is answered from a removal's reread that completes the list during the lookup of its reply`, bounded, async () => {
    const h = open(replyServer(thread(101, { 60: { user_id: READER } })))
    const byId = h.server.hold('id 1')
    const returning = h.returnWith('A saved reply', 1)
    await within(byId.asked, 'the read of the answered reply by its id')
    // Another reply is removed elsewhere, then the reader removes one: the reread is the whole topic,
    // and the reply being answered is in it.
    h.server.rows = h.server.rows.filter(row => row.id !== id(50))
    await h.remove(60)
    await until(() => h.answering() === id(1), 'the reply that was being answered was not put back')
    await h.send('A saved reply')
    assert.deepEqual(h.server.writes.map(written => [written.parent_comment_id, written.reply_to_comment_id]),
      [[id(1), id(1)]])
    // The read by its id answering late changes nothing, and nothing earlier is read for it.
    byId.release()
    await returning
    await turn()
    assert.deepEqual(h.server.reads.filter(read => read.startsWith('before')), [])
    assert.equal(h.server.writes.length, 1)
  })

  test(`${path}: a reply looked up again after a removal is looked for once: the lookup it replaced reads nothing more`, bounded, async () => {
    const h = open(replyServer(thread(250, { 200: { user_id: READER } })))
    const byId = h.server.hold('id 5')
    const returning = h.returnWith('A saved reply', 5)
    await within(byId.asked, 'the read of the answered reply by its id')
    // The reader removes a reply while that read is out: the reread is a full page without the reply answered.
    await h.remove(200)
    const page = h.server.hold('before 150')
    byId.release()
    await within(page.asked, 'the read of earlier replies')
    await turn()
    assert.deepEqual([h.state(), h.server.reads.filter(read => read === 'before 150').length], ['loading', 1])
    page.release()
    await returning
    await until(() => h.answering() === id(5), 'the reply that was being answered was not put back')
    assert.equal(h.server.reads.filter(read => read === 'before 150').length, 1)
  })

  test(`${path}: a returned draft whose reply could not be read by its id is answered once a removal completes the list`, bounded, async () => {
    const h = open(replyServer(thread(101, { 60: { user_id: READER } })))
    h.server.failOnce.add('id 1')
    await h.returnWith('A saved reply', 1)
    await until(() => h.state() === 'failed', 'the read by its id did not fail')
    assert.equal(h.held(), true)
    // Another reply is removed elsewhere, then the reader removes one: the reread is the whole topic.
    h.server.rows = h.server.rows.filter(row => row.id !== id(50))
    await h.remove(60)
    await until(() => h.answering() === id(1), 'the reply that was being answered was not put back')
    assert.deepEqual([h.held(), h.state()], [false, 'end'])
  })

  test(`${path}: a read by id that fails after a removal completed the list leaves the list complete`, bounded, async () => {
    const h = open(replyServer(thread(101, { 60: { user_id: READER } })))
    const byId = h.server.hold('id 1')
    h.server.failOnce.add('id 1')
    const returning = h.returnWith('A saved reply', 1)
    await within(byId.asked, 'the read of the answered reply by its id')
    h.server.rows = h.server.rows.filter(row => row.id !== id(50))
    await h.remove(60)
    byId.release()
    await returning
    await until(() => h.answering() === id(1), 'the reply that was being answered was not put back')
    await turn()
    assert.equal(h.state(), 'end')
  })

  test(`${path}: a returned draft waits after ten pages until its reply is among the rows read`, bounded, async () => {
    const h = open(replyServer(thread(1300)))
    await h.returnWith('A saved reply', 5)
    await until(() => h.state() === 'more' && h.numbers().length === 1100, 'the ten pages were not read')
    await turn()
    assert.deepEqual(h.server.reads, ['newest', 'id 5', ...range(1, 10).map(page => `before ${1301 - page * PAGE}`)])
    assert.deepEqual(h.numbers(), range(201, 1300))
    assert.deepEqual([h.answering(), h.held()], [null, true])
    await h.send('A saved reply')
    assert.deepEqual(h.server.writes, [])

    await h.earlier()
    await until(() => h.answering() === id(5), 'the reply that was being answered was not put back')
    assert.equal(h.row(5).id, id(5))
    assert.equal(h.held(), false)
    await h.send('A saved reply')
    assert.deepEqual(h.server.writes.map(written => [written.parent_comment_id, written.reply_to_comment_id]),
      [[id(5), id(5)]])
  })
}

// The reader has blocked the person whose reply they were answering. It is on the newest page, further
// back, or further back than the page reads on its own.
for (const [path, open] of PAGES) {
  for (const [count, n] of [[250, 240], [250, 5], [1300, 5]]) {
    test(`${path}: a returned draft to reply ${n} of ${count}, by somebody blocked, goes to the topic and says so`, bounded, async () => {
      const h = open(replyServer(thread(count, { [n]: { user_id: BLOCKED } })))
      h.scope.blockedIds.value = new Set([BLOCKED])
      await h.returnWith('A saved reply', n)
      await until(() => h.toasts.value.length > 0, 'the reader was not told')
      assert.deepEqual(h.told(), ['plaza.replyTargetBlocked'])
      assert.deepEqual([h.answering(), h.held(), h.scope.commentText.value], [null, false, 'A saved reply'])
      await h.send('A saved reply')
      assert.deepEqual(h.server.writes.map(written => [written.parent_comment_id, written.reply_to_comment_id]), [[null, null]])
    })
  }

  test(`${path}: a reader who comes back with an empty box to the reply of somebody blocked is told only that`, bounded, async () => {
    const h = open(replyServer(thread(30, { 5: { user_id: BLOCKED } })))
    h.scope.blockedIds.value = new Set([BLOCKED])
    await h.returnWith('', 5)
    await until(() => h.toasts.value.length > 0, 'the reader was not told')
    assert.deepEqual([h.told(), h.answering(), h.held()], [['plaza.blockedAuthor'], null, false])
  })
}

test('pages/plaza/index.vue: the sheet says there are no more replies only once the first one has been read', bounded, async () => {
  const h = replySheet(replyServer(thread(250)))
  await h.open()
  assert.equal(h.saysNoMore(), false)
  await h.earlier()
  assert.equal(h.saysNoMore(), false)
  await h.earlier()
  assert.equal(h.saysNoMore(), true)

  const short = replySheet(replyServer(thread(3)))
  await short.open()
  assert.equal(short.saysNoMore(), true)
})

for (const [named, link, reads] of [
  ['its id', { id: id(5) }, ['newest', 'id 5', 'before 151', 'before 51']],
  ['the instant it was written', { at: writtenAt(5) }, ['newest', 'before 151', 'before 51']],
]) {
  test(`pages/post/index.vue: a link that names the fifth of 250 replies by ${named} lands on it`, bounded, async () => {
    const h = topicPage(replyServer(thread(250)))
    await h.openLink(link)
    await until(() => h.landedOn() === id(5), 'the page did not land on the reply')
    assert.deepEqual(h.told(), [])
    assert.deepEqual(h.server.reads, reads)
    assert.equal(h.scope.anchorTarget.value, `reply-${id(5)}`)
  })
}

test('pages/post/index.vue: a link to a reply that is not there says it was not found, after one read by its id', bounded, async () => {
  const h = topicPage(replyServer(thread(250)))
  await h.openLink({ id: id(999) })
  await until(() => h.toasts.value.length > 0, 'the reader was not told')
  assert.deepEqual(h.told(), ['plaza.replyNotFound'])
  assert.deepEqual(h.server.reads, ['newest', 'id 999'])
  assert.deepEqual([h.landedOn(), h.numbers()], ['', range(151, 250)])
})

test('pages/post/index.vue: a link that names an instant no reply was written at stops once the replies reach back past it', bounded, async () => {
  const h = topicPage(replyServer(thread(250)))
  // Half a second after reply 120, which is on the second page.
  await h.openLink({ at: new Date(START + 120_500).toISOString() })
  await until(() => h.toasts.value.length > 0, 'the reader was not told')
  assert.deepEqual(h.told(), ['plaza.replyNotFound'])
  assert.deepEqual(h.server.reads, ['newest', 'before 151'])
})

test('pages/post/index.vue: a link to a reply more than ten pages back reads ten pages, and the next read of earlier replies goes on to it', bounded, async () => {
  const h = topicPage(replyServer(thread(1300)))
  await h.openLink({ id: id(5) })
  await until(() => h.state() === 'more' && h.server.reads.length === 12, 'the ten pages were not read')
  assert.deepEqual([h.landedOn(), h.told()], ['', []])
  assert.deepEqual(h.numbers(), range(201, 1300))
  await h.earlier()
  await until(() => h.landedOn() === id(5), 'the page did not land on the reply')
  assert.deepEqual(h.numbers(), range(1, 1300))
})

test('pages/post/index.vue: nothing earlier is read for a topic whose author the reader has blocked', bounded, async () => {
  const h = topicPage(replyServer(thread(250)))
  h.block()
  // The first read goes out with the topic's own, before the page knows whose topic it is.
  await h.openLink({ id: id(5) })
  await turn()
  await h.earlier()
  await turn()
  assert.deepEqual(h.server.reads, ['newest'])
  assert.deepEqual([h.landedOn(), h.told(), h.numbers()], ['', [], range(151, 250)])
})

test('pages/post/index.vue: unblocking restores an earlier draft target and its link, then permits sending', bounded, async () => {
  const h = topicPage(replyServer(thread(250)))
  h.block()
  h.scope.anchorQuery.id = id(5)
  await h.returnWith('A saved reply', 5)
  assert.deepEqual([h.answering(), h.held(), h.server.reads], [null, true, ['newest']])

  await h.unblock()
  await until(() => h.answering() === id(5) && h.landedOn() === id(5), 'the draft target and link after unblocking')
  assert.equal(h.held(), false)
  assert.deepEqual(h.server.reads, ['newest', 'id 5', 'before 151', 'before 51'])
  assert.deepEqual(h.told(), [])
  await h.send('A saved reply')
  assert.deepEqual(h.server.writes.map(row => [row.parent_comment_id, row.reply_to_comment_id]), [[id(5), id(5)]])
})

test('pages/post/index.vue: unblocking resolves a removed draft target, tells the reader and permits sending', bounded, async () => {
  const h = topicPage(replyServer(thread(250)))
  h.block()
  await h.returnWith('A saved reply', 5)
  h.server.rows = h.server.rows.filter(row => row.id !== id(5))

  await h.unblock()
  await until(() => !h.held(), 'the removed draft target after unblocking')
  assert.deepEqual(h.told(), ['plaza.replyTargetGone'])
  assert.deepEqual(h.server.reads, ['newest', 'id 5'])
  assert.equal(h.scope.commentText.value, 'A saved reply')
  await h.send('A saved reply')
  assert.deepEqual(h.server.writes.map(row => [row.parent_comment_id, row.reply_to_comment_id]), [[null, null]])
})

// The page shows nothing of a topic whose author is blocked, and no reply box: until they are unblocked
// it says nothing about the reply that was being answered, though it has read all the replies.
for (const [n, back, told] of [[25, id(25), []], [999, null, ['plaza.replyTargetGone']]]) {
  test(`pages/post/index.vue: a returned draft to reply ${n} of 30 waits for the author of the topic to be unblocked`, bounded, async () => {
    const h = topicPage(replyServer(thread(30)))
    h.block()
    await h.returnWith('A saved reply', n)
    await turn()
    assert.deepEqual([h.told(), h.answering(), h.held()], [[], null, true])
    await h.unblock()
    await turn()
    assert.deepEqual([h.told(), h.answering(), h.held()], [told, back, false])
    await h.send('A saved reply')
    assert.deepEqual(h.server.writes.map(row => [row.parent_comment_id, row.reply_to_comment_id]), [[back, back]])
  })
}

test('pages/post/index.vue: unblocking resumes an earlier reply link without a returned draft', bounded, async () => {
  const h = topicPage(replyServer(thread(250)))
  h.block()
  await h.openLink({ id: id(5) })
  await h.unblock()
  await until(() => h.landedOn() === id(5), 'the linked reply after unblocking')
  assert.deepEqual(h.server.reads, ['newest', 'id 5', 'before 151', 'before 51'])
  assert.deepEqual(h.told(), [])
})

for (const count of [30, 250]) {
  for (const by of ['id', 'instant']) {
    test(`pages/post/index.vue: a latest-page ${by} link waits for unblocking (${count} replies)`, bounded, async () => {
      const target = count - 5
      const h = topicPage(replyServer(thread(count)))
      const named = by === 'id' ? { id: id(target) } : { at: writtenAt(target) }
      h.block()
      await h.openLink(named)
      await turn()
      assert.deepEqual(h.scope.anchorQuery, { at: '', id: '', ...named },
        'the hidden reply link remains pending')
      assert.equal(h.landedOn(), '', 'a reply is highlighted only when it can be shown')
      assert.deepEqual(h.told(), [])

      await h.unblock()
      await turn()
      assert.equal(h.landedOn(), id(target))
      assert.equal(h.scope.anchorTarget.value, `reply-${id(target)}`)
      assert.deepEqual(h.scope.anchorQuery, { at: '', id: '' })
      assert.deepEqual(h.server.reads, ['newest'])
      assert.deepEqual(h.told(), [])
    })
  }
}

test('pages/post/index.vue: unblocking leaves an outstanding first-page retry to resume the target lookup', bounded, async () => {
  const h = topicPage(replyServer(thread(250)))
  h.block()
  await h.returnWith('A saved reply', 5)
  const firstPage = h.server.hold('newest')
  const retrying = h.page.retryComments()
  await within(firstPage.asked, 'the first-page retry')
  await h.unblock()
  assert.deepEqual(h.server.reads, ['newest', 'newest'])
  assert.equal(h.held(), true)
  firstPage.release()
  await retrying
  await until(() => h.answering() === id(5), 'the target after the first-page retry')
  assert.equal(h.held(), false)
})

test('pages/post/index.vue: unblocking after a failed first read keeps the target for the reply-list retry', bounded, async () => {
  const h = topicPage(replyServer(thread(250)))
  h.block()
  h.server.failOnce.add('newest')
  await h.returnWith('A saved reply', 5)
  await h.unblock()
  assert.equal(h.scope.returnedReplyToId.value, id(5))
  assert.equal(h.told().includes('plaza.replyTargetGone'), false)
  await h.page.retryComments()
  await until(() => h.answering() === id(5), 'the target after retrying the failed first read')
  assert.equal(h.held(), false)
})

test('pages/post/index.vue: unblocking completed for a previous account does not start another target lookup', bounded, async () => {
  const h = topicPage(replyServer(thread(250)))
  h.block()
  await h.openLink({ id: id(5) })
  const unblocking = h.unblock()
  h.signInAs(OTHER_READER)
  h.page.resetPostAccountState()
  await unblocking
  assert.deepEqual(h.server.reads, ['newest'])
  assert.equal(h.landedOn(), '')
})
