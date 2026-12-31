import test from 'node:test'
import assert from 'node:assert/strict'
import { community, HOSTILE, loader, loadSearchModule, until } from './search-fixture.mjs'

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
  const rows = [post(1, POOL), post(2, hall), translated, post(4, swim), post(5, 'Piano to give away'), post(6, 'Krannert Center tickets')]
  for (const [query, wanted] of [
    ['swiming pool', POOL], ['when does the pool open on weekends', POOL], ['pool sunday', POOL],
    ['\u9ad4\u80b2\u9928', hall], ['\u4f53\u80b2\u9986 \u5173\u95e8', hall], ['youyong', swim], ['slippery', translated.title],
    ['Krannart', 'Krannert Center tickets'],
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

test('a topic with the plural of a word of three letters in its title stands before thirty newer ones without it', async () => {
  for (const [query, title, other] of [
    ['taxes', 'How do I file my taxes', 'Tax return question'], ['tax', 'How do I file my taxes', '报税问题'],
    ['boxes', 'Free boxes for moving', 'Lost box'], ['buses', 'Are buses running today', 'Bus 22 is late'],
  ]) {
    const h = community({ rows: [...Array.from({ length: 30 }, (_, i) => post(i, `${other}, ${i}`)), post(900, title)] })
    await h.fetchPosts({ search: query, reset: true })
    assert.deepEqual([titles(h)[0], h.posts.value.length], [title, 20], query)
  }
})

test('a number may follow a word of two or three letters: such a topic takes part in the order', async () => {
  for (const [query, title] of [['cs', 'CS225 study group'], ['ece', 'ECE110 textbook'], ['ios', 'iOS18 beta, anyone?']]) {
    const h = community({ rows: [post(0, title), ...Array.from({ length: 30 }, (_, i) => post(i + 1, `Question ${i}`, { content: `for my ${query} class` }))] })
    await h.fetchPosts({ search: query, reset: true })
    assert.deepEqual([titles(h)[0], h.posts.value.length], [title, 20], query)
  }
})

test('a right word that nobody wrote brings nothing: no guess, no line, no read more', async () => {
  for (const [query, ...others] of [
    ['stove', 'Grocery store hours'], ['metal', 'Mental health counseling'], ['chain', 'Free chair'], ['leash', 'Lease signing'], ['painting', 'Printing on campus'],
    ['marker', 'Farmers market on Saturday'], ['greek', 'Green street noise'], ['queer', 'Queen mattress for free'], ['storm', 'Which store is open'], ['flood', 'Food pantry'],
    ['trail', 'Train to Chicago'], ['hearing', 'Heating broken'], ['choir', 'Chair giveaway'], ['christina', 'Christian fellowship friday'], ['christine', 'Christian fellowship friday'],
    ['queer student group', 'Queen mattress for free'], ['greek life', 'Green street noise'],
  ]) {
    const h = community({ rows: others.map((title, i) => post(i, title)) })
    assert.deepEqual([await readAll(h, query), titles(h), h.calls.length], [[], [], 3], query)
  }
})

test('a question of single characters brings the topic about them, not thirty newer ones with its question word', async () => {
  const newer = Array.from({ length: 30 }, (_, i) => post(i, `${['室友太吵怎么办', '今天吃什么', '哪里可以打印'][i % 3]} ${i}`))
  for (const [query, answer] of [
    ['税怎么报', '第一次报税要准备的东西'], ['课怎么退', '退课截止日期'], ['课怎么选', '选课求助'], ['猫怎么养', '新手养猫'], ['票在哪买', '春晚门票转让'], ['药哪里买', '买药去 CVS'], ['分怎么算', '总分计算'],
  ]) {
    const h = community({ rows: [...newer, post(500, answer)] })
    await h.fetchPosts({ search: query, reset: true })
    assert.deepEqual([titles(h), h.meant.value], [[answer], []], query)
    const none = community({ rows: newer })
    await none.fetchPosts({ search: query, reset: true })
    assert.deepEqual([titles(none), none.meant.value, none.fetchError.value], [[], [], ''], query)
  }
})

test('another spelling, an irregular plural and a word with a sign find what the word in the lists finds', async () => {
  for (const [query, wanted] of [
    ['driving licence', '驾照路考经验'], ['adaptor', 'MacBook adapter 60W'], ['bookshelves', 'IKEA Billy bookshelf'], ['knives', 'Kitchen knife set'], ['freshmen', 'Freshman orientation tips'],
    ['theatre', 'Movie theater near campus'], ['wi-fi', 'TP-Link router'], ['part-time job', '找兼职'], ['check-in', '报到流程'], ['flu-shot', '流感疫苗在哪打'], ['late-night food', '夜宵推荐'],
    ['class canceled', '明天停课吗'], ['classes canceled', '明天停课吗'], ['airplane ticket', '飞机票什么时候买'], ['dependant', 'Dependent visa'], ['practise', 'Practice room'], ['refrigerated', 'Mini refrigerator'],
    ['猫可以养吗', '养猫需要给房东押金吗'], ['床可以退吗', '退床垫'],
  ]) {
    const h = community({ rows: [post(1, wanted), post(2, 'Piano to give away')] })
    await h.fetchPosts({ search: query, reset: true })
    assert.deepEqual(titles(h), [wanted], query)
  }
})

test('a right word of seven letters or more that nobody wrote brings no topic with a word a step away', async () => {
  for (const [query, other] of [
    ['dessert', 'Desert trip in Arizona'], ['country music', 'Champaign county clerk'], ['brother', 'Sorry to bother you'], ['manager', 'How to manage money'], ['breathe', 'Out of breath'],
    ['reality show', 'Realty company'], ['carle', 'Urgent care or ER?'], ['poang', 'Ping pong table'],
  ]) {
    const h = community({ rows: [post(1, other)] })
    await h.fetchPosts({ search: query, reset: true })
    assert.deepEqual([titles(h), h.meant.value], [[], []], query)
  }
})

test('for a word that no list has, a word with another last letter is no guess, nor is any for six letters', async () => {
  for (const [query, title, calls] of [['zanzibaz', 'Zanzibar trip', 4], ['trombon', 'Tromboe', 4], ['poster', 'Posted yesterday', 3], ['gazbo', 'Gazebo', 3], ['gazeeo', 'Gazebo', 3]]) {
    const h = community({ rows: [post(1, title)] })
    assert.deepEqual([await readAll(h, query), titles(h), h.calls.length], [[], [], calls], query)
  }
})

test('a stationary bike is no stationery, and stationary alone is a slip where no topic holds it', async () => {
  const bundle = 'New semester stationery bundle with pens pencils and highlighters'
  const h = community({ rows: [post(1, bundle), post(2, 'Exercise bike')] })
  await h.fetchPosts({ search: 'stationary bike', reset: true })
  assert.deepEqual([titles(h), h.meant.value], [['Exercise bike'], []])
  const slip = community({ rows: [post(1, bundle)] })
  await slip.fetchPosts({ search: 'stationary', reset: true })
  assert.deepEqual([titles(slip), slip.meant.value], [[bundle], [{ typed: 'stationary', meant: 'stationery' }]])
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
  // Of several words the best have come with the first page; nobody goes through all that hold one of them. The
  // function, asked at the start, had nothing besides.
  assert.deepEqual(paths(h), ['posts', 'posts', 'rpc/search_community_posts', 'posts', 'posts', 'posts'])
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
  // The words, the nickname and the function, then two of the words, the titles and the text as typed.
  assert.equal(h.calls.length, 6)
  assert.ok(most >= 3)
})

test('the function is asked for fifty rows with the first reads, and for a hundred at a time after that', async () => {
  const rows = Array.from({ length: 170 }, (_, i) => post(i, `Pool ${i}`)), h = community({ rows })
  const asked = () => h.calls.filter(call => call.path !== 'posts').map(call => [call.body.offset_in, call.body.limit_in])
  await h.fetchPosts({ search: 'pool', reset: true })
  assert.deepEqual(paths(h).slice(0, 3), ['posts', 'posts', 'rpc/search_community_posts'])
  assert.deepEqual(asked(), [[0, 50]])
  for (let page = 1; h.hasMore.value && page < 20; page++) await h.fetchPosts({ search: 'pool', page })
  assert.equal(h.posts.value.length, 170)
  assert.deepEqual(asked(), [[0, 50], [50, 100], [150, 100]])
})

test('a pinned topic that only the function finds stands behind the pinned ones that were read, before all others', async () => {
  const pinned = post(700, 'Physics rules', { is_pinned: true }), known = post(701, 'Rules for every cs topic', { is_pinned: true })
  const h = community({ rows: [...Array.from({ length: 12 }, (_, i) => post(i, `A cs question ${i}`)), pinned, known] })
  await h.fetchPosts({ search: 'cs', reset: true })
  assert.deepEqual(titles(h).slice(0, 3), [known.title, pinned.title, 'A cs question 0'])
  assert.equal(new Set(h.posts.value.map(row => row.id)).size, 14)
  // The same on a page that is full without the function, where its answer is there before the reads are.
  const search = loadSearchModule()('search')
  let answered
  const answer = new Promise(resolve => { answered = resolve })
  const full = community({ rows: [...Array.from({ length: 45 }, (_, i) => post(i, `A cs question ${i}`)), pinned, known], file: async () => ({
    ...search,
    searchCommunity: (text, reads) => search.searchCommunity(text, {
      ...reads,
      read: async (...args) => { await answer; return reads.read(...args) },
      today: async (...args) => { const rows = await reads.today(...args); answered(); return rows },
    }),
  }) })
  await full.fetchPosts({ search: 'cs', reset: true })
  assert.deepEqual(titles(full).slice(0, 3), [known.title, pinned.title, 'A cs question 0'])
  for (let page = 1; full.hasMore.value && page < 9; page++) await full.fetchPosts({ search: 'cs', page })
  assert.equal(full.posts.value.length, 47)
})

/** Reads a search to its last page and gives what the first one said was meant. */
async function readAll(h, search) {
  await h.fetchPosts({ search, reset: true })
  const meant = h.meant.value
  for (let page = 1; h.hasMore.value && page < 20; page++) await h.fetchPosts({ search, page })
  assert.deepEqual(h.meant.value, meant, 'a later page changed what was meant')
  return meant
}

test('a word that somebody wrote never brings a topic that only holds a guess', async () => {
  // A right word that is a step from another one, a slip, pinyin that is a name, a word in another language, a part.
  for (const [query, held, guess] of [
    ['contrast', 'Contrast agent for the MRI', 'Contract with a landlord'], ['libarry', 'Libarry Lane', 'The library'], ['朝市', '周末朝市', '附近超市哪家好'],
    ['youyong', 'Youyong Club', '哪里可以游泳'], ['消费', '香槟消费高吗', '小费给多少'],
  ]) {
    const h = community({ rows: [...Array.from({ length: 60 }, (_, i) => post(i, `${guess} ${i}`)), post(900, held)] })
    assert.deepEqual(await readAll(h, query), [], query)
    assert.deepEqual(titles(h), [held], query)
  }
})

test('where nobody wrote a word, one more read asks for the guess, and the page says what was meant', async () => {
  const h = community({ rows: Array.from({ length: 170 }, (_, i) => post(i, `The library ${i}`)) })
  await h.fetchPosts({ search: 'Libarry', reset: true })
  assert.deepEqual(h.meant.value, [{ typed: 'Libarry', meant: 'library' }])
  assert.deepEqual(paths(h), ['posts', 'posts', 'rpc/search_community_posts', 'posts'])
  assert.equal(h.posts.value.length, 20)
  await readAll(h, 'Libarry')
  assert.equal(new Set(h.posts.value.map(row => row.id)).size, 170)
  // Both guesses in the one read.
  const two = community({ rows: [post(1, 'Library hours'), post(2, 'Academic calendar'), post(3, 'Piano')] })
  assert.deepEqual(await readAll(two, 'libarry calender'), [{ typed: 'libarry', meant: 'library' }, { typed: 'calender', meant: 'calendar' }])
  assert.equal(two.calls.length, 4)
  assert.deepEqual(new Set(titles(two)), new Set(['Library hours', 'Academic calendar']))
  // Nothing is said where nothing is shown, and where the word is right.
  for (const [query, rows] of [['libarry', [post(1, 'Piano')]], ['library', [post(1, 'The library')]]]) assert.deepEqual(await readAll(community({ rows }), query), [], query)
})

test('beside a word that many topics hold, an old topic with the other word as typed is found before anything is guessed', async () => {
  const rows = [...Array.from({ length: 60 }, (_, i) => post(i, `Bike ${i}`)), post(800, 'Library tour'), post(900, 'Monday', { content: 'The libarry sign.' })]
  const h = community({ rows })
  assert.deepEqual(await readAll(h, 'bike libarry'), [])
  assert.ok(titles(h).includes('Monday') && !titles(h).includes('Library tour'))
  // Where nobody wrote it, the read for the guess brings its topic however many hold the other word.
  const slip = community({ rows: rows.slice(0, -1) })
  await slip.fetchPosts({ search: 'bike libarry', reset: true })
  assert.deepEqual(slip.meant.value, [{ typed: 'libarry', meant: 'library' }])
  assert.ok(titles(slip).includes('Library tour'))
})

test('an answer of the function that is there in time counts for whether somebody wrote the word', async () => {
  const search = loadSearchModule()('search')
  let answered
  const answer = new Promise(resolve => { answered = resolve })
  // Only the function looks inside words.
  const h = community({ rows: [post(1, 'Unlibarryish'), post(2, 'The library')], file: async () => ({
    ...search,
    searchCommunity: (text, reads) => search.searchCommunity(text, {
      ...reads,
      read: async (...args) => { await answer; return reads.read(...args) },
      today: async (...args) => { const rows = await reads.today(...args); answered(); return rows },
    }),
  }) })
  assert.deepEqual(await readAll(h, 'libarry'), [])
  assert.deepEqual(titles(h), ['Unlibarryish'])
})

test('where the function answers late with the word as typed, the line does not say that nothing was found for it', async () => {
  let answer
  const answering = new Promise(resolve => { answer = resolve })
  const h = community({ rows: [post(1, 'Unlibarryish'), post(2, 'The library')], answer: async call => { if (call.path !== 'posts') await answering } })
  const search = h.fetchPosts({ search: 'libarry', reset: true })
  await until(() => h.calls.length === 4)
  answer()
  await search
  assert.deepEqual(titles(h), ['The library', 'Unlibarryish'])
  assert.deepEqual(h.meant.value, [])
})

test('a slip in a word that no list has is found by the word the topics hold', async () => {
  for (const [query, title, meant] of [
    ['planatarium', 'Planetarium tickets', 'planetarium'], ['calculas', 'Help with calculus', 'calculus'], ['walmat', 'Walmart on a Sunday', 'walmart'],
    ['Hackilinois', 'HackIllinois team', 'hackillinois'], ['cozard', 'Cozad competition', 'cozad'], ['gazebso', 'Two gazebos', 'gazebo'],
  ]) {
    const h = community({ rows: [post(1, title), post(2, 'Piano to give away'), post(3, 'Plan for calm walks')] })
    assert.deepEqual(await readAll(h, query), [{ typed: query, meant }], query)
    assert.deepEqual([titles(h), h.calls.length], [[title], 4], query)
  }
  // Beside a word that many topics hold, and in the one read that asks for the guess of another word too.
  const cars = Array.from({ length: 60 }, (_, i) => post(i, `Used car ${i}`)), agency = post(900, 'Monday', { content: 'Enterprise is closed.' })
  const h = community({ rows: [...cars, agency] })
  await h.fetchPosts({ search: 'enterprize car', reset: true })
  assert.deepEqual(h.meant.value, [{ typed: 'enterprize', meant: 'enterprise' }])
  assert.ok(titles(h).includes('Monday'))
  assert.equal(h.calls.length, 7)
  const both = community({ rows: [agency, post(901, 'The library'), post(902, 'Piano')] })
  assert.deepEqual(await readAll(both, 'enterprize libarry'), [{ typed: 'enterprize', meant: 'enterprise' }, { typed: 'libarry', meant: 'library' }])
  assert.deepEqual([new Set(titles(both)), both.calls.length], [new Set(['Monday', 'The library']), 4])
})

test('the pages of a slip in an unknown word go through all topics with the right one', async () => {
  const h = community({ rows: Array.from({ length: 130 }, (_, i) => post(i, `Hackathon ${i}`)) })
  assert.deepEqual(await readAll(h, 'hackathn'), [{ typed: 'hackathn', meant: 'hackathon' }])
  assert.equal(new Set(titles(h)).size, 130)
})

test('a word that somebody wrote, or that no word is near, brings nothing else and no line', async () => {
  const rows = [post(1, 'Planet of the apes'), post(2, 'Trombones to lend'), post(3, 'Piano'), post(4, 'Xiaomeng')]
  // No word is near, another first letter; a word of a list, pinyin, Chinese.
  for (const [query, calls] of [['xylophone', 4], ['prombone', 4], ['museum', 3], ['xiaoming', 3], ['注册', 3]]) {
    const h = community({ rows })
    assert.deepEqual([await readAll(h, query), titles(h), h.calls.length], [[], [], calls], query)
  }
  const written = community({ rows: [...Array.from({ length: 5 }, (_, i) => post(i, `Hackathon ${i}`)), post(90, 'Hackathn, as I typed it')] })
  assert.deepEqual(await readAll(written, 'hackathn'), [])
  assert.deepEqual([titles(written), written.calls.length], [['Hackathn, as I typed it'], 3])
})

test('where the read for a guess fails or hangs, the topics at hand stay, without the guess', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const rows = [...Array.from({ length: 3 }, (_, i) => post(i, `Pool ${i}`)), ...Array.from({ length: 3 }, (_, i) => post(10 + i, `Sublease ${i}`))]
  for (const query of ['pool sublase', 'pool hackathn']) {
    for (const hangs of [false, true]) {
      let reads = 0
      const h = community({ rows, answer: call => call.path !== 'posts' || ++reads < 3 ? undefined : hangs ? new Promise(() => {}) : { status: 500, code: '57014', message: 'canceling statement due to statement timeout' } })
      let done = false
      const search = h.fetchPosts({ search: query, reset: true }).finally(() => { done = true })
      await until(() => reads === 3)
      if (hangs) {
        await new Promise(resolve => setImmediate(resolve))
        t.mock.timers.tick(3_000)
        await until(() => done)
      }
      await search
      assert.deepEqual([titles(h), h.meant.value, h.fetchError.value], [['Pool 0', 'Pool 1', 'Pool 2'], [], ''], `${query}, ${hangs}`)
    }
  }
})

test('what was meant is gone with the next search, without words, and with the account', async () => {
  const rows = [post(1, 'The library'), post(2, POOL)]
  for (const leave of [h => h.fetchPosts({ search: 'pool', reset: true }), h => h.fetchPosts({ reset: true }), h => h.fetchPosts({ search: 'libarry', category: 'housing', reset: true }),
    h => h.invalidatePosts(), h => h.signOut()]) {
    const h = community({ rows, user: 'reader' })
    await h.fetchPosts({ search: 'libarry', reset: true })
    assert.equal(h.meant.value.length, 1)
    const leaving = leave(h)
    assert.deepEqual(h.meant.value, [], 'it stays until the answer comes')
    await leaving
    assert.deepEqual(h.meant.value, [])
  }
})

test('an old topic with the whole text comes before newer ones with a part of it', async () => {
  // An expired passport or visa, food of Chengdu, Ne Zha 2, sunglasses, a famous professor, a dress code.
  for (const [query, part] of [['护照过期', '护照'], ['签证过期', '签证'], ['成都小吃', '小吃'], ['哪吒2', 'Room 2,'], ['太阳镜', '太阳'], ['著名教授', '教授'], ['着装要求', '要求']]) {
    const h = community({ rows: [...Array.from({ length: 60 }, (_, i) => post(i, `${part} no. ${i}`)), post(900, 'A question', { content: `${query}?` })] })
    await h.fetchPosts({ search: query, reset: true })
    assert.equal(titles(h)[0], 'A question', query)
  }
})

test('the rows come in this order: pinned, the whole text in the title, anywhere, typed words and words for them', async () => {
  const rows = [
    post(1, 'Library tour'), post(2, 'A bike for sale'), post(3, 'Monday', { content: 'The bike libarry opens.' }), post(4, 'New bike libarry'),
    post(5, 'Bike rules', { is_pinned: true }), post(6, '\u81ea\u884c\u8f66'),
  ]
  const h = community({ rows })
  await h.fetchPosts({ search: 'bike libarry', reset: true })
  assert.deepEqual(titles(h), ['Bike rules', 'New bike libarry', 'Monday', 'A bike for sale', '\u81ea\u884c\u8f66'])
})

test('a nickname finds the topics of its author', async () => {
  const mango = post(2, 'Piano lessons', { profile: { nickname: 'Mango Tea' } })
  const h = community({ rows: [post(1, POOL), mango] })
  await h.fetchPosts({ search: 'mango', reset: true })
  assert.deepEqual(titles(h), ['Piano lessons'])
})

test('the line above the topics names no word that only blocked people wrote', async () => {
  const pool = post(1, 'Pool on campus'), blocked = title => post(2, title, { user_id: 'blocked' })
  const search = async (query, ...rows) => {
    const h = community({ rows, blocked: ['blocked'], user: 'reader' })
    await h.fetchPosts({ search: query, reset: true })
    return [titles(h), h.meant.value]
  }
  // A word that comes from the topics themselves, and one of the lists.
  assert.deepEqual(await search('pool zanzibr', pool, blocked('Zanzibars tonight')), [['Pool on campus'], []])
  assert.deepEqual(await search('pool libarry', pool, blocked('The library')), [['Pool on campus'], []])
  // Somebody else wrote it too, in other characters.
  assert.deepEqual((await search('pool zanzibr', pool, blocked('Zanzibars tonight'), post(3, 'ZANZIBAR trip')))[1], [{ typed: 'zanzibr', meant: 'zanzibar' }])
  assert.deepEqual((await search('食糖几点开', blocked('食堂'), post(3, '食堂幾點關門')))[1], [{ typed: '食糖', meant: '食堂' }])
  // What is left was found by another word for the guess, or by the other guess: the line names that one.
  assert.deepEqual(await search('libarry', blocked('The library'), post(3, '图书馆几点关门')), [['图书馆几点关门'], [{ typed: 'libarry', meant: '图书馆' }]])
  assert.deepEqual(await search('zanzibr', blocked('Zanzibar tonight'), post(3, 'Zanziber music')), [['Zanziber music'], [{ typed: 'zanzibr', meant: 'zanziber' }]])
  // Of two words the one that is left.
  assert.deepEqual((await search('zanzibr libarry', blocked('Zanzibars tonight'), post(3, 'The library')))[1], [{ typed: 'libarry', meant: 'library' }])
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
  assert.deepEqual(numbers, [1, 4])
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
  // A text with question words at an end is read as it stands and without them.
  assert.equal(kinds, 6)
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

test('an error in the code of the page is reported by its name alone, and the function answers', async () => {
  const report = name => [[{ name }, { tags: { source: 'plaza.search_direct' }, level: 'warning' }]]
  for (const [error, reports] of [
    [new TypeError('swiming pool is not a function'), report('TypeError')], [new RangeError('swiming pool'), report('RangeError')], [new SyntaxError('Invalid regular expression: /swiming pool/'), report('SyntaxError')],
    [new DOMException('The operation was aborted.', 'AbortError'), []], [new Error('search_replaced'), []],
  ]) {
    const h = community({ found, file: async () => ({ searchCommunity: () => async () => { throw error } }) })
    await h.fetchPosts({ ...asked, reset: true })
    assert.deepEqual([titles(h).length, h.fetchError.value, h.reports], [20, '', reports], String(error))
  }
})

test('an error where the words of the line are chosen costs the line, not the topics', async () => {
  const error = new TypeError('swiming pool is not a function'), rows = [post(1, POOL)]
  const h = community({ found, file: async () => ({ searchCommunity: () => async () => ({ rows, more: false, meant() { throw error } }) }) })
  await h.fetchPosts({ ...asked, reset: true })
  assert.deepEqual([titles(h), h.meant.value, h.fetchError.value, h.calls.length], [[POOL], [], '', 0])
  assert.deepEqual(h.reports, [[{ name: 'TypeError' }, { tags: { source: 'plaza.search_direct' }, level: 'warning' }]])
})

test('a file of the search that fails while it starts is reported by its name alone, one that did not come is not', async () => {
  for (const [error, reported] of [
    [new SyntaxError('Invalid regular expression: /pool/'), true], [new RangeError('Incorrect locale information provided'), true], [new ReferenceError('Intl is not defined'), true],
    [new TypeError('Failed to fetch dynamically imported module'), false],
  ]) {
    const reports = [], load = loader({ 'utils/sentry': { captureException: (...report) => reports.push(report) }, get 'search/index'() { throw error } })
    assert.equal(await load('search/load').loadSearch(), null)
    assert.equal(error.survived, true)
    assert.deepEqual(reports, reported ? [[{ name: error.name }, { tags: { source: 'search.load' }, level: 'warning' }]] : [], error.name)
  }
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
  await until(() => h.calls.length === 3)
  t.mock.timers.tick(9_999)
  assert.ok(h.calls.slice(0, 2).every(call => !call.signal.aborted))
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
  await until(() => h.calls.length === 3)
  const newer = h.fetchPosts({ search: 'pool', reset: true })
  assert.ok(h.calls.slice(0, 2).every(call => call.signal.aborted), 'the older search goes on')
  await newer
  assert.deepEqual(titles(h), [POOL])
  slow.go()
  await older
  assert.deepEqual(titles(h), [POOL])
  assert.equal(h.loading.value, false)
  assert.deepEqual(h.calls.filter(call => call.path !== 'posts').map(call => call.body.terms_in[0]), ['piano', 'pool'], 'the stopped search asked again')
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
  await until(() => h.calls.length === 3)
  h.signOut()
  assert.ok(h.calls.slice(0, 2).every(call => call.signal.aborted))
  slow.go()
  await search
  assert.deepEqual(h.posts.value, [])
  assert.equal(h.loading.value, false)
  assert.equal(h.fetchError.value, '')
  assert.equal(h.calls.length, 3)
})
