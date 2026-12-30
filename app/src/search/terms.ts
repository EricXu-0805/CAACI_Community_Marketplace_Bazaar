/*
 * What the two servers' sides are asked for.
 *
 * The community reads the table `posts` through PostgREST, with one regular expression a column inside or=(). order.ts
 * holds the same expressions against the rows that come back, so what is asked for and what counts is one rule. They
 * hold neither a backslash nor a double quote, which inside or=() would have to be escaped once more.
 *
 * The market calls search_items_fuzzy_v2, which takes twelve terms ready for LIKE.
 */
import { expandSearch } from '../utils'
import { fillGaps, GAP, HAN, simplified, tight, turns, unique, type SearchQuery } from './query'

/** An address of 8,000 characters is refused somewhere on the way. What stands beside the condition takes 1,000. */
const LONGEST_CONDITION = 4000, LONGEST_TERM = 40, LONGEST_NICKNAME = 40
/** The community pays for each term, the market takes no more than twelve. */
const MOST_FORUM = 8, MOST_MARKET = 12

// ---- expressions ---------------------------------------------------------------------------------------------------
/** Between Chinese and a Latin letter or digit, where some write a space and some do not. */
const SEAM = '\u0002'
let forms: Map<string, string> | null = null
/** One character of a term. A sign goes into a class, where it means itself, or into a range between its neighbours. */
function expressed(character: string): string {
  if (!forms) {
    forms = new Map([['e', '[e\u00e9]'], [':', '[:\uff1a]'], [GAP, '[^a-z0-9]'], [SEAM, ' ?'], ['"', '[!-#]'], ['\\', '[[-`]'], ['^', '[[-`]']])
    for (const sign of '$.|?*+()[{}') forms.set(sign, `[${sign}]`)
    // A row may be written in traditional characters: 图 asks for [图圖].
    const all = new Map<string, string>()
    for (const [other, plain] of simplified()) all.set(plain, (all.get(plain) ?? plain) + other)
    for (const [plain, either] of all) forms.set(plain, `[${either}]`)
  }
  return forms.get(character) ?? character
}
const anywhere = (term: string) =>
  Array.from(tight(term).replace(/([\u4e00-\u9fff])(?=[a-z0-9])|([a-z0-9])(?=[\u4e00-\u9fff])/g, `$1$2${SEAM}`), expressed).join('')
/** English words with a space between them: "part time job" is also written "Part-time job", "driver license" "Driver's license". */
const PHRASE = /^[a-z]+(?: [a-z]+)+$/
/**
 * A word as it counts in a text. It has to begin where a word begins, and one of up to three letters has to end there.
 * A word of the lists may stand up to two letters into another: they have "irport" and "one plan" on purpose. Where
 * they have a space before or behind a word (" lease", "rides "), the word begins or ends there.
 */
export function expression(term: string, listed = false): string {
  const word = term.trim(), short = word.length < 4, last = word.slice(-1)
  const begins = !listed || short || term.startsWith(' '), ends = short || (listed && term.endsWith(' '))
  const start = /^[a-z0-9]/.test(word) ? `(^|[^a-z0-9])${begins ? '' : '[a-z0-9]{0,2}'}` : ''
  const end = !/[a-z0-9]/.test(last) ? '' : ends ? `${/^[a-z]{2,3}$/.test(word) ? 's?' : ''}($|[^a-z0-9])` : /\d/.test(last) ? '($|[^0-9])' : ''
  const text = PHRASE.test(word) ? word.split(' ').map(one => `${anywhere(one)}('?s)?`).join('[^a-z0-9]?') : anywhere(word)
  return start + text + end
}

/** What a nickname has to match to be the one that was typed: from the start of a word, or anywhere from four letters on. */
export const nickname = ({ text }: SearchQuery) =>
  text.length > 1 && text.length <= LONGEST_NICKNAME ? (/^[a-z0-9]{2,3}$/.test(text) ? '(^|[^a-z0-9])' : '') + anywhere(text) : ''

// ---- terms ---------------------------------------------------------------------------------------------------------
/** What the lists of the app would make of the query, spelt as they spell it. */
const listed = ({ pieces, text }: SearchQuery) =>
  expandSearch(pieces.some(p => p.near.length) ? pieces.map(p => p.near[0] ?? p.run ?? fillGaps(p.own[0], ' ')).join(' ') : text)
/** What was meant, and two Chinese words for the same: the English ones are in the lists of the app. */
const others = ({ pieces }: SearchQuery) =>
  turns(pieces.map(({ near: [meant, ...near], same }) => [meant ?? '', ...[...near, ...same].filter(w => HAN.test(w))].filter(Boolean).slice(0, 2)))

/** The community's terms, the most telling first. */
export function forumTerms(query: SearchQuery): string[] {
  const asked = (listed: boolean) => (term: string) => {
    const as = expression(term.slice(0, LONGEST_TERM), listed)
    return { term, as, found: new RegExp(as) }
  }
  // Chinese as typed is in the classes already.
  const own = [...turns(query.pieces.map(p => p.own)), ...query.typed.filter(word => !HAN.test(word))]
  // The lists of the app also go by a part of what was typed: "phone plan" brings "iphone". What no row gets a place by
  // (order.ts) would only take the room of the rows that do.
  const counted = new Set(query.pieces.flatMap(p => [...p.near, ...p.same])), more = listed(query).filter(word => counted.has(word))
  const all = [...own.map(asked(false)), ...[...more, ...others(query)].map(asked(true))].filter(t => t.term.trim())
  // What holds a term that is sent already ("macbook" beside "mac", the text beside its pieces) can bring nothing new.
  const needed = all.filter(({ term, as }, i) => !all.some((o, j) => (j < i || o.term.length < term.length) && o.as !== as && o.found.test(term)))
  // The words inside a piece come last: they bring more rows than the piece, and worse ones.
  const parts = [...turns(query.pieces.map(p => p.parts ?? [])).map(asked(false)), ...turns(query.pieces.map(p => p.partsSame ?? [])).map(asked(true))]
  return unique([...needed, ...parts].map(t => t.as)).slice(0, MOST_FORUM)
}
/** For the second try: characters and parts of words, wherever they stand. */
const loose = ({ pieces }: SearchQuery) => unique(turns(pieces.map(p => p.own))).slice(0, MOST_FORUM)
export const looseForumTerms = (query: SearchQuery) => loose(query).map(anywhere)

// ---- conditions for or=() ------------------------------------------------------------------------------------------
const holdsAny = (columns: string[], terms: string[]) => columns.map(column => `${column}.imatch."${terms.join('|')}"`).join(',')
const fits = (condition: string) => new URLSearchParams({ or: `(${condition})` }).toString().length <= LONGEST_CONDITION
/** The columns that are read: the English translation only for a query that has a Latin word. */
const columnsFor = (query: SearchQuery) => ['title', 'content', ...(/[a-z]{2}/.test(query.text) ? ['content_i18n->>en'] : [])]

/** Rows that hold any of the terms. From the end on, terms are left out until the address is short enough. */
export function anyTerm(query: SearchQuery, terms: string[], columns = columnsFor(query)): string {
  let most = terms.length
  while (most > 1 && !fits(holdsAny(columns, terms.slice(0, most)))) most--
  return holdsAny(columns, terms.slice(0, most))
}
/** Rows that hold the text as it was typed, so that an old row with exactly these words is among the first. */
export function typedText(query: SearchQuery): string {
  const condition = query.asked ? holdsAny(columnsFor(query), [expression(query.asked)]) : ''
  return fits(condition) ? condition : ''
}
/** Rows that hold two pieces of the query, whichever; empty if it has only one. */
export function twoPieces(query: SearchQuery): string {
  const columns = columnsFor(query)
  const ways = query.pieces.slice(0, 4).map(p => [...p.own.map(t => [t, false] as const), ...[...p.near, ...p.same].map(t => [t, true] as const)]
    .slice(0, 4).map(([t, of]) => expression(t.slice(0, LONGEST_TERM), of)))
  for (let pieces = ways.length; pieces > 1; pieces--) {
    for (let terms = pieces === ways.length ? 4 : 1; terms; terms--) {
      const some = ways.slice(0, pieces).map(way => way.slice(0, terms))
      const condition = some.slice(1).map((_, i) => `and(or(${holdsAny(columns, some[i])}),or(${holdsAny(columns, unique(some.slice(i + 1).flat()))}))`).join(',')
      if (fits(condition)) return condition
    }
  }
  return ''
}

// ---- terms for LIKE ------------------------------------------------------------------------------------------------
// The server puts a % on both sides and refuses a term of more than 200 characters. A gap is any one character there.
const like = (term: string) => fillGaps(term.replace(/[%_\\]/g, '\\$&'), '_')

/** The market's terms. Its rows hold both languages, so all that was asked for before is asked first. */
export function marketTerms(query: SearchQuery): string[] {
  const terms = query.plain ? expandSearch(query.text) : [...listed(query), ...turns(query.pieces.map(p => p.own)), ...query.typed, ...others(query)]
  return unique(terms.map(like)).filter(term => term.trim()).slice(0, MOST_MARKET)
}
export const looseMarketTerms = (query: SearchQuery) => loose(query).map(like)
/** Terms that hold two pieces, in either order, and the words for them. */
export function marketPairs({ pieces }: SearchQuery): string[] {
  const words = pieces.slice(0, 3).map(p => [...p.own, ...p.near, ...p.same].map(t => like(t.slice(0, LONGEST_TERM))))
  const pairs = words.flatMap((some, i) => words.slice(i + 1).map(others =>
    some.flatMap((a, x) => others.map((b, y) => ({ a, b, late: x + y }))).sort((p, q) => p.late - q.late)))
  return turns(pairs.map(pair => pair.flatMap(({ a, b }) => [`${a}%${b}`, `${b}%${a}`]))).slice(0, MOST_MARKET)
}
