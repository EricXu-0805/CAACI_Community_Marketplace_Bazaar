import test from 'node:test'
import assert from 'node:assert/strict'
import { community, HOSTILE, until } from './search-fixture.mjs'

/*
 * The community search as the web page does it: usePlaza as shipped reads `posts` itself, through the real
 * supabase-js, and puts what comes back in order. The search function of the server follows with what it finds besides,
 * and answers alone where the reads fail.
 */
const NOW = Date.parse('2026-12-20T12:00:00Z'), MINUTE = 60_000, DAY = 86_400_000
const iso = ms => new Date(ms).toISOString()
// Post n was written n minutes before NOW.
const post = (n, title, extra = {}) => ({
  id: `post-${String(n).padStart(4, '0')}`, user_id: 'author', title, content: '', content_i18n: null, category: 'campus-life',
  status: 'active', region: 'cu', is_pinned: false, like_count: 0, comment_count: 0, answered_at: null, images: [], post_items: [],
  created_at: iso(NOW - n * MINUTE), last_activity_at: iso(NOW - n * MINUTE), profile: { nickname: 'Author' }, ...extra,
})
const titles = h => h.posts.value.map(row => row.title)
const paths = h => h.calls.map(call => call.path)
const POOL = 'Is the swimming pool open on Sunday?'
/** Holds the requests that `chosen` picks until go() lets them on. */
function gate(chosen) {
  let go
  const open = new Promise(resolve => { go = resolve })
  return { go, answer: async call => { if (chosen(call)) await open } }
}

test('a topic is found with a slip, a part, another language, the sound or the other characters of its words', async () => {
  // \u4f53\u80b2\u9986: sports hall, \u6e38\u6cf3: swimming.
  const hall = '\u4f53\u80b2\u9986\u5468\u672b\u51e0\u70b9\u5173\u95e8', swim = '\u54ea\u91cc\u53ef\u4ee5\u6e38\u6cf3'
  const translated = post(3, '\u6e7f\u6ed1\u7684\u8def', { content_i18n: { en: 'Slippery sidewalks after the storm' } })
  const rows = [post(1, POOL), post(2, hall), translated, post(4, swim), post(5, 'Piano to give away'), post(6, 'Telescope night')]
  for (const [query, wanted] of [
    ['swiming pool', POOL], ['when does the pool open on weekends', POOL], ['pool sunday', POOL],
    ['\u9ad4\u80b2\u9928', hall], ['\u4f53\u80b2\u9986 \u5173\u95e8', hall], ['youyong', swim], ['slippery', translated.title],
    // No list has the word: a second try finds it by its parts.
    ['telescpoe', 'Telescope night'],
  ]) {
    const h = community({ rows })
    await h.fetchPosts({ search: query, reset: true })
    assert.equal(titles(h)[0], wanted, query)
    assert.equal(titles(h).includes('Piano to give away'), false, query)
    assert.equal(h.fetchError.value, '')
    // The first page is not full: the function is asked at once for what it has besides.
    assert.deepEqual(paths(h).filter(path => path !== 'posts'), ['rpc/search_community_posts'], query)
  }
})

test('topics that hold more of the question stand first, pinned ones before all', async () => {
  const rows = [
    post(1, 'Lost a red umbrella'), post(2, 'Umbrella stand', { content: 'It is red.' }), post(3, 'Red umbrella found at the library'),
    post(4, 'Red bicycle'), post(5, 'Rules of this board', { is_pinned: true, content: 'No red umbrella sales.' }),
  ]
  const h = community({ rows })
  await h.fetchPosts({ search: 'red umbrella library', reset: true })
  assert.deepEqual(titles(h).slice(0, 2), ['Rules of this board', 'Red umbrella found at the library'])
})

test('a search reads under the board, the windows and the order of the feed', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: NOW })
  for (const sort of ['active', 'recent', 'unanswered', 'hot']) {
    for (const category of [undefined, 'housing']) {
      const feed = community(), search = community()
      await feed.fetchPosts({ sort, category, reset: true })
      await search.fetchPosts({ sort, category, search: 'pool', reset: true })
      const [shown] = feed.calls, name = `${sort}, ${category ?? 'every board'}`
      const [byName, read] = search.calls.filter(call => call.path === 'posts').sort((a, b) => a.address.length - b.address.length)
      const { terms_in, limit_in, ...filters } = search.calls.find(call => call.path !== 'posts').body
      assert.deepEqual([terms_in, filters], [['pool'], { category_in: category ?? null, region_in: 'cu', sort_in: sort, offset_in: 0 }], name)
      const asked = (call, ...without) => [...new URL(call.address).searchParams].filter(([key]) => !without.includes(key))
      assert.deepEqual(asked(read, 'or', 'limit', 'offset'), asked(shown, 'limit', 'offset'), name)
      const author = asked(byName, 'limit', 'profile.nickname')
      assert.deepEqual(author.map(([key, value]) => [key, value.replace('!inner', '')]), asked(shown, 'limit', 'offset'), `${name}, by author`)
      assert.equal(new URL(read.address).searchParams.get('limit'), '50')
    }
  }
})

test('the board and the sort tab decide which topics a search shows, and in which order among equals', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: NOW })
  const rows = [
    post(1, 'Pool A', { like_count: 1 }), post(2, 'Pool B', { like_count: 9, answered_at: iso(NOW) }), post(3, 'Pool C', { category: 'housing' }),
    post(4, 'Pool D', { created_at: iso(NOW - 15 * DAY), last_activity_at: iso(NOW) }), post(5, 'Pool E', { status: 'hidden' }),
    post(6, 'Pool F', { region: 'elsewhere' }), post(7, 'Pool G', { created_at: iso(NOW - 31 * DAY), last_activity_at: iso(NOW - 31 * DAY) }),
  ]
  const search = async options => {
    const h = community({ rows })
    await h.fetchPosts({ search: 'pool', reset: true, ...options })
    return titles(h).map(title => title.slice(-1)).join('')
  }
  assert.equal(await search({ sort: 'recent' }), 'ABCDG')
  assert.equal(await search({ sort: 'active' }), 'DABCG')
  assert.equal(await search({ sort: 'hot' }), 'BAC')
  assert.equal(await search({ sort: 'unanswered' }), 'ACD')
  assert.equal(await search({ sort: 'recent', category: 'housing' }), 'C')
})

test('more pages follow to the last topic, each topic once', async () => {
  // The last ten have it in the title: the read of titles brings them with the first page, the older rows once more.
  const rows = Array.from({ length: 133 }, (_, i) => post(i, i < 123 ? `Topic ${i}` : `Pool ${i}`, { content: 'pool' }))
  const h = community({ rows })
  await h.fetchPosts({ search: 'pool', reset: true })
  let page = 0
  while (h.hasMore.value && page < 20) {
    await h.fetchPosts({ search: 'pool', page: ++page })
    assert.equal(h.posts.value.length, Math.min(133, 20 * (page + 1)))
  }
  assert.deepEqual(h.posts.value.map(row => row.id), [...rows.slice(123), ...rows.slice(0, 123)].map(row => row.id))
  assert.equal(page, 6)
  assert.equal(h.hasMore.value, false)
  for (const call of h.calls) assert.ok(Number(new URL(call.address).searchParams.get('limit')) <= 50)
})

test('of many topics the ones with two of the words come, however old, and the pages end', async () => {
  const rows = [...Array.from({ length: 70 }, (_, i) => post(i, `Pool ${i}`)), post(900, 'Heated pool', { content: 'Bring a towel.' }), post(901, 'Towel for the pool')]
  const h = community({ rows })
  await h.fetchPosts({ search: 'pool towel', reset: true })
  assert.deepEqual(titles(h).slice(0, 2), ['Towel for the pool', 'Heated pool'])
  let page = 0
  while (h.hasMore.value && page < 20) await h.fetchPosts({ search: 'pool towel', page: ++page })
  assert.equal(h.hasMore.value, false)
  assert.equal(new Set(h.posts.value.map(row => row.id)).size, h.posts.value.length)
  // Of several words the best have come with the first page; nobody goes through all that hold one of them. At the
  // end the function says once that it has nothing besides.
  assert.deepEqual(paths(h), [...Array(5).fill('posts'), 'rpc/search_community_posts'])
})

test('the calls of a search go out together where one does not need the other', async () => {
  const rows = Array.from({ length: 60 }, (_, i) => post(i, i % 2 ? `Pool ${i}` : `Towel ${i}`))
  let open = 0, most = 0
  const h = community({ rows, answer: async () => {
    most = Math.max(most, ++open)
    await new Promise(resolve => setImmediate(resolve))
    open--
  } })
  await h.fetchPosts({ search: 'pool towel', reset: true })
  // The words and the nickname, then two of the words, the titles and the text as typed.
  assert.equal(h.calls.length, 5)
  assert.equal(most, 3)
})

test('a nickname finds the topics of its author', async () => {
  const mango = post(2, 'Piano lessons', { profile: { nickname: 'Mango Tea' } })
  const h = community({ rows: [post(1, POOL), mango] })
  await h.fetchPosts({ search: 'mango', reset: true })
  assert.deepEqual(titles(h), ['Piano lessons'])
})

test('topics of a blocked author stay away, and the pages behind them still come', async () => {
  const rows = Array.from({ length: 30 }, (_, i) => post(i, `Pool ${i}`, { user_id: i % 3 ? 'author' : 'blocked' }))
  const h = community({ rows, blocked: ['blocked'], user: 'reader' })
  await h.fetchPosts({ search: 'pool', reset: true })
  assert.equal(h.hasMore.value, true)
  await h.fetchPosts({ search: 'pool', page: 1 })
  assert.equal(h.posts.value.length, 20)
  assert.ok(h.posts.value.every(row => row.user_id !== 'blocked'))
})

test('time, rows and calls of a search are measured, never its words', async () => {
  const h = community({ rows: [post(1, POOL)] })
  await h.fetchPosts({ search: 'swiming pool', reset: true })
  assert.equal(h.measured.length, 1)
  const [room, startedAt, ...numbers] = h.measured[0]
  assert.equal(room, 'community')
  assert.ok(Math.abs(Date.now() - startedAt) < 60_000)
  assert.deepEqual(numbers, [1, 3])
})

test('whatever is typed, the addresses stay short and the reader sees no error', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: NOW })
  let kinds = 0
  for (const text of HOSTILE) {
    // More rows than one answer holds, so the reads of titles and of two pieces go out too.
    const h = community({ rows: Array.from({ length: 60 }, (_, i) => post(i, text)) }), name = JSON.stringify(text.slice(0, 30))
    await h.fetchPosts({ search: text, category: 'campus-life', sort: 'unanswered', reset: true })
    assert.deepEqual([h.fetchError.value, h.reports], ['', []], name)
    for (const { address } of h.calls) assert.ok(address.length <= 5000, `${name}: ${address.length}`)
    kinds = Math.max(kinds, paths(h).filter(path => path === 'posts').length)
  }
  assert.equal(kinds, 5)
})

// ---- where the page asks the server's function ---------------------------------------------------------------------
const TODAY = { category_in: 'campus-life', region_in: 'cu', terms_in: ['swiming pool'], sort_in: 'hot', limit_in: 20, offset_in: 0 }
const found = Array.from({ length: 20 }, (_, i) => post(i, `From the function ${i}`))
const asked = { search: 'swiming pool', category: 'campus-life', sort: 'hot' }

test('without the file of the search the function of the server answers as it did', async () => {
  const h = community({ found, file: async () => null })
  await h.fetchPosts({ ...asked, reset: true })
  await h.fetchPosts({ ...asked, page: 1 })
  assert.deepEqual(h.calls.map(call => [call.path, call.body]), [
    ['rpc/search_community_posts', TODAY], ['rpc/search_community_posts', { ...TODAY, offset_in: 20 }],
  ])
  assert.equal(h.posts.value.length, 20)
  assert.equal(h.fetchError.value, '')
  assert.deepEqual(h.reports, [])
})

test('one constant turns the direct read off', async () => {
  let turned = 0
  const edit = (code, file) => file === 'composables/usePlaza.ts' ? code.replace('const DIRECT_SEARCH = true', () => { turned++; return 'const DIRECT_SEARCH = false' }) : code
  const h = community({ found, edit })
  await h.fetchPosts({ ...asked, reset: true })
  assert.equal(turned, 1)
  assert.deepEqual(h.calls.map(call => [call.path, call.body]), [['rpc/search_community_posts', TODAY]])
})

for (const [name, refused] of [
  ['every read', call => call.path === 'posts'],
  ['the read by nickname', call => call.address.includes('profile.nickname')],
]) {
  test(`where the server refuses ${name}, its function answers this page and the next ones`, async () => {
    const h = community({ found, rows: [post(1, POOL)], answer: call => refused(call) ? { status: 400, code: 'PGRST100', message: 'refused: swiming pool' } : undefined })
    await h.fetchPosts({ ...asked, reset: true })
    assert.equal(titles(h)[0], 'From the function 0')
    assert.equal(h.fetchError.value, '')
    const before = h.calls.length
    await h.fetchPosts({ ...asked, page: 1 })
    assert.deepEqual(h.calls.slice(before).map(call => [call.path, call.body.offset_in]), [['rpc/search_community_posts', 20]])
    // The library must not send a refused read again and again before it says so.
    assert.equal(h.calls.filter(call => call.path === 'posts').length, 2)
    const [[error, context]] = h.reports
    assert.equal(h.reports.length, 1)
    assert.equal(error.code, 'PGRST100')
    assert.deepEqual(context, { tags: { source: 'plaza.search_direct' }, level: 'warning' })
    // A new search tries again.
    await h.fetchPosts({ search: 'pool', reset: true })
    assert.ok(h.calls.filter(call => call.path === 'posts').length > 2)
  })
}

test('a dead connection is not reported, and is asked for the rows once', async () => {
  const h = community({ found, answer: call => { if (call.path === 'posts') throw new TypeError('Failed to fetch') } })
  await h.fetchPosts({ ...asked, reset: true })
  assert.equal(titles(h).length, 20)
  assert.equal(h.calls.filter(call => call.path === 'posts').length, 2)
  assert.deepEqual(h.reports, [])
})

test('only where both refuse does the reader see an error, the one of today', async () => {
  const h = community({ answer: () => ({ status: 500, code: '57014', message: 'canceling statement due to statement timeout' }) })
  h.posts.value = [post(1, POOL)]
  globalThis.uni = { showToast: toast => { globalThis.shown = toast.title } }
  await h.fetchPosts({ ...asked, reset: true })
  assert.deepEqual(h.posts.value, [])
  assert.ok(h.fetchError.value)
  assert.equal(globalThis.shown, h.fetchError.value)
  assert.equal(h.loading.value, false)
  assert.equal(paths(h).at(-1), 'rpc/search_community_posts')
})

test('a read that hangs is given up after ten seconds and the function answers', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const h = community({ found, answer: call => call.path === 'posts' ? new Promise(() => {}) : undefined })
  const search = h.fetchPosts({ ...asked, reset: true })
  await until(() => h.calls.length === 2)
  t.mock.timers.tick(9_999)
  assert.ok(h.calls.every(call => !call.signal.aborted))
  t.mock.timers.tick(1)
  await search
  assert.ok(h.calls.slice(0, 2).every(call => call.signal.aborted))
  assert.equal(titles(h)[0], 'From the function 0')
  assert.deepEqual(h.reports, [[{ name: 'SearchTimeout' }, { tags: { source: 'plaza.search_direct' }, level: 'warning' }]])
  // A search that has its answer is not given up afterwards.
  const done = community({ rows: [post(1, POOL)] })
  await done.fetchPosts({ search: 'pool', reset: true })
  t.mock.timers.tick(60_000)
  assert.ok(done.calls.length > 0 && done.calls.every(call => !call.signal?.aborted))
})

// ---- searches that overlap -----------------------------------------------------------------------------------------
test('a newer search stops the older one, whose answer changes nothing any more', async () => {
  const slow = gate(call => decodeURIComponent(call.address).includes('pian'))
  const h = community({ rows: [post(1, POOL), post(2, 'Piano lessons')], answer: slow.answer })
  const older = h.fetchPosts({ search: 'piano', reset: true })
  await until(() => h.calls.length === 2)
  const newer = h.fetchPosts({ search: 'pool', reset: true })
  assert.ok(h.calls.slice(0, 2).every(call => call.signal.aborted), 'the older search goes on')
  await newer
  assert.deepEqual(titles(h), [POOL])
  slow.go()
  await older
  assert.deepEqual(titles(h), [POOL])
  assert.equal(h.loading.value, false)
  assert.deepEqual(h.calls.filter(call => call.path !== 'posts').map(call => call.body.terms_in), [['pool']], 'the stopped search asked the function')
  assert.deepEqual(h.reports, [])
})

test('a search is given up when the feed comes back, before the file of the search has come', async () => {
  let come
  let begun = 0
  const h = community({ rows: [post(1, POOL), post(2, 'Piano lessons')], file: () => new Promise(resolve => { come = resolve }) })
  const search = h.fetchPosts({ search: 'piano', reset: true })
  await until(() => come)
  await h.fetchPosts({ reset: true })
  come({ searchCommunity: () => { begun++; return async () => [] } })
  await search
  assert.equal(begun, 0, 'the stopped search went on')
  assert.deepEqual(titles(h), [POOL, 'Piano lessons'])
  assert.deepEqual(paths(h), ['posts'])
})

test('another account never sees what a search of the one before it brings', async () => {
  const slow = gate(call => call.path === 'posts')
  const h = community({ rows: [post(1, POOL)], user: 'reader', answer: slow.answer })
  const search = h.fetchPosts({ search: 'pool', reset: true })
  await until(() => h.calls.length === 2)
  h.signOut()
  assert.ok(h.calls.every(call => call.signal.aborted))
  slow.go()
  await search
  assert.deepEqual(h.posts.value, [])
  assert.equal(h.loading.value, false)
  assert.equal(h.fetchError.value, '')
  assert.equal(h.calls.length, 2)
})
