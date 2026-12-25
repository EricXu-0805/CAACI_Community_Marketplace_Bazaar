import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { EventEmitter, once } from 'node:events'
import ts from 'typescript'
import { now, day, categories, makePost, makePosts, items } from './fixtures/community-home/helpers.mjs'

const source = path => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8')
const compile = input => ts.transpileModule(input, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 },
}).outputText
const ref = value => ({ value })
const options = { timeout: 4000 }

function forPlatform(input, platform) {
  const enabled = [true]
  return input.split('\n').filter(line => {
    const start = line.match(/^\s*\/\/\s*#(ifdef|ifndef)\s+(.+)$/)
    if (start) {
      const matches = start[2].split(/\s*\|\|\s*/).includes(platform)
      enabled.push(enabled.at(-1) && (start[1] === 'ifdef' ? matches : !matches))
      return false
    }
    if (/^\s*\/\/\s*#endif/.test(line)) { enabled.pop(); return false }
    return enabled.at(-1)
  }).join('\n')
}

// The rows a read gets for the filters, the orders and the limit it was built with.
function answer(rows, { equal, present, order, limit }) {
  return rows
    .filter(row => equal.every(([column, value]) => row[column] === value) && present.every(column => row[column] !== null))
    .sort((a, b) => {
      for (const [column, ascending] of order) {
        if (a[column] !== b[column]) return (a[column] > b[column]) === ascending ? 1 : -1
      }
      return 0
    })
    .slice(0, limit)
}

// Sixty topics of this week, and whatever `older` rows a test adds to the table.
function harness(platform = 'MP-WEIXIN', fault = null, older = []) {
  const week = makePosts(60).map(post => ({ ...post, comment_count: 3 }))
  const posts = [...week, ...older].map(post => ({ ...post, region: 'champaign' }))
  const weekly = week.map(({ id, category, comment_count }) => ({ id, category, comment_count }))
  const replies = week.flatMap(post => ['one', 'two', 'one'].map(user_id => ({ post_id: post.id, user_id })))
  // P4.8: what list_community_events answers; the home keeps the rows as they come.
  const eventRows = [{ id: 'event-1', source_type: 'caaci', starts_at: new Date(now + 86_400_000).toISOString(), availability: 'visible' }]
  const events = new EventEmitter()
  const requests = [], loads = new Set(), kept = []
  let active = 0, peak = 0, ownerId = 0, injected = false
  // One read in flight: it takes a slot when it is awaited and gives it back when the test finishes it.
  const start = (args) => {
    const { table } = args
    active += 1
    peak = Math.max(peak, active)
    const fail = (fault === 'read' && !injected) || (fault === 'events' && table === 'rpc:list_community_events')
      || (fault === 'guides' && args.equal?.some(([column]) => column === 'is_featured'))
    if (fail) injected = true
    let finish
    const response = new Promise(done => { finish = done })
    const request = {
      ...args, settled: false,
      finish() {
        assert.equal(request.settled, false)
        request.settled = true
        active -= 1
        let data
        if (table === 'items') data = items
        else if (table === 'post_comments') data = replies
        else if (table === 'rpc:list_community_events') data = eventRows
        else if (args.head) data = null
        else if (args.select === 'id, category, comment_count') data = weekly
        else data = answer(posts, args)
        finish({ data: fail ? null : data, count: args.head ? 99 : null, error: fail ? { message: 'read failed' } : null })
        events.emit('change')
      },
    }
    requests.push(request)
    events.emit('change')
    return response
  }
  const client = owner => ({
    rpc(name, params) {
      const args = { owner, table: `rpc:${name}`, params }
      return { then: (resolve, reject) => start(args).then(resolve, reject) }
    },
    from(table) {
      if (fault === 'throw' && !injected) {
        injected = true
        throw new Error('query construction failed')
      }
      const args = { owner, table, equal: [], present: [], order: [] }
      const chain = new Proxy({}, {
        get(_, method) {
          if (method === 'then') return (resolve, reject) => start(args).then(resolve, reject)
          return (...values) => {
            if (method === 'select') { args.select = values[0]; args.head = values[1]?.head }
            if (method === 'eq') args.equal.push(values)
            // The home asks for this one way only: not(column, 'is', null).
            if (method === 'not') args.present.push(values[0])
            if (method === 'order') args.order.push([values[0], values[1]?.ascending !== false])
            if (method === 'limit') args.limit = values[0]
            return chain
          }
        },
      })
      return chain
    },
  })
  const mocks = {
    ref, useSupabase: () => ({ supabase: client(++ownerId) }),
    useAuth: () => ({ currentUser: ref({ id: 'reader' }) }),
    useModeration: () => ({ ensureLoaded: async () => ({ ok: true }), blockedIds: ref(new Set()) }),
    POST_CATEGORIES: categories, ACTIVE_REGION: 'champaign', sanitizeItemResources: item => item,
    // The events composable keeps the rows for the page a card opens, and gives back the ones to show.
    keepCommunityEvents: (window, rows) => { kept.push([window, rows]); return rows },
    Date: class extends Date { static now() { return now } },
  }
  const input = forPlatform(source('composables/useCommunityHome.ts'), platform)
    .replace(/^import[\s\S]*?from ['"][^'"]+['"]\n/gm, '')
  const createHome = new Function(...Object.keys(mocks),
    `${compile(input).replace(/\bexport /g, '')}; return useCommunityHome`)(...Object.values(mocks))
  return {
    createHome, requests, kept, eventRows, peak: () => peak, resetPeak: () => { peak = active },
    run(home) {
      const promise = home.loadHome()
      loads.add(promise)
      void promise.finally(() => { loads.delete(promise); events.emit('change') })
      return promise
    },
    // Nothing here waits for a timer, so a read that is not sent within one turn of the event loop is not coming.
    async started(count) {
      while (requests.length < count) {
        const sent = requests.length
        await new Promise(done => setImmediate(done))
        assert.ok(requests.length > sent, `${sent} reads were sent, not ${count}`)
      }
    },
    async finish() {
      while (loads.size || requests.some(request => !request.settled)) {
        const changed = once(events, 'change')
        requests.filter(request => !request.settled).forEach(request => request.finish())
        await changed
      }
    },
    expected: {
      posts: {
        // P3.4: three feeds across boards, one per order of the latest list, then one per board.
        candidates: [posts.slice(0, 40), posts.slice(0, 40), posts.slice(0, 40),
          ...categories.map(category => posts.filter(post => post.category === category).slice(0, 8))]
          .flat().map(post => ({ ...post, reply_user_ids: ['one', 'two', 'one'] })),
        weeklyCategories: weekly, totalDiscussionCount: 99,
      },
      items, events: eventRows, now,
    },
  }
}

// Thirteen initial reads: three feeds across boards, five boards, the week, the total, the market, the events and the guides.
for (const [platform, peak] of [['MP-WEIXIN', 6], ['H5', 13]]) {
  test(`${platform} loads the same snapshot with ${peak} initial reads in flight`, options, async () => {
    const h = harness(platform), home = h.createHome()
    h.run(home)
    await h.finish()
    assert.equal(h.peak(), peak)
    assert.deepEqual(home.homeData.value, h.expected)
    // The rows the home read are handed on, so opening one of its cards asks for nothing again.
    assert.deepEqual(h.kept, [['upcoming', h.eventRows]])
  })
}

for (const restart of [false, true]) {
  test(`invalidated MP reads do not start after acquiring a slot (${restart ? 'reload' : 'clear'})`, options, async () => {
    const h = harness(), home = h.createHome()
    h.run(home)
    await h.started(6)
    if (restart) h.run(home)
    else home.clearHome()
    await h.finish()
    // Six old reads were sent before invalidation. Only a fresh round, if any,
    // sends the thirteen initial reads and the one replies read after that.
    assert.equal(h.requests.length, restart ? 20 : 6)
    assert.equal(h.peak(), 6)
    assert.deepEqual(home.homeData.value, restart ? h.expected : null)
  })
}

for (const failure of ['read', 'throw']) {
  test(`a ${failure} failure returns all MP slots for the next load`, options, async () => {
    const h = harness('MP-WEIXIN', failure), home = h.createHome()
    h.run(home)
    await h.finish()
    assert.equal(home.homeFailed.value, true)
    h.resetPeak()
    h.run(home)
    await h.finish()
    assert.equal(h.peak(), 6)
    assert.equal(home.homeFailed.value, false)
    assert.deepEqual(home.homeData.value, h.expected)
  })
}

test('two MP home instances share one six-request budget', options, async () => {
  const h = harness(), first = h.createHome(), second = h.createHome()
  h.run(first)
  h.run(second)
  await h.finish()
  assert.equal(h.peak(), 6)
  assert.deepEqual(first.homeData.value, h.expected)
  assert.deepEqual(second.homeData.value, h.expected)
})

test('the reply query waits for a slot while another MP instance fills the budget', options, async () => {
  const h = harness(), first = h.createHome(), second = h.createHome()
  h.run(first)
  await h.started(6)
  h.requests.filter(request => !request.settled).forEach(request => request.finish())
  await h.started(12)
  // The first instance has one initial read left to send, and it takes the next free slot.
  h.requests.find(request => !request.settled).finish()
  await h.started(13)
  // All thirteen are sent now. Finishing one frees a slot for the second.
  h.run(second)
  h.requests.find(request => !request.settled).finish()
  await h.started(14)
  // First has only its last five initial reads left. Releasing them makes its
  // reply query eligible while handing all slots to the second instance.
  h.requests.filter(request => request.owner === 1 && !request.settled).forEach(request => request.finish())
  await h.started(19)
  assert.ok(h.requests.slice(13).every(request => request.owner === 2), 'every slot the first gave back went to the second')
  await h.finish()
  assert.equal(h.peak(), 6)
  assert.equal(h.requests.filter(request => request.table === 'post_comments').length, 2)
  assert.deepEqual(first.homeData.value, h.expected)
  assert.deepEqual(second.homeData.value, h.expected)
})

test('a failed events read hides the block and does not fail the home', options, async () => {
  const h = harness('H5', 'events'), home = h.createHome()
  h.run(home)
  await h.finish()
  assert.equal(home.homeFailed.value, false)
  assert.deepEqual(home.homeData.value, { ...h.expected, events: [] })
  assert.deepEqual(h.kept, [], 'a read that failed hands nothing on')
  const [read] = h.requests.filter(request => request.table === 'rpc:list_community_events')
  assert.deepEqual(read.params, { region_in: 'champaign', window_in: 'upcoming', limit_in: 200 })
})

// Older than the sixty topics, so none of the feeds reaches them. The guides are stored oldest first.
// Two official rows newer than the guides are none themselves: one is not featured, and one is an
// update, which has no title.
const official = (id, daysAgo, fields) => makePost(id, {
  is_official: true, created_at: new Date(now - daysAgo * day).toISOString(), ...fields,
})
const olderRows = [
  ...[6, 5, 4, 3, 2, 1, 0].map(n => official(`guide-${n}`, 40 + n, { is_featured: true })),
  official('update', 39, { is_featured: true, title: null, category: null }),
  official('notice', 38),
]

test('the newest five guides reach the home however many topics are newer', options, async () => {
  const h = harness('H5', null, olderRows), home = h.createHome()
  h.run(home)
  await h.finish()
  assert.equal(home.homeFailed.value, false)
  const featured = home.homeData.value.posts.candidates.filter(post => post.is_featured)
  assert.deepEqual(featured.map(post => post.id), ['guide-0', 'guide-1', 'guide-2', 'guide-3', 'guide-4'])
})

test('a failed guides read leaves out those guides and does not fail the home', options, async () => {
  const h = harness('H5', 'guides', olderRows), home = h.createHome()
  h.run(home)
  await h.finish()
  assert.equal(home.homeFailed.value, false)
  assert.deepEqual(home.homeData.value, h.expected)
})
