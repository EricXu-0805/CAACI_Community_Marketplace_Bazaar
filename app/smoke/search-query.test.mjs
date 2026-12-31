import test from 'node:test'
import assert from 'node:assert/strict'
import { HOSTILE, loadSearchModule } from './search-fixture.mjs'

/*
 * What the search of the web page makes of a query: the pieces it asks for, the expressions and terms that go to the
 * server, and the order of what comes back. The expressions run here as the page runs them; that PostgreSQL reads them
 * alike was tried on version 17 (they use nothing but classes, bounds, | and groups).
 */
const load = loadSearchModule()
const { adopted, isUnknown, readQuery, fold, stem } = load('search/query')
const { expression, forumTerms, anyTerm, oneStepFrom, twoPieces, typedText, marketTerms, marketPairs, nickname } = load('search/terms')
const { meantBy, orderRows, unheld } = load('search/order')
const { expandSearch, SEARCH_SYNONYMS } = load('utils'), { ALIASES, RIGHT, WORDS } = load('search/words')

/** Whether the server would give a text for a query, letters of either size alike. */
const asks = (query, text) => forumTerms(readQuery(query)).some(term => new RegExp(term, 'i').test(text))
const rowsFor = (query, ...rows) => orderRows(rows.map((row, i) => ({ i, ...(typeof row === 'string' ? { title: row } : row) })), readQuery(query),
  row => ({ title: row.title ?? '', body: row.body ?? '', name: row.name, pinned: row.pinned }), true).map(row => row.i)

const near = query => readQuery(query).pieces.flatMap(piece => piece.near)
const textOf = title => ({ title, body: '' })
/** The query as a search goes on with it after these titles were read. */
const after = (query, ...titles) => { const read = readQuery(query); return adopted(read, unheld(titles, read, textOf)) }

// ---- pieces --------------------------------------------------------------------------------------------------------
test('a question is cut into the things it asks for', () => {
  const pieces = query => readQuery(query).pieces.map(piece => piece.run ?? piece.own[0])
  assert.deepEqual(pieces('where can I buy a telescope near campus'), ['telescope', 'campus'])
  // "Where can one fly a kite": \u54ea\u91cc\u53ef\u4ee5\u653e\u98ce\u7b5d. Asking is no topic.
  assert.deepEqual(pieces('\u54ea\u91cc\u53ef\u4ee5\u653e\u98ce\u7b5d'), ['\u653e\u98ce\u7b5d'])
  // \u7fbd\u7ed2\u670d (down jacket) and \u6e38\u6cf3 (swimming) are words of the list and stay whole.
  assert.deepEqual(pieces('\u4e70\u7fbd\u7ed2\u670d\u548c\u6e38\u6cf3'), ['\u7fbd\u7ed2\u670d', '\u6e38\u6cf3'])
  // Nothing but little words: they are the question.
  assert.deepEqual(pieces('how to'), ['how to'])
  assert.deepEqual(pieces('   '), [])
})

test('one word goes out as it did, and a word in another spelling as both', () => {
  // \u98ce\u7b5d: kite.
  for (const query of ['desk', '\u98ce\u7b5d']) {
    assert.equal(readQuery(query).plain, true)
    assert.deepEqual(marketTerms(readQuery(query)), expandSearch(query))
  }
  for (const query of ['red desk', 'D\u00e9sk', '\u98a8\u7b8f', 'deks']) assert.equal(readQuery(query).plain, false, query)
})

test('the community is asked only for what gives a topic a place', () => {
  // The list of the app goes by "phone" alone and brings phones; the market takes them behind the phone plans.
  assert.ok(expandSearch('phone plan').includes('iphone'))
  assert.ok(marketTerms(readQuery('phone plan')).includes('iphone'))
  assert.equal(asks('phone plan', 'iPhone case'), false)
  assert.ok(asks('phone plan', 'Which phone plan do you have?'))
  // Words for the same thing do count: \u6c99\u53d1 is a couch, \u516c\u5bd3 an apartment.
  assert.ok(asks('couch', '\u6c99\u53d1'))
  assert.ok(asks('\u516c\u5bd3', 'Apartment to share'))
})

test('letters and numbers are found with or without the sign or the space between them', () => {
  for (const [query, ...texts] of [
    ['x15', 'Lens X-15', 'lens x 15', 'the X15 lens'], ['drop-in', 'Drop-in hours', 'drop in hours', 'dropin'],
    ['math 101', 'MATH 101 notes', 'math101'], ['tshirt', 'T-shirt swap'], ['o\'brien', 'O\u2019Brien Field', 'obrien field'],
  ]) for (const text of texts) assert.ok(asks(query, fold(text)), `${query}: ${text}`)
  assert.equal(asks('x15', 'the X150 lens'), false)
})

test('a word counts where a word begins, and a short one only as a word of its own', () => {
  for (const [query, text, found] of [
    ['tent', 'Tents to lend', true], ['tent', 'potential', false], ['oar', 'Two oars', true], ['oar', 'oarlock', false], ['oar', 'on board', false],
    ['r', 'R study group', true], ['r', 'art', false], ['7', 'room 7', true], ['7', 'room 17', false], ['room 7', 'room 70', true],
  ]) assert.equal(asks(query, text), found, `${query}: ${text}`)
  // A word of the lists may begin up to two letters into another one.
  assert.match('airport', new RegExp(expression('irport', true)))
  assert.doesNotMatch('airport', new RegExp(expression('irport')))
})

test('text with signs in it is found, and only that', () => {
  for (const [query, text, other] of [
    ['C++', 'Learning C++ together', 'Learning C together'], ['c#', 'C# meetup', 'C meetup'], ['node.js', 'Node.js talk', 'the node'],
    ['PLAN_42', 'Use code PLAN_42', 'plan 42'], ['b&w', 'B&W film', 'black and white'], ['.env', 'an .env file', 'envelope'],
  ]) {
    assert.ok(asks(query, text), `${query}: ${text}`)
    assert.equal(asks(query, other), false, `${query}: ${other}`)
    assert.deepEqual(rowsFor(query, other, text), [1])
  }
  // The signs of LIKE mean themselves.
  assert.deepEqual(marketTerms(readQuery('PLAN_42')), ['plan\\_42'])
  assert.equal(marketTerms(readQuery('100% wool'))[0], '100\\% wool')
  assert.ok(asks('\ud83c\udf55', 'Friday \ud83c\udf55 night'))
  assert.ok(asks('\u0448\u0430\u0445\u043c\u0430\u0442\u044b', '\u0428\u0430\u0445\u043c\u0430\u0442\u044b')) // chess, in Russian
})

test('numbers and signs alone count only where all of them stand together', () => {
  // \u6708 month, \u65e5 and \u53f7 day of the month.
  for (const [query, text, ...others] of [
    ['24/7', 'Open 24/7', '24 seats, 7 left', 'on 7/24', '124/7'], ['10:30', 'The bus at 10:30', '10 boxes, 30 lids', '10:35'],
    ['13\u65e5', '1\u670813\u65e5', '13 plates', '113\u65e5'], ['2\u670813\u65e5', '2 \u6708 13 \u65e5\u5230', '2 \u6708 1 \u65e5, 13 \u53f7', '12\u670813\u65e5'],
  ]) {
    assert.ok(asks(query, text), `${query}: ${text}`)
    assert.deepEqual(rowsFor(query, ...others, text), [others.length], query)
    for (const other of others) assert.equal(asks(query, other), false, `${query}: ${other}`)
  }
  // A day stays whole inside a longer question, however the day is said. \u805a\u9910: dinner together.
  assert.deepEqual(rowsFor('2\u670813\u53f7 \u805a\u9910', '13 \u4eba\u805a\u9910, 2 \u6708', '2\u670813\u65e5\u805a\u9910'), [1, 0])
  // A number beside a word is no answer by itself.
  assert.deepEqual(rowsFor('telescope 114', 'Room 114', 'Telescope 114 mm', 'Old telescope'), [1, 2])
})

test('traditional characters, accents and full-width letters are one with the plain ones', () => {
  // \u4f53\u80b2\u9986 and \u9ad4\u80b2\u9928: sports hall.
  assert.ok(asks('\u4f53\u80b2\u9986', '\u9ad4\u80b2\u9928'))
  assert.ok(asks('\u9ad4\u80b2\u9928', '\u4f53\u80b2\u9986'))
  assert.deepEqual(rowsFor('\u4f53\u80b2\u9986', 'Piano', '\u9ad4\u80b2\u9928\u5e7e\u9ede\u958b'), [1])
  for (const [query, text] of [['cliche', 'A CLICH\u00c9 or two'], ['clich\u00e9', 'one cliche'], ['\uff34\uff25\uff2e\uff34', 'a tent']]) assert.ok(asks(query, text), query)
  assert.ok(marketTerms(readQuery('\u9ad4\u80b2\u9928')).includes('\u4f53\u80b2\u9986'))
  assert.ok(marketTerms(readQuery('\u9ad4\u80b2\u9928')).includes('\u9ad4\u80b2\u9928'))
})

test('an English word is read as another one that is a step away, or two from eight letters on', () => {
  for (const [slip, meant] of [
    ['krannart', 'krannert'], ['calender', 'calendar'], ['appartment', 'apartment'], ['sublase', 'sublease'], ['libarry', 'library'], ['swiming', 'swimming'],
    ['licence', 'license'], ['theatre', 'theater'], ['freshmen', 'freshman'], ['adviser', 'advisor'], ['resturant', 'restaurant'], ['hangar', 'hanger'], ['tenis', 'tennis'], ['cozard', 'cozad'],
  ]) assert.deepEqual(near(slip), [meant], slip)
  // The same ending says nothing, the first letter is right, and a word that goes on for two letters is another one.
  for (const right of ['parenting', 'vomiting', 'hiding', 'scamming', 'coursera', 'aprking', 'river', 'bridge', 'learning', 'password', 'shopping', 'james', 'olivia', 'custom', 'customer', 'glass', 'chang']) {
    assert.deepEqual(near(right), [], right)
  }
})

test('a plural is read as its word, and an s that is no plural stays', () => {
  for (const pair of (
    // The word without the s is another one, or none.
    'news lens gas vegas bus plus class chess canvas campus tennis physics mathematics economics series species atlas always perhaps tips glass boss virus goods customs aids glasses '
    + 'movies:movie cookies:cookie hoodies:hoodie brownies:brownie pies:pie ties:tie '
    + 'buses:bus gases:gas lenses:lens classes:class campuses:campus canvases:canvas viruses:virus bosses:boss '
    + 'boxes:box taxes:tax dishes:dish brushes:brush watches:watch couches:couch quizzes:quiz waltzes:waltz sizes:size prizes:prize '
    + 'sublets:sublet leases:lease houses:house blouses:blouse courses:course licenses:license expenses:expense purses:purse '
    + 'batteries:battery groceries:grocery parties:party activities:activity libraries:library bakeries:bakery '
    + 'shoes:shoe tables:table bikes:bike desks:desk printers:printer keys:key '
    + 'bookshelves:bookshelf shelves:shelf knives:knife wives:wife loaves:loaf scarves:scarf gloves:glove potatoes:potato tomatoes:tomato tornadoes:tornado canoes:canoe toes:toe'
  ).split(' ')) {
    const [word, one = word] = pair.split(':')
    assert.equal(stem(word), one, word)
    assert.ok(asks(word, `about ${word} here`), `${word} is not found as typed`)
  }
  // What a topic holds is asked for, also where the plural is spelt otherwise.
  for (const [query, text, found] of [
    ['news', 'new phone for sale', false], ['news', 'campus news', true], ['lens', 'length of a lease', false], ['movies', 'movie night friday', true], ['movies', '电影院推荐', true],
    ['movies', 'need help to move a sofa', false], ['buses', 'the bus is late', true], ['quizzes', 'a quiz in class', true], ['sizes', 'a size too small', true],
    ['parties', 'a party tonight', true], ['puppies', 'puppy found', true],
    ['box', 'free boxes', true], ['gas', 'greenhouse gases', true], ['tax', 'the taxi is late', false], ['oar', 'oares', false],
    ['axes', 'throwing axes', true], ['axes', 'lost ax', true], ['ax', 'throwing axes', true], ['ashes', 'ashes to ashes', true], ['ash', 'ashes to ashes', true], ['aches', 'aches after a run', true],
    ['cs', 'cs225 study group', true], ['ece', 'ece110 notes', true], ['ios', 'ios18 beta', true], ['cs', 'csv files', false], ['cs', 'cs225b notes', true], ['r', 'r2 unit', false],
    ['goods', 'a good dentist', false], ['customs', 'custom keyboard', false], ['customs', '海关检查电脑吗', true], ['aids', 'first aid class', false],
    ['glasses', 'glass door broken', false], ['glasses', '配眼镜哪里便宜', true], ['眼镜', 'lost my glasses', true], ['taxis', 'a taxi to the airport', true], ['vegas', 'vegan food', false],
  ]) assert.equal(asks(query, text), found, `${query}: ${text}`)
  assert.deepEqual(near('movies'), [])
})

test('no English word of the lists is a slip, however short, nor is its plural', () => {
  const lines = WORDS.trim().split('\n').flatMap(line => line.split('|').map(word => word.split(':')[0]))
  const listed = [...SEARCH_SYNONYMS.flatMap(([key, list]) => [key, ...list]), ...lines].map(word => word.trim().toLowerCase())
  const words = new Set([...listed, ...listed.flatMap(word => word.split(' '))].filter(word => /^[a-z]+(?: [a-z]+)*$/.test(word)))
  assert.ok(words.size > 500)
  const guessed = [...words].flatMap(word => (word.endsWith('s') ? [word] : [word, `${word}s`]))
    .filter(word => readQuery(word).pieces.some(piece => piece.near.length || isUnknown(piece)))
  assert.deepEqual(guessed, [])
})

test('no right word is a slip, nor is its plural', () => {
  const words = RIGHT.trim().split(/\s+/)
  assert.ok(words.length > 500)
  assert.deepEqual(words, [...new Set(words)].sort())
  assert.deepEqual(words.filter(word => stem(word) !== word), [], 'the rule for plurals covers these')
  const guessed = words.flatMap(word => [word, `${word}${word.endsWith('s') ? 'es' : 's'}`]).filter(word => readQuery(word).pieces.some(piece => piece.near.length || isUnknown(piece)))
  assert.deepEqual(guessed, [])
  // Being right is all the list says: it brings no other words.
  assert.deepEqual(readQuery('stoves').pieces, [{ own: ['stove'], same: [], near: [], typed: undefined }])
})

test('a question of single characters asks for them, and never for its question words', () => {
  const asking = /怎么|什么|哪|么/
  for (const [query, ...wanted] of [
    ['税怎么报', '税', '报'], ['课怎么退', '课', '退'], ['课怎么选？', '课', '选'], ['猫怎么养', '猫', '养'], ['票在哪买', '票'], ['票在哪儿买', '票'], ['药哪里买', '药'], ['分怎么算', '分', '算'], ['稅怎麼報', '税', '报'],
  ]) {
    const read = readQuery(query)
    assert.deepEqual(read.pieces.map(piece => piece.own), wanted.map(word => [word]), query)
    for (const term of forumTerms(read)) assert.doesNotMatch(term, asking, query)
    // The market sends the text as it was typed too, which nothing may be lost of.
    for (const term of marketTerms(read)) if (term !== read.text && term !== query) assert.doesNotMatch(term, asking, query)
  }
  // A single character brings its other words, as anywhere.
  assert.ok(readQuery('车怎么修').pieces[0].same.includes('car'))
  // The question itself is asked for besides, as it stands, without the sign at its end.
  for (const query of ['税怎么报', '課怎麼選？', '3路在哪']) assert.equal(readQuery(query).asked, fold(query).replace('?', ''), query)
  // A number stays with its character, and 吗 leaves the one before it alone.
  for (const [query, ...wanted] of [['3路在哪', '3路'], ['2号怎么走', '2号'], ['猫可以养吗', '猫', '养'], ['床可以退吗', '床'], ['哪吒', fold('哪吒')]]) {
    assert.deepEqual(readQuery(query).pieces.map(piece => piece.own[0]), wanted, query)
  }
  // No question of these kinds: the phrase is asked for as it is, two characters by two. Nor does anybody ask for 人 or 钱.
  for (const query of ['一个人', '有没有人', '多少钱', '一个月', '推荐人', '没有网', '几号楼', '好不好吃', '人怎么去', '钱怎么办']) {
    assert.deepEqual(readQuery(query).pieces.map(piece => piece.run ?? piece.own[0]), [query], query)
  }
  // Little words without a question are asked for in pairs, and a question word alone as it stands.
  assert.deepEqual(readQuery('不在').pieces.map(piece => piece.own), [['不在']])
  assert.deepEqual(readQuery('怎么办').pieces.map(piece => piece.own), [['怎么办']])
  assert.deepEqual(readQuery('在哪买').pieces.map(piece => piece.own), [['在哪买']])
})

test('a word with a sign in it that no list has is looked up without the sign', () => {
  const read = query => readQuery(query).pieces
  assert.deepEqual(read('wi-fi').map(({ same, near }) => ({ same, near })), read('wifi').map(({ same, near }) => ({ same, near })))
  assert.ok(asks('wi-fi', 'wifi down again') && asks('Wi-Fi', 'wi-fi down again') && asks('wi-fi', '宿舍网络太慢'))
  for (const term of marketTerms(readQuery('wifi'))) assert.ok(marketTerms(readQuery('wi-fi')).includes(term), term)
  // One that is known with its sign stays as it is, and so does one that no list knows without it.
  assert.ok(asks('driver\'s license', '驾照'))
  assert.deepEqual(read('node.js').map(piece => piece.same), [[]])
})

test('a hyphen between two words brings what a space brings', () => {
  const words = query => readQuery(query).pieces.map(({ same, parts, partsSame }) => ({ same, parts, partsSame }))
  const phrases = WORDS.split(/[\n|]/).filter(word => /^[a-z]+(?: [a-z]+)+$/.test(word))
  assert.ok(phrases.length > 100)
  // "i-card" and "hot-pot" are listed in one word too, which is what a sign between them stands for first.
  for (const phrase of [...phrases, 'late night food']) {
    const joined = phrase.replace(' ', '-')
    if (readQuery(phrase.replace(' ', '')).pieces.some(piece => piece.same.length)) continue
    assert.deepEqual(words(joined), words(phrase), joined)
    for (const term of marketTerms(readQuery(phrase))) if (term !== phrase) assert.ok(marketTerms(readQuery(joined)).some(sent => sent === term) || marketTerms(readQuery(joined)).length === 12, `${joined}: ${term}`)
  }
  assert.deepEqual(readQuery('check-in').pieces[0].own, ['check\u0001in', 'checkin'])
})

test('right words of campus life are no slips, and are found in the other language', () => {
  for (const [query, text] of [['sushi', '寿司店推荐'], ['dance class', '哪里可以学跳舞'], ['peoria charter', '包车去机场'], ['walmart', '沃尔玛几点关门'], ['planetarium', '天文馆门票'], ['calculus', '微积分作业'], ['apostille', '海牙认证怎么办'],
    ['christian fellowship', '周五团契'], ['bible study', '基督教活动'], ['mouse pad', '鼠标垫'],
    ['舞蹈', 'dance practice'], ['寿司', 'sushi for two']]) {
    assert.deepEqual(near(query), [], query)
    if (/[a-z]/.test(query)) assert.ok(asks(query, text), `${query}: ${text}`)
  }
  for (const [query, text] of [['滑鼠', '鼠标坏了'], ['螢幕', '显示器推荐'], ['印表機', '打印机没墨'], ['軟體', '软件下载'], ['雪櫃', '二手冰箱'], ['泊車', '停车问题'], ['隨身碟', '捡到一个 U盘'], ['bycicle', 'bicycle repair'],
    ['幼稚園', '附近幼儿园推荐'], ['冷氣機', '空调坏了'], ['影印機', '打印机没墨'], ['列印機', '打印机没墨'], ['滑鼠墊', '鼠标垫团购'], ['履歷', '简历修改'], ['外送推薦', '外卖推荐']]) assert.ok(asks(query, fold(text)), `${query}: ${text}`)
})

test('a Chinese word is read as another one that sounds alike, shares a character in its place and leaves nothing over', () => {
  for (const [slip, meant] of [
    ['食糖几点开', '食堂'], ['行礼箱', '行李箱'], ['床电', '床垫'], ['图书管', '图书馆'], ['役苗', '疫苗'], ['打役苗', '疫苗'], ['朝市', '超市'], ['手技', '手机'], ['截至', '截止'],
    ['由泳', '游泳'],
  ]) assert.deepEqual(near(slip), [meant], slip)
  for (const right of ['蟑螂', '西雅图', '波士顿', '大一', '大一新生', '不喜欢', '不吸烟', '没手技', '学习压力大', '注册', '亚裔', '音响', '汽车', '电车', '充电宝', '任天堂', '报道']) {
    assert.deepEqual(near(right), [], right)
  }
})

test('pinyin is read where all of it is words', () => {
  for (const [typed, ...meant] of [['youyong', '游泳'], ['bo wu guan', '博物馆'], ['zufangyajin', '租房', '押金']]) for (const word of meant) assert.ok(near(typed).includes(word), typed)
  for (const other of ['headache', 'obama', 'xiaoming']) assert.deepEqual(near(other), [], other)
})

test('what the list of the app gives for a word as it stands counts for it', () => {
  assert.equal(asks('campus shooting', '购物逛街'), false)
  for (const car of ['汽车', '电车']) {
    assert.ok(asks(car, 'used car for sale: toyota camry 2015'), car)
    assert.ok(asks(car, 'which car dealer is honest?'), car)
    assert.equal(asks(car, '自行车出售'), false, car)
  }
  assert.deepEqual(rowsFor('汽车', '自行车出售', 'Used car for sale', '骑车去哪里好'), [1])
  // Looking for a place to live.
  for (const home of ['租房避坑指南', '公寓什么时候开始找', 'best apartment near the quad?', 'subletting for the summer', '转租需要房东同意吗']) assert.ok(asks('找房子', home), home)
})

test('a space before or behind a word of the lists means that the word begins or ends there', () => {
  // \u8f6c\u79df: sublease, with " lease" in its list; \u62fc\u8f66: carpool, with "rides ".
  for (const [query, text, found] of [
    ['\u8f6c\u79df', 'please help me choose a laptop', false], ['\u8f6c\u79df', 'how do i break my lease early?', true], ['\u8f6c\u79df', 'lease signing', true],
    ['\u62fc\u8f66', 'bridesmaid dress', false], ['carpool', 'bridesmaid dress', false], ['\u62fc\u8f66', 'rides from campus every sunday', true], ['\u62fc\u8f66', 'need a ride on friday', true],
  ]) assert.equal(asks(query, text), found, `${query}: ${text}`)
  assert.deepEqual(rowsFor('\u8f6c\u79df', { title: 'Question', body: 'Please help.' }, { title: 'Summer', body: 'Subletting my room.' }), [1])
  assert.match('my lease', new RegExp(expression(' lease', true)))
  assert.doesNotMatch('please', new RegExp(expression(' lease', true)))
  assert.doesNotMatch('bridesmaid', new RegExp(expression('rides ', true)))
  assert.match('airport', new RegExp(expression('irport', true)))
})

test('a phrase of the lists is found with a sign between its words, with none, and with s or \'s on a word', () => {
  for (const [query, text] of [
    ['part time job', 'part-time job on campus'], ['driver license', 'driver\'s license test'], ['driver license', 'drivers license test'], ['full time job', 'full-time job offers'],
    ['on campus job', 'on-campus job openings'], ['check in', 'dorm check-in time'], ['move out', 'move-out cleaning'], ['used car', 'used-car dealer'],
    ['spring break', 'spring-break plans'], ['hot pot', 'electric hotpot'], ['drop a class', 'dropping a class after week 8'], ['car insurance', 'insurance for my car'],
  ]) assert.ok(asks(query, text), `${query}: ${text}`)
  assert.equal(asks('part time job', 'apartment for rent'), false)
  // The single words count, but less than the phrase.
  assert.deepEqual(rowsFor('car insurance', 'Insurance for my car', 'Piano', 'Car insurance quotes'), [2, 0])
  assert.deepEqual(rowsFor('part time job', { title: 'Hours', body: 'What time is it?' }, { title: 'Hiring', body: 'A part-time job.' }), [1, 0])
})

test('a character beside a known word belongs to it, and the known word alone counts less', () => {
  const pieces = query => readQuery(query).pieces.map(piece => piece.run ?? piece.own[0])
  // Teacher Li and Zhang, Professor Wang, a phone case, a letter of recommendation, a bar, an internet cafe, tai chi.
  for (const word of ['\u674e\u8001\u5e08', '\u5f20\u8001\u5e08', '\u738b\u6559\u6388', '\u624b\u673a\u58f3', '\u63a8\u8350\u4fe1', '\u9152\u5427', '\u7f51\u5427', '\u592a\u6781\u62f3']) {
    assert.deepEqual(pieces(word), [word])
    assert.ok(asks(word, `\u6c42\u95ee${word}`), word)
  }
  assert.deepEqual(pieces('\u5b66\u6821\u9644\u8fd1\u7684\u9152\u5427'), ['\u5b66\u6821', '\u9152\u5427'])
  assert.deepEqual(pieces('\u6559\u6388\u63a8\u8350\u4fe1'), ['\u6559\u6388', '\u63a8\u8350\u4fe1'])
  // A question word is still cut where it is none of these: "which bar is good", "looking for a teacher".
  assert.deepEqual(pieces('\u54ea\u5bb6\u9152\u5427\u597d\u5427'), ['\u9152\u5427'])
  assert.deepEqual(pieces('\u627e\u8001\u5e08'), ['\u8001\u5e08'])
  assert.deepEqual(pieces('\u63a8\u8350\u8001\u5e08'), ['\u8001\u5e08'])
  assert.ok(asks('\u592a\u6781\u62f3', '\u6709\u4eba\u6253\u592a\u6781\u5417'))
  // The teacher's name in the text of a topic comes before topics about teachers in general.
  assert.deepEqual(rowsFor('\u674e\u8001\u5e08', '\u8001\u5e08\u63a8\u8350', { title: '\u6c42\u95ee', body: '\u674e\u8001\u5e08\u8bb2\u5f97\u5f88\u6e05\u695a' }, '\u674e\u8001\u5e08\u7684\u8bfe'), [2, 1, 0])
  assert.deepEqual(rowsFor('\u624b\u673a\u58f3', 'iPhone 15', '\u624b\u673a\u58f3\u4e00\u4e2a'), [1, 0])
})

test('the longer word is the one that was meant, and a word of two meanings asks for both', () => {
  // A parking space to rent, however it is said, is no rented car and no taxi.
  for (const [query, text, found] of [
    ['\u79df\u8f66\u4f4d', '\u8f66\u4f4d\u8f6c\u79df', true], ['\u79df\u8f66\u4f4d', '\u79df\u8f66\u53bb\u829d\u52a0\u54e5', false], ['\u51fa\u79df\u8f66\u4f4d', '\u8f66\u4f4d\u51fa\u79df', true],
    ['\u51fa\u79df\u8f66\u4f4d', '\u51fa\u79df\u8f66\u53bb\u673a\u573a', false], ['\u6c42\u79df\u8f66\u4f4d', '\u505c\u8f66\u95ee\u9898', true],
    // The words of Taiwan and Hong Kong for a taxi, a bus, a copy, a laptop, renting, health insurance and the underground.
    ['\u8a08\u7a0b\u8eca', '\u6253\u8f66\u53bb\u673a\u573a', true], ['\u7684\u58eb', '\u51fa\u79df\u8f66\u53bb\u673a\u573a', true], ['\u516c\u8eca', '\u516c\u4ea4\u600e\u4e48\u5750', true],
    ['\u5f71\u5370', '\u54ea\u91cc\u53ef\u4ee5\u6253\u5370', true], ['\u5217\u5370', '\u54ea\u91cc\u53ef\u4ee5\u6253\u5370', true], ['\u7b46\u96fb', '\u7535\u8111\u63a8\u8350', true],
    ['\u79df\u5c4b', '\u79df\u623f\u6c42\u52a9', true], ['\u5065\u4fdd', '\u533b\u4fdd\u600e\u4e48\u7528', true], ['subway', '\u5730\u9435\u600e\u4e48\u5750', true],
    ['where to park', '\u505c\u8f66\u95ee\u9898', true], ['where to park', '\u516c\u56ed\u91ce\u9910', true], ['how cold does it get', '\u51ac\u5929\u591a\u51b7', true], ['i have a cold', '\u611f\u5192\u4e86\u5403\u4ec0\u4e48', true],
    // Alone or in the phrase of the list these three mean their line; in any other sentence they are words like any.
    ['break', '\u653e\u5047\u5b89\u6392', true], ['winter break', '\u5bd2\u5047\u5b89\u6392', true], ['break up', '\u653e\u5047\u5b89\u6392', false], ['lunch break', '\u653e\u5047\u5b89\u6392', false],
    ['free', '\u514d\u8d39\u5bb6\u5177', true], ['free food', '\u514d\u8d39\u98df\u7269', true], ['are you free tonight', '\u514d\u8d39\u5bb6\u5177', false],
    ['show', '\u8bdd\u5267\u6f14\u51fa', true], ['show me the way', '\u8bdd\u5267\u6f14\u51fa', false],
  ]) assert.equal(asks(query, text), found, `${query}: ${text}`)
})

test('a usual word that holds a little word is one word, and a single character is never cut off', () => {
  const pieces = query => readQuery(query).pieces.map(piece => piece.run ?? piece.own[0])
  for (const [query, ...wanted] of [
    ['护照过期', '护照', '过期'], ['成都小吃', '成都', '小吃'], ['着装要求', '着装', '要求'], ['太阳镜', '太阳镜'], ['归还教材', '归还', '教材'],
    ['台湾小吃', '台湾', '小吃'], ['台灣同學', '台湾', '同学'],
    // The list has none of these: "my cat", a name.
    ['我的猫', '的猫'], ['都昌', '都昌'],
    // "Cars and tablets" says nothing of peace.
    ['车和平板', '车', '平板'],
    // Beside a number the Chinese is not lost.
    ['在哪 225', '在哪 225'],
  ]) assert.deepEqual(pieces(query), wanted, query)
  assert.equal(readQuery('护照过期怎么办').asked, '护照过期')
  assert.equal(readQuery('请问签证过期了吗').asked, '签证过期')
})

test('three digits or more are asked for by themselves, one or two belong to the word beside them', () => {
  const pieces = query => readQuery(query).pieces.map(piece => piece.own[0])
  for (const [query, ...wanted] of [['8843表', '8843表'], ['225', '225'], ['哪吒2', fold('哪吒2')], ['沙发2个', '沙发2'], ['2个沙发', '沙发'], ['3室2厅', '3室2厅']]) assert.deepEqual(pieces(query), wanted, query)
  assert.ok(asks('I-20', 'i-20 travel signature'))
  // The number of a form says enough alone, that of a bus does not.
  assert.deepEqual(rowsFor('8843表', 'Form 8843, who has to file it?', '8843表怎么填', '课表', 'Piano'), [1, 0])
  assert.deepEqual(rowsFor('100路在哪', '100路公交改线了', '100块出台灯', '路过食堂看到一只猫'), [0])
  // One character behind it is one piece with the number where a question word or the end follows, and only there.
  for (const [query, ...wanted] of [
    ['100路在哪', '100路'], ['100路怎么坐', '100路'], ['100路', '100路'], ['100路？', '100路'], ['22路怎么坐', '22路', '坐'], ['1040税怎么报', '1040税'],
    ['图书馆 100路', '100路', '图书馆'], ['沙发100元', '沙发', '100'], ['转租800元', '转租', '800'], ['2026秋', '2026', '秋'],
    ['100路公交', '100', '路公交'], ['911是什么', '911是什么'], ['100在哪里', '100在哪里'], ['2026年春天', '2026', '年春天'],
  ]) assert.deepEqual(readQuery(query).pieces.map(piece => piece.run ?? piece.own[0]), wanted, query)
  // The number of a course stays with its subject, whatever stands behind it.
  for (const subject of ['cs', 'ece', 'math', 'stat', 'chem', 'econ', 'phys', 'is', 'ds']) {
    for (const course of [`${subject}225`, `${subject} 225`, `${subject} 225 `]) {
      for (const behind of ['课', '书', '题', '表', '作业', '怎么样', '难吗', '在哪', '']) {
        assert.ok(readQuery(course + behind).pieces.some(piece => piece.own[0] === `${subject}225`), course + behind)
      }
    }
  }
  assert.deepEqual(pieces('is 100 dollars too much'), ['100', 'dollar', 'too', 'much'])
  assert.deepEqual(rowsFor('哪吒2', 'Room 2', '哪吒', '哪吒 2 有人看吗'), [2, 1])
  // Where nobody writes the number, the word counts as if it had been typed alone.
  assert.deepEqual(rowsFor('沙发2', 'Sofa', 'Desk 2'), [0])
})

test('words of Taiwan and Hong Kong and other names bring what the word they stand for brings', () => {
  const brings = word => new Set([word, ...readQuery(word).pieces[0].same])
  // An English word is in no list of other names, it only brings them.
  for (const [word, main] of ALIASES) assert.deepEqual(brings(word), new Set([...brings(main), word]), word)
  for (const [one, other] of [['报到', '报道'], ['夜宵', '宵夜'], ['宵夜', '消夜'], ['音箱', '音响'], ['家具', '家居'], ['租房', '住房']]) assert.ok(brings(one).has(other) && brings(other).has(one), one)
  assert.ok(asks('speaker', '二手音响') && asks('音响', 'Speaker for sale') && asks('家居', 'Used furniture'))
  const cars = expandSearch('车').slice(1), bikes = new Set(marketTerms(readQuery('自行车')))
  for (const bike of ['脚踏车', '腳踏車']) for (const term of marketTerms(readQuery('自行车')).slice(0, 8)) assert.ok(marketTerms(readQuery(bike)).includes(term), `${bike}: ${term}`)
  assert.ok(bikes.has('bike') && bikes.has('bicycle'))
  for (const word of ['脚踏车', '腳踏車', '单车', '單車', '机车', '機車', '计程车', '計程車', '的士', '公车']) {
    for (const car of cars) assert.equal(marketTerms(readQuery(word)).includes(car), false, `${word}: ${car}`)
  }
  // Typed by itself the character does mean a car.
  assert.ok(marketTerms(readQuery('机车 车')).includes('car'))
})

test('a part of a word brings no other words, and the known word in a longer one counts in full where nobody writes that', () => {
  assert.equal(asks('校车', 'used car for sale'), false)
  assert.equal(asks('图书管', 'textbook for sale'), false)
  assert.equal(asks('床电', 'bed frame'), false)
  assert.deepEqual(rowsFor('图书管', 'Textbook', '图书馆几点关门'), [1])
  // A phone case nobody has: the phone stands before a row about a red thing.
  assert.deepEqual(rowsFor('红色 手机壳', { title: '求助', body: '红色' }, '手机'), [1, 0])
  const pieces = query => readQuery(query).pieces.map(piece => piece.run ?? piece.own[0])
  assert.deepEqual(pieces('想把手机固定住'), ['手机', '固定住'])
  assert.deepEqual(pieces('冰箱里'), ['冰箱'])
  assert.ok(asks('毕业证书', '毕业证丢了'))
})

test('a word of two meanings brings only the one that was meant', () => {
  for (const [query, text, found] of [
    ['tips for finals', '小费给多少', false], ['tips', '小费给多少', false], ['tip', '小费给多少', true], ['office hours', '餐馆营业时间', false], ['office hours', '答疑时间', true],
    ['hours', '餐馆营业时间', true], ['master bedroom', '硕士申请', false], ['master bedroom', '主卧出租', true], ['research park', '公园野餐', false], ['google drive', '开车去芝加哥', false],
    ['extension cord', '签证延期', false], ['self defense', '答辩', false], ['新生入学', '小学怎么报名', false], ['入学', '开学第一天', true], ['留学', '交换二手书', false],
    // The words of Taiwan.
    ['脚踏車', '自行车出售', true], ['脚踏車', 'used toyota camry', false], ['機車', '摩托车', true], ['機車', 'used toyota camry', false], ['網路', '宽带哪家好', true],
    ['冷氣', '空调坏了', true], ['超商', '便利店几点关门', true], ['便當', '盒饭团购', true], ['捷運', '地铁怎么坐', true],
  ]) assert.equal(asks(query, text), found, `${query}: ${text}`)
})

test('the text as typed is asked for without the question words around it', () => {
  // "Where can one fly a kite", and a name no list has.
  assert.equal(readQuery('\u54ea\u91cc\u53ef\u4ee5\u653e\u98ce\u7b5d').asked, '\u653e\u98ce\u7b5d')
  assert.equal(readQuery('where can I buy a telescope near campus').asked, 'telescope near campus')
  assert.equal(readQuery('Pool party').asked, 'pool party')
  const name = '\u5b66\u751f\u4f1a\u62db\u65b0', [, text] = /title\.imatch\."([^"]*)"/.exec(typedText(readQuery(name))[0])
  assert.match(`${name}\u901a\u77e5`, new RegExp(text))
  assert.doesNotMatch('\u5b66\u751f\u7684\u95ee\u9898', new RegExp(text))
  // Of rows that share two characters with the name, none is an answer beside the row that has it.
  assert.deepEqual(rowsFor(name, ...Array.from({ length: 50 }, (_, i) => `\u5b66\u751f\u7684\u95ee\u9898 ${i}`), `${name}\u901a\u77e5`), [50])
})

// ---- bounds --------------------------------------------------------------------------------------------------------
test('whatever is typed: short addresses, whole expressions, terms the server takes', () => {
  for (const text of HOSTILE) {
    const name = JSON.stringify(text.slice(0, 30)), query = readQuery(text), terms = forumTerms(query)
    assert.ok(query.pieces.length <= 12 && query.text.length <= 100, name)
    assert.ok(terms.length <= 8, name)
    const again = adopted(query, query.pieces.filter(piece => piece.near.length))
    const conditions = [anyTerm(query, terms), anyTerm(query, terms, ['title']), twoPieces(query), ...typedText(query), anyTerm(again, forumTerms(again)), anyTerm(query, [...forumTerms(again), oneStepFrom(query, 'planatarium')])]
    for (const condition of terms.length ? conditions : []) {
      assert.ok(encodeURIComponent(condition).length <= 4000, name)
      // One expression a column and what joins them: nothing typed stands outside the quotes, and no quote inside.
      assert.match(condition.replace(/(?:title|content|content_i18n->>en)\.imatch\."[^"\\]*"/g, '!'), /^(?:!|,|\)|(?:and|or)\()*$/, name)
      for (const [, asked] of condition.matchAll(/imatch\."([^"]*)"/g)) {
        new RegExp(asked)
        // Nothing repeats but a bound of its own: no group and no class goes without end.
        assert.doesNotMatch(asked.replace(/\[[^\]]\]|\[(?:\[-`|\^?[^\]]*)\]/g, '.'), /[*+]|\{(?!0,2\})/, name)
      }
    }
    if (nickname(query)) assert.ok(encodeURIComponent(nickname(query)).length < 1500 && new RegExp(nickname(query)), name)
    for (const list of [marketTerms(query), marketPairs(query), marketTerms(again)]) {
      assert.ok(list.length <= 12, name)
      for (const term of list) assert.ok(term.trim() && term.length <= 200 && !/(^|[^\\])(\\\\)*\\$/.test(term), `${name}: ${term}`)
    }
  }
})

test('one step from a word is a letter more, less or another one, or two that changed places, behind the same first letter', () => {
  const query = readQuery('gazebo'), like = new RegExp(oneStepFrom(query, 'gazebo'))
  for (const [text, found] of [['a gazebbo', true], ['gazebow', true], ['gzebo', true], ['gazeb', true], ['gazibo', true], ['gazbeo!', true], ['two gazibos', true],
    ['razebo', false], ['agazebo', false], ['gazbo hut', true], ['gzbo', false], ['gazibory', false], ['gzabeo', false]]) assert.equal(like.test(text), found, text)
  // A word so long that the address would be too: nothing is asked.
  assert.equal(oneStepFrom(query, 'abcdefghijklmnopqrst'), '')
})

test('a question without anything to ask for asks nothing', () => {
  for (const text of ['', '   ', '\u0000\u0001\u001f', '\ud83c']) {
    assert.deepEqual(forumTerms(readQuery(text)), [])
    assert.deepEqual(marketTerms(readQuery(text)), [])
  }
})

test('a pool of long topics is put in order at once, whatever was typed', () => {
  const body = 'e'.repeat(3000) + '\u767c\u8f66\u7968 24/7 10:30 '.repeat(200)
  const rows = Array.from({ length: 150 }, (_, i) => ({ title: `Topic ${i}`, body, name: 'Reader' }))
  for (const text of HOSTILE) {
    const query = readQuery(text), at = performance.now()
    orderRows(rows, query, row => row, true)
    assert.ok(performance.now() - at < 3000, JSON.stringify(text.slice(0, 30)))
  }
})

// ---- order ---------------------------------------------------------------------------------------------------------
test('the rows come by how much of the question they hold, and where', () => {
  assert.deepEqual(rowsFor('red hammock', 'Hammock', 'Hammock, red'), [1, 0])
  assert.deepEqual(rowsFor('hammock', { title: 'For sale', body: 'A hammock.' }, 'Hammock'), [1, 0])
  assert.deepEqual(rowsFor('blue hammock', { title: 'For sale', body: 'A hammock.' }, 'Hammock'), [1, 0])
  // The whole question in the title comes before a row that holds what it asks for as well.
  assert.deepEqual(rowsFor('where to swim', 'Swim team', 'Where to swim'), [1, 0])
  // Equal rows stay as the server sent them, so the sort tab decides there.
  assert.deepEqual(rowsFor('hammock', 'Hammock b', 'Hammock a', 'Hammock c'), [0, 1, 2])
  assert.deepEqual(rowsFor('hammock', 'Hammock', { title: 'House rules', body: 'No hammock indoors.', pinned: true }), [1, 0])
  // What holds none of it is no answer.
  assert.deepEqual(rowsFor('hammock', 'Canoe', 'Hammock'), [1])
  assert.deepEqual(rowsFor('hammock'), [])
})

test('a guess stands for a piece that nothing holds, and for no other', () => {
  const own = (query, ...titles) => after(query, ...titles).pieces.map(piece => piece.own[0])
  assert.deepEqual(own('libarry'), ['library'])
  assert.deepEqual(own('libarry', 'Piano', 'The library is open'), ['library'])
  // The word as typed, also inside another one, another word for it, or a part of it.
  assert.deepEqual(own('libarry', 'Libarry Lane'), ['libarry'])
  assert.deepEqual(own('由泳', '自由泳'), ['由泳'])
  assert.deepEqual(own('行礼箱', '开学典礼要行礼吗'), ['行礼'])
  // Each piece for itself, in the text too, so the whole question in a title still comes first.
  const both = after('bike libarry calender', 'Bike rules', 'My calender')
  assert.deepEqual(both.pieces.map(piece => piece.own[0]), ['bike', 'library', 'calender'])
  assert.equal(both.text, 'bike library calender')
  assert.deepEqual(orderRows(['Library tour', 'The library bike'], after('bike libarry'), textOf, true), ['The library bike', 'Library tour'])
  assert.equal(after('zufangyajin').text, '租房押金')
})

test('the word that stands for what was typed is the one most rows hold, as the reader typed it', () => {
  const meant = (query, ...titles) => { const read = readQuery(query); return meantBy(titles, read, read.pieces.filter(piece => piece.near.length), textOf) }
  assert.deepEqual(meant('Where is the Libarry', 'The library', 'Library hours'), [{ typed: 'Libarry', meant: 'library' }])
  assert.deepEqual(meant('zufang', '住房申请', '住房问题', '租房'), [{ typed: 'zufang', meant: '住房' }])
  assert.deepEqual(meant('libarry calender', 'Calendar', 'The library'), [{ typed: 'libarry', meant: 'library' }, { typed: 'calender', meant: 'calendar' }])
  // Another word for the guess where no row holds the guess itself, and nothing where no row holds either.
  assert.deepEqual(meant('libarry', '图书馆几点关门'), [{ typed: 'libarry', meant: '图书馆' }])
  assert.deepEqual(meant('libarry', 'Piano'), [])
  assert.deepEqual(meant('library', 'The library'), [])
})

test('a text of single letters is held against a long row of them at once', () => {
  const query = readQuery(`${'s '.repeat(28)}cat`), at = performance.now()
  orderRows([`${'s'.repeat(56)} cab`], query, textOf, true)
  assert.ok(performance.now() - at < 50)
  // Signs and spaces between the words do not count.
  assert.deepEqual(rowsFor('red-hot chili', { title: 'Red', body: 'Chili that is hot' }, { title: 'Food', body: 'Red hot-chili!' }), [1, 0])
})

test('an author counts by the whole nickname that was typed', () => {
  const by = (query, name) => rowsFor(query, { title: 'Piano', name }).length === 1
  for (const [query, name, found] of [['mango tea', 'Mango Tea', true], ['ann', 'Anna', true], ['ann', 'Joanna', false], ['mango', 'BigMango7', true], ['m', 'M', false]]) assert.equal(by(query, name), found, `${query}: ${name}`)
})
