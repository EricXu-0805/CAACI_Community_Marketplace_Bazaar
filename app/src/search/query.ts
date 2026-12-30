/*
 * What somebody typed into a search box, cut into the things that are asked for.
 *
 * Several words, a whole question, pinyin, traditional characters or a slip all become a few pieces. terms.ts asks the
 * server for rows that hold any of them, and order.ts puts what comes back in order by how many a row holds and where.
 */
import { SEARCH_SYNONYMS } from '../utils'
import { SYLLABLES, TRADITIONAL } from './tables'
import { RIGHT, SAME_LIST, USUAL, WORDS } from './words'

/** One thing the query asks for. */
export interface Piece {
  /** As typed, and other ways to write the same. A row has the piece if it holds any of them. */
  own: string[]
  /** The same meaning in other words, from words.ts and SEARCH_SYNONYMS. Counts a little less. */
  same: string[]
  /** What was probably meant. Counts less, and for Chinese only when no row holds the piece itself. */
  near: string[]
  /** Words inside the piece that mean something alone: "老师" in "李老师", "car" in "car insurance". See order.ts. */
  parts?: string[]
  /** Other words for them. */
  partsSame?: string[]
  /** Chinese that no list knows: `own` is every two characters of it, and a row may hold a part. */
  run?: string
  /** Second try: a row has the piece if characters of this sound stand in it side by side. */
  sound?: string[]
  /** Second try: a row has the piece if a word of it is this one but for a letter or two. */
  letters?: string
}

export interface SearchQuery {
  /** The whole query as fold() leaves it. */
  text: string
  /** The same without the question words at its two ends. */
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
// "tips" are advice, a "tip" may be money.
const stem = (word: string) => word.length < 4 || word === 'tips' || /[._\d]/.test(word) ? word : word.replace(/'s?$/, '').replace(/ies$/, 'y').replace(/(ss|sh|ch|x)es$/, '$1').replace(/([^su'i])s$/, '$1')
const stems = (phrase: string) => phrase.split(' ').map(stem).join(' ')
// What to look for: the stem, as long as the typed word begins with it.
const looked = (word: string) => word.startsWith(stem(word)) ? stem(word) : word

interface Known {
  /** A word or phrase to what else it is called: the rest of its line in words.ts and its synonyms. */
  other: Map<string, string[]>
  /** The sound of each Chinese word to the words that have it. */
  sounds: Map<string, string[]>
  /** Every single Latin word that stands in the lists, for the ones that are misspelt. */
  latin: Set<string>
  /** The few words written in both scripts ("sim卡"). */
  mixed: string[]
  /** Words that are cut whole and mean nothing here. */
  usual: Set<string>
  /** Words that are no slip of a known one, whatever they sound or look like. */
  right: Set<string>
}
let known: Known | null = null
function knownWords(): Known {
  if (known) return known
  const usual = new Set(fold(USUAL).trim().split(/\s+/)), right = new Set(RIGHT.trim().split(/\s+/))
  const { other, sounds: heard, latin, mixed } = known = { other: new Map(), sounds: new Map(), latin: new Set(), mixed: [], usual, right } as Known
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
    // A line without Chinese only says which words are no slips.
    for (const [word, sound] of members) {
      if (chinese.length) add(word, chinese, sound)
      else if (!other.has(stem(word))) { other.set(stem(word), []); right.add(stem(word)) }
    }
  }
  for (const [word, key] of SAME_LIST) add(word, SEARCH_SYNONYMS.find(([listed]) => listed === key)![1])
  for (const [key, list] of SEARCH_SYNONYMS) {
    add(key.toLowerCase(), list.map(w => w.toLowerCase()))
    list.join(' ').toLowerCase().split(' ').map(stem).forEach(part => /^[a-z]{5,}$/.test(part) && latin.add(part))
    // A Chinese word that stands in a list is a word, whatever else sounds like it.
    for (const word of list) if (/^[\u4e00-\u9fff]{2,}$/.test(word) && !other.has(word)) other.set(word, [])
  }
  for (const word of usual) if (!other.has(word)) other.set(word, [])
  return known
}

/** One wrong letter in a word of six, two in a word of eight, or the same letters in another order. */
export function misspelt(word: string, words: Iterable<string>): string | undefined {
  const letters = (w: string) => Array.from(w).sort().join('')
  let best: string | undefined, least = word.length < 8 ? 2 : 3
  for (const other of words) {
    if (word.length < 5 || Math.max(other.length, word.length) < 6 || Math.abs(other.length - word.length) > 2) continue
    let row = Array.from({ length: other.length + 1 }, (_, i) => i)
    for (let i = 1; i <= word.length; i++) {
      const next = [i]
      for (let j = 1; j <= other.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (word[i - 1] === other[j - 1] ? 0 : 1))
      row = next
    }
    const wrong = letters(other) === letters(word) ? 0 : row[other.length]
    if (wrong < least) { best = other; least = wrong }
  }
  return best
}
/** The known word that was meant. Few get the first letter wrong, but many a right word differs from another only there. */
const meant = (word: string, all: Known) =>
  misspelt(word, [...all.latin].filter(other => other[0] === word[0] || (other[0] === word[1] && other[1] === word[0])))

// ---- cutting -------------------------------------------------------------------------------------------------------
// What a question is made of besides the thing it asks about. The first two end a word wherever they stand, unless a
// known word holds them; the verbs only leave the ends of what is left: "想买冬天穿" asks for "冬天穿", but "佳能" is a word.
const ASKING = '多长时间 什么时候 可不可以 怎么样 怎么办 怎么走 怎么去 能不能 有没有 是不是 要不要 行不行 好不好 为什么 问一下 怎么 怎样 如何 哪里 哪儿 哪家 哪个 哪些 哪天 在哪 去哪 什么 多久 多少 几点 几号 可以 没有 请问 求问 求购 出售 附近 一下 推荐 需要 应该 想要 有人 知道 一个 一台 一辆 一张 便宜 比较 好的 如果 或者 还是'.split(' ')
const LITTLE = /([的了吗呢吧啊着过还也都就很太和与跟我你谁那这哪])/
const VERBS = '给到在去来找想要求办买卖出收用带能会可有是个台张辆'
// These say where, how or how much. Beside a known word they are no part of it, and alone they ask for nothing.
const PARTICLES = '把被让从对向里上下内外前后中没不又再最更等为以而及或但并才只别将些们么呀嘛哦啦得地之其此每各某好坏贵多少'
const ASIDE = VERBS + PARTICLES
// These mean their line only alone or in a phrase of the lists: "break up", "are you free", "show me", "hard drive".
const ALONE = new Set(['break', 'free', 'show', 'tip', 'hour', 'master', 'drive', 'extension', 'defense'])
const SMALL = new Set('a an the to in on at of for and or with from by is are am be do does did can could i my me we you your it how where what when which who why near best good any some get buy sell need want looking please'.split(' '))

const runOf = (run: string, near: string[] = []): Piece => ({ own: pairsOf(run), same: [], near, run: run.length > 2 ? run : undefined })

/** Reads letters as pinyin: known words, with syllables between them that belong to none. */
function wordsInPinyin(letters: string, all: Known): Piece[] {
  const text = blur(letters), valid = new Set(syllables.map(([s]) => blur(s)))
  // best[i]: the reading of text.slice(i) that leaves the fewest letters to no word.
  const best: ({ left: number; words: string[][] } | null)[] = Array(text.length + 1).fill(null)
  best[text.length] = { left: 0, words: [] }
  for (let i = text.length - 1; i >= 0; i--) {
    for (let j = i + 1; j <= text.length; j++) {
      const rest = best[j], part = text.slice(i, j), words = all.sounds.get(part), now = best[i]
      if (!rest || (!words && !valid.has(part))) continue
      const next = words ? { left: rest.left, words: [words, ...rest.words] } : { left: rest.left + part.length, words: rest.words }
      if (!now || next.left < now.left || (next.left === now.left && next.words.length < now.words.length)) best[i] = next
    }
  }
  return (best[0]?.words ?? []).map(words => ({ own: [letters], same: [], near: words.slice(0, 2) }))
}

/** Where the right words stand in a run. */
const rightIn = (run: string, all: Known) => Array.from(run).flatMap((_, from) =>
  [2, 3, 4].map(length => [from, from + length]).filter(([, to]) => to <= run.length && all.right.has(run.slice(from, to))))

function cutChinese(text: string, all: Known): Piece[] {
  const pieces: Piece[] = []
  const add = (word: string) => pieces.push({ own: [word], same: all.other.get(word)!, near: [] })
  // A little word stays with a single character beside it that is no word: "哪吒", "成都". Else it is cut.
  const runsOf = (loose: string) => {
    const parts = loose.split(LITTLE), runs = [''], lone = (run: string) => run.length === 1 && !all.other.has(run) && !ASIDE.includes(run)
    parts.forEach((part, i) => {
      const before = i % 2 === 1 && lone(parts[i - 1]), behind = i % 2 === 1 && lone(parts[i + 1])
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
      // A wrong character that sounds alike: the longest stretch of the run that sounds like a known word. A stretch
      // that is a right word or cuts through one is no slip.
      let near: string[] = []
      const right = rightIn(run, all)
      for (let length = Math.min(5, run.length); length > 1 && !near.length; length--) {
        for (let i = 0; i + length <= run.length && !near.length; i++) {
          const holds = (from: number, to: number) => i <= from && to <= i + length && to - from < length
          if (right.some(([from, to]) => from < i + length && i < to && !holds(from, to))) continue
          near = all.sounds.get(pinyinOf(run.slice(i, i + length))) ?? []
        }
      }
      if (run.length > 1) pieces.push(runOf(run, near.slice(0, 2)))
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

/** "i20" is written "I-20", "cs225" "CS 225", "hmart" "H Mart", "ohare" "O'Hare", "nodejs" "node.js". */
const written = (token: string, isKnown = false) => {
  if (/^\d+[.,]/.test(token)) return [token]
  const plain = token.replace(/[-.']/g, ''), cut = /^([a-z]{1,4})(\d+[a-z]?)$/.exec(plain) ?? (isKnown ? null : /^([a-z])([a-z]{4,})$/.exec(plain))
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
  const pieces: Piece[] = [], tokens: string[] = text.match(TOKEN) ?? [], small = (token: string) => SMALL.has(token.replace(/'s$/, ''))
  // Every token as the lists would spell it.
  const fixed = tokens.map(token => {
    const word = stem(token)
    return !LETTERS.test(word) || small(token) || all.latin.has(word) || all.other.has(word) ? word : meant(word, all) ?? word
  })
  for (let i = 0; i < tokens.length;) {
    // A subject and its number are one course ("math 221", "cs 225"), and one letter belongs to the word behind it ("h mart").
    if (i + 1 < tokens.length && !small(tokens[i]) && /^[a-z]{2,4} \d{2,3}$|^[a-z] [a-z]{3,}$/.test(`${tokens[i]} ${tokens[i + 1]}`)) {
      pieces.push({ own: written(tokens[i] + tokens[i + 1]), same: [], near: [] }); i += 2; continue
    }
    let length = Math.min(4, tokens.length - i)
    while (length > 0 && !all.other.has(fixed.slice(i, i + length).join(' '))) length--
    const typed = tokens.slice(i, i + length).join(' '), key = fixed.slice(i, i + length).join(' ')
    if (length && stems(typed) === key) {
      const parts = length > 1 ? tokens.slice(i, i + length).filter(token => token.length > 2 && !small(token)).map(looked) : []
      pieces.push({ own: length > 1 ? unique([typed, key]) : [looked(typed)], same: all.other.get(key)!, near: [], parts })
    }
    else if (length) pieces.push({ own: [typed], same: [], near: [key] })
    else if (!small(tokens[i])) {
      const heard = /^[a-z]{4,}$/.test(tokens[i]) && !all.latin.has(fixed[i]) ? wordsInPinyin(tokens[i], all) : []
      pieces.push(...(heard.length ? heard : [{ own: written(looked(tokens[i]), all.latin.has(fixed[i])), same: [], near: fixed[i] === stem(tokens[i]) ? [] : [fixed[i]] }]))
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

export function readQuery(query: string): SearchQuery {
  const all = knownWords(), said = bounded(query), text = shortened(fold(said).trim().replace(/\s+/g, ' '))
  // Pinyin with a space between the syllables: read as one word when none of its parts is a word of its own.
  const apart = /^[a-z]+(?: [a-z]+)+$/.test(text) && !text.split(' ').some(w => SMALL.has(w) || all.latin.has(stem(w)) || all.other.has(stem(w)))
  let pieces = apart ? wordsInPinyin(text.replace(/ /g, ''), all) : [], rest = pieces.length ? '' : tight(text)
  // Numbers, signs and the units of a date and nothing else ("24/7", "10:30", "13日"): a part of it says nothing.
  if (/\d/.test(rest) && !/[a-z\u4e00-\u9fff]/.test(rest.replace(/[年月日号点时分秒半]/g, ''))) {
    pieces = [{ own: [rest], same: [], near: [] }]
    rest = ''
  }
  // A day stands together in any question: "2月13日", "2月13号".
  rest = rest.replace(/(\d+月\d+)[日号]?/g, (_, day) => { pieces.push({ own: [day], same: [], near: [] }); return ' ' })
  for (const word of all.mixed) if (rest.includes(word)) { rest = rest.replace(word, ' '); pieces.push({ own: [word], same: all.other.get(word)!, near: [] }) }
  for (const part of rest.match(/[\u4e00-\u9fff]+|[^\u4e00-\u9fff]+/g) ?? []) pieces.push(...(HAN.test(part) ? cutChinese(part, all) : cutLatin(part, all)))
  // Of Chinese and a number only the number is left: it alone says something else.
  if (HAN.test(text) && pieces.length && pieces.every(piece => /^\d+$/.test(piece.own[0]))) pieces = [{ own: [text], same: [], near: [] }]
  // Nothing but small words ("不在", "how much"): ask for them as they stand.
  if (!pieces.length && text) pieces = [/[^\u4e00-\u9fff]/.test(text) ? { own: [text], same: [], near: [] } : runOf(text)]
  pieces = pieces.filter((p, i) => pieces.findIndex(o => o.own[0] === p.own[0] && o.near[0] === p.near[0]) === i).slice(0, MOST_PIECES)
  if (pieces.length > 1) for (const piece of pieces) if (ALONE.has(piece.own[0])) piece.same = []
  // What the word that was meant is called besides.
  for (const piece of pieces) piece.near = unique([...piece.near, ...piece.near.flatMap(word => all.other.get(word) ?? [])])
  const typed = said.trim().toLowerCase(), [first] = pieces
  return {
    text, pieces, asked: askedIn(tight(text), pieces), typed: unique(typed.split(/\s+/).filter(word => fold(word) !== word)),
    plain: !first || (pieces.length < 2 && typed === text && first.own.length < 2 && first.own[0] === text && !first.near.length
      && (HAN.test(text) || !first.same.length || SEARCH_SYNONYMS.some(([key]) => key.toLowerCase() === text))),
  }
}

// ---- a second try --------------------------------------------------------------------------------------------------
let characters: Map<string, string[]> | null = null
/** The common characters by their sound. The first 40 rows of GB 2312 are these 3,755. */
function charactersOf(sound: string): string[] {
  if (!characters) {
    characters = new Map()
    for (let row = 0xb0; row < 0xd8; row++) {
      for (const character of new TextDecoder('gbk').decode(Uint8Array.from({ length: 188 }, (_, i) => (i % 2 ? 0xa1 + (i >> 1) : row)))) {
        const list = characters.get(soundOf(character))
        if (list) list.push(character)
        else characters.set(soundOf(character), [character])
      }
    }
  }
  return characters.get(sound) ?? []
}
/** Older browsers have no Segmenter. */
const guesses = hears && 'Segmenter' in Intl && typeof TextDecoder !== 'undefined'
/** The words of two characters with this sound that stand in the dictionary the browser cuts Chinese text with. */
function wordsOf(one: string, two: string): string[] {
  const lines = charactersOf(one).flatMap(a => charactersOf(two).map(b => a + b)).join('\n')
  return Array.from(new Intl.Segmenter('zh', { granularity: 'word' }).segment(lines)).filter(s => s.index % 3 === 0 && s.segment.length === 2).map(s => s.segment)
}
/** The syllables of a word in pinyin, eight at most: each one more is a dictionary to look through. */
function syllablesIn(letters: string): string[] {
  const valid = new Set(syllables.map(([s]) => s)), best: (string[] | null)[] = Array(letters.length + 1).fill(null)
  best[letters.length] = []
  for (let i = letters.length - 1; i >= 0; i--) {
    for (let j = i + 1; j <= Math.min(letters.length, i + 6); j++) {
      const rest = best[j], part = letters.slice(i, j)
      if (rest && valid.has(part) && (!best[i] || rest.length + 1 < best[i]!.length)) best[i] = [blur(part), ...rest]
    }
  }
  return (best[0] ?? []).slice(0, 8)
}
/**
 * For a query that brought nothing. Chinese goes out character by character, pinyin as the words it may stand for, and
 * other Latin words in parts, as one part of a misspelt word is right. What comes back is then held against the sound
 * and against the word. Null where there is nothing to try.
 */
export function secondTry(query: SearchQuery): SearchQuery | null {
  const all = knownWords()
  const pieces = query.pieces.flatMap((piece): Piece[] => {
    const typed = piece.run ?? piece.own[0], blank = { same: [], near: [] }
    if (all.right.has(typed) || rightIn(typed, all).length) return []
    if (hears && /^[\u4e00-\u9fff]{2,}$/.test(typed)) return [{ own: Array.from(typed), sound: Array.from(typed, soundOf), ...blank }]
    const sound = guesses && LETTERS.test(typed) ? syllablesIn(typed) : []
    const words = turns(sound.slice(1).map((two, i) => wordsOf(sound[i], two)))
    if (words.length) return [{ own: words, sound, ...blank }]
    const size = Math.max(3, Math.ceil(typed.length / (typed.length < 8 ? 2 : 3)))
    return /^[a-z]{5,}$/.test(typed) ? [{ own: typed.match(new RegExp(`.{3,${size}}`, 'g'))!, letters: typed, ...blank }] : []
  })
  return pieces.length ? { ...query, typed: [], pieces, plain: false } : null
}
