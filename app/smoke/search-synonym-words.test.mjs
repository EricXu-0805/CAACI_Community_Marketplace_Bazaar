import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'
import { postgrestDouble } from './postgrest-double.mjs'
import { loadSearchModule } from './search-fixture.mjs'

/*
 * D-69 U7: which synonyms a search sets off, and what the two search boxes send.
 *
 * expandSearch used to ask whether the query contains a key anywhere, so "macbook" searched for
 * novels and "bedroom" for mattresses. A key that begins or ends with a Latin letter or a digit now
 * has to stand as a word of its own; Chinese has no spaces, so a Chinese key still matches
 * anywhere, but not where it is only part of a longer key that matched ("\u4e66" in "\u4e66\u684c").
 * A plural s or es, and after a key that ends with a letter a model number, still leave the key a
 * word of its own ("desks", "iphone13"); a key that ends with a digit takes no further digits
 * ("ps5" is not "ps50").
 *
 * Both search boxes hand their words to an RPC as a parameter. They used to drop . , ( ) from them,
 * which belonged to a time when the words were spliced into a filter string.
 */
const source = path => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8')
const compile = (input, module) => ts.transpileModule(input, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module },
}).outputText

// utils/index.ts as shipped, the way community-visible-input.test.mjs loads it.
function load(path) {
  const module = { exports: {} }
  new Function('module', 'exports', 'require', compile(source(path), ts.ModuleKind.CommonJS))(
    module, module.exports, spec => spec === './suspension' ? load('utils/suspension.ts')
      : spec === '../composables/i18n/messages' ? { messages: { en: {}, zh: {} } } : { captureException() {} },
  )
  return module.exports
}
const { expandSearch } = load('utils/index.ts')
const web = loadSearchModule()
const { readQuery, fold } = web('search/query'), { forumTerms, marketTerms, expression } = web('search/terms'), { orderRows } = web('search/order')

// A composable or an API module as the H5 build sees it, with what it imports handed in.
function run(path, names, mocks) {
  const input = source(path)
    .replace(/^import[\s\S]*?from ['"][^'"]+['"]\n/gm, '')
    .replace(/^\s*\/\/ #ifndef H5\n[\s\S]*?^\s*\/\/ #endif\n/gm, '')
    .replaceAll('import.meta.env', 'env')
  return new Function('env', ...Object.keys(mocks),
    `${compile(input, ts.ModuleKind.ES2022).replace(/\bexport /g, '')}; return { ${names} }`)({}, ...Object.values(mocks))
}
const ref = value => ({ value })
const shared = {
  ref, shallowRef: ref, useI18n: () => ({ t: key => key, lang: ref('en') }), onAccountTransition: () => {},
  useModeration: () => ({ blockedIds: ref(new Set()), ensureLoaded: async () => ({ ok: true }) }),
  friendlyErrorMessage: () => 'failed', expandSearch,
  // The words go out like this from the mini-program, and from the web page when its own search cannot run (D-74).
  // What the web page makes of the same queries otherwise stands beside each of them below.
  loadSearch: async () => null,
}

// What the listing search asks the server for.
async function listingSearch(words) {
  const double = postgrestDouble()
  const { searchItemsWithCompatibility } = run('api/searchItems.ts', 'searchItemsWithCompatibility', { matchesListingLocation: () => true })
  const { useItems } = run('composables/useItems.ts', 'useItems', {
    ...shared, useSupabase: () => ({ supabase: double.supabase }), searchItemsWithCompatibility,
    useDiscovery: () => ({ hiddenIds: ref(new Set()), loadHiddenItems: async () => {} }),
    getActiveAccountId: () => null, sanitizeItemResources: item => item,
  })
  await useItems().fetchItems({ search: words, reset: true })
  return double.calls.map(call => [call.rpc, call.args.terms_in])
}

// What the community search asks the server for.
async function communitySearch(words) {
  const double = postgrestDouble()
  const { usePlaza } = run('composables/usePlaza.ts', 'usePlaza', {
    ...shared, useSupabase: () => ({ supabase: double.supabase }), useAuth: () => ({ currentUser: ref(null) }),
    ACTIVE_REGION: 'champaign', sanitizePostResources: post => post,
  })
  await usePlaza().fetchPosts({ search: words, reset: true })
  return double.calls.map(call => [call.rpc, call.args.terms_in])
}

test('a Latin key is set off by a word of its own, not by part of a longer word', () => {
  assert.deepEqual(expandSearch('macbook'), ['macbook'])
  assert.deepEqual(expandSearch('bedroom'), ['bedroom'])
  // A key that ends with a digit takes no further digits.
  assert.deepEqual(expandSearch('ps50'), ['ps50'])
  // "headphones" and "textbook" are keys themselves; "phone" and "book" inside them are not asked for.
  assert.deepEqual(expandSearch('headphones'), ['headphones', '\u8033\u673a', 'airpods', 'earbuds'])
  assert.deepEqual(expandSearch('textbook'), ['textbook', '\u6559\u6750', '\u4e66', 'book', 'course book', '\u8bfe\u672c'])
  // Chinese written right against a Latin word does not make that word longer.
  const used = expandSearch('\u4e8c\u624biphone')
  assert.ok(used.includes('\u82f9\u679c') && used.includes('used'), `iphone and \u4e8c\u624b are both keys: ${used}`)
  assert.ok(!used.includes('pixel'), `phone is not a word of this query: ${used}`)
})

// A plural or a model number written onto a Latin key: the query as typed, and every synonym the key
// brings on its own. ("iphone" is itself listed as a synonym of an iphone key, so "iphone13" also asks
// for it; typed alone it is the query.)
for (const [query, key] of [['textbooks', 'textbook'], ['desks', 'desk'], ['bikes', 'bike'], ['phones', 'phone'],
  ['beds', 'bed'], ['iphone13', 'iphone']]) {
  test(`"${query}" asks for what "${key}" asks for`, () => {
    const terms = expandSearch(query)
    assert.equal(terms[0], query)
    for (const synonym of expandSearch(key).slice(1)) assert.ok(terms.includes(synonym), `${query} asks for ${synonym}: ${terms}`)
  })
}

test('a plural key in a query of several words still sets that key off', () => {
  const used = expandSearch('used laptops')
  for (const synonym of expandSearch('laptop').slice(1)) assert.ok(used.includes(synonym), `used laptops asks for ${synonym}: ${used}`)
})

test('"book" inside "textbooks" is still not a word of its own', () => {
  assert.ok(!expandSearch('textbooks').includes('novel'), `textbooks does not ask for novels: ${expandSearch('textbooks')}`)
})

test('a Chinese key matches anywhere, except inside a longer key that matched', () => {
  assert.deepEqual(expandSearch('\u4e66\u684c'), ['\u4e66\u684c', 'desk', 'study desk', 'ikea linnmon', 'standing desk'])
  // Written a second time on its own, the short key is a term again.
  const both = expandSearch('\u4e66\u684c \u4e66')
  assert.ok(both.includes('desk') && both.includes('book'), `both keys are asked for: ${both}`)
})

test('a key of several words is set off whole, and the key inside it is not', () => {
  assert.deepEqual(expandSearch('mac mini'), ['mac mini', 'mac', 'apple', 'mini', 'm1', 'm2', 'm4'])
})

test('a word that is a key still brings its synonyms', () => {
  assert.deepEqual(expandSearch('desk'), ['desk', '\u684c\u5b50', '\u4e66\u684c', 'table'])
  assert.deepEqual(expandSearch('book'), ['book', '\u4e66', 'textbook', '\u6559\u6750', '\u8bfe\u672c', 'novel'])
})

// What newcomers type first, against titles as people write them, by the server's own rule: it takes a
// title when a term stands anywhere inside it, or when 0.3 of the three-letter groups the two are cut into
// (pg_trgm) are shared. "airport" and "AirPods" share 0.45. The listings put the higher score first, and
// a term inside a title scores at least 0.4.
const groups = text => new Set((text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [])
  .flatMap(word => Array.from({ length: word.length + 1 }, (_, i) => `  ${word} `.slice(i, i + 3))))
function near(a, b) {
  const [one, other] = [groups(a), groups(b)]
  const shared = [...one].filter(group => other.has(group)).length
  return shared / (one.size + other.size - shared)
}
const score = (terms, title) => Math.max(...terms.map(term => Math.max(title.toLowerCase().includes(term) ? 0.4 : 0, near(term, title))))
const taken = (terms, title) => score(terms, title) >= 0.3

// What none of these searches is about.
const EVERYDAY = ['Desk', 'Standing desk', 'AirPods', 'AirPods Pro', 'Airbrush kit', 'Carpet', 'Toyota Camry 2012', 'Ford Focus',
  'Gift card', 'SD card', 'Memory card', 'Swim cap', 'Shorts', 'Short dress', 'Spring jacket', 'Size M', 'Bridesmaid dress', 'Pride flag',
  'Utility cart', 'Mechanical keyboard', 'Extension cord', 'Record player', 'Order of the Phoenix', 'Border collie plush',
  'Chicago Bulls ticket', 'Lightning cable', 'iPhone 13', 'Frying pan', 'Flower pot', 'Full time job', 'Parking spot',
  'Please help me choose a laptop', 'Parents visiting for graduation', 'Current students only', 'Mac Studio M2', 'Night light',
  'Mini fridge', 'Microwave']
const RENTING = ['租房避坑指南', 'How do I break my lease early?', 'Lease signing for fall 2027', '签lease要注意什么',
  'Is $900 rent normal here?', 'Rent went up 8% this year', 'Subletting for the summer', 'Best apartment near the Quad?']
const SUBLETTING = '转租需要房东同意吗'
const HOMES = ['Lease takeover at Octave, January to July', 'Take over my lease, 1b1b', '转lease，Green 街一室一卫', 'Room to rent near Grainger',
  'Rent: $850 a month', 'Sublet at Latitude']
const AIRPORT = ['机场', '接机', '求接机', '奥黑尔', 'airport', 'O\'Hare', 'O\u2019Hare', 'ohare', 'ORD', 'UIUC to ORD']
const RIDE = ['拼车', '求拼车', '顺风车', '搭车', 'ride', 'rideshare', 'carpool']
const AIRPORT_RIDE = ['ride to ORD', 'airport ride', '拼车 ORD', 'ORD拼车', '求拼车去机场']

// The queries; what the community finds, which reads the first eight terms; what the listings find besides
// with all twelve, in a title, a destination or the first line of a description; and the words of the list
// that everyday titles hold. "lease" and "rent" stand whole, because a title that opens with one has no
// space before it: "Please", "Parents" and "Current" come with them, and "Mac Studio" with "studio".
for (const [queries, posts, listings = [], inside = []] of [
  [['租房', '求租房', '租房子', '香槟租房'], [...RENTING, 'Studio near the Quad?', 'Off-campus housing for two'], [SUBLETTING, ...HOMES, '租约到七月底', '3b1b 空一间', '单间出租'], ['lease', 'rent', 'studio']],
  [['租房'], [], ['2B2B at The Dean'], ['lease', 'rent', 'studio']],
  [['转租', '求转租'], [SUBLETTING, 'Subletting for the summer', 'How do I break my lease early?', 'Rent went up 8% this year', '租房避坑指南'],
    [...HOMES, 'Lease Transfer - Octave 3b3b', 'lease转让，近 Grainger', '租约到七月底', 'Apartment on Green, May to August'], ['rent']],
  [['合租房'], [...RENTING, '合租怎么分水电费', 'Looking for a roommate'], [SUBLETTING, ...HOMES, 'Studio near the Quad?', 'Off-campus housing for two', '找室友，春季'], ['lease', 'rent', 'studio']],
  [['短租房'], [...RENTING, '短租三个月求推荐', 'Short term room over winter break'], [SUBLETTING, ...HOMES, 'Studio near the Quad?', 'Off-campus housing for two', 'Short-term stay in January'], ['lease', 'rent', 'studio']],
  [['合租', '求合租', '室友', 'roommate'], ['合租怎么分水电费', '找室友，春季', 'Looking for a roommate']],
  [['短租', '求短租'], ['短租三个月求推荐', '转租需要房东同意吗', 'Subletting for the summer', 'Short-term lease, May to August', 'Short term room over winter break']],
  [['房子', '找房子'], ['这边的房子冬天冷吗', '租房避坑指南', '转租需要房东同意吗', '公寓什么时候开始找', 'Best apartment near the Quad?', 'Subletting for the summer']],
  [['床', '单人床', '双人床'], ['床垫去哪里买划算', 'Where to buy a cheap mattress?'],
    ['Queen size frame', 'King size frame', 'Twin size frame, black metal', 'Twin XL topper', 'Queen box spring', 'Full box spring', 'Twin bed, white']],
  [['台灯', 'lamp', 'lamps', 'floor lamp'], ['台灯，三档调光', 'IKEA floor lamp', 'LED desk light with USB']],
  [['lamp', 'lamps', 'floor lamp'], ['落地灯，暖光']],
  [['电脑'], ['Is a gaming PC overkill for MechSE?', 'Linux on a ThinkPad, any trouble?'], [], ['laptop']],
  [['电脑', '笔记本电脑', '笔记本 电脑', '电脑笔记本', '电脑 笔记本', '二手笔记本电脑'], ['电脑坏了去哪里修', 'Where can I get my laptop fixed?', 'Which computer for CS?', 'MacBook Air M2', 'Dell XPS 13', 'Lenovo Legion 5'],
    ['HP Envy x360', 'ASUS ZenBook 14', 'Acer Swift 3', 'ThinkPad X1 Carbon', 'Surface Pro 8'], ['laptop']],
  [['笔记本'], ['电脑坏了去哪里修', 'Where can I get my laptop fixed?', 'MacBook Air M2', 'ThinkPad X1 Carbon', 'Surface Pro 8'], ['Notebook, 14 inch'], ['laptop']],
  [['苹果'], ['iPhone 15 Pro', 'MacBook Air M2', 'iPad mini'], ['AirPods, second generation', 'Apple Watch SE'], ['airpods', 'iphone', 'mac']],
  [['小米'], ['Redmi Buds 4', 'Mi Band 8, black', 'Xiaomi power bank', '米家台灯，几乎没用', 'Mijia air purifier']],
  [['公寓'], ['Two bedroom at Bankier, $1100', 'Studio near the Quad?', 'Apartment on Green, May to August'], [], ['studio']],
  [AIRPORT, ['机场接送求推荐', '接机被放鸽子了怎么办', '寒假怎么去奥黑尔最省钱', 'Which bus goes to the airport?', 'Splitting an Uber to O\'Hare',
    'O\u2019Hare on Friday, two seats left', 'Anyone driving to ORD on Friday?'],
    ['Chicago ORD', '芝加哥 ORD 机场', 'Driving to OHare Saturday morning', '周五去ORD，还有两个空位']],
  [RIDE, ['周日拼车，两个空位', '顺风车靠谱吗', '有人一起搭车去圣路易斯吗', 'Need a ride on Friday', 'Ride to Midway on the 21st',
    'Rides from campus every Sunday', 'Carpool for Thanksgiving?'],
    ['Chicago ORD', '芝加哥 ORD 机场', 'O\'Hare Terminal 5', '求接机，1 月 10 日下午到']],
  [AIRPORT_RIDE, ['周日拼车，两个空位', 'Carpool for Thanksgiving?', '1月9日ORD到学校拼车', '机场接送求推荐', '接机被放鸽子了怎么办',
    'Which bus goes to the airport?', 'Anyone driving to ORD on Friday?'],
    ['Chicago ORD', '芝加哥 ORD 机场', 'Splitting an Uber to O\'Hare', 'Need a ride on Friday', '周五去ORD，还有两个空位']],
  [['手机卡', '电话卡', 'sim card', 'simcard', 'sim卡', 'SIM 卡'],
    ['手机卡哪家信号好', '电话卡和银行卡哪个先办', 'SIM card at the airport or in town?', 'SIM卡一张，没拆封', '哪里买 SIM 卡最方便', 'Does an eSIM work here?',
      'Which phone plan is best for students?'], ['US simcard, never used', 'T-Mobile SIM-card, 30 days']],
  [['火锅', '火锅店', 'hot pot', 'hotpot'], ['火锅底料去哪里买', 'Hot pot place that is open late?', 'Electric hotpot']],
  [['电饭煲', '小电饭煲', '电饭锅', 'rice cooker'], ['宿舍能用电饭煲吗', '小电饭锅，九成新', 'Is a rice cooker allowed in the dorm?', 'Zojirushi, 5.5 cups']],
  [['课本', '教材'], ['课本去哪里买便宜', 'PHYS 211 教材', 'Where do you find cheap textbooks?']],
]) {
  for (const query of queries) {
    test(`"${query}" finds what is meant by it and brings nothing else`, () => {
      const terms = expandSearch(query)
      const typed = ['airport', 'carpool', 'sim card', 'simcard'].includes(query) ? [] : [query.toLowerCase()]
      assert.deepEqual(terms.slice(0, typed.length), typed)
      for (const title of posts) assert.ok(taken(terms.slice(0, 8), title), `${query} finds "${title}" early: ${terms.join(' | ')}`)
      for (const title of listings) assert.ok(taken(terms, title), `${query} finds "${title}": ${terms.join(' | ')}`)
      // The typed words go out as typed, whatever they are inside of or near to ("ride" is in
      // "bridesmaid"); the terms added to them are not. Four words go out only cut ("irport").
      for (const title of EVERYDAY) {
        if (inside.some(word => title.toLowerCase().includes(word))) continue
        assert.ok(!taken(terms.slice(typed.length), title), `${query} brings "${title}": ${terms.join(' | ')}`)
      }
    })

    test(`"${query}" finds the same through the search of the web page, and brings nothing else`, () => {
      const read = readQuery(query), reads = forumTerms(read), sells = marketTerms(read)
      const asked = (expressions, title) => expressions.some(term => new RegExp(term).test(fold(title)))
      for (const title of posts) {
        assert.ok(asked(reads, title), `${query} reads "${title}": ${reads.join(' | ')}`)
        assert.deepEqual(orderRows([title], read, text => ({ title: text, body: '' }), true), [title], `${query} keeps "${title}"`)
      }
      for (const title of [...posts, ...listings]) assert.ok(taken(sells, title), `${query} finds "${title}": ${sells.join(' | ')}`)
      // As above: the words as typed go out as typed, and only what is added to them is held against everyday titles.
      const typed = read.pieces.flatMap(piece => [...piece.own, ...(piece.parts ?? [])])
      const added = reads.filter(term => !typed.some(word => expression(word) === term))
      const sold = sells.filter(term => ![query.toLowerCase(), ...typed, ...read.typed].includes(term))
      for (const title of EVERYDAY) {
        if (inside.some(word => title.toLowerCase().includes(word))) continue
        assert.ok(!asked(added, title), `${query} reads "${title}": ${added.join(' | ')}`)
        assert.ok(!taken(sold, title), `${query} brings "${title}": ${sold.join(' | ')}`)
      }
    })
  }
}

// Two words that each have a list, against titles that hold only one of them.
for (const [queries, titles] of [
  [['租房 室友', '租房找室友', '室友 租房'], ['租房避坑指南', 'Lease signing for fall 2027', '找室友，春季', 'Looking for a female roommate']],
  [['转租 室友'], [SUBLETTING, 'Subletting for the summer', '找室友，春季', 'Looking for a female roommate']],
  [['床 桌子', '桌子和床'], ['Desk, white', 'Bed frame, full']],
  [['公寓转租'], [SUBLETTING, 'Apartment on Green, May to August']],
  [['笔记本 显示器'], ['电脑坏了去哪里修', 'Monitor, 27 inch']],
]) {
  for (const query of queries) {
    test(`"${query}" finds a title with either of its two words`, () => {
      const terms = expandSearch(query)
      assert.ok(terms.length <= 12)
      for (const title of titles) assert.ok(taken(terms.slice(0, 8), title), `${query} finds "${title}" early: ${terms.join(' | ')}`)
    })
  }
}

test('two terms of the first word and one of each other take their turns, and no word is left out', () => {
  assert.deepEqual(expandSearch('床 书桌 椅子').slice(1, 8), ['desk', 'study desk', 'chair', '床', 'ikea linnmon', 'standing desk', 'herman miller'])
  for (const query of ['床 书桌 椅子', '椅子 床 书桌']) {
    for (const title of ['Desk, white', 'IKEA chair, black', 'Bed frame, full']) {
      assert.ok(taken(expandSearch(query), title), `${query} finds "${title}": ${expandSearch(query).join(' | ')}`)
    }
  }
  // Both lists begin with "desk". The second one sends its next word in its place.
  assert.deepEqual(expandSearch('桌子 书桌').slice(1, 4), ['desk', 'table', 'study desk'])
})

test('the community reads no maker whose letters stand inside other words, and homes stand above curtains', () => {
  for (const title of ['Which PHP class is good?', 'Touchpad gestures for slides']) assert.ok(!taken(expandSearch('电脑').slice(0, 8), title), title)
  const homes = expandSearch('公寓')
  assert.ok(score(homes, 'Two bedroom at Bankier, $1100') > score(homes, 'Blackout curtains for bedroom'))
})

test('beside another word, what else a maker makes comes last', () => {
  for (const [query, title] of [['苹果手机', 'iPhone 15 Pro Max 256GB'], ['苹果充电器', 'USB-C charger, 20W']]) {
    const terms = expandSearch(query)
    for (const other of ['AirPods', 'AirPods Pro']) assert.ok(score(terms, title) > score(terms, other), `${query}: "${title}" before "${other}"`)
  }
})

test('a word for the state of a thing leaves the places to the thing', () => {
  for (const state of ['二手', '全新', '免费', '九成新', '八成新', '急售', '毕业', '包邮', '议价', '议价空间', '自提', '配送']) {
    for (const thing of ['电脑', '耳机', '书桌']) {
      const meant = expandSearch(thing).slice(1)
      assert.deepEqual(expandSearch(state + thing).slice(1, 1 + meant.length), meant)
    }
  }
  assert.deepEqual(expandSearch('二手书桌').slice(-2), ['used', 'pre-owned'])
  assert.deepEqual(expandSearch('二手'), ['二手', 'used', 'pre-owned'])
  assert.deepEqual(expandSearch('二手苹果').slice(-4), ['airpods', 'apple watch', 'used', 'pre-owned'])
})

test('a ride to the airport stands above whatever the typed word itself brings', () => {
  for (const query of [...AIRPORT, ...RIDE, ...AIRPORT_RIDE]) {
    const terms = expandSearch(query)
    for (const place of ['Chicago ORD', '芝加哥 ORD 机场']) {
      for (const title of EVERYDAY) assert.ok(score(terms, place) > score(terms, title), `${query}: "${place}" before "${title}"`)
    }
  }
})

test('words for a car and for a phone still bring theirs', () => {
  assert.ok(expandSearch('二手车').includes('toyota'))
  assert.ok(expandSearch('手机').includes('iphone'))
  assert.ok(expandSearch('锅').includes('pan'))
  assert.ok(taken(expandSearch('carpool'), 'Car pool to Chicago on Friday'))
  assert.ok(taken(expandSearch('公寓转租'), 'Two bedroom at Bankier, $1100'))
})

test('both search boxes send the words as typed, with only the LIKE wildcards escaped', async () => {
  assert.deepEqual(await listingSearch('3.5mm jack'), [['search_items_fuzzy_v2', ['3.5mm jack']]])
  assert.deepEqual(await communitySearch('3.5mm jack'), [['search_community_posts', ['3.5mm jack']]])
  const typed = '50%_off (new), v2.0'
  const sent = ['50\\%\\_off (new), v2.0']
  assert.deepEqual(await listingSearch(typed), [['search_items_fuzzy_v2', sent]])
  assert.deepEqual(await communitySearch(typed), [['search_community_posts', sent]])
})
