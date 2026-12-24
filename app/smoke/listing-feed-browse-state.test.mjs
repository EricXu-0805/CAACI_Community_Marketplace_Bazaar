import test from 'node:test'
import assert from 'node:assert/strict'
import { listingFeed, listingRows } from './listing-feed-fixture.mjs'

const NOW = Date.parse('2026-12-23T03:00:00Z')
const ids = rows => rows.map(row => row.id)

for (const sort of ['price_asc', 'price_desc', 'popular']) {
  for (const preferences of ['hidden', 'blocked', 'hidden and blocked']) {
    test(`${sort}: a list keeps its place when ${preferences} preferences clear`, async t => {
      t.mock.timers.enable({ apis: ['Date'], now: NOW })
      const rows = listingRows(85, sort, index => index < 25 ? '2026-12-21' : null)
      rows[1].user_id = 'blocked-seller'
      const h = listingFeed(rows, {
        blocked: preferences.includes('blocked') ? ['blocked-seller'] : [],
      })
      if (preferences.includes('hidden')) h.hiddenIds.value = new Set([rows[0].id])
      assert.equal(await h.fetchItems({ sort, reset: true }), true, h.fetchError.value)
      assert.equal(await h.fetchItems({ sort, page: 1 }), true, h.fetchError.value)
      assert.ok(h.items.value.length > 20 && h.items.value.length < 40,
        'two browse pages contain fewer than forty visible rows')

      const shownArray = h.items.value
      const shownRows = [...h.items.value]
      h.hiddenIds.value = new Set()
      h.blockedIds.value = new Set()

      for (let page = 2; h.hasMore.value; page++) {
        assert.ok(page < 12, 'paging reaches the end')
        const before = h.items.value.length
        assert.equal(await h.fetchItems({ sort, page }), true, h.fetchError.value)
        assert.ok(h.items.value.length > before || !h.hasMore.value,
          'a load adds listings or reaches the end')
        assert.equal(h.items.value, shownArray, 'the shown list stays in place')
        for (let index = 0; index < shownRows.length; index++) {
          assert.equal(h.items.value[index], shownRows[index], 'shown rows keep their positions')
        }
        assert.equal(new Set(ids(h.items.value)).size, h.items.value.length)
      }
      assert.deepEqual(ids(h.items.value), ids(rows.slice(25)),
        'clearing preferences retains every remaining listing')

      // A refreshed list can choose the direct reader again.
      const beforeRefresh = h.calls.length
      assert.equal(await h.fetchItems({ sort, reset: true }), true, h.fetchError.value)
      assert.equal(h.calls.slice(beforeRefresh).some(call => call.rpc), false)
      assert.deepEqual(ids(h.items.value), ids(rows.slice(25, 45)))

      // A changed filter also releases the previous list's reader choice.
      h.blockedIds.value = new Set(['another-seller'])
      assert.equal(await h.fetchItems({ sort, reset: true }), true, h.fetchError.value)
      h.blockedIds.value = new Set()
      const beforeFilter = h.calls.length
      assert.equal(await h.fetchItems({ sort, priceMin: 0, reset: true }), true, h.fetchError.value)
      assert.equal(h.calls.slice(beforeFilter).some(call => call.rpc), false)
      assert.deepEqual(ids(h.items.value), ids(rows.slice(25, 45)))
    })
  }
}
