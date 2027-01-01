/**
 * One-shot, process-local navigation handoffs.
 *
 * Search/category handoffs deliberately never touch durable storage: they are
 * UI navigation state, not account data or search history. The address of a
 * first visit is parsed into a route descriptor, and only one that parses
 * opens as it is. Login targets use the same descriptor model plus an opaque
 * nonce; only that bounded record is mirrored to H5 sessionStorage so Google
 * OAuth can survive a full-page trip to the provider. The record may also say
 * what the visitor was doing when the sign-in page opened. That is checked like
 * the target, and handed once to the page the return opens.
 */

export interface NavigationIntentOwner {
  readonly userId: string | null
  readonly identityGeneration: number
}

export type HomeNavigationIntent =
  | { readonly kind: 'query'; readonly query: string }
  | { readonly kind: 'category'; readonly category: ItemCategoryIntent }
  // A saved search opens the market with what it was saved with. A price left empty is null.
  | {
    readonly kind: 'saved-search'
    readonly query: string
    readonly category: ItemCategoryIntent | null
    readonly listingType: 'sell' | 'wanted'
    readonly priceMin: number | null
    readonly priceMax: number | null
  }

type ItemCategoryIntent =
  | 'electronics'
  | 'furniture'
  | 'housing'
  | 'clothing'
  | 'books'
  | 'vehicles'
  | 'rideshare'
  | 'daily'
  | 'food'
  | 'other'

export type ReturnRoutePurpose = 'welcome' | 'login'

export interface ReturnRouteDescriptor {
  readonly path: string
  readonly params: Readonly<Record<string, string>>
}

interface OwnedHomeNavigationIntent {
  readonly owner: NavigationIntentOwner
  readonly value: HomeNavigationIntent
}

export interface PublishNavigationIntent {
  readonly listingType: 'sell' | 'wanted'
  readonly category: ItemCategoryIntent | ''
}

let pendingPublishNavigationIntent: { owner: NavigationIntentOwner; value: PublishNavigationIntent } | null = null

export function parsePublishNavigationIntent(value: Record<string, unknown>): PublishNavigationIntent | null {
  if (value.listingType !== 'sell' && value.listingType !== 'wanted') return null
  const category = value.category || ''
  if (category !== '' && !ITEM_CATEGORIES.has(category as ItemCategoryIntent)) return null
  return { listingType: value.listingType, category: category as ItemCategoryIntent | '' }
}

export function stagePublishNavigationIntent(value: PublishNavigationIntent, owner: NavigationIntentOwner): void {
  const parsed = parsePublishNavigationIntent(value as unknown as Record<string, unknown>)
  pendingPublishNavigationIntent = parsed ? { owner: cleanOwner(owner), value: parsed } : null
}

export function consumePublishNavigationIntent(owner: NavigationIntentOwner): PublishNavigationIntent | null {
  const pending = pendingPublishNavigationIntent
  pendingPublishNavigationIntent = null
  return pending && sameOwner(pending.owner, cleanOwner(owner)) ? pending.value : null
}

/** The words of a market search that found nothing, for the saved-searches form. */
export interface SavedSearchNavigationIntent {
  readonly keyword: string
  readonly listingType: 'sell' | 'wanted'
}

let pendingSavedSearchNavigationIntent: { owner: NavigationIntentOwner; value: SavedSearchNavigationIntent } | null = null

function parseSavedSearchNavigationIntent(value: Record<string, unknown>): SavedSearchNavigationIntent | null {
  // The saved-search form takes at most 60 UTF-16 units.
  if (typeof value.keyword !== 'string' || !value.keyword.trim() || value.keyword.length > 60) return null
  if (value.listingType !== 'sell' && value.listingType !== 'wanted') return null
  return { keyword: value.keyword, listingType: value.listingType }
}

export function stageSavedSearchNavigationIntent(value: SavedSearchNavigationIntent, owner: NavigationIntentOwner): void {
  const parsed = parseSavedSearchNavigationIntent(value as unknown as Record<string, unknown>)
  pendingSavedSearchNavigationIntent = parsed ? { owner: cleanOwner(owner), value: parsed } : null
}

export function consumeSavedSearchNavigationIntent(owner: NavigationIntentOwner): SavedSearchNavigationIntent | null {
  const pending = pendingSavedSearchNavigationIntent
  pendingSavedSearchNavigationIntent = null
  return pending && sameOwner(pending.owner, cleanOwner(owner)) ? pending.value : null
}

/** The words the market is searching for, for the search page its search field opens. */
let pendingSearchWords: { owner: NavigationIntentOwner; value: string } | null = null

export function stageSearchWords(words: string, owner: NavigationIntentOwner): void {
  // The market searches for at most 120 characters (stageHomeNavigationIntent). No words stage nothing.
  const valid = typeof words === 'string' && !!words.trim() && words.length <= 120
  pendingSearchWords = valid ? { owner: cleanOwner(owner), value: words } : null
}

export function consumeSearchWords(owner: NavigationIntentOwner): string | null {
  const pending = pendingSearchWords
  pendingSearchWords = null
  return pending && sameOwner(pending.owner, cleanOwner(owner)) ? pending.value : null
}

/**
 * What a signed-out visitor was doing when the sign-in page opened. It travels on the login-return
 * record and is handed over once, to the page that return opens, for the account that signed in.
 */
export type LoginReturnAction = {
  /** A reply typed into a topic's reply box, or into the reply sheet of an update in the list. */
  readonly kind: 'reply'
  /** The topic, or the update the sheet was opened on. */
  readonly postId: string
  readonly text: string
  /** The reply being answered, or null for a reply to the topic itself. */
  readonly replyToId: string | null
} | {
  /** "New topic" on the community page: the editor opens when the visitor is back. */
  readonly kind: 'compose'
  /** The board they were on, or null on the community home and in all discussions. */
  readonly board: string | null
  /** The search that found nothing, which becomes the title. Empty from anywhere else. */
  readonly title: string
} | {
  /** "Tell me when one is posted" on an empty market search: the saved-search form opens with it. */
  readonly kind: 'save-search'
  readonly keyword: string
  readonly listingType: 'sell' | 'wanted'
}

interface LoginReturnRecord {
  readonly version: 1
  readonly nonce: string
  readonly route: ReturnRouteDescriptor
  readonly createdAt: number
  readonly originIdentityGeneration: number
  readonly state: 'staged' | 'authorized'
  readonly authorizedUserId?: string
  readonly authorizedIdentityGeneration?: number
  readonly action?: LoginReturnAction
}

interface TimedOptions {
  readonly now?: number
}

interface StageOptions extends TimedOptions {
  readonly nonce?: string
  /** Kept only when it passes the same checks as a stored one; a malformed one is left out. */
  readonly action?: unknown
}

interface LaunchOptions {
  readonly path?: unknown
  readonly query?: Readonly<Record<string, unknown>>
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const NONCE_RE = /^[A-Za-z0-9_-]{12,80}$/
const MAX_RETURN_TARGET_LENGTH = 1024
const MAX_LOGIN_INTENT_AGE_MS = 30 * 60 * 1000
const LOGIN_SESSION_KEY = 'caaci.login-return.v1'
// What the reply boxes take (maxlength on the topic page and on the reply sheet).
const MAX_REPLY_DRAFT_LENGTH = 1000
// What a topic title takes, in characters as the editor counts them (POST_TITLE_MAX).
const MAX_TOPIC_TITLE_LENGTH = 120

const ITEM_CATEGORIES = new Set<ItemCategoryIntent>([
  'electronics',
  'furniture',
  'housing',
  'clothing',
  'books',
  'vehicles',
  'rideshare',
  'daily',
  'food',
  'other',
])

const WELCOME_UUID_ROUTES = new Set([
  '/pages/detail/index',
  '/pages/post/index',
  '/pages/seller/index',
  '/pages/chat/index',
  '/pages/event/detail/index',
])

const WELCOME_NO_PARAM_ROUTES = new Set([
  '/pages/plaza/index',
  '/pages/events/index',
])

// The boards the community page knows (POST_CATEGORIES). This module imports nothing, so the
// list is repeated here and navigation-intent-boundary.test.mjs holds it to that one.
const COMMUNITY_BOARDS = new Set([
  'campus-life', 'settling-market', 'alumni-career', 'events-social', 'local-deals',
])
const ISO_INSTANT_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?(?:Z|[+-]\d{2}:\d{2})$/
const MAX_INSTANT_LENGTH = 40

/*
 * What a route may carry besides its id (SPEC 4.4). A rule answers with the value to keep, with
 * null when the whole target is refused, or with undefined when only the parameter is dropped.
 */
type OptionalParamRule = (value: string) => string | null | undefined

const OPTIONAL_ROUTE_PARAMS = new Map<string, ReadonlyMap<string, OptionalParamRule>>([
  // An unknown board or view is not an error: the page opens the community home.
  ['/pages/plaza/index', new Map<string, OptionalParamRule>([
    ['board', value => (COMMUNITY_BOARDS.has(value) ? value : undefined)],
    ['view', value => (value === 'all' ? value : undefined)],
  ])],
  // A link to one reply names it by id. A reply notice names the instant it was written.
  ['/pages/post/index', new Map<string, OptionalParamRule>([
    ['comment', canonicalUuid],
    ['reply_at', value => (
      value.length <= MAX_INSTANT_LENGTH && ISO_INSTANT_RE.test(value) && Number.isFinite(Date.parse(value))
        ? value
        : null
    )],
  ])],
  // The member's topic lists: an unknown view opens the first of them, as the page itself does.
  ['/pages/my-topics/index', new Map<string, OptionalParamRule>([
    ['view', value => (['mine', 'watched', 'saved'].includes(value) ? value : undefined)],
  ])],
])

const LOGIN_NO_PARAM_ROUTES = new Set([
  '/pages/index/index',
  '/pages/plaza/index',
  '/pages/publish/index',
  '/pages/messages/index',
  '/pages/profile/index',
  '/pages/following/index',
  '/pages/saved-searches/index',
  '/pages/notifications/index',
  '/pages/history/index',
  '/pages/settings/index',
  '/pages/account-link/index',
  '/pages/blocked/index',
  '/pages/illini-verify/index',
  '/pages/profile/edit',
  '/pages/events/index',
  '/pages/event/create/index',
  '/pages/my-topics/index',
])

const LOGIN_UUID_ROUTES = new Set([
  ...WELCOME_UUID_ROUTES,
  '/pages/publish/edit',
])

let pendingHomeNavigationIntent: OwnedHomeNavigationIntent | null = null
let pendingLoginReturnIntent: LoginReturnRecord | null = null
// What a consumed login return carried, until the page it opened collects it.
let pendingLoginReturnAction: {
  owner: NavigationIntentOwner
  path: string
  action: LoginReturnAction
  expiresAt: number
} | null = null

function sameOwner(a: NavigationIntentOwner, b: NavigationIntentOwner): boolean {
  return a.userId === b.userId && a.identityGeneration === b.identityGeneration
}

function cleanOwner(owner: NavigationIntentOwner): NavigationIntentOwner {
  return {
    userId: typeof owner?.userId === 'string' ? owner.userId : null,
    identityGeneration: Number.isInteger(owner?.identityGeneration)
      ? owner.identityGeneration
      : -1,
  }
}

export function stageHomeNavigationIntent(
  value: HomeNavigationIntent,
  owner: NavigationIntentOwner,
): boolean {
  let normalized: HomeNavigationIntent | null = null
  if (value?.kind === 'query') {
    // An empty query is a search emptied on the search page: the market drops it.
    normalized = { kind: 'query', query: String(value.query || '').trim().slice(0, 120) }
  } else if (value?.kind === 'category' && ITEM_CATEGORIES.has(value.category)) {
    normalized = { kind: 'category', category: value.category }
  } else if (value?.kind === 'saved-search') {
    const query = typeof value.query === 'string' ? value.query.trim() : ''
    if (
      query
      && query.length <= 120
      && (value.category === null || ITEM_CATEGORIES.has(value.category))
      && (value.listingType === 'sell' || value.listingType === 'wanted')
      && isPriceOrNull(value.priceMin)
      && isPriceOrNull(value.priceMax)
    ) {
      normalized = {
        kind: 'saved-search',
        query,
        category: value.category,
        listingType: value.listingType,
        priceMin: value.priceMin,
        priceMax: value.priceMax,
      }
    }
  }
  if (!normalized) return false
  pendingHomeNavigationIntent = { owner: cleanOwner(owner), value: normalized }
  return true
}

function isPriceOrNull(value: unknown): value is number | null {
  return value === null || (typeof value === 'number' && Number.isFinite(value) && value >= 0)
}

export function consumeHomeNavigationIntent(
  owner: NavigationIntentOwner,
): HomeNavigationIntent | null {
  const pending = pendingHomeNavigationIntent
  if (!pending) return null
  // A mismatched authority can never revive this intent later.
  pendingHomeNavigationIntent = null
  return sameOwner(pending.owner, cleanOwner(owner)) ? pending.value : null
}

export function clearHomeNavigationIntent(): void {
  pendingHomeNavigationIntent = null
}

function routePolicy(
  path: string,
  purpose: ReturnRoutePurpose,
): { required: readonly string[] } | null {
  if (purpose === 'welcome') {
    if (WELCOME_NO_PARAM_ROUTES.has(path)) return { required: [] }
    return WELCOME_UUID_ROUTES.has(path) ? { required: ['id'] } : null
  }
  if (LOGIN_NO_PARAM_ROUTES.has(path)) return { required: [] }
  if (LOGIN_UUID_ROUTES.has(path)) return { required: ['id'] }
  return null
}

function containsUnsafeEncoding(value: string): boolean {
  return /%25|%2e|%2f|%5c/i.test(value)
}

export function parseReturnRoute(
  rawTarget: unknown,
  purpose: ReturnRoutePurpose,
): ReturnRouteDescriptor | null {
  if (typeof rawTarget !== 'string') return null
  const raw = rawTarget.trim()
  if (
    !raw
    || raw.length > MAX_RETURN_TARGET_LENGTH
    || !raw.startsWith('/')
    || raw.startsWith('//')
    || raw.includes('\\')
    || raw.includes('#')
    || /[\u0000-\u001f\u007f]/.test(raw)
    || containsUnsafeEncoding(raw)
  ) return null

  const queryAt = raw.indexOf('?')
  const rawPath = queryAt >= 0 ? raw.slice(0, queryAt) : raw
  if (
    rawPath.includes('%')
    || rawPath.includes('..')
    || !/^\/pages(?:\/[a-z0-9-]+){2,3}$/.test(rawPath)
  ) return null

  const policy = routePolicy(rawPath, purpose)
  if (!policy) return null

  const query = queryAt >= 0 ? raw.slice(queryAt + 1) : ''
  const search = new URLSearchParams(query)
  // Only these public enum values may accompany a publishing login return.
  // Keeping them on the authorized return record also survives OAuth reloads.
  if (purpose === 'login' && rawPath === '/pages/publish/index' && query) {
    const fields: Record<string, string> = {}
    let invalid = false
    search.forEach((value, key) => {
      if (!['listingType', 'category'].includes(key) || key in fields) invalid = true
      fields[key] = value
    })
    const intent = parsePublishNavigationIntent(fields)
    if (invalid || !intent) return null
    return { path: rawPath, params: { listingType: intent.listingType, ...(intent.category ? { category: intent.category } : {}) } }
  }
  const allowed = new Set(policy.required)
  const optional = OPTIONAL_ROUTE_PARAMS.get(rawPath)
  const seen = new Set<string>()
  const params: Record<string, string> = {}
  let invalidParam = false
  search.forEach((value, key) => {
    if ((!allowed.has(key) && !optional?.has(key)) || seen.has(key) || value.length > 120) {
      invalidParam = true
      return
    }
    seen.add(key)
    params[key] = value
  })
  if (invalidParam) return null
  for (const key of policy.required) {
    const value = params[key]
    if (!value || !UUID_RE.test(value)) return null
    params[key] = value.toLowerCase()
  }
  for (const [key, rule] of optional ?? []) {
    if (!seen.has(key)) continue
    const kept = rule(params[key])
    if (kept === null) return null
    if (kept === undefined) delete params[key]
    else params[key] = kept
  }
  return { path: rawPath, params }
}

export function canonicalReturnRoute(
  route: ReturnRouteDescriptor | null,
): string | null {
  if (!route) return null
  const entries = Object.entries(route.params)
  if (entries.length === 0) return route.path
  const query = entries
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
    .join('&')
  return `${route.path}?${query}`
}

function parseStoredRouteDescriptor(
  value: unknown,
  purpose: ReturnRoutePurpose,
): ReturnRouteDescriptor | null {
  if (!value || typeof value !== 'object') return null
  const row = value as { path?: unknown; params?: unknown }
  if (typeof row.path !== 'string' || !row.params || typeof row.params !== 'object') return null
  const paramEntries = Object.entries(row.params as Record<string, unknown>)
  if (paramEntries.some(([, param]) => typeof param !== 'string')) return null
  const canonical = canonicalReturnRoute({
    path: row.path,
    params: Object.fromEntries(paramEntries) as Record<string, string>,
  })
  return parseReturnRoute(canonical, purpose)
}

function routeFromPathAndQuery(
  path: unknown,
  query: Readonly<Record<string, unknown>> | undefined,
  purpose: ReturnRoutePurpose,
): ReturnRouteDescriptor | null {
  if (typeof path !== 'string') return null
  const normalizedPath = path.startsWith('/') ? path : `/${path}`
  const entries = Object.entries(query || {})
  if (entries.some(([, value]) => typeof value !== 'string')) return null
  const suffix = entries.length === 0
    ? ''
    : `?${entries.map(([key, value]) => (
      `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`
    )).join('&')}`
  return parseReturnRoute(`${normalizedPath}${suffix}`, purpose)
}

export function welcomeRouteFromLaunch(
  launchOptions: LaunchOptions | undefined,
  h5Hash: unknown,
): ReturnRouteDescriptor | null {
  if (typeof h5Hash === 'string' && h5Hash.startsWith('#/')) {
    // A real H5 hash route is more authoritative than the generic launch path.
    return parseReturnRoute(h5Hash.slice(1), 'welcome')
  }
  return routeFromPathAndQuery(launchOptions?.path, launchOptions?.query, 'welcome')
}

export function loginReturnRouteFromPage(page: unknown): string | null {
  if (!page || typeof page !== 'object') return null
  const candidate = page as {
    route?: unknown
    options?: Readonly<Record<string, unknown>>
    $page?: { fullPath?: unknown }
  }
  if (typeof candidate.$page?.fullPath === 'string') {
    const h5Route = parseReturnRoute(candidate.$page.fullPath, 'login')
    if (h5Route) return canonicalReturnRoute(h5Route)
  }
  return canonicalReturnRoute(
    routeFromPathAndQuery(candidate.route, candidate.options, 'login'),
  )
}

function randomNonce(): string {
  const randomUuid = globalThis.crypto?.randomUUID?.()
  if (randomUuid) return randomUuid.replace(/-/g, '')
  const random = Math.random().toString(36).slice(2)
  return `${Date.now().toString(36)}${random}${random}`.slice(0, 32)
}

function sessionStorageApi(): Storage | null {
  try {
    return typeof window !== 'undefined' && window.sessionStorage
      ? window.sessionStorage
      : null
  } catch {
    return null
  }
}

function persistLoginRecord(record: LoginReturnRecord | null): void {
  pendingLoginReturnIntent = record
  const storage = sessionStorageApi()
  if (!storage) return
  try {
    if (record) storage.setItem(LOGIN_SESSION_KEY, JSON.stringify(record))
    else storage.removeItem(LOGIN_SESSION_KEY)
  } catch {
    // Runtime state still covers email/password and mini-program auth.
  }
}

function canonicalUuid(value: unknown): string | null {
  return typeof value === 'string' && UUID_RE.test(value) ? value.toLowerCase() : null
}

function parseLoginReturnAction(value: unknown, route: ReturnRouteDescriptor): LoginReturnAction | null {
  if (!value || typeof value !== 'object') return null
  const { kind, postId, text, replyToId, board, title } = value as Record<string, unknown>
  if (kind === 'save-search') {
    // Only the saved-searches page has the form.
    if (route.path !== '/pages/saved-searches/index') return null
    const request = parseSavedSearchNavigationIntent(value as Record<string, unknown>)
    return request ? { kind: 'save-search', ...request } : null
  }
  if (kind === 'compose') {
    // Only the community page has the editor. The board is one it knows, or none.
    const chosen = typeof board === 'string' && COMMUNITY_BOARDS.has(board) ? board : null
    if (
      route.path !== '/pages/plaza/index'
      || (board !== null && !chosen)
      || typeof title !== 'string'
      || Array.from(title).length > MAX_TOPIC_TITLE_LENGTH
    ) return null
    return { kind: 'compose', board: chosen, title }
  }
  const topic = canonicalUuid(postId)
  const answered = canonicalUuid(replyToId)
  if (
    kind !== 'reply'
    || !topic
    || typeof text !== 'string'
    || text.length > MAX_REPLY_DRAFT_LENGTH
    || (replyToId !== null && !answered)
  ) return null
  // A topic page takes the reply written under that topic. The community page opens the sheet of
  // the update the draft names. No other page has a reply box.
  if (route.path === '/pages/post/index' ? route.params.id !== topic : route.path !== '/pages/plaza/index') return null
  return { kind: 'reply', postId: topic, text, replyToId: answered }
}

function validLoginRecord(value: unknown, now: number): value is LoginReturnRecord {
  if (!value || typeof value !== 'object') return false
  const row = value as Partial<LoginReturnRecord>
  const route = parseStoredRouteDescriptor(row.route, 'login')
  if (
    row.version !== 1
    || typeof row.nonce !== 'string'
    || !NONCE_RE.test(row.nonce)
    || !route
    // What the record carries for its page is held to the checks it passed when it was staged.
    || (row.action !== undefined && !parseLoginReturnAction(row.action, route))
    || typeof row.createdAt !== 'number'
    || !Number.isFinite(row.createdAt)
    || now < row.createdAt
    || now - row.createdAt > MAX_LOGIN_INTENT_AGE_MS
    || typeof row.originIdentityGeneration !== 'number'
    || !Number.isInteger(row.originIdentityGeneration)
    || (row.state !== 'staged' && row.state !== 'authorized')
  ) return false
  if (row.state === 'authorized') {
    return typeof row.authorizedUserId === 'string'
      && UUID_RE.test(row.authorizedUserId)
      && typeof row.authorizedIdentityGeneration === 'number'
      && Number.isInteger(row.authorizedIdentityGeneration)
  }
  return row.authorizedUserId === undefined && row.authorizedIdentityGeneration === undefined
}

function loadLoginRecord(now: number): LoginReturnRecord | null {
  if (validLoginRecord(pendingLoginReturnIntent, now)) return pendingLoginReturnIntent
  const storage = sessionStorageApi()
  if (!storage) {
    pendingLoginReturnIntent = null
    return null
  }
  try {
    const parsed: unknown = JSON.parse(storage.getItem(LOGIN_SESSION_KEY) || 'null')
    if (validLoginRecord(parsed, now)) {
      pendingLoginReturnIntent = parsed
      return parsed
    }
  } catch {}
  persistLoginRecord(null)
  return null
}

export function stageLoginReturnIntent(
  rawTarget: unknown,
  owner: NavigationIntentOwner,
  options: StageOptions = {},
): string | null {
  const clean = cleanOwner(owner)
  // Return intent is minted only from an authoritative anonymous action.
  if (clean.userId !== null || clean.identityGeneration < 0) return null
  const route = parseReturnRoute(rawTarget, 'login')
  const nonce = options.nonce || randomNonce()
  const now = options.now ?? Date.now()
  if (!route || !NONCE_RE.test(nonce) || !Number.isFinite(now)) return null
  const action = parseLoginReturnAction(options.action, route)
  persistLoginRecord({
    version: 1,
    nonce,
    route,
    createdAt: now,
    originIdentityGeneration: clean.identityGeneration,
    state: 'staged',
    ...(action ? { action } : {}),
  })
  return nonce
}

export function buildLoginRoute(nonce: unknown, mode?: unknown): string {
  const query: string[] = []
  if (typeof nonce === 'string' && NONCE_RE.test(nonce)) query.push(`intent=${encodeURIComponent(nonce)}`)
  // "Join" opens the page on its sign-up tab. Only this value names it: whatever else a caller
  // was handed, a click included, leaves the address as it was.
  if (mode === 'signup') query.push('mode=signup')
  return query.length ? `/pages/login/index?${query.join('&')}` : '/pages/login/index'
}

export function readLoginIntentNonce(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  let value = raw
  try { value = decodeURIComponent(raw) } catch { return null }
  return NONCE_RE.test(value) ? value : null
}

export function authorizeLoginReturnIntent(
  rawNonce: unknown,
  authenticatedOwner: NavigationIntentOwner,
  options: TimedOptions = {},
): boolean {
  const nonce = readLoginIntentNonce(rawNonce)
  const owner = cleanOwner(authenticatedOwner)
  const now = options.now ?? Date.now()
  const record = loadLoginRecord(now)
  if (
    !nonce
    || !record
    || record.nonce !== nonce
    || record.state !== 'staged'
    || !owner.userId
    || !UUID_RE.test(owner.userId)
    || owner.identityGeneration < 0
  ) return false
  persistLoginRecord({
    ...record,
    state: 'authorized',
    authorizedUserId: owner.userId.toLowerCase(),
    authorizedIdentityGeneration: owner.identityGeneration,
  })
  return true
}

function authorizedRecord(
  rawNonce: unknown,
  ownerInput: NavigationIntentOwner,
  options: TimedOptions,
): LoginReturnRecord | null {
  const nonce = readLoginIntentNonce(rawNonce)
  const owner = cleanOwner(ownerInput)
  const record = loadLoginRecord(options.now ?? Date.now())
  if (!nonce || !record || record.nonce !== nonce || record.state !== 'authorized') return null
  if (
    record.authorizedUserId !== owner.userId?.toLowerCase()
    || record.authorizedIdentityGeneration !== owner.identityGeneration
  ) {
    // Identity mismatch is authoritative revocation, not a temporary miss.
    // Otherwise A -> B -> A could revive A's old target during the TTL.
    persistLoginRecord(null)
    return null
  }
  return record
}

function authorizedTarget(
  rawNonce: unknown,
  owner: NavigationIntentOwner,
  options: TimedOptions,
): string | null {
  const record = authorizedRecord(rawNonce, owner, options)
  return record ? canonicalReturnRoute(parseStoredRouteDescriptor(record.route, 'login')) : null
}

export function peekAuthorizedLoginReturnIntent(
  rawNonce: unknown,
  owner: NavigationIntentOwner,
  options: TimedOptions = {},
): string | null {
  return authorizedTarget(rawNonce, owner, options)
}

export function consumeAuthorizedLoginReturnIntent(
  rawNonce: unknown,
  owner: NavigationIntentOwner,
  options: TimedOptions = {},
): string | null {
  const record = authorizedRecord(rawNonce, owner, options)
  const route = record && parseStoredRouteDescriptor(record.route, 'login')
  if (!record || !route) return null
  // The record is gone after this call. What it carried for the page it opens is handed over first.
  const action = parseLoginReturnAction(record.action, route)
  pendingLoginReturnAction = action
    ? { owner: cleanOwner(owner), path: route.path, action, expiresAt: record.createdAt + MAX_LOGIN_INTENT_AGE_MS }
    : null
  persistLoginRecord(null)
  return canonicalReturnRoute(route)
}

/**
 * The page a sign-in returned to collects what its visitor was doing. Whoever asks first ends it:
 * another page, another account or a late call never brings it back.
 */
export function consumeLoginReturnAction(
  path: string,
  owner: NavigationIntentOwner,
  options: TimedOptions = {},
): LoginReturnAction | null {
  const pending = pendingLoginReturnAction
  pendingLoginReturnAction = null
  if (
    !pending
    || pending.path !== path
    || (options.now ?? Date.now()) > pending.expiresAt
    || !sameOwner(pending.owner, cleanOwner(owner))
  ) return null
  return pending.action
}

/**
 * The sign-in page was left without a sign-in: what was waiting for the account is void. The
 * return itself stays, as it did before the record carried anything else.
 */
export function discardStagedLoginReturnAction(rawNonce: unknown, options: TimedOptions = {}): void {
  const nonce = readLoginIntentNonce(rawNonce)
  const record = loadLoginRecord(options.now ?? Date.now())
  if (!nonce || !record || record.nonce !== nonce || record.state !== 'staged' || !record.action) return
  persistLoginRecord({
    version: 1,
    nonce: record.nonce,
    route: record.route,
    createdAt: record.createdAt,
    originIdentityGeneration: record.originIdentityGeneration,
    state: 'staged',
  })
}

export function peekActiveAuthorizedLoginReturnIntent(
  owner: NavigationIntentOwner,
  options: TimedOptions = {},
): string | null {
  const record = loadLoginRecord(options.now ?? Date.now())
  if (!record) return null
  return authorizedTarget(record.nonce, owner, options)
}

export function consumeActiveAuthorizedLoginReturnIntent(
  owner: NavigationIntentOwner,
  options: TimedOptions = {},
): string | null {
  const record = loadLoginRecord(options.now ?? Date.now())
  if (!record) return null
  return consumeAuthorizedLoginReturnIntent(record.nonce, owner, options)
}

export function clearLoginReturnIntent(): void {
  persistLoginRecord(null)
  pendingLoginReturnAction = null
}
