// Leading underscore prevents this test from becoming an API Function.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { afterEach, test } from 'node:test'
import { inlineSharedApiImports } from './_test-module-loader.mjs'

const ID = '70410000-0000-4000-8000-000000000001'
const ADMIN = `iam_admin_${'a'.repeat(43)}`
const ENV_KEYS = [
  'SUPABASE_URL', 'VITE_SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY',
  'SUPABASE_SECRET_KEY', 'SENTRY_DSN', 'VITE_SENTRY_DSN',
]
const originalEnv = new Map(ENV_KEYS.map(key => [key, process.env[key]]))
const originalFetch = globalThis.fetch
let nonce = 0
const capabilities = {
  operator: ['apply_ban', 'lift_suspension', 'decide_appeal', 'update_report_status', 'resolve_target_reports', 'takedown_content'],
  security_admin: ['revoke_admin_tokens', 'revoke_token'],
  owner: [
    'apply_ban', 'lift_suspension', 'decide_appeal', 'update_report_status', 'resolve_target_reports',
    'takedown_content', 'set_post_pinned', 'upsert_banner', 'delete_banner',
    'upload_banner', 'issue_token', 'revoke_admin_tokens', 'revoke_token',
  ],
}
const rows = [{
  id: ID, reporter_nickname: 'Reporter', reason: 'spam', note: 'Evidence',
  status: 'resolved', created_at: '2026-12-23T00:00:00Z', total_count: 3,
}]

afterEach(() => {
  globalThis.fetch = originalFetch
  for (const [key, value] of originalEnv) {
    if (value == null) delete process.env[key]
    else process.env[key] = value
  }
})

async function setup({ role = 'operator', rate = true, result = rows, status = 200 } = {}) {
  for (const key of ENV_KEYS) delete process.env[key]
  Object.assign(process.env, {
    SUPABASE_URL: 'https://supabase.test',
    SUPABASE_SERVICE_ROLE_KEY: 'synthetic-service-key',
  })
  const calls = []
  globalThis.fetch = async (input, init = {}) => {
    const name = new URL(input instanceof Request ? input.url : String(input)).pathname.split('/').at(-1)
    calls.push({ name, args: JSON.parse(init.body || '{}') })
    let data
    let responseStatus = 200
    if (name === 'edge_rate_hit') data = rate
    else if (name === 'record_audit') data = null
    else if (name === 'admin_token_authorization_v2') data = role === null ? [] : [{
      token_id: ID, admin_id: ID, admin_name: 'Moderator', admin_email: 'moderator@example.test',
      role, expires_at: null, server_now: '2026-12-23T00:00:00Z', capabilities: capabilities[role],
    }]
    else {
      assert.equal(name, 'admin_list_target_reports')
      data = result
      responseStatus = status
    }
    return new Response(JSON.stringify(data), {
      status: responseStatus, headers: { 'Content-Type': 'application/json' },
    })
  }
  const source = inlineSharedApiImports(await readFile(new URL('./admin/index.js', import.meta.url), 'utf8'))
  const handler = (await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}#target-reports-${nonce++}`)).default
  return { handler, calls }
}

function request(query = `target_type=item&target_id=${ID}`, authorized = true) {
  return new Request(`https://app.test/api/admin?resource=target_reports&${query}`, {
    headers: authorized ? { Authorization: `Bearer ${ADMIN}` } : {},
  })
}

test('operators and owners read target reports through the authenticated, rate-limited endpoint', async () => {
  for (const role of ['operator', 'owner']) {
    const { handler, calls } = await setup({ role })
    const response = await handler(request(`target_type=item&target_id=${ID}&limit=100`))
    assert.equal(response.status, 200)
    assert.deepEqual(await response.json(), { data: rows })
    assert.equal(response.headers.get('cache-control'), 'no-store')
    assert.deepEqual(calls.map(call => call.name), [
      'edge_rate_hit', 'admin_token_authorization_v2', 'admin_list_target_reports',
    ])
    assert.deepEqual(calls.at(-1).args, { target_type_in: 'item', target_id_in: ID, limit_in: 100 })
  }
})

test('target report reads accept only the established target types and a UUID', async () => {
  for (const [query, error] of [
    [`target_id=${ID}`, 'invalid_target_type'],
    [`target_type=event&target_id=${ID}`, 'invalid_target_type'],
    ['target_type=item', 'missing_target_id'],
    ['target_type=item&target_id=invalid', 'invalid_id'],
  ]) {
    const { handler, calls } = await setup()
    const response = await handler(request(query))
    assert.equal(response.status, 400)
    assert.deepEqual(await response.json(), { error })
    assert.equal(calls.some(call => call.name === 'admin_list_target_reports'), false)
  }
  for (const target of ['item', 'user', 'post', 'comment', 'message']) {
    const { handler, calls } = await setup()
    assert.equal((await handler(request(`target_type=${target}&target_id=${ID}`))).status, 200)
    assert.equal(calls.at(-1).args.target_type_in, target)
  }
})

test('target report limits use the existing bounded query rules with a cap of 100', async () => {
  for (const [limit, expected] of [['1000', 100], ['0', 1], ['2', 2], ['bad', 50], ['-1', 50], ['', 50]]) {
    const { handler, calls } = await setup()
    assert.equal((await handler(request(`target_type=item&target_id=${ID}&limit=${limit}`))).status, 200)
    assert.equal(calls.at(-1).args.limit_in, expected)
  }
})

test('anonymous, ordinary accounts and security-only administrators cannot read target reports', async () => {
  for (const [options, authorized, status] of [[{}, false, 401], [{ role: null }, true, 401], [{ role: 'security_admin' }, true, 403]]) {
    const { handler, calls } = await setup(options)
    assert.equal((await handler(request(undefined, authorized))).status, status)
    assert.equal(calls.some(call => call.name === 'admin_list_target_reports'), false)
  }
})

test('a rate refusal blocks authorization and the target report RPC', async () => {
  const { handler, calls } = await setup({ rate: false })
  assert.equal((await handler(request())).status, 429)
  assert.deepEqual(calls.map(call => call.name), ['edge_rate_hit'])
})

test('empty targets remain empty and upstream failures stay failures', async () => {
  const empty = await setup({ result: [] })
  const response = await empty.handler(request())
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), { data: [] })
  const failed = await setup({ result: { message: 'unavailable' }, status: 503 })
  assert.ok((await failed.handler(request())).status >= 500)
})
