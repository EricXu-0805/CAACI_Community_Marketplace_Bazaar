import assert from 'node:assert/strict'
import { test } from 'node:test'
import { listingFeed, listingRows } from './listing-feed-fixture.mjs'

const PAGE = 20
const REQUEST_LIMIT = 12
const PAST = '2000-01-01'
const FUTURE = '2100-01-01'
const offsetSorts = ['price_asc', 'price_desc', 'popular']
const browseSorts = [...offsetSorts, 'latest']
const ids = rows => rows.map(row => row.id)
const rowIds = call => call.steps.find(step => step[0] === 'in' && step[1] === 'id')[2]
const visible = h => h.items.value.filter(row =>
  !h.hiddenIds.value.has(row.id) && !h.blockedIds.value.has(row.user_id))

async function finish(h, sort, firstPage = 1) {
  for (let page = firstPage; h.hasMore.value && page < 40; page++) {
    const before = h.calls.length
    const shown = h.items.value.length
    assert.equal(await h.fetchItems({ sort, page }), true)
    assert.ok(h.calls.length - before <= REQUEST_LIMIT,
      `${sort}: one load made ${h.calls.length - before} requests`)
    assert.ok(h.items.value.length > shown || h.calls.length > before || !h.hasMore.value,
      'a load made no progress while retaining more')
  }
  assert.equal(h.hasMore.value, false, 'paging reaches the end')
  assert.equal(new Set(ids(h.items.value)).size, h.items.value.length, 'no listing is repeated')
}

for (const sort of ['latest', 'recommended']) {
  for (const [count, every] of [[100, 10], [200, 10], [200, 20]]) {
    test(`${sort}: sparse ${count}-row feed fills a page or ends with one live row per ${every}`, async () => {
      const rows = listingRows(count, sort, n => n % every === 0 ? FUTURE : PAST)
      const h = listingFeed(rows)
      if (sort === 'latest') h.hiddenIds.value.add('a-hidden-listing-outside-this-feed')
      assert.equal(await h.fetchItems({ sort, reset: true }), true)
      assert.ok(h.items.value.length >= PAGE || !h.hasMore.value,
        `first load left ${h.items.value.length} rows with hasMore=${h.hasMore.value}`)
      await finish(h, sort)
      assert.deepEqual(ids(h.items.value), ids(rows.filter(row => row.listing_details.departure_date === FUTURE)))
      if (sort === 'recommended') {
        assert.equal(h.calls.filter(call => call.rpc).length, 1, 'continue in the original recommendation pool')
      }
    })
  }
  test(`${sort}: live surplus from a partly expired batch survives later pages`, async () => {
    const rows = listingRows(100, sort, n => n % 5 === 0 ? PAST : FUTURE)
    const h = listingFeed(rows)
    if (sort === 'latest') h.hiddenIds.value.add('a-hidden-listing-outside-this-feed')
    assert.equal(await h.fetchItems({ sort, reset: true }), true)
    assert.ok(h.items.value.length >= PAGE || !h.hasMore.value,
      `first load stopped after ${h.items.value.length} live rows`)
    await finish(h, sort)
    assert.deepEqual(ids(h.items.value), ids(rows.filter(row => row.listing_details.departure_date === FUTURE)))
  })
}

for (const sort of browseSorts) {
  test(`${sort}: a 900-row expired prefix has bounded loads and reaches all remaining listings`, async t => {
    const rows = listingRows(1000, sort, n => n < 900 ? PAST : FUTURE)
    const h = listingFeed(rows)
    h.hiddenIds.value.add('a-hidden-listing-outside-this-feed')
    assert.equal(await h.fetchItems({ sort, reset: true }), true)
    t.diagnostic(JSON.stringify({ sort, firstRequests: h.calls.length, added: h.items.value.length, hasMore: h.hasMore.value }))
    assert.ok(h.calls.length <= REQUEST_LIMIT, `first load made ${h.calls.length} requests`)
    assert.equal(h.hasMore.value, true, 'a capped scan retains continuation')
    await finish(h, sort)
    assert.deepEqual(ids(h.items.value), ids(rows.slice(900)))
  })

  for (const failure of ['rpc', 'items']) {
    test(`${sort}: retry retains completed scan progress after a ${failure} failure`, async () => {
      const rows = listingRows(1000, sort, n => n < 900 ? PAST : FUTURE)
      let failed = false
      let h
      h = listingFeed(rows, {
        beforeRequest(call) {
          if (!failed && h.calls.length === (failure === 'rpc' ? 3 : 4)) {
            failed = true
            throw new Error('fixture_read_failure')
          }
        },
      })
      h.hiddenIds.value.add('a-hidden-listing-outside-this-feed')
      assert.notEqual(await h.fetchItems({ sort, reset: true }), true)
      assert.match(h.fetchError.value, /fixture_read_failure/)
      const failedCall = h.calls.at(-1)
      assert.equal(!!failedCall.rpc, failure === 'rpc')
      const restart = h.calls.length
      assert.equal(await h.fetchItems({ sort, page: 0 }), true)
      const next = h.calls[restart]
      if (failure === 'items') {
        assert.equal(next.table, 'items', 'retry reads pending IDs before asking for more')
        assert.ok(rowIds(next).includes(rowIds(failedCall)[0]), 'the failed batch is retained')
        assert.ok(rowIds(next).every(id => rowIds(failedCall).includes(id)), 'completed rows are not reread')
      } else {
        assert.equal(next.rpc, 'browse_listing_ids')
        if (sort === 'latest') {
          assert.equal(next.args.before_id_in, failedCall.args.before_id_in, 'retry keeps the last read row')
          assert.equal(next.args.before_created_in, failedCall.args.before_created_in)
        } else assert.equal(next.args.offset_in, failedCall.args.offset_in, 'retry keeps the completed offset')
      }
      assert.ok(h.calls.length - restart <= REQUEST_LIMIT)
      await finish(h, sort)
      assert.deepEqual(ids(h.items.value), ids(rows.slice(900)))
    })
  }
}

test('recommended: an item-read failure retains the pool and its unread IDs', async () => {
  const rows = listingRows(200, 'recommended', n => n < 180 ? PAST : FUTURE)
  let itemReads = 0
  const h = listingFeed(rows, {
    beforeRequest(call) {
      if (call.table && ++itemReads === 2) throw new Error('fixture_read_failure')
    },
  })
  assert.notEqual(await h.fetchItems({ sort: 'recommended', reset: true }), true)
  assert.match(h.fetchError.value, /fixture_read_failure/)
  const failedCall = h.calls.at(-1)
  const restart = h.calls.length
  assert.equal(await h.fetchItems({ sort: 'recommended', page: 0 }), true)
  assert.equal(h.calls[restart].table, 'items', 'the existing pool is retained')
  assert.ok(rowIds(h.calls[restart]).includes(rowIds(failedCall)[0]))
  await finish(h, 'recommended')
  assert.deepEqual(ids(h.items.value), ids(rows.slice(180)))
  assert.equal(h.calls.filter(call => call.rpc).length, 1)
})

test('price_asc: rows accumulated before a failed read are retained on retry', async () => {
  const rows = listingRows(100, 'price_asc', n => n < 12 || n >= 40 ? FUTURE : PAST)
  let failed = false
  let h
  h = listingFeed(rows, {
    beforeRequest() {
      if (!failed && h.calls.length === 4) {
        failed = true
        throw new Error('fixture_read_failure')
      }
    },
  })
  h.hiddenIds.value.add('a-hidden-listing-outside-this-feed')
  assert.notEqual(await h.fetchItems({ sort: 'price_asc', reset: true }), true)
  assert.match(h.fetchError.value, /fixture_read_failure/)
  const restart = h.calls.length
  assert.equal(await h.fetchItems({ sort: 'price_asc', page: 0 }), true)
  assert.equal(h.calls.slice(restart).filter(call => call.rpc && call.args.offset_in === 0).length, 0,
    'retry does not discard the completed scan')
  await finish(h, 'price_asc')
  assert.deepEqual(ids(h.items.value), ids(rows.filter(row => row.listing_details.departure_date === FUTURE)))
})

for (const sort of offsetSorts) {
  for (const action of ['hide', 'block']) {
    test(`${sort}: ${action} during the final load retains continuation and every remaining listing`, async () => {
      const rows = listingRows(45, sort)
      rows[1].user_id = 'seller-blocked-during-last-load'
      let armed = false
      let changed = false
      let h
      h = listingFeed(rows, {
        beforeRequest() {
          if (!armed || changed) return
          changed = true
          if (action === 'hide') h.hiddenIds.value.add(rows[1].id)
          else h.blockedIds.value.add(rows[1].user_id)
        },
      })
      assert.equal(await h.fetchItems({ sort, reset: true }), true)
      h.hiddenIds.value.add(rows[0].id)
      assert.equal(await h.fetchItems({ sort, page: 1 }), true)
      assert.equal(h.items.value.length, 40)
      armed = true
      assert.equal(await h.fetchItems({ sort, page: 2 }), true)
      assert.equal(changed, true, 'the preference changed during the request')
      assert.equal(h.hasMore.value, true, 'preferences grew during the last load')
      await finish(h, sort, 3)
      assert.deepEqual(ids(visible(h)), ids(rows.slice(2)))
    })
  }
}
