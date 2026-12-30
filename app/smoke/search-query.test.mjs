import test from 'node:test'
import assert from 'node:assert/strict'
import { HOSTILE, loadSearchModule } from './search-fixture.mjs'

/*
 * What the search of the web page makes of a query: the pieces it asks for, the expressions and terms that go to the
 * server, and the order of what comes back. The expressions run here as the page runs them; that PostgreSQL reads them
 * alike was tried on version 17 (they use nothing but classes, bounds, | and groups).
 */
const load = loadSearchModule()
const { readQuery, secondTry, fold } = load('search/query')
const { expression, forumTerms, looseForumTerms, looseMarketTerms, anyTerm, twoPieces, typedText, marketTerms, marketPairs, nickname } = load('search/terms')
const { orderRows } = load('search/order')
const { expandSearch } = load('utils')

/** Whether the server would give a text for a query, letters of either size alike. */
const asks = (query, text) => forumTerms(readQuery(query)).some(term => new RegExp(term, 'i').test(text))
const rowsFor = (query, ...rows) => orderRows(rows.map((row, i) => ({ i, ...(typeof row === 'string' ? { title: row } : row) })), readQuery(query),
  row => ({ title: row.title ?? '', body: row.body ?? '', name: row.name, pinned: row.pinned }), true).map(row => row.i)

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

test('a slip is read as the word that was meant, a word that is right is not', () => {
  const near = query => readQuery(query).pieces.flatMap(piece => piece.near)
  assert.ok(near('libarry').includes('library'))
  assert.ok(near('swiming').includes('swimming'))
  assert.ok(near('aprking').includes('parking'))
  // \u6e38\u6cf3: swimming, \u7531\u6cf3 sounds the same; \u535a\u7269\u9986: museum.
  assert.ok(near('youyong').includes('\u6e38\u6cf3'))
  assert.ok(near('\u7531\u6cf3').includes('\u6e38\u6cf3'))
  assert.ok(near('bo wu guan').includes('\u535a\u7269\u9986'))
  for (const right of ['password', 'policy', 'shopping', 'leather', 'eating', 'paper', 'please', 'closed', 'route', 'dance', 'sushi', 'headache']) {
    assert.deepEqual(near(right), [], right)
  }
  // Right words that no list has: "driver", "fridge" and "cleaning" begin with another letter.
  for (const right of ['river', 'bridge', 'learning']) assert.deepEqual(near(right), [], right)
})

test('a word that is right is no slip: words of the lists of the app, common words and first names', () => {
  const near = query => readQuery(query).pieces.flatMap(piece => piece.near)
  // \u6c7d\u8f66: car, \u7535\u8f66: electric car or tram, \u5145\u7535\u5b9d: power bank, \u4efb\u5929\u5802: Nintendo.
  for (const right of ['shooting', 'polite', 'hostel', 'winner', 'airplane', 'champagne', 'pastry', 'mckinney', 'walter', 'heather', 'christina', 'martin', 'marcus',
    'james', 'olivia', '\u6c7d\u8f66', '\u7535\u8f66', '\u5145\u7535\u5b9d', '\u4efb\u5929\u5802']) assert.deepEqual(near(right), [], right)
  assert.equal(asks('campus shooting', '\u8d2d\u7269\u901b\u8857'), false)
  // What the list of the app gives for the word as it stands counts for it.
  for (const car of ['\u6c7d\u8f66', '\u7535\u8f66']) {
    assert.ok(asks(car, 'used car for sale: toyota camry 2015'), car)
    assert.ok(asks(car, 'which car dealer is honest?'), car)
    assert.equal(asks(car, '\u81ea\u884c\u8f66\u51fa\u552e'), false, car)
  }
  assert.deepEqual(rowsFor('\u6c7d\u8f66', '\u81ea\u884c\u8f66\u51fa\u552e', 'Used car for sale', '\u9a91\u8f66\u53bb\u54ea\u91cc\u597d'), [1])
  // \u627e\u623f\u5b50: looking for a place to live.
  for (const home of ['\u79df\u623f\u907f\u5751\u6307\u5357', '\u516c\u5bd3\u4ec0\u4e48\u65f6\u5019\u5f00\u59cb\u627e', 'best apartment near the quad?', 'subletting for the summer', '\u8f6c\u79df\u9700\u8981\u623f\u4e1c\u540c\u610f\u5417']) {
    assert.ok(asks('\u627e\u623f\u5b50', home), home)
  }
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
    // The list has none of these: "my cat", a name.
    ['我的猫', '的猫'], ['都昌', '都昌'],
    // "Cars and tablets" says nothing of peace.
    ['车和平板', '车', '平板'],
    // Beside a number the Chinese is not lost.
    ['哪吒2', fold('哪吒'), '2'], ['在哪 225', '在哪 225'],
  ]) assert.deepEqual(pieces(query), wanted, query)
  assert.equal(readQuery('护照过期怎么办').asked, '护照过期')
  assert.equal(readQuery('请问签证过期了吗').asked, '签证过期')
})

test('a right word gives no guess, whatever it sounds like, and a slip still does', () => {
  const near = query => readQuery(query).pieces.flatMap(piece => piece.near)
  for (const right of ['注册', '学校注册', '亚裔学生', '感情', '赌博', '影响', '消费', '资源', '春天', '阳光', '限制', '有机', '熟食', '石油工程', '大便',
    'carter', 'hearing', 'contrast', 'obama', 'xiaoming']) {
    assert.deepEqual(near(right), [], right)
    // Nor does the second try go by its sound.
    assert.equal(secondTry(readQuery(right)), null, right)
  }
  for (const [slip, meant] of [['平版', '平板'], ['床电', '床垫'], ['图书管', '图书馆'], ['calender', 'calendar']]) assert.ok(near(slip).includes(meant), slip)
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
  const name = '\u5b66\u751f\u4f1a\u62db\u65b0', [, text] = /title\.imatch\."([^"]*)"/.exec(typedText(readQuery(name)))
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
    const again = secondTry(query)
    const conditions = [anyTerm(query, terms), anyTerm(query, terms, ['title']), twoPieces(query), typedText(query), ...(again ? [anyTerm(again, looseForumTerms(again))] : [])]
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
    for (const list of [marketTerms(query), marketPairs(query), ...(again ? [looseMarketTerms(again)] : [])]) {
      assert.ok(list.length <= 12, name)
      for (const term of list) assert.ok(term.trim() && term.length <= 200 && !/(^|[^\\])(\\\\)*\\$/.test(term), `${name}: ${term}`)
    }
  }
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
    orderRows(rows, secondTry(query) ?? query, row => row, true)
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

test('what was meant comes behind the word as typed, and Chinese that people do write is no slip', () => {
  assert.deepEqual(rowsFor('libarry', 'The library is open', { title: 'Opening hours', body: 'Of the library.' }, 'Libarry Lane', 'Piano'), [2, 0, 1])
  assert.deepEqual(rowsFor('libarry', 'The library is open'), [0])
  // \u7531\u6cf3 sounds like \u6e38\u6cf3 (swimming).
  assert.deepEqual(rowsFor('\u7531\u6cf3', '\u6e38\u6cf3', '\u7531\u6cf3'), [1])
  assert.deepEqual(rowsFor('\u7531\u6cf3', '\u6e38\u6cf3'), [0])
})

test('a row that holds the word as typed stands before a row that only holds a guess', () => {
  for (const [typed, guess] of [['calender', 'calendar'], ['libarry', 'library'], ['resturant', 'restaurant']]) {
    assert.ok(readQuery(typed).pieces[0].near.includes(guess), typed)
    assert.deepEqual(rowsFor(typed, `The ${guess} in the title`, { title: 'A question', body: `Is ${typed} the word?` }), [1, 0], typed)
    assert.deepEqual(rowsFor(typed, `The ${guess} in the title`), [0], typed)
  }
})

test('an author counts by the whole nickname that was typed', () => {
  const by = (query, name) => rowsFor(query, { title: 'Piano', name }).length === 1
  for (const [query, name, found] of [['mango tea', 'Mango Tea', true], ['ann', 'Anna', true], ['ann', 'Joanna', false], ['mango', 'BigMango7', true], ['m', 'M', false]]) assert.equal(by(query, name), found, `${query}: ${name}`)
})

test('the second try looks for the sound and for parts of a word', () => {
  // \u98ce\u4e89 sounds like \u98ce\u7b5d (kite), which no list knows.
  const again = secondTry(readQuery('\u98ce\u4e89')), text = row => ({ title: row, body: '' })
  assert.deepEqual(orderRows(['\u653e\u4e00\u53ea\u98ce\u7b5d', '\u4e89\u7b2c\u4e00'], again, text, true), ['\u653e\u4e00\u53ea\u98ce\u7b5d'])
  for (const typed of ['telescpoe', 'delescope']) {
    const slip = secondTry(readQuery(typed))
    assert.ok(looseForumTerms(slip).some(part => 'telescope'.includes(part.replace(/\[e\u00e9\]/g, 'e'))), typed)
    assert.deepEqual(orderRows(['Telescope to lend', 'Teleprompter'], slip, text, true), ['Telescope to lend'], typed)
  }
  assert.equal(secondTry(readQuery('24/7')), null)
})
