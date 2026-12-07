/*
 * P4.9: what the console's events tab shows and offers for a row. A button is
 * offered only where the database would accept the action, so an administrator
 * is not sent into a refusal; the rules are the ones the three event actions
 * apply (ENGINEERING 9.7).
 */
import { eventTimeParts, formatEventPreviousTime } from './eventTime'

type Language = 'zh' | 'en'
export type EventConsoleAction = 'create_event_discussion' | 'hide_event' | 'unhide_event'
/** The fields of a row of the events list that the decisions below read. */
export interface EventConsoleRow {
  source_type: 'caaci' | 'partner' | 'campus' | 'member'
  title: string | null
  title_en: string | null
  organizer_name: string | null
  starts_at: string
  availability: 'visible' | 'unavailable' | 'hidden'
  hidden_reason: 'admin' | 'post_removed' | null
  duplicate_of: string | null
  discussion_post_id: string | null
  partner: { name_zh: string; name_en: string; status: string } | null
  topic: { title: string | null; status: string } | null
}

/**
 * The title a row is named by, or '' when it has none. A member's event is
 * titled by its topic. An organization's takes its own title, the English one
 * when that is blank, as one line: the title create_event_discussion would
 * give the topic.
 */
export function eventConsoleTitle(row: EventConsoleRow): string {
  if (row.source_type === 'member') return (row.topic?.title || '').trim()
  const own = (row.title || '').replace(/^ +| +$/g, '') ? row.title : row.title_en
  return (own || '').replace(/\s+/g, ' ').trim()
}

/** Who the row names as its organizer, in the language of the console. */
export function eventConsoleOrganizer(row: EventConsoleRow, lang: Language): string {
  const partner = row.partner
  if (partner) return (lang === 'zh' ? partner.name_zh || partner.name_en : partner.name_en || partner.name_zh) || ''
  return row.organizer_name || ''
}

/**
 * A time as the console words it, with its year in Chinese as in English. The console lists every event, newest
 * start first, with no limit on how far back or ahead, so the same day of two different years can stand on one
 * screen; the Chinese text of formatEventPreviousTime leaves the year out. The year is the one in Champaign, like
 * the rest. A campus row's checks and its imported preview are worded the same way (D-62).
 */
export function eventConsoleTime(value: string, lang: Language): string {
  const when = formatEventPreviousTime(value, lang)
  return lang === 'zh' ? `${eventTimeParts(value).year}年${when}` : when
}

/**
 * The line under a row's title: its source, its organizer and when it starts. A part the row does not have is
 * left out with its separator. The start is in Champaign time whatever the administrator's device is set to,
 * and says so (SPEC 6.7.8).
 */
export function eventConsoleMeta(row: EventConsoleRow, lang: Language, source: string): string {
  return [source, eventConsoleOrganizer(row, lang), eventConsoleTime(row.starts_at, lang)].filter(Boolean).join(' · ')
}

/** The buttons of a row, in the order they are shown. `owner` is whether the administrator may open discussions. */
export function eventConsoleActions(row: EventConsoleRow, owner: boolean): EventConsoleAction[] {
  // Only a takedown by an administrator is undone here; an event hidden with its topic comes back with the topic.
  if (row.availability === 'hidden') return row.hidden_reason === 'admin' ? ['unhide_event'] : []
  // What its source withdrew is not shown to readers, so there is nothing here to take down.
  if (row.availability === 'unavailable') return []
  const actions: EventConsoleAction[] = []
  // One discussion topic per organization's event; a member's event has its own. The action is refused for a
  // duplicate, for a partner that is not active and for a row with no title to give the topic.
  if (owner && row.source_type !== 'member' && !row.discussion_post_id && !row.duplicate_of
    && (!row.partner || row.partner.status === 'active') && eventConsoleTitle(row)) actions.push('create_event_discussion')
  actions.push('hide_event')
  return actions
}

/** D-62: a campus row may be refreshed until it ends, hidden or not, as begin_campus_event_refresh allows. */
export function eventConsoleCanRefresh(row: Pick<EventConsoleRow, 'source_type' | 'starts_at'> & { ends_at: string | null }, now: number): boolean {
  return row.source_type === 'campus' && Date.parse(row.ends_at ?? row.starts_at) >= now
}

/** D-62: the moderator checks a campus row on the page its own list links to (?eventId=), never the stored path form. */
export function eventConsoleCampusLink(row: { source_type: string; source_key: string | null }): string | null {
  const match = row.source_type === 'campus' && row.source_key ? /^([0-9]{1,6})\/([0-9]{1,12})$/.exec(row.source_key) : null
  return match ? `https://calendars.illinois.edu/detail/${match[1]}?eventId=${match[2]}` : null
}

/** D-62: a refresh was refused (m7 keeps last_seen_at), so the shown details are older than the last check. */
export function eventConsoleCampusStale(row: { source_type: string; last_checked_at: string | null; last_seen_at: string | null; missing_since: string | null }): boolean {
  return row.source_type === 'campus' && row.missing_since === null && row.last_checked_at !== null && row.last_seen_at !== null
    && Date.parse(row.last_checked_at) > Date.parse(row.last_seen_at)
}
