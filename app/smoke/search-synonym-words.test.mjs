import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'
import { postgrestDouble } from './postgrest-double.mjs'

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
  ref, useI18n: () => ({ t: key => key, lang: ref('en') }), onAccountTransition: () => {},
  useModeration: () => ({ blockedIds: ref(new Set()), ensureLoaded: async () => ({ ok: true }) }),
  friendlyErrorMessage: () => 'failed', expandSearch,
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

// What newcomers type first, against words that another post may use for the same thing. The community
// search reads the first eight terms. A term is looked for inside words too, so a short everyday word
// ("light", "rent", "full", "ord") finds posts about something else.
for (const [query, wanted, never] of [
  ['拼车', ['carpool', '顺风车', '接机'], ['car', 'toyota']],
  ['求拼车', ['拼车', 'carpool'], ['car', 'toyota']],
  ['carpool', ['拼车'], []],
  ['接机', ['机场', 'airport'], []],
  ['机场', ['airport', "o'hare", '奥黑尔'], ['ord']],
  // A phone writes the apostrophe as a curly one.
  ['O\u2019Hare', ["o'hare", '机场'], []],
  ['合租', ['室友', 'roommate'], []],
  ['roommate', ['室友'], []],
  ['短租', ['转租', 'sublease'], []],
  ['房子', ['租房', 'apartment'], []],
  ['租房', ['转租', 'sublease'], ['lease', 'rent']],
  ['转租', ['sublease'], ['rent']],
  ['手机卡', ['sim card', '电话卡'], ['phone', 'iphone', 'sim']],
  ['火锅', ['hot pot'], ['pot', 'pan']],
  ['电饭煲', ['电饭锅', 'rice cooker'], []],
  ['课本', ['教材', 'textbook'], []],
  ['床', ['bed', 'mattress'], ['twin', 'full', 'queen', 'king']],
  ['台灯', ['lamp', 'desk light'], ['light']],
  ['lamp', ['台灯'], ['light']],
]) {
  test(`"${query}" asks for ${wanted.join(', ')}${never.length ? ` and never for ${never.join(', ')}` : ''}`, () => {
    const terms = expandSearch(query)
    assert.equal(terms[0], query.toLowerCase())
    for (const word of wanted) assert.ok(terms.slice(0, 8).includes(word), `${query} asks for ${word} early: ${terms}`)
    for (const word of never) assert.ok(!terms.includes(word), `${query} does not ask for ${word}: ${terms}`)
  })
}

test('words for a car and for a phone still bring theirs', () => {
  assert.ok(expandSearch('二手车').includes('toyota'))
  assert.ok(expandSearch('手机').includes('iphone'))
  assert.ok(expandSearch('锅').includes('pan'))
})

test('both search boxes send the words as typed, with only the LIKE wildcards escaped', async () => {
  assert.deepEqual(await listingSearch('3.5mm jack'), [['search_items_fuzzy_v2', ['3.5mm jack']]])
  assert.deepEqual(await communitySearch('3.5mm jack'), [['search_community_posts', ['3.5mm jack']]])
  const typed = '50%_off (new), v2.0'
  const sent = ['50\\%\\_off (new), v2.0']
  assert.deepEqual(await listingSearch(typed), [['search_items_fuzzy_v2', sent]])
  assert.deepEqual(await communitySearch(typed), [['search_community_posts', sent]])
})
