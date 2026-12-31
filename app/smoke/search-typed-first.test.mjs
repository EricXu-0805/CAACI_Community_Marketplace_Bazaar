import test from 'node:test'
import assert from 'node:assert/strict'
import { community } from './search-fixture.mjs'

/*
 * What was typed wins. However a text is cut, and whatever its words bring besides, the topic that holds the text as it
 * was typed stands before all that hold a part of it or another word for it: first the one with it in the title, then
 * the one with it in the body, both older than sixty others.
 */
const NOW = Date.parse('2026-12-20T12:00:00Z'), MINUTE = 60_000
const iso = ms => new Date(ms).toISOString()
const post = (n, title, content = '') => ({
  id: `post-${String(n).padStart(4, '0')}`, user_id: 'author', title, content, content_i18n: null, category: 'campus-life',
  status: 'active', region: 'cu', is_pinned: false, like_count: 0, comment_count: 0, answered_at: null, images: [], post_items: [],
  created_at: iso(NOW - n * MINUTE), last_activity_at: iso(NOW - n * MINUTE), profile: { nickname: 'Author' },
})

// [what is typed, what the newer topics hold in turn: its pieces and its other words]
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
  'course numbers': [
    ['cs 225', '225', 'cs'], ['cs225', '225', 'cs'], ['math 221', '221', 'math'], ['ece 110 textbook', 'ece 110', 'textbook', '教材'], ['CS225 study group', 'CS225', 'study group'],
    ['stat 400 final', 'stat 400', 'final exam', '期末'], ['phys 211 lab', 'phys 211', 'lab', '实验室'],
  ],
  'names of forms and numbers': [
    ['8843表', '8843', '课表'], ['I-20', '20'], ['1040 form', '1040', 'form'], ['W-2 form', 'form'], ['I-20 签字', 'I-20', '签字'], ['F1签证', '签证', 'visa'], ['DS-160 签证', 'DS-160', '签证'], ['iphone 13', 'iphone', '苹果'],
    ['哪吒2', '哪吒', 'Room 2'], ['沙发2个', '沙发', 'sofa'], ['2月13日', '2月', '13日'], ['50% off', 'off', '50'], ['c++ homework', 'homework', '作业'],
  ],
  'English phrases': [
    ['pool party', 'pool', 'party', '聚会'], ['part time job', '兼职', 'job', 'part'], ['driver license', '驾照', 'license', 'driver'], ['driver\'s license', '驾照', 'driver license', 'license'],
    ['class cancelled', '停课', 'class'], ['airplane ticket', '机票', 'ticket', 'flight'], ['late night food', '夜宵', 'food'], ['bike library', 'bike', 'library', '自行车'],
    ['red umbrella', 'red', 'umbrella'], ['summer sublease green street', 'sublease', 'green street', '转租'], ['car insurance', '车险', 'insurance', 'car'], ['chinese new year', '春节', 'chinese'],
    ['where can i buy a telescope', 'telescope', 'telescopes'], ['how to renew passport', 'passport', '护照', 'renew'], ['is the library open on sunday', 'library', 'sunday', 'open'],
    ['how do i drop a class', '退课', 'drop a class', 'class'], ['free couch', 'couch', 'free', '沙发'], ['best pizza near campus', 'pizza', 'campus'], ['lost and found', '失物招领', 'lost', 'found'],
    ['north face jacket', 'jacket', 'north face', '外套'], ['jalapeño poppers', 'jalapeno', 'poppers'], ['café', '咖啡', 'coffee'],
  ],
  'Chinese phrases': [
    ['护照过期', '护照', 'passport'], ['成都小吃', '小吃', '成都'], ['李老师', '老师', 'professor'], ['手机壳', '手机', 'phone'], ['学校附近的酒吧', '酒吧', 'bar', '学校'], ['学生会招新', '学生', '招新'],
    ['著名教授', '教授', 'professor'], ['香槟华人春节晚会', '春节', '香槟', '晚会'], ['二手车', 'used car', 'car'], ['租车位', '车位', 'parking'], ['找室友 公寓', '室友', '公寓', 'roommate'], ['宜家床', '床', '宜家', 'bed'],
    ['一个人', '人'], ['没有网', '网', '没有'], ['没有电', '电', '没有'], ['推荐人', '人', '推荐'], ['便宜票', '票', '便宜'], ['一张票', '票', '一张'], ['一个月', '月', '一个'], ['想买冬天穿的', '冬天', '冬天穿'],
  ],
  'traditional characters': [
    ['圖書館', '圖書', 'library'], ['簽證過期', '簽證', '签证', 'visa'], ['計程車', '打车', 'taxi'], ['腳踏車', '自行车', 'bike'], ['體育館關門', '體育館', '关门'], ['稅怎麼報', '稅', '報'], ['幼稚園', '幼儿园', 'daycare'],
  ],
  questions: [
    ['护照过期怎么办', '护照', '护照过期'], ['图书馆几点关门', '图书馆', '关门', 'library'], ['哪里可以放风筝', '风筝', '放风筝'], ['在哪里买床垫', '床垫', 'mattress'], ['怎么去芝加哥', '芝加哥', 'chicago'], ['健身房几点开', '健身房', 'gym'],
    ['有没有人一起拼车', '拼车', 'carpool', '一起'], ['请问哪里可以打印？', '打印', 'print'], ['多少钱', '钱', '多少'], ['有没有人', '人', '有没有'], ['没有人', '人', '没有'], ['几点开', '开', '几点'], ['几号楼', '楼', '几号'],
    ['好不好吃', '吃', '好不好'], ['有没有猫', '猫', '有没有'], ['怎么办', '怎么', '办'], ['多少钱？', '钱', '多少'], ['how much', 'much', 'how'],
  ],
  'single characters with a question word': [
    ['税怎么报', '税', '报', '怎么'], ['课怎么退', '课', '退'], ['课怎么选？', '课', '选'], ['猫怎么养', '猫', '养'], ['票在哪买', '票', '在哪'], ['药哪里买', '药', '哪里'], ['分怎么算', '分', '算'], ['车怎么修', '车', 'car', '修'],
    ['吃什么', '吃', '什么'], ['去哪吃', '吃', '去哪'], ['去哪儿玩', '玩', '去哪儿'], ['钱怎么还', '钱', '怎么'], ['为什么冷', '冷', '为什么'], ['3路在哪', '3路', '路'], ['2号怎么走', '2号', '号'], ['猫可以养吗', '猫', '养'], ['床可以退吗', '床', '退', 'bed'],
  ],
  'words with a sign': [
    ['wi-fi', 'wifi', '网络'], ['part-time job', '兼职', 'job', 'part time job'], ['check-in', '报到', 'check in'], ['flu-shot', '疫苗', 'flu shot'], ['late-night food', '夜宵', 'food', 'late night food'],
    ['t-shirt', 'shirt', 't恤'], ['e-bike', 'bike', '电动车'], ['mid-term', 'midterm', '期中'], ['node.js', 'node', 'nodejs'], ['w/d in unit', 'unit', 'w/d'], ['h&m gift card', 'h&m', 'gift card'],
  ],
}

for (const [kind, table] of Object.entries(TYPED)) {
  test(`${kind}: the topic with the text as typed in its title is first, then the one with it in its body`, async t => {
    t.mock.timers.enable({ apis: ['Date'], now: NOW })
    const wrong = []
    for (const [typed, ...parts] of table) {
      const newer = Array.from({ length: 60 }, (_, i) => {
        const part = parts[(i >> 1) % parts.length]
        return i % 2 ? post(i, `Topic ${String.fromCharCode(97 + i % 26)}`, part) : post(i, part)
      })
      const h = community({ rows: [...newer, post(900, 'A question', `Hello, ${typed}, thanks`), post(901, `Hello, ${typed}`)] })
      await h.fetchPosts({ search: typed, reset: true })
      const at = ['post-0901', 'post-0900'].map(id => h.posts.value.findIndex(row => row.id === id) + 1)
      if (at[0] !== 1 || at[1] !== 2 || h.meant.value.length) wrong.push(`${typed}: ${at.map(place => place || 'not there').join(', ')}`)
    }
    assert.deepEqual(wrong, [])
  })
}
