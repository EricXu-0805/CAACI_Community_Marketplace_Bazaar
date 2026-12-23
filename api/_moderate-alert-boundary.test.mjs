// Leading underscore prevents Vercel from treating this test as an API Function.
import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { readFile } from 'node:fs/promises'
import { inlineSharedApiImports } from './_test-module-loader.mjs'

/*
 * /api/moderate fails closed: when the content check cannot run, the member's
 * write is refused, and nobody on the team is watching when that happens. Each
 * such answer therefore raises one alert. These hold what an alert may carry (a
 * status or a reason, never what the member wrote), that all of them share the
 * title Sentry groups on, and that waiting for the alert does not keep the
 * answer past the 3.5 s the client allows before it asks a second time.
 */

const API_ROOT = new URL('./', import.meta.url)
const USER_ID = '11111111-1111-4111-8111-111111111111'
const SENTRY_HOST = 'sentry.example.test'
const MEMBER_EMAIL = 'member@example.test'
const MEMBER_TEXT = `desk lamp, write to ${MEMBER_EMAIL}`
const MEMBER_TOKEN = 'member-access-token'
const PROVIDER_KEY = 'provider-test-key'
const SERVICE_KEY = 'service-test-key'
const UPSTREAM_DETAIL = 'upstream detail for project@example.test'
const ENV_KEYS = [
  'SUPABASE_URL', 'VITE_SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY',
  'SUPABASE_SECRET_KEY', 'SUPABASE_PUBLISHABLE_KEY', 'VITE_SUPABASE_PUBLISHABLE_KEY',
  'SUPABASE_ANON_KEY', 'VITE_SUPABASE_ANON_KEY', 'OPENAI_API_KEY',
  'SENTRY_DSN', 'VITE_SENTRY_DSN', 'VERCEL_ENV', 'VERCEL_GIT_COMMIT_SHA',
]
const originalEnv = new Map(ENV_KEYS.map(key => [key, process.env[key]]))
const originalFetch = globalThis.fetch
const originalConsoleError = console.error
// The real clock, kept for bounded waits in the tests that mock the handler's.
const realSetTimeout = setTimeout
const realClearTimeout = clearTimeout
let importNonce = 0

afterEach(() => {
  for (const key of ENV_KEYS) {
    const value = originalEnv.get(key)
    if (value == null) delete process.env[key]
    else process.env[key] = value
  }
  globalThis.fetch = originalFetch
  console.error = originalConsoleError
})

async function loadModerate() {
  for (const key of ENV_KEYS) delete process.env[key]
  Object.assign(process.env, {
    SUPABASE_URL: 'https://supabase.test',
    SUPABASE_SERVICE_ROLE_KEY: SERVICE_KEY,
    SUPABASE_ANON_KEY: 'anon-test-key',
    OPENAI_API_KEY: PROVIDER_KEY,
    SENTRY_DSN: `https://key@${SENTRY_HOST}/1`,
  })
  const source = await readFile(new URL('moderate.js', API_ROOT), 'utf8')
  const encoded = Buffer.from(inlineSharedApiImports(source)).toString('base64')
  return (await import(`data:text/javascript;base64,${encoded}#moderate-alert-${importNonce++}`)).default
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function urlOf(input) {
  return new URL(input instanceof Request ? input.url : String(input))
}

function moderationRequest() {
  return new Request('https://app.test/api/moderate', {
    method: 'POST',
    headers: { Authorization: `Bearer ${MEMBER_TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: MEMBER_TEXT }),
  })
}

const CLEAN_VERDICT = { results: [{ flagged: false, categories: {} }] }
const NOT_AN_AD = { choices: [{ message: { content: JSON.stringify({ ad: false, kind: 'none', confidence: 0.9 }) } }] }

// Scripts the counter, the provider and Sentry, and records what Sentry is
// sent. Any other call throws, so an alert cannot hide an unexpected request.
function stubUpstreams({
  counter = () => json(true),
  provider = () => json(CLEAN_VERDICT),
  sentry = () => json({}),
} = {}) {
  const alerts = []
  const requested = []
  globalThis.fetch = async (input, init = {}) => {
    const url = urlOf(input)
    requested.push(url)
    if (url.hostname === SENTRY_HOST) {
      alerts.push({ sent: String(init.body), body: JSON.parse(String(init.body)) })
      return sentry(init)
    }
    if (url.pathname === '/auth/v1/user') return json({ id: USER_ID })
    if (url.pathname.endsWith('/rpc/edge_rate_hit')) return counter(init)
    if (url.pathname === '/v1/moderations') return provider(init)
    if (url.pathname === '/v1/chat/completions') return json(NOT_AN_AD)
    throw new Error(`unexpected fetch ${url}`)
  }
  return { alerts, requested }
}

// Sentry groups on the title: the first alert seen sets it and every later one
// has to match, whatever went wrong and with whatever status.
let sharedTitle
function assertAlert(alerts, extra) {
  assert.equal(alerts.length, 1, 'the outage must raise exactly one alert')
  const [{ sent, body }] = alerts
  assert.equal(body.logger, 'api/moderate')
  assert.equal(body.level, 'error')
  assert.deepEqual(body.extra, extra)
  assert.ok(body.message, 'an alert needs a title to be grouped on')
  sharedTitle ??= body.message
  assert.equal(body.message, sharedTitle, 'every outage is reported under one title')
  for (const text of [MEMBER_TEXT, MEMBER_EMAIL, MEMBER_TOKEN, PROVIDER_KEY, SERVICE_KEY, UPSTREAM_DETAIL]) {
    assert.equal(sent.includes(text), false, 'an alert carries a status or a reason and nothing else')
  }
}

const OUTAGES = [
  {
    name: 'the provider answers with an error status',
    stubs: { provider: () => new Response(UPSTREAM_DETAIL, { status: 500 }) },
    status: 502,
    error: 'moderation_unavailable',
    extra: { reason: 'upstream_status', status: 500 },
  },
  {
    name: 'the provider answers with a verdict that cannot be read',
    stubs: { provider: () => json({ results: [{ note: UPSTREAM_DETAIL }] }) },
    status: 502,
    error: 'moderation_unavailable',
    extra: { reason: 'upstream_malformed' },
  },
  {
    name: 'the provider cannot be reached',
    stubs: { provider: () => { throw new TypeError('fetch failed') } },
    status: 503,
    error: 'moderation_unavailable',
    extra: { reason: 'upstream_network' },
  },
  {
    name: 'the rate-limit counter is unavailable',
    stubs: { counter: () => json({ message: UPSTREAM_DETAIL }, 503) },
    status: 503,
    error: 'rate_limit_unavailable',
    extra: { reason: 'rate_limit_unavailable' },
  },
]

for (const outage of OUTAGES) {
  test(`one alert when ${outage.name}`, async () => {
    console.error = () => {}
    const { alerts } = stubUpstreams(outage.stubs)
    const handler = await loadModerate()
    const response = await handler(moderationRequest())

    assert.equal(response.status, outage.status)
    assert.deepEqual(await response.json(), { error: outage.error })
    assertAlert(alerts, outage.extra)
  })
}

test('a verdict and a member over the limit raise no alert', async () => {
  for (const [stubs, status] of [[{}, 200], [{ counter: () => json(false) }, 429]]) {
    const { alerts } = stubUpstreams(stubs)
    const handler = await loadModerate()
    const response = await handler(moderationRequest())

    assert.equal(response.status, status)
    assert.equal(alerts.length, 0)
  }
})

/*
 * The timing cases run the handler on a mocked clock, so "2.4 s in" and "by
 * 3 s" are exact instants of that clock instead of measurements. Each step
 * waits for the upstream call it expects before the clock moves again.
 */
function signal() {
  let fire
  const fired = new Promise(resolve => { fire = resolve })
  return { fire, fired }
}

// A bounded wait for one named event, on the real clock.
async function seen(promise, label) {
  let timer
  try {
    return await Promise.race([
      promise,
      new Promise((_, reject) => {
        timer = realSetTimeout(() => reject(new Error(`timed out waiting for ${label}`)), 5_000)
      }),
    ])
  } finally {
    realClearTimeout(timer)
  }
}

// Lets everything already runnable run, so "not answered yet" means the
// handler is waiting on the clock or on an upstream and not on this test.
const turn = () => new Promise(resolve => setImmediate(resolve))

// Never answers on its own; only the caller's abort ends it.
function hang(init) {
  return new Promise((_, reject) => {
    init.signal.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')), { once: true })
  })
}

// Starts one request on a mocked clock and notes when it is answered, in
// milliseconds of that clock since the request began.
async function startOnMockedClock(t, stubs) {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'] })
  console.error = () => {}
  const run = { ...stubUpstreams(stubs), answeredAfter: null }
  const handler = await loadModerate()
  const began = Date.now()
  run.answer = handler(moderationRequest()).then(response => {
    run.answeredAfter = Date.now() - began
    return response
  })
  return run
}

test('the answer waits for the alert to be delivered and leaves as soon as it is', async t => {
  const alertSent = signal()
  let deliver
  const run = await startOnMockedClock(t, {
    provider: () => new Response(UPSTREAM_DETAIL, { status: 500 }),
    sentry: () => { alertSent.fire(); return new Promise(resolve => { deliver = resolve }) },
  })

  await seen(alertSent.fired, 'the alert')
  await turn()
  assert.equal(run.answeredAfter, null, 'the answer must not leave before the alert')
  deliver(json({}))
  await seen(run.answer, 'the answer')

  assert.equal(run.answeredAfter, 0, 'a delivered alert is not waited on any further')
  assertAlert(run.alerts, { reason: 'upstream_status', status: 500 })
})

test('a provider error 2.4 s in is answered by 3 s while the alert is still in flight', async t => {
  const providerAsked = signal()
  const alertSent = signal()
  let answerProvider
  const run = await startOnMockedClock(t, {
    provider: () => { providerAsked.fire(); return new Promise(resolve => { answerProvider = resolve }) },
    sentry: init => { alertSent.fire(); return hang(init) },
  })

  await seen(providerAsked.fired, 'the provider call')
  t.mock.timers.tick(2_400)
  answerProvider(new Response(UPSTREAM_DETAIL, { status: 503 }))
  await seen(alertSent.fired, 'the alert')
  t.mock.timers.tick(599)
  await turn()
  assert.equal(run.answeredAfter, null, 'while time remains the answer waits for the alert')
  t.mock.timers.tick(1)
  const response = await seen(run.answer, 'the answer')

  assert.equal(run.answeredAfter, 3_000)
  assert.equal(response.status, 502)
  assert.deepEqual(await response.json(), { error: 'moderation_unavailable' })
  // The alert's own deadline passes later; it must not be sent a second time.
  t.mock.timers.tick(2_000)
  await turn()
  assertAlert(run.alerts, { reason: 'upstream_status', status: 503 })
})

test('a provider that never answers is given up on and answered by 3 s', async t => {
  const providerAsked = signal()
  const alertSent = signal()
  const run = await startOnMockedClock(t, {
    provider: init => { providerAsked.fire(); return hang(init) },
    sentry: init => { alertSent.fire(); return hang(init) },
  })

  await seen(providerAsked.fired, 'the provider call')
  t.mock.timers.tick(2_500)
  await seen(alertSent.fired, 'the alert')
  t.mock.timers.tick(499)
  await turn()
  assert.equal(run.answeredAfter, null, 'while time remains the answer waits for the alert')
  t.mock.timers.tick(1)
  const response = await seen(run.answer, 'the answer')

  assert.equal(run.answeredAfter, 3_000)
  assert.equal(response.status, 503)
  assert.deepEqual(await response.json(), { error: 'moderation_unavailable' })
  t.mock.timers.tick(2_000)
  await turn()
  assertAlert(run.alerts, { reason: 'upstream_timeout' })
})

test('with the 3 s already spent the alert is sent and the answer does not wait for it', async t => {
  const counterAsked = signal()
  const providerAsked = signal()
  let answerCounter
  const run = await startOnMockedClock(t, {
    counter: () => { counterAsked.fire(); return new Promise(resolve => { answerCounter = resolve }) },
    provider: init => { providerAsked.fire(); return hang(init) },
    sentry: hang,
  })

  await seen(counterAsked.fired, 'the counter call')
  t.mock.timers.tick(600)
  answerCounter(json(true))
  await seen(providerAsked.fired, 'the provider call')
  t.mock.timers.tick(2_500)
  const response = await seen(run.answer, 'the answer')

  assert.equal(run.answeredAfter, 3_100)
  assert.equal(response.status, 503)
  assertAlert(run.alerts, { reason: 'upstream_timeout' })
})

test('a counter that never answers is reported before its late answer goes out', async t => {
  const counterAsked = signal()
  const alertSent = signal()
  let deliver
  const run = await startOnMockedClock(t, {
    counter: init => { counterAsked.fire(); return hang(init) },
    sentry: () => { alertSent.fire(); return new Promise(resolve => { deliver = resolve }) },
  })

  await seen(counterAsked.fired, 'the counter call')
  t.mock.timers.tick(5_000)
  await seen(alertSent.fired, 'the alert')
  await turn()
  assert.equal(run.answeredAfter, null, 'the client has stopped waiting, so the alert is seen through')
  deliver(json({}))
  const response = await seen(run.answer, 'the answer')

  assert.equal(response.status, 503)
  assert.deepEqual(await response.json(), { error: 'rate_limit_unavailable' })
  assertAlert(run.alerts, { reason: 'rate_limit_unavailable' })
  assert.equal(run.requested.some(url => url.hostname === 'api.openai.com'), false)
})
