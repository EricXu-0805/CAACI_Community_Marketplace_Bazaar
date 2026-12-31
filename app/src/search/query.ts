/*
 * What somebody typed into a search box, cut into the things that are asked for.
 *
 * Several words, a whole question, pinyin, traditional characters or a slip all become a few pieces. terms.ts asks the
 * server for rows that hold any of them, and order.ts puts what comes back in order by how many a row holds and where.
 */
import { SEARCH_SYNONYMS } from '../utils'
import { SYLLABLES, TRADITIONAL } from './tables'
import { ALIASES, RIGHT, SAME_LIST, USUAL, WORDS } from './words'

/** One thing the query asks for. */
export interface Piece {
  /** As typed, and other ways to write the same. A row has the piece if it holds any of them. */
  own: string[]
  /** The same meaning in other words, from words.ts and SEARCH_SYNONYMS. Counts a little less. */
  same: string[]
  /** What was probably meant. Nothing asks for it unless no row holds the piece: see adopted(). */
  near: string[]
  /** Where there is a guess or may be one: the piece as it stands in the query. */
  typed?: string
  /** A word that the lists have without its sign, as it stands in the query and there: "wi-fi", "wifi". */
  bare?: [string, string]
  /** Words inside the piece that mean something alone: "老师" in "李老师", "car" in "car insurance". See order.ts. */
  parts?: string[]
  /** Other words for them. */
  partsSame?: string[]
  /** Chinese that no list knows: `own` is every two characters of it, and a row may hold a part. */
  run?: string
}

export interface SearchQuery {
  /** The query itself, for the reader to see. */
  said: string
  /** The whole query as fold() leaves it. */
  text: string
  /** The same without the question words at its two ends; all of it where single characters are asked about. */
  asked: string
  /** Words that `text` spells otherwise (traditional characters, accents), as typed: a few rows are written so too. */
  typed: string[]
  pieces: Piece[]
  /** One word that is spelt as rows spell it. */
  plain: boolean
}

/** In a term: one character that is neither a letter nor a digit. Nobody can type it, see bounded(). */
export const GAP = '\u0001'
export const fillGaps = (term: string, by: string) => term.split(GAP).join(by)
export const HAN = /[\u4e00-\u9fff]/
const LETTERS = /^[a-z]+$/
/** A number that alone is no answer. That of a form is one: "8843表". */
export const NO_ANSWER = /^(?:\d{1,3}|20\d\d)$/
/** More than anybody asks for in one search. */
const MOST_CHARACTERS = 100, MOST_PIECES = 12

export const unique = (words: string[]) => [...new Set(words)]
/** The first of every list, then the second of every list, and so on. */
export const turns = <T>(lists: T[][]) =>
  Array.from({ length: Math.max(0, ...lists.map(l => l.length)) }, (_, i) => lists.flatMap(l => l.slice(i, i + 1))).flat()
const pairsOf = (run: string) => (run.length > 2 ? Array.from({ length: run.length - 1 }, (_, i) => run.slice(i, i + 2)) : [run])

// ---- characters ----------------------------------------------------------------------------------------------------
let simple: Map<string, string> | null = null
/** Traditional characters to simplified ones, from the steps in tables.ts. */
export function simplified(): Map<string, string> {
  if (simple) return simple
  simple = new Map()
  const digits = Array.from({ length: 94 }, (_, i) => String.fromCharCode(33 + i)).filter(c => !'\\`\'"$'.includes(c)).join('')
  let at = 0, a = 0x4e00, b = 0x4e00
  const step = () => {
    for (let n = 0, unit = 1; ; unit *= 44) {
      const digit = digits.indexOf(TRADITIONAL[at++])
      n += (digit % 44) * unit
      if (digit < 44) return n
    }
  }
  while (at < TRADITIONAL.length) {
    a += step()
    const n = step()
    b += n % 2 ? -(n + 1) / 2 : n / 2
    simple.set(String.fromCharCode(a), String.fromCharCode(b))
  }
  return simple
}
/** Lower case, no accents, full-width letters narrowed, traditional characters simplified. */
export function fold(text: string): string {
  const map = simplified()
  return text.normalize('NFKD').replace(/([a-z])[\u0300-\u036f]+/gi, '$1').normalize('NFC').toLowerCase()
    .replace(/[\u2018\u2019]/g, '\'').replace(/[\u4e00-\u9fff]/g, c => map.get(c) ?? c)
}
/** "2 月 13 日" as "2月13日": whether a space stands between Chinese and anything else is a matter of taste. */
export const tight = (text: string) => text.replace(/([\u4e00-\u9fff]) +(?=[a-z0-9])|([a-z0-9]) +(?=[\u4e00-\u9fff])/g, '$1$2')
/** Without the signs of a sentence around it: nobody repeats the "?" of a question in a title. */
export const unmarked = (text: string) => text.replace(/^[\s"'(]+|[\s"')?!.,;:\u2026\u3001\u3002]+$/g, '')
/** Never half of a character that takes two places. */
const shortened = (text: string) => text.slice(0, MOST_CHARACTERS).replace(/[\ud800-\udbff]$/, '')
/** What was typed, no longer than anybody needs, without what a server refuses: control characters and halves of a pair. */
const bounded = (query: string) => Array.from(shortened(query.trim()))
  .map(c => (/[\u0000-\u001f\u007f-\u009f]/.test(c) ? ' ' : c)).filter(c => !/^[\ud800-\udfff]$/.test(c)).join('')

// ---- pinyin --------------------------------------------------------------------------------------------------------
const syllables = Array.from(SYLLABLES.matchAll(/([a-z]+)(.)/gu), m => [m[1], m[2]] as const)
const sounds = new Map<string, string>()
const collator = typeof Intl === 'undefined' ? null : new Intl.Collator('zh-u-co-pinyin')
/** Whether this browser sorts Chinese by pinyin the way the table does. Without that nothing here goes by sound. */
const hears = !!collator && syllables.every(([, c], i) => !i || collator.compare(syllables[i - 1][1], c) < 0)
// zh and z, ng and n are one sound to half of those who type them.
const blur = (pinyin: string) => pinyin.replace(/([zcs])h/g, '$1').replace(/([aei])ng/g, '$1n')
export function soundOf(character: string): string {
  let sound = sounds.get(character)
  if (sound === undefined) {
    let low = 0, high = syllables.length - 1
    while (low < high) {
      const middle = (low + high + 1) >> 1
      if (collator!.compare(syllables[middle][1], character) <= 0) low = middle
      else high = middle - 1
    }
    sounds.set(character, sound = blur(syllables[low][0]))
  }
  return sound
}
const pinyinOf = (word: string) => (hears ? Array.from(word, soundOf).join('') : word)

// ---- known words ---------------------------------------------------------------------------------------------------
// "drivers license", "driver's license", "sim cards": one form for the word in the list and the word as typed.
// Without their s these are another word or none: "tips" are advice, a "tip" may be money.
const KEEPS_S = new Set('news lens gas canvas atlas christmas texas kansas vegas physics mathematics economics series species always perhaps tips goods customs aids glasses'.split(' '))
// Their singular ends with -ie, that of all others with -y.
const IES = /^(?:[dlpt]|mov|cook|hood|bean|brown|smooth|self|zomb|calor|rook|vegg|food|bern|christ)ies$/
export function stem(typed: string): string {
  if (typed.length < 4 || KEEPS_S.has(typed) || /[._\d]/.test(typed)) return typed
  const word = typed.replace(/'s?$/, '')
  if (/ies$/.test(word)) return IES.test(word) ? word.slice(0, -1) : `${word.slice(0, -3)}y`
  if (/es$/.test(word) && KEEPS_S.has(word.slice(0, -2))) return word.slice(0, -2)
  // "houses" and "sizes" have the e of their own.
  return word.replace(/(shel|loa|scar)ves$/, '$1f').replace(/(kni|wi)ves$/, '$1fe').replace(/(potat|tomat|tornad)oes$/, '$1o').replace(/zzes$/, 'z').replace(/([^ao]us|ss|sh|ch|x|[^aeiou]z)es$/, '$1').replace(/([^su'i])s$/, '$1')
}
const stems = (phrase: string) => phrase.split(' ').map(stem).join(' ')
/** What to look for: the stem, which finds the plural too, or both where the plural does not begin with it ("parties"). */
export const looked = (word: string) => word.startsWith(stem(word)) ? [stem(word)] : [word, stem(word)]

interface Known {
  /** A word or phrase to what else it is called: the rest of its line in words.ts and its synonyms. */
  other: Map<string, string[]>
  /** The sound of each Chinese word to the words that have it. */
  sounds: Map<string, string[]>
  /** Every single Latin word that stands in the lists, for the ones that are misspelt. */
  latin: Set<string>
  /** Right words that no list has. They are never read as others, and bring nothing besides. */
  right: Set<string>
  /** The few words written in both scripts ("sim卡"). */
  mixed: string[]
  /** Words that are cut whole and mean nothing here. */
  usual: Set<string>
}
let known: Known | null = null
function knownWords(): Known {
  if (known) return known
  const usual = new Set(fold(USUAL).trim().split(/\s+/))
  const { other, sounds: heard, latin, mixed } = known = { other: new Map(), sounds: new Map(), latin: new Set(), right: new Set([...RIGHT.trim().split(/\s+/), ...KEEPS_S]), mixed: [], usual } as Known
  const add = (word: string, line: readonly string[], sound?: string) => {
    const key = HAN.test(word) ? word : stems(word)
    other.set(key, unique([...(other.get(key) ?? []), ...line.filter(w => w !== word)]))
    if (!HAN.test(word)) key.split(' ').forEach(part => /^[a-z]{4,}$/.test(part) && latin.add(part))
    else if (/[a-z]/.test(word)) mixed.push(word)
    else if (word.length > 1) {
      const pinyin = sound ? blur(sound) : pinyinOf(word)
      heard.set(pinyin, unique([...(heard.get(pinyin) ?? []), word]))
    }
  }
  for (const line of WORDS.trim().split('\n').filter(Boolean)) {
    const members = line.split('|').map(member => member.split(':')), chinese = members.map(([word]) => word).filter(w => HAN.test(w))
    for (const [word, sound] of members) add(word, chinese, sound)
  }
  for (const [word, key] of SAME_LIST) add(word, SEARCH_SYNONYMS.find(([listed]) => listed === key)![1])
  for (const [key, list] of SEARCH_SYNONYMS) {
    add(key.toLowerCase(), list.map(w => w.toLowerCase()))
    list.join(' ').toLowerCase().split(' ').map(stem).forEach(part => /^[a-z]{5,}$/.test(part) && latin.add(part))
    // A Chinese word that stands in a list is a word, whatever else sounds like it.
    for (const word of list) if (/^[\u4e00-\u9fff]{2,}$/.test(word) && !other.has(word)) other.set(word, [])
  }
  for (const [word, key] of ALIASES) add(word, [key, ...other.get(key)!])
  for (const word of usual) if (!other.has(word)) other.set(word, [])
  return known
}

const aliases = new Map(ALIASES.map(([word, key]) => [word, key]))
/** The query with the word whose list counts in the place of its other names. */
export const underMainName = ({ text, pieces }: SearchQuery) =>
  pieces.reduce((all, { own: [word], bare: [typed, listed] = [word, aliases.get(word) ?? word] }) => all.replace(typed, () => listed), text)
/**
 * What the list of the app brings for one character of another name of a thing: cars for 计程车, as both are written with
 * it. Nobody who types that name means them, unless the character stands in the rest of the query too.
 */
export function strays({ text, pieces }: SearchQuery): Set<string> {
  const words = pieces.map(piece => piece.own[0]).filter(word => aliases.has(word)), rest = words.reduce((all, word) => all.replace(word, ' '), text)
  const meant = new Set(pieces.flatMap(piece => [...piece.own, ...piece.same]))
  return new Set(SEARCH_SYNONYMS.filter(([key]) => key.length === 1 && !rest.includes(key) && words.some(word => (word + aliases.get(word)).includes(key)))
    .flatMap(([, list]) => list).filter(word => !meant.has(word)))
}

/** How many letters are added, missing, changed or swapped with their neighbour from one word to the other. */
function steps(one: string, two: string): number {
  const rows = Array.from({ length: one.length + 1 }, (_, i) => Array.from({ length: two.length + 1 }, (_, j) => i || j))
  rows[0] = rows[0].map((_, j) => j)
  for (let i = 1; i <= one.length; i++) {
    for (let j = 1; j <= two.length; j++) {
      rows[i][j] = Math.min(rows[i - 1][j] + 1, rows[i][j - 1] + 1, rows[i - 1][j - 1] + (one[i - 1] === two[j - 1] ? 0 : 1))
      if (i > 1 && j > 1 && one[i - 1] === two[j - 2] && one[i - 2] === two[j - 1]) rows[i][j] = Math.min(rows[i][j], rows[i - 2][j - 2] + 1)
    }
  }
  return rows[one.length][two.length]
}
/**
 * The known word that was meant: one step away, or two from eight letters on. An ending that both have does not count,
 * or "parenting" would be as near to "printing" as a slip is, and a word that only goes on is another word. Of up to four
 * letters, a plural s not counted, too many right words are a step apart: "pants" and "part", "dell" and "deal".
 * Nor is the word without the s that belongs to another a slip for it: "customer" and "customs".
 */
function meant(word: string, all: Known): string | undefined {
  if (word.length < 5 || all.right.has(word)) return undefined
  let best: string | undefined, least = 3
  for (const other of all.latin) {
    const ending = /(?:ing|ed|er|s)$/.exec(word)?.[0] ?? '', cut = ending && other.endsWith(ending) ? -ending.length : undefined
    const one = word.slice(0, cut), two = other.slice(0, cut), apart = Math.abs(one.length - two.length)
    if (KEEPS_S.has(other) && word.startsWith(other.slice(0, -1))) continue
    if (one[0] !== two[0] || Math.min(one.length, two.length) < 4 || apart > 2 || (apart > 1 && (one.startsWith(two) || two.startsWith(one)))) continue
    const wrong = steps(one, two)
    if (wrong < least && wrong <= (one.length < 8 ? 1 : 2)) { best = other; least = wrong }
  }
  return best
}

// ---- cutting -------------------------------------------------------------------------------------------------------
// What a question is made of besides the thing it asks about. The first two end a word wherever they stand, unless a
// known word holds them; the verbs only leave the ends of what is left: "想买冬天穿" asks for "冬天穿", but "佳能" is a word.
const ASKING = '在哪儿 去哪儿 多长时间 什么时候 可不可以 怎么样 怎么办 怎么走 怎么去 能不能 有没有 是不是 要不要 行不行 好不好 为什么 问一下 怎么 怎样 如何 哪里 哪儿 哪家 哪个 哪些 哪天 在哪 去哪 什么 多久 多少 几点 几号 可以 没有 请问 求问 求购 出售 附近 一下 推荐 需要 应该 想要 有人 知道 一个 一台 一辆 一张 便宜 比较 好的 如果 或者 还是'.split(' ')
// Of these only the words that ask how, where, what, why and when leave a question about single characters. The others
// stand in phrases that are meant as they are: "一个人", "多少钱". "可以" asks where one character is on either side: "猫可以养吗".
const QUESTIONS = /^(.)可以(?=.吗)|在哪儿|去哪儿|怎么[样办走去]?|为什么|什么时候|怎样|如何|哪里|哪儿|在哪|去哪|什么/g
const LITTLE = /([的了吗呢吧啊着过还也都就很太和与跟我你谁那这哪])/
const VERBS = '给到在去来找想要求办买卖出收用带能会可有是个台张辆'
// These say where, how or how much. Beside a known word they are no part of it, and alone they ask for nothing.
const PARTICLES = '把被让从对向里上下内外前后中没不又再最更等为以而及或但并才只别将些们么呀嘛哦啦得地之其此每各某好坏贵多少'
const ASIDE = VERBS + PARTICLES
// What may stand beside a word with a wrong character: "打役苗".
const BESIDE_SLIP = ASIDE + '打借换修租约补查'
// These mean their line only alone or in a phrase of the lists: "break up", "are you free", "show me", "hard drive".
// "stationary" is a slip only alone: a "stationary bike" is no stationery.
const ALONE = new Set(['break', 'free', 'show', 'tip', 'hour', 'master', 'drive', 'extension', 'defense', 'stationary'])
const SMALL = new Set('a an the to in on at of for and or with from by is are am be do does did can could i my me we you your it how where what when which who why near best good any some get buy sell need want looking please'.split(' '))

const runOf = (run: string, near: string[] = []): Piece => ({ own: pairsOf(run), same: [], near, typed: run, run: run.length > 2 ? run : undefined })

/** Reads letters as pinyin, all of them: "headache" is no 打车 for the syllables at its end. The fewest words count. */
function wordsInPinyin(letters: string, all: Known, typed = letters): Piece[] {
  const text = blur(letters), best: (string[][] | null)[] = Array(text.length + 1).fill(null)
  best[text.length] = []
  for (let i = text.length - 1; i >= 0; i--) {
    for (let j = i + 1; j <= text.length; j++) {
      const words = all.sounds.get(text.slice(i, j)), rest = best[j]
      if (words && rest && (!best[i] || rest.length + 1 < best[i]!.length)) best[i] = [words, ...rest]
    }
  }
  return (best[0] ?? []).map(words => ({ own: [letters], same: [], near: words.slice(0, 2), typed }))
}

/**
 * What a run with a wrong character stands for: known words that sound like a stretch of it and share a character with
 * it in the same place. What is left of the run has to be a word or say nothing. The longest stretches come first.
 */
function soundsLike(run: string, all: Known): string[] {
  if (/^[不没]/.test(run)) return []
  const found: string[] = [], loose = (part: string) => all.other.has(part) || Array.from(part).every(c => BESIDE_SLIP.includes(c))
  for (let length = Math.min(5, run.length); length > 1; length--) {
    for (let i = 0; i + length <= run.length; i++) {
      const part = run.slice(i, i + length)
      if (!loose(run.slice(0, i)) || !loose(run.slice(i + length))) continue
      found.push(...(all.sounds.get(pinyinOf(part)) ?? []).filter(word => Array.from(word).some((c, at) => c === part[at])))
    }
  }
  return unique(found).slice(0, 2)
}

function cutChinese(text: string, all: Known): Piece[] {
  const pieces: Piece[] = []
  const add = (word: string) => pieces.push({ own: [word], same: all.other.get(word)!, near: [] })
  // A little word stays with a single character beside it that is no word: "哪吒", "成都". Else it is cut, as is one that
  // ends a question: "养吗".
  const runsOf = (loose: string) => {
    const parts = loose.split(LITTLE), runs = [''], lone = (run: string) => run.length === 1 && !all.other.has(run) && !ASIDE.includes(run)
    parts.forEach((part, i) => {
      const before = i % 2 === 1 && !/[吗呢吧啊]/.test(part) && lone(parts[i - 1]), behind = i % 2 === 1 && lone(parts[i + 1])
      if (i % 2 === 1 && !before) runs.push('')
      if (i % 2 === 0 || before || behind) runs[runs.length - 1] += part
      if (before && !behind) runs.push('')
    })
    return runs
  }
  // What stands between two known words or question words.
  const close = (loose: string) => {
    for (let run of runsOf(loose)) {
      while (run.length > 2 && VERBS.includes(run[0])) run = run.slice(1)
      while (run.length > 2 && VERBS.includes(run.slice(-1))) run = run.slice(0, -1)
      if (Array.from(run).every(c => ASIDE.includes(c))) continue
      // The thing stands at the end: "本田车", "宜家床".
      const thing = run.length !== 2 && all.other.has(run.slice(-1)) ? run.slice(-1) : ''
      if (thing) run = run.slice(0, -1)
      if (run.length > 1) pieces.push(runOf(run, soundsLike(run, all)))
      if (thing) add(thing)
    }
  }
  // Known words, longest first, each with what stands loose before and behind it.
  const cuts: { text: string; known?: boolean }[] = [{ text: '' }]
  const longest = (from: number) => {
    let length = Math.min(7, text.length - from)
    while (length > 1 && !all.other.has(text.slice(from, from + length))) length--
    return length
  }
  for (let i = 0; i < text.length;) {
    let length = longest(i)
    // "和平板" is "和" and "平板", not "和平".
    if (all.usual.has(text.slice(i, i + length)) && LITTLE.test(text[i]) && longest(i + 1) >= length) length = 1
    const asking = length > 1 ? undefined : ASKING.find(word => text.startsWith(word, i))
    if (length > 1) cuts.push({ text: text.slice(i, i + length), known: true }, { text: '' })
    else if (asking) cuts.push({ text: '' })
    else cuts[cuts.length - 1].text += text[i]
    i += length > 1 ? length : asking?.length ?? 1
  }
  // One character left over beside a known word belongs to it: "李老师", "手机壳". "张" is a name too.
  const beside = (loose: string, last: boolean) => {
    const one = loose.slice(...(last ? [-1] : [0, 1])), others = last ? loose.slice(0, -1) : loose.slice(1)
    const stays = !one || LITTLE.test(one) || all.other.has(one) || (ASIDE.includes(one) && (one !== '张' || !!others))
    return stays || Array.from(others).some(c => !LITTLE.test(c) && !ASIDE.includes(c)) ? '' : one
  }
  const whole = cuts.map((cut, i) => {
    if (!cut.known) return ''
    const before = beside(cuts[i - 1].text, true), behind = beside(cuts[i + 1].text, false)
    if (before) cuts[i - 1].text = ''
    if (behind) cuts[i + 1].text = ''
    return before + cut.text + behind
  })
  cuts.forEach((cut, i) => {
    if (!cut.known) close(cut.text)
    else if (whole[i] === cut.text) add(cut.text)
    else pieces.push({ own: [whole[i]], same: [], near: [], parts: [cut.text], partsSame: all.other.get(cut.text)! })
  })
  return pieces
}

/** "wi-fi" as "wifi". */
const unsigned = (text: string) => text.replace(/[-.']/g, '')
/** "i20" is written "I-20", "cs225" "CS 225", "hmart" "H Mart", "ohare" "O'Hare", "nodejs" "node.js". */
const written = (token: string, isKnown = false) => {
  if (/^\d+[.,]/.test(token)) return [token]
  const plain = unsigned(token), cut = /^([a-z]{1,4})(\d+[a-z]?)$/.exec(plain) ?? (isKnown ? null : /^([a-z])([a-z]{4,})$/.exec(plain))
  return unique([...(token === plain ? [] : [token.replace(/[-.']/g, GAP)]), plain, ...(cut ? [cut[1] + GAP + cut[2]] : [])])
}

/** What stands together in other letters than Chinese. A sign that is part of a word stays with it. */
const TOKEN = new RegExp([
  '\\d+(?:[:/.,]\\d+)+(?=(?:[ap]m)?(?![a-z0-9]))', // 10:30, 24/7, 3.5
  '[a-z]/[a-z](?![a-z0-9])|[a-z]{1,2}&[a-z]{1,2}(?![a-z0-9])|[a-z]{1,2}[+#]+(?![a-z+#])', // w/d, h&m, c++, c#
  '[a-z0-9\\u00df-\\u024f]+(?:[\'._-][a-z0-9\\u00df-\\u024f]+)*', // node.js, save_20
  '[\\u0370-\\u1fff\\u2070-\\u2fff\\u3040-\\u4dff\\ua000-\\uffff]+', // the words of other scripts, and emoji
].join('|'), 'g')

function cutLatin(text: string, all: Known): Piece[] {
  const isListed = (word: string) => all.latin.has(word) || all.right.has(word), isKnown = (word: string) => all.latin.has(word) || all.other.has(word)
  // stem() leaves an s behind i and u ("tennis", "campus"): "taxis" is known by the word in the lists.
  const tokens = (text.match(TOKEN) ?? []).map(token => (/[iu]s$/.test(token) && isListed(token.slice(0, -1)) ? token.slice(0, -1) : token))
  const pieces: Piece[] = [], small = (token: string) => SMALL.has(token.replace(/'s$/, ''))
  // Every token as the lists would spell it. A hyphen that they do not have may stand for a space: "part-time job".
  const readings = (token: string) => [stem(token), stem(unsigned(token)), stems(token.replace(/-/g, ' '))]
  const fixed = tokens.map(token => {
    const [word, bare, apart] = readings(token)
    if (small(token) || isKnown(word)) return word
    return isKnown(bare) ? bare : LETTERS.test(word) ? meant(word, all) ?? word : apart
  })
  const spelt = tokens.map((token, i) => readings(token).includes(fixed[i]))
  for (let i = 0; i < tokens.length;) {
    // A subject and its number are one course ("math 221", "cs 225"), and one letter belongs to the word behind it ("h mart").
    // "is" is a subject only where nothing but its number stands beside it, not in "is 100 dollars too much".
    const subject = !small(tokens[i]) || (tokens.length === 2 && /^is \d{3}$/.test(tokens.join(' ')))
    if (i + 1 < tokens.length && subject && /^[a-z]{2,4} \d{2,3}$|^[a-z] [a-z]{3,}$/.test(`${tokens[i]} ${tokens[i + 1]}`)) {
      pieces.push({ own: written(tokens[i] + tokens[i + 1]), same: [], near: [] }); i += 2; continue
    }
    let length = Math.min(4, tokens.length - i)
    while (length > 0 && !all.other.has(fixed.slice(i, i + length).join(' '))) length--
    const typed = tokens.slice(i, i + length).join(' '), key = fixed.slice(i, i + length).join(' ')
    if (length && spelt.slice(i, i + length).every(Boolean)) {
      const parts = key.includes(' ') ? typed.split(/[ -]/).filter(token => token.length > 2 && !small(token)).flatMap(looked) : []
      const bare: Piece['bare'] = stems(typed) === key ? undefined : [typed, key]
      pieces.push({ own: length > 1 ? unique([typed, key]) : bare ? unique(looked(typed).flatMap(word => written(word, true))) : looked(typed), same: all.other.get(key)!, near: [], parts, bare })
    }
    else if (length) pieces.push({ own: [typed], same: [], near: [key], typed })
    else if (!small(tokens[i])) {
      const listed = isListed(fixed[i]), heard = /^[a-z]{4,}$/.test(tokens[i]) && !listed ? wordsInPinyin(tokens[i], all) : []
      const own = unique(looked(tokens[i]).flatMap(word => written(word, listed))), right = spelt[i]
      pieces.push(...(heard.length ? heard : [{ own, same: [], near: right ? [] : [fixed[i]], typed: right && listed ? undefined : tokens[i] }]))
    }
    i += length || 1
  }
  return pieces
}

/** One question word or sign where a text begins, and where it ends. */
const ASKED = `[^a-z0-9\\u4e00-\\u9fff]|${ASKING.join('|')}|${LITTLE.source}|[${ASIDE}]`, SMALLS = [...SMALL].join('|')
const LEADING = new RegExp(`^(?:(?:${SMALLS})(?![a-z0-9'])|${ASKED})`), TRAILING = new RegExp(`(?:[^a-z0-9'](?:${SMALLS})|${ASKED})$`)
function without(word: RegExp, text: string): string {
  for (let shorter = text.replace(word, ''); shorter !== text; shorter = text.replace(word, '')) text = shorter
  return text
}
/** The text without the question words around it. What stands outside the pieces and is no question word stays. */
function askedIn(text: string, pieces: Piece[]): string {
  const spans = pieces.map(piece => piece.run ?? piece.own[0]).filter(word => text.includes(word)).map(word => [text.indexOf(word), text.lastIndexOf(word) + word.length])
  if (!spans.length) return text
  const from = Math.min(...spans.map(([start]) => start)), to = Math.max(...spans.map(([, end]) => end))
  return without(LEADING, text.slice(0, from)) + text.slice(from, to) + without(TRAILING, text.slice(to))
}

/** "100路在哪", "8843表": of what stands behind a number only these make it a name. "100元" and "225课" ask for the number. */
const NUMBER_OF = new RegExp(`(^|[^a-z0-9.,:/_-])(\\d{3,})([路线号表税])(?=[^a-z0-9\\u4e00-\\u9fff]*(?:$|${ASKING.join('|')}))`, 'g')
/** A short word and a space before a number may be the subject of a course or the name of a form: "ds 160表". */
const SUBJECT = /(?:^|[^a-z])[a-z]{2,4} $/

/** "哪吒2": a small number belongs to the word it stands beside, which counts alone where nobody writes both. */
function numbered(piece: Piece | undefined, before: string, behind: string, text: string) {
  if (!piece || piece.run) return
  const [word] = piece.own, whole = before + word + behind
  if (!text.includes(whole)) return
  piece.parts = [...(piece.parts ?? []), word]
  piece.partsSame = [...(piece.partsSame ?? []), ...piece.same]
  piece.own = [whole]
  piece.same = []
}

export function readQuery(query: string): SearchQuery {
  const all = knownWords(), said = bounded(query), text = shortened(fold(said).trim().replace(/\s+/g, ' '))
  // Pinyin with a space between the syllables: read as one word when none of its parts is a word of its own.
  const apart = /^[a-z]+(?: [a-z]+)+$/.test(text) && !text.split(' ').some(w => SMALL.has(w) || all.latin.has(stem(w)) || all.other.has(stem(w)))
  let pieces = apart ? wordsInPinyin(text.replace(/ /g, ''), all, text) : [], rest = pieces.length ? '' : tight(text)
  // Numbers, signs and the units of a date and nothing else ("24/7", "10:30", "13日"): a part of it says nothing.
  if (/\d/.test(rest) && !/[a-z\u4e00-\u9fff]/.test(rest.replace(/[年月日号点时分秒半]/g, ''))) {
    pieces = [{ own: [rest], same: [], near: [] }]
    rest = ''
  }
  // A day stands together in any question: "2月13日", "2月13号".
  rest = rest.replace(/(\d+月\d+)[日号]?/g, (_, day) => { pieces.push({ own: [day], same: [], near: [] }); return ' ' })
  rest = rest.replace(NUMBER_OF, (typed, before, number, one, at, whole) => {
    if (SUBJECT.test(whole.slice(0, at) + before)) return typed
    pieces.push({ own: [number + one], same: [], near: [], parts: NO_ANSWER.test(number) ? [] : [number] })
    return `${before} `
  })
  for (const word of all.mixed) if (rest.includes(word)) { rest = rest.replace(word, ' '); pieces.push({ own: [word], same: all.other.get(word)!, near: [] }) }
  const parts = rest.match(/[\u4e00-\u9fff]+|[^\u4e00-\u9fff]+/g) ?? [], small = (part?: string): part is string => /^\d{1,2}$/.test(part ?? '')
  parts.forEach((part, i) => {
    if (small(part)) return
    const cut = HAN.test(part) ? cutChinese(part, all) : cutLatin(part, all)
    if (HAN.test(part) && small(parts[i + 1])) numbered(cut[cut.length - 1], '', parts[i + 1], rest)
    else if (HAN.test(part) && i === 1 && small(parts[0])) numbered(cut[0], parts[0], '', rest)
    pieces.push(...cut)
  })
  // Of Chinese and a number only the number is left: what stands beside it is asked for too ("8843表"), or all of it.
  if (HAN.test(text) && pieces.length && pieces.every(piece => /^\d+$/.test(piece.own[0]))) {
    const beside = (text.match(/[\u4e00-\u9fff]+/g) ?? []).map(part => without(TRAILING, without(LEADING, part))).filter(Boolean)
    pieces = beside.length ? [...pieces, ...beside.map(word => ({ own: [word], same: all.other.get(word) ?? [], near: [] }))] : [{ own: [text], same: [], near: [] }]
  }
  let asked = ''
  if (!pieces.length && text) {
    // "税怎么报" asks about single characters, with their number if they have one ("3路"). A pair of them would hold a part
    // of the question word, which every question has. "人" and "钱" alone are in too many topics. Nothing but small words
    // ("不在", "how much", "怎么办"): ask for them as they stand.
    const whole = unmarked(tight(text)) || text, left = whole.replace(QUESTIONS, '$1 ')
    const single = left === whole ? [] : (left.match(/\d*[\u4e00-\u9fff]/g) ?? []).filter(c => !LITTLE.test(c) && !ASIDE.includes(c.slice(-1)))
    if (single.length && !/^[人钱]$/.test(single.join(''))) {
      pieces = single.map(c => ({ own: [c], same: all.other.get(c) ?? [], near: [] }))
      asked = whole
    }
    else pieces = [/[^\u4e00-\u9fff]/.test(whole) || (left !== whole && !single.length) ? { own: [whole], same: [], near: [] } : runOf(whole)]
  }
  pieces = pieces.filter((p, i) => pieces.findIndex(o => o.own[0] === p.own[0] && o.near[0] === p.near[0]) === i).slice(0, MOST_PIECES)
  if (pieces.length > 1) for (const piece of pieces) if (ALONE.has(piece.own[0])) Object.assign(piece, { same: [], near: [], typed: undefined })
  const typed = said.trim().toLowerCase(), [first] = pieces
  return {
    said, text, pieces, asked: asked || askedIn(tight(text), pieces), typed: unique(typed.split(/\s+/).filter(word => fold(word) !== word)),
    plain: !first || (pieces.length < 2 && typed === text && first.own.length < 2 && first.own[0] === text && !first.near.length
      && (HAN.test(text) || !first.same.length || SEARCH_SYNONYMS.some(([key]) => key.toLowerCase() === text))),
  }
}

/** Whether one word, or one phrase of the lists, is all that was typed. */
export function isWord({ text, pieces }: SearchQuery): boolean {
  const all = unmarked(tight(text)), [own] = pieces.map(piece => piece.own)
  return pieces.length === 1 && (!/[ \u4e00-\u9fff]/.test(all) || (own[0] === all && knownWords().other.has(own[own.length - 1])))
}

// ---- what was meant -------------------------------------------------------------------------------------------------
const PINYIN = new RegExp(`^(?:${syllables.map(([syllable]) => syllable).join('|')})+$`)
/**
 * Whether a piece is an English word that no list has, long enough for the rows to say what was meant by it. Of up to
 * six letters too many right words are a step apart.
 */
export const isUnknown = ({ near, typed = '' }: Piece) => !near.length && /^[a-z]{7,20}$/.test(typed) && !PINYIN.test(typed)
/** Other words for the guesses of a piece. */
export const calledBesides = ({ near }: Piece) => unique(near.flatMap(word => knownWords().other.get(word) ?? [])).filter(word => !near.includes(word))
/** The query with the guesses in the place of `missing`, the pieces that nothing holds. */
export function adopted(query: SearchQuery, missing: Piece[]): SearchQuery {
  // One word in pinyin may stand for several pieces.
  const put = (text: string) => missing.reduce((all, { typed }) =>
    all.replace(typed!, () => missing.filter(piece => piece.typed === typed).map(piece => piece.near[0]).join('')), text)
  return {
    ...query, text: put(query.text), asked: put(query.asked), typed: [], plain: false,
    pieces: query.pieces.map(piece => (missing.includes(piece) ? { own: piece.near, same: calledBesides(piece), near: [] } : piece)),
  }
}
/** A piece in the letters and characters the reader used, where folding left each in its place. */
export function asTyped({ said }: SearchQuery, { typed = '' }: Piece): string {
  const folded = fold(said), at = folded.length === said.length ? folded.indexOf(typed) : -1
  return at < 0 ? typed : said.slice(at, at + typed.length)
}
