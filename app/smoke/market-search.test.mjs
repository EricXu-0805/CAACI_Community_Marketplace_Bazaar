import test from 'node:test'
import assert from 'node:assert/strict'
import { listed as from, market, until } from './search-fixture.mjs'

/*
 * The market search as the web page does it: useItems as shipped asks search_items_fuzzy_v2 with the terms the page
 * makes of the query, and puts the rows in order itself. Without the file of the search it asks as it always did.
 */
const item = (n, title, extra = {}) => ({
  id: `item-${String(n).padStart(4, '0')}`, user_id: 'seller', title, title_i18n: null, description_i18n: null, images: [], listing_details: null, ...extra,
})
const titles = h => h.items.value.map(row => row.title)

test('a listing is found with a slip, the sound or a part of what was typed', async () => {
  // \u6e38\u6cf3\u955c: swimming goggles.
  const rows = [item(1, 'Keyboard, black'), item(2, '\u6e38\u6cf3\u955c'), item(3, 'Telescope with tripod'), item(4, 'Garden chair')]
  for (const [query, wanted] of [['keybord', 'Keyboard, black'], ['youyong', '\u6e38\u6cf3\u955c'], ['is there a telescope for sale', 'Telescope with tripod']]) {
    const h = market({ answer: from(rows) })
    await h.fetchItems({ search: query, reset: true })
    assert.equal(titles(h)[0], wanted, query)
    assert.equal(titles(h).includes('Garden chair'), false, query)
    assert.ok(h.calls.every(call => call.name === 'search_items_fuzzy_v2'))
  }
})

test('the page puts the rows of one word in order too: the word in the title before the word in the text', async () => {
  const rows = [
    item(1, 'Moving box set', { description_i18n: { en: 'With a tripod.' } }), item(2, 'Camera bag', { description_i18n: { en: 'Fits a tripod.' } }), item(3, 'Tripod, 160 cm'),
  ]
  const h = market({ answer: from(rows) })
  await h.fetchItems({ search: 'tripod', reset: true })
  assert.deepEqual(titles(h), ['Tripod, 160 cm', 'Moving box set', 'Camera bag'])
})

test('no row of the function is left out, and more pages follow to the last one', async () => {
  const rows = [...Array.from({ length: 148 }, (_, i) => item(i, `Lamp ${i}`)), item(200, 'Rug', { description_i18n: { en: 'Goes with the lamp.' } })]
  const h = market({ answer: from(rows) })
  await h.fetchItems({ search: 'lamp', reset: true })
  assert.equal(h.items.value.length, 20)
  let page = 0
  while (h.hasMore.value && page < 20) await h.fetchItems({ search: 'lamp', page: ++page })
  assert.deepEqual(new Set(h.items.value.map(row => row.id)), new Set(rows.map(row => row.id)))
  assert.equal(h.items.value.length, rows.length)
  assert.ok(h.calls.every(call => call.args.limit_in <= 100 && call.args.offset_in % call.args.limit_in === 0))
  // One call for the first hundred, then as many as the pages behind them need.
  assert.deepEqual(h.calls.map(call => [call.args.offset_in, call.args.limit_in]), [[0, 100], [100, 20], [120, 20], [140, 20]])
})

test('of more rows than one answer holds, those with two of the words come first', async () => {
  const lamps = Array.from({ length: 130 }, (_, i) => item(i, `Lamp ${i}`))
  const rows = [...lamps.slice(0, 100), item(500, 'Lamp with a green shade'), item(501, 'Green lamp'), ...lamps.slice(100)]
  const h = market({ answer: from(rows) })
  await h.fetchItems({ search: 'green lamp', reset: true })
  assert.deepEqual(new Set(titles(h).slice(0, 2)), new Set(['Green lamp', 'Lamp with a green shade']))
  assert.equal(h.calls.length, 2)
  assert.ok(h.calls[1].args.terms_in.includes('green%lamp') && h.calls[1].args.terms_in.includes('lamp%green'))
  // They come once, and every page before the last is a full one.
  for (let page = 1; page <= 6; page++) {
    await h.fetchItems({ search: 'green lamp', page })
    assert.equal(h.items.value.length, Math.min(rows.length, 20 * (page + 1)))
  }
  assert.equal(h.hasMore.value, false)
})

test('a guess is asked for only where no listing holds the word, and the page says what was meant', async () => {
  // Two people wrote the word with the slip: more rows with the right one stay away.
  const typed = market({ answer: from([...Array.from({ length: 90 }, (_, i) => item(i, `Mattress ${i}`)), item(500, 'Matress, queen'), item(501, 'Old matress')]) })
  await typed.fetchItems({ search: 'matress', reset: true })
  assert.deepEqual([titles(typed), typed.meant.value, typed.calls.length], [['Matress, queen', 'Old matress'], [], 1])

  const rows = [...Array.from({ length: 150 }, (_, i) => item(i, `Keyboard ${i}`)), item(900, 'Green chair')]
  const h = market({ answer: from(rows) })
  await h.fetchItems({ search: 'Keybord', reset: true })
  assert.equal(h.calls.length, 2)
  assert.deepEqual(h.meant.value, [{ typed: 'Keybord', meant: 'keyboard' }])
  for (let page = 1; h.hasMore.value && page < 20; page++) await h.fetchItems({ search: 'Keybord', page })
  assert.equal(new Set(h.items.value.map(row => row.id)).size, 150)
  assert.equal(h.items.value.length, 150)

  // What the function finds by likeness stays, behind the rows of the guess, and comes once.
  const alike = item(700, 'Key board stand'), both = market({ answer: args => args.terms_in.includes('keyboard') ? [item(1, 'Keyboard'), alike] : [alike, item(701, 'Keychain')] })
  await both.fetchItems({ search: 'keybord', reset: true })
  assert.deepEqual(titles(both), ['Keyboard', 'Key board stand', 'Keychain'])
  await both.fetchItems({ search: 'desk', reset: true })
  assert.deepEqual(both.meant.value, [])
  await both.fetchItems({ search: 'keybord', reset: true })
  both.clearItems()
  assert.deepEqual(both.meant.value, [])
})

test('every call of a search carries every filter of the page', async () => {
  const rows = Array.from({ length: 130 }, (_, i) => item(i, i % 2 ? `Lamp ${i}` : `Green ${i}`))
  const h = market({ answer: from(rows) })
  const filters = { category: 'furniture', condition: 'good', priceMin: 5, priceMax: 90, userId: 'seller', listingType: 'sell', location: ' ISR ', verifiedOnly: true, detailDate: '2026-12-20', priceUnit: 'month' }
  await h.fetchItems({ search: 'green lamp', reset: true, ...filters })
  for (let page = 1; page < 6; page++) await h.fetchItems({ search: 'green lamp', page, ...filters })
  assert.ok(h.calls.length > 2)
  for (const { args: { terms_in, limit_in, offset_in, ...rest } } of h.calls) {
    assert.ok(terms_in.length && terms_in.length <= 12 && limit_in && offset_in >= 0)
    assert.deepEqual(rest, {
      category_in: 'furniture', condition_in: 'good', price_min_in: 5, price_max_in: 90, user_id_in: 'seller', listing_type_in: 'sell',
      location_in: 'ISR', verified_only_in: true, detail_date_in: '2026-12-20', price_unit_in: 'month',
    })
  }
  const open = market({ answer: from(rows) })
  await open.fetchItems({ search: 'lamp', reset: true, priceMin: -1, priceMax: undefined })
  assert.deepEqual([open.calls[0].args.price_min_in, open.calls[0].args.price_max_in], [null, null])
})

test('without the file of the search the function is asked as it was', async () => {
  const rows = Array.from({ length: 30 }, (_, i) => item(i, `Telescope ${i}`))
  const h = market({ answer: from(rows), file: async () => null })
  await h.fetchItems({ search: 'telescope', reset: true })
  await h.fetchItems({ search: 'telescope', page: 1 })
  assert.deepEqual(h.calls.map(call => [call.args.terms_in, call.args.limit_in, call.args.offset_in]), [[['telescope'], 20, 0], [['telescope'], 20, 20]])
  assert.equal(h.items.value.length, 30)
  assert.equal(h.hasMore.value, false)
})

test('an error of the function reaches the reader as before, after one call', async () => {
  const h = market({ answer: () => ({ code: '57014', message: 'canceling statement due to statement timeout' }) })
  await h.fetchItems({ search: 'green lamp', reset: true })
  assert.equal(h.calls.length, 1)
  assert.ok(h.fetchError.value)
  assert.equal(h.loading.value, false)
  assert.deepEqual(h.items.value, [])
})

test('where only a further call of a search fails or hangs, the reader gets what came before it', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const rows = Array.from({ length: 130 }, (_, i) => item(i, i % 2 ? `Lamp ${i}` : `Green ${i}`)), refused = { code: '57014', message: 'canceling statement due to statement timeout' }
  const further = answer => market({ answer: args => args.terms_in.includes('green%lamp') ? answer() : from(rows)(args) })
  const reported = [['SEARCH_TIMEOUT', { tags: { source: 'items.search_more' }, level: 'warning' }]]
  for (const [name, answer, reports] of [
    ['refused', () => refused, reported], ['cut off', () => { throw new TypeError('Failed to fetch') }, []], ['hanging', () => new Promise(() => {}), []],
  ]) {
    const h = further(answer), search = h.fetchItems({ search: 'green lamp', reset: true })
    await until(() => h.calls.length === 2)
    if (name === 'hanging') {
      t.mock.timers.tick(2_999)
      await new Promise(resolve => setImmediate(resolve))
      assert.equal(h.loading.value, true)
      t.mock.timers.tick(1)
    }
    await search
    assert.equal(h.fetchError.value, '', name)
    assert.equal(h.items.value.length, 20, name)
    assert.equal(h.calls.length, 2, name)
    assert.deepEqual(h.reports.map(([error, context]) => [error.code, context]), reports, name)
  }
  // The call for a guess: beside rows it can only add, and alone it is the search.
  for (const [found, failed] of [[[item(1, 'Green chair')], false], [[], true]]) {
    const h = market({ answer: args => h.calls.length > 1 ? refused : found })
    await h.fetchItems({ search: 'green keybord', reset: true })
    assert.equal(h.calls.length, 2)
    assert.equal(!!h.fetchError.value, failed)
    assert.deepEqual([h.items.value.length, h.meant.value], [found.length, []])
  }
})

test('a page that failed is asked for again without a row lost', async () => {
  const rows = Array.from({ length: 150 }, (_, i) => item(i, `Lamp ${i}`))
  let refuse = false
  const h = market({ answer: args => refuse ? { code: '57014' } : from(rows)(args) })
  await h.fetchItems({ search: 'lamp', reset: true })
  for (let page = 1; page < 5; page++) await h.fetchItems({ search: 'lamp', page })
  refuse = true
  await h.fetchItems({ search: 'lamp', page: 5 })
  assert.ok(h.fetchError.value)
  refuse = false
  let page = 4
  while (h.hasMore.value && page < 20) await h.fetchItems({ search: 'lamp', page: ++page })
  assert.equal(new Set(h.items.value.map(row => row.id)).size, 150)
})

test('a newer search ends the older one: no further call, no row of it', async () => {
  let go
  const slow = new Promise(resolve => { go = resolve })
  const rows = [...Array.from({ length: 120 }, (_, i) => item(i, `Lamp ${i}`)), item(500, 'Telescope')]
  const h = market({ answer: async args => { if (args.terms_in.includes('lamp')) await slow; return from(rows)(args) } })
  const older = h.fetchItems({ search: 'green lamp', reset: true })
  await until(() => h.calls.length === 1)
  await h.fetchItems({ search: 'telescope', reset: true })
  go()
  await older
  assert.deepEqual(titles(h), ['Telescope'])
  assert.equal(h.calls.length, 2, 'the replaced search asked for its pairs')
  assert.equal(h.fetchError.value, '')
  assert.deepEqual(h.reports, [])
})

test('another account never sees what a search of the one before it brings', async () => {
  let go
  const slow = new Promise(resolve => { go = resolve })
  const h = market({ answer: async args => { await slow; return from([item(1, 'Lamp')])(args) } })
  h.transitionAccount('reader')
  const search = h.fetchItems({ search: 'lamp', reset: true })
  await until(() => h.calls.length === 1)
  h.transitionAccount('somebody-else')
  go()
  await search
  assert.deepEqual(h.items.value, [])
  assert.equal(h.fetchError.value, '')
})

test('listings of a blocked seller stay away, and the pages behind them still come', async () => {
  const rows = Array.from({ length: 45 }, (_, i) => item(i, `Lamp ${i}`, { user_id: i % 3 ? 'seller' : 'blocked' }))
  const h = market({ answer: from(rows), blocked: ['blocked'] })
  await h.fetchItems({ search: 'lamp', reset: true })
  let page = 0
  while (h.hasMore.value && page < 9) await h.fetchItems({ search: 'lamp', page: ++page })
  assert.equal(h.items.value.length, 30)
  assert.ok(h.items.value.every(row => row.user_id === 'seller'))
})

test('time, rows and calls of a search are measured, never its words', async () => {
  const h = market({ answer: from([item(1, 'Lamp'), item(2, 'Green chair')]) })
  await h.fetchItems({ search: 'green lamp', reset: true })
  assert.equal(h.measured.length, 1)
  const [room, startedAt, ...numbers] = h.measured[0]
  assert.equal(room, 'market')
  assert.ok(Math.abs(Date.now() - startedAt) < 60_000)
  assert.deepEqual(numbers, [2, 1])
})
