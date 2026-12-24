import test from 'node:test'
import assert from 'node:assert/strict'
import { listingFeed, listingRows } from './listing-feed-fixture.mjs'

const NOW = Date.parse('2026-12-23T03:00:00Z')
const ids = rows => rows.map(row => row.id)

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
