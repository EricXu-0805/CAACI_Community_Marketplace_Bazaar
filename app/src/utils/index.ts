import type { ItemCategory } from '../types'
import { safeItemMediaUrl } from './publicResource'
import { parseSuspensionRefusal } from './suspension'
import { messages } from '../composables/i18n/messages'
// #ifdef H5
import { useI18n } from '../composables/useI18n'
import { addBreadcrumb, captureException } from './sentry'
// #endif
// #ifndef H5
import { detectSystemLang } from '../composables/i18n/detect'
// #endif

const SUPABASE_STORAGE_MARKER = "/storage/v1/object/public/"
const SUPABASE_RENDER_PATH = "/storage/v1/render/image/public/"

/*
 * Single source of truth for category ordering. Browse/filter surfaces (home,
 * search, saved-searches) all share BROWSE_CATEGORIES so none silently drops a
 * category — search and saved-searches used to omit `rideshare`, so a rideshare
 * listing could not be filtered or saved-searched. The publish/edit forms use
 * PUBLISHABLE_CATEGORIES, which keeps its own seller-friendly order (common
 * goods first). Both lists must cover every ItemCategory.
 */
export const BROWSE_CATEGORIES: ItemCategory[] = [
  'rideshare', 'electronics', 'furniture',
  'housing', 'clothing', 'books', 'vehicles', 'daily', 'food', 'other',
]
export const PUBLISHABLE_CATEGORIES: ItemCategory[] = [
  'furniture', 'electronics', 'clothing', 'books', 'housing',
  'vehicles', 'rideshare', 'daily', 'food', 'other',
]

/**
 * Return to the previous in-app page when one exists, otherwise use an
 * explicit safe destination. uni-app's H5 navigateBack implementation calls
 * router.go(-1) and reports success even when the current page is the only
 * in-app history entry, so a `fail` callback cannot repair hard-entry links.
 */
export function navigateBackOr(fallback: () => void): void {
  let hasPreviousPage = false
  try {
    hasPreviousPage = getCurrentPages().length > 1
  } catch {}

  if (hasPreviousPage) {
    uni.navigateBack()
    return
  }
  fallback()
}

export function thumbUrl(
  url: string | null | undefined,
  size: "list" | "card" | "detail" | "avatar" = "list",
): string {
  const safeUrl = safeItemMediaUrl(url)
  if (!safeUrl) return ""
  const rendered = safeUrl.replace(SUPABASE_STORAGE_MARKER, SUPABASE_RENDER_PATH)
  // Supabase image-transform defaults to resize=cover. With ONLY a width
  // param (no height), cover treats the original image's height as the
  // target height and crops width down to 640 — producing a tall vertical
  // sliver of the original photo, not a proportional thumbnail. Empirically
  // verified 2025-04-24: a 1080×1920 source came back as 640×1920, not
  // 640×1138. Fix is resize=contain, which scales proportionally and
  // ignores the missing height. Avatar stays cover because circular
  // avatars want square crops.
  const params =
    size === "avatar" ? "width=96&height=96&quality=75&resize=cover"
    : size === "list" ? "width=480&quality=72&resize=contain"
    : size === "card" ? "width=640&quality=75&resize=contain"
    : "width=1280&quality=82&resize=contain"
  return `${rendered}?${params}`
}

export function formatJoinMonth(dateStr: string | null | undefined, lang: string): string {
  if (!dateStr) return ''
  const d = new Date(dateStr)
  if (!Number.isFinite(d.getTime())) return ''
  if (lang === 'zh') {
    return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}`
  }
  return d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' })
}

export function formatTime(dateStr: string): string {
  /* Lang-aware: zh users were seeing "3m ago" on every feed card. Re-runs on
     lang toggle because the calling components re-render off t() anyway. */
  let zh = false
  // #ifdef H5
  zh = useI18n().lang.value === 'zh'
  // #endif
  // #ifndef H5
  /* Mirror useI18n's resolution (saved pref → system locale): the storage-
     only read left fresh zh-locale installs with an all-Chinese UI but
     English timestamps until they toggled language once. */
  try {
    const saved = uni.getStorageSync('lang')
    zh = saved ? saved === 'zh' : detectSystemLang() === 'zh'
  } catch {}
  // #endif
  const date = new Date(dateStr)
  const now = new Date()
  const diff = now.getTime() - date.getTime()
  const minutes = Math.floor(diff / 60000)
  if (minutes < 1) return zh ? '刚刚' : 'just now'
  if (minutes < 60) return zh ? `${minutes} 分钟前` : `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return zh ? `${hours} 小时前` : `${hours}h ago`
  const days = Math.floor(hours / 24)
  if (days < 30) return zh ? `${days} 天前` : `${days}d ago`
  return date.toLocaleDateString(zh ? 'zh-CN' : 'en-US')
}

const RATE_LIMIT_MESSAGES: Record<string, { en: string; zh: string }> = {
  rate_limit_conversations: { en: 'You have started many new chats. Please try again later.', zh: '新建私信较多，请稍后再试。' },
  rate_limit_items_hour:    { en: 'Too many items this hour. Try again later.',       zh: '本小时发布太多,稍后再试' },
  rate_limit_items_day:     { en: 'Daily item limit reached. Try again tomorrow.',    zh: '今日已达发布上限' },
  duplicate_item:           { en: 'You just posted this. Wait a moment.',              zh: '刚刚已发布过这条,请稍等' },
  rate_limit_posts_hour:    { en: 'Too many posts this hour. Slow down.',              zh: '本小时发帖太多,慢一点' },
  rate_limit_posts_day:     { en: 'Daily post limit reached.',                         zh: '今日已达发帖上限' },
  duplicate_post:           { en: 'You just posted that. Please wait.',                zh: '刚刚已发过这条' },
  rate_limit_comments_hour: { en: 'You can post up to 30 replies an hour. Please try again later.', zh: '每小时最多回复 30 条，请过一会儿再回复' },
  rate_limit_comments_day:  { en: 'Daily comment limit reached.',                      zh: '今日评论已达上限' },
  duplicate_comment:        { en: 'You just wrote that. Please wait.',                 zh: '刚刚写过这条评论' },
  rate_limit_messages_minute: { en: 'Slow down — too many messages.',                  zh: '发送太快,请慢一点' },
  rate_limit_messages_hour: { en: 'Hourly message limit reached.',                     zh: '本小时消息已达上限' },
  duplicate_message:        { en: 'Duplicate message blocked.',                        zh: '重复消息已拦截' },
  rate_limit_reports_hour:  { en: 'Too many reports recently.',                        zh: '举报太频繁' },
  rate_limit_reports_day:   { en: 'Daily report limit reached.',                       zh: '今日举报已达上限' },
  reports_unique_reporter_target: { en: 'You have already reported this.',             zh: '你已举报过这个' },
  rate_limit_follows_hour:  { en: 'Following too fast. Try again later.',              zh: '关注太快,稍后再试' },
  rate_limit_follows_day:   { en: 'Daily follow limit reached.',                       zh: '今日关注已达上限' },
  saved_searches_limit:     { en: 'Max 20 saved searches. Delete one first.',          zh: '订阅搜索最多 20 条,请先删除一条' },
  /* D-69: Storage refused an upload limit (utils/itemStorage.ts). Which limit it was is not
     known to the client, so the hourly one and the storage ones are both named. */
  storage_upload_limit: {
    en: 'Photo upload limit reached. If you uploaded a lot this hour, try again in an hour. If your photo storage is full, delete listings or posts you no longer need.',
    zh: '\u7167\u7247\u4e0a\u4f20\u5df2\u8fbe\u4e0a\u9650\uff1a\u8fd9\u4e00\u5c0f\u65f6\u4f20\u592a\u591a\u8bf7\u8fc7\u4e00\u5c0f\u65f6\u518d\u8bd5\uff0c\u5b58\u50a8\u5df2\u6ee1\u8bf7\u5220\u6389\u4e0d\u7528\u7684\u5546\u54c1\u6216\u52a8\u6001',
  },
}

/* Exact-match table for the offer/meetup RPC errors (migrations 051/052
   raise plain lowercase English that would otherwise reach users verbatim). */
const OFFER_MEETUP_MESSAGES: Record<string, { en: string; zh: string }> = {
  'conversation not found':         { en: 'Conversation not found.',                  zh: '会话不存在' },
  'not a participant':              { en: 'You are not part of this conversation.',   zh: '你不在这个会话里' },
  'invalid item id':                { en: 'This draft could not be restored. Please start a new listing.', zh: '此草稿无法恢复，请重新填写商品。' },
  'invalid price':                  { en: 'Please enter a valid price.',              zh: '请输入有效的价格' },
  'invalid counter price':          { en: 'Please enter a valid counter price.',      zh: '请输入有效的还价' },
  'offer not found':                { en: 'This offer no longer exists.',             zh: '该报价已不存在' },
  'offer is no longer pending':     { en: 'This offer was already handled.',          zh: '该报价已被处理' },
  'offer has expired':              { en: 'This offer has expired.',                  zh: '该报价已过期' },
  'only the recipient can respond': { en: 'Waiting for the other side to respond.',   zh: '等待对方回应' },
  'unknown action':                 { en: 'Action not recognized.',                   zh: '未知操作' },
  'invalid spot':                   { en: 'Please pick a valid meetup spot.',         zh: '请选择有效的面交地点' },
  'invalid meet time':              { en: 'Please pick a valid meetup time.',         zh: '请选择有效的面交时间' },
  'meetup not found':               { en: 'This meetup no longer exists.',            zh: '该面交安排已不存在' },
  'meetup is no longer pending':    { en: 'This meetup was already handled.',         zh: '该面交安排已被处理' },
  'meetup has expired':             { en: 'This meetup has expired.',                 zh: '该面交安排已过期' },
  /* Four more sentences from the same three meetup RPCs, and the same shape as
     the ones above — two students racing each other over one listing. They were
     missed because they are the only members of the family the database writes
     as prose rather than as a sentinel, so nothing here matched and a zh reader
     was shown the English verbatim. */
  'a meetup proposal is already pending':                 { en: 'A meetup proposal is already waiting for a reply.',   zh: '已经有一个面交邀请在等回复' },
  'a meetup is already confirmed; reschedule it instead': { en: 'A meetup is already confirmed — reschedule that one.', zh: '已经确认过一次面交，请改约那一次' },
  'another meetup is already confirmed':                  { en: 'Another meetup is already confirmed.',                zh: '已经确认了另一次面交' },
  'only an accepted meetup can be rescheduled':           { en: 'Only a confirmed meetup can be rescheduled.',         zh: '只有已确认的面交才能改约' },
  /* Raised by the chat boundary trigger (20260717141822) when the listing
     closed or the conversation went away underneath an open thread. Without
     these three the sentinel reaches MACHINE_SENTINEL below and the student is
     told "Something went wrong" about a listing that was simply sold. Wording
     matches chat.itemClosed, which the same thread already shows in place of
     the buttons once it knows. */
  'item_unavailable_for_offer':     { en: 'This listing is closed, so this action is no longer available.', zh: '该商品已结束交易，无法再执行此操作' },
  'item_unavailable_for_meetup':    { en: 'This listing is closed, so this action is no longer available.', zh: '该商品已结束交易，无法再执行此操作' },
  'conversation_unavailable':       { en: 'This conversation is no longer available.', zh: '该会话已不可用' },
}

const MODERATION_MESSAGES: Record<string, { en: string; zh: string }> = {
  too_short:        { en: 'Content is too short.',                           zh: '内容太短' },
  too_long:         { en: 'Content is too long.',                            zh: '内容太长' },
  sensitive_word:   { en: 'Content contains disallowed terms.',              zh: '内容包含违规词，请修改后重试' },
  suspicious_link:  { en: 'Links are not allowed in this field.',            zh: '此处不允许发送链接' },
  qr_image:         { en: 'Images containing QR codes are not allowed.',     zh: '图片中检测到二维码，不允许发送' },
  spam_pattern:     { en: 'This looks like spam. Please rewrite.',           zh: '疑似垃圾内容，请修改' },
  // D-64: the client's check for a required text with nothing visible; the copy of content_required.
  invisible_only:   { en: 'Please write something first.',                   zh: '\u8bf7\u5148\u8f93\u5165\u5185\u5bb9' },
}

// Content-length / attachment guards thrown by usePlaza + useMessages.
// These live here (not in the t() tables) because they surface through
// friendlyErrorMessage() at the catch sites — same as the moderation and
// rate-limit families above. Previously thrown as raw English strings
// ('Content too long', etc.) or a stray i18n key, which leaked to zh users.
const CONTENT_MESSAGES: Record<string, { en: string; zh: string }> = {
  post_title_invalid: { en: 'Use a single-line title of up to 120 characters.', zh: '标题请使用单行，最多 120 字' },
  post_topic_required: { en: 'Add a title and choose a board for your topic.', zh: '话题请填写标题并选择板块' },
  post_topic_body_required: { en: 'A topic needs body text as well as a title.', zh: '话题除了标题，还要写正文' },
  post_locked: { en: 'Replies are closed on this topic.', zh: '这条话题已关闭回复' },
  topic_not_editable: { en: "This topic can't be edited now.", zh: '这条话题现在不能编辑' },
  topic_edit_conflict: {
    en: 'This topic was just changed elsewhere. Save again to replace it with this version.',
    zh: '这条话题刚在别处改过。再点一次保存，会换成这里的内容',
  },
  topic_board_fixed: { en: "This topic's board can't be changed. You can still edit the text.", zh: '这条话题的板块不能改，正文可以改' },
  // The same words as events.err.noLinks, which answers the form that makes the event.
  member_event_link_not_allowed: {
    en: "Member events can't include links. Use the discussion or messages instead.",
    zh: '网友发起的活动不能放链接，报名请用讨论区或私信',
  },
  content_required: { en: 'Please write something first.',    zh: '请先输入内容' },
  content_too_long: { en: 'Content is too long (max 2000).',  zh: '内容太长（最多 2000 字）' },
  message_too_long: { en: 'Message is too long (max 2000).',  zh: '消息太长（最多 2000 字）' },
  attach_item_cap:  { en: 'You can attach up to 3 items.',    zh: '最多只能关联 3 件商品' },
  moderation_gate_unavailable: {
    en: 'Safety settings could not be loaded. Please retry.',
    zh: '安全设置加载失败，请重试',
  },
  moderation_unavailable: {
    en: 'Content could not be checked. Please retry.',
    zh: '内容检查失败，请重试',
  },
  /* Two of api/accountDeletion.ts's EXPLICIT_REJECTIONS carry no underscore,
     so the sentinel guard below cannot catch them, and they surface on the
     delete-account screen. The rest of that set is underscored and is left to
     the guard deliberately — their copy should be written from what Sentry
     shows actually happens, not from reading the names. */
  unauthorized:     { en: 'Please sign in again.',            zh: '请重新登录' },
  forbidden:        { en: "You don't have permission to do that.", zh: '你没有权限执行此操作' },
  /* Both describe the user doing something normal — switching accounts or
     signing out — while a request was in flight. Mapped rather than left to
     the guard so a safe, expected state does not become the loudest thing in
     Sentry, which is how the last alarm ended up 80% noise. */
  account_changed:  { en: 'Your account changed. Please try that again.', zh: '账号已切换，请重新操作' },
  auth_session_boundary_superseded_by_signout: {
    en: 'You signed out before that finished.',
    zh: '操作完成前你已退出登录',
  },
}

/* Plain English thrown from useItems/useAuth/useRatings, whose catch sites
   toast friendlyErrorMessage. Written by a person, but only in one language —
   the same gap CONTENT_MESSAGES above was added to close, one table later.
   Keyed on the lowercased message, like OFFER_MEETUP_MESSAGES. */
const THROWN_ENGLISH_MESSAGES: Record<string, { en: string; zh: string }> = {
  'invalid post id': { en: 'This draft could not be restored. Please start a new post.', zh: '此草稿无法恢复，请重新发帖。' },
  'post recovery mismatch': { en: 'Could not confirm this post. Check again.', zh: '没能确认这条帖子，请再次检查。' },
  'file too large (max 5mb)':   { en: 'That file is too large (max 5MB).',        zh: '文件太大（最多 5MB）' },
  'too many files':             { en: 'Too many files selected.',                 zh: '选择的文件太多' },
  'too many images':            { en: 'Too many images selected.',                zh: '选择的图片太多' },
  'cannot follow yourself':     { en: "You can't follow yourself.",               zh: '不能关注自己' },
  'cannot block yourself':      { en: "You can't block yourself.",                zh: '不能屏蔽自己' },
  'title too long':             { en: 'That title is too long.',                  zh: '标题太长' },
  'description too long':       { en: 'That description is too long.',            zh: '描述太长' },
  'location too long':          { en: 'That location is too long.',               zh: '地点太长' },
  'invalid status':             { en: 'That status is not allowed.',              zh: '状态无效' },
  'stars must be 1-5':          { en: 'Please rate between 1 and 5 stars.',       zh: '请打 1 到 5 星' },
  'item not found':             { en: 'This listing no longer exists.',           zh: '该商品已不存在' },
  'item not found or deletion not permitted': {
    en: 'This listing is gone, or is not yours to delete.',
    zh: '该商品已不存在，或不是你发布的',
  },
  'post not found or deletion not permitted': {
    en: 'This post is gone, or is not yours to delete.',
    zh: '\u8fd9\u6761\u52a8\u6001\u5df2\u4e0d\u5b58\u5728\uff0c\u6216\u4e0d\u662f\u4f60\u53d1\u5e03\u7684',
  },
  'avatar upload failed':       { en: 'The avatar could not be uploaded.',        zh: '头像上传失败' },
  'storage upload succeeded but public url resolution failed': {
    en: 'The upload finished but the image could not be linked. Please retry.',
    zh: '图片已上传但链接生成失败，请重试',
  },
}

/*
 * What a dropped connection is called depends on the browser: WebKit says
 * "Load failed", Chrome "Failed to fetch", Firefox "NetworkError when
 * attempting to fetch resource". None of them is a sentence to show a student
 * on campus wifi, and none has a Chinese form. "request:fail" is WeChat's. The
 * response timeouts are this app's own time limit for an answer; a database
 * call wraps them in an AbortError. A deliberate cancellation is an AbortError
 * too, with another message, and is not in this list. The last two are a web
 * page in the place of data, such as a Wi-Fi login page: what the parser says
 * of it, and the page itself.
 */
const TRANSPORT_FAILURE = /load failed|failed to fetch|networkerror|network request failed|network connection was lost|request timed out|net::err_|request:fail(?! abort)|response_(?:headers|body)_timeout|^syntaxerror: |^\s*<(?:!doctype|html)/

// How the sign-in service's client names an answer it could not use: a 5xx, or a page instead of
// data, such as a Wi-Fi login page. Its message is then "{}" or a parser's complaint.
const UNUSABLE_AUTH_ANSWER = /^Auth(?:RetryableFetch|Unknown)Error$/

/*
 * Sentinels — lowercase identifiers thrown for code to branch on, not for
 * anyone to read ('realtime_poll_non_monotonic_cursor'). Human copy in this
 * codebase always has spaces and capitals, so requiring an underscore and no
 * whitespace separates the two families without a list to maintain.
 */
const MACHINE_SENTINEL = /^[a-z0-9]+(_[a-z0-9]+)+(:[a-z0-9_]+)?$/

/*
 * Postgres reports every error as a five-character SQLSTATE, and PostgREST
 * passes it through as `code` — so `code` of exactly that shape means the
 * sentence in `message` was written by the database, for an operator, in
 * English. The app's own codes ('SEARCH_SCHEMA_UNAVAILABLE') and PostgREST's
 * ('PGRST202') are longer, so the shape separates them without a list.
 */
const SQLSTATE = /^[0-9A-Z]{5}$/

/*
 * PostgREST's own codes, which are not SQLSTATEs. Its diagnostics were written
 * for whoever deployed the thing — 'Could not find the function
 * public.set_my_email_language(p_lang) in the schema cache' — and reached the
 * last line of friendlyErrorMessage unchanged. PGRST3xx is the auth family and
 * an expired token is a normal thing to happen; a missing function or column
 * is not, and means a client shipped ahead of its migration.
 */
const POSTGREST_CODE = /^PGRST\d{3}$/
const POSTGREST_SCHEMA_BEHIND = new Set(['PGRST202', 'PGRST203', 'PGRST204'])

export function friendlyErrorMessage(err: any, lang: 'en' | 'zh' = 'en'): string {
  if (!err) return ''
  const rawMessage = String(err?.message || err?.code || err || '')
  const raw = rawMessage.toLowerCase()

  if (raw === 'invalid_listing_details' || raw.startsWith('listingdetails.')) {
    return lang === 'zh'
      ? '请检查分类信息中的日期、价格单位、路线和人数后重试'
      : 'Check the dates, price unit, route and seats in the category details, then try again.'
  }

  if (err?.code === 'SEARCH_SCHEMA_UNAVAILABLE' || err?.code === 'SEARCH_LEGACY_FILTER_LIMIT') {
    return lang === 'zh'
      ? '搜索服务正在升级，请稍后重试'
      : 'Search is being upgraded. Please try again shortly.'
  }

  if (err?.code === 'SEARCH_TIMEOUT') {
    return lang === 'zh'
      ? '搜索暂时超时了。试试选择分类、缩小价格范围，或稍后重试。'
      : 'Search took too long. Choose a category, narrow the price range, or try again shortly.'
  }

  if (err?.code === 'PGRST202' && raw.includes('archive_conversation')) {
    return lang === 'zh'
      ? '对话归档功能正在升级，请稍后重试'
      : 'Conversation archiving is being upgraded. Please try again shortly.'
  }

  if (raw.startsWith('suspension_active:')) {
    // 「账号受限」 plus the restore date, from the suspended.* catalog keys; the
    // catalog is imported directly so the mini-program needs no useI18n here.
    const m = messages[lang] || {}
    const refusal = parseSuspensionRefusal(err)
    if (!refusal) return m['suspended.badge']
    const ends = refusal.until
      ? new Date(refusal.until).toLocaleDateString(lang === 'zh' ? 'zh-CN' : 'en-US')
      : m['suspended.endsPerma']
    return `${m['suspended.badge']} · ${m['suspended.endsAt']} ${ends}`
  }

  // D-64: the write boundary refuses a required text, or one of its translations, with nothing visible.
  if (/^public_write_boundary:[a-z0-9_-]+_invisible$/.test(raw)) {
    return CONTENT_MESSAGES.content_required[lang]
  }

  if (raw === 'nickname_reserved') {
    return (messages[lang] || {})['error.nickname_reserved']
  }

  if (raw.startsWith('moderation_block:')) {
    // Three shapes arrive here and the category is not always in the same place:
    //   moderation_block:sensitive_word                    the client mirror
    //   moderation_block:sensitive_word:ai(hate,violence)  the client AI check
    //   moderation_block:item_title:sensitive_word         the database
    // private.assert_moderated_text raises the third, field name first, so
    // reading position 1 got 'item_title' and every rejection the database made
    // — which is all of them the client mirror does not catch first — fell
    // through to the generic sentence. No field name is also a category, so the
    // category is the first segment that names one.
    const cat = raw.split(':')
      .find(part => Object.prototype.hasOwnProperty.call(MODERATION_MESSAGES, part))
    if (cat) return MODERATION_MESSAGES[cat][lang]
    return lang === 'zh' ? '内容未通过审核' : 'Content blocked by moderation'
  }

  if (CONTENT_MESSAGES[rawMessage]) {
    return CONTENT_MESSAGES[rawMessage][lang]
  }

  if (
    raw === 'accepted_offer_exists' || raw === 'sale_already_attributed' || raw === 'meetup_time_passed'
    || raw === 'offer_pending_limit' || raw === 'rate_limit_offers_hour'
    || raw === 'sale_undo_expired' || raw === 'sale_undo_rated' || raw === 'sale_undo_changed'
    || raw === 'rating_not_permitted'
  ) {
    return (messages[lang] || {})[`error.${raw}`]
  }

  if (OFFER_MEETUP_MESSAGES[raw]) {
    return OFFER_MEETUP_MESSAGES[raw][lang]
  }

  if (THROWN_ENGLISH_MESSAGES[raw]) {
    return THROWN_ENGLISH_MESSAGES[raw][lang]
  }

  // Seven variants ('Account changed during offer response', …) all mean the
  // same thing to whoever is reading, and more get added with each new flow.
  if (raw.startsWith('account changed') || raw === 'authentication changed') {
    return lang === 'zh'
      ? '账号已切换，请重新操作'
      : 'Your account changed. Please try that again.'
  }

  if (raw === 'invalid_version') {
    return lang === 'zh' ? '协议版本已更新,请刷新后重试' : 'Terms version changed — please refresh and retry.'
  }

  for (const key of Object.keys(RATE_LIMIT_MESSAGES)) {
    if (raw.includes(key.toLowerCase())) {
      return RATE_LIMIT_MESSAGES[key][lang]
    }
  }
  if (raw.includes('duplicate key') || err?.code === '23505') {
    return lang === 'zh' ? '刚刚已提交过,请稍等' : 'Already submitted. Please wait.'
  }
  if (raw.includes('jwt') || raw.includes('not authenticated') || raw.includes('not_authenticated')) {
    return lang === 'zh' ? '请重新登录' : 'Please sign in again'
  }
  if (err?.code === '23514' && raw.includes('reports_target_type_check')) {
    return lang === 'zh' ? '举报功能尚未就绪,请联系管理员' : 'Report type not allowed yet — DB migration pending'
  }
  if (err?.code === '42703') {
    return lang === 'zh' ? '功能即将上线,请刷新后重试' : 'Feature rolling out — please refresh'
  }
  // RLS denial (e.g. rating a seller you didn't transact with) — gotrue/PostgREST
  // returns the raw English "new row violates row-level security policy".
  if (err?.code === '42501' || raw.includes('row-level security') || raw.includes('row level security')) {
    return lang === 'zh' ? '你没有权限执行此操作' : "You don't have permission to do that"
  }
  // The sign-in service refuses in English only. One of its codes covers two refusals, and only the
  // text tells them apart: this person asked twice within a minute, or the site has sent as many
  // mails as it may for now.
  const askedAgain = /only request this after (\d+) second/.exec(raw)
  if (askedAgain) {
    const seconds = Math.max(1, Number(askedAgain[1]))
    return lang === 'zh' ? `刚发过验证码，请 ${seconds} 秒后再试` : `A code was just sent. Try again in ${seconds}s.`
  }
  if (err?.code === 'over_email_send_rate_limit' || raw.includes('email rate limit exceeded')) {
    return lang === 'zh'
      ? '现在要验证码的人太多，请稍后再试，最多等一小时'
      : 'Too many people are asking for codes right now. Try again later; it can take up to an hour.'
  }
  if (err?.code === 'over_request_rate_limit' || raw.includes('request rate limit reached')) {
    return lang === 'zh'
      ? '这个网络上的请求太多了，请换个网络（比如手机流量），或过几分钟再试'
      : 'Too many requests from this network. Try another network, such as mobile data, or wait a few minutes.'
  }
  if (/^error sending .*email$/.test(raw)) {
    return lang === 'zh'
      ? '验证码没有发出去。请检查邮箱地址，过几分钟再试'
      : "We couldn't send the code. Check the email address and try again in a few minutes."
  }
  if (TRANSPORT_FAILURE.test(raw) || UNUSABLE_AUTH_ANSWER.test(String(err?.name || ''))) {
    return lang === 'zh'
      ? '连不上服务器。请检查网络，或过几分钟再试'
      : "Couldn't reach the server. Check your connection, or try again in a few minutes."
  }
  if (MACHINE_SENTINEL.test(rawMessage)) {
    /* Which sentinels actually reach a screen is not knowable by reading the
       code — most are caught and branched on before any catch site toasts.
       Report the ones that do get here instead of guessing, so this table
       gets filled in from evidence. The tag pipeline rejects underscores and
       caps a tag at 96 characters (sentry.ts stableToken), hence the dots. */
    // #ifdef H5
    captureException(new Error('friendlyErrorMessage: a machine sentinel reached the user'), {
      tags: { source: `error_copy.unmapped.${rawMessage.replace(/_/g, '.')}`.slice(0, 96) },
      level: 'warning',
    })
    // #endif
    return lang === 'zh' ? '操作失败' : 'Something went wrong'
  }
  if (SQLSTATE.test(String(err?.code || ''))) {
    /* Same reasoning as the sentinel guard above, for the half of the problem
       it cannot see: a RAISE EXCEPTION whose message is a sentence rather than
       an identifier reached the final line below and was shown word for word.
       Whichever ones a student actually hits should get copy written for them
       here; until then nobody reads 'only an accepted meetup can be
       rescheduled' off a phone in Chinese. */
    // #ifdef H5
    captureException(new Error('friendlyErrorMessage: a database sentence reached the user'), {
      tags: { source: `error_copy.db.${rawMessage.toLowerCase().replace(/[^a-z0-9]+/g, '.')}`.slice(0, 96) },
      level: 'warning',
    })
    // #endif
    return lang === 'zh' ? '操作失败' : 'Something went wrong'
  }
  const postgrestCode = String(err?.code || '')
  if (POSTGREST_CODE.test(postgrestCode)) {
    if (postgrestCode.startsWith('PGRST3')) {
      return lang === 'zh' ? '请重新登录' : 'Please sign in again'
    }
    // #ifdef H5
    captureException(new Error('friendlyErrorMessage: a PostgREST diagnostic reached the user'), {
      tags: { source: `error_copy.postgrest.${postgrestCode}` },
      level: 'warning',
    })
    // #endif
    if (POSTGREST_SCHEMA_BEHIND.has(postgrestCode)) {
      return lang === 'zh' ? '功能即将上线,请刷新后重试' : 'Feature rolling out — please refresh'
    }
    return lang === 'zh' ? '操作失败' : 'Something went wrong'
  }
  return err?.message || (lang === 'zh' ? '操作失败' : 'Something went wrong')
}

export function haptic(style: 'light' | 'medium' | 'heavy' = 'light') {
  // #ifdef H5
  try {
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      const ms = style === 'light' ? 8 : style === 'medium' ? 15 : 25
      navigator.vibrate(ms)
    }
  } catch {}
  // #endif
  // #ifndef H5
  try { uni.vibrateShort?.({ type: style === 'heavy' ? 'heavy' : 'light' } as any) } catch {}
  // #endif
}

export function debounce<T extends (...args: any[]) => any>(
  fn: T,
  delay: number,
): (...args: Parameters<T>) => void {
  let timer: ReturnType<typeof setTimeout> | null = null
  return (...args: Parameters<T>) => {
    if (timer) clearTimeout(timer)
    timer = setTimeout(() => fn(...args), delay)
  }
}

/*
 * The server looks for a term inside words and also takes titles spelt nearly like it. So some terms are
 * cut on purpose: "irport" is in every "airport" but, unlike "airport", is not near "AirPods". The space
 * in " lease" keeps "please" out, and "a ride" is not in "bridesmaid". A request takes twelve terms, and
 * the community reads the first eight.
 */
export const SEARCH_SYNONYMS: [string, string[]][] = [
  ['电脑', ['laptop', 'computer', 'macbook', 'pc', 'dell', 'thinkpad', 'lenovo', 'asus', 'hp', 'acer', 'surface', 'razer', 'alienware']],
  ['笔记本', ['电脑', 'laptop', 'notebook', 'macbook', 'thinkpad', 'surface']],
  // Else the two rows above share the places, and HP and Acer get none.
  ...['笔记本电脑', '笔记本 电脑', '电脑笔记本', '电脑 笔记本'].map((key): [string, string[]] => [key,
    ['laptop', '电脑', 'macbook', 'computer', 'thinkpad', 'dell', 'lenovo', 'hp', 'asus', 'acer', 'surface']]),
  ['台式', ['desktop', 'pc', 'tower']],
  ['苹果', ['apple', 'mac', 'macbook', 'imac', 'iphone', 'ipad']],
  ['手机', ['phone', 'iphone', 'samsung', 'pixel', 'android', 'oneplus', 'xiaomi', 'huawei']],
  ['iphone', ['苹果', '手机', 'iPhone']],
  ['ipad', ['平板', '苹果平板']],
  ['mac', ['apple', 'macbook', '苹果', 'imac']],
  ['耳机', ['headphone', 'earphone', 'airpod', 'earbud', 'beats', 'sony', 'bose', 'sennheiser', 'earbuds', 'headphones']],
  ['airpod', ['耳机', 'airpods', 'apple earbud']],
  ['平板', ['tablet', 'ipad', 'surface']],
  ['显示器', ['monitor', 'display', 'screen', 'lg', 'dell monitor', 'asus monitor']],
  ['键盘', ['keyboard', 'mechanical', 'keychron', 'logitech keyboard', 'apple keyboard', 'magic keyboard']],
  ['鼠标', ['mouse', 'logitech', 'razer', 'magic mouse']],
  ['相机', ['camera', 'canon', 'sony', 'nikon', 'fuji', 'fujifilm', 'gopro', 'dslr', 'mirrorless']],
  ['摄像机', ['camcorder', 'video camera']],
  ['打印机', ['printer', 'hp printer', 'canon printer', 'epson']],
  ['游戏机', ['console', 'playstation', 'ps5', 'ps4', 'xbox', 'switch', 'nintendo']],
  ['switch', ['nintendo', '任天堂', '游戏机']],
  ['ps5', ['playstation', 'ps4', '游戏机', 'sony console']],
  ['充电器', ['charger', 'adapter', 'power brick', 'magsafe', 'usb-c']],
  ['数据线', ['cable', 'usb', 'lightning', 'usb-c', 'thunderbolt']],
  ['电池', ['battery', 'power bank', '充电宝', 'anker']],
  ['充电宝', ['power bank', 'portable charger', 'anker', '移动电源']],

  ['自行车', ['bike', 'bicycle', 'cycling', 'trek', 'giant', 'specialized', 'mountain bike', 'road bike']],
  ['山地车', ['mountain bike', 'mtb']],
  ['公路车', ['road bike']],
  ['电动车', ['electric scooter', 'e-bike', 'ebike', 'scooter']],
  ['滑板', ['skateboard', 'longboard', 'penny']],
  ['车', ['car', 'vehicle', 'toyota', 'honda', 'civic', 'corolla', 'camry', 'altima']],
  ['轮胎', ['tire', 'tires']],
  ['头盔', ['helmet']],

  ['沙发', ['sofa', 'couch', 'loveseat', 'sectional']],
  ['茶几', ['coffee table']],
  ['餐桌', ['dining table', 'dinner table']],
  ['餐椅', ['dining chair']],
  ['桌子', ['desk', 'table', 'ikea linnmon', 'bekant']],
  ['书桌', ['desk', 'study desk', 'ikea linnmon', 'standing desk']],
  ['办公椅', ['office chair', 'herman miller', 'ikea markus', 'ergonomic chair']],
  ['椅子', ['chair', 'herman miller', 'aeron', 'ikea chair']],
  ['床', ['床', 'bed', 'mattress', 'bedframe', 'queen siz', 'king siz', 'twin siz', 'twin xl', 'ox spri']],
  ['床垫', ['mattress', 'tuft and needle', 'purple', 'casper', 'tempur']],
  ['床架', ['bed frame', 'bedframe', 'platform bed']],
  ['衣柜', ['wardrobe', 'closet', 'ikea pax']],
  ['书柜', ['bookshelf', 'bookcase', 'ikea billy']],
  ['货架', ['shelf', 'shelving', 'kallax']],
  ['抽屉', ['drawer', 'dresser']],
  ['台灯', ['lamp', 'esk ligh']],
  ['镜子', ['mirror', 'full length mirror']],
  ['地毯', ['rug', 'carpet']],

  ['书', ['book', 'textbook', 'hardcover', 'paperback']],
  ['教材', ['textbook', '课本', 'course book', 'course material']],
  ['笔记', ['notes', 'notebook']],
  ['文具', ['stationery', 'pen', 'pencil', 'highlighter']],

  ['衣服', ['clothes', 'clothing', 'jacket', 'coat', 'shirt', 'hoodie']],
  ['外套', ['jacket', 'coat', 'north face', 'patagonia', 'canada goose']],
  ['羽绒服', ['down jacket', 'puffer', 'uniqlo down']],
  ['卫衣', ['hoodie', 'sweatshirt']],
  ['t恤', ['t-shirt', 'tee', 'shirt']],
  ['裤子', ['pants', 'jeans', 'trousers']],
  ['裙子', ['skirt', 'dress']],
  ['连衣裙', ['dress']],
  ['鞋', ['shoe', 'sneaker', 'nike', 'adidas', 'new balance', 'converse', 'vans']],
  ['运动鞋', ['sneaker', 'nike', 'adidas', 'new balance', 'running shoes']],
  ['靴子', ['boots', 'doc martens', 'timberland', 'uggs']],
  ['包', ['bag', 'backpack', 'purse', 'handbag', 'tote']],
  ['书包', ['backpack', 'school bag', 'jansport', 'northface backpack']],
  ['手提包', ['handbag', 'tote', 'purse']],
  ['帽子', ['hat', 'cap', 'beanie']],
  ['围巾', ['scarf']],

  // "rent" and "lease" stay whole: a title that opens with one ("Lease transfer") has no space before it.
  ...['租房', '租房子'].map((key): [string, string[]] => [key,
    ['租房', 'suble', 'apartment', 'rent', 'lease', 'housing', 'studio', '转租', '出租', '租约', 'b1b', 'b2b']]),
  ['短租房', ['短租', '租房', 'suble', 'hort term', 'rent', 'lease', 'apartment', 'housing', 'studio', 'hort-term', '转租']],
  ['合租房', ['合租', '租房', 'roommate', 'suble', 'rent', 'lease', 'apartment', 'housing', 'studio', '室友', '转租']],
  ['转租', ['转租', 'suble', 'rent', ' lease', 'takeover', '租房', '转lease', 'lease tr', 'lease转', 'apartment', '租约']],
  ['室友', ['室友', 'roommate', '合租']],
  ['公寓', ['apartment', 'studio', ' bedroom ']],

  ['家具', ['furniture', 'ikea']],
  ['厨具', ['kitchen', 'cookware', 'pot', 'pan']],
  ['锅', ['pot', 'pan', 'wok', 'cooker']],
  ['电饭锅', ['电饭煲', '电饭锅', 'rice cooker', 'zojirushi']],
  ['冰箱', ['fridge', 'refrigerator', 'mini fridge']],
  ['微波炉', ['microwave']],
  ['烤箱', ['oven', 'toaster oven', 'air fryer']],
  ['空气炸锅', ['air fryer', 'ninja']],
  ['洗衣机', ['washer', 'washing machine']],
  ['烘干机', ['dryer']],
  ['吸尘器', ['vacuum', 'dyson', 'roomba']],
  ['加湿器', ['humidifier']],
  ['净水器', ['water filter', 'brita']],
  ['电风扇', ['fan', 'electric fan']],
  ['空调', ['ac', 'air conditioner']],

  ['化妆品', ['makeup', 'cosmetics', 'lipstick', 'foundation']],
  ['护肤品', ['skincare', 'lotion', 'serum']],
  ['香水', ['perfume', 'cologne']],

  ['乐器', ['instrument', 'guitar', 'piano', 'keyboard', 'violin']],
  ['吉他', ['guitar', 'acoustic', 'electric', 'fender', 'gibson', 'yamaha']],
  ['钢琴', ['piano', 'keyboard', 'yamaha piano']],

  ['玩具', ['toy', 'lego', 'plush']],
  ['毛绒', ['plush', 'stuffed animal']],

  ['团购', ['group buy', 'bulk', 'share']],

  ['laptop', ['笔记本', '电脑']],
  ['phone', ['手机']],
  ['bike', ['自行车', '单车']],
  ['car', ['车', '汽车']],
  ['desk', ['桌子', '书桌']],
  ['chair', ['椅子']],
  ['bed', ['床']],
  ['mattress', ['床垫']],
  ['sofa', ['沙发']],
  ['couch', ['沙发']],
  ['lamp', ['lamp', '台灯', '灯', 'esk ligh']],
  ['monitor', ['显示器']],
  ['keyboard', ['键盘']],
  ['mouse', ['鼠标']],
  ['book', ['书']],
  ['textbook', ['教材', '书']],
  ['jacket', ['外套']],
  ['shoe', ['鞋']],
  ['shoes', ['鞋']],
  ['sneaker', ['运动鞋']],
  ['apartment', ['公寓', '房子']],
  ['sublease', ['转租']],
  ['sublet', ['转租']],
  ['fridge', ['冰箱']],
  ['microwave', ['微波炉']],
  ['oven', ['烤箱']],
  ['guitar', ['吉他']],
  ['piano', ['钢琴']],
  ['camera', ['相机']],
  ['console', ['游戏机']],
  ['switch', ['任天堂', '游戏机']],
  ['charger', ['充电器']],
  ['airpod', ['耳机']],
  ['airpods', ['耳机']],
  ['headphone', ['耳机']],
  ['headphones', ['耳机']],
  ['ipad', ['平板']],
  ['tablet', ['平板']],
  ['ikea', ['宜家', '家具']],

  ['打印机', ['printer', 'hp printer', 'epson printer']],
  ['扫描仪', ['scanner']],
  ['路由器', ['router', 'wifi router', 'asus router', 'tp-link', 'netgear']],
  ['wifi', ['router', 'wireless', '路由器']],
  ['mac mini', ['mac', 'apple', 'mini', 'm1', 'm2', 'm4']],
  ['imac', ['mac', 'apple', 'desktop mac', '苹果一体机']],
  ['watch', ['apple watch', 'smart watch', 'fitbit', 'garmin', '手表']],
  ['手表', ['watch', 'apple watch', 'smart watch', 'fitbit']],
  ['投影仪', ['projector', 'xgimi', 'anker projector']],
  ['projector', ['投影仪', '投影机']],
  ['书架', ['bookshelf', 'ikea billy', 'shelf', 'bookcase']],
  ['收纳', ['storage', 'organizer', 'container', 'bin']],
  ['抱枕', ['throw pillow', 'cushion']],
  ['被子', ['comforter', 'duvet', 'quilt', 'blanket']],
  ['枕头', ['pillow']],
  ['床单', ['sheet', 'bedsheet', 'fitted sheet']],
  ['毛巾', ['towel']],
  ['浴巾', ['bath towel']],
  ['花瓶', ['vase']],
  ['绿植', ['plant', 'houseplant', 'succulent', '多肉']],
  ['衣架', ['hanger']],
  ['鞋架', ['shoe rack']],

  ['ps4', ['playstation', 'sony console', '游戏机']],
  ['xbox', ['microsoft console', '游戏机']],
  ['nintendo', ['switch', '任天堂', '游戏机']],
  ['vr', ['quest', 'oculus', 'vision pro', 'vr headset']],
  ['quest', ['oculus', 'meta', 'vr']],
  ['手柄', ['controller', 'gamepad', 'dualshock', 'joycon']],
  ['controller', ['gamepad', '手柄', 'dualshock']],
  ['耳麦', ['headset', 'gaming headset']],
  ['麦克风', ['microphone', 'mic', 'blue yeti', 'shure']],
  ['音箱', ['speaker', 'bluetooth speaker', 'jbl', 'bose', 'sonos']],
  ['sonos', ['speaker', '音箱']],

  ['硬盘', ['hard drive', 'ssd', 'hdd', 'external drive', 'samsung t7', 'wd']],
  ['ssd', ['solid state', 'nvme', '硬盘', 'samsung', 'crucial']],
  ['内存', ['ram', 'memory', 'ddr4', 'ddr5', 'crucial', 'corsair']],
  ['显卡', ['gpu', 'graphics card', 'nvidia', 'rtx', 'radeon', 'amd']],
  ['cpu', ['processor', 'intel', 'amd', 'ryzen', '处理器']],
  ['主板', ['motherboard', 'mobo', 'asus', 'msi']],
  ['机箱', ['pc case', 'chassis', 'corsair case', 'nzxt']],
  ['电源', ['psu', 'power supply']],

  ['奶粉', ['formula', 'baby formula']],
  ['尿布', ['diaper', 'pampers', 'huggies']],
  ['婴儿车', ['stroller', 'baby stroller']],
  ['儿童座椅', ['car seat', 'booster seat']],

  ['健身器材', ['gym equipment', 'dumbbell', 'barbell', 'treadmill', 'bike trainer']],
  ['哑铃', ['dumbbell', 'weights']],
  ['跑步机', ['treadmill']],
  ['瑜伽垫', ['yoga mat', 'exercise mat']],
  ['网球拍', ['tennis racket', 'racquet']],
  ['羽毛球拍', ['badminton racket', 'yonex']],
  ['篮球', ['basketball', 'spalding']],
  ['足球', ['soccer ball', 'football']],
  ['乒乓球', ['ping pong', 'table tennis']],

  ['餐具', ['utensil', 'cutlery', 'fork', 'spoon', 'knife', 'chopstick']],
  ['筷子', ['chopstick']],
  ['碗', ['bowl']],
  ['盘子', ['plate', 'dish']],
  ['杯子', ['cup', 'mug', 'tumbler', 'yeti', 'stanley']],
  ['水壶', ['kettle', 'water bottle', 'hydro flask', 'stanley']],
  ['保温杯', ['thermos', 'hydro flask', 'yeti', 'insulated bottle']],
  ['菜刀', ['kitchen knife', 'chef knife', 'santoku']],
  ['砧板', ['cutting board', 'chopping board']],
  ['咖啡机', ['coffee maker', 'nespresso', 'keurig', 'breville', 'delonghi']],
  ['咖啡豆', ['coffee beans', 'coffee']],
  ['磨豆机', ['grinder', 'coffee grinder', 'baratza']],

  ['吹风机', ['hair dryer', 'dyson airwrap', 'blow dryer']],
  ['卷发棒', ['curler', 'curling iron', 'dyson']],
  ['直发器', ['straightener', 'flat iron']],
  ['电动牙刷', ['electric toothbrush', 'oral-b', 'philips sonicare']],
  ['剃须刀', ['shaver', 'razor', 'braun', 'philips shaver']],

  ['月卡', ['monthly pass', 'transit pass']],
  ['健身卡', ['gym membership', 'gym card']],
  ['车险', ['car insurance', 'auto insurance']],
  ['机票', ['flight', 'airline ticket', 'united', 'delta', 'aa']],
  ['火车票', ['amtrak ticket', 'train ticket']],

  ['宠物', ['pet', 'dog', 'cat']],
  ['狗粮', ['dog food']],
  ['猫粮', ['cat food']],
  ['猫砂', ['cat litter']],
  ['宠物笼', ['pet crate', 'pet carrier', 'cage']],

  ['学习用品', ['school supplies', 'stationery']],
  ['活页夹', ['binder', 'folder']],
  ['笔记本电脑包', ['laptop bag', 'laptop sleeve']],
  ['水彩', ['watercolor', 'paint']],
  ['画笔', ['brush', 'paint brush']],
  ['计算器', ['calculator', 'ti-84', 'ti-nspire', 'casio']],
  ['ti-84', ['calculator', '计算器']],

  ['iphone', ['苹果', '手机', 'iPhone', 'iphone 15', 'iphone 14', 'iphone 13', 'iphone 12']],
  ['iphone 15', ['iphone', 'apple phone']],
  ['samsung', ['galaxy', 'android', 's23', 's24', '三星']],
  ['galaxy', ['samsung', 'android']],
  ['pixel', ['google phone', 'android']],
  ['oneplus', ['android', '一加']],

  ['kindle', ['e-reader', 'amazon ereader', '电子书']],
  ['电子书', ['kindle', 'e-reader', 'ebook']],
  ['耳塞', ['earplug', 'loop', 'earbuds']],
  ['墨镜', ['sunglasses', 'ray-ban', 'oakley']],
  ['眼镜', ['glasses', 'spectacles', 'warby parker']],

  ['gift card', ['礼品卡', 'amazon gift', 'starbucks gift']],
  ['礼品卡', ['gift card', 'amazon', 'starbucks']],
  ['coupon', ['优惠券', 'discount']],

  ['学生票', ['student ticket', 'student pass']],
  ['演唱会票', ['concert ticket', 'tour ticket']],
  ['比赛票', ['game ticket', 'sports ticket', 'illini', 'basketball ticket']],
  ['illini', ['uiuc', 'university of illinois', 'champaign', 'urbana']],

  ['printer', ['打印机', '打印']],
  ['router', ['路由器']],
  ['speaker', ['音箱', '喇叭']],
  ['microphone', ['麦克风']],
  ['gpu', ['显卡']],
  ['cpu', ['处理器']],
  ['ram', ['内存']],
  ['ssd', ['硬盘']],
  ['hard drive', ['硬盘']],
  ['watch', ['手表']],
  ['pillow', ['枕头']],
  ['blanket', ['毛毯', '毯子']],
  ['towel', ['毛巾']],
  ['hanger', ['衣架']],
  ['treadmill', ['跑步机']],
  ['dumbbell', ['哑铃']],
  ['kettle', ['水壶']],
  ['thermos', ['保温杯']],
  ['mug', ['杯子', '马克杯']],
  ['cup', ['杯子']],
  ['knife', ['刀', '菜刀']],
  ['coffee', ['咖啡']],
  ['grinder', ['磨豆机']],
  ['toaster', ['面包机', '烤面包机']],
  ['blender', ['搅拌机', '榨汁机']],
  ['calculator', ['计算器']],
  ['binder', ['活页夹']],
  ['pen', ['笔', '钢笔']],
  ['pencil', ['铅笔']],
  ['notebook', ['笔记本']],
  ['diaper', ['尿布']],
  ['stroller', ['婴儿车']],
  ['dog food', ['狗粮']],
  ['cat food', ['猫粮']],
  ['cat litter', ['猫砂']],
  ['gift card', ['礼品卡']],
  ['kindle', ['电子书']],
  ['sunglasses', ['墨镜']],
  ['glasses', ['眼镜']],
  ['projector', ['投影仪']],
  ['vr', ['虚拟现实头显', 'quest']],
  ['quest', ['vr', 'oculus', '头显']],
  ['airpod max', ['airpods max', '头戴耳机']],
  ['airpods max', ['airpod max', 'over-ear']],
  ['m1', ['macbook', 'mac mini', 'apple silicon']],
  ['m2', ['macbook', 'mac mini', 'apple silicon']],
  ['m3', ['macbook', 'mac', 'apple silicon']],
  ['m4', ['macbook', 'apple silicon']],
  ['rtx', ['nvidia', 'gpu', '显卡']],
  ['nvidia', ['rtx', 'gpu', '显卡']],
  ['amd', ['ryzen', 'radeon', 'cpu', 'gpu']],
  ['intel', ['cpu', '处理器']],
  ['ps5', ['游戏机', 'playstation']],
  ['ps4', ['游戏机', 'playstation']],
  ['xbox', ['游戏机']],
  ['nintendo', ['游戏机', '任天堂']],

  ['苹果', ['apple', 'iphone', 'ipad', 'macbook', 'mac', 'airpods', 'apple watch']],
  ['三星', ['samsung', 'galaxy']],
  ['华为', ['huawei']],
  ['小米', ['xiaomi', '小米', 'redmi', '米家', 'mijia', 'mi ']],
  ['任天堂', ['nintendo', 'switch']],
  ['索尼', ['sony', 'playstation', 'ps5']],
  ['微软', ['microsoft', 'xbox', 'surface']],
  ['谷歌', ['google', 'pixel', 'nest']],
  ['戴尔', ['dell', 'xps', 'alienware']],
  ['联想', ['lenovo', 'thinkpad', 'legion']],
  ['华硕', ['asus', 'rog', 'zenbook']],
  ['宜家', ['ikea']],
  ['优衣库', ['uniqlo']],
  ['耐克', ['nike', 'air jordan', 'dunk']],
  ['阿迪', ['adidas', 'yeezy']],
  ['露露', ['lululemon']],

  ['免费', ['free', 'giveaway', '赠送']],
  ['包邮', ['free shipping', 'shipping included']],
  ['议价', ['negotiable', 'obo', 'or best offer']],
  ['议价空间', ['negotiable', 'obo']],
  ['全新', ['brand new', 'new', 'sealed', 'unopened']],
  ['九成新', ['like new', 'mint']],
  ['八成新', ['good condition']],
  ['二手', ['used', 'pre-owned']],
  ['自提', ['pickup', 'self pickup', 'local pickup']],
  ['配送', ['delivery', 'drop off']],
  ['急售', ['urgent sale', 'must sell', 'moving sale']],
  ['毕业', ['graduation', 'graduating', 'moving out', 'move out']],

  /*
   * English-keyed reverse mappings — added 2025-04-25.
   *
   * The existing dictionary mostly maps from Chinese keys (苹果) to
   * English variants (apple/macbook/iphone). When a user types in
   * English, expandSearch() walks the dictionary looking for keywords
   * that q.includes(keyword) — so 'apple' fails to match key '苹果',
   * meaning "apple" → ["apple"] only, never expanding to macbook etc.
   *
   * These entries fill that gap: top-level English category nouns
   * (apple, mac, bike, book, phone, etc.) gain explicit synonym lists
   * so an EN→EN search ("apple" → MacBook listings) actually finds
   * relevant items even though the title doesn't contain "apple".
   *
   * expandSearch decides which keys a query sets off (a key inside a longer
   * key that matched is not one of them), and dedupes results via the Set, so
   * duplication across entries is harmless. When a query sets off several keys,
   * the one that stands first in this table gets two places a turn.
   */
  ['apple', ['macbook', 'iphone', 'ipad', 'airpods', 'imac', 'mac', '苹果', 'apple watch']],
  ['mac', ['macbook', 'imac', 'apple', 'mac mini', 'mac studio']],
  ['phone', ['iphone', 'pixel', 'samsung', 'galaxy', '手机']],
  ['laptop', ['macbook', 'thinkpad', 'xps', 'computer', '笔记本', '电脑']],
  ['computer', ['laptop', 'desktop', 'pc', 'imac', 'macbook', '电脑']],
  ['bike', ['bicycle', '自行车', '单车', 'cycle', 'mountain bike']],
  ['bicycle', ['bike', '自行车', '单车']],
  ['book', ['textbook', '书', '教材', '课本', 'novel']],
  ['textbook', ['book', 'course book', '教材', '课本']],
  ['headphones', ['airpods', 'earbuds', '耳机']],
  ['earbuds', ['airpods', 'headphones', '耳机']],
  ['monitor', ['display', '显示器', 'screen']],
  ['keyboard', ['mechanical keyboard', '键盘']],
  ['speaker', ['speakers', '音箱', 'sonos', 'bose']],
  ['tv', ['television', '电视', 'samsung tv', 'lg tv']],
  ['fridge', ['refrigerator', '冰箱']],
  ['couch', ['sofa', '沙发']],
  ['desk', ['table', '桌子', '书桌']],
  ['chair', ['椅子', 'office chair', 'gaming chair']],
  ['bed', ['mattress', '床', '床垫']],
  ['backpack', ['bag', '背包', '书包']],
  ['shoes', ['sneakers', 'boots', '鞋']],
  ['jacket', ['coat', 'hoodie', '外套']],

  // Each list holds its own words: "求拼车" sends what was typed and then the list, never the key.
  ...['机场', '接机', '奥黑尔', 'airport', 'o\'hare', 'o\u2019hare', 'ohare', 'ord'].map((key): [string, string[]] => [key,
    ['机场', 'irport', '接机', ' ord ', '奥黑尔', 'o\'hare', 'o\u2019hare', '去ord', 'ohare', 'cago ord', '芝加哥 ord']]),
  ...['拼车', '顺风车', '搭车', 'ride', 'rideshare', 'carpool'].map((key): [string, string[]] => [key,
    ['拼车', 'arpool', 'a ride', '顺风车', 'ride to ', 'rides ', '搭车', '接机', 'o\'hare', 'cago ord', '芝加哥 ord', 'car pool']]),
  ['合租', ['合租', '室友', 'roommate', '转租', 'sublease', 'sublet']],
  ['roommate', ['roommate', '室友', '合租']],
  ['短租', ['短租', '转租', '租房', 'sublease', 'sublet', 'hort term', 'hort-term']],
  ['房子', ['房子', '租房', '转租', '公寓', 'apartment', 'sublease', 'sublet']],
  ...['手机卡', '电话卡', 'sim card', 'simcard', 'sim卡', 'sim 卡'].map((key): [string, string[]] => [key,
    ['手机卡', '电话卡', 'sim c', 'sim卡', 'sim 卡', 'esim', 'one plan', 'simcar', 'sim-c']]),
  ['火锅', ['火锅', 'hot pot', 'hotpot']],
  ['hot pot', ['火锅', 'hot pot', 'hotpot']],
  ['hotpot', ['火锅', 'hot pot', 'hotpot']],
  ['电饭煲', ['电饭煲', '电饭锅', 'rice cooker', 'zojirushi']],
  ['rice cooker', ['电饭煲', '电饭锅', 'rice cooker', 'zojirushi']],
  ['课本', ['课本', '教材', 'textbook', 'course book']],
]

const WORD_CHARACTER = /[a-z0-9]/
// What may be written right onto the end of a key that is still the same word:
// a plural, and after a key that ends with a letter, a model number.
const SUFFIX_AFTER_LETTER = /^(?:e?s)?[0-9]*/
const SUFFIX_AFTER_DIGIT = /^(?:e?s)?/

/*
 * Where a key stands in the query as a term of its own, as [start, end) spans.
 * A key that begins or ends with a Latin letter or a digit is part of a longer
 * word when another one touches that end ("book" in "macbook"), and that is
 * not a match. At the right end a plural s or es may come first ("desks"), and
 * after a key that ends with a letter a model number ("iphone13"); a key that
 * ends with a digit takes no more digits ("ps5" is not "ps50"). The span is the
 * key's own text, so a longer key that matched still covers a shorter one.
 * Chinese is written without spaces, so a Chinese key has no such edge and
 * matches wherever it is written.
 */
function keyMatches(q: string, key: string): Array<[number, number]> {
  const found: Array<[number, number]> = []
  const last = key.charAt(key.length - 1)
  const suffix = /[a-z]/.test(last) ? SUFFIX_AFTER_LETTER : SUFFIX_AFTER_DIGIT
  for (let at = q.indexOf(key); at !== -1; at = q.indexOf(key, at + 1)) {
    const end = at + key.length
    if (WORD_CHARACTER.test(key.charAt(0)) && WORD_CHARACTER.test(q.charAt(at - 1))) continue
    if (WORD_CHARACTER.test(last) && WORD_CHARACTER.test(q.charAt(end + suffix.exec(q.slice(end))![0].length))) continue
    found.push([at, end])
  }
  return found
}

// What state a thing is in and how it changes hands. Beside another word these lists come last: "二手电脑"
// is about computers, and "used" stands in the titles of everything else as well.
const STATE_WORDS = new Set(['免费', '包邮', '议价', '议价空间', '全新', '九成新', '八成新', '二手', '自提', '配送', '急售', '毕业'])

export function expandSearch(query: string): string[] {
  const q = query.toLowerCase().trim()
  if (!q) return [q]
  const matches = SEARCH_SYNONYMS.map(([keyword]) => keyMatches(q, keyword.toLowerCase()))
  const spans = matches.flat()
  // The lists of these four hold them cut, and the cut finds every title with the word. Sent whole they
  // only add what is spelt nearly alike: "sim card" puts an "SD card" first. "ride" has no such cut.
  const terms = new Set<string>(['airport', 'carpool', 'sim card', 'simcard'].includes(q) ? [] : [q])
  const lists = new Map<string, string[]>(), later: string[] = []
  SEARCH_SYNONYMS.forEach(([keyword, synonyms], i) => {
    // A key written only inside a longer key that also matched is part of that
    // key's text, not a term of its own: "\u4e66\u684c" asks for desks and not
    // also for "\u4e66", and "mac mini" not also for "mac".
    const own = matches[i].some(([from, to]) => !spans.some(([f, t]) => f <= from && to <= t && t - f > to - from))
    if (!own) return
    const words = synonyms.map(s => s.toLowerCase())
    // A key's second row waits until every first one is out. The one of "\u82f9\u679c" holds AirPods and
    // watches, and whoever types "\u82f9\u679c\u624b\u673a" wants neither.
    if (lists.has(keyword)) later.push(...words)
    else lists.set(keyword, words)
  })
  // The server takes twelve terms and reads eight in the community. Two words that each have a list share
  // them in turns, two terms of the first and one of the next: one after the other, the first takes them all.
  const waiting = [...lists].filter(([keyword]) => !STATE_WORDS.has(keyword)).map(([, list]) => list)
  while (waiting.some(list => list.length)) {
    waiting.forEach((list, i) => {
      for (let room = i ? 1 : 2; room && list.length;) {
        const term = list.shift()!
        if (!terms.has(term)) { terms.add(term); room-- }
      }
    })
  }
  for (const term of [...later, ...[...lists.values()].flat()]) terms.add(term)
  return Array.from(terms).slice(0, 12)
}

const TRANSLATE_DICT: Record<string, string> = {
  'desk': '书桌',
  'chair': '椅子',
  'table': '桌子',
  'bed': '床',
  'mattress': '床垫',
  'sofa': '沙发',
  'couch': '沙发',
  'lamp': '台灯',
  'mirror': '镜子',
  'rug': '地毯',
  'shelf': '架子',
  'bookshelf': '书架',
  'wardrobe': '衣柜',
  'dresser': '抽屉柜',
  'fridge': '冰箱',
  'refrigerator': '冰箱',
  'microwave': '微波炉',
  'oven': '烤箱',
  'fan': '风扇',
  'ac': '空调',
  'laptop': '笔记本电脑',
  'computer': '电脑',
  'pc': '台式电脑',
  'monitor': '显示器',
  'keyboard': '键盘',
  'mouse': '鼠标',
  'phone': '手机',
  'iphone': 'iPhone',
  'ipad': 'iPad',
  'tablet': '平板',
  'airpods': 'AirPods 耳机',
  'headphones': '耳机',
  'charger': '充电器',
  'cable': '数据线',
  'battery': '电池',
  'camera': '相机',
  'guitar': '吉他',
  'piano': '钢琴',
  'book': '书',
  'textbook': '教材',
  'notebook': '笔记本',
  'backpack': '背包',
  'bag': '包',
  'shoes': '鞋',
  'sneakers': '运动鞋',
  'jacket': '外套',
  'coat': '大衣',
  'hoodie': '卫衣',
  'shirt': '衬衫',
  'pants': '裤子',
  'jeans': '牛仔裤',
  'dress': '连衣裙',
  'hat': '帽子',
  'scarf': '围巾',
  'bike': '自行车',
  'bicycle': '自行车',
  'car': '汽车',
  'scooter': '滑板车',
  'helmet': '头盔',
  'apartment': '公寓',
  'sublease': '转租',
  'sublet': '转租',
  'rent': '租',
  'new': '全新',
  'like new': '几乎全新',
  'used': '二手',
  'excellent': '极佳',
  'good': '良好',
  'fair': '一般',
  'free': '免费',
  'negotiable': '可议价',
  'obo': '可议价',
  'pickup': '自取',
  'delivery': '送货',
  'price': '价格',
}

const TRANSLATE_REV: Record<string, string> = {}
for (const [en, zh] of Object.entries(TRANSLATE_DICT)) {
  TRANSLATE_REV[zh] = en
}

export function quickTranslate(text: string, targetLang: 'en' | 'zh'): string {
  if (!text) return text
  const dict = targetLang === 'zh' ? TRANSLATE_DICT : TRANSLATE_REV
  let result = text
  const entries = Object.entries(dict).sort((a, b) => b[0].length - a[0].length)
  for (const [src, dst] of entries) {
    if (!src) continue
    const escaped = src.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const pattern = targetLang === 'zh'
      ? new RegExp(`\\b${escaped}\\b`, 'gi')
      : new RegExp(escaped, 'g')
    result = result.replace(pattern, dst)
  }
  return result
}

export function formatPrice(price: number, freeLabel = 'Free'): string {
  if (price === 0) return freeLabel
  const raw = Number.isInteger(price) ? price.toString() : price.toFixed(2)
  const [whole, decimal] = raw.split('.')
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return '$' + grouped + (decimal ? `.${decimal}` : '')
}

/*
 * Price label that respects listing_type. A "wanted" post's price is a budget,
 * so 0 means "open budget / 面议" — never "Free". Sell posts keep plain
 * formatPrice (0 → the free label). `t` is passed in so utils stays free of any
 * i18n import. Mirrors the inline branch on the home + detail cards; the other
 * feeds call this so a budget-0 wanted post never renders as Free.
 */
export function listingPriceLabel(
  item: { price: number; listing_type?: string | null; category?: string; listing_details?: { kind?: string; price_unit?: string } | null },
  t: (key: string) => string,
): string {
  const d = item.listing_details
  const unit = d?.kind === item.category && ((d?.kind === 'housing' && ['month', 'week', 'total'].includes(d.price_unit || '')) || (d?.kind === 'rideshare' && d.price_unit === 'person')) ? d.price_unit : ''
  const suffix = item.price > 0 && unit ? t('listingDetails.suffix.' + unit) : ''
  if (item.listing_type === 'wanted') {
    return item.price > 0 ? `${t('home.budget')} ${formatPrice(item.price, '')}${suffix}` : t('home.openBudget')
  }
  return formatPrice(item.price, t('home.free')) + suffix
}

export async function shareListing(
  data: { title: string; text: string; url: string },
  t: (key: string) => string,
  copiedKey = 'detail.shareCopied',
): Promise<void> {
  // #ifdef H5
  if (navigator.share) {
    try {
      await navigator.share(data)
      return
    } catch (error: any) {
      if (error?.name === 'AbortError') return
    }
  }
  // #endif
  uni.setClipboardData({
    data: `${data.text}\n${data.url}`,
    showToast: false,
    success: () => uni.showToast({ title: t(copiedKey), icon: 'none' }),
    fail: () => uni.showToast({ title: t('error.actionFailed'), icon: 'none' }),
  })
}

/*
 * Client-side image compression — storage budget mitigation.
 *
 * At projected UIUC adoption (~5000 students × ~10 photos/month) raw
 * 4K phone photos at 3-5 MB each would exhaust Supabase free tier
 * 1 GB Storage cap inside the first year. Compressing to a 1080-px
 * long edge at JPEG quality 82 brings a typical 4032×3024 phone
 * shot down to ≈ 500 KB while preserving display quality at every
 * card/cell size we render (the largest is 750 rpx ≈ ~360 px on
 * desktop, ~280 px on phones, both well below 1080).
 *
 * Long edge (vs width) matters for portrait phone shots — the camera
 * stores them at 3024×4032 and the previous "compare against width"
 * gate ran the resize on the wrong axis, sometimes downscaling
 * landscape wide shots while leaving 4 K portraits untouched.
 *
 * H5 path: createImageBitmap(blob, { imageOrientation: 'from-image' })
 * is the canonical way to apply EXIF orientation BEFORE the canvas
 * draw — without it, photos taken in portrait mode land sideways
 * because the camera writes a "rotate 90°" EXIF tag instead of
 * baking the rotation into the pixels. The option ships in Chrome
 * 79+ / Firefox 77+ / Safari 14.1+, which covers ~99 % of our
 * student user base. On older Safari it silently no-ops
 * (orientation may render wrong, but the upload still succeeds —
 * graceful degradation).
 *
 * mp-weixin path: uni.compressImage's compressedWidth /
 * compressedHeight params (basic library 2.10.0+) handle the resize
 * server-side on the WeChat runtime, no canvas dance required. EXIF
 * is applied automatically by the WeChat JPEG decoder.
 *
 * Skip-if-already-small: if the long edge is already ≤ maxLongEdge
 * we return the source unchanged to avoid a re-encode that would
 * only chip away at quality without saving meaningful bytes.
 *
 * HEIC handling (batch 3b-β, 2026-04-30):
 * iPhone's default camera format is HEIC. Chrome and Firefox cannot
 * decode HEIC via createImageBitmap — the call throws InvalidStateError.
 * Before this fix, that exception was caught and the original HEIC
 * blob URL was returned silently; the upload then stored the HEIC
 * bytes in Supabase mislabeled as image/jpeg, producing listings with
 * unrenderable images on every browser except Safari 17+ and native
 * iOS/macOS preview. The new flow: detect HEIC by mime + magic-bytes
 * before createImageBitmap and use the browser's native decoder when it
 * is available. Native-decoded HEIC is always re-encoded to JPEG through
 * canvas before upload, including images that are already below the resize
 * threshold. Browsers without native HEIC support HARD-fail (throw) so the
 * caller surfaces an explicit "image format not supported" toast instead
 * of producing a broken listing or shipping a separate decoder.
 */

/*
 * Backwards-compat overloads. Existing positional calls
 *   compressImage(src)               · compressImage(src, 1600)
 *   compressImage(src, 1080, 0.82)
 * keep working unchanged. New options-form
 *   compressImage(src, { entryPoint: 'publish' })
 * threads an optional entryPoint tag through to Sentry breadcrumbs
 * for triage ("which user surface produced this HEIC failure?").
 */
export interface CompressOptions {
  maxLongEdge?: number
  quality?: number
  /*
   * Free-form tag attached to image.heic Sentry breadcrumbs. Convention:
   * one of 'publish' | 'plaza' | 'chat' | 'profile' | 'onboarding'.
   * Optional; absent value yields entry_point: undefined in the
   * breadcrumb data, which Sentry renders as the literal string.
   */
  entryPoint?: string
}

/*
 * The long edge every uploaded image is resized to. Exported because the
 * dimensions we persist have to describe the resized object that ends up in
 * storage, not the camera original that produced it.
 */
export const IMAGE_MAX_LONG_EDGE = 1080

export function compressImage(src: string): Promise<string>
export function compressImage(src: string, maxLongEdge: number, quality?: number): Promise<string>
export function compressImage(src: string, options: CompressOptions): Promise<string>
export function compressImage(
  src: string,
  arg2?: number | CompressOptions,
  arg3?: number,
): Promise<string> {
  let maxLongEdge = IMAGE_MAX_LONG_EDGE
  let quality = 0.82
  let entryPoint: string | undefined

  if (typeof arg2 === 'object' && arg2 !== null) {
    if (typeof arg2.maxLongEdge === 'number') maxLongEdge = arg2.maxLongEdge
    if (typeof arg2.quality === 'number') quality = arg2.quality
    entryPoint = arg2.entryPoint
  } else {
    if (typeof arg2 === 'number') maxLongEdge = arg2
    if (typeof arg3 === 'number') quality = arg3
  }

  return new Promise((resolve, reject) => {
    // #ifdef H5
    /*
     * H5: hand HEIC errors UP to the caller (reject), but keep the
     * legacy "return src on non-HEIC failure" contract for everything
     * else (fetch fail, OOM on large JPEG, etc.). compressH5 throws
     * only HeicConversionError; all other paths still return src.
     */
    void compressH5(src, maxLongEdge, quality, entryPoint).then(resolve, reject)
    // #endif

    // #ifndef H5
    /*
     * mp-weixin: HEIC is decoded natively by the WeChat runtime on iOS;
     * Android WeChat support is verified empirically. No HEIC-specific
     * code path here. Keep the silent-fallback contract so any future
     * uni.compressImage failure produces the original src unchanged.
     */
    void compressMP(src, maxLongEdge, quality).then(resolve, () => resolve(src))
    // #endif
  })
}

// #ifdef H5
/*
 * HEIC support helpers. All H5-only — uni-app conditional compilation
 * strips this entire block from the mp-weixin / mp-alipay / etc. builds.
 */

/*
 * Marker error for HEIC conversion failures. We propagate this to the
 * caller (publish/plaza/chat/profile/onboarding) so it can show a
 * specific 'heic.unsupported' toast instead of generic 'upload failed'.
 *
 * NOT exported as a class (instanceof checks fail across module
 * boundaries with bundler-side class identity). Callers check the
 * heic discriminator field instead: `if (err?.heic === true) …`.
 */
function makeHeicError(
  message: string,
  cause?: unknown,
): Error & { heic: true; heicCause?: unknown } {
  const e = new Error(message) as Error & { heic: true; heicCause?: unknown }
  e.heic = true
  e.name = 'HeicConversionError'
  if (cause !== undefined) e.heicCause = cause
  return e
}

/*
 * Detect HEIC by mime type + ISO BMFF magic-bytes. Cheap (reads only
 * the first 12 bytes of the blob) and runs before native decoding so
 * unsupported browsers fail explicitly. JPEG/PNG flows pay only this
 * small header check.
 *
 * MIME-type check first (fast path; works when uni.chooseImage's blob
 * is well-typed). Magic-bytes fallback for blobs with empty .type
 * (sometimes happens with createObjectURL + fetch on Chrome).
 *
 * HEIC/HEIF brand codes from ISO/IEC 23008-12 + 14496-12:
 *   heic  — HEVC single image
 *   heix  — HEVC single image, 10-bit
 *   hevc  — HEVC image sequence
 *   hevx  — HEVC image sequence, 10-bit
 *   mif1  — image format compatibility (covers most iOS HEIC files)
 *   msf1  — image sequence format
 */
async function looksLikeHeic(blob: Blob): Promise<boolean> {
  const t = (blob.type || '').toLowerCase()
  if (t === 'image/heic' || t === 'image/heif' || t === 'image/heic-sequence' || t === 'image/heif-sequence') {
    return true
  }
  try {
    const head = blob.slice(0, 12)
    const buf = await head.arrayBuffer()
    const view = new Uint8Array(buf)
    // 'ftyp' at offset 4 → 0x66 0x74 0x79 0x70
    if (view.length >= 12 && view[4] === 0x66 && view[5] === 0x74 && view[6] === 0x79 && view[7] === 0x70) {
      const brand = String.fromCharCode(view[8], view[9], view[10], view[11]).toLowerCase()
      if (brand === 'heic' || brand === 'heix' || brand === 'hevc' || brand === 'hevx' || brand === 'mif1' || brand === 'msf1') {
        return true
      }
    }
  } catch {
    /* fall through to false */
  }
  return false
}

/*
 * Browser native-decoder failures can surface as DOMException, ErrorEvent,
 * plain Error, or engine-specific values. Normalize them to a bounded string
 * for breadcrumb data and the marker error cause.
 */
function errorToShortString(err: unknown): string {
  if (err === undefined || err === null) return 'unknown'
  if (err instanceof Error) return err.message || err.name || 'Error'
  if (typeof err === 'string') return err || 'unknown'
  if (err && typeof err === 'object') {
    const e = err as { message?: unknown; name?: unknown; type?: unknown }
    if (typeof e.message === 'string' && e.message) return e.message
    if (typeof e.name === 'string' && e.name) return e.name
    if (typeof e.type === 'string' && e.type) return e.type
  }
  try {
    const s = String(err)
    return s && s !== '[object Object]' && s !== 'undefined' && s !== 'null' ? s : 'unknown'
  } catch {
    return 'unknown'
  }
}

async function compressH5(
  src: string,
  maxLongEdge: number,
  quality: number,
  entryPoint?: string,
): Promise<string> {
  let origBlob: Blob
  try {
    const resp = await fetch(src)
    origBlob = await resp.blob()
  } catch {
    return src
  }

  /*
   * HEIC detection runs BEFORE createImageBitmap so browsers without a
   * native decoder reject through the explicit HEIC marker path instead
   * of silently uploading the original bytes under the wrong content type.
   */
  let heicInput = false
  try {
    heicInput = await looksLikeHeic(origBlob)
  } catch {
    /* detection error → treat as non-HEIC and fall through */
  }

  let bitmap: ImageBitmap | null = null

  if (heicInput) {
    addBreadcrumb({
      category: 'image.heic',
      level: 'info',
      message: 'heic detected',
      data: {
        size_before_bytes: origBlob.size,
        mime_in: origBlob.type || 'unknown',
        entry_point: entryPoint,
      },
    })

    /*
     * Safari and other engines with native HEIC support decode here. Engines
     * without support throw (commonly InvalidStateError); that must remain a
     * hard failure so original HEIC bytes never enter public Storage.
     */
    try {
      bitmap = await createImageBitmap(origBlob, { imageOrientation: 'from-image' as 'none' })
      addBreadcrumb({
        category: 'image.heic',
        level: 'info',
        message: 'heic native-decoded',
        data: { size_before_bytes: origBlob.size, entry_point: entryPoint },
      })
    } catch (nativeErr) {
      const causeMsg = errorToShortString(nativeErr)
      addBreadcrumb({
        category: 'image.heic',
        level: 'warning',
        message: 'heic native decode unsupported',
        data: {
          size_before_bytes: origBlob.size,
          mime_in: origBlob.type || 'unknown',
          err_msg_truncated: causeMsg.slice(0, 80),
          entry_point: entryPoint,
        },
      })
      throw makeHeicError(`native HEIC decode unsupported: ${causeMsg}`, nativeErr)
    }
  }

  /*
   * Skip recreating the bitmap if native HEIC decoding already produced one.
   * Non-HEIC paths retain the legacy best-effort compression contract.
   */
  if (!bitmap) {
    try {
      bitmap = await createImageBitmap(origBlob, { imageOrientation: 'from-image' as 'none' })
    } catch {
      return src
    }
  }

  const origW = bitmap.width
  const origH = bitmap.height
  const longEdge = Math.max(origW, origH)

  if (!heicInput && longEdge <= maxLongEdge) {
    bitmap.close?.()
    return src
  }

  // Native-decoded HEIC is always drawn to JPEG, even when already small.
  const ratio = longEdge > maxLongEdge ? maxLongEdge / longEdge : 1
  const targetW = Math.round(origW * ratio)
  const targetH = Math.round(origH * ratio)
  const canvas = document.createElement('canvas')
  canvas.width = targetW
  canvas.height = targetH
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    bitmap.close?.()
    if (heicInput) throw makeHeicError('native HEIC canvas conversion unavailable')
    return src
  }
  try {
    ctx.drawImage(bitmap, 0, 0, targetW, targetH)
  } catch (drawErr) {
    bitmap.close?.()
    if (heicInput) throw makeHeicError('native HEIC canvas draw failed', drawErr)
    return src
  }
  bitmap.close?.()

  let dataUrl: string
  try {
    dataUrl = canvas.toDataURL('image/jpeg', quality)
  } catch (encodeErr) {
    if (heicInput) throw makeHeicError('native HEIC JPEG encoding failed', encodeErr)
    return src
  }
  if (heicInput && !dataUrl.startsWith('data:image/jpeg')) {
    throw makeHeicError('native HEIC JPEG encoding returned invalid output')
  }
  if (heicInput) {
    addBreadcrumb({
      category: 'image.heic',
      level: 'info',
      message: 'heic native-encoded',
      data: {
        size_before_bytes: origBlob.size,
        width_out: targetW,
        height_out: targetH,
        entry_point: entryPoint,
      },
    })
  }
  // toDataURL returns base64; actual byte size ≈ length × 0.75
  return dataUrl
}
// #endif

// #ifndef H5
function compressMP(src: string, maxLongEdge: number, quality: number): Promise<string> {
  return new Promise((resolve) => {
    /*
     * Measure first so we can pass compressedWidth/compressedHeight
     * (uni.compressImage on mp-weixin since basic library 2.10.0).
     * If the runtime is older or getImageInfo fails we fall back to
     * uni.compressImage without target dims — still gets us the
     * quality re-encode even if it doesn't downscale.
     */
    uni.getImageInfo({
      src,
      success: (info) => {
        const w = info.width || 0
        const h = info.height || 0
        const longEdge = Math.max(w, h)
        if (longEdge > 0 && longEdge <= maxLongEdge) {
          resolve(src)
          return
        }

        const opts: UniApp.CompressImageOptions = {
          src,
          quality: Math.round(quality * 100),
          success: (res) => {
            resolve(res.tempFilePath)
          },
          fail: () => {
            resolve(src)
          },
        }
        if (longEdge > 0) {
          const ratio = maxLongEdge / longEdge
          ;(opts as UniApp.CompressImageOptions & { compressedWidth?: number; compressedHeight?: number }).compressedWidth = Math.round(w * ratio)
          ;(opts as UniApp.CompressImageOptions & { compressedWidth?: number; compressedHeight?: number }).compressedHeight = Math.round(h * ratio)
        }
        uni.compressImage(opts)
      },
      fail: () => {
        uni.compressImage({
          src,
          quality: Math.round(quality * 100),
          success: (res) => resolve(res.tempFilePath),
          fail: () => resolve(src),
        })
      },
    })
  })
}
// #endif

/*
 * Read the natural pixel dimensions of any image source we can reach
 * (temp file path from uni.chooseImage, a blob:/data: URL on H5, an
 * http(s) URL, or a Supabase storage URL).
 *
 * Returns { w: 0, h: 0 } on failure so callers can write the result
 * straight into image_dimensions[] without worrying about exceptions.
 * We use this at publish time to save dimensions alongside each uploaded
 * URL — paired with the jsonb column from migration 014 it means cards
 * can size correctly on first paint (no CLS) instead of waiting for
 * each <image> to fire @load.
 */
export function getImageDimensions(src: string): Promise<{ w: number; h: number }> {
  return new Promise((resolve) => {
    if (!src) return resolve({ w: 0, h: 0 })
    // #ifdef H5
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      const dims = { w: img.naturalWidth || 0, h: img.naturalHeight || 0 }
      resolve(dims)
    }
    img.onerror = () => {
      resolve({ w: 0, h: 0 })
    }
    img.src = src
    // #endif

    // #ifndef H5
    uni.getImageInfo({
      src,
      success: (res) => {
        const dims = { w: res.width || 0, h: res.height || 0 }
        resolve(dims)
      },
      fail: () => {
        resolve({ w: 0, h: 0 })
      },
    })
    // #endif
  })
}

/*
 * Scale a measured natural size down to the object we actually upload.
 *
 * compressImage() resizes the long edge to IMAGE_MAX_LONG_EDGE before the
 * bytes leave the device, so the camera's own numbers describe a file that
 * never reaches storage. A recent iPhone shoots 24 MP by default and the
 * write guard rejects anything past 24 000 000 pixels, which turned "publish
 * a photo you just took" into a generic failure. Only the ratio is ever read
 * back (dimsToAspectStyle), and scaling preserves it.
 *
 * { w: 0, h: 0 } is the explicit "unknown" slot and passes through unchanged.
 */
export function storedImageDimensions(
  dims: { w: number; h: number },
  maxLongEdge = IMAGE_MAX_LONG_EDGE,
): { w: number; h: number } {
  const w = Math.floor(dims?.w || 0)
  const h = Math.floor(dims?.h || 0)
  if (w < 1 || h < 1) return { w: 0, h: 0 }
  const longEdge = Math.max(w, h)
  if (longEdge <= maxLongEdge) return { w, h }
  const scale = maxLongEdge / longEdge
  return {
    w: Math.max(1, Math.round(w * scale)),
    h: Math.max(1, Math.round(h * scale)),
  }
}

/*
 * Detect image MIME type by reading the first 12 bytes of the blob
 * and matching against well-known magic-byte signatures.
 *
 * Why we don't trust blob.type alone:
 *   · uni.chooseImage / file picker on some Android browsers strips
 *     the MIME metadata, leaving blob.type as the empty string
 *   · HEIC blobs sometimes arrive with empty .type because Chrome
 *     and Firefox don't recognize the format natively
 *   · A few mobile browsers report wrong MIME for camera output
 *
 * Without this check, the previous fallback chain
 *   blob.type || 'image/jpeg'
 * silently mislabels PNG / GIF / WEBP / HEIC bytes as image/jpeg
 * in Supabase Storage. Modern browsers tolerate the mismatch via
 * magic-byte sniffing on render, so the bug is invisible in the
 * UI today — but strict CDNs key cache entries on Content-Type and
 * would misroute non-JPEG bytes labeled image/jpeg, and any future
 * MIME-enforcing infrastructure would expose the bug as broken
 * images. Setting it correctly at upload time costs ~12-byte read.
 *
 * Magic-byte signatures from RFC and MDN:
 *   PNG    89 50 4E 47 0D 0A 1A 0A
 *   GIF    47 49 46 38 (37|39) 61              ('GIF87a' or 'GIF89a')
 *   JPEG   FF D8 FF
 *   WEBP   52 49 46 46 ?? ?? ?? ?? 57 45 42 50  (RIFF header + 'WEBP' at 8)
 *   HEIC   ?? ?? ?? ?? 66 74 79 70              (ISO BMFF 'ftyp' at 4)
 *
 * The 'ftyp' check for HEIC is brand-agnostic — true HEIC files have
 * brand codes like heic / heix / mif1 (see looksLikeHeic for the
 * strict check), and MP4 / MOV also use ftyp. False positives are
 * extremely unlikely on the upload pipeline because the caller has
 * already filtered to image picks via uni.chooseImage; the looser
 * check here is sufficient for Content-Type labeling.
 *
 * Fast-path: trust blob.type when it's a known good value, skipping
 * the bytes read entirely. Slow-path falls through to magic-byte
 * detection. Final fallback is blob.type or 'application/octet-stream'.
 */
export async function detectImageMimeType(blob: Blob): Promise<string> {
  const declared = blob.type
  if (
    declared === 'image/png' ||
    declared === 'image/gif' ||
    declared === 'image/jpeg' ||
    declared === 'image/webp' ||
    declared === 'image/heic' ||
    declared === 'image/heif'
  ) {
    return declared
  }
  try {
    const head = new Uint8Array(await blob.slice(0, 12).arrayBuffer())
    if (head.length >= 8 &&
        head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4E && head[3] === 0x47 &&
        head[4] === 0x0D && head[5] === 0x0A && head[6] === 0x1A && head[7] === 0x0A) {
      return 'image/png'
    }
    if (head.length >= 6 &&
        head[0] === 0x47 && head[1] === 0x49 && head[2] === 0x46 && head[3] === 0x38 &&
        (head[4] === 0x37 || head[4] === 0x39) && head[5] === 0x61) {
      return 'image/gif'
    }
    if (head.length >= 3 &&
        head[0] === 0xFF && head[1] === 0xD8 && head[2] === 0xFF) {
      return 'image/jpeg'
    }
    if (head.length >= 12 &&
        head[0] === 0x52 && head[1] === 0x49 && head[2] === 0x46 && head[3] === 0x46 &&
        head[8] === 0x57 && head[9] === 0x45 && head[10] === 0x42 && head[11] === 0x50) {
      return 'image/webp'
    }
    if (head.length >= 8 &&
        head[4] === 0x66 && head[5] === 0x74 && head[6] === 0x79 && head[7] === 0x70) {
      return 'image/heic'
    }
  } catch {
    /* fall through to declared / octet-stream */
  }
  return declared || 'application/octet-stream'
}

/*
 * Password policy (QA #1). Must mirror the Supabase dashboard Auth policy
 * (min 8 · lower + upper + digit) so the form never promises less than the
 * server enforces and the user is told exactly which rule fails — instead of
 * the raw English gotrue "weak_password" error. Keys map to login.pwRule.*.
 */
export type PasswordRuleKey = 'length' | 'lower' | 'upper' | 'digit'
export function passwordRules(pw: string): { key: PasswordRuleKey; ok: boolean }[] {
  return [
    { key: 'length', ok: pw.length >= 8 },
    { key: 'lower', ok: /[a-z]/.test(pw) },
    { key: 'upper', ok: /[A-Z]/.test(pw) },
    { key: 'digit', ok: /\d/.test(pw) },
  ]
}
export function passwordValid(pw: string): boolean {
  return passwordRules(pw).every((r) => r.ok)
}

/*
 * WeChat sign-in provisions `wx_<openid>@wechat.placeholder` so Auth has an
 * email column to key on. Nobody can open that mailbox. The server already
 * refuses to send digests or meetup mail there; the client has to make the
 * same distinction, because an account-recovery entry that mails a code to an
 * unreachable address looks like it worked and strands the user.
 */
export function isPlaceholderEmail(email: string | null | undefined): boolean {
  return typeof email === "string"
    && email.toLowerCase().endsWith("@wechat.placeholder")
}
