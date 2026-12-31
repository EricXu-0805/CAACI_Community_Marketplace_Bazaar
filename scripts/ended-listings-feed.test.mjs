import assert from 'node:assert/strict'
import test from 'node:test'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { loadSearchModule } from '../app/smoke/search-fixture.mjs'
import { postgresBinDir } from './_postgres-bin.mjs'

/*
 * D-71 item 10: a plain listing feed leaves out rides that left, and rentals that ended, before
 * today on campus, and still pages to its end.
 *
 * useItems.fetchItems runs here as shipped, against a real PostgreSQL holding the
 * browse_listing_ids and search functions of the migrations. Its requests reach the database as
 * the SQL PostgREST makes of them: an RPC is a call with named arguments, and a table read is a
 * SELECT with the request's own filters (`a=eq.v` is a = 'v', `or=(x,y)` is (x OR y),
 * `and(x,y)` is (x AND y), `a->>k.is.null` is a->>'k' IS NULL), order and page.
 */
const require = createRequire(new URL('../app/package.json', import.meta.url))
const ts = require('typescript')
const read = path => readFileSync(new URL(path, import.meta.url), 'utf8')
const compile = input => ts.transpileModule(input, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 },
}).outputText
const moduleUrl = js => `data:text/javascript;base64,${Buffer.from(js).toString('base64')}`

// The two utility modules as shipped; whatever they export is handed to the composable by name.
const campusUrl = moduleUrl(compile(read('../app/src/utils/campusTime.ts')))
const campus = await import(campusUrl)
const details = await import(moduleUrl(
  compile(read('../app/src/utils/listingDetails.ts')).replace("'./campusTime'", JSON.stringify(campusUrl))))

// A composable or an API module as the H5 build sees it (smoke/search-synonym-words.test.mjs).
function run(path, names, mocks) {
  const input = read(`../app/src/${path}`)
    .replace(/^import[\s\S]*?from ['"][^'"]+['"]\n/gm, '')
    .replace(/^\s*\/\/ #ifndef H5\n[\s\S]*?^\s*\/\/ #endif\n/gm, '')
    .replaceAll('import.meta.env', 'env')
  return new Function('env', ...Object.keys(mocks),
    `${compile(input).replace(/\bexport /g, '')}; return { ${names} }`)({}, ...Object.values(mocks))
}

// 21:00 on 22 December on campus, 11:00 on 23 December in Shanghai.
const NOW = Date.parse('2026-12-23T03:00:00Z')
const TODAY = '2026-12-22'
const YESTERDAY = '2026-12-21'
const SELLER = '11111111-1111-4111-8111-111111111111'
const BLOCKED = '22222222-2222-4222-8222-222222222222'
const VIEWER = '33333333-3333-4333-8333-333333333333'
const PAGE = 20

const quote = text => `'${String(text).replaceAll("'", "''")}'`
// A JSON value as the SQL literal PostgREST would bind for it.
const literal = value => value === null || value === undefined ? 'NULL'
  : typeof value === 'number' || typeof value === 'boolean' ? String(value)
    : Array.isArray(value) ? quote(`{${value.map(entry => `"${String(entry).replace(/["\\]/g, '\\$&')}"`).join(',')}}`)
      : quote(value)
const column = name => name.replace(/->>(\w+)$/, "->>'$1'")

// A PostgREST logic list as SQL: "a.lt.1,and(a.eq.1,b.is.null)" is a < '1' OR (a = '1' AND b IS NULL).
function logic(list, joiner = ' OR ') {
  const parts = []
  for (let depth = 0, start = 0, at = 0; at <= list.length; at++) {
    if (list[at] === '(') depth++
    else if (list[at] === ')') depth--
    else if (at === list.length || (list[at] === ',' && depth === 0)) { parts.push(list.slice(start, at)); start = at + 1 }
  }
  return parts.map(part => {
    const group = /^(and|or)\((.*)\)$/.exec(part)
    if (group) return `(${logic(group[2], group[1] === 'and' ? ' AND ' : ' OR ')})`
    const filter = /^([^.]+)\.(eq|lt|gte|is)\.(.*)$/.exec(part)
    assert.ok(filter, `this test does not translate the filter ${part}`)
    const [, name, operator, value] = filter
    if (operator === 'is') { assert.equal(value, 'null'); return `${column(name)} IS NULL` }
    return `${column(name)} ${{ eq: '=', lt: '<', gte: '>=' }[operator]} ${quote(value)}`
  }).join(joiner)
}

// One table read as SQL, its rows in the order the request asked for.
function tableRead({ table, steps }) {
  const where = []
  const order = []
  let page = ''
  for (const [step, ...args] of steps) {
    if (step === 'select') continue
    if (step === 'eq') where.push(`${column(args[0])} = ${literal(args[1])}`)
    else if (step === 'gte') where.push(`${column(args[0])} >= ${literal(args[1])}`)
    else if (step === 'lte') where.push(`${column(args[0])} <= ${literal(args[1])}`)
    else if (step === 'in') where.push(`${args[0]} IN (${args[1].map(literal).join(',')})`)
    else if (step === 'or') where.push(`(${logic(args[0])})`)
    else if (step === 'order') order.push(`${args[0]} ${args[1].ascending ? 'ASC' : 'DESC'}`)
    else if (step === 'limit') page = ` LIMIT ${args[0]}`
    else if (step === 'range') page = ` LIMIT ${args[1] - args[0] + 1} OFFSET ${args[0]}`
    else assert.fail(`this test does not translate .${step}()`)
  }
  const sort = order.length ? `ORDER BY ${order.join(', ')}` : ''
  return `SELECT coalesce(json_agg(to_jsonb(t) - 'n' ORDER BY t.n), '[]')
    FROM (SELECT i.*, row_number() OVER (${sort}) AS n FROM public.${table} i
      WHERE ${where.join(' AND ') || 'true'} ${sort}${page}) AS t`
}

/*
 * What stands where the page has supabase-js. Every request is recorded and then answered by
 * the database, as `viewer` (anonymous without one). onIds runs between a browse_listing_ids
 * answer and the read of those rows, which is where another member's change can land.
 */
function backend(sql, viewer) {
  const h = { calls: [], onIds: null }
  const ask = query => JSON.parse(sql(`BEGIN; SET LOCAL ROLE ${viewer ? 'authenticated' : 'anon'};
    SET LOCAL request.jwt.claim.sub='${viewer || ''}'; ${query}; COMMIT;`))
  const answer = query => {
    try { return { data: ask(query), error: null } } catch (error) {
      return { data: null, error: { message: String(error.stderr || error.message) } }
    }
  }
  h.supabase = {
    rpc: async (name, args) => {
      h.calls.push({ rpc: name, args })
      const named = Object.entries(args).map(([key, value]) => `${key} => ${literal(value)}`).join(', ')
      const result = answer(`SELECT coalesce(json_agg(to_jsonb(t) - 'ordinality' ORDER BY t.ordinality), '[]')
        FROM public.${name}(${named}) WITH ORDINALITY AS t`)
      if (name === 'browse_listing_ids' && result.data) h.onIds?.(result.data.map(row => row.id))
      return result
    },
    from(table) {
      const call = { table, steps: [] }
      h.calls.push(call)
      const chain = new Proxy({}, {
        get: (_, name) => name === 'then'
          ? (resolve, reject) => Promise.resolve().then(() => answer(tableRead(call))).then(resolve, reject)
          : (...args) => { call.steps.push([name, ...args]); return chain },
      })
      return chain
    },
  }
  h.browses = () => h.calls.filter(call => call.rpc === 'browse_listing_ids').map(call => call.args)
  h.tableReads = () => h.calls.filter(call => call.table === 'items' && !call.steps.some(step => step[0] === 'in'))
  return h
}

// The listing feed of one viewer. An account with a blocked seller reads through browse_listing_ids.
function feed(sql, { viewer = null, blocked = [], searchFile = null } = {}) {
  const ref = value => ({ value })
  const h = backend(sql, viewer)
  const { searchItemsWithCompatibility } = run('api/searchItems.ts', 'searchItemsWithCompatibility', { matchesListingLocation: () => true })
  Object.assign(h, run('composables/useItems.ts', 'useItems', {
    ...campus, ...details, ref, searchItemsWithCompatibility,
    useSupabase: () => ({ supabase: h.supabase }),
    useModeration: () => ({ blockedIds: ref(new Set(blocked)), ensureLoaded: async () => ({ ok: true }) }),
    useDiscovery: () => ({ hiddenIds: ref(new Set()), loadHiddenItems: async () => {} }),
    useI18n: () => ({ t: key => key, lang: ref('en') }),
    onAccountTransition: () => {}, getActiveAccountId: () => viewer,
    friendlyErrorMessage: error => String(error?.message || error), expandSearch: words => [words],
    loadSearch: async () => searchFile,
    sanitizeItemResources: item => item,
  }).useItems())
  return h
}

/*
 * The home page's own paging: a first page that resets the list, then the next page number for
 * as long as there is more. `added` is how many listings each read put on the page.
 */
async function readAll(h, options) {
  const added = []
  for (let page = 0; page === 0 || h.hasMore.value; page++) {
    assert.ok(page < 40, 'the feed never ended')
    const before = page === 0 ? 0 : h.items.value.length
    const loaded = await h.fetchItems(page === 0 ? { ...options, reset: true } : { ...options, page })
    assert.equal(loaded, true, `page ${page} failed: ${h.fetchError.value}`)
    added.push(h.items.value.length - before)
  }
  return { ids: h.items.value.map(item => item.id), added }
}

const bin = postgresBinDir()
// A feed that never ends fails its test instead of holding the run.
const bounded = { skip: !bin && 'local PostgreSQL unavailable', timeout: 240_000 }

test('plain feeds leave out rides that have left and rentals that have ended, and page to the end', bounded, async t => {
  t.mock.timers.enable({ apis: ['Date'], now: NOW })
  const dir = mkdtempSync(join(tmpdir(), 'ended-listings-')), data = join(dir, 'data'), port = String(50000 + Math.floor(Math.random() * 10000))
  const exec = (name, args, input) => execFileSync(join(bin, name), args, { input, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'], timeout: 60000 })
  const sql = input => exec('psql', ['-X', '-h', dir, '-p', port, '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-qtA'], input).trim()
  exec('initdb', ['-D', data, '-A', 'trust', '-U', 'postgres', '--locale=en_US.UTF-8', '-E', 'UTF8'])
  let started = false
  try {
    exec('pg_ctl', ['-D', data, '-o', `-p ${port} -k ${dir} -c listen_addresses=''`, '-l', join(dir, 'pg.log'), '-w', 'start']); started = true
    // The schema discovery-preferences.test.mjs builds: the listing tables, then the migrations up to browse_listing_ids.
    sql(read('./listing-details.test.mjs').split('const setup=`')[1].split('\n`')[0])
    sql(`DELETE FROM items; ALTER TABLE profiles ADD PRIMARY KEY(id);
      CREATE SCHEMA auth; GRANT USAGE ON SCHEMA auth TO anon,authenticated;
      CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
      CREATE TABLE blocks(blocker_id uuid,blocked_id uuid);
      INSERT INTO profiles(id,nickname) VALUES('${SELLER}','Seller'),('${BLOCKED}','Blocked seller'),('${VIEWER}','Viewer');
      INSERT INTO blocks VALUES('${VIEWER}','${BLOCKED}');`)
    const old = read('../supabase/migrations/20260903030000_search_items_fuzzy_matches_translations.sql')
    sql(old.slice(old.indexOf('CREATE OR REPLACE FUNCTION')))
    for (const name of ['20260905184951_campus_location_search_alignment.sql', '20260905194646_structured_housing_rideshare_details.sql', '20260906091453_bounded_listing_search.sql', '20260914214912_cached_listing_search.sql', '20260916195036_seller_name_search.sql', '20260916195510_discovery_preferences.sql', '20260916224000_keep_listing_profile_embed_unambiguous.sql']) sql('BEGIN;' + read('../supabase/migrations/' + name) + 'COMMIT;')

    /*
     * 102 listings, the newest first, which is also the cheapest and the most viewed first:
     *   1-22    rides that left yesterday (more than a page of them)
     *   23, 24  a ride that left an hour ago, and one that leaves later tonight
     *   25, 26  a rental that ended yesterday, and one that ends today
     *   27, 28  a ride and a room posted before listings had details
     *   29-53   ordinary listings, every fifth one by the blocked seller
     *   54-74   rides that left yesterday
     *   75-82   ordinary listings
     *   83-102  rides that left yesterday, a whole page of them at the very end
     */
    const ride = (date, time) => JSON.stringify({ kind: 'rideshare', origin: 'Illini Union', destination: 'Chicago ORD', departure_date: date, departure_time: time, seats: 2, price_unit: 'person', time_zone: 'America/Chicago' })
    const room = until => JSON.stringify({ kind: 'housing', available_from: '2026-09-01', available_to: until, price_unit: 'month', room_type: 'private' })
    const gone = quote(ride(YESTERDAY, '09:00'))
    sql(`INSERT INTO items(user_id, title, category, price, view_count, location, created_at, listing_details)
      SELECT CASE WHEN n BETWEEN 29 AND 53 AND n % 5 = 0 THEN '${BLOCKED}'::uuid ELSE '${SELLER}'::uuid END,
        CASE WHEN n = 7 THEN 'airport shuttle'
          WHEN n <= 22 OR n BETWEEN 54 AND 74 OR n >= 83 THEN 'ride gone ' || n
          WHEN n = 23 THEN 'ride left today' WHEN n = 24 THEN 'ride tonight'
          WHEN n = 25 THEN 'sublet finished' WHEN n = 26 THEN 'room ends today'
          WHEN n = 27 THEN 'ride without details' WHEN n = 28 THEN 'room without details'
          ELSE 'desk ' || n END,
        CASE WHEN n <= 24 OR n = 27 OR n BETWEEN 54 AND 74 OR n >= 83 THEN 'rideshare'::item_category
          WHEN n IN (25, 26, 28) THEN 'housing'::item_category
          WHEN n % 2 = 0 THEN 'electronics'::item_category ELSE 'furniture'::item_category END,
        n, 1000 - n, 'Illini Union', timestamptz '2026-12-23T03:00:00Z' - n * interval '1 minute',
        CASE WHEN n <= 22 OR n BETWEEN 54 AND 74 OR n >= 83 THEN ${gone}::jsonb
          WHEN n = 23 THEN ${quote(ride(TODAY, '20:00'))}::jsonb WHEN n = 24 THEN ${quote(ride(TODAY, '23:30'))}::jsonb
          WHEN n = 25 THEN ${quote(room(YESTERDAY))}::jsonb WHEN n = 26 THEN ${quote(room(TODAY))}::jsonb END
      FROM generate_series(1, 102) AS n`)

    const idOf = title => sql(`SELECT id FROM items WHERE title = ${quote(title)}`)
    const ORDER = { latest: 'created_at DESC, id DESC', price_asc: 'price ASC, id DESC', popular: 'view_count DESC, id DESC' }
    // Written apart from the client: the listings a plain feed is meant to show, in the feed's order.
    const CURRENT = `coalesce(listing_details->>'departure_date', '9999') >= '${TODAY}' AND coalesce(listing_details->>'available_to', '9999') >= '${TODAY}'`
    const listed = (sort, where = CURRENT) => JSON.parse(sql(`SELECT coalesce(json_agg(id ORDER BY ${ORDER[sort]}), '[]') FROM items WHERE status = 'active' AND ${where}`))
    const NOT_BLOCKED = `user_id <> '${BLOCKED}'`
    const LEFT = `listing_details->>'departure_date' = '${YESTERDAY}'`
    // The rides that left yesterday among these listings.
    const left = ids => { const gone = new Set(listed('latest', LEFT)); return ids.filter(id => gone.has(id)) }
    // Every read that left more to come put something on the page, and nothing is there twice.
    const neverBlank = ({ ids, added }) => {
      assert.deepEqual(added.slice(0, -1).filter(count => count === 0), [], `a read left the page as it was while more remained: ${added}`)
      assert.ok(added[0] > 0, 'the first page is blank')
      assert.equal(new Set(ids).size, ids.length, 'a listing is on the page twice')
    }
    // What stays listed: today's rides, a rental that ends today, and listings that have no details.
    const keeps = ids => {
      for (const title of ['ride left today', 'ride tonight', 'room ends today', 'ride without details', 'room without details']) {
        assert.ok(ids.includes(idOf(title)), `${title} is not listed`)
      }
    }

    await t.test('the fixture has what the cases need', () => {
      for (const sort of Object.keys(ORDER)) {
        const all = listed(sort, 'true')
        assert.equal(all.length, 102)
        assert.equal(left(all.slice(0, PAGE)).length, PAGE, `${sort}: the first page is not all rides that left`)
      }
      assert.equal(listed('latest').length, 102 - 63 - 1)
    })

    for (const sort of ['latest', 'price_asc', 'popular']) {
      await t.test(`the table query, ${sort}: listings that are over are not asked for`, async () => {
        const h = feed(sql)
        const result = await readAll(h, { sort })
        assert.deepEqual(left(result.ids), [], 'rides that left yesterday are listed')
        assert.deepEqual(result.ids, listed(sort))
        neverBlank(result)
        keeps(result.ids)
        assert.equal(h.hasMore.value, false)
        // The condition is the request's own, so the server pages over what is left.
        for (const call of h.tableReads()) {
          assert.deepEqual(call.steps.filter(step => step[0] === 'or' && step[1].includes('listing_details')), [
            ['or', `listing_details->>departure_date.is.null,listing_details->>departure_date.gte.${TODAY}`],
            ['or', `listing_details->>available_to.is.null,listing_details->>available_to.gte.${TODAY}`],
          ])
        }
        assert.deepEqual(h.browses(), [])
      })
    }

    await t.test('an account with a block, latest: a page of rides that left is followed by the listings behind it', async () => {
      const h = feed(sql, { viewer: VIEWER, blocked: [BLOCKED] })
      await h.fetchItems({ sort: 'latest', reset: true })
      assert.equal(h.fetchError.value, '')
      assert.deepEqual(left(h.items.value.map(item => item.id)), [], 'rides that left yesterday are listed')
      assert.ok(h.items.value.length > 0, 'the first read stops at a blank page')
      assert.equal(h.browses().length, 2, 'the first read asks again after a batch with nothing to list')
      const result = await readAll(h, { sort: 'latest' })
      assert.deepEqual(result.ids, listed('latest', `${CURRENT} AND ${NOT_BLOCKED}`))
      neverBlank(result)
      keeps(result.ids)
      // Every request continues after a whole row, or after none: never after an id alone.
      const cursors = h.browses().map(args => [args.before_created_in, args.before_id_in])
      assert.deepEqual(cursors.filter(([at, id]) => (at === null) !== (id === null)), [])
      assert.deepEqual(h.browses().map(args => args.offset_in).filter(offset => offset !== 0), [], 'the latest order pages by row, not by count')
      // Each one continues after the last id the function handed back, shown or not.
      const order = listed('latest', NOT_BLOCKED)
      const afterReset = h.browses().slice(2)
      assert.deepEqual(afterReset.slice(1).map(args => order.indexOf(args.before_id_in) % PAGE), afterReset.slice(1).map(() => PAGE - 1))
    })

    for (const sort of ['price_asc', 'popular']) {
      await t.test(`an account with a block, ${sort}: a page of rides that left is followed by the listings behind it`, async () => {
        const h = feed(sql, { viewer: VIEWER, blocked: [BLOCKED] })
        await h.fetchItems({ sort, reset: true })
        assert.equal(h.fetchError.value, '')
        assert.deepEqual(left(h.items.value.map(item => item.id)), [], 'rides that left yesterday are listed')
        assert.ok(h.items.value.length > 0, 'the first read stops at a blank page')
        const first = h.browses().length
        const result = await readAll(h, { sort })
        assert.deepEqual(result.ids, listed(sort, `${CURRENT} AND ${NOT_BLOCKED}`))
        neverBlank(result)
        keeps(result.ids)
        // One count for the whole list: each batch starts where the one before it ended.
        const offsets = h.browses().slice(first).map(args => args.offset_in)
        assert.deepEqual(offsets, offsets.map((_, index) => index * PAGE))
        assert.deepEqual(h.browses().filter(args => args.before_created_in !== null || args.before_id_in !== null), [])
      })
    }

    await t.test('a date filter, one seller and a search still show listings that are over', async () => {
      for (const viewer of [{}, { viewer: VIEWER, blocked: [BLOCKED] }]) {
        const onDate = await readAll(feed(sql, viewer), { category: 'rideshare', detailDate: YESTERDAY })
        assert.deepEqual(onDate.ids, listed('latest', LEFT))
        const sellers = await readAll(feed(sql, viewer), { userId: SELLER })
        assert.deepEqual(sellers.ids, listed('latest', `user_id = '${SELLER}'`))
        // The plain list does not have them; a search for their words does.
        const plain = (await readAll(feed(sql, viewer), {})).ids
        for (const [words, title] of [['shuttle', 'airport shuttle'], ['sublet', 'sublet finished']]) {
          assert.equal(plain.includes(idOf(title)), false, `${title} is in the plain list`)
          // With the search of the web page (D-74), and as the page asks where its file did not come.
          for (const searchFile of [loadSearchModule()('search'), null]) {
            const found = feed(sql, { ...viewer, searchFile })
            await found.fetchItems({ search: words, reset: true })
            assert.ok(found.items.value.some(item => item.id === idOf(title)), `${title} is not found: ${found.fetchError.value}`)
          }
        }
      }
    })

    await t.test('a device in Shanghai lists what a device on campus lists', async () => {
      const zone = process.env.TZ
      const lists = {}
      try {
        for (const [device, hour] of [['America/Chicago', 21], ['Asia/Shanghai', 11]]) {
          process.env.TZ = device
          assert.equal(new Date(NOW).getHours(), hour, `this process is not on ${device} time`)
          const direct = feed(sql)
          const browsed = feed(sql, { viewer: VIEWER, blocked: [BLOCKED] })
          lists[device] = [(await readAll(direct, { sort: 'latest' })).ids, (await readAll(browsed, { sort: 'price_asc' })).ids]
        }
      } finally {
        if (zone === undefined) delete process.env.TZ
        else process.env.TZ = zone
      }
      assert.deepEqual(lists['Asia/Shanghai'], lists['America/Chicago'])
      assert.deepEqual(lists['Asia/Shanghai'], [listed('latest'), listed('price_asc', `${CURRENT} AND ${NOT_BLOCKED}`)])
    })

    await t.test('a listing sold between two requests moves the place to continue from back to a row that was read', async () => {
      const h = feed(sql, { viewer: VIEWER, blocked: [BLOCKED] })
      let batches = 0
      let sold = ''
      let lastRead = ''
      h.onIds = ids => {
        if (++batches !== 3) return
        // The last listing of this batch is sold before the page reads the batch back.
        sold = ids.at(-1)
        lastRead = ids.at(-2)
        sql(`UPDATE items SET status = 'deleted' WHERE id = ${quote(sold)}`)
      }
      try {
        const result = await readAll(h, { sort: 'latest' })
        assert.ok(sold, 'the feed has fewer than three batches')
        assert.deepEqual(result.ids, listed('latest', `${CURRENT} AND ${NOT_BLOCKED}`))
        neverBlank(result)
        const next = h.browses()[3]
        assert.deepEqual([next.before_id_in, next.before_created_in === null], [lastRead, false])
        assert.deepEqual(h.browses().filter(args => (args.before_created_in === null) !== (args.before_id_in === null)), [])
      } finally {
        if (sold) sql(`UPDATE items SET status = 'active' WHERE id = ${quote(sold)}`)
      }
    })

    await t.test('a first batch that cannot be read back at all is asked for again from the top', async () => {
      const h = feed(sql, { viewer: VIEWER, blocked: [BLOCKED] })
      let gone = []
      h.onIds = ids => {
        if (gone.length) return
        gone = ids
        sql(`UPDATE items SET status = 'deleted' WHERE id IN (${ids.map(quote).join(',')})`)
      }
      try {
        const result = await readAll(h, { sort: 'latest' })
        assert.deepEqual(result.ids, listed('latest', `${CURRENT} AND ${NOT_BLOCKED}`))
        assert.equal(new Set(result.ids).size, result.ids.length)
        // Nothing was read, so there is no row to continue after: the next request names none.
        const [, second] = h.browses()
        assert.deepEqual([second.before_created_in, second.before_id_in, second.offset_in], [null, null, 0])
      } finally {
        sql(`UPDATE items SET status = 'active' WHERE id IN (${gone.map(quote).join(',') || 'NULL'})`)
      }
    })
  } finally {
    try { if (started) exec('pg_ctl', ['-D', data, '-m', 'immediate', '-w', 'stop']) } finally { rmSync(dir, { recursive: true, force: true }) }
  }
})
