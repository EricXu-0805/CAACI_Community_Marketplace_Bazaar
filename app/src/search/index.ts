/*
 * The search of the community and of the market in the browser. The pages load this file with the first search, so
 * nobody else pays for the lists in it; the mini-program does not have it.
 */
import { captureException, recordSearch } from '../utils/sentry'
import { heldIn, meantBy, orderRows, unheld, wordsLike, type RowText } from './order'
import { adopted, HAN, isUnknown, readQuery, strays, unique, type Piece } from './query'
import { anyTerm, forumTerms, leftOver, marketPairs, marketTerms, nickname, oneStepFrom, twoPieces, typedText } from './terms'

/** What was typed, where nothing holds it, and the word the rows were found by. */
export type Meant = { typed: string; meant: string }[]
/**
 * The pages of a search by their number, 0 first. After a page with `more` another one may follow, however short it is.
 * `late`: the page is short because the search function has not answered; the next page waits for it.
 * `meant`: on the first page, the words that stand for what was typed.
 */
export type Pages<T> = (page: number, size: number) => Promise<{ rows: T[]; more: boolean; late?: boolean; meant?: Meant }>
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
function added<T>(call: Promise<T[]>, source: string, patience = MORE_TIMEOUT_MS): Promise<T[] | null> {
  let timer: ReturnType<typeof setTimeout>
  const enough = new Promise<null>((resolve) => { timer = setTimeout(resolve, Math.max(0, patience), null) })
  return Promise.race([call, enough]).catch((error) => {
    // A refusal has a code, a connection that is down has none.
    if (error?.code) captureException(error, { tags: { source }, level: 'warning' })
    return null
  }).finally(() => clearTimeout(timer))
}
/**
 * What the search function gives for the query as the page sent it before there was this file, from its first row on.
 * It follows the rows found here, so that nothing it finds is ever missing. Only a short answer of it ends a search.
 */
function today<T extends Row>(ask: (limit: number, offset: number) => Promise<T[]>, limit: number, source: string, first = limit) {
  let offset = 0, size = first, call: Promise<T[]> | null = null
  const rest = {
    over: false,
    /** An answer that has come and that next() has not given yet. */
    waiting: [] as T[],
    /** Asks for the next rows, unless that call is on its way. One that fails is made again when its rows are needed. */
    begin(): Promise<T[]> {
      if (call) return call
      const asked = call = ask(size, offset)
      asked.then((rows) => { if (call === asked) rest.waiting = rows }, () => { if (call === asked) call = null })
      return asked
    },
    /** The next rows. With `patience` they can only add, and null says that they have not come. */
    async next(patience?: number): Promise<T[] | null> {
      const asked = rest.begin(), rows = await (patience === undefined ? asked : added(asked, source, patience))
      if (!rows) return null
      offset += size
      rest.over = rows.length < size
      size = limit
      call = null
      rest.waiting = []
      return rows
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
  /** search_community_posts under the same filters, with the terms the page has always sent but for these. */
  today(limit: number, offset: number, without: Set<string>): Promise<T[]>
}
/** Whole posts come back, so a call takes only so many. */
const FORUM_ROWS = 50
/** The most the function gives at once. What it repeats of the rows shown is gone through in half the calls. */
const FORUM_ROWS_LATER = 100

const postText = (english: boolean) => (post: any): RowText => ({
  title: post.title ?? '', body: lines(post.content, english && post.content_i18n?.en), name: post.profile?.nickname, pinned: post.is_pinned,
})
/** What the line may still say where the page shows only these of the posts. */
export const meantIn = (meant: Meant, posts: Row[]): Meant => heldIn(meant, posts, postText(true))

export function searchCommunity<T extends Row>(text: string, reads: CommunityReads<T>): Pages<T> {
  const typed = readQuery(text), author = nickname(typed), textOf = postText(/[a-z]{2}/.test(typed.text)), without = strays(typed)
  const startedAt = Date.now(), fresh = firstTime<T>(), ends: number[] = []
  let query = typed, missing: Piece[] = [], rows: T[] = [], calls = 0, late = false, begun: Promise<void> | null = null
  let older = { condition: '', offset: FORUM_ROWS, over: true }
  const read = (condition: string, from = 0) => { calls++; return reads.read(condition, FORUM_ROWS, from) }
  const by = (expression: string) => { calls++; return reads.by(expression, FORUM_ROWS) }
  const rest = today<T>((limit, from) => { calls++; return reads.today(limit, from, without) }, FORUM_ROWS_LATER, 'plaza.search_more', FORUM_ROWS)
  // A row that is left out here has not come: the function may still give it.
  const ordered = (found: T[]) => fresh(orderRows(firstTime<T>()(found), query, textOf, true))
  /** Pinned rows of the function, behind the pinned ones that were read. */
  const lift = (found: T[]) => {
    const pinned = fresh(found.filter(row => textOf(row).pinned)), at = rows.findIndex(row => !textOf(row).pinned)
    rows.splice(at < 0 ? rows.length : at, 0, ...pinned)
  }

  /** Rows up to `wanted`: the older ones of one word, then what the function gives besides. */
  const fill = async (start: number, size: number, first: boolean) => {
    const wanted = start + size, from = first ? startedAt : Date.now()
    for (let tries = 0; rows.length < wanted && !older.over; tries++) {
      // After a read that failed the function goes on alone.
      const more = await read(older.condition, older.offset).catch((error) => { older.over = true; throw error })
      older.offset += FORUM_ROWS
      older.over = more.length < FORUM_ROWS || tries === 2
      rows.push(...ordered(more))
    }
    late = false
    while (rows.length < wanted && !rest.over) {
      // Rows at hand do not wait long for the others.
      const more = await rest.next(rows.length > start ? from + MORE_TIMEOUT_MS - Date.now() : undefined)
      if (!more) { late = true; break }
      if (first) lift(more)
      rows.push(...fresh(more))
    }
    // A first page that is full without the function does not wait for its pinned rows: they may come later.
    if (first) lift(rest.waiting)
  }
  const begin = async (size: number) => {
    const terms = forumTerms(query), any = terms.length ? anyTerm(query, terms) : ''
    const first = any ? Promise.all([read(any), author ? by(author) : []]) : null
    void rest.begin().catch(() => { /* asked again when its rows are needed, and reported there */ })
    if (first) {
      const [found, named] = await first
      // A full answer has room for the newest rows only: ask for the ones that hold two pieces, for titles, for the
      // text as it was typed. Beside other words the ones that may be slips and that no row holds yet go before the
      // titles: whether somebody wrote them decides about the guess.
      const full = found.length === FORUM_ROWS, single = query.pieces.length < 2
      const guessable = query.pieces.filter(piece => piece.near.length || isUnknown(piece))
      const unsure = { ...query, pieces: unheld([...found, ...named], query, textOf, guessable) }
      const third = single || !unsure.pieces.length ? anyTerm(query, terms, ['title']) : anyTerm(unsure, forumTerms(unsure))
      const further = full ? unique([twoPieces(query), third, typedText(query)]).filter(condition => condition && condition !== any) : []
      const all = [...found, ...(await Promise.all(further.map(condition => read(condition)))).flat(), ...named]
      // One word goes on through the older rows. Of several, the best have come.
      older = { ...older, condition: any, over: !full || !single }
      const lost = unheld([...all, ...rest.waiting], query, textOf, guessable), sure = lost.filter(piece => piece.near.length)
      // The rows with the other words are here: this read is for the guesses alone, and for the words that are one
      // step from a word no list has.
      const next = adopted(query, sure), guessed = { ...next, pieces: next.pieces.filter(piece => !query.pieces.includes(piece)) }
      const steps = lost.filter(piece => !piece.near.length).map(piece => ({ piece, like: oneStepFrom(query, piece.typed!) })).filter(step => step.like)
      const wanted = [...forumTerms(guessed), ...steps.map(step => step.like)]
      if (wanted.length) {
        const condition = anyTerm(guessed, wanted), call = read(condition)
        const more = await (all.length || !sure.length ? added(call, 'plaza.search_more') : call) ?? []
        // What the rows hold is the guess for such a word.
        for (const { piece, like } of steps) piece.near = wordsLike(more, like, textOf)
        if (more.length) missing = lost.filter(piece => piece.near.length)
        if (missing.length) {
          query = adopted(query, missing)
          all.push(...more)
          older = { ...older, condition, over: more.length < FORUM_ROWS || !single }
        }
      }
      rows = ordered(all)
    }
    await fill(0, size, true)
    recordSearch('community', startedAt, rows.length, calls)
  }
  return async (page, size) => {
    await (begun ??= begin(size))
    const start = page ? ends[page - 1] ?? page * size : 0
    if (page) await fill(start, size, false)
    const shown = rows.slice(start, start + size)
    ends[page] = start + shown.length
    const more = !older.over || !rest.over || rows.length > ends[page]
    return { rows: shown, more, late: late && shown.length < size, ...(page ? {} : { meant: meantBy(shown, typed, missing, textOf) }) }
  }
}

// ---- market --------------------------------------------------------------------------------------------------------
/** One call of the market's search function under everything the page filters by. */
export type AskMarket<T> = (terms: string[], limit: number, offset: number) => Promise<T[]>
/** The most rows the function gives at once, and the most terms it takes. */
const MARKET_ROWS = 100, MARKET_TERMS = 12

/** `sent`: the terms the page has always sent for this text. */
export function searchListings<T extends Row>(text: string, askMarket: AskMarket<T>, sent: string[]): Pages<T> {
  const query = readQuery(text), out = strays(query)
  // The function finds a word inside others too: a guess of four letters ("shot") would bring anything.
  for (const piece of query.pieces) piece.near = piece.near.filter(word => HAN.test(word) || word.length > 4)
  let terms = marketTerms(query), missing: Piece[] = []
  sent = [...sent, ...leftOver(query, terms)].filter(term => !out.has(term)).slice(0, MARKET_TERMS)
  // The function gives both languages of the description, not the plain one.
  const textOf = (item: any): RowText => ({
    title: lines(item.title, item.title_i18n?.zh, item.title_i18n?.en, item.listing_details?.origin, item.listing_details?.destination),
    body: lines(item.description_i18n?.zh, item.description_i18n?.en), name: item.profile?.nickname,
  })
  const startedAt = Date.now(), fresh = firstTime<T>(), ends: number[] = []
  let rows: T[] = [], calls = 0, offset = MARKET_ROWS, ended = !terms.length, begun: Promise<void> | null = null
  const ask = (asked: string[], limit = MARKET_ROWS, from = 0) => { calls++; return askMarket(asked, limit, from) }
  const rest = today<T>((limit, from) => ask(sent, limit, from), MARKET_ROWS, 'items.search_more')
  // Where the terms here hold every term of before, the pages of these terms are all the function has.
  const holdsSent = () => sent.every(term => terms.includes(term))
  rest.over = holdsSent()

  const fill = async (wanted: number, size: number, first: boolean) => {
    while (rows.length < wanted && !ended) {
      const found = await ask(terms, size, offset)
      offset += size
      ended = found.length < size
      rows.push(...fresh(found))
    }
    while (rows.length < wanted && !rest.over) {
      const found = await rest.next(first && rows.length ? MORE_TIMEOUT_MS : undefined)
      if (!found) break
      rows.push(...fresh(found))
    }
  }
  const begin = async (size: number) => {
    if (terms.length) {
      const found = await ask(terms)
      ended = found.length < MARKET_ROWS
      // A full answer has room for the best single words only: ask for rows with two of them.
      const pairs = ended ? [] : marketPairs(query)
      if (pairs.length) found.push(...await added(ask(pairs), 'items.search_more') ?? [])
      missing = unheld(found, query, textOf)
      if (missing.length) {
        const meant = adopted(query, missing), wanted = marketTerms(meant)
        const more = await (found.length ? added(ask(wanted), 'items.search_more') : ask(wanted))
        if (more) {
          rows = orderRows(fresh(more), meant, textOf, false)
          terms = wanted
          // The first terms have more only where their answer was full, and then the ones of before go on.
          rest.over = (ended && rest.over) || holdsSent()
          ended = more.length < MARKET_ROWS
        }
        else missing = []
      }
      rows.push(...orderRows(fresh(found), query, textOf, false))
    }
    await fill(size, size, true)
    recordSearch('market', startedAt, rows.length, calls)
  }
  return async (page, size) => {
    await (begun ??= begin(size))
    const start = page ? ends[page - 1] ?? page * size : 0
    if (page) await fill(start + size, size, false)
    const given = rows.slice(start, start + size)
    ends[page] = start + given.length
    return { rows: given, more: !ended || !rest.over || rows.length > ends[page], ...(page ? {} : { meant: meantBy(given, query, missing, textOf) }) }
  }
}
