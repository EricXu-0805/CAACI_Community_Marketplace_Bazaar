/*
 * The search of the community and of the market in the browser. The pages load this file with the first search, so
 * nobody else pays for the lists in it; the mini-program does not have it.
 */
import { captureException, recordSearch } from '../utils/sentry'
import { orderRows, type RowText } from './order'
import { readQuery, secondTry } from './query'
import { anyTerm, forumTerms, looseForumTerms, looseMarketTerms, marketPairs, marketTerms, nickname, twoPieces } from './terms'

/** The pages of a search by their number, 0 first. A page shorter than `size` is the last one. */
export type Pages<T> = (page: number, size: number) => Promise<T[]>
type Row = { id: string }

const lines = (...texts: unknown[]) => texts.filter(Boolean).join('\n')
/** Lets every row through once. */
function firstTime<T extends Row>() {
  const given = new Set<string>()
  return (rows: T[]) => rows.filter(row => !given.has(row.id) && given.add(row.id))
}

// ---- community -----------------------------------------------------------------------------------------------------
export interface CommunityReads<T> {
  /** Posts under everything the page filters by, in its order, that meet a condition for or=(). */
  read(condition: string, limit: number, offset: number): Promise<T[]>
  /** The same for posts by authors whose nickname matches an expression. */
  by(expression: string, limit: number): Promise<T[]>
}
/** Whole posts come back, so a call takes only so many. */
const FORUM_ROWS = 50

export function searchCommunity<T extends Row>(text: string, reads: CommunityReads<T>): Pages<T> {
  const query = readQuery(text), terms = forumTerms(query), any = anyTerm(query, terms), author = nickname(query)
  if (!terms.length) return async () => []
  const english = /[a-z]{2}/.test(query.text)
  const textOf = (post: any): RowText => ({
    title: post.title ?? '', body: lines(post.content, english && post.content_i18n?.en), name: post.profile?.nickname, pinned: post.is_pinned,
  })
  const startedAt = Date.now(), fresh = firstTime<T>()
  let rows: T[] = [], calls = 0, offset = FORUM_ROWS, ended = false, begun: Promise<void> | null = null
  const read = (condition: string, from = 0) => { calls++; return reads.read(condition, FORUM_ROWS, from) }
  const by = (expression: string) => { calls++; return reads.by(expression, FORUM_ROWS) }

  const begin = async () => {
    const [found, named] = await Promise.all([read(any), author ? by(author) : []])
    // A full answer has room for the newest rows only: ask for the ones that hold two pieces, and for titles.
    const full = found.length === FORUM_ROWS, two = full ? twoPieces(query) : ''
    const more = full ? await Promise.all([two ? read(two) : [], read(anyTerm(query, terms, ['title']))]) : []
    rows = orderRows(fresh([...found, ...more.flat(), ...named]), query, textOf, true)
    // One word goes on through the older rows. Of several, the best have come.
    ended = !full || query.pieces.length > 1
    const again = rows.length ? null : secondTry(query)
    if (again) {
      rows = orderRows(await read(anyTerm(again, looseForumTerms(again))), again, textOf, true)
      ended = true
    }
    recordSearch('community', startedAt, rows.length, calls)
  }
  return async (page, size) => {
    await (begun ??= begin())
    for (let tries = 0; rows.length < (page + 1) * size && !ended && tries < 3; tries++) {
      const more = await read(any, offset)
      offset += FORUM_ROWS
      ended = more.length < FORUM_ROWS
      rows.push(...orderRows(fresh(more), query, textOf, true))
    }
    return rows.slice(page * size, (page + 1) * size)
  }
}

// ---- market --------------------------------------------------------------------------------------------------------
/** One call of the market's search function under everything the page filters by. */
export type AskMarket<T> = (terms: string[], limit: number, offset: number) => Promise<T[]>
/** The most rows the function gives at once. */
const MARKET_ROWS = 100
/** How long a call may take that can only add to what has come. */
const MORE_TIMEOUT_MS = 5000

export function searchListings<T extends Row>(text: string, askMarket: AskMarket<T>): Pages<T> {
  const query = readQuery(text), terms = marketTerms(query)
  if (!terms.length) return async () => []
  // The function gives both languages of the description, not the plain one.
  const textOf = (item: any): RowText => ({
    title: lines(item.title, item.title_i18n?.zh, item.title_i18n?.en, item.listing_details?.origin, item.listing_details?.destination),
    body: lines(item.description_i18n?.zh, item.description_i18n?.en),
  })
  const startedAt = Date.now(), fresh = firstTime<T>()
  let rows: T[] = [], calls = 0, offset = MARKET_ROWS, ended = false, begun: Promise<void> | null = null
  const ask = (asked: string[], limit = MARKET_ROWS, from = 0) => { calls++; return askMarket(asked, limit, from) }
  // Where a call that can only add fails or takes its time, the reader gets what came without it.
  const add = (asked: string[]) => {
    let timer: ReturnType<typeof setTimeout>
    const enough = new Promise<T[]>((resolve) => { timer = setTimeout(resolve, MORE_TIMEOUT_MS, []) })
    return Promise.race([ask(asked), enough]).catch((error): T[] => {
      // A refusal has a code, a connection that is down has none.
      if (error?.code) captureException(error, { tags: { source: 'items.search_more' }, level: 'warning' })
      return []
    }).finally(() => clearTimeout(timer))
  }

  const begin = async () => {
    const found = await ask(terms)
    ended = found.length < MARKET_ROWS
    // A full answer has room for the best single words only: ask for rows with two of them.
    const pairs = ended ? [] : marketPairs(query)
    rows = orderRows(fresh([...found, ...(pairs.length ? await add(pairs) : [])]), query, textOf, false)
    const again = rows.length ? null : secondTry(query)
    if (again) rows = orderRows(await add(looseMarketTerms(again)), again, textOf, true)
    recordSearch('market', startedAt, rows.length, calls)
  }
  return async (page, size) => {
    await (begun ??= begin())
    while (rows.length < (page + 1) * size && !ended) {
      const more = await ask(terms, size, offset)
      offset += size
      ended = more.length < size
      rows.push(...fresh(more))
    }
    return rows.slice(page * size, (page + 1) * size)
  }
}
