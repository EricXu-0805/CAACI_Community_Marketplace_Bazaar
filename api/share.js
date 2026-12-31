import {
  deploymentBoundaryResponse,
  evaluateDeploymentBoundary,
  isNonProductionDeployment,
} from './_deployment-boundary.js'

export const config = { runtime: 'edge' }

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || ''
const SUPABASE_ANON_KEY = process.env.SUPABASE_PUBLISHABLE_KEY
  || process.env.SUPABASE_ANON_KEY
  || process.env.VITE_SUPABASE_PUBLISHABLE_KEY
  || process.env.VITE_SUPABASE_ANON_KEY
  || ''
const PUBLIC_SITE_RAW = process.env.DEPLOYMENT_APP_ORIGIN
  || process.env.SHARE_SITE_URL
  || process.env.DIGEST_APP_URL
  || ''

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const MAX_PUBLIC_RESPONSE_BYTES = 64 * 1024
// The locales items.source_lang is constrained to (migration 015). Anything
// else — including the null carried by listings written before the column
// existed — leaves the interstitial on its own Chinese copy.
const DOCUMENT_LANGS = new Set(['zh', 'en', 'ja', 'ko', 'zh-Hant'])

function supabaseHeaders(key, authorization = '', extra = {}) {
  const headers = { apikey: key, ...extra }
  if (authorization) headers.Authorization = authorization
  else if (!/^sb_(?:publishable|secret)_/.test(key)) headers.Authorization = `Bearer ${key}`
  return headers
}

function escapeHtml(s) {
  return String(s || '').replace(/[&<>"']/g, c => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ))
}

function safeOrigin(raw, fallback = '') {
  try {
    const parsed = new URL(raw)
    if (parsed.protocol === 'https:' || (parsed.protocol === 'http:' && parsed.hostname === 'localhost')) {
      return parsed.origin
    }
  } catch {}
  return fallback
}

const SUPABASE_ORIGIN = safeOrigin(SUPABASE_URL, '')

// String#slice counts UTF-16 units, so a cut can land between the two halves
// of an emoji and leave a lone surrogate — U+FFFD once the response is encoded.
function truncate(s, max) {
  const cut = s.slice(0, max)
  return /[\uD800-\uDBFF]$/.test(cut) ? cut.slice(0, -1) : cut
}

// The apex 308-redirects to www, so a canonical on the configured apex origin
// costs every share click an extra hop. Use the www form when that is the host
// the request actually arrived on.
function canonicalSite(configured, requestUrl) {
  const host = new URL(configured).hostname
  if (requestUrl.protocol === 'https:' && requestUrl.hostname === `www.${host}`) return requestUrl.origin
  return configured
}

// Mirrors formatPrice in app/src/utils: whole dollars stay bare, anything else
// carries two decimals, so 18.5 in the database renders as $18.50 like the app.
function formatPrice(price) {
  const raw = Number.isInteger(price) ? String(price) : price.toFixed(2)
  const [whole, decimal] = raw.split('.')
  return '$' + whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (decimal ? `.${decimal}` : '')
}

// Rent is quoted per month, per week or for the whole stay, and a ride per seat;
// a bare amount reads as the total. Mirrors listingPriceLabel in app/src/utils:
// only housing and rideshare listings carry a unit, and only these units.
const PRICE_UNITS = {
  housing: {
    month: ' per month / \u6bcf\u6708',
    week: ' per week / \u6bcf\u5468',
    total: ' total / \u603b\u4ef7',
  },
  rideshare: { person: ' per person / \u6bcf\u4eba' },
}

function safeImageUrl(value, fallback, siteOrigin) {
  if (typeof value !== 'string' || !value) return fallback
  try {
    const parsed = new URL(value)
    if (parsed.protocol !== 'https:') return fallback
    if (parsed.origin !== SUPABASE_ORIGIN && parsed.origin !== siteOrigin) return fallback
    return parsed.toString()
  } catch {
    return fallback
  }
}

// The rows of one public read, or null when the read itself failed: an answer with no rows and
// no usable answer are different things to the card and to the caches in front of it.
async function readPublicRows(path) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 5000)
  try {
    const response = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
      headers: supabaseHeaders(SUPABASE_ANON_KEY, '', {
        Accept: 'application/json',
      }),
      redirect: 'manual',
      signal: controller.signal,
    })
    if (!response.ok || response.redirected) {
      await response.body?.cancel().catch(() => {})
      return null
    }
    const declared = response.headers.get('content-length')
    if (declared != null && (!/^\d+$/.test(declared) || Number(declared) > MAX_PUBLIC_RESPONSE_BYTES)) {
      await response.body?.cancel().catch(() => {})
      return null
    }
    if (!response.body) return null
    const reader = response.body.getReader()
    const decoder = new TextDecoder()
    let total = 0
    let raw = ''
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      total += value.byteLength
      if (total > MAX_PUBLIC_RESPONSE_BYTES) {
        await reader.cancel().catch(() => {})
        return null
      }
      raw += decoder.decode(value, { stream: true })
    }
    raw += decoder.decode()
    let rows
    try { rows = JSON.parse(raw) } catch { return null }
    return Array.isArray(rows) ? rows : null
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

function responseHeaders(boundary) {
  const headers = {
    'content-type': 'text/html; charset=utf-8',
    'cache-control': 'public, max-age=60, s-maxage=300',
    'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; img-src https:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
    'referrer-policy': 'no-referrer',
    'x-content-type-options': 'nosniff',
    'x-frame-options': 'DENY',
  }
  if (isNonProductionDeployment(boundary)) {
    headers['x-robots-tag'] = 'noindex, nofollow, noarchive'
  }
  return headers
}

async function responseForRequest(req, boundary) {
  const deploymentError = deploymentBoundaryResponse(boundary)
  if (deploymentError) return deploymentError
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return new Response('Method Not Allowed', {
      status: 405,
      headers: {
        ...responseHeaders(boundary),
        allow: 'GET, HEAD',
        'cache-control': 'no-store, max-age=0',
      },
    })
  }
  const url = new URL(req.url)
  const rawId = url.searchParams.get('id')
  const id = UUID_RE.test(rawId || '') ? rawId : null
  const site = canonicalSite(boundary.appOrigin || safeOrigin(PUBLIC_SITE_RAW, url.origin), url)

  let item = null
  let readFailed = false
  if (id && SUPABASE_URL && SUPABASE_ANON_KEY) {
    const rows = await readPublicRows(
      `items_visible?id=eq.${encodeURIComponent(id)}`
      + '&select=id,title,description,price,category,images,listing_type,status,source_lang,title_i18n,description_i18n&limit=1',
    )
    readFailed = rows === null
    item = rows?.[0] || null
  }

  // The unit is in listing_details, which items_visible does not carry. The view
  // above still decides whether there is a card; for the two kinds that have a
  // unit, and a price for it to follow, the listing's own row is read by id with
  // the same anonymous key. As in the app, the details must be of the listing's
  // own kind. A read that fails leaves the card as it was.
  let priceUnit = ''
  const units = item && item.price > 0 && Object.hasOwn(PRICE_UNITS, item.category) ? PRICE_UNITS[item.category] : null
  if (units) {
    const rows = await readPublicRows(`items?id=eq.${encodeURIComponent(id)}&select=listing_details&limit=1`)
    if (rows === null) readFailed = true
    const details = rows?.[0]?.listing_details
    if (details?.kind === item.category && typeof details.price_unit === 'string' && Object.hasOwn(units, details.price_unit)) {
      priceUnit = units[details.price_unit]
    }
  }

  // Price label: a wanted/ISO post's `price` is a budget (often 0) and a free
  // sell item is price 0 — neither should render a bare "$0".
  const amountLabel = !item ? ''
    : item.listing_type === 'wanted'
      ? (item.price > 0 ? `Budget / 求购预算 ${formatPrice(Number(item.price))}` : 'Wanted / 求购 · Budget negotiable / 预算面议')
      : (item.price > 0 ? formatPrice(Number(item.price)) : 'Free / 免费')
  // Free and negotiable have no amount, and so no unit: it is only read above for a price.
  const priceLabel = amountLabel + priceUnit
  const namePrefix = item && item.listing_type === 'wanted' ? 'Looking for / 求购: ' : ''
  // items_visible only hides 'deleted', so a sold or reserved listing unfurls
  // here too. Without this the card is byte-identical to an on-sale one, and
  // forwarding it to a group chat sends several people after something that is
  // already gone. Wording matches the app's own status labels.
  const statusPrefix = !item ? ''
    : item.status === 'sold' ? 'Sold / 已售出 · '
      : item.status === 'reserved' ? 'Reserved / 已预留 · '
        : ''
  const preferredLang = url.searchParams.get('lang') === 'zh' ? 'zh' : 'en'
  const translatedTitle = item?.title_i18n?.[preferredLang]
  const translatedDescription = item?.description_i18n?.[preferredLang]
  const usable = text => typeof text === 'string' && text.trim() && (preferredLang !== 'en' || !/[㐀-鿿ぁ-ヿ가-힣]/.test(text))
  const displayTitle = usable(translatedTitle) ? translatedTitle : item?.title
  const displayDescription = usable(translatedDescription) ? translatedDescription : item?.description
  const title = item ? `${statusPrefix}${namePrefix}${displayTitle} · ${priceLabel}` : '玉米地 · 社区'
  const desc = item ? (truncate(displayDescription || '', 160) || `${priceLabel} on Cornfield`) : 'Chinese community in Illinois, now open in Champaign-Urbana. 伊利诺伊华人论坛，现开放香槟地区。'
  const fallbackImage = `${site}/static/app-icon-512.png`
  const image = safeImageUrl(item?.images?.[0], fallbackImage, site)
  // A well-formed id that reads back nothing is a deleted or hidden listing,
  // and the detail route has a screen that says so. Falling back to the site
  // root dropped whoever tapped the forwarded link on the home page instead,
  // with nothing to tell them the listing was gone.
  const destination = id ? `${site}/#/pages/detail/index?id=${id}` : site
  const canonical = id ? `${site}/share/${id}${url.searchParams.get('lang') === 'zh' ? '?lang=zh' : ''}` : site
  const escapedCanonical = escapeHtml(canonical)
  // source_lang records what the seller actually typed in, so a screen reader
  // gets the right voice and a translator stops "translating" an English
  // listing out of Chinese. The generic card uses English first with Chinese labels.
  const docLang = usable(translatedTitle) ? preferredLang : (DOCUMENT_LANGS.has(item?.source_lang) ? item.source_lang : 'en')

  const html = `<!DOCTYPE html>
<html lang="${docLang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="icon" type="image/png" href="${site}/static/app-icon-192.png">
<link rel="apple-touch-icon" href="${site}/static/app-icon-512.png">
<title>${escapeHtml(title)}</title>
<meta name="description" content="${escapeHtml(desc)}">
<link rel="canonical" href="${escapedCanonical}">
<meta property="og:type" content="product">
<meta property="og:title" content="${escapeHtml(title)}">
<meta property="og:description" content="${escapeHtml(desc)}">
<meta property="og:image" content="${escapeHtml(image)}">
<meta property="og:image:alt" content="${escapeHtml(title)}">
<meta property="og:url" content="${escapedCanonical}">
<meta property="og:site_name" content="玉米地 Cornfield">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${escapeHtml(title)}">
<meta name="twitter:description" content="${escapeHtml(desc)}">
<meta name="twitter:image" content="${escapeHtml(image)}">
<meta http-equiv="refresh" content="0; url=${escapeHtml(destination)}">
<style>body{margin:0;font-family:-apple-system,sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;background:#f2f2f7;color:#636366}</style>
</head>
<body><p lang="en">Loading Cornfield...</p></body>
</html>`

  // A card built on a failed read is not kept by any cache in front of this function, so the next
  // request reads again; a read that answered, with or without a usable row, is kept as before.
  return new Response(html, {
    status: 200,
    headers: readFailed ? { ...responseHeaders(boundary), 'cache-control': 'no-store, max-age=0' } : responseHeaders(boundary),
  })
}

export default async function handler(req) {
  const boundary = evaluateDeploymentBoundary({ supabaseUrl: SUPABASE_URL })
  const response = await responseForRequest(req, boundary)
  if (req.method !== 'HEAD') return response
  return new Response(null, {
    status: response.status,
    statusText: response.statusText,
    headers: response.headers,
  })
}
