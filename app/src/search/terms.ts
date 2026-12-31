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
import { fillGaps, GAP, HAN, simplified, strays, tight, turns, underMainName, unique, unmarked, type SearchQuery } from './query'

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
    for (const sign of '$.|*+[{}') forms.set(sign, `[${sign}]`)
    // fold() narrows these, and a row has them as they were typed.
    for (const sign of ',!?()') forms.set(sign, `[${sign}${String.fromCharCode(sign.charCodeAt(0) + 0xfee0)}]`)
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
 * A word as it counts in a text. It has to begin where a word begins, and one of up to three letters has to end there,
 * but for a plural: "cars", and "taxes" or "ashes" where an -s cannot follow. A number may stand right behind two or
 * three letters: "CS225", "iOS18".
 * A word of the lists may stand up to two letters into another: they have "irport" and "one plan" on purpose. Where
 * they have a space before or behind a word (" lease", "rides "), the word begins or ends there.
 */
export function expression(term: string, listed = false): string {
  const word = term.trim(), short = word.length < 4, last = word.slice(-1)
  const begins = !listed || short || term.startsWith(' '), ends = short || (listed && term.endsWith(' '))
  const start = /^[a-z0-9]/.test(word) ? `(^|[^a-z0-9])${begins ? '' : '[a-z0-9]{0,2}'}` : ''
  const end = !/[a-z0-9]/.test(last) ? '' : ends ? /^[a-z]{2,3}$/.test(word) ? `${/(?:[sxz]|[cs]h)$/.test(word) ? '(e?s)?' : 's?'}($|[^a-z])` : '($|[^a-z0-9])' : /\d/.test(last) ? '($|[^0-9])' : ''
  const text = PHRASE.test(word) ? word.split(' ').map(one => `${anywhere(one)}('?s)?`).join('[^a-z0-9]?') : anywhere(word)
  return start + text + end
}

/**
 * The text as it was typed and nothing else, as whole words: "car" is neither in "scar" nor in "cars". A number may
 * stand behind two or three letters here too. Accents may be there or not. Empty for signs alone.
 */
export function wholeText({ text, said, typed }: SearchQuery): string {
  const ways = unique([text, ...(typed.some(word => !HAN.test(word)) ? [said.toLowerCase()] : [])].map(way => unmarked(tight(way)))), [word] = ways
  const end = /^[a-z]{2,3}$/.test(word) ? '($|[^a-z])' : /[a-z0-9]$/.test(word) ? '($|[^a-z0-9])' : ''
  return word && `${/^[a-z0-9]/.test(word) ? '(^|[^a-z0-9])' : ''}(${ways.map(way => anywhere(way.replace(/'/g, GAP))).join('|')})${end}`
}

/** What a nickname has to match to be the one that was typed: from the start of a word, or anywhere from four letters on. */
export const nickname = ({ text }: SearchQuery) =>
  text.length > 1 && text.length <= LONGEST_NICKNAME ? (/^[a-z0-9]{2,3}$/.test(text) ? '(^|[^a-z0-9])' : '') + anywhere(text) : ''

// ---- terms ---------------------------------------------------------------------------------------------------------
/** Two Chinese words for the same: the English ones are in the lists of the app. */
const others = ({ pieces }: SearchQuery) => turns(pieces.map(({ same }) => same.filter(word => HAN.test(word)).slice(0, 2)))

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
  const counted = new Set(query.pieces.flatMap(p => p.same)), more = expandSearch(underMainName(query)).filter(word => counted.has(word))
  const all = [...own.map(asked(false)), ...[...more, ...others(query)].map(asked(true))].filter(t => t.term.trim())
  // What holds a term that is sent already ("macbook" beside "mac", the text beside its pieces) can bring nothing new.
  const needed = all.filter(({ term, as }, i) => !all.some((o, j) => (j < i || o.term.length < term.length) && o.as !== as && o.found.test(term)))
  // The words inside a piece come last: they bring more rows than the piece, and worse ones.
  const parts = [...turns(query.pieces.map(p => p.parts ?? [])).map(asked(false)), ...turns(query.pieces.map(p => p.partsSame ?? [])).map(asked(true))]
  return unique([...needed, ...parts].map(t => t.as)).slice(0, MOST_FORUM)
}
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
/**
 * A word that is one step from `word` with the same first letter, for anyTerm(); empty if that makes the address too
 * long. Another last letter is no step: "posted" is no slip for "poster".
 */
export function oneStepFrom(query: SearchQuery, word: string): string {
  const ways = Array.from(word.slice(1), (letter, i) => {
    const before = word.slice(0, i + 1), behind = word.slice(i + 2)
    // A letter more, another letter or none, two that changed places.
    return [`${before}[a-z]${letter}${behind}`, ...(behind ? [`${before}[a-z]?${behind}`, before + behind[0] + letter + behind.slice(1)] : [before])]
  })
  const expressed = `(^|[^a-z0-9])(${unique([...ways.flat(), `${word}[a-z]`]).join('|')})s?($|[^a-z0-9])`
  return fits(holdsAny(columnsFor(query), [expressed])) ? expressed : ''
}
/**
 * Rows that hold the text as it was typed, and rows that hold it without its question words, so that an old row with
 * exactly these words is among the first. Two conditions: many newer rows with the second would hide one with the first.
 * Of several pieces that are all of the text the second would only add what twoPieces() asks for.
 */
export function typedText(query: SearchQuery): string[] {
  const more = query.pieces.length < 2 || query.asked !== unmarked(tight(query.text))
  return [wholeText(query), more && query.asked ? expression(query.asked) : ''].filter(Boolean).map(asked => holdsAny(columnsFor(query), [asked])).filter(fits)
}
/** Rows that hold two pieces of the query, whichever; empty if it has only one. */
export function twoPieces(query: SearchQuery): string {
  const columns = columnsFor(query)
  const ways = query.pieces.slice(0, 4).map(p => [...p.own.map(t => [t, false] as const), ...p.same.map(t => [t, true] as const)]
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
  const text = underMainName(query), out = strays(query), listed = expandSearch(text)
  const terms = [...(text === query.text ? [] : [query.text]), ...listed, ...(query.plain ? [] : [...turns(query.pieces.map(p => p.own)), ...query.typed, ...others(query)])]
  return unique(terms.filter(term => !out.has(term)).map(like)).filter(term => term.trim()).slice(0, MOST_MARKET)
}
/** What the list of a main name has and the first call had no room for, as the other name takes a place in it. */
export function leftOver(query: SearchQuery, terms: string[]): string[] {
  const text = underMainName(query)
  return text === query.text ? [] : expandSearch(text).map(like).filter(term => !terms.includes(term))
}
/** Terms that hold two pieces, in either order, and the words for them. */
export function marketPairs({ pieces }: SearchQuery): string[] {
  const words = pieces.slice(0, 3).map(p => [...p.own, ...p.same].map(t => like(t.slice(0, LONGEST_TERM))))
  const pairs = words.flatMap((some, i) => words.slice(i + 1).map(others =>
    some.flatMap((a, x) => others.map((b, y) => ({ a, b, late: x + y }))).sort((p, q) => p.late - q.late)))
  return turns(pairs.map(pair => pair.flatMap(({ a, b }) => [`${a}%${b}`, `${b}%${a}`]))).slice(0, MOST_MARKET)
}
