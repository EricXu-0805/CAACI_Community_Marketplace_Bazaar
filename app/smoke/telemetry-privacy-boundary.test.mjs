import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'
import ts from 'typescript'

const appRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const source = (relativePath) => readFileSync(resolve(appRoot, relativePath), 'utf8')

async function loadPrivacyHelpers() {
  const compiled = ts.transpileModule(source('src/utils/telemetryPrivacy.ts'), {
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.ES2022,
    },
  }).outputText
  return import(`data:text/javascript;base64,${Buffer.from(compiled).toString('base64')}`)
}

async function loadSentryHarness() {
  const captures = []
  const breadcrumbs = []
  const spans = []
  let options

  globalThis.__SENTRY_TEST_ENV__ = {
    VITE_SENTRY_DSN: 'https://public@example.ingest.sentry.io/1',
    VITE_DEPLOY_ENV: 'preview',
    VITE_RELEASE: 'test-release',
  }
  globalThis.__SENTRY_STUB__ = {
    init(value) { options = value },
    browserTracingIntegration(value) { return { name: 'BrowserTracing', value } },
    captureException(error, context) { captures.push({ error, context }) },
    addBreadcrumb(crumb) { breadcrumbs.push(crumb) },
    startInactiveSpan(span) { return { end() { spans.push(span) } } },
  }

  const privacySource = source('src/utils/telemetryPrivacy.ts')
  const sentrySource = source('src/utils/sentry.ts')
    .replace(/import type \{ App \} from 'vue'\n/, '')
    .replace(/import \{[\s\S]*?\} from '\.\/telemetryPrivacy'\n/, '')
    // D-49: sentry.ts recognizes restriction refusals with the suspension parser.
    .replace(/import \{ parseSuspensionRefusal \} from '\.\/suspension'\n/, '')
    .replace(/import \* as Sentry from '@sentry\/vue'/, 'const Sentry = globalThis.__SENTRY_STUB__')
    .replaceAll('import.meta.env', 'globalThis.__SENTRY_TEST_ENV__')

  const compiled = ts.transpileModule(`${privacySource}\n${source('src/utils/suspension.ts')}\n${sentrySource}`, {
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.ES2022,
    },
  }).outputText
  const mod = await import(`data:text/javascript;base64,${Buffer.from(compiled).toString('base64')}#${Date.now()}`)
  mod.initSentry({})

  return {
    mod,
    captures,
    breadcrumbs,
    spans,
    getOptions: () => options,
    cleanup() {
      delete globalThis.__SENTRY_TEST_ENV__
      delete globalThis.__SENTRY_STUB__
    },
  }
}

test('Sentry never starts a pageload trace before auth URL cleanup', () => {
  const sentry = source('src/utils/sentry.ts')
  assert.match(sentry, /browserTracingIntegration\(\{ instrumentPageLoad: false \}\)/)
  assert.match(sentry, /attachProps: false/)
  assert.match(sentry, /beforeBreadcrumb\(breadcrumb\)/)
  assert.match(sentry, /beforeSendTransaction\(event\)/)
  assert.match(sentry, /beforeSendSpan\(span\)/)
  assert.match(sentry, /scrubTelemetryRequest\(event\.request/)
  assert.match(sentry, /event\.spans\?\.forEach\(\(span\) => scrubTelemetrySpan\(span\)\)/)
})

test('public banners open only HTTPS or canonical in-app routes', () => {
  const banner = source('src/components/PlazaBannerCarousel.vue')
  assert.match(banner, /if \(\/\^https:\\\/\\\/\/i\.test\(url\)\)/)
  assert.doesNotMatch(banner, /\^https\?:/)
  assert.match(banner, /!url\.startsWith\('\/pages\/'\)/)
  assert.match(banner, /window\.open\(url, '_blank', 'noopener,noreferrer'\)/)
})

test('transaction and span sanitizers remove recovery tokens and location queries', async () => {
  const privacy = await loadPrivacyHelpers()

  assert.equal(
    privacy.scrubTraceText('GET https://illinimarket.com/#access_token=secret&refresh_token=secret2'),
    'GET https://illinimarket.com/',
  )
  assert.equal(
    privacy.scrubTraceText('GET /api/geocode?lat=40.1106&lon=-88.2073'),
    'GET /api/geocode',
  )

  const request = privacy.scrubTelemetryRequest({
    url: 'https://illinimarket.com/?code=pkce&state=csrf#/pages/reset-password/index',
    query_string: 'code=pkce&state=csrf',
    cookies: { session: 'secret' },
    headers: { authorization: 'Bearer secret' },
    data: { refresh_token: 'secret' },
  })
  assert.equal(request.url, 'https://illinimarket.com/')
  assert.equal('query_string' in request, false)
  assert.equal('cookies' in request, false)
  assert.equal('headers' in request, false)
  assert.equal('data' in request, false)

  const span = privacy.scrubTelemetrySpan({
    description: 'GET /api/geocode?lat=40.1106&lon=-88.2073',
    data: {
      'http.url': 'https://illinimarket.com/api/geocode?lat=40.1106&lon=-88.2073',
      'url.query': 'lat=40.1106&lon=-88.2073',
      authorization: 'Bearer secret',
    },
  })
  assert.equal(span.description, 'GET /api/geocode')
  assert.equal(span.data['http.url'], 'https://illinimarket.com/api/geocode')
  assert.equal(span.data['url.query'], '[redacted]')
  assert.equal(span.data.authorization, '[redacted]')
})

test('the name of an element in a span holds none of its words', async () => {
  const { scrubTelemetrySpan } = await loadPrivacyHelpers()
  const named = description => scrubTelemetrySpan({ description }).description
  // As Sentry names what was tapped: a chip of the recent searches, the row of a topic.
  for (const label of ['tutor cheap', 'say "hi"] [now', 'a/b?c#d > e', 'two\nlines']) {
    assert.equal(named(`uni-view.chip[aria-label="${label}"] > uni-text.chip-text > span`), 'uni-view.chip[aria-label] > uni-text.chip-text > span')
  }
  assert.equal(named('uni-view.list > uni-view.topic-row.u-rise[aria-label="Lost my "red" umbrella [help] · 2 replies"] > uni-view.tr-text'), 'uni-view.list > uni-view.topic-row.u-rise[aria-label] > uni-view.tr-text')
  assert.equal(named('form#f > input.field[aria-label="Red"][type="text"][name="q"][title="a "b"]"] > img[alt="Desk"]'), 'form#f > input.field[aria-label][type="text"][name][title] > img[alt]')
  // A name that was cut off in the middle of a value.
  assert.equal(named('uni-view.chip[aria-label="tutor ch'), 'uni-view.chip[aria-label]')
  // The same name stands in the data of some spans.
  const { data } = scrubTelemetrySpan({ data: { 'lcp.element': 'uni-view.topic-row[aria-label="Lost umbrella"]', 'lcp.size': 12 } })
  assert.deepEqual(data, { 'lcp.element': 'uni-view.topic-row[aria-label]', 'lcp.size': 12 })
})

test('Sentry hooks discard UGC and keep only bounded diagnostic fields', async (t) => {
  const harness = await loadSentryHarness()
  t.after(() => harness.cleanup())
  const options = harness.getOptions()
  assert.ok(options)
  assert.equal(options.attachProps, false)
  assert.equal(options.environment, 'preview')

  const chat = 'CHAT_MARKER_9f6a_private_message'
  const listing = 'LISTING_MARKER_9f6a_secret_title'
  const appeal = 'APPEAL_MARKER_9f6a_private_reason'
  const jwt = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJwcml2YXRlLXVzZXIifQ.signature-marker-12345'
  const sensitiveUrl = `https://api.example.com/rest/v1/items?lat=40.1106&lon=-88.2073&q=${listing}&token=${jwt}#${appeal}`

  assert.equal(options.beforeBreadcrumb({
    category: 'console',
    message: chat,
    data: { arguments: [chat, { details: appeal }] },
  }), null)

  const fetchCrumb = options.beforeBreadcrumb({
    category: 'fetch',
    type: 'http',
    data: { method: 'post', status_code: 409, url: sensitiveUrl, body: chat },
  })
  assert.deepEqual(fetchCrumb.data, {
    method: 'POST',
    status_code: 409,
    url: 'https://api.example.com/rest/v1/items',
  })

  const navigationCrumb = options.beforeBreadcrumb({
    category: 'navigation',
    data: {
      from: `https://market.example/search?q=${listing}`,
      to: `https://market.example/appeal?reason=${appeal}#${jwt}`,
    },
  })
  assert.deepEqual(navigationCrumb.data, {
    from: 'https://market.example/search',
    to: 'https://market.example/appeal',
  })

  const event = {
    message: chat,
    user: { id: 'private-user' },
    request: {
      url: sensitiveUrl,
      query_string: `q=${listing}`,
      headers: { authorization: `Bearer ${jwt}` },
      data: { appeal },
    },
    tags: { source: 'chat.send', unsafe: appeal },
    extra: { listing, appeal },
    logentry: { message: chat },
    contexts: {
      vue: { componentName: 'ChatThread', propsData: { chat, listing } },
    },
    exception: {
      values: [{
        type: 'TypeError',
        value: chat,
        stacktrace: {
          frames: [{
            filename: sensitiveUrl,
            abs_path: sensitiveUrl,
            vars: { appeal },
            context_line: listing,
          }],
        },
        mechanism: { type: 'generic', data: { appeal } },
      }],
    },
    breadcrumbs: [
      { category: 'console', message: chat, data: { arguments: [appeal] } },
      { category: 'plaza', message: listing, data: { postId: 'private-id', err: appeal } },
      { category: 'fetch', data: { method: 'GET', status_code: 400, url: sensitiveUrl } },
    ],
  }
  const sanitized = options.beforeSend(event, {})
  const serialized = JSON.stringify(sanitized)
  for (const marker of [chat, listing, appeal, '40.1106', '-88.2073', jwt, '?lat=', '#']) {
    assert.equal(serialized.includes(marker), false, `event leaked ${marker}`)
  }
  assert.equal(sanitized.request.url, 'https://api.example.com/rest/v1/items')
  assert.deepEqual(sanitized.tags, { source: 'chat.send' })
  assert.equal('propsData' in sanitized.contexts.vue, false)
  assert.deepEqual(sanitized.breadcrumbs, [
    { category: 'plaza', message: 'event:plaza' },
    {
      category: 'fetch',
      data: { method: 'GET', status_code: 400, url: 'https://api.example.com/rest/v1/items' },
    },
  ])

  const uniEvent = options.beforeSend({
    exception: { values: [{ type: 'Object', value: appeal }] },
    breadcrumbs: [],
  }, { originalException: { errMsg: `${chat} ${jwt}` } })
  assert.deepEqual(uniEvent.exception, {
    values: [{ type: 'UniAppRejection', value: 'Captured UniAppRejection' }],
  })
  assert.equal(JSON.stringify(uniEvent).includes(chat), false)
  assert.equal(JSON.stringify(uniEvent).includes(jwt), false)
})

/**
 * Every uni-app rejection used to land in one Sentry issue titled
 * "UniAppRejection: Captured UniAppRejection". Measured against the live
 * beforeSend on 2026-08-30, these seven produced byte-identical events:
 *
 *   uploadFile:fail statusCode:413        a listing photo the server refused
 *   getLocation:fail auth deny            a denied location permission
 *   chooseImage:fail cancel               someone dismissing the picker
 *   navigateTo:fail / reLaunch:fail       a logged-out deep link
 *   previewImage:fail / switchTab:fail
 *
 * The first is a broken publish flow. The rest are noise. Production issue
 * JAVASCRIPT-VUE-V had been collecting all of them, unresolved, for 24 days,
 * so the count could not be read as anything and a new upload failure would
 * have arrived as more events on a known-noisy issue rather than a new one.
 */
test('a uni-app rejection says which API rejected', async (t) => {
  const harness = await loadSentryHarness()
  t.after(() => harness.cleanup())
  const options = harness.getOptions()

  const typeOf = (errMsg) => options.beforeSend(
    { exception: { values: [{ type: 'Object', value: 'placeholder' }] }, breadcrumbs: [] },
    { originalException: { errMsg } },
  ).exception.values[0]

  const distinct = new Map()
  for (const errMsg of [
    'uploadFile:fail statusCode:413',
    'getLocation:fail auth deny',
    'chooseImage:fail cancel',
    'navigateTo:fail',
    'reLaunch:fail',
    'previewImage:fail',
    'switchTab:fail can not switch to no-tabBar page',
  ]) {
    const value = typeOf(errMsg)
    assert.equal(value.value, `Captured ${value.type}`, `${errMsg} broke the value convention`)
    assert.equal(distinct.has(value.type), false,
      `${errMsg} shares issue ${value.type} with ${distinct.get(value.type)}`)
    distinct.set(value.type, errMsg)
  }
  assert.equal(distinct.has('UniAppRejection.uploadFile'), true,
    'a refused photo upload must get its own Sentry issue')

  // Control. Without this the test above passes by handing every input its own
  // type, which is exactly how a marker reaches an issue title.
  const marker = 'CHATMARKER9f6aprivatemessage'
  const jwt = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJwIn0.signature-marker-12345'
  for (const errMsg of [
    `${marker} ${jwt}`,
    `${marker.toUpperCase()}:fail`,
    `${'a'.repeat(60)}:fail`,
    'uploadFile:ok',
    'Uploadfile:fail',
  ]) {
    assert.equal(typeOf(errMsg).type, 'UniAppRejection',
      `${errMsg.slice(0, 40)} was promoted into an issue title`)
  }

  // The detail after the API name is where paths, URLs and platform strings
  // live, so it never survives even when the API name does.
  const detailed = options.beforeSend(
    { exception: { values: [{ type: 'Object', value: 'placeholder' }] }, breadcrumbs: [] },
    { originalException: { errMsg: `uploadFile:fail ${marker} ${jwt}` } },
  )
  assert.equal(detailed.exception.values[0].type, 'UniAppRejection.uploadFile')
  const serialized = JSON.stringify(detailed)
  assert.equal(serialized.includes(marker), false)
  assert.equal(serialized.includes(jwt), false)
})

test('captureException never forwards provider messages or arbitrary context', async (t) => {
  const harness = await loadSentryHarness()
  t.after(() => harness.cleanup())
  const { mod, captures, breadcrumbs } = harness
  const marker = 'PRIVATE_CHAT_LISTING_APPEAL_MARKER_4d02'
  const jwt = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJwcml2YXRlLXVzZXIifQ.signature-marker-12345'

  mod.captureException({
    name: 'PostgrestError',
    code: '23505',
    message: marker,
    details: `${marker} ${jwt}`,
  }, {
    tags: { source: 'plaza.create', unsafe: marker, orphan_risk: 'true' },
    extra: { body: marker },
    level: 'warning',
  })

  const original = new TypeError(marker)
  original.stack = `TypeError: ${marker}\n    at submit (https://market.example/app.js?q=${marker}&lat=40.1106#${jwt})`
  mod.captureException(original, { tags: { source: 'chat.send' }, level: 'error' })
  mod.addBreadcrumb({
    category: 'plaza',
    message: marker,
    data: { body: marker, location: '40.1106,-88.2073', jwt },
  })

  assert.equal(captures.length, 2)
  assert.equal(captures[0].error.name, 'PostgrestError')
  assert.equal(captures[0].error.message, 'Captured PostgrestError (23505)')
  assert.deepEqual(captures[0].context, {
    tags: {
      source: 'plaza.create',
      error_name: 'PostgrestError',
      error_code: '23505',
      orphan_risk: 'true',
    },
    level: 'warning',
  })
  assert.equal(captures[1].error.name, 'TypeError')
  assert.match(captures[1].error.stack, /at https:\/\/market\.example\/app\.js$/)
  assert.deepEqual(breadcrumbs, [{
    category: 'plaza',
    message: 'event:plaza',
    level: 'info',
  }])

  const serialized = JSON.stringify({
    captures: captures.map(({ error, context }) => ({
      name: error.name,
      message: error.message,
      stack: error.stack,
      context,
    })),
    breadcrumbs,
  })
  for (const secret of [marker, jwt, '40.1106', '-88.2073']) {
    assert.equal(serialized.includes(secret), false, `capture path leaked ${secret}`)
  }
})

/*
 * D-74: the community search of the web page reads `posts` with the typed words in the address. These are the shapes in
 * which the Sentry SDK hands an address on: a span of a request (http.query and http.fragment beside the address), a
 * breadcrumb, and an error that names it.
 */
test('the words of a search stand in the address of its requests and in no report', async (t) => {
  const harness = await loadSentryHarness()
  t.after(() => harness.cleanup())
  const options = harness.getOptions()
  const query = '?select=id%2Ctitle&or=%28title.imatch.%22hammockword%7C%5B%E5%9B%BE%E5%9C%96%5D%22%29&profile.nickname=imatch.hammockword'
  const address = `https://api.example.com/rest/v1/posts${query}`
  const request = {
    description: `GET ${address}`, op: 'http.client',
    data: { url: address, type: 'fetch', 'http.method': 'GET', 'http.url': address, 'server.address': 'api.example.com', 'http.query': query, 'http.fragment': '#hammockword', 'http.response.status_code': 200 },
  }
  const crumb = () => ({ category: 'fetch', type: 'http', data: { method: 'GET', status_code: 400, url: address } })
  const reports = {
    span: options.beforeSendSpan(structuredClone(request)),
    transaction: options.beforeSendTransaction({
      type: 'transaction', transaction: 'plaza', spans: [structuredClone(request)], breadcrumbs: [crumb()], request: { url: address, query_string: query },
      contexts: { trace: { op: 'http.client', data: structuredClone(request.data) } },
    }),
    breadcrumb: options.beforeBreadcrumb(crumb()),
    error: options.beforeSend({
      message: address, request: { url: address, query_string: query }, breadcrumbs: [crumb()], extra: { address },
      exception: { values: [{ type: 'TypeError', value: `Failed to fetch (${address})` }] }, contexts: { trace: { data: structuredClone(request.data) } },
    }, {}),
  }
  harness.mod.captureException({ code: '2201B', message: `invalid regular expression: ${address}`, details: 'hammockword', hint: 'hammockword' }, { tags: { source: 'plaza.search_direct' }, level: 'warning' })
  harness.mod.captureException({ name: 'SearchTimeout' }, { tags: { source: 'plaza.search_direct' }, level: 'warning' })
  reports.captured = harness.captures.map(({ error, context }) => [error.name, error.message, error.stack, context])
  for (const [name, report] of Object.entries(reports)) assert.doesNotMatch(JSON.stringify(report), /hammock|imatch|%E5/i, name)

  // What is left says which request it was, and how it ended.
  assert.equal(reports.span.data['http.url'], 'https://api.example.com/rest/v1/posts')
  assert.equal(reports.span.data['http.response.status_code'], 200)
  assert.deepEqual(harness.captures.map(({ context }) => context.tags), [
    { source: 'plaza.search_direct', error_name: 'ProviderError', error_code: '2201B' },
    { source: 'plaza.search_direct', error_name: 'SearchTimeout' },
  ])
})

test('the time, the rows and the calls of a search are one transaction with nothing else in it', async (t) => {
  const harness = await loadSentryHarness()
  t.after(() => harness.cleanup())
  harness.mod.recordSearch('community', 1_798_000_000_000, 12, 3)
  assert.deepEqual(harness.spans, [
    { name: 'search community', op: 'search', startTime: 1_798_000_000_000, forceTransaction: true, attributes: { rows: 12, calls: 3 } },
  ])
  // The hook that every transaction passes leaves the numbers in.
  const sent = harness.getOptions().beforeSendTransaction({ transaction: 'search community', contexts: { trace: { op: 'search', data: { rows: 12, calls: 3 } } } })
  assert.deepEqual(sent.contexts.trace.data, { rows: 12, calls: 3 })
  // Measuring never stops a search.
  globalThis.__SENTRY_STUB__.startInactiveSpan = () => { throw new Error('not started') }
  assert.doesNotThrow(() => harness.mod.recordSearch('market', 1, 0, 1))
})

test('empty provider codes retain a safe HTTP status without revealing the provider body', async () => {
  const harness = await loadSentryHarness()
  try {
    harness.mod.captureException({code:'',status:503,message:'PRIVATE_PROVIDER_BODY',details:'private token and account'}, {tags:{source:'loadMyFavorites'}})
    harness.mod.captureException({code:'',status:0,message:'PRIVATE_NETWORK_URL'}, {tags:{source:'fetchProfile-signed_in'}})
    assert.deepEqual(harness.captures.map(c=>c.context.tags.error_code),['503','0'])
    assert.ok(!JSON.stringify(harness.captures).includes('PRIVATE'))
  } finally { harness.cleanup() }
})
