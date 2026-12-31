import test from 'node:test'
import assert from 'node:assert/strict'
import { community, listed, loadSearchModule, market, until } from './search-fixture.mjs'
import { searchPosts } from './posts-table.mjs'

/*
 * The search of the web page finds more than the function of the server did alone. It must never find less: every row
 * the function gives for a text as the page sent it before comes on some page of the new search, and comes once.
 * Here over queries that lost rows in review, and over the kinds of text that can: parts of words, course numbers, one
 * character, nicknames, names that share characters with many newer rows, more rows than one read holds, and a read
 * that fails on the way.
 */
const NOW = Date.parse('2026-12-20T12:00:00Z'), MINUTE = 60_000
const iso = ms => new Date(ms).toISOString()
const post = (n, title, extra = {}) => ({
  id: `post-${String(n).padStart(4, '0')}`, user_id: 'author', title, content: '', content_i18n: null, category: 'campus-life',
  status: 'active', region: 'cu', is_pinned: false, like_count: 0, comment_count: 0, answered_at: null, images: [], post_items: [],
  created_at: iso(NOW - n * MINUTE), last_activity_at: iso(NOW - n * MINUTE), profile: { nickname: 'Author' }, ...extra,
})
const many = (count, title, extra = () => ({})) => Array.from({ length: count }, (_, i) => post(i, title(i), extra(i)))
/** Rows that come behind the newer ones: post 500 and on. */
const old = (...titles) => titles.map((title, i) => (typeof title === 'string' ? post(500 + i, title) : post(500 + i, ...title)))
const OTHERS = ['Piano to give away', 'Quiet study rooms', '周末去哪里玩', 'Lost keys near the quad'].map((title, i) => post(900 + i, title))

const { expandSearch } = loadSearchModule()('utils')
/** The terms the page sent before it read a query itself. */
const sent = text => expandSearch(text).map(term => term.replace(/[%_]/g, '\\$&').slice(0, 100)).filter(Boolean)

/** The search file of the page, which also tells what every page of it gave. */
function watched(name, given) {
  const file = loadSearchModule()('search')
  return async () => ({
    ...file,
    [name]: (...args) => {
      const pages = file[name](...args)
      return async (page, size) => {
        const answer = await pages(page, size)
        given.push(...answer.rows.map(row => row.id))
        return answer
      }
    },
  })
}
const times = (ids, id) => ids.filter(other => other === id).length

// [what is typed, the rows, what the page filters by]
const COMMUNITY = [
  // A part of a word, and a number behind letters.
  ...[['225', 'CS225 exam study group'], ['102', 'CHEM102 notes'], ['13', 'iPhone13 for sale'], ['lib', 'The library closes early'], ['vol', 'Volleyball on Sunday'],
    ['eng', 'English corner'], ['pod', 'AirPods found'], ['bnb', 'Airbnb for graduation'], ['ball', 'Basketball tonight'], ['board', 'Whiteboard to give away'],
    ['store', 'Bookstore hours'], ['work', 'Who has the homework?'], ['cs', 'CS225 求助'], ['ece', 'ECE110 笔记'], ['bike', 'Ebike for sale'], ['ball', 'Volleyball team'],
    ['221', 'MATH221 midterm'], ['math 221', 'Old math 221 exams'], ['cs', 'CS 124 作业', 'CS225 求助']].map(([text, ...titles]) => [text, old(...titles)]),
  // One character, in a text and in a nickname.
  ['李', old(['hi', { profile: { nickname: '李同学' } }], ['周末聚餐', { profile: { nickname: '小李' } }], '李子熟了')],
  ['车', old('卖车', '自行车出售', ['求推荐', { content: '想买一辆车' }])],
  ['m', old(['Hello', { profile: { nickname: 'M' } }], 'M is for Monday')],
  // A nickname, of more topics than one read holds.
  ['mango tea', many(70, i => `Topic ${i}`, () => ({ profile: { nickname: 'Mango Tea' } }))],
  ['mango', many(70, i => `Topic ${i}`, () => ({ profile: { nickname: 'Mango' } }))],
  ['big', old(['Notes', { profile: { nickname: 'BigMango7' } }])],
  // Right words that were read as slips, and words the lists know under another one.
  ['汽车', old('汽车保养', 'Used car for sale: Toyota Camry 2015', 'Which car dealer is honest?', '自行车出售', '骑车去哪里好')],
  ['电车', old('电车充电桩', 'Used car for sale: Toyota Camry 2015', 'Which car dealer is honest?')],
  ['找房子', old('租房避坑指南', '公寓什么时候开始找', 'Best apartment near the Quad?', 'Subletting for the summer', '转租需要房东同意吗', '这边的房子冬天冷吗', '看房要注意什么')],
  ['转租', [...many(60, i => `Question ${i}`, () => ({ content: 'Please help.' })), ...old(['Summer', { content: 'Subletting my room.' }], '转租一间')]],
  ['shooting', old('Shooting hoops at the ARC', 'Shopping on Green Street')],
  ['walter', old('Walter is selling his desk', 'Water filter')],
  // More rows than one read holds with the same two words, and a name that shares characters with many newer rows.
  ['pool party', many(70, i => `Pool party ${i}`)],
  ['签证预约', many(70, i => `签证预约 ${i}`)],
  ['找室友 公寓', many(70, i => `找室友 公寓 ${i}`)],
  ['red umbrella', [...many(70, i => `Red umbrella ${i}`), ...many(70, i => `Umbrella ${i}`).map((row, i) => ({ ...row, id: `other-${i}` }))]],
  ...['学生会招新', '国际学生办公室', '校园摄影大赛', '亚裔学生中心', '留学生联谊会迎新', '香槟华人春节晚会'].map(name => [name, [
    ...many(60, i => `${name.slice(1, 3)}的问题 ${i}`), ...old(`${name}通知`, ['通知', { content: `${name}下周开始` }])]]),
  // What stands beside a known word, with many rows that hold the known word alone.
  ...['李老师', '王教授', '手机壳'].map(name => [name, [...many(60, i => `${name.slice(-2)}推荐 ${i}`), ...many(60, i => `${name.slice(0, 2)} ${i}`).map((row, i) => ({ ...row, id: `other-${i}` })),
    ...old(`${name}的课怎么样`, ['求问', { content: `${name}讲得很清楚` }])]]),
  // A word that holds a little word, with many rows that hold only the other half.
  ...[['护照过期', '护照'], ['签证过期', '签证'], ['成都小吃', '小吃'], ['太阳镜', '太阳'], ['著名教授', '教授'], ['着装要求', '要求']].map(([text, part]) => [text, [
    ...many(60, i => `${part} ${i}`), ...old(`${text}怎么办`, ['求问', { content: `关于${text}` }])]]),
  ['哪吒2', [...many(60, i => `Room 2, ${i}`), ...old('哪吒2 有人一起看吗')]],
  ['学校附近的酒吧', old('学校附近的酒吧推荐', '周末去哪家酒吧')],
  // A guess beside the word as typed.
  ...[['calender', 'calendar'], ['libarry', 'library'], ['resturant', 'restaurant']].map(([typed, guess]) => [typed, [
    ...many(55, i => `About the ${guess} ${i}`), ...old(['A question', { content: `Is ${typed} the word?` }])]]),
  // Phrases of the lists, as people write them.
  ['part time job', old('Part time job on campus', 'part time jobs for students')],
  ['driver license', old('Where to renew a driver license', ['DMV', { content: 'driver license test' }])],
  ['租车位', old('租车位，近 Green', '车位转租')],
  // Signs that mean something to the server.
  ['50% off', old('50% off at the bookstore', '500 offers')],
  ['size_m', old('Jacket, size_M', 'Size M')],
  ['c++', old('Learning C++ together')],
  // Under a board and a sort tab.
  ['pool', many(140, i => (i % 2 ? `Pool ${i}` : `Topic ${i}`), i => ({ content: 'pool', category: i % 3 ? 'campus-life' : 'housing', like_count: i % 7 })), { category: 'campus-life', sort: 'hot' }],
  ['pool', many(90, i => `Pool ${i}`, i => ({ answered_at: i % 2 ? null : iso(NOW), last_activity_at: iso(NOW - (200 - i) * MINUTE) })), { sort: 'active' }],
]

for (const [text, rows, filters = {}] of COMMUNITY) {
  test(`"${text}" ${JSON.stringify(filters)}: every topic the function gives comes, and comes once`, async t => {
    t.mock.timers.enable({ apis: ['Date'], now: NOW })
    const given = [], all = [...rows, ...OTHERS]
    const h = community({ rows: all, file: watched('searchCommunity', given) })
    await h.fetchPosts({ search: text, reset: true, ...filters })
    for (let page = 1; h.hasMore.value && page < 60; page++) await h.fetchPosts({ search: text, page, ...filters })
    assert.equal(h.fetchError.value, '')
    assert.equal(h.hasMore.value, false)
    const wanted = searchPosts(all, { terms_in: sent(text), sort_in: filters.sort ?? 'recent', category_in: filters.category ?? null, limit_in: 100 })
    assert.ok(wanted.length > 0 && wanted.length < 100, 'the rows of this case are not what the function finds')
    for (const { id, title } of wanted) assert.equal(times(given, id), 1, `${title} (${id})`)
    assert.equal(new Set(given).size, given.length, 'a topic came twice')
    assert.deepEqual(h.posts.value.map(row => row.id), given)
  })
}

test('a read that fails on the third page: the topics shown stay, and the function brings the others once', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: NOW })
  const rows = many(140, i => (i % 2 ? `Pool ${i}` : `Topic ${i}`), () => ({ content: 'pool' })), given = []
  const refused = call => call.path === 'posts' && Number(new URL(call.address).searchParams.get('offset')) > 0
  const h = community({ rows, file: watched('searchCommunity', given), answer: call => refused(call) ? { status: 400, code: 'PGRST100', message: 'refused' } : undefined })
  await h.fetchPosts({ search: 'pool', reset: true })
  await h.fetchPosts({ search: 'pool', page: 1 })
  const shown = h.posts.value.map(row => row.id)
  assert.equal(h.calls.filter(refused).length, 0)
  for (let page = 2; h.hasMore.value && page < 60; page++) await h.fetchPosts({ search: 'pool', page })
  assert.equal(h.calls.filter(refused).length, 1)
  assert.equal(h.fetchError.value, '')
  assert.deepEqual(h.posts.value.slice(0, shown.length).map(row => row.id), shown)
  for (const { id } of rows) assert.equal(times(given, id), 1, id)
  assert.equal(h.posts.value.length, 140)
  assert.equal(h.reports.length, 1)
  assert.equal(h.reports[0][1].tags.source, 'plaza.search_direct')
})

test('where the function is refused on a later page, the rows at hand come with the line, and the next page brings the rest', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: NOW })
  const rows = [...many(30, i => `Pool ${i}`), ...old(['Sunday', { profile: { nickname: 'Pool shark' } }], 'Whirlpool')]
  let refuse = true
  globalThis.uni = { showToast() {} }
  const h = community({ rows, answer: call => refuse && call.path !== 'posts' ? { status: 500, code: '57014', message: 'canceling statement due to statement timeout' } : undefined })
  // The first page is full without it.
  await h.fetchPosts({ search: 'pool', reset: true })
  assert.equal(h.fetchError.value, '')
  assert.equal(await h.fetchPosts({ search: 'pool', page: 1 }), true)
  assert.ok(h.fetchError.value)
  assert.equal(h.posts.value.length, 31)
  // Without a single row more the page fails, and is asked for again.
  assert.notEqual(await h.fetchPosts({ search: 'pool', page: 2 }), true)
  assert.ok(h.fetchError.value)
  assert.equal(h.posts.value.length, 31)
  refuse = false
  await h.fetchPosts({ search: 'pool', page: 2 })
  assert.equal(h.fetchError.value, '')
  assert.equal(new Set(h.posts.value.map(row => row.id)).size, 32)
  assert.equal(h.hasMore.value, false)
})

test('39 topics that were read and a function that always fails: the second page brings the other 19 and the line, without a toast', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: NOW })
  const toasts = []
  globalThis.uni = { showToast: toast => toasts.push(toast) }
  const h = community({ rows: many(39, i => `Sublease ${i}`), answer: call => call.path !== 'posts' ? { status: 500, code: '57014', message: 'canceling statement due to statement timeout' } : undefined })
  await h.fetchPosts({ search: 'sublease', reset: true })
  assert.deepEqual([h.posts.value.length, h.fetchError.value], [20, ''])
  await h.fetchPosts({ search: 'sublease', page: 1 })
  assert.equal(new Set(h.posts.value.map(row => row.id)).size, 39)
  assert.ok(h.fetchError.value && h.hasMore.value)
  assert.deepEqual(toasts, [])
})

test('a late first page of blocked people only: the page goes on loading until the function has answered', async t => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: NOW })
  const waits = delays(t)
  let answer
  const answering = new Promise(resolve => { answer = resolve })
  const rows = old(['CS 225 study', { user_id: 'blocked' }], 'Physics notes'), h = community({ rows, blocked: ['blocked'], user: 'reader', answer: async call => { if (asksFunction(call)) await answering } })
  const first = h.fetchPosts({ search: 'cs', reset: true })
  await until(() => waits.includes(3_000))
  t.mock.timers.tick(3_000)
  await new Promise(resolve => setImmediate(resolve))
  assert.deepEqual([h.loading.value, h.fetchError.value], [true, ''])
  answer()
  await first
  assert.deepEqual([h.posts.value.map(row => row.title), h.loading.value, h.fetchError.value], [['Physics notes'], false, ''])
})

test('after a first page that took a second one into itself, the next page brings new topics at once', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: NOW })
  globalThis.uni = { showToast() {} }
  let refusals = 1
  const rows = [...old(['CS 225 study', { user_id: 'blocked' }]), ...many(45, i => `Physics notes ${i}`)]
  const h = community({ rows, blocked: ['blocked'], user: 'reader', answer: call => asksFunction(call) && refusals-- > 0 ? { status: 500, code: '57014', message: 'canceling statement due to statement timeout' } : undefined })
  await h.fetchPosts({ search: 'cs', reset: true })
  assert.equal(h.posts.value.length, 20)
  for (const [page, shown] of [[1, 40], [2, 45]]) {
    await h.fetchPosts({ search: 'cs', page })
    assert.equal(h.posts.value.length, shown, `page ${page}`)
  }
  // The next search counts from its own first page.
  await h.fetchPosts({ search: 'physics', reset: true })
  await h.fetchPosts({ search: 'physics', page: 1 })
  assert.equal(h.posts.value.length, 40)
})

const LATE = old('CS 225 study group', 'A cs question', 'Physics exam notes', 'Economics 求助'), READ = ['CS 225 study group', 'A cs question']
const asksFunction = call => call.path !== 'posts'
/** The delays the code under test sets a timer for. */
function delays(t) {
  const set = globalThis.setTimeout, seen = []
  globalThis.setTimeout = (run, delay, ...rest) => { seen.push(delay); return set(run, delay, ...rest) }
  t.after(() => { globalThis.setTimeout = set })
  return seen
}

test('a function that takes more than three seconds: the topics that were read are shown with the line that asks for more, and it brings the others once', async t => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: NOW })
  const waits = delays(t), toasts = []
  globalThis.uni = { showToast: toast => toasts.push(toast) }
  let read, answer
  const reading = new Promise(resolve => { read = resolve }), answering = new Promise(resolve => { answer = resolve })
  const h = community({ rows: LATE, answer: async call => { await (asksFunction(call) ? answering : reading) } })
  const first = h.fetchPosts({ search: 'cs', reset: true })
  await until(() => h.calls.length === 3)
  // The reads take two of the three seconds.
  t.mock.timers.tick(2_000)
  read()
  await until(() => waits.includes(1_000))
  t.mock.timers.tick(999)
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(h.loading.value, true)
  t.mock.timers.tick(1)
  await first
  assert.deepEqual(h.posts.value.map(row => row.title), READ)
  assert.ok(h.fetchError.value)
  assert.equal(h.hasMore.value, true)
  // The next page waits for the call that is on its way, however long.
  const more = h.fetchPosts({ search: 'cs', page: 1 })
  t.mock.timers.tick(5_000)
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(h.loading.value, true)
  answer()
  await more
  assert.deepEqual(h.posts.value.map(row => row.title), LATE.map(row => row.title))
  assert.deepEqual([h.fetchError.value, h.hasMore.value, toasts], ['', false, []])
  assert.equal(h.calls.filter(asksFunction).length, 1)
})

test('a function that is refused on a short first page: the same line, no toast, and the next page asks it again', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: NOW })
  const toasts = []
  globalThis.uni = { showToast: toast => toasts.push(toast) }
  let refuse = true
  const h = community({ rows: LATE, answer: call => refuse && asksFunction(call) ? { status: 500, code: '57014', message: 'canceling statement due to statement timeout' } : undefined })
  await h.fetchPosts({ search: 'cs', reset: true })
  assert.deepEqual(h.posts.value.map(row => row.title), READ)
  assert.ok(h.fetchError.value)
  assert.equal(h.hasMore.value, true)
  refuse = false
  await h.fetchPosts({ search: 'cs', page: 1 })
  assert.deepEqual(h.posts.value.map(row => row.title), LATE.map(row => row.title))
  assert.deepEqual([h.fetchError.value, h.hasMore.value, toasts], ['', false, []])
})

test('where the reads find nothing the function is asked before a guess is, and its refusal is the error of before', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: NOW })
  const h = community({ rows: old('The library closes early') })
  await h.fetchPosts({ search: 'lib', reset: true })
  assert.deepEqual(h.calls.map(call => call.path), ['posts', 'posts', 'rpc/search_community_posts'])
  // Neither finds a word that nobody wrote: only then comes the read for what was meant.
  const slip = community({ rows: old('The library closes early') })
  await slip.fetchPosts({ search: 'libarry', reset: true })
  assert.deepEqual(slip.calls.map(call => call.path), ['posts', 'posts', 'rpc/search_community_posts', 'posts'])
  assert.deepEqual(slip.posts.value.map(row => row.title), ['The library closes early'])
  globalThis.uni = { showToast() {} }
  const refused = community({ rows: old('The library closes early'), answer: call => call.path === 'posts' ? undefined : { status: 500, code: '57014', message: 'canceling statement due to statement timeout' } })
  await refused.fetchPosts({ search: 'lib', reset: true })
  assert.ok(refused.fetchError.value)
  assert.deepEqual(refused.reports.filter(([, context]) => context?.tags?.source === 'plaza.search_direct'), [])
})

// ---- market --------------------------------------------------------------------------------------------------------
const item = (n, title, extra = {}) => ({
  id: `item-${String(n).padStart(4, '0')}`, user_id: 'seller', title, title_i18n: null, description_i18n: null, images: [], listing_details: null, ...extra,
})
const items = (count, title) => Array.from({ length: count }, (_, i) => item(i, title(i)))
const MARKET = [
  ['umbrela', [item(1, 'Umbrela stand, typed in a hurry'), item(2, 'Folding umbrella, black'), item(3, 'Garden chair')]],
  ['red umbrela', [item(1, 'Big red umbrela'), item(2, 'Red umbrella'), item(3, 'Red chair')]],
  ['汽车', [item(1, 'Toyota Camry 2015'), item(2, 'Honda Civic'), item(3, '自行车'), item(4, '汽车座椅')]],
  ['找房子', [item(1, '转租一间'), item(2, 'Apartment on Green, May to August'), item(3, '房子出租'), item(4, 'Desk')]],
  ['is there a telescope for sale', [item(1, 'Telescope with tripod'), item(2, 'Is there a telescope for sale? Yes'), item(3, 'Garden chair')]],
  ['50% off', [item(1, 'Everything 50% off'), item(2, '500 offers')]],
  ['lamp', [...items(148, i => `Lamp ${i}`), item(900, 'Rug', { description_i18n: { en: 'Goes with the lamp.' } })]],
  ['green lamp', [...items(130, i => `Lamp ${i}`), item(900, 'Lamp with a green shade'), item(901, 'Green lamp')]],
  ['grean lamp', [...items(130, i => `Lamp ${i}`), ...items(120, i => `Grean lamp ${i}`).map((row, i) => ({ ...row, id: `slip-${i}` }))]],
  ['李老师', [item(1, '李老师的旧书'), item(2, '老师用书')]],
]

for (const [text, rows] of MARKET) {
  test(`"${text}": every listing the function gives for the terms of before comes, and comes once`, async () => {
    const given = []
    const h = market({ answer: listed(rows), file: watched('searchListings', given) })
    await h.fetchItems({ search: text, reset: true })
    for (let page = 1; h.hasMore.value && page < 60; page++) await h.fetchItems({ search: text, page })
    assert.equal(h.fetchError.value, '')
    const wanted = listed(rows)({ terms_in: sent(text), offset_in: 0, limit_in: rows.length })
    assert.ok(wanted.length > 0, 'the rows of this case are not what the function finds')
    for (const { id, title } of wanted) assert.equal(times(given, id), 1, `${title} (${id})`)
    assert.equal(new Set(given).size, given.length, 'a listing came twice')
    assert.deepEqual(h.items.value.map(row => row.id), given)
  })
}
