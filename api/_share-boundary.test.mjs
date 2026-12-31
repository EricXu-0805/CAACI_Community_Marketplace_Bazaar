// Leading underscore prevents Vercel from treating this test as an API Function.
import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { readFile } from 'node:fs/promises'
import { inlineSharedApiImports } from './_test-module-loader.mjs'

const API_ROOT = new URL('./', import.meta.url)
const ITEM_ID = '11111111-1111-4111-8111-111111111111'
const POST_ID = '22222222-2222-4222-8222-222222222222'
const USER_ID = '33333333-3333-4333-8333-333333333333'
const ENV_KEYS = [
  'SUPABASE_URL', 'VITE_SUPABASE_URL', 'SUPABASE_ANON_KEY',
  'SUPABASE_PUBLISHABLE_KEY', 'VITE_SUPABASE_PUBLISHABLE_KEY',
  'VITE_SUPABASE_ANON_KEY', 'SHARE_SITE_URL', 'DIGEST_APP_URL',
]
const originalEnv = new Map(ENV_KEYS.map(key => [key, process.env[key]]))
const originalFetch = globalThis.fetch
let nonce = 0

afterEach(() => {
  globalThis.fetch = originalFetch
  for (const key of ENV_KEYS) {
    const value = originalEnv.get(key)
    if (value == null) delete process.env[key]
    else process.env[key] = value
  }
})

async function load(relativePath) {
  for (const key of ENV_KEYS) delete process.env[key]
  Object.assign(process.env, {
    SUPABASE_URL: 'https://project.supabase.co',
    SUPABASE_ANON_KEY: 'anon-key',
    SHARE_SITE_URL: 'https://illinimarket.com',
  })
  const source = await readFile(new URL(relativePath, API_ROOT), 'utf8')
  return import(`data:text/javascript;base64,${Buffer.from(inlineSharedApiImports(source)).toString('base64')}#share-${nonce++}`)
}

function json(value, status = 200) {
  return new Response(JSON.stringify(value), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function assertHardenedHtml(response, html) {
  assert.equal(response.status, 200)
  assertHardenedHeaders(response)
  assert.doesNotMatch(html, /https:\/\/attacker\.example/)
}

function assertHardenedHeaders(response) {
  assert.match(response.headers.get('content-security-policy') || '', /default-src 'none'/)
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff')
  assert.equal(response.headers.get('x-frame-options'), 'DENY')
  assert.equal(response.headers.get('referrer-policy'), 'no-referrer')
}

async function assertHeadMatchesGet(getResponse, headResponse) {
  assert.equal(headResponse.status, getResponse.status)
  assert.equal(headResponse.statusText, getResponse.statusText)
  for (const name of [
    'cache-control',
    'content-security-policy',
    'content-type',
    'referrer-policy',
    'x-content-type-options',
    'x-frame-options',
    'x-robots-tag',
  ]) {
    assert.equal(headResponse.headers.get(name), getResponse.headers.get(name), `${name} drifted`)
  }
  assert.equal(await headResponse.text(), '')
}

test('item share reads the visibility view, escapes content, pins canonical origin, and rejects image schemes', async () => {
  const calls = []
  globalThis.fetch = async (input) => {
    const url = new URL(String(input))
    calls.push(url)
    assert.equal(url.pathname, '/rest/v1/items_visible')
    return json([{
      id: ITEM_ID,
      title: '\"><script>alert(1)</script>',
      description: '<img src=x onerror=alert(2)>',
      price: 10,
      images: ['javascript:alert(3)'],
      listing_type: 'sell',
    }])
  }
  const { default: handler } = await load('share.js')
  const requestUrl = `https://attacker.example/api/share?id=${ITEM_ID}`

  const response = await handler(new Request(requestUrl))
  const html = await response.text()
  const headResponse = await handler(new Request(requestUrl, { method: 'HEAD' }))

  assertHardenedHtml(response, html)
  await assertHeadMatchesGet(response, headResponse)
  assert.equal(calls.length, 2)
  for (const call of calls) assert.equal(call.searchParams.get('id'), `eq.${ITEM_ID}`)
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/)
  assert.match(html, /&lt;img src=x onerror=alert\(2\)&gt;/)
  assert.doesNotMatch(html, /<script|javascript:/i)
  assert.match(html, new RegExp(`https://illinimarket\\.com/#/pages/detail/index\\?id=${ITEM_ID}`))
  assert.match(html, /https:\/\/illinimarket\.com\/static\/app-icon-512\.png/)
})

/**
 * items_visible hides only 'deleted', so a sold or reserved listing unfurls
 * from this endpoint too. Before this, the card for a sold item was
 * byte-identical to an on-sale one — forwarding it to a group chat sent
 * several people after something already gone.
 */
test('a share card says when the listing is no longer on sale', async () => {
  const { default: handler } = await load('share.js')
  const selects = []
  async function unfurl(status) {
    globalThis.fetch = async (input) => {
      selects.push(new URL(String(input)).searchParams.get('select') || '')
      return json([{
        id: ITEM_ID, title: 'Desk lamp', description: 'Barely used', price: 15,
        images: [], listing_type: 'sell', status,
      }])
    }
    const html = await (await handler(new Request(`https://illinimarket.com/api/share?id=${ITEM_ID}`))).text()
    return html.match(/<meta property="og:title" content="([^"]*)"/)[1]
  }

  const [active, reserved, sold] = [await unfurl('active'), await unfurl('reserved'), await unfurl('sold')]

  assert.match(sold, /Sold \/ 已售出/, 'a sold listing unfurled as if it were on sale')
  assert.match(reserved, /Reserved \/ \u5df2\u9884\u7559/, 'a reserved listing unfurled as if it were on sale')
  // The control: an on-sale listing must NOT be labelled, or the assertions
  // above are satisfied by a card that says "sold" about everything.
  assert.doesNotMatch(active, /Sold|Reserved|\u5df2\u552e\u51fa|\u5df2\u9884\u7559/)
  for (const label of [sold, reserved, active]) assert.match(label, /Desk lamp · \$15/)
  // The status has to be read from the row, not guessed.
  for (const select of selects) assert.match(select, /(^|,)status(,|$)/)
})

test('post share uses posts_visible before a separate public author lookup', async () => {
  const calls = []
  globalThis.fetch = async (input) => {
    const url = new URL(String(input))
    calls.push(url)
    if (url.pathname === '/rest/v1/posts_visible') {
      return json([{
        id: POST_ID,
        user_id: USER_ID,
        content: '<b>unsafe post</b>',
        images: ['https://project.supabase.co/storage/v1/object/public/post-images/safe.jpg'],
      }])
    }
    if (url.pathname === '/rest/v1/profiles') {
      return json([{ nickname: '\"><script>author()</script>' }])
    }
    throw new Error(`unexpected fetch ${url}`)
  }
  const { default: handler } = await load('share-post.js')
  const requestUrl = `https://attacker.example/api/share-post?id=${POST_ID}`

  const response = await handler(new Request(requestUrl))
  const html = await response.text()
  const headResponse = await handler(new Request(requestUrl, { method: 'HEAD' }))

  assertHardenedHtml(response, html)
  await assertHeadMatchesGet(response, headResponse)
  assert.deepEqual(calls.map(call => call.pathname), [
    '/rest/v1/posts_visible',
    '/rest/v1/profiles',
    '/rest/v1/posts_visible',
    '/rest/v1/profiles',
  ])
  assert.match(html, /&lt;b&gt;unsafe post&lt;\/b&gt;/)
  assert.match(html, /&lt;script&gt;author\(\)&lt;\/script&gt;/)
  assert.doesNotMatch(html, /<script/i)
  assert.match(html, /https:\/\/project\.supabase\.co\/storage\/v1\/object\/public\/post-images\/safe\.jpg/)
})

for (const endpoint of ['share.js', 'share-post.js']) {
  const route = endpoint === 'share.js' ? 'share' : 'share-post'
  const id = endpoint === 'share.js' ? ITEM_ID : POST_ID

  test(`${endpoint} keeps missing-id HEAD status and headers aligned with GET`, async () => {
    globalThis.fetch = async () => { throw new Error('must not fetch') }
    const { default: handler } = await load(endpoint)
    const url = `https://illinimarket.com/api/${route}`
    const getResponse = await handler(new Request(url))
    const headResponse = await handler(new Request(url, { method: 'HEAD' }))
    await assertHeadMatchesGet(getResponse, headResponse)
  })

  test(`${endpoint} keeps missing-resource HEAD status and headers aligned with GET`, async () => {
    let calls = 0
    globalThis.fetch = async () => {
      calls += 1
      return json([])
    }
    const { default: handler } = await load(endpoint)
    const url = `https://illinimarket.com/api/${route}?id=${id}`
    const getResponse = await handler(new Request(url))
    const headResponse = await handler(new Request(url, { method: 'HEAD' }))
    await assertHeadMatchesGet(getResponse, headResponse)
    assert.equal(calls, 2)
  })

  test(`${endpoint} keeps public caching for completed primary reads`, async () => {
    const { default: handler } = await load(endpoint)
    const url = `https://preview.example.test/api/${route}?id=${id}`
    for (const rows of [
      [],
      [null],
      [0],
      [''],
      [{ id, title: 'Desk lamp', content: 'Campus update', price: 15, images: [] }],
    ]) {
      globalThis.fetch = async () => json(rows)
      const getResponse = await handler(new Request(url))
      const headResponse = await handler(new Request(url, { method: 'HEAD' }))
      assert.equal(getResponse.headers.get('cache-control'), 'public, max-age=60, s-maxage=300')
      await assertHeadMatchesGet(getResponse, headResponse)
    }
  })

  test(`${endpoint} keeps public caching for completed secondary reads`, async () => {
    const { default: handler } = await load(endpoint)
    const url = `https://preview.example.test/api/${route}?id=${id}`
    for (const rows of [
      [],
      [null],
      [0],
      [''],
      [{ listing_details: { kind: 'housing', price_unit: 'month' }, nickname: 'Reader' }],
    ]) {
      const reads = []
      globalThis.fetch = async input => {
        const path = new URL(String(input)).pathname
        reads.push(path)
        return path.endsWith('_visible')
          ? json([{ id, title: 'Room', content: 'Campus update', price: 15, category: 'housing', user_id: USER_ID }])
          : json(rows)
      }
      const getResponse = await handler(new Request(url))
      const headResponse = await handler(new Request(url, { method: 'HEAD' }))
      assert.equal(getResponse.headers.get('cache-control'), 'public, max-age=60, s-maxage=300')
      await assertHeadMatchesGet(getResponse, headResponse)
      const paths = endpoint === 'share.js'
        ? ['/rest/v1/items_visible', '/rest/v1/items']
        : ['/rest/v1/posts_visible', '/rest/v1/profiles']
      assert.deepEqual(reads, [...paths, ...paths])
    }
  })

  for (const [failure, answer] of [
    ['an unavailable response', () => json({ message: 'unavailable' }, 503)],
    ['a non-JSON body', () => new Response('{not-json')],
    ['a declared oversized body', () => new Response(null, { headers: { 'Content-Length': String(64 * 1024 + 1) } })],
    ['a streamed oversized body', () => json([{ content: 'x'.repeat(64 * 1024) }])],
    ['a non-array body', () => json({ message: 'not rows' })],
  ]) {
    for (const stage of ['primary', 'secondary']) {
      test(`${endpoint} uses no-store for ${failure} in the ${stage} read`, async () => {
        const { default: handler } = await load(endpoint)
        const reads = []
        globalThis.fetch = async input => {
          const path = new URL(String(input)).pathname
          reads.push(path)
          if (stage === 'secondary' && path.endsWith('_visible')) {
            return json([{ id, title: 'Room', content: 'Campus update', price: 15, category: 'housing', user_id: USER_ID }])
          }
          return answer()
        }
        const url = `https://preview.example.test/api/${route}?id=${id}`
        const getResponse = await handler(new Request(url))
        const headResponse = await handler(new Request(url, { method: 'HEAD' }))
        assert.equal(getResponse.status, 200)
        assertHardenedHeaders(getResponse)
        await assertHeadMatchesGet(getResponse, headResponse)
        const paths = endpoint === 'share.js'
          ? ['/rest/v1/items_visible', '/rest/v1/items']
          : ['/rest/v1/posts_visible', '/rest/v1/profiles']
        const expected = stage === 'primary' ? paths.slice(0, 1) : paths
        assert.deepEqual(reads, [...expected, ...expected])
        assert.equal(getResponse.headers.get('cache-control'), 'no-store, max-age=0')
      })
    }
  }

  test(`${endpoint} rejects unsupported methods before database work`, async () => {
    globalThis.fetch = async () => { throw new Error('must not fetch') }
    const { default: handler } = await load(endpoint)
    const response = await handler(new Request('https://illinimarket.com/api/share', { method: 'POST' }))
    assert.equal(response.status, 405)
    assert.equal(response.headers.get('allow'), 'GET, HEAD')
    assert.equal(response.headers.get('cache-control'), 'no-store, max-age=0')
  })
}

test('upstream errors and malformed rows fail to the generic share surface', async () => {
  globalThis.fetch = async () => new Response('{not-json', { status: 200 })
  const { default: handler } = await load('share.js')
  const response = await handler(new Request(`https://illinimarket.com/api/share?id=${ITEM_ID}`))
  const meta = metaOf(await response.text())
  assert.equal(meta.title, '玉米地 · 社区')
  assert.equal(meta.description, 'Chinese community in Illinois, now open in Champaign-Urbana. 伊利诺伊华人论坛，现开放香槟地区。')
})

test('share preview bounds public query responses and fails to the generic surface', async () => {
  globalThis.fetch = async () => new Response(null, {
    status: 200,
    headers: { 'Content-Length': String(64 * 1024 + 1) },
  })
  const { default: handler } = await load('share.js')
  const response = await handler(new Request(`https://illinimarket.com/api/share?id=${ITEM_ID}`))
  const meta = metaOf(await response.text())

  assert.equal(meta.title, '玉米地 · 社区')
  assert.equal(meta.description, 'Chinese community in Illinois, now open in Champaign-Urbana. 伊利诺伊华人论坛，现开放香槟地区。')
})

const LONE_SURROGATE_RE = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/

function stubRow(id, extra) {
  return async (input) => {
    const url = new URL(String(input))
    if (url.pathname === '/rest/v1/profiles') return json([{ nickname: 'A' }])
    return json([{
      id, user_id: USER_ID, title: 'Desk lamp', content: 'c', description: 'd',
      price: 15, images: [], listing_type: 'sell', status: 'active', ...extra,
    }])
  }
}

function metaOf(html) {
  const pick = re => (html.match(re) || [])[1]
  return {
    html,
    title: pick(/<meta property="og:title" content="([^"]*)"/),
    description: pick(/<meta property="og:description" content="([^"]*)"/),
    canonical: pick(/<link rel="canonical" href="([^"]*)"/),
    ogUrl: pick(/<meta property="og:url" content="([^"]*)"/),
    refresh: pick(/<meta http-equiv="refresh" content="0; url=([^"]*)"/),
  }
}

/**
 * items.price is DECIMAL(10,2) and PostgREST hands it over as a JSON number,
 * so 18.50 arrives as 18.5 and a bare template literal printed "$18.5" —
 * while the app's own formatPrice renders "$18.50". The card follows the
 * app's two-decimal rule.
 */
test('item share prices carry cents the way the app renders them', async () => {
  const { default: handler } = await load('share.js')
  async function titleFor(extra) {
    globalThis.fetch = stubRow(ITEM_ID, extra)
    const html = await (await handler(new Request(`https://illinimarket.com/api/share?id=${ITEM_ID}`))).text()
    return metaOf(html).title
  }

  assert.match(await titleFor({ price: 18.5 }), /Desk lamp · \$18\.50$/, 'trailing cent dropped')
  assert.match(await titleFor({ price: 1234.5 }), /Desk lamp · \$1,234\.50$/, 'thousands or cents drifted from the app')
  assert.match(await titleFor({ price: 18.5, listing_type: 'wanted' }), /求购预算 \$18\.50$/)
  // Whole dollars stay bare: the fix must not be "always two decimals".
  assert.match(await titleFor({ price: 18 }), /Desk lamp · \$18$/)
})

/**
 * Rent is quoted per month, per week or for the whole stay, and a ride per
 * seat. The card printed the bare amount, which reads as the total: a room at
 * $800 a month unfurled as a room for $800. The app adds the unit from
 * listing_details (listingPriceLabel in app/src/utils/index.ts), a column
 * items_visible does not have, so the card reads it from the listing's own row
 * in a second request made with the same anonymous key.
 */
async function unfurlWithDetails(handler, row, details) {
  const reads = []
  globalThis.fetch = async (input, init) => {
    const url = new URL(String(input))
    reads.push({
      path: url.pathname,
      id: url.searchParams.get('id'),
      select: url.searchParams.get('select'),
      headers: init?.headers,
    })
    if (url.pathname === '/rest/v1/items_visible') {
      return json(row === null ? [] : [{
        id: ITEM_ID, title: 'Summer sublease', description: 'Two blocks from campus', price: 800,
        images: [], listing_type: 'sell', status: 'active', ...row,
      }])
    }
    if (url.pathname === '/rest/v1/items') {
      return typeof details === 'function' ? details() : json([{ listing_details: details }])
    }
    throw new Error(`unexpected fetch ${url}`)
  }
  const html = await (await handler(new Request(`https://illinimarket.com/api/share?id=${ITEM_ID}`))).text()
  return { title: metaOf(html).title, reads }
}

const HOUSING = unit => ({
  kind: 'housing', available_from: '2027-05-15', available_to: '2027-08-10', price_unit: unit, room_type: 'private',
})
const RIDE = {
  kind: 'rideshare', origin: 'Champaign', destination: 'Chicago', departure_date: '2027-05-15',
  departure_time: '09:30', seats: 2, price_unit: 'person', time_zone: 'America/Chicago',
}

test('a housing or rideshare card says what its price is for', async () => {
  const { default: handler } = await load('share.js')
  // A listing written before the details existed is the card as it was.
  const bare = (await unfurlWithDetails(handler, { category: 'housing' }, null)).title
  const units = new Map()
  for (const [category, details] of [
    ['housing', HOUSING('month')], ['housing', HOUSING('week')], ['housing', HOUSING('total')], ['rideshare', RIDE],
  ]) {
    const { title, reads } = await unfurlWithDetails(handler, { category }, details)
    assert.ok(
      title.startsWith(bare) && title.length > bare.length,
      `a ${category} price quoted per ${details.price_unit} unfurled as "${title}"`,
    )
    units.set(details.price_unit, title.slice(bare.length))
    // The visibility view is still read first and still decides whether there is a card at all;
    // the details come from the listing's own row, by id, as the same anonymous reader.
    assert.deepEqual(reads.map(read => read.path), ['/rest/v1/items_visible', '/rest/v1/items'])
    assert.equal(reads[1].id, `eq.${ITEM_ID}`)
    assert.equal(reads[1].select, 'listing_details')
    assert.deepEqual(reads[1].headers, reads[0].headers)
  }
  assert.equal(new Set(units.values()).size, 4, `two units read the same: ${[...units].join(' | ')}`)

  // A budget is a price too: the unit follows it the way it does in the app.
  const wanted = await unfurlWithDetails(handler, { category: 'housing', listing_type: 'wanted' }, HOUSING('month'))
  const wantedBare = await unfurlWithDetails(handler, { category: 'housing', listing_type: 'wanted' }, null)
  assert.equal(wanted.title, wantedBare.title + units.get('month'))
})

test('a card without a usable unit is the card it was before', async () => {
  const { default: handler } = await load('share.js')
  const titleOf = async (row, details) => (await unfurlWithDetails(handler, row, details)).title

  // The other kinds have no unit, and are not read a second time.
  const lamp = await unfurlWithDetails(handler, { category: 'furniture' }, HOUSING('month'))
  assert.deepEqual(lamp.reads.map(read => read.path), ['/rest/v1/items_visible'])
  assert.equal(lamp.title, (await unfurlWithDetails(handler, {}, null)).title)

  // Free and negotiable have no amount for a unit to follow.
  for (const row of [
    { category: 'housing', price: 0 },
    { category: 'housing', price: 0, listing_type: 'wanted' },
    { category: 'rideshare', price: 0 },
  ]) {
    const details = row.category === 'housing' ? HOUSING('month') : RIDE
    assert.equal(await titleOf(row, details), await titleOf({ ...row, category: 'furniture' }, null), JSON.stringify(row))
  }

  // Details that are not this listing's own kind, or name no unit the app knows, add nothing.
  const bare = await titleOf({ category: 'housing' }, null)
  for (const [label, row, details] of [
    ['the details of another kind', { category: 'housing' }, RIDE],
    ['a rideshare with housing details', { category: 'rideshare' }, HOUSING('month')],
    ['a unit of the other kind', { category: 'housing' }, { ...HOUSING('month'), price_unit: 'person' }],
    ['an unknown unit', { category: 'housing' }, { ...HOUSING('month'), price_unit: 'night' }],
    ['a unit that is not a word', { category: 'housing' }, { ...HOUSING('month'), price_unit: ['month'] }],
    ['details that are not an object', { category: 'housing' }, 'month'],
  ]) {
    assert.equal(await titleOf(row, details), bare, label)
  }

  // The second read failing costs the unit and nothing else.
  for (const [failure, answer] of [
    ['a refused read', () => json({ message: 'refused' }, 500)],
    ['a body that is not JSON', () => new Response('{not-json', { status: 200 })],
    ['a body that is not a list of rows', () => json({ listing_details: HOUSING('month') })],
    ['no row', () => json([])],
    ['a null row', () => json([null])],
    ['a body over the size bound', () => new Response(null, { status: 200, headers: { 'Content-Length': String(64 * 1024 + 1) } })],
    ['no answer at all', () => { throw new Error('network down') }],
  ]) {
    assert.equal(await titleOf({ category: 'housing' }, answer), bare, failure)
  }

  // A listing the visibility view does not return gets no card and no second read.
  const hidden = await unfurlWithDetails(handler, null, HOUSING('month'))
  assert.deepEqual(hidden.reads.map(read => read.path), ['/rest/v1/items_visible'])
  assert.equal(hidden.title, (await unfurlWithDetails(handler, null, null)).title)
})

for (const endpoint of ['share.js', 'share-post.js']) {
  const route = endpoint === 'share.js' ? 'share' : 'share-post'
  const page = endpoint === 'share.js' ? 'detail' : 'post'
  const id = endpoint === 'share.js' ? ITEM_ID : POST_ID

  /**
   * String#slice counts UTF-16 code units. An emoji is two, so a description
   * cut at 160 could keep only its first half and emit a lone surrogate, which
   * the response encoder turns into U+FFFD — a "�" on every unfurl of that card.
   */
  test(`${endpoint} never cuts the description inside an emoji`, async () => {
    const { default: handler } = await load(endpoint)
    async function describe(text) {
      globalThis.fetch = stubRow(id, { content: text, description: text })
      return metaOf(await (await handler(new Request(`https://illinimarket.com/api/${route}?id=${id}`))).text())
    }

    // 159 ASCII units then a two-unit emoji: a cut at 160 lands between its halves.
    const straddling = await describe('x'.repeat(159) + '\u{1F525}' + 'tail')
    assert.doesNotMatch(straddling.html, LONE_SURROGATE_RE, 'a lone surrogate reached the HTML')
    assert.doesNotMatch(straddling.html, /�/, 'the cut split an emoji and the encoder replaced the half with U+FFFD')
    assert.equal(straddling.description, 'x'.repeat(159))

    // Control: an emoji that fits entirely (units 158-159) must survive intact,
    // or the assertions above are satisfied by stripping every emoji.
    const fitting = await describe('x'.repeat(158) + '\u{1F525}' + 'tail')
    assert.equal(fitting.description, 'x'.repeat(158) + '\u{1F525}')
    assert.doesNotMatch(fitting.html, /�/)
  })

  /**
   * The apex 308-redirects to www, so a canonical / og:url / meta-refresh on
   * the configured apex origin costs every share click an extra hop. When the
   * request arrived on the www form of the configured host, that is the site.
   */
  test(`${endpoint} canonical follows the www host the request arrived on`, async () => {
    const { default: handler } = await load(endpoint)
    async function canonicalFor(origin) {
      globalThis.fetch = stubRow(id, {})
      return metaOf(await (await handler(new Request(`${origin}/api/${route}?id=${id}`))).text())
    }

    const www = await canonicalFor('https://www.illinimarket.com')
    const expected = `https://www.illinimarket.com/${route}/${id}`
    assert.equal(www.canonical, expected, 'canonical points at the apex, which 308s back to www')
    assert.equal(www.ogUrl, expected)
    assert.equal(www.refresh, `https://www.illinimarket.com/#/pages/${page}/index?id=${id}`)

    // Controls: no other request host may leak into the canonical — the
    // configured origin wins for the apex itself, an unrelated www host, and
    // a plain-http www.
    for (const origin of ['https://illinimarket.com', 'https://www.attacker.example', 'http://www.illinimarket.com']) {
      const other = await canonicalFor(origin)
      assert.equal(other.canonical, `https://illinimarket.com/${route}/${id}`, `${origin} leaked into the canonical`)
      assert.equal(other.ogUrl, other.canonical)
      assert.equal(other.refresh, `https://illinimarket.com/#/pages/${page}/index?id=${id}`)
    }
  })
}

// Mirrors the items.source_lang whitelist from migration 015.
const DOCUMENT_LANGS = new Set(['zh', 'en', 'ja', 'ko', 'zh-Hant'])

function htmlLangOf(markup) {
  const tag = (markup.match(/<html\b[^>]*>/i) || [])[0]
  if (!tag) return null
  const attr = tag.match(/\slang="([^"]*)"/)
  return attr ? attr[1] : null
}

/**
 * items_visible drops deleted listings, so a forwarded link to one reads back
 * nothing. Every one of those used to point at the site root: whoever tapped
 * the link landed on the home page with nothing to tell them the listing was
 * gone, while the detail route has an "Item not available" screen for exactly
 * this case.
 */
test('a share link whose listing is gone lands on the detail route, not the home page', async () => {
  const { default: handler } = await load('share.js')
  async function share(query) {
    globalThis.fetch = async () => json([])
    return metaOf(await (await handler(new Request(`https://illinimarket.com/api/share${query}`))).text())
  }

  const detail = `https://illinimarket.com/#/pages/detail/index?id=${ITEM_ID}`
  const missing = await share(`?id=${ITEM_ID}`)
  assert.equal(missing.canonical, `https://illinimarket.com/share/${ITEM_ID}`)
  assert.equal(missing.ogUrl, missing.canonical)
  assert.equal(missing.refresh, detail)
  // The card still must not invent a listing it could not read.
  assert.equal(missing.title, '玉米地 · 社区')

  // Control: with no listing named there is nothing to explain, so the root
  // stays the destination — the fix is not "always append a detail route".
  for (const query of ['', '?id=not-a-uuid']) {
    const rootward = await share(query)
    assert.equal(rootward.canonical, 'https://illinimarket.com', `${query || '(no id)'} invented a detail route`)
    assert.equal(rootward.ogUrl, 'https://illinimarket.com')
    assert.equal(rootward.refresh, 'https://illinimarket.com')
  }
})

/**
 * The interstitial hardcoded lang="zh" while carrying the listing's own title
 * and description, so an English listing was announced in a Chinese voice and
 * offered for translation out of a language it was never written in.
 * items.source_lang records what the seller actually typed.
 */
test('the share interstitial declares the language the listing was written in', async () => {
  const { default: handler } = await load('share.js')
  const selects = []
  async function langFor(sourceLang) {
    globalThis.fetch = async (input) => {
      selects.push(new URL(String(input)).searchParams.get('select') || '')
      return json([{
        id: ITEM_ID, title: 'Desk lamp', description: 'Barely used', price: 15,
        images: [], listing_type: 'sell', status: 'active', source_lang: sourceLang,
      }])
    }
    return htmlLangOf(await (await handler(new Request(`https://illinimarket.com/api/share?id=${ITEM_ID}`))).text())
  }

  assert.equal(await langFor('en'), 'en', 'an English listing was still declared Chinese')
  assert.equal(await langFor('ja'), 'ja')
  // Control: the Chinese case has to keep saying zh, or a blanket 'en' passes.
  assert.equal(await langFor('zh'), 'zh')
  // Unsupported or hostile values fall back instead of reaching the attribute.
  for (const value of [null, undefined, 'de', 'en" onload="alert(1)']) {
    assert.equal(await langFor(value), 'en', `${value} reached the lang attribute`)
  }
  assert.ok(selects.length > 0)
  for (const select of selects) assert.match(select, /(^|,)source_lang(,|$)/)
})

/**
 * The SPA shell shipped a bare <html>, so every page that is not a share
 * interstitial handed assistive technology and translation tools no language
 * at all.
 */
test('the app shell declares a language', async () => {
  const shell = await readFile(new URL('../app/index.html', API_ROOT), 'utf8')
  const lang = htmlLangOf(shell)
  assert.ok(lang && DOCUMENT_LANGS.has(lang), `app/index.html declares no supported lang (got ${lang})`)
  // Control: a shell without the attribute has to be visible as such here.
  assert.equal(htmlLangOf('<!DOCTYPE html>\n<html>\n<head></head>\n</html>'), null)
})

test('post share titles a topic with its title and an update with its first line', async () => {
  const { default: handler } = await load('share-post.js')
  const ogTitle = html => html.match(/<meta property="og:title" content="([^"]*)"/)[1]
  for (const [row, expected] of [
    [{ title: 'Where can I buy a cheap desk in Urbana?', content: 'First body line\nsecond line' },
      'Where can I buy a cheap desk in Urbana? — Campus reader'],
    [{ title: null, content: 'Campus lunch today\nmore details' }, 'Campus lunch today — Campus reader'],
    [{ title: '   ', content: 'A blank title falls back' }, 'A blank title falls back — Campus reader'],
    [{ title: '<b>Desk</b> & "lamp"', content: 'Body' },
      '&lt;b&gt;Desk&lt;/b&gt; &amp; &quot;lamp&quot; — Campus reader'],
  ]) {
    globalThis.fetch = async input => {
      const url = new URL(String(input))
      if (url.pathname.endsWith('/posts_visible')) {
        assert.match(url.searchParams.get('select'), /(^|,)title(,|$)/)
        return json([{ id: POST_ID, images: [], user_id: USER_ID, source_lang: 'en', ...row }])
      }
      return json([{ nickname: 'Campus reader' }])
    }
    const html = await (await handler(new Request(`https://illinimarket.com/api/share-post?id=${POST_ID}`))).text()
    assert.equal(ogTitle(html), expected)
  }
})

/**
 * An update that is only photos or linked items is stored with one space where its text would be.
 * That space is neither a first line nor a description: the card is the card of an update with no
 * text at all.
 */
test('post share treats a body of one space as an update with no text', async () => {
  const { default: handler } = await load('share-post.js')
  async function cardFor(content) {
    globalThis.fetch = async input => {
      const url = new URL(String(input))
      if (url.pathname.endsWith('/posts_visible')) {
        return json([{ id: POST_ID, images: [], user_id: USER_ID, source_lang: 'en', title: null, content }])
      }
      return json([{ nickname: 'Campus reader' }])
    }
    return metaOf(await (await handler(new Request(`https://illinimarket.com/api/share-post?id=${POST_ID}`))).text())
  }

  const [space, none] = [await cardFor(' '), await cardFor('')]
  assert.equal(space.title, none.title, 'the space was taken for the first line')
  assert.equal(space.description, none.description, 'the space was taken for the description')
  // Control: the card of an update with no text still names something, so the two are not equal
  // by both being blank.
  assert.match(none.title, /^\S/)
  assert.match(none.description, /^\S/)
})

test('post share declares the author language and uses English for unknown metadata', async () => {
  const { default: handler } = await load('share-post.js')
  for (const [language, expected] of [['en', 'en'], ['zh', 'zh'], [null, 'en'], ['en" onload="alert(1)', 'en']]) {
    globalThis.fetch = async input => {
      const url = new URL(String(input))
      if (url.pathname.endsWith('/posts_visible')) {
        assert.match(url.searchParams.get('select'), /source_lang/)
        return json([{ id: ITEM_ID, content: 'Campus lunch', images: [], user_id: ITEM_ID, source_lang: language }])
      }
      return json([{ nickname: 'Campus reader' }])
    }
    const html = await (await handler(new Request(`https://illinimarket.com/api/share-post?id=${ITEM_ID}`))).text()
    assert.equal(htmlLangOf(html), expected)
  }
})

const twitterCardOf = html => (html.match(/<meta name="twitter:card" content="([^"]*)"/) || [])[1]

/**
 * D-69 U9. posts_visible answers with no row for a post that was deleted, for one that is hidden
 * and for an address that was mistyped, and from here the three look the same. That answer used
 * to get the generic card, picture and large preview included, which in a chat reads as a post
 * like any other. It now gets a card of its own; a read that fails still gets the generic one.
 */
test('post share says the post cannot be seen when the read answers with no row', async () => {
  const { default: handler } = await load('share-post.js')
  const reads = []
  globalThis.fetch = async (input) => {
    reads.push(new URL(String(input)).pathname)
    return json([])
  }
  const requestUrl = `https://illinimarket.com/api/share-post?id=${POST_ID}`
  const response = await handler(new Request(requestUrl))
  const html = await response.text()
  const headResponse = await handler(new Request(requestUrl, { method: 'HEAD' }))
  const card = metaOf(html)
  const generic = metaOf(await (await handler(new Request('https://illinimarket.com/api/share-post'))).text())

  // A card of its own: not the generic wording, no picture, the small preview, not indexed.
  assert.ok(card.title && card.title !== generic.title, `the card is titled ${card.title}`)
  assert.ok(card.description && card.description !== generic.description, `the card is described as ${card.description}`)
  assert.equal(html.match(/<title>([^<]*)<\/title>/)[1], card.title)
  assert.doesNotMatch(html, /og:image|twitter:image/)
  assert.equal(twitterCardOf(html), 'summary')
  assert.match(html, /<meta name="robots" content="noindex">/)
  // The link still opens the post route, which has its own screen for a post that is gone.
  assert.equal(card.refresh, `https://illinimarket.com/#/pages/post/index?id=${POST_ID}`)
  // Nothing else moved: the same hardening and cache headers, for GET and HEAD, and no author lookup.
  assertHardenedHtml(response, html)
  await assertHeadMatchesGet(response, headResponse)
  assert.equal(response.headers.get('cache-control'), 'public, max-age=60, s-maxage=300')
  assert.deepEqual(reads, ['/rest/v1/posts_visible', '/rest/v1/posts_visible'])
})

test('post share keeps the generic card when the read itself fails', async () => {
  const { default: handler } = await load('share-post.js')
  const generic = metaOf(await (await handler(new Request('https://illinimarket.com/api/share-post'))).text())
  for (const [failure, answer] of [
    ['a refused read', () => json({ message: 'refused' }, 500)],
    ['a body that is not JSON', () => new Response('{not-json', { status: 200 })],
    ['a body that is not a list of rows', () => json({ message: 'not rows' })],
    ['a null row', () => json([null])],
    ['a numeric row', () => json([0])],
    ['an empty string row', () => json([''])],
    ['a body over the size bound', () => new Response(null, { status: 200, headers: { 'Content-Length': String(64 * 1024 + 1) } })],
    ['no answer at all', () => { throw new Error('network down') }],
  ]) {
    globalThis.fetch = async () => answer()
    const response = await handler(new Request(`https://illinimarket.com/api/share-post?id=${POST_ID}`))
    const html = await response.text()
    const card = metaOf(html)
    assert.equal(card.title, generic.title, failure)
    assert.equal(card.description, generic.description, failure)
    assert.match(html, /<meta property="og:image" content="https:\/\/illinimarket\.com\/static\/app-icon-512\.png">/, failure)
    assert.equal(twitterCardOf(html), 'summary_large_image', failure)
    assert.doesNotMatch(html, /name="robots"/, failure)
    assertHardenedHtml(response, html)
  }
})

test('share cards use English counterparts and stable per-listing URLs with brand icons',async()=>{
 const {default:handler}=await load('share.js')
 globalThis.fetch=stubRow(ITEM_ID,{title:'宠物航空箱 XL',description:'32.225 英寸',source_lang:'zh',title_i18n:{zh:'宠物航空箱 XL',en:'Pet airline crate XL'},description_i18n:{zh:'32.225 英寸',en:'32.225 inches'}})
 const english=await(await handler(new Request(`https://illinimarket.com/share/${ITEM_ID}?id=${ITEM_ID}`))).text()
 assert.match(metaOf(english).title,/Pet airline crate XL/);assert.equal(htmlLangOf(english),'en')
 assert.match(english,/rel="apple-touch-icon" href="https:\/\/illinimarket.com\/static\/app-icon-512.png"/)
 assert.equal(metaOf(english).ogUrl,`https://illinimarket.com/share/${ITEM_ID}`)
 assert.doesNotMatch(metaOf(english).ogUrl,/#/)
 const chinese=await(await handler(new Request(`https://illinimarket.com/api/share?id=${ITEM_ID}&lang=zh`))).text()
 assert.match(metaOf(chinese).title,/宠物航空箱 XL/);assert.equal(htmlLangOf(chinese),'zh')
 assert.equal(metaOf(chinese).ogUrl,`https://illinimarket.com/share/${ITEM_ID}?lang=zh`)
})
