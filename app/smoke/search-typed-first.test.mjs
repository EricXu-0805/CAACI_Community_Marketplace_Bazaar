import test from 'node:test'
import assert from 'node:assert/strict'
import { community, listed, market } from './search-fixture.mjs'

/*
 * What was typed wins. However a text is cut, and whatever its words bring besides, the topic that holds the text as it
 * was typed stands before all that hold a part of it or another word for it: first the one with it in the title, then
 * the one with it in the body, both older than sixty others. A title about the thing goes before a mention in a body:
 * one with every English word, singular or plural, and for a single word one with another word for it too.
 */
const NOW = Date.parse('2026-12-20T12:00:00Z'), MINUTE = 60_000
const iso = ms => new Date(ms).toISOString()
const post = (n, title, content = '') => ({
  id: `post-${String(n).padStart(4, '0')}`, user_id: 'author', title, content, content_i18n: null, category: 'campus-life',
  status: 'active', region: 'cu', is_pinned: false, like_count: 0, comment_count: 0, answered_at: null, images: [], post_items: [],
  created_at: iso(NOW - n * MINUTE), last_activity_at: iso(NOW - n * MINUTE), profile: { nickname: 'Author' },
})

// [what is typed, what the newer topics hold in turn: its pieces and its other words]. One with a ~ before it stands in
// bodies only, as its title would be about the thing; so do all of the kinds in ONE_WORD.
const ONE_WORD = ['one word', 'plurals', 'two and three letters', 'phrases and other spellings']
const TYPED = {
  'one word': [
    ['library', '图书馆', 'libraries'], ['desk', '桌子', 'desks', '书桌'], ['car', '车', 'cars', 'Honda'], ['bus', '公交', 'shuttle', 'buses'], ['visa', '签证', 'visas'],
    ['sublease', '转租', 'subleases'], ['roommate', '室友', 'roommates'], ['taxi', '打车', 'uber', 'taxis'], ['wifi', '网络', 'internet'], ['stove', 'stoves'],
    ['bookshelf', '书柜', 'bookcase', 'bookshelves'], ['tax', '报税', 'taxes'], ['tutor', '辅导', 'tutoring', 'tutors'], ['park', '公园', '停车', 'parks', 'parking'],
    ['图书馆', 'library'], ['签证', 'visa'], ['自行车', 'bike', '单车', 'bicycle'], ['退课', 'drop class', 'withdraw'], ['搬家', 'moving'], ['手机', 'iphone', 'samsung'],
    ['沙发', 'sofa', 'couch'], ['车', 'car', 'Honda'], ['床', 'bed', 'mattress'], ['疫苗', '打针', 'vaccine'], ['夜宵', '宵夜', 'late night food'], ['报到', '报道', 'check in'],
  ],
  plurals: [
    ['desks', 'desk', '桌子'], ['taxes', 'tax', '报税'], ['buses', 'bus', '公交'], ['cars', 'car', '车'], ['movies', 'movie', '电影'], ['parties', 'party', '聚会'],
    ['bookshelves', 'bookshelf', '书柜'], ['knives', 'knife'], ['classes', 'class'], ['roommates', 'roommate', '室友'], ['sim cards', 'sim card', '手机卡'], ['potatoes', 'potato'],
  ],
  'two and three letters': [
    ['cs', '225', '计算机'], ['ece', '110'], ['gym', '健身房', 'fitness', 'gyms'], ['tv', '电视', 'tvs'], ['pc', '电脑', 'computer'], ['dmv', '驾照', 'driver license'], ['ssn', '社安号', 'social security'],
    ['flu', '流感'], ['bar', '酒吧', 'bars'], ['rug', '地毯', 'carpet', 'rugs'], ['gpa', '绩点'], ['bed', '床', 'beds'],
  ],
  'phrases and other spellings': [
    ['part time job', '兼职', 'job', 'part'], ['driver license', '驾照', 'license', 'driver'], ['driver\'s license', '驾照', 'driver license', 'license'], ['class cancelled', '停课', 'class'], ['late night food', '夜宵', 'food'],
    ['car insurance', '车险', 'insurance', 'car'], ['chinese new year', '春节', 'chinese'], ['lost and found', '失物招领', 'lost', 'found'], ['café', '咖啡', 'coffee'], ['租车位', '车位', 'parking'],
    ['計程車', '打车', 'taxi'], ['腳踏車', '自行车', 'bike'], ['幼稚園', '幼儿园', 'daycare'], ['wi-fi', 'wifi', '网络'],
    ['part-time job', '兼职', 'job', 'part time job'], ['check-in', '报到', 'check in'], ['flu-shot', '疫苗', 'flu shot'], ['late-night food', '夜宵', 'food', 'late night food'], ['mid-term', 'midterm', '期中'],
    ['node.js', 'node', 'nodejs'],
  ],
  'course numbers': [
    ['cs 225', '225', 'cs'], ['cs225', '225', 'cs'], ['math 221', '221', 'math'], ['ece 110 textbook', 'ece 110', 'textbook', '教材'], ['CS225 study group', 'CS225', 'study group'],
    ['stat 400 final', 'stat 400', 'final exam', '期末'], ['phys 211 lab', 'phys 211', 'lab', '实验室'],
  ],
  'names of forms and numbers': [
    ['8843表', '8843', '课表'], ['I-20', '20'], ['1040 form', '1040', 'form'], ['W-2 form', 'form'], ['I-20 签字', 'I-20', '签字'], ['F1签证', '签证', 'visa'], ['DS-160 签证', 'DS-160', '签证'], ['iphone 13', 'iphone', '苹果'],
    ['哪吒2', '哪吒', 'Room 2'], ['沙发2个', '沙发', 'sofa'], ['2月13日', '2月', '13日'], ['50% off', 'off', '50'], ['c++ homework', 'homework', '作业'],
  ],
  'English phrases': [
    ['pool party', 'pool', 'party', '聚会'],
    ['airplane ticket', '机票', 'ticket', 'flight'], ['bike library', 'bike', 'library', '自行车'],
    ['red umbrella', 'red', 'umbrella'], ['summer sublease green street', 'sublease', 'green street', '转租'],
    ['where can i buy a telescope', '~telescope', '~telescopes'], ['how to renew passport', 'passport', '护照', 'renew'], ['is the library open on sunday', 'library', 'sunday', 'open'],
    ['how do i drop a class', '退课', '~drop a class', 'class'], ['free couch', 'couch', 'free', '沙发'], ['best pizza near campus', 'pizza', 'campus'],
    ['north face jacket', 'jacket', 'north face', '外套'], ['jalapeño poppers', 'jalapeno', 'poppers'],
  ],
  'Chinese phrases': [
    ['护照过期', '护照', 'passport'], ['成都小吃', '小吃', '成都'], ['李老师', '老师', 'professor'], ['手机壳', '手机', 'phone'], ['学校附近的酒吧', '酒吧', 'bar', '学校'], ['学生会招新', '学生', '招新'],
    ['著名教授', '教授', 'professor'], ['香槟华人春节晚会', '春节', '香槟', '晚会'], ['二手车', 'used car', 'car'], ['找室友 公寓', '室友', '公寓', 'roommate'], ['宜家床', '床', '宜家', 'bed'],
    ['一个人', '人'], ['没有网', '网', '没有'], ['没有电', '电', '没有'], ['推荐人', '人', '推荐'], ['便宜票', '票', '便宜'], ['一张票', '票', '一张'], ['一个月', '月', '一个'], ['想买冬天穿的', '冬天', '冬天穿'],
  ],
  'traditional characters': [
    ['圖書館', '圖書', 'library'], ['簽證過期', '簽證', '签证', 'visa'], ['體育館關門', '體育館', '关门'], ['稅怎麼報', '稅', '報'],
  ],
  questions: [
    ['护照过期怎么办', '护照', '护照过期'], ['图书馆几点关门', '图书馆', '关门', 'library'], ['哪里可以放风筝', '风筝', '放风筝'], ['在哪里买床垫', '床垫', 'mattress'], ['怎么去芝加哥', '芝加哥', 'chicago'], ['健身房几点开', '健身房', 'gym'],
    ['有没有人一起拼车', '拼车', 'carpool', '一起'], ['请问哪里可以打印？', '打印', 'print'], ['多少钱', '钱', '多少'], ['有没有人', '人', '有没有'], ['没有人', '人', '没有'], ['几点开', '开', '几点'], ['几号楼', '楼', '几号'],
    ['好不好吃', '吃', '好不好'], ['有没有猫', '猫', '有没有'], ['怎么办', '怎么', '办'], ['多少钱？', '钱', '多少'], ['how much', '~much', 'how'],
  ],
  'single characters with a question word': [
    ['税怎么报', '税', '报', '怎么'], ['课怎么退', '课', '退'], ['课怎么选？', '课', '选'], ['猫怎么养', '猫', '养'], ['票在哪买', '票', '在哪'], ['药哪里买', '药', '哪里'], ['分怎么算', '分', '算'], ['车怎么修', '车', 'car', '修'],
    ['吃什么', '吃', '什么'], ['去哪吃', '吃', '去哪'], ['去哪儿玩', '玩', '去哪儿'], ['钱怎么还', '钱', '怎么'], ['为什么冷', '冷', '为什么'], ['3路在哪', '3路', '路'], ['2号怎么走', '2号', '号'], ['猫可以养吗', '猫', '养'], ['床可以退吗', '床', '退', 'bed'],
  ],
  'words with a sign': [
    ['t-shirt', 'shirt', 't恤'], ['e-bike', 'bike', '电动车'], ['w/d in unit', 'unit', 'w/d'], ['h&m gift card', 'h&m', 'gift card'],
  ],
}

for (const [kind, table] of Object.entries(TYPED)) {
  test(`${kind}: the topic with the text as typed in its title is first, then the one with it in its body`, async t => {
    t.mock.timers.enable({ apis: ['Date'], now: NOW })
    const wrong = []
    for (const [typed, ...parts] of table) {
      const newer = Array.from({ length: 60 }, (_, i) => {
        const given = parts[(i >> 1) % parts.length], part = given.replace('~', '')
        return i % 2 || given !== part || ONE_WORD.includes(kind) ? post(i, `Topic ${String.fromCharCode(97 + i % 26)}`, part) : post(i, part)
      })
      const h = community({ rows: [...newer, post(900, 'A question', `Hello, ${typed}, thanks`), post(901, `Hello, ${typed}`)] })
      await h.fetchPosts({ search: typed, reset: true })
      const at = ['post-0901', 'post-0900'].map(id => h.posts.value.findIndex(row => row.id === id) + 1)
      if (at[0] !== 1 || at[1] !== 2 || h.meant.value.length) wrong.push(`${typed}: ${at.map(place => place || 'not there').join(', ')}`)
    }
    assert.deepEqual(wrong, [])
  })
}

// [what is typed, older titles about the thing: its plural, another word for it, and a model that only the market brings]
const ABOUT = [
  ['chair', ['Dining chairs', '椅子转让']], ['desk', ['Two standing desks', '书桌转让']], ['roommate', ['Looking for roommates', '找室友']],
  ['roommates', ['Roommate wanted', '找室友']], ['textbook', ['Used textbooks', '教材转让']], ['laptop', ['Two laptops', '电脑'], 'MacBook Air'], ['bike', ['Kids bikes', '单车']],
  ['椅子', ['Folding chairs', 'Office chair'], 'Herman Miller'], ['自行车', ['Kids bicycle', 'Bikes'], 'Trek FX 2'], ['室友', ['Roommate wanted', '合租']],
  ['电脑', ['Laptops', 'Computer'], 'MacBook Air'], ['车', ['Used cars', 'Car'], 'Honda Civic'], ['包', ['Bags', 'Backpack'], 'Tote'],
]
const MENTIONS = Array.from({ length: 25 }, (_, i) => i)

test('one word: titles about the thing stand before newer topics that mention the word', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: NOW })
  const wrong = []
  for (const [typed, titles] of ABOUT) {
    const h = community({ rows: [...MENTIONS.map(i => post(i, `Topic ${i}`, `Hello, ${typed}, thanks`)), ...titles.map((title, i) => post(900 + i, title))] })
    await h.fetchPosts({ search: typed, reset: true })
    const first = h.posts.value.slice(0, titles.length).map(row => row.title)
    if (titles.some(title => !first.includes(title))) wrong.push(`${typed}: ${first}`)
  }
  assert.deepEqual(wrong, [])
  const h = community({ rows: [...MENTIONS.map(i => post(i, `Topic ${i}`, '找室友')), post(900, '找舍友')] })
  await h.fetchPosts({ search: '室友', reset: true })
  assert.equal(h.posts.value[0].title, '找舍友')
})

test('the market: titles about the thing stand before newer listings that mention the word', async () => {
  const item = (n, title, text) => ({ id: `item-${n}`, user_id: 'seller', title, title_i18n: title === '办公椅' ? { en: 'Office chair' } : null, description_i18n: text ? { en: text } : null, images: [], listing_details: null })
  const wrong = []
  for (const [typed, others, model] of [...ABOUT, ['chair', ['Dining chairs, set of 4'], '办公椅']]) {
    const titles = model ? [...others, model] : others
    const h = market({ answer: listed([...MENTIONS.map(i => item(i, `Thing ${i}`, `Hello, ${typed}, thanks`)), ...titles.map((title, i) => item(900 + i, title))]) })
    await h.fetchItems({ search: typed, reset: true })
    const first = h.items.value.slice(0, titles.length).map(row => row.title)
    if (titles.some(title => !first.includes(title))) wrong.push(`${typed}: ${first}`)
  }
  assert.deepEqual(wrong, [])
})

test('several English words: a title with each of them, singular or plural, stands before a body with the text', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: NOW })
  for (const [typed, title, other] of [['driver license', 'Drivers license test', 'Driver wanted'], ['green desk', 'Desks, two of them green', 'Green desktop']]) {
    const h = community({ rows: [post(1, other), ...MENTIONS.map(i => post(i + 2, `Topic ${i}`, `Hello, ${typed}, thanks`)), post(900, title)] })
    await h.fetchPosts({ search: typed, reset: true })
    assert.equal(h.posts.value[0].title, title)
    assert.ok(h.posts.value.slice(1).every(row => row.title.startsWith('Topic')), typed)
  }
})

test('a sentence is found as it stands with the signs of either width', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: NOW })
  for (const [typed, title] of [['急，求推荐牙医', '急，求推荐牙医'], ['急,求推荐牙医', '急，求推荐牙医'], ['急，求推荐牙医', '急,求推荐牙医']]) {
    const h = community({ rows: [...Array.from({ length: 60 }, (_, i) => post(i, `牙医 ${i}`)), post(900, title)] })
    await h.fetchPosts({ search: typed, reset: true })
    assert.equal(h.posts.value[0].title, title)
  }
})

// [what is typed, the subject, its number]
const COURSES = [
  ['CS 225课怎么样', 'CS', 225], ['cs 225课怎么样', 'CS', 225], ['CS 225课', 'CS', 225], ['cs 225书', 'CS', 225], ['ECE 110课', 'ECE', 110], ['math 221课在哪', 'MATH', 221],
  ['DS 160表', 'DS', 160], ['math 241课', 'MATH', 241], ['math 241课怎么选', 'MATH', 241], ['math 241 课', 'MATH', 241], ['stat 400书', 'STAT', 400], ['stat 400 课怎么选', 'STAT', 400],
  ['econ 102题', 'ECON', 102], ['chem 102书', 'CHEM', 102],
]

test('a course with one character behind its number: rows with the course stand before newer ones with the subject only', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: NOW })
  const wrong = []
  for (const [typed, subject, number] of COURSES) {
    const older = [`${subject} ${number} final`, `${subject}${number} workload?`], others = ['101 study group', 'major advice', '374 homework']
    for (const count of [25, 60]) {
      const newer = Array.from({ length: count }, (_, i) => `${subject} ${others[i % 3]}`)
      const h = community({ rows: [...newer.map((title, i) => post(i, title)), ...older.map((title, i) => post(900 + i, title))] })
      const m = market({ answer: listed([...newer, ...older].map((title, i) => ({ id: `item-${i}`, user_id: 'seller', title, title_i18n: null, description_i18n: null, images: [], listing_details: null }))) })
      await h.fetchPosts({ search: typed, reset: true })
      await m.fetchItems({ search: typed, reset: true })
      for (const [room, rows] of [['community', h.posts.value], ['market', m.items.value]]) {
        const first = rows.slice(0, 2).map(row => row.title)
        if (older.some(title => !first.includes(title))) wrong.push(`${room}, ${count}, ${typed}: ${first}`)
      }
    }
  }
  assert.deepEqual(wrong, [])
})
