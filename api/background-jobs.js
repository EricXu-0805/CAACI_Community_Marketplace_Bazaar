import { releasedCron } from './_cron-release.js'
import { moderateVideoJob } from './_video-moderation.js'
import { moderationObjectKeys, mediaMoveSucceeded, mediaCachePurgeAccepted } from './_moderation-media.js'
import { deploymentBoundaryResponse, evaluateDeploymentBoundary } from './_deployment-boundary.js'
import { reportToSentry } from './_sentry-report.js'
import { translatePublicContent } from './_public-content-translation.js'
import { translateListing } from './_listing-translation.js'
import { syncCaaciEvents } from './_community-events-sync.js'

export const config = { runtime: 'edge' }

// Bounded recovery for atomic database outboxes. All credentials stay server-side.

function env(name, fallback = '') {
  return process.env[name] || fallback
}

const SUPABASE_URL = env('SUPABASE_URL', env('VITE_SUPABASE_URL'))
const SERVICE_KEY = env('SUPABASE_SECRET_KEY', env('SUPABASE_SERVICE_ROLE_KEY'))
const CRON_SECRET = env('CRON_SECRET')
const CALL_TIMEOUT_MS = 5_000
const RUN_TIMEOUT_MS = 25_000
const MAX_RESPONSE_BYTES = 256 * 1024
const RETRY_AFTER_SECONDS = 600
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

function json(body, status = 200, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
      ...headers,
    },
  })
}

function retryable(body) {
  return json(body, 503, { 'Retry-After': String(RETRY_AFTER_SECONDS) })
}

function bearerToken(request) {
  const match = /^Bearer ([^\s]+)$/i.exec(request.headers.get('authorization') || '')
  return match?.[1] || ''
}

async function timingSafeSecretEqual(provided, expected) {
  const encoder = new TextEncoder()
  const [providedHash, expectedHash] = await Promise.all([
    crypto.subtle.digest('SHA-256', encoder.encode(String(provided || ''))),
    crypto.subtle.digest('SHA-256', encoder.encode(String(expected || ''))),
  ])
  const left = new Uint8Array(providedHash)
  const right = new Uint8Array(expectedHash)
  let mismatch = left.length ^ right.length
  for (let index = 0; index < left.length; index += 1) mismatch |= left[index] ^ right[index]
  return mismatch === 0 && typeof provided === 'string' && provided.length > 0
}

function serviceOrigin() {
  if (!SUPABASE_URL || !SERVICE_KEY || !CRON_SECRET) return null
  try {
    const url = new URL(SUPABASE_URL)
    const localHttp = url.protocol === 'http:'
      && (url.hostname === 'localhost' || url.hostname === '127.0.0.1')
    if (url.username || url.password || (url.protocol !== 'https:' && !localHttp)) return null
    url.pathname = '/'
    url.search = ''
    url.hash = ''
    return url
  } catch {
    return null
  }
}

function supabaseHeaders(key, authorization = '', extra = {}) {
  const headers = { apikey: key, ...extra }
  if (authorization) headers.Authorization = authorization
  else if (!/^sb_(?:publishable|secret)_/.test(key)) headers.Authorization = `Bearer ${key}`
  return headers
}

function serviceHeaders(extra = {}) {
  return supabaseHeaders(SERVICE_KEY, '', extra)
}

async function readLimited(response) {
  if (!response.body) return ''
  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let total = 0
  let text = ''
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      total += value.byteLength
      if (total > MAX_RESPONSE_BYTES) throw new Error('response_too_large')
      text += decoder.decode(value, { stream: true })
    }
    return text + decoder.decode()
  } catch (error) {
    await reader.cancel().catch(() => {})
    throw error
  } finally {
    reader.releaseLock()
  }
}

async function serviceCall(url, init, timeoutMs) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const response = await fetch(url, {
      ...init,
      redirect: 'manual',
      signal: controller.signal,
    })
    if (response.type === 'opaqueredirect' || response.status === 0
        || response.redirected || (response.status >= 300 && response.status < 400)) {
      throw new Error('provider_redirect')
    }
    const rawLength = response.headers.get('content-length')
    if (rawLength && /^\d+$/.test(rawLength) && Number(rawLength) > MAX_RESPONSE_BYTES) {
      await response.body?.cancel().catch(() => {})
      throw new Error('response_too_large')
    }
    const text = await readLimited(response)
    return { response, text }
  } catch (error) {
    if (controller.signal.aborted || error?.name === 'AbortError') {
      throw new Error('provider_timeout')
    }
    throw error
  } finally {
    clearTimeout(timer)
  }
}

function parseJson(text) {
  try { return JSON.parse(text) } catch { throw new Error('provider_malformed') }
}

function safeFailureCode(error) {
  // Never log arbitrary fetch errors: their messages can include URLs,
  // credentials or provider response content. Only our fixed codes survive.
  try {
    const code = error?.message
    if (typeof code === 'string' && (
      /^(?:provider_(?:timeout|redirect|malformed)|response_too_large|run_deadline_exceeded|claim_invalid|media_lease_lost|listing_batch_invalid|backlog_invalid)$/.test(code)
      || /^provider_status_[45]\d{2}$/.test(code)
    )) return code
  } catch { /* An untrusted error object must not break failure handling. */ }
  return 'unexpected_failure'
}

async function rpc(origin, name, args, timeoutMs) {
  const url = new URL(`/rest/v1/rpc/${name}`, origin)
  const { response, text } = await serviceCall(url, {
    method: 'POST',
    headers: serviceHeaders({
      Accept: 'application/json',
      'Content-Type': 'application/json',
    }),
    body: JSON.stringify(args),
  }, timeoutMs)
  if (!response.ok) throw new Error(`provider_status_${response.status}`)
  return parseJson(text)
}

async function handleRequest(request) {
  if (request.method !== 'GET') return json({ error: 'method_not_allowed' }, 405, { Allow: 'GET' })
  const origin = serviceOrigin()
  if (!origin) return retryable({ error: 'not_configured' })
  if (!(await timingSafeSecretEqual(bearerToken(request), CRON_SECRET))) return json({ error: 'unauthorized' }, 401)
  const startedAt = Date.now()
  const deadline = startedAt + RUN_TIMEOUT_MS
  const timeLeft = () => {
    const remaining = deadline - Date.now()
    if (remaining <= 0) throw new Error('run_deadline_exceeded')
    return Math.min(CALL_TIMEOUT_MS, remaining)
  }
  let operation = 'start'
  const call = (name, args = {}, timeoutMs) => {
    operation = name
    return rpc(origin, name, args, timeoutMs == null ? timeLeft() : Math.min(timeoutMs, timeLeft()))
  }
  const counts = { listing_batches: 0, notifications: 0, media_completed: 0, media_retried: 0, media_cancelled: 0 }
  let communitySync = null
  try {
    if (process.env.CHAT_VIDEO_MODERATION_ENABLED === 'true') {
      const video = await moderateVideoJob({ call, request: serviceCall, origin: origin.href, serviceHeaders, timeoutMs: timeLeft() })
      counts.video_state = video.state
      if (['review', 'failed'].includes(video.state)) await reportToSentry('api/background-jobs', 'private video review needs attention', { state: video.state })
    }
    // Reserve time for both kinds of work. Each object has its own lease, so a
    // single bad upload cannot delay all later evidence or listing reminders.
    for (let i = 0; i < 3 && deadline - Date.now() > 10_000; i++) {
      const job = await call('claim_moderation_media_job')
      if (job === null) break
      if (job?.cancelled === true) { counts.media_cancelled++; continue }
      if (!job || !UUID_RE.test(job.id || '') || !UUID_RE.test(job.lease_token || '') ||
          !UUID_RE.test(job.owner_id || '') || typeof job.image_url !== 'string') throw new Error('claim_invalid')
      const key = moderationObjectKeys([job.image_url], job.owner_id, origin.href)[0]
      let outcome = 'invalid_reference'
      if (key) {
        outcome = 'storage_unavailable'
        try {
          const { response, text } = await serviceCall(new URL('/storage/v1/object/move', origin), {
            method: 'POST', headers: serviceHeaders({ 'Content-Type': 'application/json' }),
            body: JSON.stringify({ bucketId: 'item-images', sourceKey: key,
              destinationBucket: 'moderation-evidence', destinationKey: key }),
          }, timeLeft())
          if (mediaMoveSucceeded(response, text)) {
            const purge = await serviceCall(new URL(`/storage/v1/cdn/item-images/${key.split('/').map(encodeURIComponent).join('/')}`, origin), {
              method: 'DELETE', headers: serviceHeaders(),
            }, timeLeft())
            if (mediaCachePurgeAccepted(purge.response, purge.text)) outcome = 'complete'
          }
        } catch { /* Persist a retry after timeout, redirect, or provider failure. */ }
      }
      if (await call('finish_moderation_media_job', {
        id_in: job.id, lease_in: job.lease_token, outcome_in: outcome,
      }) !== true) throw new Error('media_lease_lost')
      if (outcome === 'complete') counts.media_completed++
      else if (outcome === 'invalid_reference') counts.media_cancelled++
      else counts.media_retried++
    }
    const translationEnabled = process.env.LISTING_ENGLISH_AUTOTRANSLATE === '1' && Boolean(process.env.OPENAI_API_KEY)
    for (let i = 0; i < 100 && deadline - Date.now() > (translationEnabled ? 15_000 : 5_000); i++) {
      const batch = await call('process_listing_notification_job', { batch_size_in: 200 })
      if (!batch || typeof batch.worked !== 'boolean' || !Number.isInteger(batch.scanned) ||
          batch.scanned < 0 || batch.scanned > 200 || !Number.isInteger(batch.inserted) ||
          batch.inserted < 0 || batch.inserted > batch.scanned) throw new Error('listing_batch_invalid')
      if (!batch.worked) break
      counts.listing_batches++
      counts.notifications += batch.inserted
    }
    // Alternate the first queue each minute. A slow listing provider must not
    // permanently starve public posts, and vice versa. Keep the same bounded
    // maximum of one job per queue per run and reserve cleanup time.
    const translationQueues = Math.floor(Date.now() / 60_000) % 2
      ? ['public', 'listing'] : ['listing', 'public']
    // A translation that failed six times stays failed until its text changes
    // or an operator resets it, and this route runs every minute. Only the run
    // that started in the first minute of a UTC hour alerts; every other run
    // logs the count. That run reads both queues even when one gets no turn:
    // the first minute of an hour puts listing first, so a backlog would
    // otherwise keep the public count out of every alert.
    const topOfHour = Math.floor(startedAt / 60_000) % 60 === 0
    for (const queue of translationQueues) {
      if (!translationEnabled) continue
      const isPublic = queue === 'public'
      const prefix = isPublic ? 'public_translation' : 'translation'
      if (deadline - Date.now() > 12_000) {
        const translate = isPublic ? translatePublicContent : translateListing
        const result = await translate({ key: process.env.OPENAI_API_KEY, call, request: serviceCall,
          timeoutMs: Math.min(isPublic ? 10_000 : 8000, deadline-Date.now()-5000) })
        counts[`${prefix}_state`] = result.state
        if (isPublic && result.reason) {
          counts.public_translation_reason = result.reason
          console.warn('[background-jobs] translation try failed', { queue, reason: result.reason })
        }
      } else if (!topOfHour) continue
      const status = await call(isPublic ? 'public_content_translation_status' : 'listing_translation_status')
      if (!status || !['pending','failed'].every(k => Number.isSafeInteger(status[k]) && status[k]>=0)) throw new Error('backlog_invalid')
      counts[`${prefix}_pending`] = status.pending
      counts[`${prefix}_failed`] = status.failed
      if (status.failed) {
        console.error('[background-jobs] translation needs attention', { queue, failedCount: status.failed })
        if (topOfHour) await reportToSentry('api/background-jobs',
          isPublic ? 'public translation needs attention' : 'listing translation needs attention', { failedCount: status.failed })
      }
    }
    // Sweep only database-claimed, unreferenced private uploads. Claims block
    // later message attachment and survive provider timeouts for safe retries.
    for(let i=0;i<3 && deadline-Date.now()>5_000;i++) {
      const orphan=await call('claim_chat_media_orphan')
      if(orphan===null) break
      if(!orphan || typeof orphan.name!=='string' || !/^items\/[0-9a-f-]{36}\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.(jpg|png|webp|gif|mp4|mov|webm)$/.test(orphan.name)) throw new Error('claim_invalid')
      const {response}=await serviceCall(new URL('/storage/v1/object/chat-media',origin),{
        method:'DELETE',headers:serviceHeaders({'Content-Type':'application/json'}),
        body:JSON.stringify({prefixes:[orphan.name]}),
      },timeLeft())
      if(!response.ok) throw new Error(`provider_status_${response.status}`)
      if(await call('finish_chat_media_orphan',{name_in:orphan.name})!==true) throw new Error('media_lease_lost')
    }
    if (process.env.COMMUNITY_SYNC_CAACI_EVENTS === '1') {
      if (deadline - Date.now() > 12_000) {
        communitySync = await syncCaaciEvents({ deadline, call, fetch })
        counts.community_events_sync = communitySync.outcome
      } else counts.community_events_sync = 'skipped_budget'
    }
    await call('purge_completed_background_jobs', { limit_in: 500 })
    const backlog = await call('background_job_status')
    if (!backlog || !['listing_pending','listing_oldest_seconds','media_pending','media_failed'].every(
      name => Number.isSafeInteger(backlog[name]) && backlog[name] >= 0,
    )) throw new Error('backlog_invalid')
    if (counts.media_retried || backlog.media_failed) {
      console.error('[background-jobs] media needs retry', {
        retryCount: counts.media_retried, failedCount: backlog.media_failed,
      })
      await reportToSentry('api/background-jobs', 'moderation media needs retry', {
        retryCount: counts.media_retried, failedCount: backlog.media_failed,
      })
    }
    if (communitySync && (communitySync.outcome === 'failed' || communitySync.outcome === 'partial' || communitySync.rejected > 0)) {
      await reportToSentry('api/background-jobs', 'community events sync needs attention', {
        outcome: communitySync.outcome, code: communitySync.code, rejected: communitySync.rejected,
      })
    }
    return json({ success: backlog.media_failed === 0, ...counts, backlog }, backlog.media_failed ? 503 : 200)
  } catch (error) {
    const diagnostic = { operation, code: safeFailureCode(error), ...counts }
    console.error('[background-jobs] worker incomplete', diagnostic)
    await reportToSentry('api/background-jobs', 'background worker incomplete', diagnostic)
    return retryable({ error: 'background_work_incomplete', ...counts })
  }
}

export default async function handler(request) {
  const boundary = evaluateDeploymentBoundary({ supabaseUrl: SUPABASE_URL })
  const deploymentError = deploymentBoundaryResponse(boundary)
  if (deploymentError) return deploymentError
  return releasedCron(request, 'background-jobs', handleRequest, boundary)
}
