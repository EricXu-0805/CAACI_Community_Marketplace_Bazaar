// Leading underscore prevents this test from becoming an API Function.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { afterEach, test } from 'node:test'
import { inlineSharedApiImports } from './_test-module-loader.mjs'

const ID = '71510000-0000-4000-8000-000000000001'
const ADMIN = `iam_admin_${'a'.repeat(43)}`
const ENV_KEYS = [
  'SUPABASE_URL', 'VITE_SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY',
  'SUPABASE_SECRET_KEY', 'SENTRY_DSN', 'VITE_SENTRY_DSN',
]
const originalEnv = new Map(ENV_KEYS.map(key => [key, process.env[key]]))
const originalFetch = globalThis.fetch
const capabilities = {
  operator: ['apply_ban', 'lift_suspension', 'decide_appeal', 'update_report_status', 'resolve_target_reports', 'takedown_content'],
  security_admin: ['revoke_admin_tokens', 'revoke_token'],
  owner: [
    'apply_ban', 'lift_suspension', 'decide_appeal', 'update_report_status', 'resolve_target_reports',
    'takedown_content', 'set_post_pinned', 'upsert_banner', 'delete_banner',
    'upload_banner', 'issue_token', 'revoke_admin_tokens', 'revoke_token',
  ],
}
const detail = { id: ID, target_type: 'item', target_id: ID, target_preview: 'Edited desk' }
const TOPIC = '71510000-0000-4000-8000-000000000003'
const REPLY = { post_id: TOPIC, created_at: '2026-12-22T08:30:00.123456+00:00', status: 'active' }
const snapshot = {
  title: '\u4e66\u684c', description: '\u6728\u5236',
  title_i18n: { zh: '\u4e66\u684c', en: 'Original desk' },
  description_i18n: { zh: '\u6728\u5236', en: 'Original wooden desk' },
}
let nonce = 0
afterEach(() => {
  globalThis.fetch = originalFetch
  for (const [key, value] of originalEnv) {
    if (value == null) delete process.env[key]
    else process.env[key] = value
  }
})

async function setup({
  role = 'operator', rate = true, row = detail, stored = snapshot, status = 200,
  reply = [REPLY], replyStatus = 200, sign = null, sentry = false,
} = {}) {
  for (const key of ENV_KEYS) delete process.env[key]
  Object.assign(process.env, {
    SUPABASE_URL: 'https://supabase.test',
    SUPABASE_SERVICE_ROLE_KEY: 'synthetic-service-key',
  })
  if (sentry) process.env.SENTRY_DSN = 'https://public@sentry.test/1'
  const calls = []
  globalThis.fetch = async (input, init = {}) => {
    const url = new URL(input instanceof Request ? input.url : String(input))
    const name = url.host === 'sentry.test' ? 'sentry' : url.pathname.split('/').at(-1)
    calls.push({ name, url, method: init.method || 'GET', body: JSON.parse(init.body || '{}') })
    let data
    let responseStatus = 200
    if (name === 'sentry') data = {}
    else if (name === 'moderation-evidence') {
      assert.equal(url.pathname, '/storage/v1/object/sign/moderation-evidence')
      const answer = await sign(JSON.parse(init.body))
      data = answer.data
      responseStatus = answer.status ?? 200
    } else if (name === 'edge_rate_hit') data = rate
    else if (name === 'record_audit') data = null
    else if (name === 'admin_token_authorization_v2') data = role === null ? [] : [{
      token_id: ID, admin_id: ID, admin_name: 'Moderator', admin_email: 'moderator@example.test',
      role, expires_at: null, server_now: '2026-12-23T00:00:00Z', capabilities: capabilities[role],
    }]
    else if (name === 'admin_get_report_detail') data = row ? [row] : []
    else if (name === 'post_comments') {
      if (reply instanceof Error) throw reply
      data = reply
      responseStatus = replyStatus
    } else {
      assert.equal(name, 'reports')
      data = [{ target_snapshot: stored }]
      responseStatus = status
    }
    return new Response(JSON.stringify(data), {
      status: responseStatus, headers: { 'Content-Type': 'application/json' },
    })
  }
  const source = inlineSharedApiImports(await readFile(new URL('./admin/index.js', import.meta.url), 'utf8'))
  const handler = (await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}#snapshot-${nonce++}`)).default
  return { handler, calls }
}

function request(query = `id=${ID}`, authorized = true) {
  return new Request(`https://app.test/api/admin?resource=report&${query}`, {
    headers: authorized ? { Authorization: `Bearer ${ADMIN}` } : {},
  })
}

test('listing report detail includes the stored originals and language maps', async () => {
  for (const role of ['operator', 'owner']) {
    const { handler, calls } = await setup({ role, stored: { ...snapshot, extra_field: 'private metadata' } })
    const response = await handler(request())
    assert.equal(response.status, 200)
    assert.deepEqual(await response.json(), { data: { ...detail, target_snapshot: snapshot } })
    assert.equal(response.headers.get('cache-control'), 'no-store')
    assert.deepEqual(calls.map(call => call.name), [
      'edge_rate_hit', 'admin_token_authorization_v2', 'admin_get_report_detail', 'reports',
    ])
    assert.equal(calls.at(-1).method, 'GET')
    assert.equal(calls.at(-1).url.searchParams.get('id'), `eq.${ID}`)
    assert.equal(calls.at(-1).url.searchParams.get('select'), 'target_snapshot')
    assert.equal(calls.at(-1).url.searchParams.get('limit'), '1')
  }
})

test('legacy listing snapshots preserve absent maps and full stored text', async () => {
  for (const stored of [
    { title: 'Original desk', description: '' },
    { title: 'Original desk', description: null },
    { title: 'Original desk', description: '', title_i18n: { en: 'Original desk' } },
    { title: 'Original desk', description: 'Original description', description_i18n: { en: 'Original description' } },
    { title: 'Original desk', description: null, title_i18n: null, description_i18n: null },
    { title: 'A'.repeat(200), description: 'B'.repeat(2000), title_i18n: { en: 'C'.repeat(200) }, description_i18n: { en: 'D'.repeat(2000) } },
    null,
  ]) {
    const { handler } = await setup({ stored })
    const response = await handler(request())
    assert.equal(response.status, 200)
    assert.deepEqual((await response.json()).data.target_snapshot, stored)
  }
})

test('each reported kind answers exactly the stored fields the console shows', async () => {
  const photo = n => `https://supabase.test/storage/v1/object/public/post-images/posts/${ID}/${n}.png`
  const long = 'A sentence of the reported topic. '.repeat(18).slice(0, 599) + '.'
  const stored = fields => ({
    target_id: ID, target_user_id: ID, target_user_nickname: 'Author',
    created_at: '2026-12-23T00:00:00Z', captured_at: '2026-12-23T00:00:00Z', ...fields,
  })
  for (const [target_type, kept, extra] of [
    ['post', { title: 'A long topic', content: long, images: [1, 2, 3, 4].map(photo) }, { category: 'campus-life' }],
    ['post', { title: null, content: 'An update without a title', images: [] }, { category: null }],
    ['comment', { content: 'A reported reply' }, { post_id: ID }],
    ['message', { content: 'A reported message', message_type: 'text' }, { message_id: ID, conversation_id: ID, sender_id: ID }],
    ['item', { ...snapshot, images: [1, 2].map(photo) }, {}],
  ]) {
    assert.equal(long.length, 600)
    const row = { ...detail, target_type }
    const { handler, calls } = await setup({ row, stored: stored({ target_type, ...kept, ...extra }) })
    const response = await handler(request())
    assert.equal(response.status, 200)
    assert.deepEqual(await response.json(), {
      data: { ...row, target_snapshot: kept, ...(target_type === 'comment' ? { target_reply: REPLY } : {}) },
    }, target_type)
    assert.equal(calls.at(-1).url.searchParams.get('select'), 'target_snapshot')
  }
})

test('person reports keep their existing detail response', async () => {
  for (const target_type of ['user']) {
    const row = { ...detail, target_type }
    const { handler, calls } = await setup({ row })
    const response = await handler(request())
    assert.equal(response.status, 200)
    assert.deepEqual(await response.json(), { data: row })
    assert.equal(calls.some(call => call.name === 'reports'), false)
  }
})

test('snapshot reads require moderator authorization and the normal rate allowance', async () => {
  for (const [options, authorized, status] of [
    [{}, false, 401], [{ role: null }, true, 401],
    [{ role: 'security_admin' }, true, 403], [{ rate: false }, true, 429],
  ]) {
    const { handler, calls } = await setup(options)
    assert.equal((await handler(request(undefined, authorized))).status, status)
    assert.equal(calls.some(call => call.name === 'reports'), false)
    if (options.rate === false) assert.deepEqual(calls.map(call => call.name), ['edge_rate_hit'])
  }
})

test('invalid or absent reports never read snapshots', async () => {
  for (const [query, row, status] of [['', detail, 400], ['id=invalid', detail, 400], [`id=${ID}`, null, 404]]) {
    const { handler, calls } = await setup({ row })
    assert.equal((await handler(request(query))).status, status)
    assert.equal(calls.some(call => call.name === 'reports'), false)
  }
})

test('a failed snapshot read stays a report read failure', async () => {
  const { handler } = await setup({ status: 503 })
  assert.ok((await handler(request())).status >= 500)
})

test('a reported reply answers its topic, time and state', async () => {
  for (const status of ['active', 'hidden']) {
    const row = { ...detail, target_type: 'comment' }
    const { handler, calls } = await setup({ row, stored: { content: 'A reported reply' }, reply: [{ ...REPLY, status }] })
    const response = await handler(request())
    assert.equal(response.status, 200)
    assert.deepEqual(await response.json(), {
      data: { ...row, target_snapshot: { content: 'A reported reply' }, target_reply: { ...REPLY, status } },
    })
    const read = calls.find(call => call.name === 'post_comments')
    assert.equal(read.method, 'GET')
    assert.equal(read.url.searchParams.get('id'), `eq.${ID}`)
    assert.equal(read.url.searchParams.get('select'), 'post_id,created_at,status')
    assert.equal(read.url.searchParams.get('limit'), '1')
  }
})

test('a reply that is gone or cannot be read answers the report with no reply', async () => {
  for (const options of [
    { reply: [] }, { replyStatus: 503, reply: { message: 'unavailable' } },
    { reply: [{ post_id: 'not-a-topic', created_at: REPLY.created_at, status: 'active' }] },
    { reply: 'not rows' }, { reply: new TypeError('network down') },
  ]) {
    const row = { ...detail, target_type: 'comment' }
    const { handler } = await setup({ row, stored: { content: 'A reported reply' }, ...options })
    const response = await handler(request())
    assert.equal(response.status, 200, JSON.stringify(options))
    assert.deepEqual(await response.json(), {
      data: { ...row, target_snapshot: { content: 'A reported reply' }, target_reply: null },
    })
  }
})

test('control: reports of other kinds never read a reply', async () => {
  for (const target_type of ['item', 'post', 'message', 'user']) {
    const { handler, calls } = await setup({ row: { ...detail, target_type } })
    const response = await handler(request())
    assert.equal(response.status, 200)
    assert.equal('target_reply' in (await response.json()).data, false, target_type)
    assert.equal(calls.some(call => call.name === 'post_comments'), false, target_type)
  }
})

const AUTHOR = '71510000-0000-4000-8000-000000000004'
const OTHER = '71510000-0000-4000-8000-000000000005'
const publicPhoto = (name, owner = AUTHOR) => `https://supabase.test/storage/v1/object/public/item-images/items/${owner}/${name}`
const photoKey = (name, owner = AUTHOR) => `items/${owner}/${name}`
const signedPath = key => `/object/sign/moderation-evidence/${key}?token=synthetic-signature`
const signedPhoto = key => `https://supabase.test/storage/v1${signedPath(key)}`
const signCalls = calls => calls.filter(call => call.name === 'moderation-evidence')
// Storage answers one entry per path; a path that is not in the evidence bucket carries an error.
const moved = names => async ({ paths }) => ({
  data: paths.map(path => names.some(name => photoKey(name) === path)
    ? { error: null, path, signedURL: signedPath(path) }
    : { error: 'Either the object does not exist or you do not have access to it', path, signedURL: null }),
})

test('a removed photo of a reported listing or topic is answered with a short-lived address', async () => {
  for (const [target_type, stored] of [
    ['item', { ...snapshot, images: [publicPhoto('a.jpg'), publicPhoto('b.jpg')] }],
    ['post', { title: 'A topic', content: 'Text', images: [publicPhoto('a.jpg'), publicPhoto('b.jpg')] }],
  ]) {
    const row = { ...detail, target_type, target_user_id: AUTHOR, target_image: publicPhoto('a.jpg') }
    const { handler, calls } = await setup({ row, stored, sign: moved(['a.jpg']) })
    const response = await handler(request())
    assert.equal(response.status, 200)
    assert.equal(response.headers.get('cache-control'), 'no-store')
    const { data } = await response.json()
    assert.deepEqual(data.target_snapshot.images, [signedPhoto(photoKey('a.jpg')), publicPhoto('b.jpg')], target_type)
    assert.equal(data.target_image, signedPhoto(photoKey('a.jpg')))
    assert.deepEqual(signCalls(calls).map(call => [call.method, call.body]), [
      ['POST', { expiresIn: 300, paths: [photoKey('a.jpg'), photoKey('b.jpg')] }],
    ])
  }
})

test('an address that does not name the asked photo on this project, or a failed signing, leaves the public photo', async () => {
  const entry = (signedURL, extra = {}) => async ({ paths }) => ({ data: [{ error: null, path: paths[0], signedURL, ...extra }] })
  for (const sign of [
    entry(`https://elsewhere.test/storage/v1${signedPath(photoKey('a.jpg'))}`),
    entry(signedPath(photoKey('b.jpg'))),
    entry(`/object/sign/item-images/${photoKey('a.jpg')}?token=synthetic-signature`),
    entry(`/object/sign/moderation-evidence/${photoKey('a.jpg')}`),
    entry(signedPath(photoKey('a.jpg')), { error: 'denied' }),
    entry(signedPath(photoKey('a.jpg')), { path: photoKey('b.jpg') }),
    async () => ({ status: 500, data: { message: 'unavailable' } }),
    async () => ({ data: { not: 'rows' } }),
    async () => { throw new TypeError('network down') },
  ]) {
    const row = { ...detail, target_user_id: AUTHOR, target_image: publicPhoto('a.jpg') }
    const warnings = []
    const { warn, error, log } = console
    console.warn = console.error = console.log = (...args) => { warnings.push(args) }
    try {
      const { handler, calls } = await setup({ row, stored: { ...snapshot, images: [publicPhoto('a.jpg')] }, sign, sentry: true })
      const response = await handler(request())
      assert.equal(response.status, 200)
      const { data } = await response.json()
      assert.deepEqual(data.target_snapshot.images, [publicPhoto('a.jpg')])
      assert.equal(data.target_image, publicPhoto('a.jpg'))
      assert.equal(signCalls(calls).length, 1)
      assert.equal(calls.some(call => call.name === 'sentry'), false)
    } finally {
      Object.assign(console, { warn, error, log })
    }
    assert.deepEqual(warnings, [])
  }
})

test('a photo outside the author\'s own folder is never asked for', async () => {
  const stored = { ...snapshot, images: [publicPhoto('a.jpg', OTHER), publicPhoto('a.jpg'), 'https://elsewhere.test/a.jpg'] }
  const row = { ...detail, target_user_id: AUTHOR, target_image: publicPhoto('c.jpg', OTHER) }
  const { handler, calls } = await setup({ row, stored, sign: moved(['a.jpg']) })
  const { data } = await (await handler(request())).json()
  assert.deepEqual(signCalls(calls).map(call => call.body.paths), [[photoKey('a.jpg')]])
  assert.deepEqual(data.target_snapshot.images, [publicPhoto('a.jpg', OTHER), signedPhoto(photoKey('a.jpg')), 'https://elsewhere.test/a.jpg'])
  assert.equal(data.target_image, publicPhoto('c.jpg', OTHER))

  const none = await setup({ row, stored: { ...snapshot, images: [publicPhoto('a.jpg', OTHER)] }, sign: moved(['a.jpg']) })
  assert.equal((await none.handler(request())).status, 200)
  assert.deepEqual(signCalls(none.calls), [])
})

test('control: a security administrator is refused and nothing is signed', async () => {
  const row = { ...detail, target_user_id: AUTHOR, target_image: publicPhoto('a.jpg') }
  const { handler, calls } = await setup({ role: 'security_admin', row, stored: { ...snapshot, images: [publicPhoto('a.jpg')] }, sign: moved(['a.jpg']) })
  assert.equal((await handler(request())).status, 403)
  assert.deepEqual(signCalls(calls), [])
})

test('control: message, reply and person reports ask for no address', async () => {
  for (const [target_type, stored] of [
    ['message', { content: 'A reported message', message_type: 'text' }],
    ['comment', { content: 'A reported reply' }],
    ['user', snapshot],
  ]) {
    const row = { ...detail, target_type, target_user_id: AUTHOR, target_image: publicPhoto('a.jpg') }
    const { handler, calls } = await setup({ row, stored, sign: moved(['a.jpg']) })
    const response = await handler(request())
    assert.equal(response.status, 200)
    assert.equal((await response.json()).data.target_image, publicPhoto('a.jpg'), target_type)
    assert.deepEqual(signCalls(calls), [], target_type)
  }
})
