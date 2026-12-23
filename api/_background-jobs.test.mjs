// Leading underscore prevents Vercel from treating this test as an API Function.
import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { readFile } from 'node:fs/promises'
import { inlineSharedApiImports } from './_test-module-loader.mjs'

const API_URL = new URL('./background-jobs.js', import.meta.url)
const CRON_SECRET = 'background-jobs-cron-secret'
const SERVICE_KEY = 'background-jobs-service-key'
const ENV_KEYS = [
  'SUPABASE_URL', 'VITE_SUPABASE_URL', 'SUPABASE_SECRET_KEY',
  'SUPABASE_SERVICE_ROLE_KEY', 'CRON_SECRET', 'OPENAI_API_KEY', 'LISTING_ENGLISH_AUTOTRANSLATE',
  // Without these the failure paths would POST to a developer's real Sentry
  // and break the fetch-call assertions below.
  'SENTRY_DSN', 'VITE_SENTRY_DSN',
]
const originalEnv = new Map(ENV_KEYS.map(key => [key, process.env[key]]))
const originalFetch = globalThis.fetch
const originalConsoleError = console.error
const originalNow = Date.now
let importNonce = 0


afterEach(() => {
  for (const key of ENV_KEYS) {
    const value = originalEnv.get(key)
    if (value == null) delete process.env[key]
    else process.env[key] = value
  }
  globalThis.fetch = originalFetch
  console.error = originalConsoleError
  Date.now = originalNow
})

async function loadHandler(overrides = {}) {
  for (const key of ENV_KEYS) delete process.env[key]
  Object.assign(process.env, {
    SUPABASE_URL: 'https://supabase.test',
    SUPABASE_SERVICE_ROLE_KEY: SERVICE_KEY,
    CRON_SECRET,
    ...overrides,
  })
  const source = await readFile(API_URL, 'utf8')
  const encoded = Buffer.from(inlineSharedApiImports(source)).toString('base64')
  return (await import(`data:text/javascript;base64,${encoded}#background-jobs-${importNonce++}`)).default
}

function request({ method = 'GET', secret = CRON_SECRET } = {}) {
  return new Request('https://app.test/api/background-jobs', {
    method,
    headers: secret == null ? {} : { Authorization: `Bearer ${secret}` },
  })
}

function response(payload, status = 200) {
  return new Response(typeof payload === 'string' ? payload : JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

const ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const TOKEN = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
const OWNER = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'
const IMAGE = `https://supabase.test/storage/v1/object/public/item-images/items/${OWNER}/test.png`
const JOB = { id: ID, lease_token: TOKEN, owner_id: OWNER, image_url: IMAGE }
const BACKLOG = { listing_pending: 0, listing_oldest_seconds: 0, media_pending: 0, media_failed: 0 }

function mock(options = {}) {
  const calls=[]
  const jobs=[...(options.jobs || [])]
  const orphans=[...(options.orphans || [])]
  const batches=[...(options.batches || [])]
  globalThis.fetch=async (input,init={}) => {
    const url=new URL(String(input))
    const body=init.body ? JSON.parse(init.body) : null
    calls.push({url,body,init})
    if(url.pathname.endsWith('/claim_public_content_translation')) return response(null)
    if(url.pathname.endsWith('/public_content_translation_status')) return response(options.publicTranslationStatus ?? {pending:0,failed:0})
    if(url.pathname.endsWith('/claim_listing_translation')) return response(options.translationJob ?? null)
    if(url.pathname.endsWith('/finish_listing_translation')) return response(true)
    if(url.pathname.endsWith('/listing_translation_status')) return response(options.translationStatus ?? {pending:0,failed:0})
    if(url.hostname==='api.openai.com') return response({choices:[{finish_reason:'stop',message:{content:JSON.stringify({title:'Desk',description:'Good condition'})}}]})
    if(url.pathname.endsWith('/claim_chat_media_orphan')) return response(orphans.shift() ?? null)
    if(url.pathname.endsWith('/finish_chat_media_orphan')) return response(options.orphanFinish ?? true)
    if(url.pathname==='/storage/v1/object/chat-media') return response({},options.orphanDeleteStatus || 200)
    if(url.pathname.endsWith('/claim_moderation_media_job')) return response(jobs.shift() ?? null)
    if(url.pathname.endsWith('/finish_moderation_media_job')) return response(options.finish ?? true)
    if(url.pathname.endsWith('/process_listing_notification_job')) return response(batches.shift() ?? options.repeatBatch ?? {worked:false,scanned:0,inserted:0})
    if(url.pathname.endsWith('/purge_completed_background_jobs')) return response(0)
    if(url.pathname.endsWith('/background_job_status')) return response(options.backlog || BACKLOG)
    if(url.pathname.startsWith('/storage/v1/cdn/item-images/')) return response(options.purgeBody ?? {message:'success'},options.purgeStatus || 200)
    if(url.pathname==='/storage/v1/object/move') {
      if(options.moveThrow) throw new Error('untrusted provider credentials and object detail')
      return response(options.moveBody || {}, options.moveStatus || 200)
    }
    throw new Error(`unexpected call ${url.pathname}`)
  }
  return calls
}

test('worker rejects unauthorized, wrong-method and unconfigured requests without touching data', async () => {
  const logs = []
  console.error = (...args) => logs.push(args)
  for(const [env,req,status] of [
    [{},request({secret:null}),401],[{},request({secret:'wrong'}),401],
    [{},request({method:'POST'}),405],[{CRON_SECRET:''},request(),503],
    [{SUPABASE_URL:''},request(),503],
  ]) {
    const calls=mock();const handler=await loadHandler(env)
    assert.equal((await handler(req)).status,status);assert.equal(calls.length,0)
  }
  assert.deepEqual(logs, [], 'public callers cannot inject worker diagnostics')
})

test('worker diagnostics identify the failed operation without exposing upstream content', async () => {
  const secret = 'private-photo.png user@example.test bearer-private-token'
  for (const [failure, expected] of [
    [() => response(secret, 503), 'provider_status_503'],
    [() => response(secret), 'provider_malformed'],
    [() => { throw new DOMException(secret, 'AbortError') }, 'provider_timeout'],
    [() => { throw new Error(secret) }, 'unexpected_failure'],
    [() => { throw new Error('provider_status_503 ' + secret) }, 'unexpected_failure'],
    [() => { throw { get message() { throw new Error(secret) } } }, 'unexpected_failure'],
  ]) {
    const logs = [], events = []
    console.error = (...args) => logs.push(args)
    const handler = await loadHandler({ SENTRY_DSN: 'https://public@sentry.test/1' })
    globalThis.fetch = async (input, init) => {
      const url = new URL(String(input))
      if (url.hostname === 'sentry.test') { events.push(JSON.parse(init.body)); return response({}) }
      if (url.pathname.endsWith('/claim_moderation_media_job')) return response(null)
      assert.ok(url.pathname.endsWith('/process_listing_notification_job'))
      return failure()
    }
    const result = await handler(request())
    const body = await result.text()
    assert.equal(result.status, 503)
    assert.equal(result.headers.get('Retry-After'), '600')
    assert.equal(logs.length, 1)
    assert.equal(events.length, 1)
    assert.equal(logs[0][1].operation, 'process_listing_notification_job')
    assert.equal(logs[0][1].code, expected)
    assert.deepEqual(events[0].extra, logs[0][1])
    assert.doesNotMatch(body, /operation|provider_status/)
    assert.doesNotMatch(JSON.stringify({ logs, events, body }), /private-photo|user@example|bearer-private-token/)
  }
})
test('leased evidence moves only its own key and acknowledges the exact lease', async () => {
  const calls=mock({jobs:[JOB],batches:[{worked:true,scanned:200,inserted:150}]})
  const handler=await loadHandler();const result=await handler(request())
  assert.equal(result.status,200)
  assert.deepEqual(await result.json(),{success:true,listing_batches:1,notifications:150,media_completed:1,media_retried:0,media_cancelled:0,backlog:BACKLOG})
  assert.deepEqual(calls.find(c=>c.url.pathname==='/storage/v1/object/move').body,{
    bucketId:'item-images',sourceKey:`items/${OWNER}/test.png`,destinationBucket:'moderation-evidence',destinationKey:`items/${OWNER}/test.png`,
  })
  assert.deepEqual(calls.find(c=>c.url.pathname.endsWith('/finish_moderation_media_job')).body,{
    id_in:ID,lease_in:TOKEN,outcome_in:'complete',
  })
  assert.equal(calls.filter(c=>c.url.pathname===`/storage/v1/cdn/item-images/items/${OWNER}/test.png`).length,1)
  assert.ok(calls.every(c=>c.init.redirect==='manual'))
  assert.ok(calls.every(c=>new Headers(c.init.headers).get('apikey')===SERVICE_KEY))
})
test('hostile URLs and other owners are cancelled without storage requests', async () => {
  for(const url of [IMAGE.replace('supabase.test','evil.test'),IMAGE.replace(OWNER,ID),
    IMAGE.replace('test.png','../../banners/test.png'),IMAGE.replace('test.png','%2e%2e%2fbanners%2fx.png'),
    IMAGE.replace('test.png','bad%00.png'),'not a URL']) {
    const calls=mock({jobs:[{...JOB,image_url:url}]});const handler=await loadHandler()
    assert.equal((await handler(request())).status,200)
    assert.equal(calls.filter(c=>c.url.pathname.startsWith('/storage/')).length,0)
    assert.equal(calls.find(c=>c.url.pathname.endsWith('/finish_moderation_media_job')).body.outcome_in,'invalid_reference')
  }
})
test('provider failure and redirect persist retries, exposing no private path or provider message', async () => {
  console.error=()=>{}
  for(const options of [{moveThrow:true},{moveStatus:503},{moveStatus:302},{moveStatus:400,moveBody:{error:'other',statusCode:'404'}}]) {
    const calls=mock({...options,jobs:[JOB]});const handler=await loadHandler()
    const result=await handler(request());const raw=await result.text()
    assert.equal(JSON.parse(raw).media_retried,1)
    assert.doesNotMatch(raw,/test.png|untrusted|cccccccc/)
    assert.equal(calls.find(c=>c.url.pathname.endsWith('/finish_moderation_media_job')).body.outcome_in,'storage_unavailable')
  }
})
test('a replay with a missing public source completes instead of retrying forever', async () => {
  for(const options of [{moveStatus:404},{moveStatus:400,moveBody:{statusCode:'404',error:'not_found',message:'Object not found'}}]) {
    mock({...options,jobs:[JOB]});const handler=await loadHandler()
    assert.equal((await (await handler(request())).json()).media_completed,1)
  }
})
test('a moved image stays retryable until exact-path cache invalidation is accepted', async () => {
  console.error=()=>{}
  const calls=mock({jobs:[JOB],purgeStatus:503});const handler=await loadHandler()
  const result=await (await handler(request())).json()
  assert.equal(result.media_completed,0);assert.equal(result.media_retried,1)
  assert.equal(calls.find(c=>c.url.pathname.endsWith('/finish_moderation_media_job')).body.outcome_in,'storage_unavailable')
})
test('a malformed successful purge response cannot acknowledge image processing',async()=>{
  console.error=()=>{}
  mock({jobs:[JOB],purgeBody:'<html>not a receipt</html>'});const handler=await loadHandler()
  const result=await (await handler(request())).json()
  assert.equal(result.media_completed,0);assert.equal(result.media_retried,1)
})
test('a lost lease or malformed claim returns retryable failure and cannot report completion', async () => {
  console.error=()=>{}
  for(const options of [{jobs:[JOB],finish:false},{jobs:[{...JOB,lease_token:'bad'}]}]) {
    const calls=mock(options);const handler=await loadHandler();const result=await handler(request())
    assert.equal(result.status,503);assert.equal((await result.json()).media_completed,0)
    assert.equal(calls.filter(c=>c.url.pathname.endsWith('/process_listing_notification_job')).length,0)
  }
})
test('restored content cancels without storage work', async () => {
  const calls=mock({jobs:[{cancelled:true}]});const handler=await loadHandler()
  assert.equal((await (await handler(request())).json()).media_cancelled,1)
  assert.equal(calls.filter(c=>c.url.pathname.startsWith('/storage/')).length,0)
})
test('each invocation has bounded claims and batches even with a full backlog', async () => {
  const calls=mock({jobs:Array(10).fill(JOB),repeatBatch:{worked:true,scanned:200,inserted:200}})
  const handler=await loadHandler();const result=await handler(request())
  assert.equal(result.status,200)
  assert.equal(calls.filter(c=>c.url.pathname.endsWith('/claim_moderation_media_job')).length,3)
  assert.equal(calls.filter(c=>c.url.pathname.endsWith('/process_listing_notification_job')).length,100)
})
test('terminal media failure is visible to cron monitoring and does not leak the failed object', async () => {
  console.error=()=>{};mock({backlog:{...BACKLOG,media_failed:1}})
  const handler=await loadHandler();const result=await handler(request())
  assert.equal(result.status,503);assert.equal((await result.json()).success,false)
})
test('background worker has an every-minute production schedule', async () => {
  const vercel=JSON.parse(await readFile(new URL('../vercel.json',import.meta.url),'utf8'))
  assert.deepEqual(vercel.crons.filter(job=>job.path==='/api/background-jobs'),[{path:'/api/background-jobs',schedule:'* * * * *'}])
})

test('orphan cleanup deletes only claimed private objects and requires authoritative acknowledgement',async()=>{
 const name=`items/${OWNER}/${ID}/${TOKEN}.mp4`
 for(const [options,status] of [[{},200],[{orphanDeleteStatus:503},503],[{orphanFinish:false},503]]){
  const calls=mock({...options,orphans:[{name}]});const handler=await loadHandler()
  assert.equal((await handler(request())).status,status)
  const deletion=calls.find(c=>c.url.pathname==='/storage/v1/object/chat-media')
  assert.deepEqual(deletion.body,{prefixes:[name]})
  assert.equal(calls.some(c=>c.url.pathname.endsWith('/finish_chat_media_orphan')),options.orphanDeleteStatus!==503)
 }
})
test('orphan cleanup rejects attacker-controlled object paths before a storage request',async()=>{
 const calls=mock({orphans:[{name:'../item-images/private.jpg'}]});const handler=await loadHandler()
 assert.equal((await handler(request())).status,503)
 assert.equal(calls.some(c=>c.url.pathname==='/storage/v1/object/chat-media'),false)
})

test('configured translation worker completes its lease and reports counts without exposing content',async()=>{
 const calls=mock({translationJob:{id:ID,lease:TOKEN,revision:2,title:'书桌',description:'状况很好',title_needed:true,description_needed:true}})
 const handler=await loadHandler({OPENAI_API_KEY:'synthetic-private-key',LISTING_ENGLISH_AUTOTRANSLATE:'1'});const res=await handler(request());const body=await res.json()
 assert.equal(res.status,200);assert.equal(body.translation_state,'complete');assert.equal(body.translation_pending,0)
 assert.equal(calls.filter(c=>c.url.hostname==='api.openai.com').length,1)
 assert.equal(calls.find(c=>c.url.pathname.endsWith('/finish_listing_translation')).body.revision_in,2)
 assert.doesNotMatch(JSON.stringify(body),/书桌|状况|private-key|Desk/)
 assert.ok(calls.some(c=>c.url.pathname.endsWith('/claim_chat_media_orphan')),'media cleanup still runs')
})
test('malformed translation queue monitoring fails closed',async()=>{
 console.error=()=>{};mock({translationStatus:{pending:'wrong',failed:0}})
 const handler=await loadHandler({OPENAI_API_KEY:'synthetic-private-key',LISTING_ENGLISH_AUTOTRANSLATE:'1'})
 assert.equal((await handler(request())).status,503)
})

test('an existing provider key alone never activates automatic listing translation',async()=>{
 for (const flag of [undefined,'0','true']) {
  const calls=mock()
  const handler=await loadHandler({OPENAI_API_KEY:'synthetic-private-key',...(flag?{LISTING_ENGLISH_AUTOTRANSLATE:flag}:{})})
  assert.equal((await handler(request())).status,200)
  assert.equal(calls.some(c=>c.url.hostname==='api.openai.com'||c.url.pathname.endsWith('/claim_listing_translation')),false)
  assert.ok(calls.some(c=>c.url.pathname.endsWith('/process_listing_notification_job')))
 }
})

test('a busy first queue cannot permanently starve the other translation queue',async()=>{
 for (const minute of [2,3]) {
  let now=minute*60_000
  Date.now=()=>now
  const calls=mock({translationJob:{id:ID,lease:TOKEN,revision:2,title:'书桌',description:'状况很好',title_needed:true,description_needed:true}})
  const baseFetch=globalThis.fetch
  globalThis.fetch=async(input,init)=>{
   const value=await baseFetch(input,init)
   // Model other completed work plus slow upstream, without sleeping.
   if(String(input).includes('api.openai.com'))now+=14_000
   return value
  }
  const handler=await loadHandler({OPENAI_API_KEY:'synthetic-private-key',LISTING_ENGLISH_AUTOTRANSLATE:'1'})
  assert.equal((await handler(request())).status,200)
  const claims=calls.filter(c=>/\/claim_(?:listing|public_content)_translation$/.test(c.url.pathname))
  assert.ok(claims[0].url.pathname.endsWith(minute%2?'/claim_public_content_translation':'/claim_listing_translation'))
  if(minute%2)assert.equal(claims.length,2)
  assert.ok(calls.some(c=>c.url.pathname.endsWith('/claim_chat_media_orphan')))
 }
})

/* D-68 P7: a translation that failed six times stays failed until an operator
   resets it, and this route runs every minute, so its alert reached Sentry
   every minute. Only the run that starts in the first minute of a UTC hour
   raises it now; every other run logs the count. That run reads both queues
   even when one of them gets no turn, because the first minute of an hour
   always puts listing first and a backlog would hide the public count. */
const NOON = Date.UTC(2026, 11, 22, 12, 0, 0)
const FAILED_TRANSLATIONS = {
  translationStatus: { pending: 0, failed: 2 },
  publicTranslationStatus: { pending: 1, failed: 3 },
}

async function translationRun(startedAt, options, providerMs = 0) {
  let now = startedAt
  Date.now = () => now
  const logs = [], events = []
  console.error = (...args) => logs.push(args)
  const calls = mock(options)
  const baseFetch = globalThis.fetch
  globalThis.fetch = async (input, init) => {
    const url = new URL(String(input))
    if (url.hostname === 'sentry.example.test') {
      const { message, level, extra } = JSON.parse(init.body)
      events.push({ message, level, extra })
      return response({})
    }
    const value = await baseFetch(input, init)
    // Model a slow provider without sleeping.
    if (url.hostname === 'api.openai.com') now += providerMs
    return value
  }
  const handler = await loadHandler({
    OPENAI_API_KEY: 'synthetic-private-key', LISTING_ENGLISH_AUTOTRANSLATE: '1',
    SENTRY_DSN: 'https://public@sentry.example.test/1',
  })
  const result = await handler(request())
  return { status: result.status, body: await result.json(), calls, logs, events }
}

test('the run that starts in the first minute of a UTC hour alerts on failed translations', async () => {
  const { status, events } = await translationRun(NOON + 17_000, FAILED_TRANSLATIONS)
  assert.equal(status, 200)
  assert.deepEqual(events, [
    { message: 'listing translation needs attention', level: 'error', extra: { failedCount: 2 } },
    { message: 'public translation needs attention', level: 'error', extra: { failedCount: 3 } },
  ])
})

test('a run that starts in any other minute logs failed translations and sends no alert', async () => {
  const { status, body, logs, events } = await translationRun(NOON + 77_000, FAILED_TRANSLATIONS)
  assert.equal(status, 200)
  assert.deepEqual(events, [])
  assert.deepEqual(logs.map(([, detail]) => detail), [
    { queue: 'public', failedCount: 3 },
    { queue: 'listing', failedCount: 2 },
  ])
  assert.deepEqual([body.translation_failed, body.public_translation_failed], [2, 3])
})

test('the hourly run still reports the public queue when listing translation used up the time', async () => {
  const { status, calls, events } = await translationRun(NOON + 17_000, {
    translationJob: {
      id: ID, lease: TOKEN, revision: 2, title: '\u4e66\u684c', description: '\u72b6\u51b5\u5f88\u597d',
      title_needed: true, description_needed: true,
    },
    publicTranslationStatus: { pending: 4, failed: 3 },
  }, 14_000)
  assert.equal(status, 200)
  // The public queue got no turn on this run, and its count is reported anyway.
  assert.equal(calls.some(c => c.url.pathname.endsWith('/claim_public_content_translation')), false)
  assert.deepEqual(events, [
    { message: 'public translation needs attention', level: 'error', extra: { failedCount: 3 } },
  ])
})
