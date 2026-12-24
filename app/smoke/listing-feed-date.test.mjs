import test from 'node:test'
import assert from 'node:assert/strict'
import { listingFeed, listingRows } from './listing-feed-fixture.mjs'

const BEFORE = Date.parse('2026-12-23T05:59:00Z')
const AFTER = Date.parse('2026-12-23T06:01:00Z')
const ids = rows => rows.map(row => row.id)

async function remainingPages(h, options) {
  for (let page = 1; h.hasMore.value; page++) {
    assert.ok(page < 10, 'the list reaches its end')
    assert.equal(await h.fetchItems({ ...options, page }), true, h.fetchError.value)
  }
}

for (const sort of ['price_asc', 'price_desc', 'popular']) {
  for (const path of ['table', 'browse', 'table then browse']) {
    test(`${sort} ${path}: one list keeps its campus date across midnight`, async t => {
      t.mock.timers.enable({ apis: ['Date'], now: BEFORE })
      const rows = listingRows(55, sort, index => index < 5 || (index >= 25 && index < 30)
        ? '2026-12-22' : index >= 10 && index < 15 ? '2026-12-23' : null)
      const h = listingFeed(rows, { blocked: path === 'browse' ? ['another-seller'] : [] })
      assert.equal(await h.fetchItems({ sort, reset: true }), true, h.fetchError.value)
      assert.deepEqual(ids(h.items.value), ids(rows.slice(0, 20)))

      t.mock.timers.setTime(AFTER)
      if (path === 'table then browse') h.blockedIds.value = new Set(['another-seller'])
      await remainingPages(h, { sort })
      assert.deepEqual(ids(h.items.value), ids(rows), 'paging keeps the set chosen on the first page')
      assert.equal(new Set(ids(h.items.value)).size, rows.length)

      // Refresh takes the new campus date.
      assert.equal(await h.fetchItems({ sort, reset: true }), true, h.fetchError.value)
      await remainingPages(h, { sort })
      const refreshed = rows.filter(row => !row.listing_details
        || row.listing_details.departure_date >= '2026-12-23')
      assert.deepEqual(ids(h.items.value), ids(refreshed))

      // A changed filter starts another list with the current campus date.
      t.mock.timers.setTime(AFTER + 86_400_000)
      assert.equal(await h.fetchItems({ sort, priceMin: 0, reset: true }), true, h.fetchError.value)
      await remainingPages(h, { sort, priceMin: 0 })
      assert.deepEqual(ids(h.items.value), ids(rows.filter(row => !row.listing_details)))
    })
  }
}
