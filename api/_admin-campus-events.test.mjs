// Leading underscore prevents Vercel from treating this test as an API Function.
import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { afterEach, test } from 'node:test'
import { inlineSharedApiImports } from './_test-module-loader.mjs'

/*
 * D-62: preview, import and refresh of one campus event at the Edge boundary.
 * PostgREST answers from supabase.test and the school from calendars.illinois.edu;
 * any other host fails the test, so no request leaves this process.
 */

const API_URL = new URL('./admin/index.js', import.meta.url)
const ENV_KEYS = ['SUPABASE_URL', 'VITE_SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_SECRET_KEY', 'SENTRY_DSN', 'VITE_SENTRY_DSN']
const originalEnv = new Map(ENV_KEYS.map(key => [key, process.env[key]]))
const originalFetch = globalThis.fetch
let importNonce = 0

const TOKEN = `iam_admin_${'a'.repeat(43)}`
const ADMIN_ID = '44444444-4444-4444-8444-444444444444'
const OTHER_ADMIN_ID = '66666666-6666-4666-8666-666666666666'
const EVENT_ID = '11111111-1111-4111-8111-111111111111'
const CALENDARS = [{ id: '3715', name_en: 'Synthetic calendar' }]
const ALLOWLIST_IMPORT = "import { CAMPUS_CALENDARS, parseCampusEventLink } from '../_community-events.js'"
const SCHOOL_URL = 'https://calendars.illinois.edu/icalGmail/3715/90000001.ics?hourOffset=0&timeZone=America%2FChicago'
const NINE = ['all_day', 'content_hash', 'ends_at', 'location', 'occurrence_count',
  'review_flag', 'source_updated_at', 'starts_at', 'title_en']
// What admin_token_authorization_v2 reports: the vocabulary from before P3.
const ROLE_CAPABILITIES = {
  operator: ['apply_ban', 'lift_suspension', 'decide_appeal', 'update_report_status', 'resolve_target_reports', 'takedown_content'],
  security_admin: ['revoke_admin_tokens', 'revoke_token'],
  owner: [
    'apply_ban', 'lift_suspension', 'decide_appeal', 'update_report_status', 'resolve_target_reports',
    'takedown_content', 'set_post_pinned', 'upsert_banner', 'delete_banner',
    'upload_banner', 'issue_token', 'revoke_admin_tokens', 'revoke_token',
  ],
}
const adminSource = await readFile(API_URL, 'utf8')
const CAMPUS_UA = 'Cornfield/1 (+https://www.illinimarket.com; ' + /const SUPPORT_EMAIL_FROM = '([^']+)'/.exec(adminSource)[1] + ')'
// The fixture's only event, moved three days ahead so that it has not ended.
const day = new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10).replaceAll('-', '')
const ICS = (await readFile(new URL('./__fixtures__/community-events/campus-sample.ics', import.meta.url), 'utf8'))
  .replaceAll('20261120T', day + 'T')
const PREVIEW = { action: 'preview_campus_event', link: 'https://calendars.illinois.edu/detail/3715?eventId=90000001' }
const REFRESH = { action: 'refresh_campus_event', event_id: EVENT_ID }
const PERSONAL = { bucket_in: 'admin:campus-fetch:' + ADMIN_ID, max_in: 20, window_secs_in: 3600 }
const SITE = { bucket_in: 'admin:campus-fetch:all', max_in: 60, window_secs_in: 3600 }

afterEach(() => {
  for (const key of ENV_KEYS) {
    const value = originalEnv.get(key)
    if (value == null) delete process.env[key]
    else process.env[key] = value
  }
  globalThis.fetch = originalFetch
  delete globalThis.campusTestClockShiftMs
})

// The allowlist is injected into the handler source, which the shared-module loader cannot reach.
async function loadHandler(calendars = CALENDARS) {
  for (const key of ENV_KEYS) delete process.env[key]
  Object.assign(process.env, { SUPABASE_URL: 'https://supabase.test', SUPABASE_SERVICE_ROLE_KEY: 'service-key' })
  const source = await readFile(API_URL, 'utf8')
  assert.equal(source.split(ALLOWLIST_IMPORT).length, 2, 'the allowlist import appears exactly once')
  const injected = source.replace(ALLOWLIST_IMPORT, "import { parseCampusEventLink } from '../_community-events.js'\n"
    + `const CAMPUS_CALENDARS = Object.freeze(${JSON.stringify(calendars)})`)
    .replaceAll('Date.now()', 'campusTestNow()')
    + '\nfunction campusTestNow() { return Date.now() + (globalThis.campusTestClockShiftMs ?? 0) }\n'
  const encoded = Buffer.from(inlineSharedApiImports(injected)).toString('base64')
  return (await import(`data:text/javascript;base64,${encoded}#admin-campus-${importNonce++}`)).default
}

const respond = (value, status = 200) => new Response(JSON.stringify(value), { status, headers: { 'Content-Type': 'application/json' } })
const calendar = (body = ICS, status = 200) => new Response(body, { status, headers: { 'content-type': 'text/calendar' } })
const APPLIED = { availability: 'visible', missing_checks: 0, rejected: false }

function backend({ role = 'owner', adminId = ADMIN_ID, rate = () => respond(true), existing = [], school = () => calendar(), rpc = {} } = {}) {
  const calls = []
  const functions = {
    import_campus_event: () => respond({ event_id: EVENT_ID, created: true }),
    begin_campus_event_refresh: () => respond('3715/90000001'),
    apply_campus_event_check: () => respond(APPLIED),
    ...rpc,
  }
  globalThis.fetch = async (input, init = {}) => {
    const href = input instanceof Request ? input.url : String(input)
    const url = new URL(href)
    const body = typeof init.body === 'string' ? JSON.parse(init.body) : null
    calls.push({ href, url, init, body })
    if (url.hostname === 'calendars.illinois.edu') return school(url, init)
    assert.equal(url.hostname, 'supabase.test', 'no other host is contacted')
    const name = url.pathname.replace(/^\/rest\/v1\/(rpc\/)?/, '')
    if (name === 'edge_rate_hit') return body.bucket_in.startsWith('admin:network:') ? respond(true) : rate(body)
    if (name === 'admin_token_authorization_v2') {
      return respond([{
        token_id: EVENT_ID, admin_id: adminId, admin_name: 'Admin', admin_email: 'admin@example.com', role,
        expires_at: null, server_now: '2026-11-20T00:00:00Z', capabilities: ROLE_CAPABILITIES[role],
      }])
    }
    if (name === 'community_events') return respond(existing)
    if (functions[name]) return functions[name](body)
    throw new Error(`unexpected call ${url.pathname}`)
  }
  const fromSchool = () => calls.filter(call => call.url.hostname === 'calendars.illinois.edu')
  // Everything after the per-network limit and the token check.
  const business = () => calls.filter(call => call.url.hostname === 'supabase.test'
    && !(call.url.pathname === '/rest/v1/rpc/edge_rate_hit' && call.body.bucket_in.startsWith('admin:network:'))
    && call.url.pathname !== '/rest/v1/rpc/admin_token_authorization_v2')
  const named = name => business().filter(call => call.url.pathname === `/rest/v1/rpc/${name}`)
  return { calls, fromSchool, business, named }
}

async function send(handler, body) {
  const response = await handler(new Request('https://app.test/api/admin', {
    method: 'POST',
    headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }))
  return { status: response.status, body: await response.json() }
}
// A preview signed with the fixture's service key, as the handler signs one.
const signed = preview => {
  const payload = Buffer.from(JSON.stringify(preview)).toString('base64url')
  return payload + '.' + createHmac('sha256', 'service-key').update(`campus-preview:v1\u0000${payload}`).digest('hex')
}
const opened = token => JSON.parse(Buffer.from(token.split('.')[0], 'base64url').toString('utf8'))

test('only operators and owners may use the campus actions', async () => {
  for (const role of ['security_admin', 'operator', 'owner']) {
    const fixture = backend({ role })
    const handler = await loadHandler()
    const preview = await send(handler, PREVIEW)
    const imported = await send(handler, { action: 'import_campus_event', preview_token: preview.body.data?.preview_token ?? 'a.b' })
    const refreshed = await send(handler, REFRESH)
    if (role === 'security_admin') {
      for (const answer of [preview, imported, refreshed]) {
        assert.deepEqual(answer, { status: 403, body: { error: 'admin_capability_denied' } })
      }
      assert.deepEqual(fixture.business(), [])
      assert.equal(fixture.fromSchool().length, 0)
    } else {
      assert.deepEqual([preview.status, imported.status, refreshed.status], [200, 200, 200], role)
      assert.equal(preview.body.data.status, 'ok', role)
    }
  }
})

test('an empty allowlist refuses every campus action before anything else', async () => {
  const fixture = backend()
  const handler = await loadHandler([])
  for (const body of [PREVIEW, { action: 'import_campus_event', preview_token: 'a.b' }, REFRESH]) {
    assert.deepEqual(await send(handler, body), { status: 403, body: { error: 'campus_calendar_not_allowed' } })
  }
  assert.deepEqual(fixture.business(), [])
  assert.equal(fixture.fromSchool().length, 0)
})

test('each accepted link form requests the one fixed ICS address once', async () => {
  for (const link of [
    'https://calendars.illinois.edu/detail/3715?eventId=90000001',
    'https://calendars.illinois.edu/detail/3715/90000001',
    'https://calendars.illinois.edu/icalGmail/3715/90000001.ics',
  ]) {
    const fixture = backend()
    const handler = await loadHandler()
    const answer = await send(handler, { action: 'preview_campus_event', link })
    assert.equal(answer.status, 200, link)
    assert.equal(answer.body.data.status, 'ok', link)
    const [request, ...more] = fixture.fromSchool()
    assert.equal(more.length, 0, link)
    assert.equal(request.href, SCHOOL_URL)
    assert.equal(request.init.method, 'GET')
    assert.equal(request.init.redirect, 'manual')
    assert.equal(request.init.headers['user-agent'], CAMPUS_UA)
  }
})

test('a preview of an imported event answers exists without asking the school', async () => {
  const fixture = backend({ existing: [{ id: EVENT_ID, availability: 'hidden' }] })
  const handler = await loadHandler()
  assert.deepEqual(await send(handler, PREVIEW),
    { status: 200, body: { data: { status: 'exists', event_id: EVENT_ID, availability: 'hidden' } } })
  assert.equal(fixture.fromSchool().length, 0)
  const [read] = fixture.business().filter(call => call.url.pathname === '/rest/v1/community_events')
  assert.equal(read.url.searchParams.get('select'), 'id,availability')
  assert.equal(read.url.searchParams.get('source_type'), 'eq.campus')
  assert.equal(read.url.searchParams.get('source_key'), 'eq.3715/90000001')
})

test('a preview reports what the school answered and signs only a usable row', async () => {
  const outcomes = [
    [() => calendar('Not found', 404), 'not_found', null],
    [() => calendar('BEGIN:VCALENDAR\nEND:VCALENDAR\n'), 'error', 'bad_ics'],
    [() => calendar(ICS.replace('DESCRIPTION:Synthetic description.', 'DESCRIPTION:' + 'x'.repeat(600 * 1024))), 'error', 'too_large'],
    [() => calendar('Unavailable', 503), 'error', 'http_503'],
  ]
  for (const [school, status, code] of outcomes) {
    backend({ school })
    const handler = await loadHandler()
    const answer = await send(handler, PREVIEW)
    assert.equal(answer.status, 200, String(code))
    assert.deepEqual([answer.body.data.status, answer.body.data.code, answer.body.data.preview_token, answer.body.data.row],
      [status, code, null, null])
  }
})

test('an import sends the signed preview as it was shown and requests nothing from the school', async () => {
  for (const title of ['Synthetic campus gathering', 'Synthetic “Quoted” – series']) {
    const fixture = backend({ school: () => calendar(ICS.replace('SUMMARY:Synthetic campus gathering', `SUMMARY:${title}`)) })
    const handler = await loadHandler()
    const preview = await send(handler, PREVIEW)
    assert.equal(preview.body.data.status, 'ok', title)
    const before = fixture.business().length
    assert.deepEqual(await send(handler, { action: 'import_campus_event', preview_token: preview.body.data.preview_token }),
      { status: 200, body: { data: { event_id: EVENT_ID, created: true } } })
    assert.equal(fixture.fromSchool().length, 1)
    assert.deepEqual(fixture.business().slice(before).map(call => call.url.pathname), ['/rest/v1/rpc/import_campus_event'])
    const [call] = fixture.named('import_campus_event')
    assert.deepEqual(call.body, {
      source_key_in: '3715/90000001', organizer_name_in: 'Synthetic calendar', row_in: preview.body.data.row, actor_in: ADMIN_ID,
    })
    assert.deepEqual(Object.keys(call.body.row_in).sort(), NINE)
    assert.equal(call.body.row_in.title_en, title)
  }
})

test('an import refuses a changed, foreign, expired or incomplete preview without calling the database', async () => {
  backend()
  const handler = await loadHandler()
  const token = (await send(handler, PREVIEW)).body.data.preview_token
  const preview = opened(token)
  const changed = Buffer.from(JSON.stringify({ ...preview, row: { ...preview.row, title_en: preview.row.title_en + '!' } }))
    .toString('base64url') + '.' + token.split('.')[1]
  const { review_flag: _dropped, ...incomplete } = preview.row
  const attempts = [
    ['changed', changed, {}, 0, { status: 400, body: { error: 'campus_preview_invalid' } }],
    ['foreign', token, { adminId: OTHER_ADMIN_ID }, 0, { status: 400, body: { error: 'campus_preview_invalid' } }],
    ['expired', token, {}, 601_000, { status: 409, body: { error: 'campus_preview_expired' } }],
    ['incomplete', signed({ ...preview, row: incomplete }), {}, 0, { status: 400, body: { error: 'campus_preview_invalid' } }],
  ]
  for (const [label, previewToken, who, shift, expected] of attempts) {
    const fixture = backend(who)
    globalThis.campusTestClockShiftMs = shift
    assert.deepEqual(await send(handler, { action: 'import_campus_event', preview_token: previewToken }), expected, label)
    assert.deepEqual(fixture.business(), [], label)
  }
})

test('a refresh limits, begins, asks the school once and applies, in that order', async () => {
  const fixture = backend()
  const handler = await loadHandler()
  assert.deepEqual(await send(handler, REFRESH), {
    status: 200,
    body: { data: { status: 'ok', code: null, skipped: 0, availability: 'visible', missing_checks: 0, rejected: false } },
  })
  const sequence = fixture.calls
    .filter(call => call.url.hostname !== 'supabase.test' || fixture.business().includes(call))
    .map(call => call.url.hostname === 'calendars.illinois.edu' ? 'school ' + call.init.method
      : call.url.pathname === '/rest/v1/rpc/edge_rate_hit' ? 'edge_rate_hit ' + call.body.bucket_in
        : call.url.pathname.replace('/rest/v1/rpc/', ''))
  assert.deepEqual(sequence, [
    'edge_rate_hit ' + PERSONAL.bucket_in, 'edge_rate_hit ' + SITE.bucket_in,
    'begin_campus_event_refresh', 'school GET', 'apply_campus_event_check',
  ])
  const [apply] = fixture.named('apply_campus_event_check')
  assert.deepEqual([apply.body.event_id_in, apply.body.outcome_in, Object.keys(apply.body.row_in).sort()], [EVENT_ID, 'ok', NINE])
})

test('a refresh reports a refused begin, a missing event and a refused row as they are', async () => {
  let fixture = backend({ rpc: { begin_campus_event_refresh: () => respond({ code: '55000', message: 'campus_refresh_too_soon' }, 400) } })
  let handler = await loadHandler()
  assert.deepEqual(await send(handler, REFRESH), { status: 409, body: { error: 'campus_refresh_too_soon' } })
  assert.equal(fixture.fromSchool().length, 0)
  assert.equal(fixture.named('apply_campus_event_check').length, 0)

  fixture = backend({ school: () => calendar('Not found', 404), rpc: { apply_campus_event_check: () => respond({ ...APPLIED, missing_checks: 1 }) } })
  handler = await loadHandler()
  const missing = await send(handler, REFRESH)
  assert.equal(missing.body.data.status, 'not_found')
  assert.deepEqual([fixture.named('apply_campus_event_check')[0].body.outcome_in, fixture.named('apply_campus_event_check')[0].body.row_in],
    ['not_found', null])

  backend({ rpc: { apply_campus_event_check: () => respond({ ...APPLIED, rejected: true }) } })
  handler = await loadHandler()
  const refused = await send(handler, REFRESH)
  assert.deepEqual([refused.status, refused.body.data.status, refused.body.data.rejected], [200, 'ok', true])
})

test('both rate limits come first, are exact and fail closed', async () => {
  const limited = (bodies, verdict) => body => { bodies.push(body); return verdict(body) }
  let bodies = []
  let fixture = backend({ rate: limited(bodies, () => respond(true)) })
  let handler = await loadHandler()
  assert.equal((await send(handler, PREVIEW)).status, 200)
  assert.deepEqual(bodies, [PERSONAL, SITE])

  for (const [label, verdict, status, error, asked] of [
    ['personal', body => respond(body.bucket_in !== PERSONAL.bucket_in), 429, 'campus_rate_limited', 1],
    ['site', body => respond(body.bucket_in === PERSONAL.bucket_in), 429, 'campus_rate_limited', 2],
    ['not a boolean', () => respond('yes'), 503, 'rate_limit_unavailable', 1],
    ['HTTP 500', () => new Response('{}', { status: 500 }), 503, 'rate_limit_unavailable', 1],
    ['thrown', () => { throw new TypeError('synthetic network failure') }, 503, 'rate_limit_unavailable', 1],
  ]) {
    for (const body of [PREVIEW, REFRESH]) {
      bodies = []
      fixture = backend({ rate: limited(bodies, verdict) })
      handler = await loadHandler()
      assert.deepEqual(await send(handler, body), { status, body: { error } }, `${label} ${body.action}`)
      assert.equal(bodies.length, asked, `${label} ${body.action}`)
      assert.equal(fixture.fromSchool().length, 0, `${label} ${body.action}`)
      assert.equal(fixture.named('begin_campus_event_refresh').length, 0, `${label} ${body.action}`)
    }
  }
})

test('database refusals map to stable codes and never echo the provider', async () => {
  const importing = async rpcAnswer => {
    backend()
    const handler = await loadHandler()
    const token = (await send(handler, PREVIEW)).body.data.preview_token
    backend({ rpc: { import_campus_event: rpcAnswer } })
    return send(handler, { action: 'import_campus_event', preview_token: token })
  }
  const refreshing = async rpcAnswer => {
    backend({ rpc: { begin_campus_event_refresh: rpcAnswer } })
    return send(await loadHandler(), REFRESH)
  }
  const leaked = await importing(() => respond({ message: 'Synthetic private detail', code: 'XX000' }, 400))
  assert.deepEqual(leaked, { status: 503, body: { error: 'campus_outcome_unknown' } })
  assert.ok(!JSON.stringify(leaked).includes('Synthetic private detail'))
  assert.deepEqual(await importing(() => respond({ message: 'Could not find the function', code: 'PGRST202' }, 404)),
    { status: 503, body: { error: 'campus_unavailable' } })
  for (const [message, status, error] of [
    ['campus_import_invalid', 400, 'campus_import_invalid'],
    ['campus_import_ended', 409, 'campus_import_ended'],
    ['moderation_block:event_title:synthetic', 409, 'campus_moderation_block'],
  ]) {
    assert.deepEqual(await importing(() => respond({ message, code: '22023' }, 400)), { status, body: { error } }, message)
  }
  for (const [message, status, code] of [
    ['campus_refresh_event_invalid', 400, '22023'],
    ['campus_refresh_ended', 409, '55000'],
    ['campus_refresh_too_soon', 409, '55000'],
  ]) {
    assert.deepEqual(await refreshing(() => respond({ message, code }, 400)), { status, body: { error: message } }, message)
  }
})

test('a request with another key, a long link or a bad event id is refused before any call', async () => {
  for (const body of [
    { ...PREVIEW, note: 'synthetic' },
    { action: 'preview_campus_event', link: 'https://calendars.illinois.edu/detail/3715?eventId=' + '9'.repeat(450) },
    { action: 'import_campus_event', preview_token: 'a.b', note: 'synthetic' },
    { action: 'refresh_campus_event', event_id: 'not-a-uuid' },
  ]) {
    const fixture = backend()
    const handler = await loadHandler()
    assert.deepEqual(await send(handler, body), { status: 400, body: { error: 'campus_request_invalid' } }, JSON.stringify(body).slice(0, 80))
    assert.deepEqual(fixture.business(), [])
    assert.equal(fixture.fromSchool().length, 0)
  }
})
