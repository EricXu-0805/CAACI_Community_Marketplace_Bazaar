import test from 'node:test'
import assert from 'node:assert/strict'
import { listingFeed, listingRows } from './listing-feed-fixture.mjs'

const NOW = Date.parse('2026-12-23T03:00:00Z')
const ids = rows => rows.map(row => row.id)

for (const sort of ['price_asc', 'price_desc', 'popular']) {
  for (const pages of [1, 3, 10]) {
    for (const hiddenCount of [1, 3]) {
      test(`${sort}: switching after ${pages} pages and ${hiddenCount} hides adds a full page with few requests`, async t => {
        t.mock.timers.enable({ apis: ['Date'], now: NOW })
        const rows = listingRows(330, sort)
        const h = listingFeed(rows)
        for (let page = 0; page < pages; page++) {
          assert.equal(await h.fetchItems({ sort, page, reset: page === 0 }), true, h.fetchError.value)
        }
        assert.deepEqual(ids(h.items.value), ids(rows.slice(0, pages * 20)))
        const shownArray = h.items.value
        const shownRows = [...h.items.value]
        const shownIds = new Set(ids(shownRows))
        h.hiddenIds.value = new Set(ids(rows.slice(0, hiddenCount)))
        const beforeCalls = h.calls.length

        assert.equal(await h.fetchItems({ sort, page: pages }), true, h.fetchError.value)
        const added = h.items.value.slice(shownRows.length)
        const calls = h.calls.slice(beforeCalls)
        const browses = calls.filter(call => call.rpc === 'browse_listing_ids')
        const reads = calls.filter(call => call.table === 'items')
        const requestsBound = Math.ceil(pages * 20 / 100) + 3
        t.diagnostic(JSON.stringify({
          added: added.length, rpc: browses.length, itemReads: reads.length, requestsBound,
          batches: browses.map(call => [call.args.offset_in, call.args.limit_in]),
        }))
        assert.ok(added.length >= 20, 'one load adds a full page when enough unseen listings remain')
        assert.ok(calls.length <= requestsBound, 'catching up uses large batches and few row reads')
        assert.ok(browses.every(call => call.args.limit_in <= 100), 'RPC batches respect the server limit')
        assert.ok(reads.every(call => {
          const requested = call.steps.find(([method, field]) => method === 'in' && field === 'id')?.[2]
          return requested?.length && requested.every(id => !shownIds.has(id))
        }), 'already shown IDs are not fetched again')
        assert.equal(h.items.value, shownArray)
        for (let index = 0; index < shownRows.length; index++) {
          assert.equal(h.items.value[index], shownRows[index], 'shown rows keep their positions')
        }
        assert.deepEqual(ids(added), ids(rows.slice(pages * 20, pages * 20 + added.length)))
        assert.equal(new Set(ids(h.items.value)).size, h.items.value.length)
        assert.equal(h.hasMore.value, true)
      })
    }
  }
}

for (const sort of ['price_asc', 'price_desc', 'popular']) {
  for (const preference of ['hidden', 'blocked', 'hidden and blocked']) {
    test(`${sort}: further ${preference} changes while browsing retain every remaining listing`, async t => {
      t.mock.timers.enable({ apis: ['Date'], now: NOW })
      const rows = listingRows(330, sort)
      for (const row of rows.slice(5, 10)) row.user_id = 'another-seller'
      const h = listingFeed(rows)
      for (let page = 0; page < 3; page++) {
        assert.equal(await h.fetchItems({ sort, page, reset: page === 0 }), true, h.fetchError.value)
      }
      h.hiddenIds.value.add(rows[0].id)
      assert.equal(await h.fetchItems({ sort, page: 3 }), true, h.fetchError.value)
      assert.equal(await h.fetchItems({ sort, page: 4 }), true, h.fetchError.value)
      assert.ok(h.calls.some(call => call.rpc === 'browse_listing_ids'))
      const shownArray = h.items.value
      const shownRows = [...h.items.value]
      if (preference.includes('hidden')) h.hiddenIds.value.add(rows[1].id)
      if (preference.includes('blocked')) h.blockedIds.value.add('another-seller')
      const visible = () => h.items.value.filter(row =>
        !h.hiddenIds.value.has(row.id) && !h.blockedIds.value.has(row.user_id))

      for (let page = 5; h.hasMore.value; page++) {
        assert.ok(page < 40, 'paging reaches the end')
        const before = visible().length
        assert.equal(await h.fetchItems({ sort, page }), true, h.fetchError.value)
        assert.ok(visible().length > before || !h.hasMore.value, 'a load adds listings or reaches the end')
        assert.equal(h.items.value, shownArray, 'the list is not replaced')
        for (let index = 0; index < shownRows.length; index++) {
          assert.equal(h.items.value[index], shownRows[index], 'shown rows keep their positions')
        }
        assert.equal(new Set(ids(visible())).size, visible().length, 'each remaining listing appears once')
      }
      assert.deepEqual(ids(visible()), ids(rows.filter(row =>
        !h.hiddenIds.value.has(row.id) && !h.blockedIds.value.has(row.user_id))),
      'later preference changes must not skip unseen listings')
      assert.equal(h.hasMore.value, false)
    })
  }
}

for (const sort of ['price_asc', 'price_desc', 'popular']) {
  for (const expired of [0, 25]) {
    test(`${sort}: paging after hiding the first row keeps every remaining listing (${expired} earlier dates)`, async t => {
      t.mock.timers.enable({ apis: ['Date'], now: NOW })
      const rows = listingRows(85, sort, index => index < expired ? '2026-12-21' : null)
      const expected = rows.slice(expired)
      const h = listingFeed(rows)
      assert.equal(await h.fetchItems({ sort, reset: true }), true, h.fetchError.value)
      assert.deepEqual(ids(h.items.value), ids(expected.slice(0, 20)))
      assert.equal(h.calls.some(call => call.rpc), false)

      const shownArray = h.items.value
      const shownRows = [...h.items.value]
      const hidden = shownRows[0].id
      h.hiddenIds.value = new Set([hidden])
      const visible = () => h.items.value.filter(row => !h.hiddenIds.value.has(row.id))

      for (let page = 1; h.hasMore.value; page++) {
        assert.ok(page < 12, 'paging reaches the end')
        const before = visible().length
        assert.equal(await h.fetchItems({ sort, page }), true, h.fetchError.value)
        assert.ok(visible().length > before || !h.hasMore.value,
          'a load adds listings or reaches the end')
        assert.equal(h.items.value, shownArray, 'the visible list is not replaced')
        for (let index = 0; index < shownRows.length; index++) {
          assert.equal(h.items.value[index], shownRows[index], 'shown rows keep their positions')
        }
        assert.equal(new Set(ids(visible())).size, visible().length, 'each listing appears once')
      }
      assert.deepEqual(ids(visible()), ids(expected.filter(row => row.id !== hidden)))
      assert.equal(h.hasMore.value, false)
      assert.ok(h.calls.some(call => call.rpc === 'browse_listing_ids'))
    })
  }
}
