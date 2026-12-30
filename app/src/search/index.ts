/*
 * The search of the community and of the market in the browser. The pages load this file with the first search, so
 * nobody else pays for the lists in it; the mini-program does not have it.
 */
import { captureException, recordSearch } from '../utils/sentry'
import { orderRows, type RowText } from './order'
import { readQuery, secondTry, unique } from './query'
import { anyTerm, forumTerms, looseForumTerms, looseMarketTerms, marketPairs, marketTerms, nickname, twoPieces, typedText } from './terms'

/** The pages of a search by their number, 0 first. After a page with `more` another one may follow, however short it is. */
export type Pages<T> = (page: number, size: number) => Promise<{ rows: T[]; more: boolean }>
type Row = { id: string }

const lines = (...texts: unknown[]) => texts.filter(Boolean).join('\n')
/** Lets every row through once. */
function firstTime<T extends Row>() {
  const given = new Set<string>()
  return (rows: T[]) => rows.filter(row => !given.has(row.id) && given.add(row.id))
}
/** How long a call may take that can only add to what has come. */
const MORE_TIMEOUT_MS = 3000
/** A call that can only add. Null where it fails or takes its time: the reader gets what came without it. */
function added<T>(call: Promise<T[]>, source: string): Promise<T[] | null> {
  let timer: ReturnType<typeof setTimeout>
  const enough = new Promise<null>((resolve) => { timer = setTimeout(resolve, MORE_TIMEOUT_MS, null) })
  return Promise.race([call, enough]).catch((error) => {
    // A refusal has a code, a connection that is down has none.
    if (error?.code) captureException(error, { tags: { source }, level: 'warning' })
    return null
  }).finally(() => clearTimeout(timer))
}
/**
 * What the search function gives for the query as the page sent it before there was this file, from its first row on.
 * It follows the rows found here, so that nothing it finds is ever missing; a row that has come is not given again.
 * Only a short answer of it ends a search.
 */
function today<T extends Row>(ask: (limit: number, offset: number) => Promise<T[]>, limit: number, fresh: (rows: T[]) => T[], source: string) {
  let offset = 0
  const rest = {
    over: false,
    /** The next rows. With `patient` they can only add, and null says that they have not come. */
    async next(patient: boolean): Promise<T[] | null> {
      const call = ask(limit, offset), rows = await (patient ? added(call, source) : call)
      if (!rows) return null
      offset += limit
      rest.over = rows.length < limit
      return fresh(rows)
    },
  }
  return rest
}

// ---- community -----------------------------------------------------------------------------------------------------
export interface CommunityReads<T> {
  /** Posts under everything the page filters by, in its order, that meet a condition for or=(). */
  read(condition: string, limit: number, offset: number): Promise<T[]>
  /** The same for posts by authors whose nickname matches an expression. */
  by(expression: string, limit: number): Promise<T[]>
  /** search_community_posts under the same filters, with the terms the page has always sent. */
  today(limit: number, offset: number): Promise<T[]>
}
/** Whole posts come back, so a call takes only so many. */
const FORUM_ROWS = 50

export function searchCommunity<T extends Row>(text: string, reads: CommunityReads<T>): Pages<T> {
  const query = readQuery(text), terms = forumTerms(query), any = terms.length ? anyTerm(query, terms) : '', author = nickname(query)
  const english = /[a-z]{2}/.test(query.text)
  const textOf = (post: any): RowText => ({
    title: post.title ?? '', body: lines(post.content, english && post.content_i18n?.en), name: post.profile?.nickname, pinned: post.is_pinned,
  })
  const startedAt = Date.now(), fresh = firstTime<T>(), ends: number[] = []
  let rows: T[] = [], calls = 0, offset = FORUM_ROWS, ended = !any, begun: Promise<void> | null = null
  const read = (condition: string, from = 0) => { calls++; return reads.read(condition, FORUM_ROWS, from) }
  const by = (expression: string) => { calls++; return reads.by(expression, FORUM_ROWS) }
  const rest = today<T>((limit, from) => { calls++; return reads.today(limit, from) }, FORUM_ROWS, fresh, 'plaza.search_more')
  // A row that is left out here has not come: the function may still give it.
  const ordered = (found: T[]) => fresh(orderRows(firstTime<T>()(found), query, textOf, true))

  /** Rows up to `wanted`: the older ones of one word, then what the function gives besides. */
  const fill = async (wanted: number, first: boolean) => {
    for (let tries = 0; rows.length < wanted && !ended; tries++) {
      // After a read that failed the function goes on alone.
      const more = await read(any, offset).catch((error) => { ended = true; throw error })
      offset += FORUM_ROWS
      ended = more.length < FORUM_ROWS || tries === 2
      rows.push(...ordered(more))
    }
    while (rows.length < wanted && !rest.over) {
      const more = await rest.next(first && rows.length > 0)
      if (!more) break
      rows.push(...more)
    }
  }
  const begin = async (size: number) => {
    if (any) {
      const [found, named] = await Promise.all([read(any), author ? by(author) : []])
      // A full answer has room for the newest rows only: ask for the ones that hold two pieces, for titles, and for
      // the text as it was typed.
      const full = found.length === FORUM_ROWS
      const further = full ? unique([twoPieces(query), anyTerm(query, terms, ['title']), typedText(query)]).filter(condition => condition && condition !== any) : []
      rows = ordered([...found, ...(await Promise.all(further.map(condition => read(condition)))).flat(), ...named])
      // One word goes on through the older rows. Of several, the best have come.
      ended = !full || query.pieces.length > 1
    }
    await fill(size, true)
    const again = rows.length ? null : secondTry(query)
    if (again) rows = fresh(orderRows(await read(anyTerm(again, looseForumTerms(again))), again, textOf, true))
    recordSearch('community', startedAt, rows.length, calls)
  }
  return async (page, size) => {
    await (begun ??= begin(size))
    const start = page ? ends[page - 1] ?? page * size : 0
    if (page) await fill(start + size, false)
    const given = rows.slice(start, start + size)
    ends[page] = start + given.length
    return { rows: given, more: !ended || !rest.over || rows.length > ends[page] }
  }
}

// ---- market --------------------------------------------------------------------------------------------------------
/** One call of the market's search function under everything the page filters by. */
export type AskMarket<T> = (terms: string[], limit: number, offset: number) => Promise<T[]>
/** The most rows the function gives at once. */
const MARKET_ROWS = 100

/** `sent`: the terms the page has always sent for this text. */
export function searchListings<T extends Row>(text: string, askMarket: AskMarket<T>, sent: string[]): Pages<T> {
  const query = readQuery(text), terms = marketTerms(query)
  // The function gives both languages of the description, not the plain one.
  const textOf = (item: any): RowText => ({
    title: lines(item.title, item.title_i18n?.zh, item.title_i18n?.en, item.listing_details?.origin, item.listing_details?.destination),
    body: lines(item.description_i18n?.zh, item.description_i18n?.en),
  })
  const startedAt = Date.now(), fresh = firstTime<T>(), ends: number[] = []
  let rows: T[] = [], calls = 0, offset = MARKET_ROWS, ended = !terms.length, begun: Promise<void> | null = null
  const ask = (asked: string[], limit = MARKET_ROWS, from = 0) => { calls++; return askMarket(asked, limit, from) }
  const more = (asked: string[]) => added(ask(asked), 'items.search_more')
  const rest = today<T>((limit, from) => ask(sent, limit, from), MARKET_ROWS, fresh, 'items.search_more')
  // Where the terms here hold every term of before, the pages of these terms are all the function has.
  rest.over = sent.every(term => terms.includes(term))

  const fill = async (wanted: number, size: number, first: boolean) => {
    while (rows.length < wanted && !ended) {
      const found = await ask(terms, size, offset)
      offset += size
      ended = found.length < size
      rows.push(...fresh(found))
    }
    while (rows.length < wanted && !rest.over) {
      const found = await rest.next(first && rows.length > 0)
      if (!found) break
      rows.push(...found)
    }
  }
  const begin = async (size: number) => {
    if (terms.length) {
      const found = await ask(terms)
      ended = found.length < MARKET_ROWS
      // A full answer has room for the best single words only: ask for rows with two of them.
      const pairs = ended ? [] : marketPairs(query)
      rows = orderRows(fresh([...found, ...(pairs.length ? await more(pairs) ?? [] : [])]), query, textOf, false)
    }
    await fill(size, size, true)
    const again = rows.length ? null : secondTry(query)
    if (again) rows = fresh(orderRows(await more(looseMarketTerms(again)) ?? [], again, textOf, true))
    recordSearch('market', startedAt, rows.length, calls)
  }
  return async (page, size) => {
    await (begun ??= begin(size))
    const start = page ? ends[page - 1] ?? page * size : 0
    if (page) await fill(start + size, size, false)
    const given = rows.slice(start, start + size)
    ends[page] = start + given.length
    return { rows: given, more: !ended || !rest.over || rows.length > ends[page] }
  }
}
