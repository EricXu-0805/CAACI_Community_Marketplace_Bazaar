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
const { expression, forumTerms, looseForumTerms, looseMarketTerms, anyTerm, twoPieces, marketTerms, marketPairs, nickname } = load('search/terms')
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

// ---- bounds --------------------------------------------------------------------------------------------------------
test('whatever is typed: short addresses, whole expressions, terms the server takes', () => {
  for (const text of HOSTILE) {
    const name = JSON.stringify(text.slice(0, 30)), query = readQuery(text), terms = forumTerms(query)
    assert.ok(query.pieces.length <= 12 && query.text.length <= 100, name)
    assert.ok(terms.length <= 8, name)
    const again = secondTry(query)
    const conditions = [anyTerm(query, terms), anyTerm(query, terms, ['title']), twoPieces(query), ...(again ? [anyTerm(again, looseForumTerms(again))] : [])]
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
