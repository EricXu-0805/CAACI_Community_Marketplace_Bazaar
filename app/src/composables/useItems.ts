import { listingDetailsError, listingDetailsText, listingOverBefore, notOverConditions, type ListingDetails } from '../utils/listingDetails'
import { campusDateStringNoIntl } from '../utils/campusTime'
import { listingLocationTerms } from '../utils/listingLocation'
import { ref } from 'vue'
import { useSupabase } from './useSupabase'
import { useModeration } from './useModeration'
import { useDiscovery } from './useDiscovery'
import { useI18n } from './useI18n'
import type { Item, ItemCategory, ItemCondition, ItemSaleCandidate, ItemStatus } from '../types'
import { compressImage, detectImageMimeType, expandSearch, friendlyErrorMessage, getImageDimensions, storedImageDimensions } from '../utils'
import { checkContent, clearLocalDuplicate, isLocalDuplicate, remoteModerate } from '../utils/contentSafety'
import { mpTextGate, mpImageCheck } from './useWechatSecCheck'
import { searchItemsWithCompatibility } from '../api/searchItems'
import {
  isDefinitiveMutationRejection,
  mutationCommitState,
  mutationOutcomeError,
  shouldCompensateMutationFailure,
  type MutationOutcomeError,
} from '../api/mutationCommit'
import { ownedItemImagePaths, uploadLimitRefusal } from '../utils/itemStorage'
import { parseSuspensionRefusal, restrictionError } from '../utils/suspension'
import { assertWritesAllowed } from './useRestriction'
import { captureException } from '../utils/sentry'
// #ifdef H5
import { loadSearch } from '../search/load'
import type { Meant, Pages } from '../search'
// #endif
import {
  assertI18nWrite,
  assertPublicMediaWrite,
  sanitizeItemResources,
} from '../utils/publicResource'
import {
  captureAccountRequest,
  getActiveAccountId,
  isAccountRequestCurrent,
  onAccountTransition,
  type AccountRequestToken,
} from './accountScope'

const items = ref<Item[]>([])
const loading = ref(false)
const hasMore = ref(true)
const fetchError = ref('')
/** The listing as the last edit of this account stored it, for a page that shows that listing. */
export const savedListing = ref<Item | null>(null)

const PAGE_SIZE = 20
const BROWSE_BATCH_LIMIT = 6
type FeedCursor = { created_at: string; id: string }
type BrowseId = { id: string; reason: 'interest' | 'recent' }

// Race guard for fetchItems(): items/loading/hasMore/fetchError above are
// module-scoped, so every consumer of useItems() shares one race surface.
// Without this counter a slow earlier request can resolve AFTER a faster
// later one and overwrite the new tab's data with the old tab's data.
let latestRequestId = 0
// #ifdef H5
// The search on the page. `pages` is null where the server's order stands, as it does in the mini-program. `outside` is
// the last error that is no fault of the code here: a refusal, a lost network, a search that was replaced.
let listingSearch: { key: string; pages: Pages<Item> | null; outside?: unknown } | null = null
/** What the listings shown were found by in the place of words that nothing holds. */
const meant = ref<Meant>([])
function stopListingSearch() {
  listingSearch = null
  meant.value = []
}
/** The terms fetchItems sends where the function answers alone. */
const sentTerms = (search: string) => expandSearch(search)
  .map(t => t.replace(/[%_]/g, '\\$&').slice(0, 100))
  .filter(Boolean)
// #endif
// Advance past the last raw row so inserts/deletions above a chronological
// page cannot shift an offset and duplicate or skip the next listing.
let latestFeedKey = ''
// Every page of a list shares the campus date chosen when that list starts.
let latestFeedToday = ''
const latestFeedCursors = new Map<number, FeedCursor>()
// Freeze the small discovery id list per refresh. Opening an item or loading
// another page cannot rerank already-seen cards. Each page rechecks live RLS.
let discoveryPool: BrowseId[] | null = null
// How many ids this list has taken so far: from the pool above, or, under the
// price and popular orders, from browse_listing_ids itself.
let discoveryOffset = 0
// Once selected, keep the browse reader until the list starts again.
let discoveryStarted = false
let discoveryPreferences: { hiddenIds: Set<string>; blockedIds: Set<string> } | null = null
// Keep surplus IDs for the next page; their rows are read again before display.
let discoveryPending: {
  ids: BrowseId[]
  hasMore: boolean
  cursor?: FeedCursor
  cursorPending: boolean
} | null = null

/*
 * Public column projection — kept aligned with migrations 014 / 015 /
 * 020 / 021 (all production-applied; the 035-era LEGACY fallback path
 * was retired since every active database has these columns). If you
 * add a new public column here, update the matching projection in
 * useFollow.ts so the home feed and the follow feed render the same
 * card layout.
 */
const PUBLIC_PROFILE_FIELDS = 'id, nickname, avatar_url, location, is_illini_verified, avg_rating, rating_count, status_text, status_emoji'
const LIST_ITEM_FIELDS =
  'id, user_id, title, title_i18n, description_i18n, source_lang, price, category, condition, listing_details, status, listing_type, location, location_verified, images, image_dimensions, view_count, favorite_count, negotiable, created_at'
const DETAIL_ITEM_FIELDS = `${LIST_ITEM_FIELDS}, description, updated_at, location_checked_at`

const VALID_STATUSES: ItemStatus[] = ['active', 'reserved', 'sold', 'deleted']
const MAX_FILE_SIZE = 5 * 1024 * 1024
const MAX_IMAGES = 9
const IMAGE_UPLOAD_TIMEOUT_MS = 30_000
// Product/detail galleries need more resolution than avatars and chat thumbs.
// Feed requests still use 480/640px transforms; originals remain capped at 5MB.
const PUBLIC_IMAGE_MAX_LONG_EDGE = 1600

export type UploadAccountToken = AccountRequestToken

export interface UploadBatchResult {
  urls: string[]
  dims: Array<{ w: number; h: number }>
  /** Original positions in tempFiles; failures must not shift later photos. */
  sourceIndices: number[]
  /** Identity + generation that owned every object in this upload batch. */
  accountToken: UploadAccountToken
}

type ItemMutationOptions = {
  locationCheckToken?: string
  expectedUpdatedAt?: string
  /** Required by publish/edit whenever images came from an upload batch. */
  accountToken?: UploadAccountToken
  /*
   * Asked when /api/moderate reads the text as an ad for off-platform services
   * — and only then. A model's opinion about copy the server was willing to
   * accept may not refuse anyone (#290), so the form owns the decision and a
   * `false` here is the member choosing to go back and edit. A caller that
   * passes nothing publishes unprompted.
   */
  confirmSuspectedAd?: () => Promise<boolean>
}

type OwnedImageCleanupOptions = {
  /** Original owner of a compensating upload cleanup. Never infer B for A's URLs. */
  ownerUserId?: string
  telemetrySource?: string
}

type AccountChangedError = MutationOutcomeError & {
  code: 'account_changed'
}

function accountChangedError(mutationCommitted = false): AccountChangedError {
  const error = mutationOutcomeError(
    new Error('Authentication changed'),
    mutationCommitted ? 'committed' : 'not_committed',
  ) as AccountChangedError
  error.code = 'account_changed'
  return error
}

function assertAccountCurrent(token: UploadAccountToken, sessionUserId?: string): void {
  if (
    (sessionUserId !== undefined && token.userId !== sessionUserId) ||
    !isAccountRequestCurrent(token)
  ) {
    throw accountChangedError()
  }
}

function isAccountChangedError(error: unknown): error is AccountChangedError {
  return !!error && typeof error === 'object' && (error as { code?: unknown }).code === 'account_changed'
}

function withUploadTimeout<T>(
  promise: Promise<T>,
  ms: number,
  label: string,
  onLateSettle: () => Promise<void>,
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    let timedOut = false
    let settled = false
    const timer = setTimeout(() => {
      if (settled) return
      timedOut = true
      settled = true
      reject(new Error(`${label} timed out after ${ms}ms`))
    }, ms)
    promise.then(
      (value) => {
        if (timedOut) {
          // A request can land after its caller handled the timeout. Clean the
          // still-unreferenced candidate after the transport actually settles.
          void onLateSettle().catch(() => {})
          return
        }
        settled = true
        clearTimeout(timer)
        resolve(value)
      },
      (error) => {
        if (timedOut) {
          void onLateSettle().catch(() => {})
          return
        }
        settled = true
        clearTimeout(timer)
        reject(error)
      },
    )
  })
}

function miniProgramUploadWithTimeout(
  options: UniApp.UploadFileOption,
  ms: number,
  label: string,
  onLateSettle: () => Promise<void>,
): Promise<any> {
  return new Promise((resolve, reject) => {
    let timedOut = false
    let settled = false
    let task: { abort?: () => void } | undefined
    const timer = setTimeout(() => {
      if (settled) return
      timedOut = true
      settled = true
      try { task?.abort?.() } catch { /* best-effort transport cancellation */ }
      reject(new Error(`${label} timed out after ${ms}ms`))
    }, ms)

    const lateCleanup = () => { void onLateSettle().catch(() => {}) }
    try {
      task = uni.uploadFile({
        ...options,
        success: (response: any) => {
          if (timedOut) { lateCleanup(); return }
          if (settled) return
          settled = true
          clearTimeout(timer)
          resolve(response)
        },
        fail: (error: any) => {
          if (timedOut) { lateCleanup(); return }
          if (settled) return
          settled = true
          clearTimeout(timer)
          reject(error)
        },
      }) as unknown as { abort?: () => void }
    } catch (error) {
      settled = true
      clearTimeout(timer)
      reject(error)
    }
  })
}

/*
 * SWR cache for fetchMyItems(). profile/index.vue refetches my-listings on
 * every onShow; this serves the last result for MY_ITEMS_TTL when the user
 * just tab-switched. Any local mutation (create / update / status flip /
 * delete) and clearItems() invalidate it, so a freshly published or edited
 * listing shows immediately rather than after the TTL window.
 */
const MY_ITEMS_TTL = 30_000
let myItemsCache: { userId: string; at: number; data: Item[] } | null = null
// What sells a listing and what takes its sale back goes out one at a time, in the order it was asked for: a sale request
// served after an undo would sell the listing again. By owner and listing, the last one that is out or waits.
const saleRequests = new Map<string, { what: string; answer: Promise<Item> }>()
function invalidateMyItems() {
  myItemsCache = null
}

function resetItemState() {
  discoveryPool = null
  discoveryOffset = 0
  discoveryStarted = false
  discoveryPreferences = null
  discoveryPending = null
  // Public rows are still account-personalized by the current block set. An
  // A request that finishes after A -> B must not repopulate the singleton
  // with A's filtered snapshot or release B's loading/error state.
  latestRequestId += 1
  // #ifdef H5
  stopListingSearch()
  // #endif
  latestFeedKey = ''
  latestFeedToday = ''
  latestFeedCursors.clear()
  items.value = []
  loading.value = false
  hasMore.value = true
  fetchError.value = ''
  savedListing.value = null
  invalidateMyItems()
}

onAccountTransition(resetItemState)

export function useItems() {
  const { supabase } = useSupabase()
  const { hiddenIds, loadHiddenItems } = useDiscovery()
  const { t, lang } = useI18n()
  const moderation = useModeration()

  // #ifdef H5
  /** One page of a search in the order of the page; null where the server's order stands. */
  async function readSearchPage(options: Parameters<typeof fetchItems>[0] & object, key: string): Promise<Awaited<ReturnType<Pages<Item>>> | null> {
    const { search = '', page = 0, priceMin, priceMax } = options
    if (page === 0) listingSearch = { key, pages: null }
    const run = listingSearch
    if (run?.key !== key) return null
    // Three calls may be needed. None is, once the list shows something else.
    const wanted = () => { if (listingSearch !== run) throw run.outside = new Error('search_replaced') }
    try {
      if (page === 0) {
        const file = await loadSearch()
        wanted()
        run.pages = file && file.searchListings<Item>(search, async (terms, limit, offset) => {
          wanted()
          const { data } = await searchItemsWithCompatibility(supabase, {
            ...options,
            priceMin: priceMin !== undefined && priceMin >= 0 ? priceMin : null,
            priceMax: priceMax !== undefined && priceMax >= 0 ? priceMax : null,
            terms, page: offset / limit, pageSize: limit,
          }).catch(error => { throw run.outside = error })
          return data
        }, sentTerms(search))
      }
      return run.pages && await run.pages(page, PAGE_SIZE)
    } catch (error: any) {
      if (error === run.outside) throw error
      // The message may hold what was typed.
      captureException({ name: error.name }, { tags: { source: 'items.search_direct' }, level: 'warning' })
      if (page > 0) throw error
      run.pages = null
      return null
    }
  }
  // #endif

  async function fetchItems(options: {
    detailDate?: string
    priceUnit?: string
    page?: number
    category?: ItemCategory | null
    search?: string
    userId?: string
    priceMin?: number
    priceMax?: number
    condition?: ItemCondition | null
    sort?: string
    interestCategories?: ItemCategory[]
    listingType?: 'sell' | 'wanted'
    location?: string
    verifiedOnly?: boolean
    reset?: boolean
  } = {}) {
    const { detailDate, priceUnit, page = 0, category, search, userId, priceMin, priceMax, condition, sort, listingType, location, verifiedOnly, reset = false } = options
    const requestId = ++latestRequestId
    // A plain list leaves out rides that left, and rentals that ended, before
    // its campus date. Searches, date filters and one seller's listings retain them.
    const plainList = !search?.trim() && !detailDate && !userId
    const feedKey = JSON.stringify([category, search, userId, priceMin, priceMax, condition, sort, listingType, location, verifiedOnly, detailDate, priceUnit])
    // A retry of page zero continues its scan; an explicit refresh still starts over.
    const retrying = !reset && !!fetchError.value && feedKey === latestFeedKey
    if (reset || (page === 0 && !retrying) || feedKey !== latestFeedKey) {
      discoveryPool = null
      discoveryOffset = 0
      discoveryStarted = false
      discoveryPreferences = null
      discoveryPending = null
      // #ifdef H5
      stopListingSearch()
      // #endif
      latestFeedCursors.clear()
      latestFeedKey = feedKey
      latestFeedToday = plainList ? campusDateStringNoIntl(new Date()) : ''
    }
    const chronological = !search?.trim() && (!sort || sort === 'latest')
    const pageCursor = chronological ? latestFeedCursors.get(page) : undefined

    if (reset) {
      items.value = []
      hasMore.value = true
    }

    loading.value = true
    fetchError.value = ''
    try {
      if (getActiveAccountId()) {
        const gate = await moderation.ensureLoaded()
        if (requestId !== latestRequestId) return
        if (!gate.ok) throw new Error('moderation_gate_unavailable')
        await loadHiddenItems()
        if (requestId !== latestRequestId) return
      }

      let data: any
      let error: any
      let searchHasMore: boolean | undefined
      let nextCursor: FeedCursor | undefined

      // #ifdef H5
      const found = search?.trim() ? await readSearchPage(options, feedKey) : null
      if (requestId !== latestRequestId) return
      if (found) {
        data = found.rows
        searchHasMore = found.more
      } else
      // #endif
      if (search && search.trim()) {
        /*
         * Search path → call search_items_fuzzy RPC (migration 038).
         * The RPC uses the gin_trgm_ops indexes from migration 007 and
         * ranks by similarity, which the OR-of-ILIKE PostgREST path
         * could not. expandSearch() produces synonym variants for the
         * cross-script bridge (e.g. 免费 → free / giveaway).
         *
         * Sort order from `sort` is ignored when searching — relevance
         * (rank) wins, with created_at DESC as the tie-break. This
         * matches typical e-commerce behavior; a user searching "desk"
         * who wants the cheapest one will refine via priceMin/Max.
         */
        // The words reach the RPC as a parameter, never inside a filter string,
        // so they keep their punctuation ("3.5mm jack"); only the LIKE wildcards
        // are escaped.
        const sanitized = expandSearch(search)
          .map(t => t.replace(/[%_]/g, '\\$&').slice(0, 100))
          .filter(Boolean)
        if (sanitized.length === 0) {
          hasMore.value = false
          loading.value = false
          return
        }
        const rpcRes = await searchItemsWithCompatibility(supabase, {
          terms: sanitized,
          detailDate,
          priceUnit,
          category: category ?? null,
          condition: condition ?? null,
          priceMin: priceMin !== undefined && priceMin >= 0 ? priceMin : null,
          priceMax: priceMax !== undefined && priceMax >= 0 ? priceMax : null,
          userId: userId ?? null,
          // The compatibility layer retains the 9-argument production RPC
          // during rollout, while the current 11-argument RPC handles these
          // filters server-side once its schema cache is live.
          listingType: listingType ?? null,
          location: location?.trim() || null,
          verifiedOnly: verifiedOnly === true,
          page,
          pageSize: PAGE_SIZE,
        })
        if (requestId !== latestRequestId) return
        data = rpcRes.data
        searchHasMore = rpcRes.hasMore
      } else if (discoveryStarted || sort === 'recommended' || hiddenIds.value.size > 0 || moderation.blockedIds.value.size > 0) {
        discoveryStarted = true
        const today = latestFeedToday
        const offsetBrowse = !chronological && sort !== 'recommended'
        const preferences = offsetBrowse ? {
          hiddenIds: new Set(hiddenIds.value),
          blockedIds: new Set(moderation.blockedIds.value),
        } : null
        // Where this list goes on: after a row under the latest order, after a
        // count of ids under the others. Both move past every batch read here,
        // whether or not it had anything to show.
        let cursor = discoveryPending?.cursor ?? pageCursor
        let nextOffset = discoveryOffset
        let pendingIds = discoveryPending?.ids.slice() ?? []
        let moreIds = discoveryPending?.hasMore ?? true
        let cursorPending = discoveryPending?.cursorPending ?? false
        // Added exclusions move rows before the offset. Pass the shown IDs again.
        if (preferences && ([...preferences.hiddenIds].some(id => !discoveryPreferences?.hiddenIds.has(id))
          || [...preferences.blockedIds].some(id => !discoveryPreferences?.blockedIds.has(id)))) {
          nextOffset = 0
          pendingIds = []
          moreIds = true
          cursorPending = false
        }
        // Browse offsets follow the RPC's set from its beginning. Shown rows
        // stay in place while this reader passes their ids.
        const shownIds = new Set(items.value.map(item => item.id))
        const shownCount = shownIds.size
        data = []
        let batchSize = PAGE_SIZE
        try {
          // Each pass makes at most one ID request and one row read. A capped
          // scan retains its place; home continues if it has not filled the view.
          for (let batch = 0; batch < BROWSE_BATCH_LIMIT && data.length < PAGE_SIZE
            && (moreIds || pendingIds.length > 0); batch++) {
            const remaining = PAGE_SIZE - data.length
            if (moreIds && (chronological ? pendingIds.length === 0 : pendingIds.length < remaining)) {
              const limit = offsetBrowse ? Math.min(100, Math.max(batchSize, shownCount - nextOffset)) : batchSize
              let received: BrowseId[] = []
              if (sort !== 'recommended' || !discoveryPool) {
                const result = await supabase.rpc('browse_listing_ids', {
                  sort_in: sort || 'latest', categories_in: options.interestCategories?.slice(0, 3) || [],
                  category_in: category || null, condition_in: condition || null,
                  price_min_in: priceMin ?? null, price_max_in: priceMax ?? null,
                  user_id_in: userId || null, listing_type_in: listingType || null,
                  location_in: location?.trim() || null, verified_only_in: verifiedOnly === true,
                  detail_date_in: detailDate || null, price_unit_in: priceUnit || null,
                  limit_in: limit, offset_in: chronological ? 0 : nextOffset,
                  before_created_in: cursor?.created_at || null, before_id_in: cursor?.id || null,
                })
                if (requestId !== latestRequestId) return
                if (result.error || !Array.isArray(result.data)) throw result.error || new Error('discovery_unavailable')
                received = result.data
                if (sort === 'recommended') discoveryPool = received
              }
              if (sort === 'recommended') {
                received = discoveryPool!.slice(nextOffset, nextOffset + batchSize)
                nextOffset += received.length
                moreIds = nextOffset < discoveryPool!.length
              } else {
                if (!chronological) nextOffset += received.length
                moreIds = received.length === limit
              }
              pendingIds = [...new Map([...pendingIds, ...received].map(row => [row.id, row] as const)).values()]
                .filter(row => chronological || !shownIds.has(row.id))
              if (chronological) cursorPending = received.length > 0
            }
            // Finish catching up before reading unseen rows together.
            if (offsetBrowse && pendingIds.length < remaining && moreIds) continue
            const pageIds = pendingIds.slice(0, cursorPending ? pendingIds.length : batchSize)
            if (!pageIds.length) break
            const result = await supabase.from('items')
              .select(`${LIST_ITEM_FIELDS}, profile:profiles!items_user_id_fkey(${PUBLIC_PROFILE_FIELDS})` as any)
              .eq('status', 'active').in('id', pageIds.map(row => row.id))
            if (requestId !== latestRequestId) return
            if (result.error) throw result.error
            // Only consume IDs after their row read succeeds.
            pendingIds.splice(0, pageIds.length)
            const byId = new Map((result.data as unknown as Item[] || []).map(item => [item.id, item]))
            const readBack = pageIds.flatMap(row => {
              const item = byId.get(row.id)
              return item ? [{ ...item, discovery_reason: sort === 'recommended' ? row.reason : undefined }] : []
            })
            const fresh = readBack.filter(item => !shownIds.has(item.id)
              && !hiddenIds.value.has(item.id)
              && !moderation.blockedIds.value.has(item.user_id)
              && !(today && listingOverBefore(item.listing_details, today)))
            const added = fresh.slice(0, remaining)
            data.push(...added)
            for (const item of added) shownIds.add(item.id)
            pendingIds.unshift(...fresh.slice(remaining).map(item => ({
              id: item.id, reason: item.discovery_reason || 'recent' as const,
            })))
            if (cursorPending) {
              // Carried rows may precede this cursor. Advance only through the
              // new batch, and only as far as a row that was actually read.
              const last = readBack[readBack.length - 1]
              if (last && (!cursor || last.created_at < cursor.created_at
                || (last.created_at === cursor.created_at && last.id < cursor.id))) {
                cursor = { created_at: last.created_at, id: last.id }
              }
              cursorPending = false
            }
            // Grow only after filtering/readback made a batch short. Latest
            // expands gradually, preserving its ordinary cursor boundaries.
            if (data.length < PAGE_SIZE && fresh.length < pageIds.length) {
              batchSize = chronological ? Math.min(100, batchSize * 2) : 100
            }
          }
        } catch (error) {
          // These rows were read but not published. Retry them as well as the
          // failed/pending batch instead of replaying the completed scan.
          pendingIds.unshift(...(data as Item[]).map(item => ({
            id: item.id, reason: item.discovery_reason || 'recent' as const,
          })))
          throw error
        } finally {
          if (requestId === latestRequestId) {
            const changed = preferences && ([...hiddenIds.value].some(id => !preferences.hiddenIds.has(id))
              || [...moderation.blockedIds.value].some(id => !preferences.blockedIds.has(id)))
            // A final load can lose rows if exclusions changed during a read.
            // Publish that load only after a fresh scan, keeping its rows in order.
            if (changed) data = []
            discoveryOffset = changed ? 0 : nextOffset
            discoveryPending = changed
              ? { ids: [], hasMore: true, cursorPending: false }
              : { ids: pendingIds, hasMore: moreIds, cursor, cursorPending }
            if (preferences) discoveryPreferences = preferences
            if (chronological) nextCursor = cursor
            searchHasMore = !!changed || moreIds || pendingIds.length > 0
          }
        }

      } else {
        /*
         * No-search path → plain PostgREST query. The select() call's
         * TS inference tries to build a discriminated union over every
         * possible column combination; with LIST_ITEM_FIELDS crossing
         * ~17 columns, TS 4.9 blows past the "union too complex"
         * ceiling (TS2590). Cast the select string to `any` and
         * reassert `Item[]` at the return boundary.
         */
        let q = supabase
          .from('items')
          .select(`${LIST_ITEM_FIELDS}, profile:profiles!items_user_id_fkey(${PUBLIC_PROFILE_FIELDS})` as any)
          .eq('status', 'active')

        if (sort === 'price_asc') q = q.order('price', { ascending: true })
        else if (sort === 'price_desc') q = q.order('price', { ascending: false })
        else if (sort === 'popular') q = q.order('view_count', { ascending: false })
        else q = q.order('created_at', { ascending: false })

        q = q.order('id', { ascending: false })
        if (pageCursor) {
          q = q.or(`created_at.lt.${pageCursor.created_at},and(created_at.eq.${pageCursor.created_at},id.lt.${pageCursor.id})`)
            .limit(PAGE_SIZE)
        } else {
          q = q.range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1)
        }

        if (category) q = q.eq('category', category)
        if (listingType) q = q.eq('listing_type', listingType)
        if (userId) q = q.eq('user_id', userId)
        if (priceMin !== undefined && priceMin >= 0) q = q.gte('price', priceMin)
        if (priceMax !== undefined && priceMax >= 0) q = q.lte('price', priceMax)
        if (condition) q = q.eq('condition', condition)
        // Filter location / verified-pickup server-side so pagination + hasMore
        // reflect the filtered set. Client-only filtering over a paginated feed
        // produced a premature "no results" while hasMore stayed true. (The
        // search-RPC path receives the same parameters in migration 085.)
        if (location?.trim().toLowerCase() === 'uiuc') {
          // All alternatives come from the fixed campus registry, never user input.
          q = q.or(listingLocationTerms('UIUC').map(term => `location.ilike."%${term}%"`).join(','))
        } else if (location) q = q.ilike('location', `%${location}%`)
        if (verifiedOnly) q = q.eq('location_verified', true)
        if (detailDate && category === 'housing') q = q.lte('listing_details->>available_from', detailDate).gte('listing_details->>available_to', detailDate)
        if (detailDate && category === 'rideshare') q = q.eq('listing_details->>departure_date', detailDate)
        if (priceUnit) q = q.eq('listing_details->>price_unit', priceUnit)
        if (plainList) {
          // The two conditions of listingOverBefore, asked of the table so the pages
          // are counted over what is left. A listing without details has neither
          // date and stays listed.
          const [rides, rentals] = notOverConditions(latestFeedToday)
          q = q.or(rides)
            .or(rentals)
        }

        const res = await q
        if (requestId !== latestRequestId) return
        data = res.data
        error = res.error
        // This list goes on after the last row the query returned.
        const last = chronological && data?.[data.length - 1]
        if (last) nextCursor = { created_at: last.created_at, id: last.id }
      }

      if (error) throw error

      if (data) {
        if (chronological && nextCursor) latestFeedCursors.set(page + 1, nextCursor)
        const rows = (data as unknown as Item[]).map(sanitizeItemResources)
        const filtered = moderation.blockedIds.value.size > 0
          ? rows.filter(item => !moderation.blockedIds.value.has(item.user_id))
          : rows
        // #ifdef H5
        // The line above the listings is about those the reader sees.
        if (page === 0) {
          try {
            meant.value = found?.meant?.(filtered.filter(item => !hiddenIds.value.has(item.id))) ?? []
          } catch (error: any) {
            // The listings are here and stay; only the line is missing.
            meant.value = []
            captureException({ name: error.name }, { tags: { source: 'items.search_direct' }, level: 'warning' })
          }
        }
        // #endif

        if (reset) {
          items.value = filtered
        } else {
          const seen = new Set(items.value.map(item => item.id))
          items.value.push(...filtered.filter(item => !seen.has(item.id) && !!seen.add(item.id)))
        }
        hasMore.value = searchHasMore ?? data.length === PAGE_SIZE
      }
      return true
    } catch (error: any) {
      if (requestId !== latestRequestId) return
      fetchError.value = friendlyErrorMessage(error, lang.value as 'en' | 'zh') || t('error.loadFailed')
      console.error('[items] fetch failed')
    } finally {
      if (requestId === latestRequestId) {
        loading.value = false
      }
    }
  }

  async function fetchItem(id: string, options: { incrementView?: boolean } = {}) {
    const viewOwnerId = getActiveAccountId()
    const viewAccountToken = viewOwnerId ? captureAccountRequest(viewOwnerId) : null
    const { data, error } = await supabase
      .from('items')
      .select(`${DETAIL_ITEM_FIELDS}, profile:profiles!items_user_id_fkey(${PUBLIC_PROFILE_FIELDS}, created_at)` as any)
      .eq('id', id)
      .single()
    if (error) throw error

    if (options.incrementView !== false && viewAccountToken) {
      // Anonymous detail reads are public, but the hardened counter records one
      // view per authenticated account. Skip the entire session/RPC branch when
      // there was no active account at entry instead of issuing a denied call.
      void supabase.auth.getSession().then(({ data: { session } }) => {
        if (
          !session?.user
          || session.user.id !== viewAccountToken.userId
          || !isAccountRequestCurrent(viewAccountToken)
        ) return
        return supabase.rpc('increment_view_count', { item_id: id }).then(({ error: rpcError }) => {
          if (rpcError) console.warn('[items] view count increment failed')
        })
      }).catch((err) => {
        console.warn('[items] view count session check failed')
      })
    }

    return sanitizeItemResources(data as unknown as Item)
  }

  async function createItem(input: {
    listing_details?: ListingDetails | null
    title: string
    description: string
    price: number
    category: ItemCategory
    condition: ItemCondition
    location: string
    images: string[]
    image_dimensions?: Array<{ w: number; h: number }>
    title_i18n?: Record<string, string> | null
    description_i18n?: Record<string, string> | null
    source_lang?: string | null
    negotiable?: boolean
    listing_type?: 'sell' | 'wanted'
  }, options?: Pick<ItemMutationOptions, 'accountToken' | 'confirmSuspectedAd' | 'locationCheckToken'> & { itemId?: string; retryCreate?: boolean }) {
    assertWritesAllowed()
    const entryUserId = getActiveAccountId()
    const accountToken = options?.accountToken
      || (entryUserId ? captureAccountRequest(entryUserId) : null)
    if (!accountToken || !isAccountRequestCurrent(accountToken)) throw new Error('Not authenticated')
    const { data: { session } } = await supabase.auth.getSession()
    if (!session?.user) throw new Error('Not authenticated')
    // An upload started under A may finish just before the UI signs in as B.
    // Never let createItem re-bind A's URLs to the newly-current account.
    assertAccountCurrent(accountToken, session.user.id)

    const itemId = options?.itemId
    if (itemId && !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(itemId)) {
      throw new Error('Invalid item id')
    }
    const recoverCreatedItem = async (): Promise<Item | null> => {
      if (!itemId) return null
      try {
        assertAccountCurrent(accountToken, session.user.id)
        const { data, error } = await supabase.from('items').select(DETAIL_ITEM_FIELDS as any)
          .eq('id', itemId).eq('user_id', session.user.id).maybeSingle()
        assertAccountCurrent(accountToken, session.user.id)
        if (error) throw mutationOutcomeError(error, 'unknown')
        if (!data) return null
        const row = data as unknown as Item
        if (row.id !== itemId || row.user_id !== session.user.id) throw mutationOutcomeError(new Error('Item recovery mismatch'), 'unknown')
        invalidateMyItems()
        return sanitizeItemResources(row)
      } catch (error) {
        // Even the verification read may fail while the original write is
        // still committing. Retain its id/photos until the outcome is known.
        throw mutationOutcomeError(error, 'unknown')
      }
    }
    if (itemId && options?.retryCreate) {
      // Resolve a previous uncertain attempt before validating edited fields
      // or sending another write. A same-id retry can never create a second row.
      const recovered = await recoverCreatedItem()
      if (recovered) return recovered
    }

    // Hard cap is 1M as anti-typo / anti-abuse defense in depth. The 100k
    // soft ceiling is enforced as a UI modal in pages/publish/index.vue
    // (gives user "are you sure?" affordance). 1M is far above any
    // legitimate campus listing — no one prices a textbook at $1M.
    if (!Number.isFinite(input.price) || input.price < 0 || input.price > 1_000_000) throw new Error('Invalid price')
    const detailError = listingDetailsError(input.category, input.listing_details)
    if (detailError) throw new Error(detailError)
    const detailsText = listingDetailsText(input.listing_details)
    if (detailsText) { const check = checkContent(detailsText, { kind: 'item_desc' }); if (!check.ok) throw new Error(`moderation_block:${check.category}`) }
    if (input.title.length > 200) throw new Error('Title too long')
    if (input.description.length > 2000) throw new Error('Description too long')
    if (input.images.length > MAX_IMAGES) throw new Error('Too many images')
    if (input.location.length > 80) throw new Error('Location too long')
    assertPublicMediaWrite(
      input.images,
      session.user.id,
      MAX_IMAGES,
      input.image_dimensions ?? [],
    )
    assertI18nWrite(input.title_i18n, 200, 800, 16_384)
    assertI18nWrite(input.description_i18n, 2000, 8000, 65_536)

    const titleCheck = checkContent(input.title, { kind: 'item_title', judgeCopy: true, requireVisible: true })
    if (!titleCheck.ok) throw new Error(`moderation_block:${titleCheck.category}:${titleCheck.reason || ''}`)
    if (input.description) {
      const descCheck = checkContent(input.description, { kind: 'item_desc', judgeCopy: true })
      if (!descCheck.ok) throw new Error(`moderation_block:${descCheck.category}:${descCheck.reason || ''}`)
    }
    const duplicateText = `${input.title}::${input.description}`
    if (!(itemId && options?.retryCreate) && isLocalDuplicate(accountToken, 'item', duplicateText)) {
      throw new Error('duplicate_item')
    }
    let mutationStarted = false
    try {
      const ai = await remoteModerate(`${input.title}\n${input.description}\n${detailsText}`, accountToken)
      if (ai.flagged) throw new Error(`moderation_block:sensitive_word:ai(${ai.categories.join(',')})`)
      if (ai.categories.includes('spam_ad') && options?.confirmSuspectedAd) {
        if (!await options.confirmSuspectedAd()) throw new Error('ad_declined')
      }
      /* mp store review: WeChat's own classifier (no-op on H5). */
      await mpTextGate(`${input.title}\n${input.description}\n${detailsText}`, 3, accountToken)
      assertAccountCurrent(accountToken, session.user.id)

      const payload: Record<string, any> = {
        user_id: session.user.id,
        title: input.title,
        description: input.description,
        price: input.price,
        category: input.category,
        condition: input.condition,
        location: input.location,
        images: input.images,
        negotiable: input.negotiable ?? false,
        listing_details: input.listing_details ?? null,
      }
      if (options?.locationCheckToken) payload.location_check_token = options.locationCheckToken
      if (itemId) payload.id = itemId
      if (input.image_dimensions && input.image_dimensions.length) {
        payload.image_dimensions = input.image_dimensions
      }
      if (input.title_i18n) payload.title_i18n = input.title_i18n
      if (input.description_i18n) payload.description_i18n = input.description_i18n
      if (input.source_lang) payload.source_lang = input.source_lang
      if (input.listing_type === 'wanted') payload.listing_type = 'wanted'

      mutationStarted = true
      // Keep the query inline for Supabase's generated result type; only the
      // thrown-vs-structured error distinction matters for commit certainty.
      let data: any
      let error: any
      try {
        const response = await supabase.from('items').insert(payload).select(DETAIL_ITEM_FIELDS as any).single()
        data = response.data
        error = response.error
      } catch (writeError) {
        error = mutationOutcomeError(writeError, 'unknown')
      }
      const duplicateId = String(error?.code || '') === '23505'
      const retryingUncertainCreate = !!itemId && options?.retryCreate === true
      // A title/rate-limit trigger may reject before the primary key while
      // the earlier write finishes committing. This refusal only describes
      // the retry transaction; reconcile the original even for SQLSTATE 4xx.
      if (error && itemId && (retryingUncertainCreate || duplicateId || !isDefinitiveMutationRejection(error))) {
        const recovered = await recoverCreatedItem()
        if (recovered) { data = recovered; error = null }
      }
      if (error) {
        throw mutationOutcomeError(
          error,
          retryingUncertainCreate || duplicateId ? 'unknown' : isDefinitiveMutationRejection(error) ? 'not_committed' : 'unknown',
        )
      }
      if (!data) throw mutationOutcomeError(new Error('Item create result unavailable'), 'unknown')
      if (!isAccountRequestCurrent(accountToken)) {
        // The row is already committed for the original owner. Tell the caller
        // not to compensate its images, but do not show stale-account success.
        throw accountChangedError(true)
      }
      invalidateMyItems()
      return sanitizeItemResources(data as unknown as Item)
    } catch (error) {
      const tagged = mutationCommitState(error)
        ? error
        : mutationOutcomeError(error, mutationStarted ? 'unknown' : 'not_committed')
      // A stale completion can be a real committed insert for A. Keep the
      // duplicate hold in that case; only failed inserts should be retryable.
      if (shouldCompensateMutationFailure(tagged)) {
        clearLocalDuplicate(accountToken, 'item', duplicateText)
      }
      throw tagged
    }
  }

  async function updateItem(
    id: string,
    updates: Partial<Pick<Item, 'title' | 'description' | 'price' | 'category' | 'condition' | 'location' | 'images' | 'image_dimensions' | 'title_i18n' | 'description_i18n' | 'source_lang' | 'negotiable' | 'listing_details'>>,
    options?: ItemMutationOptions,
  ) {
    // Every column accepted here is public listing content.
    assertWritesAllowed()
    const entryUserId = getActiveAccountId()
    const accountToken = options?.accountToken
      || (entryUserId ? captureAccountRequest(entryUserId) : null)
    if (!accountToken || !isAccountRequestCurrent(accountToken)) throw new Error('Not authenticated')
    const { data: { session } } = await supabase.auth.getSession()
    if (!session?.user) throw new Error('Not authenticated')
    assertAccountCurrent(accountToken, session.user.id)

    // Mirror the createItem hard cap. Without this guard, a user could create
    // a listing under the cap then edit it past — backend integrity hole.
    if (updates.price !== undefined && (!Number.isFinite(updates.price) || updates.price < 0 || updates.price > 1_000_000)) {
      throw new Error('Invalid price')
    }

    // Mirror createItem's length guards (lines 187-188). Without these a
    // user could create a short listing then edit the text fields past
    // the limits — closes anomaly E from the handoff.
    if (updates.title !== undefined && updates.title.length > 200) {
      throw new Error('Title too long')
    }
    if (updates.description !== undefined && updates.description.length > 2000) {
      throw new Error('Description too long')
    }
    if (updates.location !== undefined && updates.location.length > 80) {
      throw new Error('Location too long')
    }
    if (updates.images !== undefined) {
      assertPublicMediaWrite(
        updates.images,
        session.user.id,
        MAX_IMAGES,
        updates.image_dimensions ?? [],
      )
    } else if (updates.image_dimensions !== undefined) {
      throw new Error('invalid_image_dimensions')
    }
    assertI18nWrite(updates.title_i18n, 200, 800, 16_384)
    assertI18nWrite(updates.description_i18n, 2000, 8000, 65_536)

    /*
     * Mirror createItem's moderation pipeline (lines 191-201) so users
     * cannot bypass AI/keyword screening by posting a clean listing
     * then editing title/description to sensitive content. Each guard
     * short-circuits on `!== undefined` so non-text edits — price-only,
     * image-only, location-only, status flips via updateItemStatus,
     * and the post-publish bilingual i18n fill from scheduleBilingualFill
     * (publish/index.vue:203) — pay zero moderation cost and stay fast.
     *
     * Error strings match createItem byte-exact so friendlyErrorMessage
     * (utils/index.ts:87) translates them with the existing keys; no
     * new i18n entries needed. The DB-side trg_moderate_items trigger
     * (migrations 024 / 033) is a defense-in-depth layer that catches
     * keyword hits at the SQL boundary but does NOT call OpenAI — this
     * client gate is what closes the AI-tier portion of the bypass.
     */
    if (updates.title !== undefined) {
      const titleCheck = checkContent(updates.title, { kind: 'item_title', judgeCopy: true, requireVisible: true })
      if (!titleCheck.ok) throw new Error(`moderation_block:${titleCheck.category}:${titleCheck.reason || ''}`)
    }
    if (updates.description !== undefined && updates.description) {
      const descCheck = checkContent(updates.description, { kind: 'item_desc', judgeCopy: true })
      if (!descCheck.ok) throw new Error(`moderation_block:${descCheck.category}:${descCheck.reason || ''}`)
    }
    if (updates.listing_details !== undefined) {
      const detailError = listingDetailsError(updates.category || updates.listing_details?.kind || '', updates.listing_details)
      if (detailError) throw new Error(detailError)
    }
    const detailsText = listingDetailsText(updates.listing_details)
    if (detailsText) { const check = checkContent(detailsText, { kind: 'item_desc' }); if (!check.ok) throw new Error(`moderation_block:${check.category}`) }
    if (updates.title !== undefined || updates.description !== undefined || detailsText) {
      const aiInput = [updates.title, updates.description, detailsText]
        .filter((v): v is string => typeof v === 'string' && v.length > 0)
        .join('\n')
      if (aiInput.length > 0) {
        const ai = await remoteModerate(aiInput, accountToken)
        if (ai.flagged) throw new Error(`moderation_block:sensitive_word:ai(${ai.categories.join(',')})`)
        if (ai.categories.includes('spam_ad') && options?.confirmSuspectedAd) {
          if (!await options.confirmSuspectedAd()) throw new Error('ad_declined')
        }
        /* mp store review: WeChat's own classifier (no-op on H5). */
        await mpTextGate(aiInput, 3, accountToken)
      }
    }
    assertAccountCurrent(accountToken, session.user.id)

    let updateQuery = supabase
      .from('items')
      .update({ ...updates, ...(options?.locationCheckToken ? { location_check_token: options.locationCheckToken } : {}) })
      .eq('id', id)
      .eq('user_id', session.user.id)

    // The edit screen passes the version it originally loaded. This prevents
    // a stale second tab from overwriting a newer edit (or resurrecting an
    // image URL after the first tab has removed the corresponding object).
    if (options?.expectedUpdatedAt) {
      updateQuery = updateQuery.eq('updated_at', options.expectedUpdatedAt)
    }

    let data: any
    let error: any
    try {
      const response = await updateQuery
        .select(DETAIL_ITEM_FIELDS as any)
        .maybeSingle()
      data = response.data
      error = response.error
    } catch (writeError) {
      throw mutationOutcomeError(writeError, 'unknown')
    }
    if (error) {
      throw mutationOutcomeError(
        error,
        isDefinitiveMutationRejection(error) ? 'not_committed' : 'unknown',
      )
    }
    if (!data) {
      throw mutationOutcomeError(
        new Error(options?.expectedUpdatedAt ? 'item_edit_conflict' : 'Item not found'),
        'not_committed',
      )
    }
    if (!isAccountRequestCurrent(accountToken)) {
      // The edit reached Postgres under the original account. Skipping upload
      // compensation is mandatory or the now-referenced objects would break.
      throw accountChangedError(true)
    }
    invalidateMyItems()
    const saved = sanitizeItemResources(data as unknown as Item)
    savedListing.value = saved
    return saved
  }

  /*
   * Upload a batch of local file references to Supabase Storage and
   * return a parallel pair of arrays: final public URLs + per-image
   * natural dimensions measured BEFORE compression.
   *
   * Important contract: urls.length === dims.length. When an upload
   * fails we skip BOTH — the caller's image_dimensions[] will still
   * line up 1:1 with the urls[] it writes into items.images.
   *
   * Dimensions are measured against the original file and then scaled
   * to the size compressImage() actually uploads, so the stored pair
   * describes the object sitting at the URL. Ratio is preserved, and
   * ratio is the only thing read back. Recording the camera's own
   * numbers instead made every photo from a 24 MP phone fail the
   * write guard's pixel ceiling.
   */
  async function cleanupFailedUploadBatch(
    batchUrls: string[],
    accountToken: UploadAccountToken,
    telemetrySource: string,
  ): Promise<void> {
    if (batchUrls.length === 0) return
    try {
      await removeOwnedItemImages(batchUrls, {
        ownerUserId: accountToken.userId,
        telemetrySource,
      })
    } catch (cleanupError) {
      // removeOwnedItemImages already emits a structured orphan event. Keep a
      // second source-specific breadcrumb/error for the operation that failed.
      captureException(cleanupError, {
        tags: { source: telemetrySource, orphan_risk: 'true' },
        extra: { objectCount: batchUrls.length },
        level: 'warning',
      })
    }
  }

  async function uploadImagesWithDims(
    tempFiles: string[],
    options?: {
      entryPoint?: string
      accountToken?: UploadAccountToken
      onProgress?: (done: number, total: number) => void
    },
  ): Promise<UploadBatchResult> {
    if (tempFiles.length > MAX_IMAGES) throw new Error('Too many files')
    assertWritesAllowed()
    options?.onProgress?.(0, tempFiles.length)
    const urls: string[] = []
    const dims: Array<{ w: number; h: number }> = []
    const sourceIndices: number[] = []

    const entryUserId = getActiveAccountId()
    const accountToken = options?.accountToken
      || (entryUserId ? captureAccountRequest(entryUserId) : null)
    if (!accountToken || !isAccountRequestCurrent(accountToken)) throw new Error('Not authenticated')
    const { data: { session } } = await supabase.auth.getSession()
    if (!session?.user) throw new Error('Not authenticated')
    assertAccountCurrent(accountToken, session.user.id)

    for (const [sourceIndex, filePath] of tempFiles.entries()) {
      const fileName = `${Date.now()}_${Math.random().toString(36).slice(2)}.jpg`
      const storagePath = `items/${session.user.id}/${fileName}`
      const candidateUrl = supabase.storage.from('item-images').getPublicUrl(storagePath).data.publicUrl
      let uploadAttempted = false

      try {
        assertAccountCurrent(accountToken, session.user.id)
        const naturalDims = storedImageDimensions(await getImageDimensions(filePath), PUBLIC_IMAGE_MAX_LONG_EDGE)
        assertAccountCurrent(accountToken, session.user.id)

        let uploadError: any = null

        // #ifdef H5
        const compressed = await compressImage(filePath, { entryPoint: options?.entryPoint, maxLongEdge: PUBLIC_IMAGE_MAX_LONG_EDGE })
        assertAccountCurrent(accountToken, session.user.id)
        const response = await fetch(compressed)
        const blob = await response.blob()
        if (blob.size > MAX_FILE_SIZE) throw new Error('File too large (max 5MB)')
        const contentType = await detectImageMimeType(blob)
        assertAccountCurrent(accountToken, session.user.id)
        uploadAttempted = true
        const h5Result = await withUploadTimeout(
          supabase.storage.from('item-images').upload(storagePath, blob, { contentType, cacheControl: '60' }),
          IMAGE_UPLOAD_TIMEOUT_MS,
          'image upload',
          () => cleanupFailedUploadBatch(
            [candidateUrl],
            accountToken,
            'items.late_upload_candidate_cleanup',
          ),
        )
        uploadError = h5Result.error
        if (uploadError) {
          console.warn('[upload] H5 image upload failed')
        }
        // #endif

        // #ifndef H5
        const compressedPath = await compressImage(filePath, { entryPoint: options?.entryPoint, maxLongEdge: PUBLIC_IMAGE_MAX_LONG_EDGE })
        assertAccountCurrent(accountToken, session.user.id)
        const fileInfo = await new Promise<{ size: number } | null>((resolve) => {
          uni.getFileInfo({
            filePath: compressedPath,
            success: (info: any) => resolve({ size: info.size }),
            fail: () => resolve(null),
          })
        })
        if (fileInfo && fileInfo.size > MAX_FILE_SIZE) {
          throw new Error('File too large (max 5MB)')
        }
        assertAccountCurrent(accountToken, session.user.id)

        const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
        const uploadUrl = `${supabaseUrl}/storage/v1/object/item-images/${storagePath}`
        uploadAttempted = true
        try {
          const mpResult = await miniProgramUploadWithTimeout({
            url: uploadUrl,
            filePath: compressedPath,
            name: 'file',
            formData: { cacheControl: '60' },
            header: {
              Authorization: `Bearer ${session.access_token}`,
              'x-upsert': 'false',
              'cache-control': 'max-age=60',
            },
          }, IMAGE_UPLOAD_TIMEOUT_MS, 'image upload', () => cleanupFailedUploadBatch(
            [candidateUrl],
            accountToken,
            'items.late_upload_candidate_cleanup',
          ))
          if (mpResult.statusCode >= 200 && mpResult.statusCode < 300) {
            uploadError = null
          } else {
            console.warn('[upload] Mini Program image upload failed')
            const refusal = parseSuspensionRefusal(mpResult.data)
            uploadError = refusal ? restrictionError(refusal)
              : uploadLimitRefusal(mpResult.data) || new Error(`Upload HTTP ${mpResult.statusCode}`)
          }
        } catch (error) {
          console.warn('[upload] Mini Program image upload failed')
          uploadError = error
        }
        // #endif

        if (!uploadError) {
          // The request can complete after sign-out/account switch. Record the
          // just-created URL before rejecting so compensation sees every object.
          assertAccountCurrent(accountToken, session.user.id)
          /* mp store review: do not expose the object until the async verdict
             handoff has been durably recorded (no-op on H5). */
          await mpImageCheck(storagePath, 'item-images', accountToken)
          assertAccountCurrent(accountToken, session.user.id)
          urls.push(candidateUrl)
          dims.push(naturalDims)
          sourceIndices.push(sourceIndex)
        } else {
          // A restriction refusal stops the whole batch (cleaned below) rather
          // than publishing with the remaining images. So does an upload limit:
          // every photo after this one would be refused the same way.
          if (parseSuspensionRefusal(uploadError)) throw uploadError
          const limit = uploadLimitRefusal(uploadError)
          if (limit) throw limit
          // A transport can report failure after Storage accepted the bytes.
          // No item/message references this candidate yet, so removal is safe.
          await cleanupFailedUploadBatch(
            [candidateUrl],
            accountToken,
            'items.failed_upload_candidate_cleanup',
          )
          assertAccountCurrent(accountToken, session.user.id)
          console.warn('[upload] Skipping an image after upload failure')
        }
      } catch (err) {
        const refused = !!parseSuspensionRefusal(err)
        const limited = !!uploadLimitRefusal(err)
        if (refused || limited || isAccountChangedError(err) || (err as { heic?: unknown })?.heic === true) {
          // A later HEIC can fail after earlier files in the same selection
          // have already uploaded. The caller never receives those partial
          // URLs when we throw. Account-change failures use the same path; if
          // A's session is no longer available, cleanup fails closed and emits
          // an explicit orphan-risk event instead of attempting deletion as B.
          await cleanupFailedUploadBatch(
            uploadAttempted ? [...urls, candidateUrl] : urls,
            accountToken,
            refused ? 'items.restricted_upload_cleanup'
              : limited ? 'items.upload_limit_cleanup'
              : isAccountChangedError(err)
              ? 'items.account_changed_upload_cleanup'
              : 'items.heic_batch_upload_cleanup',
          )
          throw err
        }
        if (uploadAttempted) {
          await cleanupFailedUploadBatch(
            [candidateUrl],
            accountToken,
            'items.failed_upload_candidate_cleanup',
          )
        }
        console.warn('[upload] Skipping an image after processing failure')
      } finally {
        options?.onProgress?.(sourceIndex + 1, tempFiles.length)
      }
    }

    try {
      assertAccountCurrent(accountToken, session.user.id)
    } catch (error) {
      await cleanupFailedUploadBatch(urls, accountToken, 'items.account_changed_upload_cleanup')
      throw error
    }

    return { urls, dims, sourceIndices, accountToken }
  }

  async function uploadImages(
    tempFiles: string[],
    options?: { entryPoint?: string; accountToken?: UploadAccountToken },
  ): Promise<{ urls: string[]; accountToken: UploadAccountToken }> {
    const { urls, accountToken } = await uploadImagesWithDims(tempFiles, options)
    return { urls, accountToken }
  }

  /*
   * uploadOneImage — single-file upload that THROWS on any failure
   * instead of swallowing per-file errors like uploadImagesWithDims.
   *
   * Why this exists: uploadImagesWithDims was designed for the publish
   * + plaza flows where partial success is acceptable (5 of 6 photos
   * uploaded → still post the item with a toast about the missed one).
   * That contract intentionally swallows per-file errors. Chat's
   * image-send flow is the OPPOSITE shape: 1 file in, 1 message out;
   * if the upload fails, there's no message to send and the user
   * needs to know WHY the file didn't make it (RLS? bucket missing?
   * 413? auth expired?). The swallowed-then-empty-array pattern was
   * surfacing as a generic 'imageUploadFailed' toast with no diagnostic
   * — users had no way to tell whether to retry, pick a smaller photo,
   * or report the bug.
   *
   * This method threads the actual Supabase error through to the
   * caller so the toast can show 'Storage upload failed: 413 Payload
   * Too Large' or 'new row violates row-level security policy' or
   * whatever the real cause is. It also drops the chat's outer
   * pre-compression pass — uploadImagesWithDims was already
   * compressing internally; the second pass on a data:URL of an
   * already-compressed image was wasted work and a quality loss.
   */
  async function uploadOneImage(
    tempFile: string,
    options?: { entryPoint?: string; accountToken?: UploadAccountToken },
  ): Promise<{
    url: string
    dims: { w: number; h: number }
    accountToken: UploadAccountToken
  }> {
    assertWritesAllowed()
    const entryUserId = getActiveAccountId()
    const accountToken = options?.accountToken
      || (entryUserId ? captureAccountRequest(entryUserId) : null)
    if (!accountToken || !isAccountRequestCurrent(accountToken)) throw new Error('Not authenticated')
    const { data: { session } } = await supabase.auth.getSession()
    if (!session?.user) throw new Error('Not authenticated')
    assertAccountCurrent(accountToken, session.user.id)

    const entryPoint = options?.entryPoint || 'chat'
    const fileName = `${Date.now()}_${Math.random().toString(36).slice(2)}.jpg`
    const storagePath = `items/${session.user.id}/${fileName}`
    const candidateUrl = supabase.storage.from('item-images').getPublicUrl(storagePath).data.publicUrl

    const naturalDims = storedImageDimensions(await getImageDimensions(tempFile))
    assertAccountCurrent(accountToken, session.user.id)

    // #ifdef H5
    const compressed = await compressImage(tempFile, { entryPoint })
    assertAccountCurrent(accountToken, session.user.id)
    const response = await fetch(compressed)
    const blob = await response.blob()
    if (blob.size > MAX_FILE_SIZE) throw new Error('File too large (max 5MB)')
    const contentType = await detectImageMimeType(blob)
    assertAccountCurrent(accountToken, session.user.id)
    let h5Err: any
    try {
      const result = await withUploadTimeout(
        supabase.storage.from('item-images').upload(storagePath, blob, { contentType, cacheControl: '60' }),
        IMAGE_UPLOAD_TIMEOUT_MS,
        'image upload',
        () => cleanupFailedUploadBatch(
          [candidateUrl],
          accountToken,
          'items.late_upload_candidate_cleanup',
        ),
      )
      h5Err = result.error
    } catch (uploadError) {
      await cleanupFailedUploadBatch(
        [candidateUrl],
        accountToken,
        'items.single_image_upload_unknown_cleanup',
      )
      throw uploadError
    }
    if (h5Err) {
      await cleanupFailedUploadBatch(
        [candidateUrl],
        accountToken,
        'items.single_image_upload_rejected_cleanup',
      )
      console.warn('[upload] H5 image upload failed')
      throw parseSuspensionRefusal(h5Err) ? h5Err : new Error(`Storage upload failed: ${h5Err.message || 'unknown'}`)
    }
    // #endif

    // #ifndef H5
    const compressedPath = await compressImage(tempFile, { entryPoint })
    assertAccountCurrent(accountToken, session.user.id)
    const fileInfo = await new Promise<{ size: number } | null>((resolve) => {
      uni.getFileInfo({
        filePath: compressedPath,
        success: (info: any) => resolve({ size: info.size }),
        fail: () => resolve(null),
      })
    })
    if (fileInfo && fileInfo.size > MAX_FILE_SIZE) throw new Error('File too large (max 5MB)')
    assertAccountCurrent(accountToken, session.user.id)
    const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
    const uploadUrl = `${supabaseUrl}/storage/v1/object/item-images/${storagePath}`
    try {
      const result = await miniProgramUploadWithTimeout({
          url: uploadUrl,
          filePath: compressedPath,
          name: 'file',
          formData: { cacheControl: '60' },
          header: {
            Authorization: `Bearer ${session.access_token}`,
            'x-upsert': 'false',
            'cache-control': 'max-age=60',
          },
      }, IMAGE_UPLOAD_TIMEOUT_MS, 'image upload', () => cleanupFailedUploadBatch(
        [candidateUrl],
        accountToken,
        'items.late_upload_candidate_cleanup',
      ))
      if (result.statusCode < 200 || result.statusCode >= 300) {
        console.warn('[upload] Mini Program image upload failed')
        const refusal = parseSuspensionRefusal(result.data)
        throw refusal ? restrictionError(refusal) : new Error(`Storage upload failed: HTTP ${result.statusCode}`)
      }
    } catch (uploadError) {
      await cleanupFailedUploadBatch(
        [candidateUrl],
        accountToken,
        'items.single_image_upload_unknown_cleanup',
      )
      throw uploadError
    }
    // #endif

    if (!candidateUrl) {
      throw new Error('Storage upload succeeded but public URL resolution failed')
    }
    try {
      assertAccountCurrent(accountToken, session.user.id)
    } catch (error) {
      await cleanupFailedUploadBatch(
        [candidateUrl],
        accountToken,
        'items.account_changed_single_image_cleanup',
      )
      throw error
    }
    /* mp store review: a mapping failure leaves the object unreferenced, so
       remove it instead of publishing an image that cannot receive a verdict. */
    try {
      await mpImageCheck(storagePath, 'item-images', accountToken)
      assertAccountCurrent(accountToken, session.user.id)
    } catch (error) {
      await cleanupFailedUploadBatch(
        [candidateUrl],
        accountToken,
        'items.wechat_media_handoff_cleanup',
      )
      throw error
    }
    return { url: candidateUrl, dims: naturalDims, accountToken }
  }

  async function fetchMyItems(
    userId: string,
    opts: { force?: boolean; accountToken?: AccountRequestToken } = {},
  ): Promise<Item[]> {
    const accountToken = opts.accountToken || captureAccountRequest(userId)
    if (accountToken.userId !== userId || !isAccountRequestCurrent(accountToken)) return []
    if (
      !opts.force &&
      myItemsCache &&
      myItemsCache.userId === userId &&
      Date.now() - myItemsCache.at < MY_ITEMS_TTL
    ) {
      return myItemsCache.data
    }
    const { data, error } = await supabase
      .from('items')
      .select(DETAIL_ITEM_FIELDS as any)
      .eq('user_id', userId)
      .neq('status', 'deleted')
      .order('created_at', { ascending: false })
    if (error) {
      if (!isAccountRequestCurrent(accountToken)) return []
      throw error
    }
    if (!isAccountRequestCurrent(accountToken)) return []
    const result = ((data || []) as unknown as Item[]).map(sanitizeItemResources)
    myItemsCache = { userId, at: Date.now(), data: result }
    return result
  }

  async function updateItemStatus(id: string, status: ItemStatus) {
    if (!VALID_STATUSES.includes(status)) throw new Error('Invalid status')
    if (status === 'sold') throw new Error('mark_item_sold_rpc_required')
    // Relisting is refused while restricted; reserving (a takedown) is not.
    if (status === 'active') assertWritesAllowed()

    const entryUserId = getActiveAccountId()
    if (!entryUserId) throw new Error('Not authenticated')
    const accountToken = captureAccountRequest(entryUserId)
    if (!isAccountRequestCurrent(accountToken)) throw accountChangedError()
    const { data: { session } } = await supabase.auth.getSession()
    if (!session?.user) throw new Error('Not authenticated')
    assertAccountCurrent(accountToken, session.user.id)

    const { error } = await supabase
      .from('items')
      .update({ status })
      .eq('id', id)
      .eq('user_id', accountToken.userId)

    if (!isAccountRequestCurrent(accountToken)) throw accountChangedError(!error)
    if (error) throw error
    invalidateMyItems()
  }

  async function fetchItemSaleCandidates(
    id: string,
    opts: { accountToken?: AccountRequestToken } = {},
  ): Promise<ItemSaleCandidate[]> {
    const entryUserId = getActiveAccountId()
    if (!entryUserId) throw new Error('Not authenticated')
    const accountToken = opts.accountToken || captureAccountRequest(entryUserId)
    if (accountToken.userId !== entryUserId || !isAccountRequestCurrent(accountToken)) {
      throw accountChangedError()
    }
    const { data, error } = await supabase.rpc('get_item_sale_candidates', {
      p_item_id: id,
      expected_user_id_in: accountToken.userId,
    })
    if (!isAccountRequestCurrent(accountToken)) throw accountChangedError()
    if (error) throw error
    return (Array.isArray(data) ? data : []) as ItemSaleCandidate[]
  }

  async function commitItemSale(
    id: string,
    offerId: string | null,
    opts: { accountToken?: AccountRequestToken } = {},
  ): Promise<Item> {
    const entryUserId = getActiveAccountId()
    if (!entryUserId) throw new Error('Not authenticated')
    const accountToken = opts.accountToken || captureAccountRequest(entryUserId)
    if (accountToken.userId !== entryUserId || !isAccountRequestCurrent(accountToken)) {
      throw accountChangedError()
    }
    return saleRequestInTurn(id, `sale:${offerId ?? ''}`, accountToken, async () => {
      const { data, error } = offerId !== null
        ? await supabase.rpc('mark_item_sold', {
          p_item_id: id,
          p_offer_id: offerId,
          expected_user_id_in: accountToken.userId,
        })
        : await supabase.rpc('mark_item_sold_without_buyer', {
          p_item_id: id,
          expected_user_id_in: accountToken.userId,
        })
      if (!isAccountRequestCurrent(accountToken)) throw accountChangedError(!error)
      if (error) throw error
      items.value = items.value.filter(item => item.id !== id)
      invalidateMyItems()
      return data as Item
    })
  }

  async function saleRequestInTurn(
    id: string,
    what: string,
    accountToken: AccountRequestToken,
    send: () => Promise<Item>,
  ): Promise<Item> {
    const key = `${accountToken.userId}:${id}`
    const before = saleRequests.get(key)
    const answer = before
      ? before.answer.catch(() => null).then(done => {
        if (!isAccountRequestCurrent(accountToken)) throw accountChangedError()
        // The same, asked for twice running, has just been done. Sent again it could still be out after an undo.
        return done && before.what === what ? done : send()
      })
      : send()
    const request = { what, answer }
    saleRequests.set(key, request)
    try {
      return await answer
    } finally {
      if (saleRequests.get(key) === request) saleRequests.delete(key)
    }
  }

  function markItemSold(
    id: string,
    offerId: string,
    opts: { accountToken?: AccountRequestToken } = {},
  ): Promise<Item> {
    return commitItemSale(id, offerId, opts)
  }

  function markItemSoldWithoutBuyer(
    id: string,
    opts: { accountToken?: AccountRequestToken } = {},
  ): Promise<Item> {
    return commitItemSale(id, null, opts)
  }

  // Which sale of this listing can still be taken back: the moment it was recorded, as the server's own string, or
  // ''. It goes back to undoItemSale unchanged; a Date would lose the microseconds the server compares.
  async function undoableItemSale(
    id: string,
    opts: { accountToken?: AccountRequestToken } = {},
  ): Promise<string> {
    const entryUserId = getActiveAccountId()
    if (!entryUserId) throw new Error('Not authenticated')
    const accountToken = opts.accountToken || captureAccountRequest(entryUserId)
    if (accountToken.userId !== entryUserId || !isAccountRequestCurrent(accountToken)) {
      throw accountChangedError()
    }
    const { data, error } = await supabase.rpc('undoable_item_sale', {
      p_item_id: id,
      expected_user_id_in: accountToken.userId,
    })
    if (!isAccountRequestCurrent(accountToken)) throw accountChangedError()
    // A server without the function has no sale to take back.
    if (error && error.code !== 'PGRST202') throw error
    return typeof data === 'string' ? data : ''
  }

  async function undoItemSale(
    id: string,
    confirmedAt: string,
    opts: { accountToken?: AccountRequestToken } = {},
  ): Promise<Item> {
    const entryUserId = getActiveAccountId()
    if (!entryUserId) throw new Error('Not authenticated')
    const accountToken = opts.accountToken || captureAccountRequest(entryUserId)
    if (accountToken.userId !== entryUserId || !isAccountRequestCurrent(accountToken)) {
      throw accountChangedError()
    }
    return saleRequestInTurn(id, `undo:${confirmedAt}`, accountToken, async () => {
      const { data, error } = await supabase.rpc('undo_item_sale', {
        p_item_id: id,
        confirmed_at_in: confirmedAt,
        expected_user_id_in: accountToken.userId,
      })
      if (!isAccountRequestCurrent(accountToken)) throw accountChangedError(!error)
      if (error) throw error
      invalidateMyItems()
      return data as Item
    })
  }

  async function removeOwnedItemImages(
    urls: string[],
    options?: OwnedImageCleanupOptions,
  ): Promise<void> {
    if (urls.length === 0) return
    const { data: { session } } = await supabase.auth.getSession()
    const ownerUserId = options?.ownerUserId || session?.user?.id || ''
    const telemetrySource = options?.telemetrySource || 'items.owned_media_cleanup'
    if (!session?.user) {
      const error = new Error('Owned media cleanup requires the original authenticated session')
      captureException(error, {
        tags: { source: telemetrySource, orphan_risk: 'true', reason: 'no_session' },
        extra: { objectCount: urls.length },
        level: 'warning',
      })
      throw error
    }

    // Fail closed unless the URL belongs to this exact Supabase project.
    // Matching only the Storage pathname would let an attacker-controlled
    // origin smuggle a deletion path into cleanup logic.
    const paths = ownedItemImagePaths(
      urls,
      ownerUserId,
      import.meta.env.VITE_SUPABASE_URL || '',
    )
    if (paths.length === 0) {
      if (options?.ownerUserId) {
        const error = new Error('Owned media cleanup rejected every supplied object path')
        captureException(error, {
          tags: { source: telemetrySource, orphan_risk: 'true', reason: 'path_rejected' },
          extra: { objectCount: urls.length },
          level: 'warning',
        })
        throw error
      }
      return
    }
    if (session.user.id !== ownerUserId) {
      // A cleanup for A must never be reinterpreted as a cleanup for B. RLS is
      // the server backstop; this local check avoids even issuing the request.
      const error = new Error('Owned media cleanup session no longer matches the upload owner')
      captureException(error, {
        tags: { source: telemetrySource, orphan_risk: 'true', reason: 'session_mismatch' },
        extra: {
          objectCount: paths.length,
          activeAccountMatchesOwner: getActiveAccountId() === ownerUserId,
        },
        level: 'warning',
      })
      throw error
    }
    const { error } = await supabase.storage.from('item-images').remove(paths)
    if (error) {
      captureException(error, {
        tags: { source: telemetrySource, orphan_risk: 'true', reason: 'storage_remove_failed' },
        extra: { objectCount: paths.length },
        level: 'warning',
      })
      throw error
    }
  }

  async function deleteItem(id: string) {
    const entryUserId = getActiveAccountId()
    if (!entryUserId) throw new Error('Not authenticated')
    const accountToken = captureAccountRequest(entryUserId)
    if (!isAccountRequestCurrent(accountToken)) throw accountChangedError()
    const { data: { session } } = await supabase.auth.getSession()
    if (!session?.user) throw new Error('Not authenticated')
    assertAccountCurrent(accountToken, session.user.id)

    // Delete the authoritative row first and return the exact deleted version's
    // media in the same statement. A separate SELECT introduced a TOCTOU race:
    // another tab could replace images between SELECT and DELETE, leaving the
    // newly committed objects orphaned. Storage and Postgres still cannot share
    // a transaction, so physical cleanup remains best-effort after DB success.
    const { data: deleted, error } = await supabase
      .from('items')
      .delete()
      .eq('id', id)
      .eq('user_id', accountToken.userId)
      .select('id, images')
      .maybeSingle()

    if (error) {
      if (!isAccountRequestCurrent(accountToken)) throw accountChangedError()
      throw error
    }
    if (!deleted) {
      if (!isAccountRequestCurrent(accountToken)) throw accountChangedError()
      throw new Error('Item not found or deletion not permitted')
    }

    try {
      await removeOwnedItemImages(Array.isArray(deleted.images) ? deleted.images : [], {
        ownerUserId: accountToken.userId,
        telemetrySource: 'items.delete_cleanup',
      })
    } catch (cleanupError) {
      // The listing is already gone, so reporting the whole delete as failed
      // would invite a confusing retry against a missing row. Keep this
      // observable for Sentry/console and let a storage-GC job retry later.
      console.warn('[items] listing deleted but image cleanup failed')
      captureException(cleanupError, { tags: { source: 'items.delete_image_cleanup' }, level: 'warning' })
    }

    if (!isAccountRequestCurrent(accountToken)) throw accountChangedError(true)
    items.value = items.value.filter(i => i.id !== id)
    invalidateMyItems()
  }

  function clearItems() {
    resetItemState()
  }

  return {
    items,
    loading,
    hasMore,
    fetchError,
    fetchItems,
    fetchItem,
    createItem,
    updateItem,
    updateItemStatus,
    fetchItemSaleCandidates,
    markItemSold,
    markItemSoldWithoutBuyer,
    undoableItemSale,
    undoItemSale,
    uploadImages,
    uploadImagesWithDims,
    uploadOneImage,
    fetchMyItems,
    deleteItem,
    removeOwnedItemImages,
    clearItems,
    // #ifdef H5
    meant,
    // #endif
  }
}
