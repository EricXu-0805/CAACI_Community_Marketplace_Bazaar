import { ref, shallowRef, type Ref } from 'vue'
import { useSupabase } from './useSupabase'
import { useAuth } from './useAuth'
import { useItems } from './useItems'
import { useModeration } from './useModeration'
import { assertWritesAllowed } from './useRestriction'
import { useI18n } from './useI18n'
import type { Post, PostComment } from '../types'
import { normalizePostTopic, type PostCategory } from '../utils/communityPost'
import { ACTIVE_REGION } from '../utils/region'
import { expandSearch, friendlyErrorMessage } from '../utils'
import { checkContent, clearLocalDuplicate, isLocalDuplicate, remoteModerate } from '../utils/contentSafety'
import { mpTextGate } from './useWechatSecCheck'
import { addBreadcrumb, captureException } from '../utils/sentry'
// #ifdef H5
import { loadSearch } from '../search/load'
import type { Meant, Pages } from '../search'
// #endif
import {
  assertI18nWrite,
  assertPublicMediaWrite,
  sanitizeItemResources,
  sanitizePostResources,
} from '../utils/publicResource'
import {
  isDefinitiveMutationRejection,
  mutationCommitState,
  mutationOutcomeError,
  shouldCompensateMutationFailure,
} from '../api/mutationCommit'
import {
  captureAccountRequest,
  isAccountRequestCurrent,
  onAccountTransition,
  type AccountRequestToken,
} from './accountScope'

const posts = ref<Post[]>([])
const loading = ref(false)
const hasMore = ref(true)
const fetchError = ref('')
const PAGE_SIZE = 20
/*
 * P3.4. 最新回复 is ordered by last_activity_at; 新发布 and 待回答 by created_at.
 * All three page by a keyset, so a topic that is posted or answered between
 * two pages is neither repeated nor skipped. 热门 ranks by counts and a search
 * by relevance, which a keyset cannot name, so those two keep their offset.
 */
export type PlazaSort = 'active' | 'recent' | 'unanswered' | 'hot'
const HOT_WINDOW_MS = 14 * 86_400_000
const UNANSWERED_WINDOW_MS = 30 * 86_400_000
// Where the next keyset page starts: the last row the previous page returned.
let feedCursor: { pinned: boolean; at: string; id: string } | null = null
// In-flight guard for like/unlike toggles (keyed by post or comment id). A
// rapid double-tap would otherwise double-apply the optimistic count and
// desync from the DB. Mirrors the useFavorites loading guard.
const likeInFlight = new Map<string, AccountRequestToken>()
// Each like or unlike of a reply, numbered in order as it ends, by reply (D-78 item 20). A read of the replies that began
// before one keeps what the page shows of that reply's like and count.
let commentLikeMoves = 0
const commentLikeMovedAt = new Map<string, number>()
/** The mark to give showNewestComments with a read of the replies that starts now. */
export const commentLikesMark = () => commentLikeMoves

// Race guard for fetchPosts(): posts/loading/hasMore above are module-scoped,
// so every consumer of usePlaza() shares one race surface. Mirrors the same
// pattern applied to useItems.ts in commit 66466d3.
let latestRequestId = 0

// #ifdef H5
/** False: a search asks search_community_posts, as the mini-program does. */
const DIRECT_SEARCH = true
// For all calls of one page together, the file of the search included. After that the server's function is asked.
const DIRECT_SEARCH_TIMEOUT_MS = 10_000
// The search on the page. `pages` is null as soon as it goes on through the server's function. `ahead`: how many pages
// the first one of the list took besides its own, which the list does not know of.
let directSearch: { key: string; pages: Pages<Post> | null; calls: AbortController; ahead: number } | null = null
/** What the topics shown were found by in the place of words that nothing holds. */
const meant = ref<Meant>([])
function stopDirectSearch() {
  directSearch?.calls.abort()
  directSearch = null
  meant.value = []
}
// #endif

/**
 * The feed is process-wide, but liked_by_me is account-private.  Invalidate
 * both the cached rows and every in-flight completion as soon as auth changes;
 * waiting for page unmount/sign-out cleanup can briefly expose account A's
 * membership state to account B.
 */
/*
 * P2.7: items a just-published post could not link, per account and post.
 * Mirrored to sessionStorage so a reload of the detail tab still offers the
 * retry; both copies are dropped on any account transition.
 */
const PENDING_POST_ITEMS_PREFIX = 'pending-post-items:'
const pendingPostItems = new Map<string, string[]>()
const pendingKey = (accountId: string, postId: string) => `${PENDING_POST_ITEMS_PREFIX}${accountId}:${postId}`

function pendingSession(): Storage | null {
  try { return typeof sessionStorage === 'undefined' ? null : sessionStorage } catch { return null }
}

export function rememberPendingPostItems(accountId: string, postId: string, itemIds: string[]) {
  const key = pendingKey(accountId, postId)
  if (itemIds.length === 0) {
    pendingPostItems.delete(key)
    try { pendingSession()?.removeItem(key) } catch { /* storage unavailable */ }
    return
  }
  pendingPostItems.set(key, [...itemIds])
  try { pendingSession()?.setItem(key, JSON.stringify(itemIds)) } catch { /* storage unavailable */ }
}

export function readPendingPostItems(accountId: string, postId: string): string[] {
  const key = pendingKey(accountId, postId)
  const held = pendingPostItems.get(key)
  if (held) return [...held]
  try {
    const parsed = JSON.parse(pendingSession()?.getItem(key) || 'null')
    if (Array.isArray(parsed) && parsed.length <= 3 && parsed.every(id => typeof id === 'string' && id)) {
      pendingPostItems.set(key, parsed)
      return [...parsed]
    }
  } catch { /* ignore malformed mirror */ }
  return []
}

function clearAllPendingPostItems() {
  pendingPostItems.clear()
  const store = pendingSession()
  if (!store) return
  try {
    const keys: string[] = []
    for (let i = 0; i < store.length; i += 1) {
      const key = store.key(i)
      if (key?.startsWith(PENDING_POST_ITEMS_PREFIX)) keys.push(key)
    }
    keys.forEach(key => store.removeItem(key))
  } catch { /* storage unavailable */ }
}

export type CreatePostResult =
  | { id: string; partial: false }
  | { id: string; partial: 'items_failed'; failedItemIds: string[]; itemsErr?: any }
  | { id: string; partial: 'refetch_failed'; itemsErr?: any }

/** What an author's edit stores: the topic's new text, board and language, and when it was made. */
export type TopicEdit = Pick<Post, 'content' | 'category' | 'source_lang' | 'edited_at'> & Partial<Pick<Post, 'content_i18n'>>
/** One save of the editor as it is sent. No board: the author left it alone. */
export interface SentTopicEdit {
  content: string
  category: PostCategory | null
}

/** The topic saved last, for the pages that show it already. */
export const editedTopic = shallowRef<(Pick<Post, 'id'> & TopicEdit) | null>(null)
// Moves when a save of a topic is sent and when it is known to be stored: a reading asked for before that may be older.
const topicSaves = new Map<string, number>()
const countTopicSave = (id: string) => topicSaves.set(id, (topicSaves.get(id) ?? 0) + 1)
// The last edit known to be stored of each topic. A reading compares it with what it was when the reading began.
const storedEdits = new Map<string, TopicEdit>()

/** Puts an edit on a row that is shown. A translation of the text before it goes with that text. */
export function applyTopicEdit(row: Post, edit: TopicEdit) {
  if (row.content !== edit.content) row.content_i18n = edit.content_i18n ?? null
  row.content = edit.content
  row.category = edit.category
  row.source_lang = edit.source_lang
  row.edited_at = edit.edited_at
}

/** Whether the stored topic is what a save sent. A save that named no board leaves whichever there is. */
export function storesTopicEdit(stored: Post, sent: SentTopicEdit) {
  return stored.content === sent.content && (!sent.category || stored.category === sent.category)
}

function showTopicEdit(id: string, { content, category, source_lang, edited_at }: TopicEdit): TopicEdit {
  const edit = { content, category, source_lang, edited_at }
  const listed = posts.value.find(row => row.id === id)
  if (listed) applyTopicEdit(listed, edit)
  editedTopic.value = { id, ...edit }
  storedEdits.set(id, edit)
  countTopicSave(id)
  return edit
}

/** Topics saved while these rows were on their way may be among them as they were before. */
function catchUpWithEdits(rows: Post[], editsBefore: typeof storedEdits) {
  for (const row of rows) {
    const edit = storedEdits.get(row.id)
    if (edit && edit !== editsBefore.get(row.id)) applyTopicEdit(row, edit)
  }
}

export type RetryAttachResult = {
  linked: string[]
  unavailable: string[]
  capped: string[]
  pending: string[]
  transientError: unknown | null
}

function resetPlazaState() {
  latestRequestId += 1
  // #ifdef H5
  stopDirectSearch()
  // #endif
  posts.value = []
  loading.value = false
  hasMore.value = true
  fetchError.value = ''
  likeInFlight.clear()
  commentLikeMovedAt.clear()
  clearAllPendingPostItems()
}

onAccountTransition(resetPlazaState)

const PUBLIC_PROFILE_FIELDS = 'id, nickname, avatar_url, is_illini_verified, uid'
// title_i18n is included so attached-item previews localize too. Supabase
// returns the column as null on pre-015 databases and localize() silently
// falls back to plain `title`, so this is safe on unmigrated schemas.
const ATTACHED_ITEM_FIELDS = 'id, user_id, title, title_i18n, price, images, image_dimensions, status, listing_details, listing_type'
const POST_COMMENT_FIELDS = 'id, post_id, user_id, content, content_i18n, parent_comment_id, like_count, created_at'
// Explicit column list rather than `*` — same liability rationale as
// useMessages.constants: every new posts column would otherwise start
// shipping down the wire even when no UI consumes it. This enumerates
// all current posts columns; add here when a new read dependency lands.
const POST_COLUMNS =
  'id, user_id, title, category, content, images, image_dimensions, content_i18n, source_lang, is_official, is_pinned, like_count, comment_count, status, created_at, updated_at, last_activity_at, answered_at, is_featured, locked_at'
// post_items is mig 041's join table; replaces the single posts.attached_item_id
// column. Display order is enforced by the .order(..., { foreignTable: 'post_items' })
// clause on every SELECT below — Supabase doesn't sort nested relations otherwise.
const POST_SELECT = `${POST_COLUMNS},
  profile:profiles!posts_user_id_fkey(${PUBLIC_PROFILE_FIELDS}),
  post_items(
    display_order,
    item:items(${ATTACHED_ITEM_FIELDS})
  )`
// #ifdef H5
// The same, for a condition on the author: a post whose author does not meet it stays away.
const POST_SELECT_BY_AUTHOR = POST_SELECT.replace('posts_user_id_fkey(', 'posts_user_id_fkey!inner(')
// #endif

// An attached item that was soft-deleted (e.g. via account deletion,
// migration 058) comes back as a post_items row whose embedded `item` is
// null — and the plaza/post templates key on `pi.item.id`, so an unfiltered
// row throws on render. Drop the orphaned rows; the post and its remaining
// chips still display. (search_posts_fuzzy already omits post_items.)
function stripDeletedItems(p: Post): Post {
  if (p.post_items) p.post_items = p.post_items.filter((pi: any) => pi && pi.item)
  return p
}

export interface CommentThread {
  parent: PostComment
  children: PostComment[]
}

/*
 * Group flat comment list into top-level threads.
 *
 * Single-level indentation semantic: ALL replies render under their
 * top-level ancestor regardless of how deep their parent_comment_id
 * chain goes in storage. New replies are normalized at submit time
 * (see onSubmitComment in plaza/post pages), but this function also
 * walks up the chain at render time as defense against stale or
 * manually-mutated rows in prod.
 *
 * Walk-up cap = 10 hops to defend against accidental cycles.
 *
 * Orphans (parent_comment_id points at a comment NOT in the current
 * list — e.g. parent was deleted, or hidden by RLS) are surfaced as
 * top-level rather than dropped. Preserves user-visible content even
 * when the conversation context can't be reconstructed.
 */
export function groupCommentsByParent(comments: PostComment[]): CommentThread[] {
  const byId = new Map(comments.map(c => [c.id, c]))
  const topLevel: PostComment[] = []
  const childMap = new Map<string, PostComment[]>()

  function topLevelAncestorId(c: PostComment): string {
    let cur = c
    let hops = 0
    while (cur.parent_comment_id && byId.has(cur.parent_comment_id) && hops < 10) {
      cur = byId.get(cur.parent_comment_id)!
      hops++
    }
    return cur.id
  }

  for (const c of comments) {
    if (!c.parent_comment_id) {
      topLevel.push(c)
      continue
    }
    const ancestorId = topLevelAncestorId(c)
    if (ancestorId === c.id) {
      // Orphan: parent_comment_id set but parent not in list (deleted? RLS-hidden?)
      topLevel.push(c)
    } else {
      const arr = childMap.get(ancestorId) ?? []
      arr.push(c)
      childMap.set(ancestorId, arr)
    }
  }

  return topLevel.map(p => ({
    parent: p,
    children: (childMap.get(p.id) ?? []).sort(
      (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
    ),
  }))
}

/** Replies are read a page at a time, the newest page first. */
const COMMENT_PAGE = 100
// A link or a returned draft names one reply. This many earlier pages are read to reach it.
const COMMENT_SEEK_PAGES = 10

/**
 * How far back a page has read a topic's replies. 'more': its last read was full, so there may be
 * earlier ones. 'end': it has read back to the first. 'loading' is a read of earlier replies that is
 * out, and 'failed' one that could not be made.
 */
export type EarlierComments = 'more' | 'end' | 'loading' | 'failed'

/** The replies a page shows, oldest first, and how far back it has read them. */
export interface CommentList {
  comments: Ref<PostComment[]>
  earlierComments: Ref<EarlierComments>
}

type CommentCursor = Readonly<Pick<PostComment, 'created_at' | 'id'>>
interface CommentGap {
  readonly before: CommentCursor
  readonly joins: CommentCursor
  readonly reachedStart: boolean
}
// A newest-page reread can leave an unread interval before it. Each read belongs to one window.
const commentWindows = new WeakMap<Ref<PostComment[]>, { readonly gap: CommentGap | null }>()
// The latest lookup of a named reply in a list is the one that counts; an earlier one still out stops.
const commentLookups = new WeakMap<Ref<PostComment[]>, number>()

const byText = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)
// What a timestamp carries after its seconds, to the microsecond the server keeps.
const fractionOf = (at: string) => (/\.(\d+)/.exec(at)?.[1] ?? '').padEnd(6, '0')
// The order the server pages in: by the time written, then by id.
function compareComments(a: CommentCursor, b: CommentCursor): number {
  return Date.parse(a.created_at) - Date.parse(b.created_at)
    || byText(fractionOf(a.created_at), fractionOf(b.created_at))
    || byText(a.id, b.id)
}

// A reply that hangs under another is named after it, when that one is among the replies read.
function nameReplyTargets(comments: PostComment[]) {
  const byId = new Map(comments.map(c => [c.id, c]))
  for (const c of comments) {
    c.reply_to_name = c.parent_comment_id ? byId.get(c.parent_comment_id)?.profile?.nickname ?? null : null
  }
}

// Replies read in more than one go, as one list: each reply once, as it was read last, oldest first.
function mergeComments(shown: PostComment[], read: PostComment[]): PostComment[] {
  const byId = new Map(shown.map(comment => [comment.id, comment]))
  for (const comment of read) byId.set(comment.id, comment)
  const merged = [...byId.values()].sort(compareComments)
  nameReplyTargets(merged)
  return merged
}

/**
 * The newest replies have been read. A page's first read shows them as its whole list. A later read
 * (after a reply was removed, or to look for one whose send got no answer) takes the place of what
 * it read only: earlier replies stay, and any interval between them and this read is paged next.
 * A reply still shown keeps its object, so that a like answered later lands on the row drawn. Its like and its count stay
 * as the page shows them while a like of it is out, and when one ended after `likesSince`, the mark taken as the read began.
 */
export function showNewestComments(list: CommentList, rows: PostComment[], reread = false, likesSince?: number) {
  const shown = list.comments.value
  if (reread) {
    const byId = new Map(shown.map(comment => [comment.id, comment]))
    rows = rows.map(row => {
      const kept = byId.get(row.id)
      if (!kept) return row
      const ownLike = likeInFlight.has(row.id)
        || (likesSince !== undefined && (commentLikeMovedAt.get(row.id) ?? 0) > likesSince)
      return Object.assign(kept, row, ownLike ? { liked_by_me: kept.liked_by_me, like_count: kept.like_count } : {})
    })
  }
  const full = rows.length >= COMMENT_PAGE
  const older = reread && full ? shown.filter(comment => compareComments(comment, rows[0]) < 0) : []
  let gap: CommentGap | null = null
  let earlier: EarlierComments = full ? 'more' : 'end'
  if (reread && full && shown.length) {
    const before = rows[0]
    const previous = commentWindows.get(list.comments)?.gap
    const newest = shown[shown.length - 1]
    const separate = compareComments(before, newest) > 0
    if (previous || separate) {
      const joins = previous?.joins ?? { id: newest.id, created_at: newest.created_at }
      const reachedStart = previous?.reachedStart ?? list.earlierComments.value === 'end'
      if (compareComments(before, joins) > 0) {
        const cursor = previous && !separate && compareComments(previous.before, before) < 0 ? previous.before : before
        gap = { before: { id: cursor.id, created_at: cursor.created_at }, joins, reachedStart }
      } else if (compareComments(before, shown[0]) >= 0) {
        earlier = reachedStart ? 'end' : 'more'
      }
    } else if (compareComments(before, shown[0]) >= 0) {
      earlier = list.earlierComments.value === 'loading' ? 'more' : list.earlierComments.value
    }
  }
  list.comments.value = older.length ? mergeComments(older, rows) : rows
  commentWindows.set(list.comments, { gap })
  list.earlierComments.value = earlier
}

/**
 * A reply the reader removed leaves the list at once. A read of earlier replies already out may
 * still carry it, so that read no longer applies and its interval is offered again.
 */
export function removeShownComment(list: CommentList, id: string) {
  list.comments.value = list.comments.value.filter(comment => comment.id !== id)
  commentWindows.set(list.comments, { gap: commentWindows.get(list.comments)?.gap ?? null })
  if (list.earlierComments.value === 'loading') list.earlierComments.value = 'more'
}

/** What a reply carried when its send got no answer: the text sent, the text typed, the account. */
export interface FailedReply {
  text: string
  typed: string
  token: AccountRequestToken
  replyToId: string | null
  parentId: string | null
  knownIds: readonly string[]
}

/** A page's reply box: the thread it shows and what is typed into it. */
export interface ReplyBox extends CommentList {
  commentsError: Ref<boolean>
  commentText: Ref<string>
  replyTo: Ref<PostComment | null>
  /** Told right before the box is emptied here, so that the page takes the change as its own (D-78 item 30 e 3). */
  ownChange?: () => void
}

/*
 * SPEC 6.4: a reply whose send got no answer may have been written after all, its answer lost on
 * the way back. The thread says which, so it is read again, with the page's own fetchComments.
 *
 * `shown` is the page's test that the answer still belongs to the account and the thread that
 * asked. When it does not, nothing is touched and the result is null. Otherwise what was read is
 * shown, and the earlier replies the page has read back to stay in front of it. A new reply with
 * the submitted author, text and parent can recover the send:
 * the unchanged composer is emptied, the count catches up, and the result is true. Otherwise the
 * result is false, and the hold createComment keeps on the text is released, so sending it again is
 * not refused as a duplicate.
 */
export async function findFailedReply(
  failed: FailedReply,
  target: Post,
  box: ReplyBox,
  fetchComments: (postId: string) => Promise<PostComment[]>,
  shown: () => boolean,
): Promise<boolean | null> {
  const { token: accountToken, text } = failed
  const rows = await fetchComments(target.id)
  if (!shown()) return null
  showNewestComments(box, rows, true)
  box.commentsError.value = false
  if (!rows.some(row => row.user_id === accountToken.userId
    && row.content === text
    && (row.parent_comment_id ?? null) === failed.parentId
    && !failed.knownIds.includes(row.id))) {
    clearLocalDuplicate(accountToken, `comment:${target.id}`, text)
    return false
  }
  if (box.commentText.value === failed.typed && (box.replyTo.value?.id ?? null) === failed.replyToId) {
    box.ownChange?.()
    box.commentText.value = ''
    box.replyTo.value = null
  }
  target.comment_count = Math.max(target.comment_count || 0, rows.length)
  return true
}

export function usePlaza() {
  const { supabase } = useSupabase()
  const { currentUser } = useAuth()
  const { t, lang } = useI18n()

  // A tab can need another read before fetchPosts starts (the follow list).
  // Fence the previous feed immediately, without dropping pending attachments.
  function invalidatePosts() {
    latestRequestId += 1
    // #ifdef H5
    stopDirectSearch()
    // #endif
    posts.value = []
    loading.value = false
    hasMore.value = true
    fetchError.value = ''
  }

  // #ifdef H5
  /**
   * The posts of a board under a tab, in its order, narrowed to what a search asks for. Which posts these are is said
   * in fetchPosts too, for the feed; smoke/community-search.test.mjs holds the two against each other.
   */
  function searchQuery(select: string, category: PostCategory | undefined, sort: PlazaSort, narrow: (q: any) => any) {
    let q: any = supabase.from('posts').select(select).eq('status', 'active').eq('region', ACTIVE_REGION)
    if (category) q = q.eq('category', category)
    if (sort === 'unanswered') {
      q = q.not('title', 'is', null).is('answered_at', null)
        .gte('created_at', new Date(Date.now() - UNANSWERED_WINDOW_MS).toISOString())
    }
    if (sort === 'hot') q = q.gte('created_at', new Date(Date.now() - HOT_WINDOW_MS).toISOString())
    q = narrow(q).order('is_pinned', { ascending: false })
    if (sort === 'hot') q = q.order('like_count', { ascending: false }).order('comment_count', { ascending: false })
    return q
      .order(sort === 'active' ? 'last_activity_at' : 'created_at', { ascending: false })
      .order('id', { ascending: false })
      .order('display_order', { foreignTable: 'post_items', ascending: true })
  }

  /**
   * One page of a search, read from `posts` as the feed reads them and put in order here. Null: the server's function
   * has to answer, for this page and for those after it.
   */
  async function readSearchPage(text: string, page: number, category: PostCategory | undefined, sort: PlazaSort): Promise<Awaited<ReturnType<Pages<Post>>> | null> {
    const key = JSON.stringify([text, category, sort]), calls = new AbortController()
    if (page === 0) directSearch = { key, pages: null, calls, ahead: 0 }
    const search = directSearch
    if (!search || search.key !== key || (page > 0 && !search.pages)) return null
    search.calls = calls
    let late = false
    const timer = setTimeout(() => { late = true; calls.abort() }, DIRECT_SEARCH_TIMEOUT_MS)
    try {
      if (page === 0) {
        const file = await loadSearch()
        if (!file || calls.signal.aborted) return null
        // The library would send a failed read three more times before it says so.
        const run = async (q: any) => {
          const { data, error } = await q.retry(false).abortSignal(search.calls.signal)
          if (error) throw error
          return data as Post[]
        }
        search.pages = file.searchCommunity<Post>(text, {
          read: (condition, limit, offset) => run(searchQuery(POST_SELECT, category, sort, q => q.or(condition)).range(offset, offset + limit - 1)),
          by: (expression, limit) => run(searchQuery(POST_SELECT_BY_AUTHOR, category, sort, q => q.filter('profile.nickname', 'imatch', expression)).limit(limit)),
          today: async (limit, offset, without) => {
            if (directSearch !== search) throw new Error('search_replaced')
            // The words as fetchPosts sends them where the function answers alone.
            const terms = expandSearch(text).filter(t => !without.has(t)).map(t => t.replace(/[%_]/g, '\\$&').slice(0, 100)).filter(Boolean)
            if (terms.length === 0) return []
            const { data, error } = await supabase.rpc('search_community_posts', {
              category_in: category ?? null, region_in: ACTIVE_REGION, terms_in: terms, sort_in: sort, limit_in: limit, offset_in: offset,
            })
            if (error) throw Object.assign(error, { fromFunction: true })
            return (data ?? []) as Post[]
          },
        })
      }
      return await search.pages!(page + search.ahead, PAGE_SIZE)
    } catch (err: any) {
      // What the function refuses reaches the reader as it always did, and the page can be asked for again.
      if (err?.fromFunction) throw err
      // A refusal has a code. A connection that is down comes as a plain object without one, and says so again when the
      // server's function is asked. An Error is a fault of the code here, which the reader does not see. Only its name
      // is told: its message may hold what was typed.
      const fault = err instanceof Error && !(err as any).code, stopped = err?.name === 'AbortError' || err?.message === 'search_replaced'
      if (late || (!stopped && (fault || (err?.code && !calls.signal.aborted)))) {
        captureException(late ? { name: 'SearchTimeout' } : fault ? { name: err.name } : err, { tags: { source: 'plaza.search_direct' }, level: 'warning' })
      }
      if (page === 0 || directSearch !== search) {
        search.pages = null
        return null
      }
      // The rows shown so far stay. The search has given up its reads: the function goes on from its first row, and
      // a row that is shown does not come again.
      return await search.pages!(page + search.ahead, PAGE_SIZE)
    } finally {
      clearTimeout(timer)
    }
  }
  // #endif

  /*
   * `authors` narrows the list to posts those people wrote: the 关注的人 tab
   * (SPEC 6.2) passes the people the reader follows. An empty list is an empty
   * feed, not a query. The search RPC has no such filter, so a search ignores it.
   */
  async function fetchPosts(options: { page?: number; reset?: boolean; search?: string; category?: PostCategory; sort?: PlazaSort; authors?: string[] } = {}) {
    const { page = 0, reset = false, search, category, sort = 'recent', authors } = options
    const requestId = ++latestRequestId
    const editsBefore = new Map(storedEdits)
    const searching = !!(search && search.trim())
    const keysetColumn = searching || sort === 'hot' ? null : sort === 'active' ? 'last_activity_at' : 'created_at'
    const cursor = page > 0 ? feedCursor : null
    if (page === 0) feedCursor = null
    if (reset) {
      posts.value = []
      hasMore.value = true
    }
    loading.value = true
    fetchError.value = ''
    // #ifdef H5
    // Nobody waits for the answers of an older search any more.
    if (page === 0) stopDirectSearch()
    // #endif
    try {
      const moderation = useModeration()
      if (currentUser.value) {
        const gate = await moderation.ensureLoaded()
        if (requestId !== latestRequestId) return
        if (!gate.ok) throw new Error('moderation_gate_unavailable')
      }
      const visibleAuthors = authors?.filter(id => !moderation.blockedIds.value.has(id))

      let data: any, error: any
      if (keysetColumn && page > 0 && !cursor) {
        // There is no first page to continue from, so there is nothing after it.
        hasMore.value = false
        return true
      }
      // #ifdef H5
      let found = searching && DIRECT_SEARCH ? await readSearchPage(search!, page, category, sort) : null
      if (requestId !== latestRequestId) return
      const choose = found?.meant
      // Rows of blocked people only: nothing to show while the function is late, so this page waits for it.
      while (page === 0 && found?.late && found.rows.every(row => moderation.blockedIds.value.has(row.user_id))) {
        found = await readSearchPage(search!, 1, category, sort)
        if (requestId !== latestRequestId) return
        if (directSearch) directSearch.ahead++
      }
      if (found) {
        data = found.rows
      } else
      // #endif
      if (search && search.trim()) {
        // Community search includes titles and applies the board before paging.
        // The legacy search_posts_fuzzy RPC remains for older clients. Match content OR
        // author nickname, ranked — so a person's name surfaces their posts
        // (#11) and typos/partial words match (#12). The RPC sorts internally
        // (pinned → rank → hot/recent → recency) and omits post_items chips.
        // Escape literal % / _ (else they act as ILIKE wildcards and a query
        // like "50% off" or "size_M" matches the whole feed) and cap length —
        // same sanitization the item search uses (useItems.ts).
        const terms = expandSearch(search)
          .map(t => t.replace(/[%_]/g, '\\$&').slice(0, 100))
          .filter(Boolean)
        if (terms.length === 0) { hasMore.value = false; return }
        const res = await supabase.rpc('search_community_posts', {
          category_in: category ?? null,
          region_in: ACTIVE_REGION,
          terms_in: terms,
          sort_in: sort,
          limit_in: PAGE_SIZE,
          offset_in: page * PAGE_SIZE,
        })
        data = res.data; error = res.error
      } else if (visibleAuthors && visibleAuthors.length === 0) {
        data = []; error = null
      } else {
        // Pinned posts (CAACI 官方 announcements) always lead. Within that,
        // 热门 ranks by engagement (likes → comments → recency) among the last 14
        // days' posts; the other sorts are chronological. PostgREST can't order
        // by an expression, so 热门 is a likes→comments→recency tie-break ladder —
        // close enough at campus scale.
        let q = supabase
          .from('posts')
          .select(POST_SELECT)
          .eq('status', 'active')
          .eq('region', ACTIVE_REGION)
        if (category) q = q.eq('category', category)
        if (visibleAuthors) q = q.in('user_id', visibleAuthors)
        if (sort === 'unanswered') {
          // SPEC 5.5: a topic nobody but its author has replied to, posted within 30 days.
          q = q.not('title', 'is', null).is('answered_at', null)
            .gte('created_at', new Date(Date.now() - UNANSWERED_WINDOW_MS).toISOString())
        }
        if (sort === 'hot') q = q.gte('created_at', new Date(Date.now() - HOT_WINDOW_MS).toISOString())
        if (keysetColumn && cursor) {
          const after = `${keysetColumn}.lt.${cursor.at},and(${keysetColumn}.eq.${cursor.at},id.lt.${cursor.id})`
          // Pinned rows lead the list. After an unpinned row only unpinned rows remain;
          // after a pinned one come the pinned rows behind it, then every unpinned row.
          q = cursor.pinned
            ? q.or(`and(is_pinned.eq.true,or(${after})),is_pinned.eq.false`)
            : q.eq('is_pinned', false).or(after)
        }
        q = q.order('is_pinned', { ascending: false })
        if (keysetColumn) {
          q = q.order(keysetColumn, { ascending: false })
        } else {
          q = q
            .order('like_count', { ascending: false })
            .order('comment_count', { ascending: false })
            .order('created_at', { ascending: false })
        }
        q = q
          .order('id', { ascending: false })
          .order('display_order', { foreignTable: 'post_items', ascending: true })
        const res = await (keysetColumn ? q.limit(PAGE_SIZE) : q.range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1))
        data = res.data; error = res.error
      }
      if (requestId !== latestRequestId) return

      if (error) throw error

      if (keysetColumn) {
        // The cursor is the last row the server returned, before anything is filtered out here.
        const last = (data || [])[(data || []).length - 1]
        feedCursor = last ? { pinned: !!last.is_pinned, at: last[keysetColumn], id: last.id } : null
      }

      let result = ((data || []) as unknown as Post[])
        .map(sanitizePostResources)
        .map(stripDeletedItems)

      if (moderation.blockedIds.value.size > 0) {
        result = result.filter(p => !moderation.blockedIds.value.has(p.user_id))
      }
      // #ifdef H5
      // The words of the line above the rows are chosen from what is left: none that only blocked people wrote.
      if (page === 0) {
        try {
          meant.value = choose?.(result) ?? []
        } catch (err: any) {
          // The topics are here and stay; only the line is missing.
          meant.value = []
          captureException({ name: err.name }, { tags: { source: 'plaza.search_direct' }, level: 'warning' })
        }
      }
      // #endif

      if (currentUser.value && result.length > 0) {
        const postIds = result.map(p => p.id)
        const { data: myLikes, error: likeError } = await supabase
          .from('post_likes')
          .select('post_id')
          .eq('user_id', currentUser.value.id)
          .in('post_id', postIds)
        if (requestId !== latestRequestId) return
        // A failed membership read leaves every post looking un-liked, which is
        // indistinguishable from never having liked one. The feed is still worth
        // showing, so this stays non-fatal — but it must not be invisible.
        if (likeError) reportLikeMembershipFailure('plaza.post_like_membership', likeError)
        const likeSet = new Set((myLikes || []).map((l: any) => l.post_id))
        result.forEach(p => { p.liked_by_me = likeSet.has(p.id) })
      }

      catchUpWithEdits(result, editsBefore)
      if (reset) posts.value = result
      else {
        const seen = new Set(posts.value.map(post => post.id))
        posts.value.push(...result.filter(post => !seen.has(post.id) && !!seen.add(post.id)))
      }
      hasMore.value = (data || []).length === PAGE_SIZE
      // #ifdef H5
      if (found) {
        hasMore.value = found.more
        // The line under the rows says that more are to come and asks for them; nothing here went wrong for a toast.
        if (found.late) fetchError.value = t('error.loadFailed')
      }
      // #endif
      return true
    } catch (err: any) {
      if (requestId !== latestRequestId) return
      console.error('[plaza] fetch posts failed')
      fetchError.value = friendlyErrorMessage(err, lang.value as 'en' | 'zh') || t('error.loadFailed')
      uni.showToast({ title: fetchError.value, icon: 'none', duration: 3000 })
    } finally {
      if (requestId === latestRequestId) {
        loading.value = false
      }
    }
  }

  async function fetchPost(id: string): Promise<Post | null> {
    const editsBefore = new Map(storedEdits)
    const { data, error } = await supabase
      .from('posts')
      .select(`${POST_SELECT}, edited_at`)
      .eq('id', id)
      .eq('status', 'active')
      .order('display_order', { foreignTable: 'post_items', ascending: true })
      .maybeSingle()
    if (error) throw error
    if (!data) return null
    const post = stripDeletedItems(sanitizePostResources(data as unknown as Post))
    if (currentUser.value) {
      const { data: myLike } = await supabase
        .from('post_likes')
        .select('post_id')
        .eq('user_id', currentUser.value.id)
        .eq('post_id', id)
        .maybeSingle()
      post.liked_by_me = !!myLike
    }
    catchUpWithEdits([post], editsBefore)
    return post
  }

  /*
   * Create a plaza post.
   *
   * Writes image_dimensions / content_i18n / source_lang unconditionally —
   * every active DB has the 014/015 columns, so the old 42703 retry-without
   * fallback was retired.
   *
   * content_i18n is seeded with the author's text in `sourceLang` only;
   * the server writes English for Chinese posts only. Other languages are
   * translated on the page when the post is read.
   *
   * N7-redux (mig 041): attached items move from a single posts.attached_item_id
   * column to the post_items join table. The write is now two-step — insert
   * the post row first, then bulk-insert the post_items rows. If step 2 fails
   * after step 1 succeeds, the post exists without its chips; we surface this
   * via the `partial: true` return so the caller can show a soft warning
   * toast. The post itself is not rolled back (no client-side transactions
   * via supabase-js; a cleaner solution would be a SECURITY DEFINER RPC, but
   * that is out of scope for this sprint).
   */
  async function createPost(
    content: string,
    images: string[] = [],
    attachedItemIds: string[] = [],
    extras: {
      postId?: string
      /** This id was sent before and its answer is unknown: a post found under it is this one. */
      retryCreate?: boolean
      title?: string | null
      category?: PostCategory | null
      image_dimensions?: Array<{ w: number; h: number }>
      content_i18n?: Record<string, string> | null
      source_lang?: string | null
      /** Identity/generation that owns any uploaded images in this post. */
      accountToken?: AccountRequestToken
      /*
       * Asked when /api/moderate reads the post as an ad for off-platform
       * services — and only then. Advisory, never a refusal (#290): a `false`
       * is the member choosing to go back to the composer.
       */
      confirmSuspectedAd?: () => Promise<boolean>
    } = {},
  ): Promise<CreatePostResult> {
    const userId = currentUser.value?.id
    if (!userId) throw new Error('Not authenticated')
    const accountToken = extras.accountToken || captureAccountRequest(userId)
    let duplicateHeld = false
    let primaryWriteStarted = false
    let postCommitted = false
    const trimmed = content.trim()
    let moderationText = trimmed

    const assertAccountCurrent = (committed = false) => {
      if (accountToken.userId !== userId || !isAccountRequestCurrent(accountToken)) {
        throw mutationOutcomeError(
          new Error('Account changed while publishing post'),
          committed ? 'committed' : 'not_committed',
        )
      }
    }

    try {
      assertAccountCurrent()
      if (extras.postId && !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(extras.postId)) {
        throw new Error('Invalid post id')
      }
      if (extras.postId && extras.retryCreate) {
        const recovered = await recoverCreatedPost(extras.postId, attachedItemIds, accountToken)
        if (recovered) return recovered
      }
      const topic = normalizePostTopic(extras.title, extras.category, trimmed)
      moderationText = topic.title ? `${topic.title}\n${trimmed}` : trimmed
      if (topic.title) {
        const safety = checkContent(topic.title, { kind: 'post', judgeCopy: true, requireVisible: true })
        if (!safety.ok) throw new Error(`moderation_block:${safety.category}:${safety.reason || ''}`)
      }
      if (!trimmed && images.length === 0 && attachedItemIds.length === 0) {
        throw new Error('content_required')
      }
      if (trimmed.length > 2000) throw new Error('content_too_long')
      if (attachedItemIds.length > 3) throw new Error('attach_item_cap')
      if (images.length > 4) throw new Error('invalid_public_media')
      assertPublicMediaWrite(images, userId, 4, extras.image_dimensions ?? [])
      assertI18nWrite(extras.content_i18n, 2000, 8000, 65_536)
      // D-49: refuse before the first request, whatever page or sheet called this.
      // Recovering a post created before the restriction (above) is a read and stays allowed.
      assertWritesAllowed()

      if (trimmed) {
        const safety = checkContent(trimmed, { kind: 'post', judgeCopy: true, requireVisible: true })
        if (!safety.ok) throw new Error(`moderation_block:${safety.category}:${safety.reason || ''}`)
      }
      if (moderationText) {
        if (!extras.retryCreate && isLocalDuplicate(accountToken, 'post', moderationText)) {
          if (extras.postId) {
            const recovered = await recoverCreatedPost(extras.postId, attachedItemIds, accountToken)
            if (recovered) return recovered
          }
          throw new Error('duplicate_post')
        }
        duplicateHeld = true
        const ai = await remoteModerate(moderationText, accountToken)
        if (ai.flagged) throw new Error(`moderation_block:sensitive_word:ai(${ai.categories.join(',')})`)
        if (ai.categories.includes('spam_ad') && extras.confirmSuspectedAd) {
          if (!await extras.confirmSuspectedAd()) throw new Error('ad_declined')
        }
        /* mp store review: WeChat's own classifier (no-op on H5). */
        await mpTextGate(moderationText, 3, accountToken)
        assertAccountCurrent()
      }

      const payloadContent = topic.title ? trimmed : trimmed || ' '
      const basePayload: Record<string, any> = {
        ...(extras.postId ? { id: extras.postId } : {}),
        user_id: userId,
        ...topic,
        content: payloadContent,
        images,
      }
      if (extras.image_dimensions && extras.image_dimensions.length) {
        basePayload.image_dimensions = extras.image_dimensions
      }
      if (extras.content_i18n) basePayload.content_i18n = extras.content_i18n
      if (extras.source_lang) basePayload.source_lang = extras.source_lang

      /* Step 1: insert post row. POST_SELECT includes post_items but the
         relation is empty at this point — step 2 backfills it. */
      assertAccountCurrent()
      primaryWriteStarted = true
      let res: any
      try {
        res = await supabase.from('posts').insert(basePayload).select(POST_SELECT).single()
      } catch (writeError) {
        res = { error: mutationOutcomeError(writeError, 'unknown') }
      }
      const duplicateId = res.error?.code === '23505'
      // True once the read below has found that this account has no post with this id.
      let absent = false
      if (extras.postId && (res.error || !res.data) && (extras.retryCreate || duplicateId
        || res.error?.message?.includes('duplicate_post')
        || !res.data && !isDefinitiveMutationRejection(res.error))) {
        // A first create answered 23505 may meet another topic of this account under the same id
        // (two tabs kept one draft). Only the same title, board and text count as this one posted.
        const pendingBefore = duplicateId && !extras.retryCreate ? readPendingPostItems(userId, extras.postId) : null
        const recovered = await recoverCreatedPost(extras.postId, attachedItemIds, accountToken)
        const found = recovered && pendingBefore ? posts.value.find(row => row.id === extras.postId) : null
        if (found && pendingBefore && ((found.title ?? '').trim() !== (topic.title ?? '').trim()
          || (found.category ?? '') !== (topic.category ?? '')
          || (found.content ?? '').trim() !== payloadContent.trim())) {
          rememberPendingPostItems(userId, extras.postId, pendingBefore)
          throw mutationOutcomeError(new Error('post_id_taken'), 'not_committed')
        }
        if (recovered) return recovered
        absent = true
      }
      if (res.error) {
        throw mutationOutcomeError(
          res.error,
          // D-68: a retry stays unknown until that read has found no such post; a definite refusal is
          // then the answer, and the member is told its reason. 23505 says a row has this id although
          // the read did not return it.
          duplicateId || (extras.retryCreate && !absent) ? 'unknown'
            : isDefinitiveMutationRejection(res.error) ? 'not_committed' : 'unknown',
        )
      }
      if (!res.data) {
        throw mutationOutcomeError(new Error('Post create result unavailable'), 'unknown')
      }
      postCommitted = true
      assertAccountCurrent(true)

      let post = sanitizePostResources(res.data as unknown as Post)
      const newId = post.id

      /* Step 2: bulk insert post_items in addition order. A failure here is a
         partial success: the post (and every image URL) is already committed. */
      let partial: false | 'items_failed' | 'refetch_failed' = false
      let itemsErr: any = null
      if (attachedItemIds.length > 0) {
        assertAccountCurrent(true)
        const rows = attachedItemIds.map((item_id, idx) => ({
          post_id: newId,
          item_id,
          display_order: idx,
        }))
        let piErr: any = null
        try {
          const response = await supabase.from('post_items').insert(rows)
          piErr = response.error
        } catch (error) {
          piErr = error
        }
        if (piErr) {
          partial = 'items_failed'
          itemsErr = piErr
          if (isAccountRequestCurrent(accountToken)) rememberPendingPostItems(userId, newId, attachedItemIds)
          addBreadcrumb({
            category: 'plaza',
            level: 'error',
            message: 'createPost: post created but post_items insert failed',
            data: {
              postId: newId,
              itemCount: attachedItemIds.length,
              err: piErr?.message || null,
              code: piErr?.code || null,
            },
          })
        } else if (isAccountRequestCurrent(accountToken)) {
          /* Refetch only while the shared cache still belongs to A. Refetch
             failure does not turn a committed post into a publish failure. */
          try {
            const { data: full } = await supabase
              .from('posts')
              .select(POST_SELECT)
              .order('display_order', { foreignTable: 'post_items', ascending: true })
              .eq('id', newId)
              .single()
            if (full) post = sanitizePostResources(full as unknown as Post)
          } catch (error: any) {
            partial = 'refetch_failed'
            itemsErr = error
          }
        }
      }

      assertAccountCurrent(true)
      posts.value = [post, ...posts.value.filter(row => row.id !== newId)]
      if (partial === 'items_failed') return { id: newId, partial, failedItemIds: [...attachedItemIds], itemsErr }
      if (partial === 'refetch_failed') return { id: newId, partial, itemsErr }
      return { id: newId, partial: false }
    } catch (error) {
      const tagged = mutationCommitState(error)
        ? error
        : mutationOutcomeError(
          error,
          postCommitted ? 'committed' : primaryWriteStarted ? 'unknown' : 'not_committed',
        )
      // Keep the duplicate hold for unknown/committed outcomes so a retry
      // cannot create a second post while realtime/history catches up.
      if (duplicateHeld && shouldCompensateMutationFailure(tagged)) {
        clearLocalDuplicate(accountToken, 'post', moderationText)
      }
      throw tagged
    }
  }

  /*
   * The author changes the text or the board of a topic. The checks are those of createPost, and look at the text
   * only when it changed. `unanswered` is what this editor has sent without an answer: a save is added to it while it
   * is out and stays there when nothing says what became of it. A conflict with one of those is this editor's own
   * save, so what is in the editor now is sent on top of it.
   */
  async function editTopic(topic: Post, change: SentTopicEdit, extras: {
    source_lang: string
    unanswered: SentTopicEdit[]
    accountToken: AccountRequestToken
    confirmSuspectedAd: () => Promise<boolean>
  }): Promise<TopicEdit> {
    const { accountToken, unanswered } = extras
    const assertAccountCurrent = (committed = false) => {
      if (accountToken.userId !== currentUser.value?.id || !isAccountRequestCurrent(accountToken)) {
        throw mutationOutcomeError(new Error('Account changed while editing topic'), committed ? 'committed' : 'not_committed')
      }
    }
    assertAccountCurrent()
    const trimmed = change.content.trim()
    const content = trimmed === topic.content.trim() ? topic.content : trimmed
    assertWritesAllowed()
    if (content !== topic.content) {
      if (!content) throw new Error('post_topic_body_required')
      if (content.length > 2000) throw new Error('content_too_long')
      const safety = checkContent(content, { kind: 'post', judgeCopy: true, requireVisible: true })
      if (!safety.ok) throw new Error(`moderation_block:${safety.category}:${safety.reason || ''}`)
      const moderationText = `${topic.title}\n${content}`
      const ai = await remoteModerate(moderationText, accountToken)
      if (ai.flagged) throw new Error(`moderation_block:sensitive_word:ai(${ai.categories.join(',')})`)
      if (ai.categories.includes('spam_ad') && !await extras.confirmSuspectedAd()) throw new Error('ad_declined')
      await mpTextGate(moderationText, 3, accountToken)
      assertAccountCurrent()
    }

    let editedAt = topic.edited_at ?? null
    for (let resent = false; ; resent = true) {
      unanswered.push({ content, category: change.category })
      countTopicSave(topic.id)
      let res: any
      try {
        res = await supabase.rpc('edit_my_topic', {
          post_id_in: topic.id,
          content_in: content,
          category_in: change.category,
          source_lang_in: extras.source_lang,
          edited_at_in: editedAt,
          expected_user_id_in: accountToken.userId,
        })
      } catch (error) {
        res = { error }
      }
      if (!res.error && typeof res.data?.content === 'string') {
        unanswered.length = 0
        assertAccountCurrent(true)
        return showTopicEdit(topic.id, res.data)
      }
      if (!isDefinitiveMutationRejection(res.error)) {
        throw mutationOutcomeError(res.error || new Error('Topic edit result unavailable'), 'unknown')
      }
      unanswered.pop()
      if (res.error.message === 'topic_edit_conflict' && !resent && unanswered.length) {
        const stored = await fetchPost(topic.id)
        assertAccountCurrent()
        if (stored && unanswered.some(sent => storesTopicEdit(stored, sent))) {
          editedAt = stored.edited_at ?? null
          continue
        }
      }
      throw mutationOutcomeError(res.error, 'not_committed')
    }
  }

  /*
   * The author gave up a save whose answer is missing. The topic is read once more, also when its page is gone: if
   * one of those saves is what is stored, the lists and the open pages show it as after any save. If it cannot be
   * read, everything stays as it was.
   */
  async function settleTopicEdit(topic: Post, unanswered: SentTopicEdit[], accountToken: AccountRequestToken): Promise<TopicEdit | null> {
    const { id, edited_at } = topic
    const saves = topicSaves.get(id)
    const stored = await fetchPost(id).catch(() => null)
    if (!isAccountRequestCurrent(accountToken) || saves !== topicSaves.get(id)) return null
    if (!stored || stored.edited_at === edited_at || !unanswered.some(sent => storesTopicEdit(stored, sent))) return null
    return showTopicEdit(id, stored)
  }

  /** Check an uncertain publish without sending another INSERT. */
  async function recoverCreatedPost(
    postId: string,
    itemIds: string[] = [],
    expectedToken?: AccountRequestToken,
  ): Promise<CreatePostResult | null> {
    const uid = currentUser.value?.id
    const token = expectedToken || (uid ? captureAccountRequest(uid) : null)
    try {
      if (!token || token.userId !== uid || !isAccountRequestCurrent(token)) throw new Error('Account changed while checking post')
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(postId)) throw new Error('Invalid post id')
      const { data, error } = await supabase.from('posts').select(POST_SELECT)
        .eq('id', postId).eq('user_id', uid).maybeSingle()
      if (!isAccountRequestCurrent(token)) throw new Error('Account changed while checking post')
      if (error) throw error
      if (!data) return null
      const post = sanitizePostResources(data as unknown as Post)
      if (post.id !== postId || post.user_id !== uid) throw new Error('Post recovery mismatch')
      const linked = new Set(post.post_items?.map(row => row.item?.id))
      const missing = itemIds.filter(id => !linked.has(id))
      // The original request may have stopped between posts and post_items.
      // Keep the existing detail-page retry as the single owner of missing links.
      rememberPendingPostItems(uid!, postId, missing.length ? itemIds : [])
      posts.value = [post, ...posts.value.filter(row => row.id !== postId)]
      return missing.length
        ? { id: postId, partial: 'items_failed', failedItemIds: missing }
        : { id: postId, partial: false }
    } catch (error) {
      throw mutationOutcomeError(error, 'unknown')
    }
  }

  async function fetchMyActiveItems(): Promise<Array<Pick<import('../types').Item, 'id' | 'title' | 'title_i18n' | 'price' | 'images' | 'image_dimensions' | 'status' | 'listing_type'>>> {
    const userId = currentUser.value?.id
    if (!userId) return []
    const accountToken = captureAccountRequest(userId)
    if (!isAccountRequestCurrent(accountToken)) return []
    const { data, error } = await supabase
      .from('items')
      .select(ATTACHED_ITEM_FIELDS)
      .eq('user_id', accountToken.userId)
      .eq('status', 'active')
      .order('created_at', { ascending: false })
      .limit(20)
    if (!isAccountRequestCurrent(accountToken)) return []
    if (error) throw error
    return ((data || []) as any[]).map(sanitizeItemResources)
  }

  /* Seller-page 动态 tab — one user's active posts, newest first. Single
     fetch capped at 30: a personal feed rarely exceeds this, and the
     seller page stays pagination-free. */
  async function fetchUserPosts(userId: string): Promise<Post[]> {
    const { data, error } = await supabase
      .from('posts')
      .select(POST_SELECT)
      .eq('user_id', userId)
      .eq('status', 'active')
      .order('created_at', { ascending: false })
      .order('display_order', { foreignTable: 'post_items', ascending: true })
      .limit(30)
    if (error) throw error
    const result = ((data || []) as unknown as Post[])
      .map(sanitizePostResources)
      .map(stripDeletedItems)
    return result
  }

  /*
   * A member deletes their own post, the way deleteItem in useItems.ts deletes a listing: the
   * DELETE names the owner and answers with the photos of the version it removed, and those
   * objects are removed afterwards. Storage and Postgres share no transaction, so a cleanup that
   * fails is reported and the post stays deleted. A moderator's takedown is another path
   * (api/admin), which moves the photos instead.
   */
  async function deletePost(postId: string) {
    const userId = currentUser.value?.id
    if (!userId) throw new Error('Not authenticated')
    const accountToken = captureAccountRequest(userId)
    const assertAccountCurrent = (committed = false) => {
      if (!isAccountRequestCurrent(accountToken)) {
        throw mutationOutcomeError(
          new Error('Account changed while deleting post'),
          committed ? 'committed' : 'not_committed',
        )
      }
    }
    assertAccountCurrent()
    const { data: deleted, error } = await supabase
      .from('posts')
      .delete()
      .eq('id', postId)
      .eq('user_id', accountToken.userId)
      .select('id, images')
      .maybeSingle()
    if (error) {
      assertAccountCurrent()
      throw error
    }
    if (!deleted) {
      assertAccountCurrent()
      throw new Error('Post not found or deletion not permitted')
    }

    try {
      await useItems().removeOwnedItemImages(Array.isArray(deleted.images) ? deleted.images : [], {
        ownerUserId: accountToken.userId,
        telemetrySource: 'plaza.delete_cleanup',
      })
    } catch (cleanupError) {
      console.warn('[plaza] post deleted but image cleanup failed')
      captureException(cleanupError, { tags: { source: 'plaza.delete_image_cleanup' }, level: 'warning' })
    }

    assertAccountCurrent(true)
    posts.value = posts.value.filter(p => p.id !== postId)
  }

  /*
   * Constant message so Sentry groups these and the repeat count is the signal
   * that a grant broke rather than one phone dropping a request.
   */
  function reportLikeMembershipFailure(source: string, readError: unknown): void {
    // #ifdef H5
    captureException(new Error('plaza: a like-membership read failed and rendered as un-liked'), {
      tags: { source, error_name: (readError as any)?.code || (readError as any)?.name || '' },
      level: 'warning',
    })
    // #endif
  }

  async function toggleLike(post: Post) {
    if (!currentUser.value) throw new Error('Not authenticated')
    if (likeInFlight.has(post.id)) return
    const uid = currentUser.value.id
    const accountToken = captureAccountRequest(uid)
    likeInFlight.set(post.id, accountToken)
    try {
      if (post.liked_by_me) {
        const { error } = await supabase
          .from('post_likes')
          .delete()
          .eq('post_id', post.id)
          .eq('user_id', uid)
        if (!isAccountRequestCurrent(accountToken)) return
        if (error) throw error
        post.liked_by_me = false
        post.like_count = Math.max(0, post.like_count - 1)
      } else {
        // Unlike stays available to a restricted account; a new like does not.
        assertWritesAllowed()
        const { error } = await supabase
          .from('post_likes')
          .insert({ post_id: post.id, user_id: uid })
        if (!isAccountRequestCurrent(accountToken)) return
        if (error && error.code !== '23505') throw error
        post.liked_by_me = true
        // 23505 means the like was already there, so the trigger already
        // counted it (migration 010) — the tap only corrected a stale heart.
        // Incrementing anyway showed a count one higher than the server's until
        // the next fetch, which is exactly what a failed like-membership read
        // above sets up: it leaves every post looking un-liked.
        if (!error) post.like_count = post.like_count + 1
      }
    } finally {
      // transitionAccount() clears A's ownership before B may acquire the same
      // key. A's late finally must not release B's newer in-flight lock.
      if (likeInFlight.get(post.id) === accountToken) likeInFlight.delete(post.id)
    }
  }

  async function toggleCommentLike(comment: PostComment) {
    if (!currentUser.value) throw new Error('Not authenticated')
    if (likeInFlight.has(comment.id)) return
    const uid = currentUser.value.id
    const accountToken = captureAccountRequest(uid)
    likeInFlight.set(comment.id, accountToken)
    try {
      if (comment.liked_by_me) {
        const { error } = await supabase
          .from('post_comment_likes')
          .delete()
          .eq('comment_id', comment.id)
          .eq('user_id', uid)
        if (!isAccountRequestCurrent(accountToken)) return
        if (error) throw error
        comment.liked_by_me = false
        comment.like_count = Math.max(0, (comment.like_count ?? 0) - 1)
      } else {
        assertWritesAllowed()
        const { error } = await supabase
          .from('post_comment_likes')
          .insert({ comment_id: comment.id, user_id: uid })
        if (!isAccountRequestCurrent(accountToken)) return
        if (error && error.code !== '23505') throw error
        comment.liked_by_me = true
        // Already liked → migration 040's trigger already counted it.
        if (!error) comment.like_count = (comment.like_count ?? 0) + 1
      }
    } finally {
      commentLikeMovedAt.set(comment.id, ++commentLikeMoves)
      if (likeInFlight.get(comment.id) === accountToken) likeInFlight.delete(comment.id)
    }
  }

  async function fetchComments(postId: string, before?: Pick<PostComment, 'created_at' | 'id'>): Promise<PostComment[]> {
    // Cap comment load: a viral post could otherwise pull hundreds of
    // rows + a like-membership query over all of them. Query the newest page
    // so comment 101 never disappears, then reverse locally to preserve the
    // existing oldest-to-newest thread rendering order.
    // `before` asks instead for the page just before that reply, by the time it was
    // written and then by its id, so a reply written between two reads is neither
    // repeated nor skipped.
    let query = supabase
      .from('post_comments')
      .select(`${POST_COMMENT_FIELDS}, profile:profiles!post_comments_user_id_fkey(${PUBLIC_PROFILE_FIELDS})`)
      .eq('post_id', postId)
    if (before) query = query.or(`created_at.lt.${before.created_at},and(created_at.eq.${before.created_at},id.lt.${before.id})`)
    const { data, error } = await query
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .limit(COMMENT_PAGE)
    if (error) throw error
    const result = ((data || []) as unknown as PostComment[]).slice().reverse()

    if (currentUser.value && result.length > 0) {
      const commentIds = result.map(c => c.id)
      const { data: myLikes, error: likeError } = await supabase
        .from('post_comment_likes')
        .select('comment_id')
        .eq('user_id', currentUser.value.id)
        .in('comment_id', commentIds)
      if (likeError) reportLikeMembershipFailure('plaza.comment_like_membership', likeError)
      const likeSet = new Set((myLikes || []).map((l: any) => l.comment_id))
      result.forEach(c => { c.liked_by_me = likeSet.has(c.id) })
    }

    /*
     * Hydrate reply_to_name from parent_comment_id → parent.profile.nickname.
     * Replaces the previous client-side onSubmitComment-only assignment which
     * vanished after page refresh. Now reply_to_name reflects DB truth via
     * in-memory lookup at fetch time. Top-level comments get null. Orphan
     * children whose parent was deleted/hidden also get null (groupCommentsByParent
     * surfaces them as top-level, so the @<name> ref would be misleading).
     */
    nameReplyTargets(result)
    return result
  }

  // One reply of a topic by its id, or null when it is not there to read.
  async function fetchComment(postId: string, id: string): Promise<PostComment | null> {
    const { data, error } = await supabase
      .from('post_comments')
      .select(`${POST_COMMENT_FIELDS}, profile:profiles!post_comments_user_id_fkey(${PUBLIC_PROFILE_FIELDS})`)
      .eq('id', id)
      .eq('post_id', postId)
      .maybeSingle()
    // The server refuses an id that is not one before it looks: no reply has it.
    if (error && error.code !== '22P02') throw error
    return (data as unknown as PostComment | null) ?? null
  }

  /*
   * Reads an unread interval first, then replies before the oldest one a page shows. `shown`
   * is the page's test that the answer still belongs to the account and the thread that asked.
   * Answers true when they were read and false when they could not be; null when there was nothing
   * to read, a read was already out, or the answer no longer fits what the page shows.
   */
  async function loadEarlierComments(list: CommentList, postId: string, shown: () => boolean): Promise<boolean | null> {
    const window = { gap: commentWindows.get(list.comments)?.gap ?? null }
    const oldest = window.gap?.before ?? list.comments.value[0]
    if (!oldest || list.earlierComments.value === 'end' || list.earlierComments.value === 'loading') return null
    commentWindows.set(list.comments, window)
    list.earlierComments.value = 'loading'
    let rows: PostComment[]
    try {
      rows = await fetchComments(postId, oldest)
    } catch {
      // The page says so where it offers them, and offers the read again.
      if (!shown() || commentWindows.get(list.comments) !== window) return null
      list.earlierComments.value = 'failed'
      return false
    }
    if (!shown() || commentWindows.get(list.comments) !== window) return null
    if (!window.gap && list.comments.value[0]?.id !== oldest.id) {
      // The list was put together anew while this was out: these are not the replies just before it.
      list.earlierComments.value = 'more'
      return null
    }
    const full = rows.length >= COMMENT_PAGE
    if (window.gap) {
      const first = rows[0]
      const joined = !full || compareComments(first, window.gap.joins) <= 0
      const kept = list.comments.value.filter(comment => compareComments(comment, oldest) >= 0
        || (full && compareComments(comment, first) < 0))
      list.comments.value = mergeComments(kept, rows)
      commentWindows.set(list.comments, {
        gap: joined ? null : { ...window.gap, before: { id: first.id, created_at: first.created_at } },
      })
      list.earlierComments.value = !full || (joined && window.gap.reachedStart) ? 'end' : 'more'
    } else {
      list.comments.value = mergeComments(list.comments.value, rows)
      list.earlierComments.value = full ? 'more' : 'end'
    }
    return true
  }

  /*
   * Looks further back for a reply a page has not read: one that a link or a returned draft names by
   * its id, or by the instant it was written. A reply named by its id is asked for first; when it is
   * there, earlier replies are read until it is among them. Answers with the reply: as the list has
   * it, or as read by its id when it lies further back than this reads. Answers null when it is not
   * there to read, and undefined when that is not known: a read failed, another read of earlier
   * replies was out, or the answer no longer belongs to what the page shows.
   */
  async function findComment(
    list: CommentList,
    postId: string,
    named: { id?: string; at?: number },
    shown: () => boolean,
  ): Promise<PostComment | null | undefined> {
    if (list.earlierComments.value === 'loading') return undefined
    const lookup = (commentLookups.get(list.comments) ?? 0) + 1
    commentLookups.set(list.comments, lookup)
    const current = () => shown() && commentLookups.get(list.comments) === lookup
    let byId: PostComment | null = null
    if (named.id) {
      list.earlierComments.value = 'loading'
      try {
        byId = await fetchComment(postId, named.id)
      } catch {
        // Only this read failed: a read of the newest replies meanwhile has already said how far back they go.
        if (current() && list.earlierComments.value === 'loading') list.earlierComments.value = 'failed'
        return undefined
      }
      if (!current()) return undefined
      // A read of the newest replies meanwhile has already said how far back they go.
      if (list.earlierComments.value === 'loading') list.earlierComments.value = 'more'
      if (!byId) return null
    }
    for (let pages = 0; pages < COMMENT_SEEK_PAGES; pages += 1) {
      const oldest = commentWindows.get(list.comments)?.gap?.before ?? list.comments.value[0]
      // Named by its instant alone: once the replies reach further back than that, it is not there.
      if (!named.id && (!oldest || Date.parse(oldest.created_at) < named.at!)) return null
      const read = await loadEarlierComments(list, postId, shown)
      if (read === false || !current()) return undefined
      const found = list.comments.value.find(comment => comment.id === named.id || Date.parse(comment.created_at) === named.at)
      if (found) return found
      if (list.earlierComments.value === 'end') return null
    }
    return byId ?? undefined
  }

  /*
   * A removed reply may have had replies under it further back than the reread of the newest ones
   * reaches. What became of those is the server's to say: they are asked for by their ids, the ones
   * still there are hung where the server has them now, and the others are no longer shown. When
   * they cannot be read they stay as they are shown.
   */
  async function rereadCommentsUnder(list: CommentList, postId: string, removedId: string, shown: () => boolean) {
    const under = list.comments.value.filter(comment => comment.parent_comment_id === removedId).map(comment => comment.id)
    if (under.length === 0) return
    const { data, error } = await supabase
      .from('post_comments')
      .select('id, parent_comment_id')
      .eq('post_id', postId)
      .in('id', under)
    if (error || !shown()) return
    const parents = new Map((data || []).map(row => [row.id as string, row.parent_comment_id as string | null]))
    list.comments.value = mergeComments(list.comments.value
      .filter(comment => !under.includes(comment.id) || parents.has(comment.id))
      .map(comment => (parents.has(comment.id) ? { ...comment, parent_comment_id: parents.get(comment.id) ?? null } : comment)), [])
  }

  /*
   * parentId is the reply a thread hangs under (threads are one level deep). replyToId is the reply
   * that was actually answered, in that thread or at its head: the server tells its author
   * (SPEC 6.8) and never returns the column, so it is written here and read nowhere.
   */
  async function createComment(postId: string, content: string, parentId?: string, replyToId?: string): Promise<PostComment> {
    if (!currentUser.value) throw new Error('Not authenticated')
    const userId = currentUser.value.id
    const accountToken = captureAccountRequest(userId)
    const trimmed = content.trim()
    if (!trimmed) throw new Error('content_required')

    const safety = checkContent(trimmed, { kind: 'comment', judgeCopy: true, requireVisible: true })
    if (!safety.ok) throw new Error(`moderation_block:${safety.category}:${safety.reason || ''}`)
    const duplicateKind = `comment:${postId}`
    if (isLocalDuplicate(accountToken, duplicateKind, trimmed)) throw new Error('duplicate_comment')
    // D-49: refuse before the first request, whatever page or sheet called this.
    assertWritesAllowed()
    let mutationStarted = false
    let committed = false
    const assertAccountCurrent = (afterCommit = false) => {
      if (!isAccountRequestCurrent(accountToken)) {
        throw mutationOutcomeError(
          new Error('Account changed while creating comment'),
          afterCommit ? 'committed' : 'not_committed',
        )
      }
    }
    try {
      const aiComment = await remoteModerate(trimmed, accountToken)
      if (aiComment.flagged) throw new Error(`moderation_block:sensitive_word:ai(${aiComment.categories.join(',')})`)
      /* mp store review: WeChat's own classifier (no-op on H5). */
      await mpTextGate(trimmed, 2, accountToken)
      assertAccountCurrent()

      mutationStarted = true
      let data: any
      let error: any
      try {
        const response = await supabase
          .from('post_comments')
          .insert({
            post_id: postId,
            user_id: userId,
            content: trimmed,
            parent_comment_id: parentId || null,
            reply_to_comment_id: replyToId || null,
          })
          .select(`${POST_COMMENT_FIELDS}, profile:profiles!post_comments_user_id_fkey(${PUBLIC_PROFILE_FIELDS})`)
          .single()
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
      if (!data) throw mutationOutcomeError(new Error('Comment create result unavailable'), 'unknown')
      committed = true
      assertAccountCurrent(true)

      const post = posts.value.find(p => p.id === postId)
      if (post) post.comment_count += 1
      return data as unknown as PostComment
    } catch (error) {
      const tagged = mutationCommitState(error)
        ? error
        : mutationOutcomeError(
          error,
          committed ? 'committed' : mutationStarted ? 'unknown' : 'not_committed',
        )
      // A response-lost or committed stale completion may already represent a
      // real row. Keep the local duplicate hold in those states so retry cannot
      // create a second comment while history/realtime catches up.
      if (shouldCompensateMutationFailure(tagged)) {
        clearLocalDuplicate(accountToken, duplicateKind, trimmed)
      }
      throw tagged
    }
  }

  async function deleteComment(commentId: string, postId: string) {
    const { error } = await supabase
      .from('post_comments')
      .delete()
      .eq('id', commentId)
    if (error) throw error
    const post = posts.value.find(p => p.id === postId)
    if (post) post.comment_count = Math.max(0, post.comment_count - 1)
  }

  /*
   * Release the module-scoped feed so it doesn't survive a page unmount.
   * Mirrors clearItems()/clearMessages() in useItems/useMessages — the
   * plaza feed can grow to many posts (each with images + comments) and
   * was previously retained across navigations for the whole session.
   */
  function clearPosts() {
    resetPlazaState()
  }

  /*
   * P2.7: link the items a published post is still missing. Reads the
   * post's current post_items, inserts only the absent ones in their original
   * order, and never touches posts. 23505 counts as linked; 42501 means the
   * item can no longer be linked; the cap trigger means the post is full; any
   * other failure stops and keeps the rest pending for another try.
   */
  async function retryAttachPostItems(postId: string, itemIds: string[]): Promise<RetryAttachResult> {
    const userId = currentUser.value?.id
    if (!userId) throw new Error('Not authenticated')
    const token = captureAccountRequest(userId)
    const result: RetryAttachResult = { linked: [], unavailable: [], capped: [], pending: [], transientError: null }
    let existing: any
    try {
      existing = await supabase.from('post_items').select('item_id, display_order').eq('post_id', postId)
    } catch (error) {
      existing = { error }
    }
    if (existing.error) {
      result.pending = [...itemIds]
      result.transientError = existing.error
      return result
    }
    const rows: Array<{ item_id: string; display_order?: number }> = existing.data || []
    const have = new Set(rows.map(row => row.item_id))
    // Pending items always follow the linked ones in the original order, so
    // appending after the highest existing position keeps that order.
    let nextOrder = rows.reduce((max, row) => Number.isInteger(row.display_order) ? Math.max(max, row.display_order! + 1) : max, 0)
    for (const itemId of itemIds) {
      if (result.transientError) { result.pending.push(itemId); continue }
      if (have.has(itemId)) { result.linked.push(itemId); continue }
      if (!isAccountRequestCurrent(token)) { result.pending.push(itemId); continue }
      let error: any = null
      try {
        error = (await supabase.from('post_items').insert({ post_id: postId, item_id: itemId, display_order: nextOrder })).error
      } catch (thrown) {
        error = thrown
      }
      if (!error) { result.linked.push(itemId); nextOrder += 1 }
      else if (error.code === '23505') result.linked.push(itemId)
      else if (error.code === '42501') result.unavailable.push(itemId)
      else if (/post_items_cap_exceeded/.test(String(error.message || ''))) result.capped.push(itemId)
      else { result.transientError = error; result.pending.push(itemId) }
    }
    if (isAccountRequestCurrent(token)) rememberPendingPostItems(userId, postId, result.pending)
    return result
  }

  return {
    posts,
    loading,
    hasMore,
    fetchError,
    fetchPosts,
    invalidatePosts,
    fetchPost,
    createPost,
    editTopic,
    settleTopicEdit,
    recoverCreatedPost,
    retryAttachPostItems,
    deletePost,
    toggleLike,
    toggleCommentLike,
    fetchComments,
    loadEarlierComments,
    findComment,
    rereadCommentsUnder,
    createComment,
    deleteComment,
    fetchMyActiveItems,
    fetchUserPosts,
    clearPosts,
    // #ifdef H5
    meant,
    // #endif
  }
}
