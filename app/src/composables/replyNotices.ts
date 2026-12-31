import { useSupabase } from './useSupabase'
import { captureException } from '../utils/sentry'
import {
  notificationBodyKey,
  notificationDestination,
  notificationPostTarget,
  type Notification,
} from '../api/notifications'

/*
 * P3.3 (SPEC 6.8): how the notifications list shows replies. Only that page
 * imports this module, which keeps it out of the Mini Program main package.
 */

/** One line of the list: usually one notice, sometimes several merged into one. */
export interface NotificationLine {
  /** The newest notice in the line; the line shows its type, headline and time. */
  head: Notification
  /** Every notice the line stands for, newest first. */
  rows: Notification[]
}

/*
 * New replies in a watched topic are one line per topic with a count, not one
 * line per reply. Unread ones and read ones are merged separately, so reading
 * a line does not scatter it into its rows. Every other notice is its own
 * line. `rows` arrive newest first, as the list is loaded.
 */
export function notificationLines(rows: readonly Notification[]): NotificationLine[] {
  const lines: NotificationLine[] = []
  const merged = new Map<string, NotificationLine>()
  for (const row of rows) {
    const { key, target } = notificationBodyKey(row.body)
    const slot = key === 'followed_post_reply' && target ? `${target}|${row.is_read}` : ''
    const line = slot ? merged.get(slot) : undefined
    if (line) {
      line.rows.push(row)
      continue
    }
    const created = { head: row, rows: [row] }
    if (slot) merged.set(slot, created)
    lines.push(created)
  }
  return lines
}

/** Where a line leads: an unread line opens at its earliest reply, a read one at its latest. */
export function notificationLineDestination(line: NotificationLine) {
  return notificationDestination(line.head.is_read ? line.head : line.rows[line.rows.length - 1])
}

/** The first 20 characters of a topic's title, or of its first line when an update has no title. */
export function notificationTopicTitle(topic: { title?: string | null; content?: string | null }): string {
  const text = (topic.title || '').trim() || (topic.content || '').trim().split('\n')[0]
  return Array.from(text).slice(0, 20).join('')
}

/** What a reply notice says beyond its own row. */
export interface ReplyNoticeContext {
  /** Topic id to shortened title. A topic that can no longer be read has no entry. */
  titles: Map<string, string>
  /** replyNoticeKey to the nickname of whoever wrote that reply. */
  names: Map<string, string>
  /** replyNoticeKey to the id of whoever wrote that reply. */
  authors: Map<string, string>
  /** Every topic id that was looked up, readable or not. */
  checked: Set<string>
  /** Every reply (replyNoticeKey) whose author was looked up, named or not. */
  askedReplies: Set<string>
  /** The id of every notice whose topic had been looked up when the notice was seen. */
  notices: Set<string>
}

/** A reply is identified by its topic and the instant it was written. */
export function replyNoticeKey(postId: string, createdAt: string): string {
  return `${postId}|${Date.parse(createdAt)}`
}

/*
 * The list holds every unread notice, so it can name hundreds of topics. A thousand ids in one
 * filter is a request line of some 40 kB, which a gateway refuses, and then no line would have a
 * title. A request carries no more ids than a list of one page ever did.
 */
const LOOKUP_PAGE = 50

function lookupPages<T>(values: readonly T[]): T[][] {
  const pages: T[][] = []
  for (let start = 0; start < values.length; start += LOOKUP_PAGE) pages.push(values.slice(start, start + LOOKUP_PAGE))
  return pages
}

/**
 * Titles for every notice that opens a topic, and names for replies to a reply: one request each per page of ids.
 * Given an earlier lookup, only the topics and replies it did not look up are asked for, and the answer is a copy
 * of that lookup with them added. A notice the earlier lookup did not see asks about its topic again: the topic
 * may have been renamed or deleted since, and the new answer replaces the old one.
 */
export async function fetchReplyNoticeContext(
  rows: readonly Notification[],
  known: ReplyNoticeContext | null = null,
): Promise<ReplyNoticeContext> {
  const context: ReplyNoticeContext = {
    titles: new Map(known?.titles),
    names: new Map(known?.names),
    authors: new Map(known?.authors),
    checked: new Set(known?.checked),
    askedReplies: new Set(known?.askedReplies),
    notices: new Set(known?.notices),
  }
  const topics = new Set<string>()
  const replies = new Map<string, { post: string; at: string }>()
  for (const row of rows) {
    const post = notificationPostTarget(row)
    if (!post) continue
    if (!context.checked.has(post) || !context.notices.has(row.id)) topics.add(post)
    const reply = replyNoticeKey(post, row.created_at)
    if (notificationBodyKey(row.body).key === 'comment_reply' && !context.askedReplies.has(reply)) {
      replies.set(reply, { post, at: row.created_at })
    }
  }
  if (!topics.size && !replies.size) return context

  const { supabase } = useSupabase()
  const replyPages = lookupPages([...replies.values()])
  const [topicPages, authorPages] = await Promise.all([
    // Row security returns only the topics this member can still read.
    Promise.all(lookupPages([...topics]).map(ids => (
      supabase.from('posts').select('id, title, content').in('id', ids)
    ))),
    Promise.all(replyPages.map(page => (
      supabase
        .from('post_comments')
        .select('post_id, created_at, user_id, profile:profiles!post_comments_user_id_fkey(nickname)')
        .in('post_id', [...new Set(page.map(reply => reply.post))])
        .in('created_at', [...new Set(page.map(reply => reply.at))])
    ))),
  ])
  // A topic asked about again has only the title this answer gives it.
  for (const topic of topics) context.titles.delete(topic)
  for (const page of topicPages) {
    // One page that cannot be read fails the lookup: a topic nobody could ask about is not a topic that is gone.
    if (page.error) throw page.error
    for (const topic of page.data || []) context.titles.set(topic.id, notificationTopicTitle(topic))
  }
  for (const topic of topics) context.checked.add(topic)
  for (const row of rows) {
    if (notificationPostTarget(row)) context.notices.add(row.id)
  }
  authorPages.forEach((page, index) => {
    // A name that cannot be read costs the line its name and nothing else, and is asked for again next time.
    if (page.error) return
    for (const reply of replyPages[index]) context.askedReplies.add(replyNoticeKey(reply.post, reply.at))
    for (const reply of page.data || []) {
      const key = replyNoticeKey(reply.post_id, reply.created_at)
      context.authors.set(key, reply.user_id)
      const name = (reply.profile as { nickname?: string | null } | null)?.nickname
      if (name) context.names.set(key, name)
    }
  })
  return context
}

/**
 * The same lookup for the list, which goes on without it: a failure is reported and answered with
 * null, so the lines keep their plain wording and each one asks again when it is tapped.
 */
export async function loadReplyNoticeContext(
  rows: readonly Notification[],
  known: ReplyNoticeContext | null = null,
): Promise<ReplyNoticeContext | null> {
  try {
    return await fetchReplyNoticeContext(rows, known)
  } catch (error) {
    captureException(error, { tags: { source: 'notifications.reply_context' } })
    return null
  }
}

/**
 * SPEC 6.8: whether the topic a line opens can no longer be read. What the list already looked up
 * is used as it is; a topic it has no answer for is looked up now. null means it still could not be
 * found out, which is neither "gone" nor "there": the topic's own page says which.
 */
export async function noticeTargetGone(line: NotificationLine, context: ReplyNoticeContext | null): Promise<boolean | null> {
  const target = notificationPostTarget(line.head)
  if (!target) return false
  const known = context?.checked.has(target) ? context : await loadReplyNoticeContext(line.rows)
  return known ? !known.titles.has(target) : null
}
