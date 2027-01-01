import { releasedCron } from './_cron-release.js'
import { deploymentBoundaryResponse, evaluateDeploymentBoundary } from './_deployment-boundary.js'
import { reportToSentry } from './_sentry-report.js'

export const config = { runtime: 'edge' }

/*
 * Off-platform notification digest (the biggest retention leak: notifications
 * were in-app only). Reads un-emailed, still unread notification rows via the
 * service key, groups per user, sends each user a digest via Resend, and marks
 * the rows emailed_at so they're never sent twice. Intended to run on a daily
 * Vercel cron (see vercel.json), but is also safe to hit manually for testing.
 *
 * SAFETY — this sends real email, so the gate is deliberately paranoid:
 *   · Requires Authorization: Bearer ${CRON_SECRET} (timing-safe). If
 *     CRON_SECRET is unset the route refuses everything.
 *   · DIGEST_TEST_EMAIL set  → sends deterministic synthetic sample rows to
 *     that one address. Production notification content is never previewed.
 *   · DIGEST_TEST_EMAIL unset AND DIGEST_LIVE !== 'true' → refuses to send.
 *     So the only way to email real users is to explicitly set DIGEST_LIVE=true
 *     AND clear DIGEST_TEST_EMAIL — two deliberate actions. Default is inert.
 *
 * Env (set in Vercel): SUPABASE_URL, SUPABASE_SECRET_KEY (preferred; legacy
 * SUPABASE_SERVICE_ROLE_KEY remains a rolling fallback),
 * RESEND_API_KEY, CRON_SECRET, DIGEST_TEST_EMAIL (test), DIGEST_LIVE ('true' to
 * go live), DIGEST_FROM (sender on the Resend-verified illinimarket.com domain;
 * defaults to "玉米地 Cornfield <noreply@send.illinimarket.com>").
 */

function env(name, fallback = '') { return process.env[name] || fallback }
const DEFAULT_APP_URL = 'https://illinimarket.com'

function strictAppOrigin(value) {
  try {
    const parsed = new URL(value)
    if (
      parsed.protocol !== 'https:' || parsed.username || parsed.password ||
      parsed.pathname !== '/' || parsed.search || parsed.hash
    ) return ''
    return parsed.origin
  } catch {
    return ''
  }
}

const SUPABASE_URL = env('SUPABASE_URL', env('VITE_SUPABASE_URL'))
const SERVICE_KEY = env('SUPABASE_SECRET_KEY', env('SUPABASE_SERVICE_ROLE_KEY'))
const RESEND_API_KEY = env('RESEND_API_KEY')
const CRON_SECRET = env('CRON_SECRET')
const TEST_EMAIL = env('DIGEST_TEST_EMAIL')
const LIVE = env('DIGEST_LIVE') === 'true'
const EXPLICIT_APP_URL = env('DEPLOYMENT_APP_ORIGIN', env('DIGEST_APP_URL'))
const EXPLICIT_APP_ORIGIN = strictAppOrigin(EXPLICIT_APP_URL)
const APP_URL = EXPLICIT_APP_ORIGIN || DEFAULT_APP_URL
const VERCEL_ENV = env('VERCEL_ENV').toLowerCase()
const VERCEL_URL = env('VERCEL_URL').toLowerCase()
// Resend requires the From address to be on a domain verified in Resend.
// Eric verifies the send.illinimarket.com subdomain; override via DIGEST_FROM.
const FROM = env('DIGEST_FROM', '玉米地 Cornfield <noreply@send.illinimarket.com>')
const WINDOW_DAYS = 7
const MAX_ROWS = 40
const NOTIFICATION_PAGE_SIZE = MAX_ROWS * 5
const MAX_NOTIFICATION_SCAN_PAGES = 25
const MAX_DIGEST_USERS = 200
const EMAIL_CONCURRENCY = 8
const LIVE_RUN_LOCK_WINDOW_SECS = 15 * 60
const MAX_UPSTREAM_RESPONSE_BYTES = 2 * 1024 * 1024
const SUPABASE_TIMEOUT_MS = 5_000
const RESEND_TIMEOUT_MS = 8_000
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

function liveAppOriginReady() {
  if (!EXPLICIT_APP_ORIGIN) return false
  if (!VERCEL_ENV || VERCEL_ENV === 'production') return true
  if (!VERCEL_URL) return true
  try {
    return new URL(EXPLICIT_APP_ORIGIN).host.toLowerCase() === VERCEL_URL
  } catch {
    return false
  }
}

function supabaseHeaders(key, authorization = '', extra = {}) {
  const headers = { apikey: key, ...extra }
  if (authorization) headers.Authorization = authorization
  else if (!/^sb_(?:publishable|secret)_/.test(key)) headers.Authorization = `Bearer ${key}`
  return headers
}
// Unread-message reminder: a chat message unread for at least this long seeds a
// one-shot 'unread_message' notification that rides this same digest (migration 070).
const UNREAD_REMINDER_HOURS = 12

async function fetchWithTimeout(input, init, timeoutMs) {
  const controller = new AbortController()
  let reader = null
  let timer
  const operation = (async () => {
    const response = await fetch(input, {
      ...(init || {}),
      redirect: 'manual',
      signal: controller.signal,
    })
    if (response.type === 'opaqueredirect' || response.status === 0
        || response.redirected || (response.status >= 300 && response.status < 400)) {
      await response.body?.cancel().catch(() => {})
      throw new Error('upstream_redirect')
    }
    const declared = response.headers.get('content-length')
    if (declared != null && (!/^\d+$/.test(declared) || Number(declared) > MAX_UPSTREAM_RESPONSE_BYTES)) {
      await response.body?.cancel().catch(() => {})
      throw new Error('upstream_response_too_large')
    }
    if (!response.body) return response

    reader = response.body.getReader()
    const chunks = []
    let total = 0
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      total += value.byteLength
      if (total > MAX_UPSTREAM_RESPONSE_BYTES) {
        void reader.cancel().catch(() => {})
        throw new Error('upstream_response_too_large')
      }
      chunks.push(value)
    }
    const bytes = new Uint8Array(total)
    let offset = 0
    for (const chunk of chunks) {
      bytes.set(chunk, offset)
      offset += chunk.byteLength
    }
    return new Response(total ? bytes : null, {
      status: response.status,
      statusText: response.statusText,
      headers: response.headers,
    })
  })()
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => {
      controller.abort()
      void reader?.cancel().catch(() => {})
      reject(new Error('upstream_timeout'))
    }, timeoutMs)
  })
  try {
    return await Promise.race([operation, timeout])
  } finally {
    clearTimeout(timer)
  }
}

function timingSafeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false
  let m = 0
  for (let i = 0; i < a.length; i++) m |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return m === 0
}

function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, c => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ))
}

const TYPE_ICON = { price_drop: '↓', sold: '✓', offer: '$', meetup: '📍', system: '🔔', unread_message: '✉', rating: '★', follow: '👤', post_comment: '💬', post_like: '♥' }

/*
 * Several triggers write an identifier into notifications.body instead of
 * copy — migrations 016 (follows), 017/066/20260717143223 (saved searches)
 * and 20260903070000 (ratings, follows, plaza comments and likes, sold to the
 * buyer). It is a key, not copy. The app knows that and translates it
 * (BODY_SENTINEL_KEYS in app/src/composables/useNotifications.ts); this
 * template did not, so the one line under the item title read
 * "saved_search_match".
 *
 * The 20260903070000 keys whose tap target is a post or a person carry it as
 * '<key>:<uuid>' — see the migration for why that id cannot be a column — so
 * the key is read off the front rather than matched whole.
 *
 * Wording is byte-identical to the notif.* strings so the mail and the
 * notification list say the same thing.
 */
const BODY_SENTINELS = {
  saved_search_match: {
    zh: '你订阅的搜索出现了新商品',
    en: 'A new listing matches your saved search',
  },
  new_listing_from_followee: {
    zh: '你关注的卖家发布了新商品',
    en: 'A seller you follow posted a new listing',
  },
  transaction_rating_received: {
    zh: '有人评价了你的交易',
    en: 'Someone rated your transaction',
  },
  deal_marked_sold: {
    zh: '卖家已把你的交易标记为已售出',
    en: 'The seller marked your purchase as sold',
  },
  deal_sale_undone: {
    zh: '卖家把商品恢复在售，这笔交易暂时不能评价',
    en: 'The seller put the item back on sale; this deal cannot be rated for now',
  },
  new_follower: {
    zh: '有人开始关注你',
    en: 'Someone started following you',
  },
  post_comment: {
    zh: '有人回复了你的帖子',
    en: 'Someone replied to your post',
  },
  post_like: {
    zh: '有人点赞了你的帖子',
    en: 'Someone liked your post',
  },
  post_comment_like: {
    zh: '有人点赞了你的回复',
    en: 'Someone liked your reply',
  },
  report_outcome_resolved: {
    zh: '我们已复核你的举报并作出处理',
    en: 'We reviewed your report and acted on it',
  },
  report_outcome_dismissed: {
    zh: '我们已复核你的举报，未发现违规',
    en: 'We reviewed your report and found no violation',
  },
  appeal_outcome_denied: {
    zh: '你的申诉已复核，账号限制维持不变',
    en: 'Your appeal was reviewed; the restriction stands',
  },
}

/*
 * Titles are the same story one column over. Every trigger up to and
 * including 20260903070000 stores one bilingual literal, which this template
 * prints as it stands; 20260903090000 stores a sentinel instead, and printing
 * that raw would put "report_resolved" in the subject line of the row. Only
 * the sentinels are listed — a bilingual literal is still readable, an
 * identifier is not.
 */
const TITLE_SENTINELS = {
  report_resolved: { zh: '举报已处理', en: 'Report resolved' },
  report_dismissed: { zh: '举报已结案', en: 'Report closed' },
  appeal_denied: { zh: '申诉未通过', en: 'Appeal denied' },
}

/*
 * The sold and price-drop triggers write the amount as '$' || price::text
 * (migrations 005, 006, 065). price is DECIMAL(10,2), so the row carries
 * '$25.00' and '$1234.50' where the app renders '$25' and '$1,234.50', and
 * '$0.00' where every other surface says Free. Mirrors formatPrice in
 * app/src/utils/index.ts; kept here rather than shared because this file is an
 * edge function with no app imports.
 */
const PRICE_BODY_RE = /^\$(\d+(?:\.\d+)?)(?: → \$(\d+(?:\.\d+)?))?$/

function priceText(amount, lang) {
  if (amount === 0) return lang === 'zh' ? '免费' : lang === 'en' ? 'Free' : 'Free / 免费'
  const raw = Number.isInteger(amount) ? String(amount) : amount.toFixed(2)
  const [whole, decimal] = raw.split('.')
  return `$${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}${decimal ? `.${decimal}` : ''}`
}

/*
 * seed_digest_reminders (20260718260000) writes the unread reminder as one line
 * in both languages, with the count in each half. The app reads the count back
 * out and prints its own sentence (UNREAD_COUNT_BODY_RE in
 * app/src/composables/useNotifications.ts); this template printed the stored
 * line, so a reader who had chosen a language got both under a headline that
 * was already in theirs. The pattern is the stored line and nothing looser,
 * and the wording is notif.unreadMessages, plural agreement included.
 */
const UNREAD_COUNT_BODY_RE = /^\u4f60\u6709\s*(\d+)\s*\u6761\u672a\u8bfb\u6d88\u606f\s*\u00b7\s*\d+\s*unread messages?$/

// The '<key>:<uuid>' shape described above BODY_SENTINELS and nothing looser,
// so a body that is real copy is never read as a key.
const KEYED_BODY_RE = /^([a-z_]+):([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i

function bodyText(raw, lang) {
  const unread = UNREAD_COUNT_BODY_RE.exec(raw || '')
  if (unread) {
    const count = Number(unread[1])
    if (lang === 'zh') return `你有 ${count} 条未读消息`
    if (lang === 'en') return `You have ${count} unread message${count === 1 ? '' : 's'}`
    // A reader who never chose a language keeps both, as stored.
    return raw
  }
  const keyed = KEYED_BODY_RE.exec(raw || '')
  const forms = BODY_SENTINELS[keyed ? keyed[1] : raw]
  if (forms) {
    if (lang === 'zh') return forms.zh
    if (lang === 'en') return forms.en
    return `${forms.en} · ${forms.zh}`
  }
  const amounts = PRICE_BODY_RE.exec(raw || '')
  if (amounts) {
    const [, from, to] = amounts
    return to === undefined
      ? priceText(Number(from), lang)
      : `${priceText(Number(from), lang)} → ${priceText(Number(to), lang)}`
  }
  return raw
}

// Exact legacy system titles. User-authored titles are left untouched.
const BILINGUAL_TITLES = {
  '新报价 · New offer': { zh: '新报价', en: 'New offer' },
  '报价被接受 · Offer accepted': { zh: '报价被接受', en: 'Offer accepted' },
  '报价被拒绝 · Offer declined': { zh: '报价被拒绝', en: 'Offer declined' },
  '收到还价 · Counter-offer': { zh: '收到还价', en: 'Counter-offer' },
  '见面提议 · Meetup proposed': { zh: '见面提议', en: 'Meetup proposed' },
  '约定已确认 · Meetup confirmed': { zh: '约定已确认', en: 'Meetup confirmed' },
  '约定被婉拒 · Meetup declined': { zh: '约定被婉拒', en: 'Meetup declined' },
  '新的见面提议 · Meetup updated': { zh: '新的见面提议', en: 'Meetup updated' },
  '改约请求 · Meetup change requested': { zh: '改约请求', en: 'Meetup change requested' },
  '见面提醒 · Meetup reminder': { zh: '见面提醒', en: 'Meetup reminder' },
  '未读消息 · Unread messages': { zh: '未读消息', en: 'Unread messages' },
  '收到一次警告 · You received a warning': { zh: '收到一次警告', en: 'You received a warning' },
  '账号已被限制 · Your account was restricted': { zh: '账号已被限制', en: 'Your account was restricted' },
  '一项处置已解除 · One action was lifted': { zh: '一项处置已解除', en: 'One action was lifted' },
  '账号限制已解除 · Your restriction was lifted': { zh: '账号限制已解除', en: 'Your restriction was lifted' },
  '收到新评价 · New rating': { zh: '收到新评价', en: 'New rating' },
  '有人关注了你 · New follower': { zh: '有人关注了你', en: 'New follower' },
  '收到新评论 · New comment': { zh: '收到新回复', en: 'New reply' },
  '收到新点赞 · New like': { zh: '收到新点赞', en: 'New like' },
  '你的评论收到点赞 · Comment liked': { zh: '你的回复收到点赞', en: 'Reply liked' },
  '卖家已标记售出 · Marked sold': { zh: '卖家已标记售出', en: 'Marked sold' },
  '卖家撤回了已售 · Sale taken back': { zh: '卖家撤回了已售', en: 'Sale taken back' },
}

function titleText(raw, lang) {
  const forms = Object.hasOwn(TITLE_SENTINELS, raw) ? TITLE_SENTINELS[raw]
    : Object.hasOwn(BILINGUAL_TITLES, raw) ? BILINGUAL_TITLES[raw] : null
  if (!forms) return raw
  if (lang === 'zh') return forms.zh
  if (lang === 'en') return forms.en
  return `${forms.en} · ${forms.zh}`
}

/*
 * Where a row's title leads: the page the notification list opens for the same
 * row (notificationDestination in app/src/api/notifications.ts), except that a
 * reminder of unread messages opens its own conversation, which every mailed
 * one carries. The first kind that fits decides. An id that is not a UUID, or
 * a row with no page of its own (a warning, a report or appeal outcome),
 * leaves the title plain.
 */
function rowLink(n) {
  const page = (name, id, more = '') => (
    UUID_RE.test(id) ? `${APP_URL}/#/pages/${name}/index?id=${id}${more}` : ''
  )
  const [, key, target] = KEYED_BODY_RE.exec(n.body || '') || []
  if (key === 'post_comment') {
    // The reply is named by the instant it was written, as the notification list names it.
    return page('post', target, n.created_at ? `&reply_at=${encodeURIComponent(n.created_at)}` : '')
  }
  if (key === 'post_like' || key === 'post_comment_like') return page('post', target)
  if (key === 'new_follower') return page('seller', target)
  if (n.type === 'offer' || n.type === 'meetup' || n.type === 'unread_message') return page('chat', n.conversation_id)
  return page('detail', n.item_id)
}

function rowHtml(n, lang) {
  const icon = TYPE_ICON[n.type] || '🔔'
  const link = rowLink(n)
  const title = esc(titleText(n.title, lang))
  // A linked title keeps the title's colour and is told apart by its underline.
  const heading = link
    ? `<a href="${esc(link)}" style="color:#2A2521;text-decoration:underline;line-height:24px">${title}</a>`
    : title
  return `<tr><td style="padding:12px 0;border-bottom:1px solid #ECE5DA;vertical-align:top">
    <span style="display:inline-block;width:26px;height:26px;line-height:26px;text-align:center;border-radius:50%;background:#F5D9CE;color:#A03A24;font-weight:700;font-size:13px">${esc(icon)}</span>
  </td><td style="padding:12px 0 12px 12px;border-bottom:1px solid #ECE5DA">
    <div style="font-size:15px;font-weight:600;color:#2A2521">${heading}</div>
    ${n.body ? `<div style="font-size:13px;color:#6B6459;margin-top:2px">${esc(bodyText(n.body, lang))}</div>` : ''}
  </td></tr>`
}

/*
 * Copy for one recipient. `lang` is null when the reader has never chosen one,
 * and every entry then uses English first with a Chinese translation.
 * An explicit language preference renders just that language.
 */
function copyFor(lang) {
  const zh = lang === 'zh'
  const en = lang === 'en'
  return {
    updates: n => (
      zh ? `你有 ${n} 条新动态`
        : en ? `${n} update${n === 1 ? '' : 's'}`
          : `${n} update${n === 1 ? '' : 's'} · 你有 ${n} 条新动态`
    ),
    sample: zh ? '示例' : en ? 'Sample' : 'Sample · 示例',
    open: zh ? '打开玉米地' : en ? 'Open Cornfield' : 'Open Cornfield · 打开玉米地',
    tagline: zh ? '伊利诺伊华人论坛，现开放香槟地区'
      : en ? 'Chinese community in Illinois, now open in Champaign-Urbana'
        : 'Chinese community in Illinois, now open in Champaign-Urbana / 伊利诺伊华人论坛，现开放香槟地区',
    unsubPrompt: zh ? '不想再收到邮件提醒？' : en ? 'No longer want these emails? ' : 'No longer want these emails? / 不想再收到邮件提醒？ ',
    unsubLink: zh ? '一键退订' : en ? 'Unsubscribe' : 'Unsubscribe · 一键退订',
    samplePreview: zh ? '示例预览' : en ? 'Sample preview' : 'Sample preview · 示例预览',
  }
}

/*
 * The subject of a mail that carries one row says what happened, when the row
 * has a page to lead to and the template has fixed words for it: an offer or a
 * meetup by its headline, a keyed body or the unread reminder by its sentence.
 * Every other mail keeps the count, so a title or a body that somebody wrote
 * (a listing's title, an amount, a place) stays out of the subject line. It
 * stands outside copyFor, where every function takes a count.
 */
function digestSubject(rows, lang) {
  const [row] = rows
  if (rows.length === 1 && rowLink(row)) {
    if ((row.type === 'offer' || row.type === 'meetup') && Object.hasOwn(BILINGUAL_TITLES, row.title)) {
      return titleText(row.title, lang)
    }
    const keyed = KEYED_BODY_RE.exec(row.body || '')
    if (Object.hasOwn(BODY_SENTINELS, keyed ? keyed[1] : row.body) || UNREAD_COUNT_BODY_RE.test(row.body || '')) {
      return bodyText(row.body, lang)
    }
  }
  return copyFor(lang).updates(rows.length)
}

function digestHtml(rows, isSample, unsubToken, lang = null) {
  const c = copyFor(lang)
  const items = rows.map(n => rowHtml(n, lang)).join('')
  const unsub = unsubToken
    ? `${c.unsubPrompt}<a href="${esc(APP_URL)}/api/unsubscribe?t=${esc(unsubToken)}" style="color:#A39A8C">${c.unsubLink}</a>`
    : c.samplePreview
  return `<!DOCTYPE html><html lang="${lang === 'zh' ? 'zh' : 'en'}"><body style="margin:0;background:#F7F4EE;font-family:-apple-system,'Segoe UI',sans-serif">
  <div style="max-width:520px;margin:0 auto;padding:24px 16px">
    <div style="text-align:center;margin-bottom:8px">
      <span style="display:inline-block;width:40px;height:40px;line-height:40px;border-radius:10px;background:#C74A2F;color:#fff;font-weight:700;font-size:20px">玉</span>
    </div>
    <h1 style="font-family:Georgia,serif;font-size:22px;color:#2A2521;text-align:center;margin:8px 0 2px">Cornfield</h1>
    <p style="margin:3px 0 0;font-size:12px;font-weight:600;color:#A39A8C;letter-spacing:2px;text-transform:uppercase;text-align:center"><span lang="zh">玉米地</span></p>
    <p style="text-align:center;color:#8B8478;font-size:13px;margin:0 0 20px">${c.updates(rows.length)}${isSample ? ` · ${c.sample}` : ''}</p>
    <table style="width:100%;border-collapse:collapse;background:#fff;border-radius:16px;padding:4px 16px" cellpadding="0" cellspacing="0">
      <tbody><tr><td style="padding:4px 16px"><table style="width:100%;border-collapse:collapse" cellpadding="0" cellspacing="0"><tbody>${items}</tbody></table></td></tr></tbody>
    </table>
    <div style="text-align:center;margin:24px 0">
      <a href="${esc(APP_URL)}" style="display:inline-block;background:#C74A2F;color:#fff;text-decoration:none;padding:12px 28px;border-radius:999px;font-weight:600;font-size:15px">${c.open}</a>
    </div>
    <p style="text-align:center;color:#A39A8C;font-size:11px;line-height:1.6;margin-top:24px">
      Cornfield · <span lang="zh">玉米地</span><br>
      ${c.tagline}<br>
      <a href="${esc(APP_URL)}" style="color:#A39A8C;text-decoration:none">illinimarket.com</a><br>
      ${unsub}
    </p>
  </div></body></html>`
}

const SAMPLE_ROWS = [
  { type: 'system', title: '系统通知 · System notice', body: 'Sample preview · 示例预览' },
  { type: 'sold', title: '商品已售出 · Item sold', body: '示例商品 · Sample item' },
  { type: 'price_drop', title: '降价提醒 · Price drop', body: '你收藏的「IKEA 书桌」降到 $30' },
]

// These are the complete notification types in the current schema, split by
// whether their content must be routed through a verified conversation. Every
// unknown/future type is closed until explicitly reviewed for email delivery.
// The 20260903070000 activity types carry a fixed bilingual title, a body key
// and no conversation — no comment text, post excerpt or counterparty name —
// so they are as safe off-platform as a price drop.
const SAFE_UNROUTED_NOTIFICATION_TYPES = new Set([
  'price_drop', 'system', 'sold', 'rating', 'follow', 'post_comment', 'post_like',
])
const SAFE_CONVERSATION_NOTIFICATION_TYPES = new Set(['offer', 'meetup', 'unread_message'])
// SPEC 6.8: a reply to a reply and a reply in a watched topic are shown in the
// app only. Both are post_comment rows, so the body key is what leaves them
// out: in the scan, so they never use up its bounded pages, and again in the
// unrouted allowlist, the gate every row passes right before it is mailed.
const IN_APP_ONLY_BODY_KEYS = ['comment_reply', 'followed_post_reply']
const IN_APP_ONLY_BODY_RE = new RegExp(`^(?:${IN_APP_ONLY_BODY_KEYS.join('|')}):`)

async function supabaseError(prefix, response) {
  const body = await response.text().catch(() => '')
  const error = new Error(`${prefix} ${response.status}`)
  error.status = response.status
  try {
    const detail = JSON.parse(body)
    error.code = detail?.code
    // Keep only the small schema diagnostics needed for the rolling
    // notification-column probe. Never retain arbitrary PostgREST bodies or
    // row values on an error that may later reach logs/telemetry.
    error.details = typeof detail?.details === 'string' ? detail.details.slice(0, 512) : ''
    error.hint = typeof detail?.hint === 'string' ? detail.hint.slice(0, 512) : ''
    error.remoteMessage = typeof detail?.message === 'string' ? detail.message.slice(0, 512) : ''
  } catch { /* PostgREST normally returns JSON; status still remains useful */ }
  return error
}

async function sbGet(path) {
  const r = await fetchWithTimeout(`${SUPABASE_URL}/rest/v1/${path}`, {
    headers: supabaseHeaders(SERVICE_KEY),
  }, SUPABASE_TIMEOUT_MS)
  if (!r.ok) throw await supabaseError('supabase read', r)
  const rows = await r.json().catch(() => null)
  if (!Array.isArray(rows)) throw new Error('invalid supabase response')
  return rows
}

async function sbRpc(fn, args) {
  const r = await fetchWithTimeout(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: supabaseHeaders(SERVICE_KEY, '', {
      'Content-Type': 'application/json',
    }),
    body: JSON.stringify(args || {}),
  }, SUPABASE_TIMEOUT_MS)
  if (!r.ok) throw new Error(`rpc ${fn} ${r.status}`)
  return r.json().catch(() => null)
}

function parseDeliveryClaim(rows, expectedKind) {
  if (!Array.isArray(rows) || rows.length > 1) throw new Error('invalid delivery claim')
  if (rows.length === 0) return null
  const row = rows[0]
  const ids = row?.notification_ids
  if (
    typeof row?.delivery_key !== 'string' ||
    !row.delivery_key.startsWith(`${expectedKind}/`) ||
    !UUID_RE.test(row?.claim_token || '') ||
    !Array.isArray(ids) || ids.length < 1 || ids.length > MAX_ROWS ||
    ids.some(id => !UUID_RE.test(id)) || new Set(ids).size !== ids.length
  ) throw new Error('invalid delivery claim')
  return { key: row.delivery_key, token: row.claim_token, notificationIds: ids }
}

async function claimNotificationEmailDelivery(ids, kind) {
  return parseDeliveryClaim(await sbRpc('claim_notification_email_delivery', {
    notification_ids_in: ids,
    delivery_kind_in: kind,
    lease_seconds_in: 120,
  }), kind)
}

async function beginNotificationEmailDelivery(claim) {
  return sbRpc('begin_notification_email_delivery', {
    claim_token_in: claim.token,
    delivery_key_in: claim.key,
    lease_seconds_in: 600,
  })
}

async function completeNotificationEmailDelivery(claim) {
  return sbRpc('complete_notification_email_delivery', {
    claim_token_in: claim.token,
    delivery_key_in: claim.key,
  })
}

async function releaseNotificationEmailDelivery(claim) {
  return sbRpc('release_notification_email_delivery', {
    claim_token_in: claim.token,
    delivery_key_in: claim.key,
  })
}

function pairKey(userA, userB) {
  if (!userA || !userB || userA === userB) return ''
  return userA < userB ? `${userA}:${userB}` : `${userB}:${userA}`
}

function chunks(values, size) {
  const out = []
  for (let i = 0; i < values.length; i += size) out.push(values.slice(i, i + size))
  return out
}

/*
 * Resolve exact participant pairs in small OR-query chunks. Querying
 * blocker_id=in.(all users)&blocked_id=in.(all users) can hit PostgREST's row
 * cap with unrelated cross-pair blocks and produce a dangerous false negative.
 * Every chunk must succeed before callers mutate or send; any failure throws
 * and therefore closes that email path.
 */
async function loadBlockedPairKeys(pairs) {
  const unique = new Map()
  for (const [userA, userB] of pairs) {
    const key = pairKey(userA, userB)
    if (key && !unique.has(key)) unique.set(key, [userA, userB])
  }

  const blocked = new Set()
  for (const group of chunks([...unique.values()], 20)) {
    const clauses = group.flatMap(([userA, userB]) => {
      const a = encodeURIComponent(userA)
      const b = encodeURIComponent(userB)
      return [
        `and(blocker_id.eq.${a},blocked_id.eq.${b})`,
        `and(blocker_id.eq.${b},blocked_id.eq.${a})`,
      ]
    })
    const rows = await sbGet(
      `blocks?or=(${clauses.join(',')})&select=blocker_id,blocked_id&limit=${clauses.length}`,
    )
    for (const row of rows) {
      const key = pairKey(row.blocker_id, row.blocked_id)
      if (key) blocked.add(key)
    }
  }
  return blocked
}

function isMissingNotificationConversationColumn(error) {
  if (error?.status !== 400) return false
  if (error?.code !== '42703' && error?.code !== 'PGRST204') return false
  const detail = `${error?.remoteMessage || ''} ${error?.details || ''} ${error?.hint || ''}`
  return /(^|[^a-z0-9_])conversation_id([^a-z0-9_]|$)/i.test(detail)
}

async function notificationConversationColumnAvailable() {
  try {
    // limit=0 is a schema capability probe: it validates the projection without
    // reading or exposing any notification row.
    await sbGet('notifications?select=conversation_id&limit=0')
    return true
  } catch (error) {
    if (isMissingNotificationConversationColumn(error)) return false
    throw error
  }
}

async function loadPendingNotificationPage(since, conversationColumnAvailable, afterUserId) {
  const cursor = afterUserId ? `&user_id=gt.${encodeURIComponent(afterUserId)}` : ''
  const inAppOnly = IN_APP_ONLY_BODY_KEYS.map(key => `&body=not.like.${key}:*`).join('')
  // A notice the reader has already opened on the site is not mailed.
  const prefix = `notifications?emailed_at=is.null&is_read=is.false&created_at=gte.${since}${cursor}${inAppOnly}`
  const suffix = `&order=user_id.asc,created_at.desc&limit=${NOTIFICATION_PAGE_SIZE}`
  const currentPath = `${prefix}&select=id,user_id,type,title,body,created_at,item_id,conversation_id${suffix}`
  const legacyPath = `${prefix}&select=id,user_id,type,title,body,created_at,item_id${suffix}`

  if (conversationColumnAvailable === true) return sbGet(currentPath)
  if (conversationColumnAvailable === false) {
    const legacyRows = await sbGet(legacyPath)
    return legacyRows.map(row => ({ ...row, conversation_id: null }))
  }

  try {
    return await sbGet(currentPath)
  } catch (error) {
    // Production may run this API before the pending migration that adds the
    // nullable routing column. Fall back only for the precise missing-column
    // error; conversation-derived rows are filtered below, while safe item and
    // system notifications may still send. Every unrelated failure is closed.
    if (!isMissingNotificationConversationColumn(error)) throw error
    const legacyRows = await sbGet(legacyPath)
    return legacyRows.map(row => ({ ...row, conversation_id: null }))
  }
}

async function loadPendingNotifications(since, conversationColumnAvailable) {
  const state = await sbRpc('get_notification_digest_cursor', {})
  if (!state || Array.isArray(state) || !Object.hasOwn(state, 'after_user_id') ||
      (state.after_user_id !== null && !UUID_RE.test(state.after_user_id))) {
    throw new Error('notification cursor invalid')
  }
  const expected = state.after_user_id
  let afterUserId = expected || ''
  let nextCursor = expected
  const rows = []
  const users = new Set()
  for (let page = 0; page < MAX_NOTIFICATION_SCAN_PAGES; page++) {
    const batch = await loadPendingNotificationPage(since, conversationColumnAvailable, afterUserId)
    if (!batch.length) { nextCursor = null; break }
    let overflow = false
    for (const row of batch) {
      if (!UUID_RE.test(row.user_id || '') || (afterUserId && row.user_id <= afterUserId)) {
        throw new Error('notification pagination did not advance')
      }
      if (!users.has(row.user_id) && users.size >= MAX_DIGEST_USERS) { overflow = true; break }
      users.add(row.user_id)
      rows.push(row)
      nextCursor = row.user_id
    }
    // A short final page wraps only if every user on it was admitted. Moving
    // past an overflow user here would lose that user's turn on every cycle.
    if (batch.length < NOTIFICATION_PAGE_SIZE && !overflow) { nextCursor = null; break }
    if (users.size >= MAX_DIGEST_USERS) break
    afterUserId = nextCursor
  }
  // Save progress BEFORE profile/privacy/provider work. Opt-outs and provider
  // failures keep their rows retryable without pinning every run to user zero.
  if (await sbRpc('advance_notification_digest_cursor', {
    expected_in: expected, after_in: nextCursor,
  }) !== true) throw new Error('notification cursor ownership lost')
  return rows
}

async function loadNotificationsByIds(ids, conversationColumnAvailable) {
  if (!ids.length) return []
  const inList = `(${ids.map(encodeURIComponent).join(',')})`
  // By id alone: a claimed batch is mailed whole, also when one of its notices
  // has been opened on the site since the scan.
  const prefix = `notifications?id=in.${inList}`
  if (conversationColumnAvailable) {
    return sbGet(`${prefix}&select=id,user_id,type,title,body,created_at,item_id,conversation_id&limit=${ids.length}`)
  }
  const legacyRows = await sbGet(
    `${prefix}&select=id,user_id,type,title,body,created_at,item_id&limit=${ids.length}`,
  )
  return legacyRows.map(row => ({ ...row, conversation_id: null }))
}

function canEmailWithoutConversation(row) {
  return !row.conversation_id && SAFE_UNROUTED_NOTIFICATION_TYPES.has(row.type)
    && !IN_APP_ONLY_BODY_RE.test(row.body || '')
}

function canEmailWithConversation(row) {
  return Boolean(row.conversation_id && SAFE_CONVERSATION_NOTIFICATION_TYPES.has(row.type))
}

async function filterBlockedConversationNotifications(rows) {
  // Both routed and unrouted types are explicit allowlists. A future schema
  // value must receive an off-platform privacy review before this API emails
  // it, even when it happens to carry a valid conversation id.
  const eligibleRows = await filterBlockedItemNotifications(
    rows.filter(row => canEmailWithConversation(row) || canEmailWithoutConversation(row)),
  )
  const conversationIds = [...new Set(eligibleRows.map(row => row.conversation_id).filter(Boolean))]
  if (!conversationIds.length) return eligibleRows.filter(canEmailWithoutConversation)

  const conversations = []
  for (const group of chunks(conversationIds, 50)) {
    const inList = `(${group.map(encodeURIComponent).join(',')})`
    conversations.push(...await sbGet(
      `conversations?id=in.${inList}&select=id,buyer_id,seller_id&limit=${group.length}`,
    ))
  }
  const byId = new Map(conversations.map(row => [row.id, row]))
  const blockedPairs = await loadBlockedPairKeys(
    conversations.map(row => [row.buyer_id, row.seller_id]),
  )

  return eligibleRows.filter(row => {
    if (!row.conversation_id) return canEmailWithoutConversation(row)
    const conversation = byId.get(row.conversation_id)
    // Missing/corrupt routing data is not safe to email. The notification stays
    // un-stamped for diagnosis instead of leaking conversation content.
    if (!conversation) return false
    if (row.user_id !== conversation.buyer_id && row.user_id !== conversation.seller_id) return false
    return !blockedPairs.has(pairKey(conversation.buyer_id, conversation.seller_id))
  })
}

async function filterBlockedItemNotifications(rows) {
  // Service-key reads bypass the recipient's RLS. Re-resolve the item and
  // seller before sending, including on a recovered sticky delivery claim.
  const candidates = rows.filter(row => row.item_id && UUID_RE.test(row.item_id))
  const ids = [...new Set(candidates.map(row => row.item_id))]
  const items = []
  for (const group of chunks(ids, 50)) {
    items.push(...await sbGet(
      `items_visible?id=in.(${group.join(',')})&select=id,user_id,status&limit=${group.length}`,
    ))
  }
  const byId = new Map(items.map(item => [item.id, item]))
  const blocked = await loadBlockedPairKeys(candidates.flatMap(row => {
    const item = byId.get(row.item_id)
    return item ? [[row.user_id, item.user_id]] : []
  }))
  // items_visible repeats the time-aware suspension/deletion predicate even
  // for service-key reads. Do not replace it with items or a cached profile flag.
  return rows.filter(row => {
    if (!row.item_id) {
      return row.body !== 'new_listing_from_followee' && row.body !== 'saved_search_match'
    }
    const item = byId.get(row.item_id)
    return Boolean(item && UUID_RE.test(item.user_id) && item.status !== 'deleted'
      && !blocked.has(pairKey(row.user_id, item.user_id)))
  })
}

/*
 * Migration 20260718260000 owns reminder selection, block/mute/recipient
 * checks, notification insertion, and reminded_at stamps in one transaction.
 * Edge code makes one bounded RPC call and validates its small metrics object;
 * there is no cross-HTTP split state left to misreport or strand.
 */
async function generateDigestReminders() {
  const result = await sbRpc('seed_digest_reminders', {
    meetup_limit_in: 200,
    message_limit_in: 500,
    unread_hours_in: UNREAD_REMINDER_HOURS,
  })
  const keys = [
    'meetup_sources_scanned',
    'meetup_reminders',
    'meetup_notifications',
    'unread_messages_scanned',
    'unread_reminders',
  ]
  if (!result || Array.isArray(result) || keys.some(key => (
    !Number.isSafeInteger(result[key]) || result[key] < 0
  ))) {
    throw new Error('invalid reminder seed response')
  }
  return result
}

/*
 * What a failed send is allowed to say. Both handlers used to log a bare
 * constant, so the first live digest run (2026-09-01 23:01 UTC) failed for
 * every recipient and left no way to tell a rejected API key from a timeout.
 * Every string below is one this file constructs itself; anything else is
 * reduced to the error's name so a provider body can never reach the log.
 */
function failureCode(error) {
  const message = String((error && error.message) || '')
  if (/^resend \d{3}$/.test(message)) return message.replace(' ', '_')
  if (/^(upstream_timeout|upstream_redirect|upstream_response_too_large|delivery acknowledgement rejected|invalid reminder seed response)$/.test(message)) {
    return message.replace(/ /g, '_')
  }
  return (error && error.name) || 'unknown'
}

async function resendSend(to, subject, html, idempotencyKey = '') {
  const headers = { Authorization: `Bearer ${RESEND_API_KEY}`, 'Content-Type': 'application/json' }
  if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey
  const r = await fetchWithTimeout('https://api.resend.com/emails', {
    method: 'POST',
    headers,
    body: JSON.stringify({ from: FROM, to: [to], subject, html }),
  }, RESEND_TIMEOUT_MS)
  // Provider error bodies may reflect recipient or account metadata; status is
  // sufficient for operations and keeps those details out of application logs.
  if (!r.ok) throw new Error(`resend ${r.status}`)
}

function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json' } })
}

async function handleRequest(req) {
  if (req.method !== 'GET') return json({ error: 'method_not_allowed' }, 405)

  // Auth — require the documented Bearer scheme exactly. Accepting the raw
  // secret as an Authorization value makes proxy/header mistakes harder to
  // detect and broadens the credential parser unnecessarily.
  const auth = req.headers.get('authorization') || ''
  const match = /^Bearer ([^\s]+)$/i.exec(auth)
  const bearer = match?.[1] || ''
  if (!CRON_SECRET || !timingSafeEqual(bearer, CRON_SECRET)) return json({ error: 'unauthorized' }, 401)

  // Paranoid send gate. An intentionally inert deployment does not require
  // provider/database credentials because it performs no external work.
  if (!TEST_EMAIL && !LIVE) {
    return json({ skipped: 'inert: set DIGEST_TEST_EMAIL to test, or DIGEST_LIVE=true to send to users' })
  }
  if (!RESEND_API_KEY) return json({ error: 'RESEND_API_KEY missing' }, 500)
  if (!TEST_EMAIL && LIVE && !liveAppOriginReady()) {
    return json({ error: 'live_app_origin_required' }, 500)
  }

  // Test mode sends deterministic synthetic rows only. The old implementation
  // queried production notifications and forwarded their real titles/bodies to
  // the operator's test mailbox, which was a cross-user privacy disclosure.
  if (TEST_EMAIL) {
    try {
      await resendSend(
        TEST_EMAIL,
        `${SAMPLE_ROWS.length} 条新动态（示例）· Sample`,
        digestHtml(SAMPLE_ROWS, true),
      )
      return json({ mode: 'test', sentTo: 'DIGEST_TEST_EMAIL', sample: true, previewed: 0 })
    } catch {
      return json({ error: 'test_send_failed' }, 502)
    }
  }

  if (!SUPABASE_URL || !SERVICE_KEY) return json({ error: 'supabase env missing' }, 500)

  // A trusted cron may still overlap with a platform retry or a manual run.
  // Use the existing atomic DB counter as a short distributed lease before any
  // read/send/mark work. This closes the duplicate-digest race across isolates.
  let runClaim
  try {
    runClaim = await sbRpc('edge_rate_hit', {
      bucket_in: 'notification-digest-live-run',
      max_in: 1,
      window_secs_in: LIVE_RUN_LOCK_WINDOW_SECS,
    })
  } catch {
    return json({ error: 'run_guard_unavailable' }, 503)
  }
  if (runClaim === false) return json({ error: 'digest_run_locked' }, 429)
  if (runClaim !== true) return json({ error: 'run_guard_unavailable' }, 503)

  try {
    const since = new Date(Date.now() - WINDOW_DAYS * 86400000).toISOString()

    // Probe the routing schema BEFORE any reminder source is stamped. On the
    // legacy schema we keep safe item/system digests working, but conversation
    // reminders stay untouched until the routing migration is available.
    const conversationColumnAvailable = await notificationConversationColumnAvailable()

    let meetupReminders = 0
    let unreadReminders = 0
    let reminderFailures = 0
    if (conversationColumnAvailable) {
      try {
        const reminderSeed = await generateDigestReminders()
        meetupReminders = reminderSeed.meetup_reminders
        unreadReminders = reminderSeed.unread_reminders
      } catch (error) {
        reminderFailures = 1
        console.error('notification_digest_reminder_seed_failed')
      }
    }

    const rows = await loadPendingNotifications(since, conversationColumnAvailable)

    // LIVE MODE — per-user digests to real emails (requires DIGEST_LIVE=true).
    const byUser = new Map()
    const mailCandidates = rows.filter(row => canEmailWithConversation(row) || canEmailWithoutConversation(row))
    for (const notification of mailCandidates) {
      if (!byUser.has(notification.user_id)) byUser.set(notification.user_id, [])
      const userRows = byUser.get(notification.user_id)
      // Keep the bounded scan intact, but do not apply the per-email cap until
      // blocked/missing conversation rows have been removed. Otherwise 40
      // suppressed rows at the head of one account permanently starve its next
      // safe system or price-drop notification.
      userRows.push(notification)
    }
    const userIds = [...byUser.keys()]

    if (!userIds.length) {
      if (reminderFailures > 0) {
        await reportToSentry('api/notification-digest', 'notification digest: reminder generation failure(s)', { reminderFailures })
      }
      return json(
        { mode: 'live', usersNotified: 0, notifications: 0, sendFailed: 0, markFailed: 0, reminderFailures, meetupReminders, unreadReminders },
        reminderFailures > 0 ? 500 : 200,
      )
    }

    // Chunk profile lookups so a busy day cannot exceed proxy/PostgREST URL
    // limits with one `id=in.(...)` query.
    const profiles = []
    for (const group of chunks(userIds, 50)) {
      profiles.push(...await sbGet(
        `profiles?id=in.(${group.map(encodeURIComponent).join(',')})&email_digest_opt_out=is.false&select=id,email,unsubscribe_token`,
      ))
    }
    const mailable = profiles.filter(profile =>
      typeof profile.email === 'string' &&
      profile.email.length > 0 &&
      !profile.email.endsWith('@wechat.placeholder')
    )
    const emailById = new Map(mailable.map(profile => [profile.id, profile.email]))
    const tokenById = new Map(mailable.map(profile => [profile.id, profile.unsubscribe_token]))

    // Per-recipient email language (migration 20260815185833). A missing row
    // means the reader never picked one, and that user keeps the bilingual
    // template — the behaviour everyone had before this existed.
    //
    // Deploy order makes the try/catch load-bearing, not defensive noise:
    // a supervised H5 release ships these handlers but applies no migration, so
    // between that release and the database apply this table does not exist.
    // Failing soft costs those runs their per-user language; failing hard would
    // cost them the entire digest.
    const langById = new Map()
    try {
      for (const group of chunks(mailable.map(profile => profile.id), 50)) {
        for (const pref of await sbGet(
          `user_email_prefs?user_id=in.(${group.map(encodeURIComponent).join(',')})&select=user_id,lang`,
        )) {
          if (pref.lang === 'zh' || pref.lang === 'en') langById.set(pref.user_id, pref.lang)
        }
      }
    } catch {
      console.error('notification_digest_language_lookup_unavailable')
    }

    let usersNotified = 0
    let sentCount = 0
    let sendFailed = 0
    let markFailed = 0
    const failureCodes = {}

    async function deliverUserDigest(userId) {
      const to = emailById.get(userId)
      let userRows = byUser.get(userId)
      if (!to || !userRows.length) return

      try {
        userRows = await filterBlockedConversationNotifications(userRows)
      } catch (error) {
        sendFailed++
        console.error('notification_digest_block_boundary_failed')
        return
      }
      userRows = userRows.slice(0, MAX_ROWS)
      if (!userRows.length) return

      let providerAccepted = false
      let deliveryClaim = null
      try {
        deliveryClaim = await claimNotificationEmailDelivery(
          userRows.map(row => row.id),
          'digest',
        )
        // A concurrent immediate sender or digest worker owns every candidate.
        // That is normal arbitration, not an email failure.
        if (!deliveryClaim) return

        let claimedRows = await loadNotificationsByIds(
          deliveryClaim.notificationIds,
          conversationColumnAvailable,
        )
        if (
          claimedRows.length !== deliveryClaim.notificationIds.length ||
          claimedRows.some(row => row.user_id !== userId) ||
          new Set(claimedRows.map(row => row.id)).size !== claimedRows.length
        ) throw new Error('claimed notification set changed')

        // A recovered sticky batch can include rows outside this scan page.
        // Re-resolve its exact rows and repeat the block/routing gate as close
        // as possible to the provider call.
        claimedRows = await filterBlockedConversationNotifications(claimedRows)
        const claimedIdSet = new Set(deliveryClaim.notificationIds)
        if (
          claimedRows.length !== deliveryClaim.notificationIds.length ||
          claimedRows.some(row => !claimedIdSet.has(row.id))
        ) {
          await releaseNotificationEmailDelivery(deliveryClaim)
          deliveryClaim = null
          return
        }
        claimedRows.sort((left, right) => {
          const byCreated = String(right.created_at).localeCompare(String(left.created_at))
          return byCreated || String(left.id).localeCompare(String(right.id))
        })

        const began = await beginNotificationEmailDelivery(deliveryClaim)
        if (began !== claimedRows.length) throw new Error('delivery claim expired')
        // No brand prefix: FROM already renders as "玉米地 Cornfield" in the
        // recipient's inbox, and a phone truncates the subject around 35-40
        // characters, so the prefix was spending that budget on a name the
        // reader can already see instead of on what actually happened.
        const lang = langById.get(userId) || null
        await resendSend(
          to,
          digestSubject(claimedRows, lang),
          digestHtml(claimedRows, false, tokenById.get(userId), lang),
          deliveryClaim.key,
        )
        providerAccepted = true
        const completed = await completeNotificationEmailDelivery(deliveryClaim)
        if (completed !== claimedRows.length) throw new Error('delivery acknowledgement rejected')
        usersNotified++
        sentCount += claimedRows.length
      } catch (error) {
        if (deliveryClaim) {
          await releaseNotificationEmailDelivery(deliveryClaim).catch(() => {})
        }
        const code = failureCode(error)
        failureCodes[code] = (failureCodes[code] || 0) + 1
        if (providerAccepted) markFailed++
        else sendFailed++
        console.error(
          providerAccepted
            ? 'notification_digest_complete_failed'
            : 'notification_digest_send_failed',
          code,
        )
      }
    }

    // Keep throughput bounded but avoid a fully sequential batch: 200 users at
    // multiple network round-trips each can exceed an edge invocation window.
    for (const group of chunks(userIds, EMAIL_CONCURRENCY)) {
      await Promise.all(group.map(deliverUserDigest))
    }

    const failed = sendFailed + markFailed + reminderFailures
    if (failed > 0) {
      await reportToSentry('api/notification-digest', 'notification digest: failure(s)', {
        failed,
        sendFailed,
        markFailed,
        failureCodes,
        reminderFailures,
        usersNotified,
        notifications: sentCount,
      })
    }
    return json(
      { mode: 'live', usersNotified, notifications: sentCount, sendFailed, markFailed, reminderFailures, meetupReminders, unreadReminders },
      failed > 0 ? 500 : 200,
    )
  } catch (error) {
    console.error('notification_digest_failed')
    await reportToSentry('api/notification-digest', 'notification digest: fatal failure', { phase: 'live_run' })
    return json({ error: 'internal' }, 500)
  }
}

export default async function handler(request) {
  const boundary = evaluateDeploymentBoundary({ supabaseUrl: SUPABASE_URL })
  const deploymentError = deploymentBoundaryResponse(boundary)
  if (deploymentError) return deploymentError
  return releasedCron(request, 'notification-digest', handleRequest, boundary)
}
