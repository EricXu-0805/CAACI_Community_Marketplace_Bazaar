import test, { afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { inlineSharedApiImports } from '../api/_test-module-loader.mjs'

const UID = 'd7200000-0000-4000-8000-000000000001'
const PEER = 'd7200000-0000-4000-8000-000000000002'
const NOTICE = 'd7200000-0000-4000-8000-000000000003'
const MEETUP = 'd7200000-0000-4000-8000-000000000004'
const CONVERSATION = 'd7200000-0000-4000-8000-000000000005'
const KEYS = ['SUPABASE_URL', 'VITE_SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY',
  'SUPABASE_SECRET_KEY', 'SUPABASE_ANON_KEY', 'SUPABASE_PUBLISHABLE_KEY',
  'VITE_SUPABASE_ANON_KEY', 'VITE_SUPABASE_PUBLISHABLE_KEY', 'RESEND_API_KEY',
  'CRON_SECRET', 'DIGEST_TEST_EMAIL', 'DIGEST_LIVE', 'MEETUP_LIVE',
  'DIGEST_APP_URL', 'MEETUP_APP_URL', 'DEPLOYMENT_APP_ORIGIN', 'DEPLOYMENT_ENV',
  'VERCEL', 'VERCEL_ENV', 'SENTRY_DSN', 'VITE_SENTRY_DSN']
const saved = new Map(KEYS.map(key => [key, process.env[key]]))
const originalFetch = globalThis.fetch
let nonce = 0
afterEach(() => {
  globalThis.fetch = originalFetch
  for (const [key, value] of saved) {
    if (value === undefined) delete process.env[key]
    else process.env[key] = value
  }
})

async function handler(file) {
  for (const key of KEYS) delete process.env[key]
  Object.assign(process.env, {
    SUPABASE_URL: 'https://supabase.test',
    SUPABASE_SERVICE_ROLE_KEY: 'stub',
    SUPABASE_ANON_KEY: 'stub',
    RESEND_API_KEY: 'stub',
    CRON_SECRET: 'stub',
    DIGEST_LIVE: 'true',
    MEETUP_LIVE: 'true',
    DIGEST_APP_URL: 'https://app.example.test',
    MEETUP_APP_URL: 'https://app.example.test',
  })
  const source = await readFile(new URL('../api/' + file, import.meta.url), 'utf8')
  return (await import('data:text/javascript;base64,' +
    Buffer.from(inlineSharedApiImports(source)).toString('base64') + '#reminders-' + nonce++)).default
}

const json = body => new Response(JSON.stringify(body), {
  headers: { 'content-type': 'application/json' },
})
const request = (path, body) => new Request('https://app.example.test' + path, {
  method: body ? 'POST' : 'GET',
  headers: { authorization: 'Bearer stub', 'content-type': 'application/json' },
  ...(body ? { body: JSON.stringify(body) } : {}),
})

test('an unsubscribe choice is stored for the next profile read', async () => {
  const profile = { id: UID, email_digest_opt_out: false }
  const writes = []
  globalThis.fetch = async (input, init = {}) => {
    const url = new URL(String(input))
    if (url.pathname.endsWith('/rpc/edge_rate_hit')) return json(true)
    assert.equal(url.pathname, '/rest/v1/profiles')
    assert.equal(init.method, 'PATCH')
    const body = JSON.parse(init.body)
    writes.push(body)
    Object.assign(profile, body)
    return new Response(null, { status: 204 })
  }
  const unsubscribe = await handler('unsubscribe.js')
  const response = await unsubscribe(request('/api/unsubscribe?t=' + UID, {}))
  assert.equal(response.status, 200)
  assert.deepEqual(writes, [{ email_digest_opt_out: true }])
  assert.equal(profile.email_digest_opt_out, true)
})

test('an off preference leaves site notices available without digest delivery', async () => {
  const notice = { id: NOTICE, user_id: UID, type: 'system', title: 'Account notice',
    body: 'A notice is available', is_read: false, conversation_id: null, item_id: null,
    created_at: new Date().toISOString(), emailed_at: null }
  const before = structuredClone(notice)
  let profileRead = false
  const sends = []
  globalThis.fetch = async (input, init = {}) => {
    const url = new URL(String(input))
    if (url.hostname === 'api.resend.com') { sends.push(init.body); return json({ id: 'stub' }) }
    if (url.pathname.endsWith('/rpc/edge_rate_hit')) return json(true)
    if (url.pathname.endsWith('/rpc/get_notification_digest_cursor')) return json({ after_user_id: null })
    if (url.pathname.endsWith('/rpc/advance_notification_digest_cursor')) return json(true)
    if (url.pathname.endsWith('/rpc/seed_digest_reminders')) return json({
      meetup_sources_scanned: 0, meetup_reminders: 0, meetup_notifications: 0,
      unread_messages_scanned: 0, unread_reminders: 0,
    })
    if (url.pathname === '/rest/v1/notifications') {
      assert.equal(init.method || 'GET', 'GET')
      return json(url.searchParams.get('limit') === '0' ||
        url.searchParams.get('user_id')?.startsWith('gt.') ? [] : [notice])
    }
    if (url.pathname === '/rest/v1/profiles') {
      profileRead = true
      assert.equal(url.searchParams.get('email_digest_opt_out'), 'is.false')
      return json([])
    }
    throw new Error('unexpected fixture path: ' + url.pathname)
  }
  const digest = await handler('notification-digest.js')
  const response = await digest(request('/api/notification-digest'))
  assert.equal(response.status, 200)
  const result = await response.json()
  assert.equal(result.usersNotified, 0)
  assert.equal(profileRead, true)
  assert.deepEqual(sends, [])
  assert.deepEqual(notice, before)
})

test('an off preference leaves the meetup notice without immediate mail', async () => {
  const sends = []
  let readPreference = false
  globalThis.fetch = async (input, init = {}) => {
    const url = new URL(String(input))
    if (url.hostname === 'api.resend.com') { sends.push(init.body); return json({ id: 'stub' }) }
    if (url.pathname === '/auth/v1/user') return json({ id: PEER })
    if (url.pathname.endsWith('/rpc/get_my_profile')) return json({ id: PEER, suspension_level: 0, suspended_until: null })
    if (url.pathname.endsWith('/rpc/edge_rate_hit')) return json(true)
    if (url.pathname === '/rest/v1/meetups') return json([{
      id: MEETUP, conversation_id: CONVERSATION, from_user: PEER, to_user: UID,
      status: 'pending', parent_meetup_id: null, meet_at: '2027-01-12T18:00:00Z', spot: 'Campus',
    }])
    if (url.pathname.endsWith('/rpc/resolve_meetup_email_notification')) return json([{
      notification_id: NOTICE, source_event_key: `meetup:${MEETUP}:pending`, emailed_at: null,
    }])
    if (url.pathname === '/rest/v1/blocks') return json([])
    if (url.pathname === '/rest/v1/profiles') {
      readPreference = true
      return json([{ id: UID, email: 'member@example.invalid', email_digest_opt_out: true }])
    }
    throw new Error('unexpected fixture path: ' + url.pathname)
  }
  const meetup = await handler('meetup-notify.js')
  const response = await meetup(request('/api/meetup-notify', { meetup_id: MEETUP }))
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), { skipped: 'opted_out' })
  assert.equal(readPreference, true)
  assert.deepEqual(sends, [])
})

test('campus verification mail remains available while reminders are off', async () => {
  const sends = []
  let profileRead = false
  globalThis.fetch = async (input, init = {}) => {
    const url = new URL(String(input))
    if (url.pathname === '/auth/v1/user') return json({ id: UID })
    if (url.pathname.endsWith('/rpc/edge_rate_hit')) return json(true)
    if (url.pathname === '/rest/v1/profiles') {
      profileRead = true
      assert.equal(url.searchParams.get('select'), 'is_illini_verified')
      return json([{ is_illini_verified: false, email_digest_opt_out: true }])
    }
    if (url.pathname === '/rest/v1/illini_verifications') {
      return init.method === 'POST' ? new Response(null, { status: 204 }) : json([])
    }
    if (url.hostname === 'api.resend.com') { sends.push(JSON.parse(init.body)); return json({ id: 'stub' }) }
    throw new Error('unexpected fixture path: ' + url.pathname)
  }
  const sendCode = await handler('auth/send-illini-code.js')
  const email = ['reminder-fixture', 'illinois.edu'].join('@')
  const response = await sendCode(request('/api/auth/send-illini-code', { email }))
  assert.equal(response.status, 200)
  assert.equal(profileRead, true)
  assert.equal(sends.length, 1)
  assert.deepEqual(sends[0].to, [email])
})
