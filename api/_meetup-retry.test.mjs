// Leading underscore keeps this test outside the API route inventory.
import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { readFile } from 'node:fs/promises'
import { inlineSharedApiImports } from './_test-module-loader.mjs'

const USER = '11111111-1111-4111-8111-111111111111'
const RECIPIENT = '22222222-2222-4222-8222-222222222222'
const MEETUP = '33333333-3333-4333-8333-333333333333'
const NOTICE = '44444444-4444-4444-8444-444444444444'
const CONVERSATION = '55555555-5555-4555-8555-555555555555'
const CLAIM = '66666666-6666-4666-8666-666666666666'
const envKeys = [
  'SUPABASE_URL', 'VITE_SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY',
  'SUPABASE_SECRET_KEY', 'SUPABASE_PUBLISHABLE_KEY', 'VITE_SUPABASE_PUBLISHABLE_KEY',
  'SUPABASE_ANON_KEY', 'VITE_SUPABASE_ANON_KEY', 'RESEND_API_KEY',
  'DIGEST_TEST_EMAIL', 'DIGEST_LIVE', 'MEETUP_LIVE', 'MEETUP_APP_URL',
  'DIGEST_APP_URL', 'DEPLOYMENT_APP_ORIGIN', 'VERCEL_ENV', 'VERCEL_URL',
]
const originalEnv = new Map(envKeys.map(key => [key, process.env[key]]))
const originalFetch = globalThis.fetch
const originalNow = Date.now
const originalError = console.error
let nonce = 0

afterEach(() => {
  for (const [key, value] of originalEnv) {
    if (value === undefined) delete process.env[key]
    else process.env[key] = value
  }
  globalThis.fetch = originalFetch
  Date.now = originalNow
  console.error = originalError
  delete globalThis.__meetupReports
})

function json(body, status = 200, headers = {}) {
  return new Response(JSON.stringify(body), { status, headers })
}

function signal() {
  let resolve
  const promise = new Promise(done => { resolve = done })
  return { promise, resolve }
}

async function harness(outcomes, {
  realClock = false, completeCount = 1, requeueError = null, requeueCount = 1,
  attemptRows, attemptStatus = 200, meetupStatus = 200, beginCount = 1, testEmail = '',
} = {}) {
  for (const key of envKeys) delete process.env[key]
  Object.assign(process.env, {
    SUPABASE_URL: 'https://supabase.test',
    SUPABASE_SERVICE_ROLE_KEY: 'service-fixture',
    SUPABASE_ANON_KEY: 'anon-fixture',
    RESEND_API_KEY: 'resend-fixture',
    MEETUP_LIVE: 'true',
    MEETUP_APP_URL: 'https://app.test',
  })
  if (testEmail) process.env.DIGEST_TEST_EMAIL = testEmail
  let now = 0
  if (!realClock) Date.now = () => now
  const state = { kind: null, key: null, active: false, attempted: false, sent: false }
  const calls = []
  const sends = []
  const reports = []
  const started = signal()
  globalThis.__meetupReports = reports
  console.error = () => {}
  globalThis.fetch = async (input, init = {}) => {
    const url = new URL(String(input))
    const body = init.body ? JSON.parse(init.body) : null
    const fn = url.pathname.split('/').at(-1)
    if (url.hostname === 'api.resend.com') {
      const outcome = outcomes[sends.length]
      sends.push({ body, key: init.headers['Idempotency-Key'], at: Date.now(), signal: init.signal })
      started.resolve()
      assert.ok(outcome, 'every provider attempt has an outcome')
      now += outcome.elapsed || 0
      if (outcome.wait) await outcome.wait
      if (outcome.stall) {
        return new Promise((_, reject) => {
          init.signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')), { once: true })
        })
      }
      if (outcome.error) throw outcome.error
      const headers = {}
      const retryAfter = Object.hasOwn(outcome, 'retryAfter') ? outcome.retryAfter : '0'
      if (outcome.status === 429 && retryAfter !== null) headers['Retry-After'] = retryAfter
      return json({ id: 'mail-fixture' }, outcome.status, headers)
    }
    calls.push({ fn, body, headers: init.headers, select: url.searchParams.get('select') })
    if (fn === 'user') return json({ id: USER })
    if (fn === 'get_my_profile') return json({ id: USER, suspension_level: 0 })
    if (fn === 'edge_rate_hit') return json(true)
    if (fn === 'meetups') return json([{
      id: MEETUP, conversation_id: CONVERSATION, item_id: null,
      from_user: USER, to_user: RECIPIENT, status: 'pending',
      spot: 'Library', note: 'Front door', meet_at: '2027-01-02T18:00:00Z',
    }], meetupStatus)
    if (fn === 'resolve_meetup_email_notification') return json([{
      notification_id: NOTICE, source_event_key: `meetup:${MEETUP}:pending`,
      emailed_at: state.sent ? '2026-12-23T00:00:00Z' : null,
    }])
    if (fn === 'blocks' || fn === 'user_email_prefs') return json([])
    if (fn === 'notifications') return json(attemptRows === undefined ? [{
      email_provider_attempted_at: state.attempted ? '2026-12-24T00:00:00Z' : null,
    }] : attemptRows, attemptStatus)
    if (fn === 'profiles') return json([
      { id: USER, nickname: 'Sender' },
      { id: RECIPIENT, email: 'recipient@example.test', nickname: 'Recipient' },
    ])
    if (fn === 'claim_notification_email_delivery') {
      if (state.active || state.sent || (state.kind && state.kind !== body.delivery_kind_in)) return json([])
      Object.assign(state, {
        active: true, kind: body.delivery_kind_in,
        key: `${body.delivery_kind_in}/${NOTICE}`,
      })
      return json([{ delivery_key: state.key, claim_token: CLAIM, notification_ids: [NOTICE] }])
    }
    if (fn === 'begin_notification_email_delivery') {
      if (beginCount === 1) state.attempted = true
      return json(beginCount)
    }
    if (fn === 'complete_notification_email_delivery') {
      state.sent = completeCount === 1
      return json(completeCount)
    }
    if (fn === 'release_notification_email_delivery') {
      state.active = false
      if (!state.attempted) Object.assign(state, { kind: null, key: null })
      return json(1)
    }
    if (fn === 'requeue_notification_email_delivery') {
      if (requeueError) throw requeueError
      if (requeueCount === 1) Object.assign(state, { active: false, kind: null, key: null, attempted: false })
      return json(requeueCount)
    }
    throw new Error(`unexpected fixture request: ${fn}`)
  }
  let source = await readFile(new URL('./meetup-notify.js', import.meta.url), 'utf8')
  source = source.replace(
    /import \{ reportToSentry \} from '\.\/_sentry-report\.js'/,
    'const reportToSentry = async (...args) => globalThis.__meetupReports.push(args)',
  )
  const encoded = Buffer.from(inlineSharedApiImports(source)).toString('base64')
  const handler = (await import(`data:text/javascript;base64,${encoded}#retry-${nonce++}`)).default
  return {
    state, calls, sends, reports, started,
    invoke: () => handler(new Request('https://app.test/api/meetup-notify', {
      method: 'POST',
      headers: { Authorization: 'Bearer fixture', 'Content-Type': 'application/json' },
      body: JSON.stringify({ meetup_id: MEETUP }),
    })),
  }
}

const timeout = () => Object.assign(new Error('upstream_timeout'), { name: 'TimeoutError' })
const resets = h => h.calls.filter(c => c.fn === 'requeue_notification_email_delivery')

test('429 followed by acceptance completes one claimed email', async () => {
  const h = await harness([{ status: 429 }, { status: 200 }])
  assert.deepEqual(await (await h.invoke()).json(), { sent: true, mode: 'live' })
  assert.equal(h.sends.length, 2)
  assert.deepEqual(h.sends.map(s => s.key), [`immediate/${NOTICE}`, `immediate/${NOTICE}`])
  assert.deepEqual(h.sends[0].body, h.sends[1].body)
  assert.equal(h.state.sent, true)
  assert.equal(resets(h).length, 0)
  assert.equal(h.reports.length, 0)
})

test('two explicit 429 responses return the delivery to the public pool', async () => {
  const h = await harness([{ status: 429 }, { status: 429 }])
  assert.equal((await h.invoke()).status, 500)
  assert.equal(h.sends.length, 2)
  assert.equal(resets(h).length, 1)
  assert.equal(h.state.kind, null)
  assert.equal(h.state.attempted, false)
  assert.equal(h.reports.length, 1)
  assert.deepEqual(h.reports[0][2], { code: 'resend_429', outcome: 'requeued' })
})

test('a rejected requeue has a distinct operations code', async () => {
  const h = await harness([{ status: 429 }, { status: 429 }], {
    requeueError: new TypeError('fixture requeue failure'),
  })
  assert.equal((await h.invoke()).status, 500)
  assert.equal(h.sends.length, 2)
  assert.equal(resets(h).length, 1)
  assert.equal(h.calls.some(call => call.fn === 'release_notification_email_delivery'), false)
  assert.equal(h.state.kind, 'immediate')
  assert.equal(h.state.attempted, true)
  assert.equal(h.state.sent, false)
  assert.deepEqual(h.reports, [[
    'api/meetup-notify', 'meetup notification: delivery failed', { code: 'requeue_failed', outcome: 'unknown' },
  ]])
})

test('a committed requeue with a lost response reports unknown ownership', async () => {
  const h = await harness([{ status: 429 }, { status: 429 }])
  const fetch = globalThis.fetch
  globalThis.fetch = async (...args) => {
    const response = await fetch(...args)
    if (String(args[0]).endsWith('/requeue_notification_email_delivery')) throw timeout()
    return response
  }
  assert.equal((await h.invoke()).status, 500)
  assert.equal(h.sends.length, 2)
  assert.equal(resets(h).length, 1)
  assert.equal(h.state.kind, null)
  assert.equal(h.state.attempted, false)
  assert.equal(h.calls.some(call => call.fn === 'release_notification_email_delivery'), false)
  assert.deepEqual(h.reports, [[
    'api/meetup-notify', 'meetup notification: delivery failed',
    { code: 'requeue_failed', outcome: 'unknown' },
  ]])
})

test('a zero requeue result retains the provider failure code', async () => {
  const h = await harness([{ status: 429 }, { status: 429 }], { requeueCount: 0 })
  assert.equal((await h.invoke()).status, 500)
  assert.equal(h.sends.length, 2)
  assert.equal(resets(h).length, 1)
  assert.equal(h.calls.some(call => call.fn === 'release_notification_email_delivery'), false)
  assert.deepEqual(h.reports, [[
    'api/meetup-notify', 'meetup notification: delivery failed', { code: 'resend_429', outcome: 'immediate' },
  ]])
})

for (const [label, outcomes, count, pooled, code] of [
  ['two transport timeouts', [{ error: timeout(), elapsed: 1000 }, { error: timeout(), elapsed: 1000 }], 2, false, 'upstream_timeout'],
  ['transport timeout then 429', [{ error: timeout(), elapsed: 1000 }, { status: 429 }], 2, false, 'resend_429'],
  ['500 then 429', [{ status: 500 }, { status: 429 }], 2, false, 'resend_429'],
  ['429 then 500', [{ status: 429 }, { status: 500 }], 2, false, 'resend_500'],
  ['400', [{ status: 400 }], 1, true, 'resend_400'],
  ['408', [{ status: 408 }], 1, false, 'resend_408'],
  ['409', [{ status: 409 }], 1, false, 'resend_409'],
  ['broken connection', [{ error: new TypeError('fixture transport failure') }], 1, false, 'TypeError'],
]) {
  test(`${label} preserves the delivery decision and reports once`, async () => {
    const h = await harness(outcomes)
    assert.equal((await h.invoke()).status, 500)
    assert.equal(h.sends.length, count)
    assert.equal(resets(h).length, pooled ? 1 : 0)
    assert.equal(h.state.kind, pooled ? null : 'immediate')
    assert.equal(h.state.sent, false)
    assert.equal(h.reports.length, 1)
    assert.deepEqual(h.reports[0][2], { code, outcome: pooled ? 'requeued' : 'immediate' })
    assert.equal(JSON.stringify(h.reports).includes(RECIPIENT), false)
    assert.equal(JSON.stringify(h.reports).includes(CONVERSATION), false)
    assert.equal(JSON.stringify(h.reports).includes('recipient@example.test'), false)
    assert.equal(JSON.stringify(h.reports).includes('Front door'), false)
  })
}

test('failure reporting uses one title across provider outcomes', async () => {
  const titles = []
  for (const status of [400, 408, 409, 429, 500]) {
    const h = await harness([{ status }, { status }])
    await h.invoke()
    assert.equal(h.reports.length, 1)
    titles.push(h.reports[0][1])
  }
  assert.equal(new Set(titles).size, 1)
})

test('500 followed by acceptance completes with the same provider key', async () => {
  const h = await harness([{ status: 500 }, { status: 200 }])
  assert.equal((await h.invoke()).status, 200)
  assert.equal(h.state.sent, true)
  assert.equal(h.sends.length, 2)
  assert.equal(h.sends[0].key, h.sends[1].key)
  assert.equal(h.reports.length, 0)
})

test('accepted retry retains immediate ownership when completion is unavailable', async () => {
  const h = await harness([{ status: 429 }, { status: 200 }], { completeCount: 0 })
  assert.equal((await h.invoke()).status, 500)
  assert.equal(h.sends.length, 2)
  assert.equal(resets(h).length, 0)
  assert.equal(h.state.kind, 'immediate')
  assert.equal(h.reports.length, 1)
  assert.deepEqual(h.reports[0][2], { code: 'delivery_acknowledgement_rejected', outcome: 'immediate' })
})

for (const [elapsed, count] of [[6000, 2], [6001, 1]]) {
  test(`retry budget after ${elapsed} milliseconds allows ${count} attempts`, async () => {
    const h = await harness([{ status: 429, elapsed }, { status: 200 }])
    assert.equal((await h.invoke()).status, count === 2 ? 200 : 500)
    assert.equal(h.sends.length, count)
  })
}

test('the second send uses only the remaining deadline', { timeout: 2000 }, async t => {
  const h = await harness([{ status: 429, elapsed: 3000 }, { stall: true }])
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const second = signal()
  const fetch = globalThis.fetch
  globalThis.fetch = (...args) => {
    const result = fetch(...args)
    if (h.sends.length === 2) second.resolve()
    return result
  }
  const response = h.invoke()
  await Promise.race([second.promise, response])
  assert.equal(h.sends.length, 2)
  t.mock.timers.tick(4999)
  assert.equal(h.sends[1].signal.aborted, false)
  t.mock.timers.tick(1)
  assert.equal((await response).status, 500)
  assert.equal(h.sends[1].signal.aborted, true)
  assert.equal(resets(h).length, 0)
  assert.equal(h.reports.length, 1)
})

test('a full first-send timeout exhausts the shared budget', { timeout: 2000 }, async t => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 0 })
  const h = await harness([{ stall: true }], { realClock: true })
  const response = h.invoke()
  await h.started.promise
  t.mock.timers.tick(8000)
  assert.equal((await response).status, 500)
  assert.equal(h.sends.length, 1)
  assert.equal(h.reports.length, 1)
  assert.equal(resets(h).length, 0)
})

test('concurrent route requests send only the claimed email', { timeout: 2000 }, async () => {
  const release = signal()
  const h = await harness([{ status: 200, wait: release.promise }])
  const first = h.invoke()
  await Promise.race([h.started.promise, first])
  assert.equal(h.sends.length, 1)
  const second = await h.invoke()
  assert.deepEqual(await second.json(), { skipped: 'delivery_in_progress' })
  release.resolve()
  assert.equal((await first).status, 200)
  assert.equal(h.sends.length, 1)
})

test('an interleaved earlier send prevents a delayed claim from requeueing', { timeout: 2000 }, async () => {
  const h = await harness([{ status: 500 }, { status: 500 }, { status: 429 }, { status: 429 }])
  const delayed = signal()
  const resume = signal()
  const fetch = globalThis.fetch
  let claims = 0
  globalThis.fetch = async (...args) => {
    if (String(args[0]).endsWith('/claim_notification_email_delivery') && ++claims === 1) {
      delayed.resolve()
      await resume.promise
    }
    return fetch(...args)
  }
  // B's claim is delayed; on the old route B has already read empty history.
  const requestB = h.invoke()
  await delayed.promise
  assert.equal(h.state.active, false)
  const requestA = await h.invoke()
  resume.resolve()
  assert.equal(requestA.status, 500)
  assert.equal((await requestB).status, 500)
  assert.equal(h.sends.length, 4)
  assert.equal(new Set(h.sends.map(send => send.key)).size, 1)
  assert.equal(resets(h).length, 0)
  assert.equal(h.state.kind, 'immediate')
  assert.equal(h.state.attempted, true)
  assert.equal(h.state.active, false)
  assert.deepEqual(h.reports.map(report => report[2]), [
    { code: 'resend_500', outcome: 'immediate' },
    { code: 'resend_429', outcome: 'immediate' },
  ])
})

for (const [label, first, completeCount] of [
  ['an earlier ambiguous delivery', [{ status: 500 }, { status: 500 }], 1],
  ['an earlier unacknowledged delivery', [{ status: 200 }], 0],
]) {
  test(`${label} retains immediate ownership on a later refusal`, async () => {
    const h = await harness([...first, { status: 429 }, { status: 429 }], { completeCount })
    assert.equal((await h.invoke()).status, 500)
    assert.equal((await h.invoke()).status, 500)
    assert.equal(resets(h).length, 0)
    assert.equal(h.state.kind, 'immediate')
    assert.equal(h.state.attempted, true)
    assert.deepEqual(h.reports.at(-1)[2], { code: 'resend_429', outcome: 'immediate' })
  })
}

test('unavailable delivery history retains immediate ownership', async () => {
  for (const options of [
    { attemptRows: [] }, { attemptRows: [{}] }, { attemptRows: null },
    { attemptRows: [{ email_provider_attempted_at: '2026-12-24T00:00:00Z' }] },
    { attemptStatus: 503 },
  ]) {
    const h = await harness([{ status: 429 }, { status: 429 }], options)
    assert.equal((await h.invoke()).status, 500)
    assert.equal(resets(h).length, 0)
    assert.equal(h.state.kind, 'immediate')
    assert.deepEqual(h.reports[0][2], { code: 'resend_429', outcome: 'immediate' })
  }
})

test('delivery history is read after the claim and before begin with the service identity', async () => {
  const h = await harness([{ status: 200 }])
  assert.equal((await h.invoke()).status, 200)
  const index = h.calls.findIndex(call => call.fn === 'notifications')
  const claim = h.calls.findIndex(call => call.fn === 'claim_notification_email_delivery')
  const begin = h.calls.findIndex(call => call.fn === 'begin_notification_email_delivery')
  assert.ok(claim >= 0 && index > claim && index < begin)
  assert.equal(h.calls[index].select, 'email_provider_attempted_at')
  assert.equal(h.calls[index].headers.apikey, 'service-fixture')
  assert.equal(h.calls[index].headers.Authorization, 'Bearer service-fixture')
})

test('an unreadable meetup reports a fixed unattempted outcome', async () => {
  const h = await harness([], { meetupStatus: 503 })
  assert.equal((await h.invoke()).status, 500)
  assert.equal(h.sends.length, 0)
  assert.equal(h.calls.some(call => call.fn === 'claim_notification_email_delivery'), false)
  assert.deepEqual(h.reports, [[
    'api/meetup-notify', 'meetup notification: delivery failed',
    { code: 'supabase_read_failed', outcome: 'not_attempted' },
  ]])
})

test('a failure before claiming reports only this request as not attempted', async () => {
  const h = await harness([{ status: 500 }, { status: 500 }])
  assert.equal((await h.invoke()).status, 500)
  const fetch = globalThis.fetch
  globalThis.fetch = (...args) => new URL(String(args[0])).pathname.endsWith('/meetups')
    ? Promise.resolve(json([], 503))
    : fetch(...args)
  assert.equal((await h.invoke()).status, 500)
  assert.equal(h.sends.length, 2)
  assert.equal(h.calls.filter(call => call.fn === 'claim_notification_email_delivery').length, 1)
  assert.equal(h.state.kind, 'immediate')
  assert.equal(h.state.attempted, true)
  assert.deepEqual(h.reports.at(-1)[2], { code: 'supabase_read_failed', outcome: 'not_attempted' })
})

test('a committed begin with a lost response retains an immediate outcome', async () => {
  const h = await harness([])
  const fetch = globalThis.fetch
  globalThis.fetch = async (...args) => {
    const response = await fetch(...args)
    if (String(args[0]).endsWith('/begin_notification_email_delivery')) throw timeout()
    return response
  }
  assert.equal((await h.invoke()).status, 500)
  assert.equal(h.sends.length, 0)
  assert.equal(h.state.kind, 'immediate')
  assert.equal(h.state.attempted, true)
  assert.equal(h.state.active, false)
  assert.deepEqual(h.reports, [[
    'api/meetup-notify', 'meetup notification: delivery failed',
    { code: 'upstream_timeout', outcome: 'immediate' },
  ]])
})

test('an unclear begin response retains an immediate outcome', async () => {
  for (const value of [null, '0', {}]) {
    const h = await harness([])
    const fetch = globalThis.fetch
    globalThis.fetch = async (...args) => {
      const response = await fetch(...args)
      return String(args[0]).endsWith('/begin_notification_email_delivery') ? json(value) : response
    }
    assert.equal((await h.invoke()).status, 500)
    assert.equal(h.sends.length, 0)
    assert.equal(h.state.kind, 'immediate')
    assert.equal(h.state.attempted, true)
    assert.deepEqual(h.reports[0][2], { code: 'delivery_claim_expired', outcome: 'immediate' })
  }
})

test('an expired delivery claim reports a fixed unattempted outcome', async () => {
  const h = await harness([], { beginCount: 0 })
  assert.equal((await h.invoke()).status, 500)
  assert.equal(h.sends.length, 0)
  assert.deepEqual(h.reports, [[
    'api/meetup-notify', 'meetup notification: delivery failed',
    { code: 'delivery_claim_expired', outcome: 'not_attempted' },
  ]])
})

test('an expired claim with earlier history retains an immediate outcome', async () => {
  const h = await harness([], { beginCount: 0 })
  Object.assign(h.state, { kind: 'immediate', key: `immediate/${NOTICE}`, attempted: true })
  assert.equal((await h.invoke()).status, 500)
  assert.equal(h.sends.length, 0)
  assert.equal(h.state.kind, 'immediate')
  assert.equal(h.state.attempted, true)
  assert.deepEqual(h.reports[0][2], { code: 'delivery_claim_expired', outcome: 'immediate' })
})

test('an expired claim with unreadable history retains an immediate outcome', async () => {
  const h = await harness([], { beginCount: 0, attemptStatus: 503 })
  assert.equal((await h.invoke()).status, 500)
  assert.equal(h.sends.length, 0)
  assert.equal(resets(h).length, 0)
  assert.deepEqual(h.reports[0][2], { code: 'delivery_claim_expired', outcome: 'immediate' })
})

test('synthetic test mail reports its own fixed outcome', async () => {
  const h = await harness([{ status: 403 }], { testEmail: 'test-sink@example.test' })
  assert.equal((await h.invoke()).status, 500)
  assert.equal(h.sends.length, 1)
  assert.deepEqual(h.sends[0].body.to, ['test-sink@example.test'])
  assert.equal(h.calls.some(call => call.fn === 'claim_notification_email_delivery'), false)
  assert.equal(h.state.kind, null)
  assert.deepEqual(h.reports, [[
    'api/meetup-notify', 'meetup notification: delivery failed',
    { code: 'resend_403', outcome: 'test_mail' },
  ]])
})

for (const [label, retryAfter, delay] of [
  ['a provider delay', '2', 2000],
  ['a provider date', 'Thu, 01 Jan 1970 00:00:03 GMT', 3000],
  ['the default delay', null, 1000],
  ['an unreadable provider delay', 'not-a-date', 1000],
]) {
  test(`a refused delivery honors ${label}`, async t => {
    t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 0 })
    const h = await harness([{ status: 429, retryAfter }, { status: 200 }], { realClock: true })
    const response = h.invoke()
    await h.started.promise
    await new Promise(setImmediate)
    assert.equal(h.sends.length, 1)
    t.mock.timers.tick(delay - 1)
    await new Promise(setImmediate)
    assert.equal(h.sends.length, 1)
    t.mock.timers.tick(1)
    assert.equal((await response).status, 200)
    assert.equal(h.sends.length, 2)
    assert.equal(h.sends[1].at, delay)
    assert.equal(h.sends[0].key, h.sends[1].key)
  })
}

for (const [elapsed, expectedSends] of [[5000, 2], [5001, 1]]) {
  test(`the retry delay preserves the remaining budget after ${elapsed} milliseconds`, async t => {
    t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 0 })
    const release = signal()
    const h = await harness([
      { status: 429, retryAfter: null, wait: release.promise }, { status: 200 },
    ], { realClock: true })
    const response = h.invoke()
    await h.started.promise
    t.mock.timers.tick(elapsed)
    release.resolve()
    await new Promise(setImmediate)
    t.mock.timers.tick(1000)
    assert.equal((await response).status, expectedSends === 2 ? 200 : 500)
    assert.equal(h.sends.length, expectedSends)
  })
}

test('a delayed retry stops when fewer than two seconds remain', async t => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 0 })
  const h = await harness([{ status: 429, retryAfter: null }, { status: 200 }], { realClock: true })
  const response = h.invoke()
  await h.started.promise
  await new Promise(setImmediate)
  t.mock.timers.tick(6500)
  assert.equal((await response).status, 500)
  assert.equal(h.sends.length, 1)
})
