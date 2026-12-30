/*
 * The rows that came back, best first.
 */
import { expression, nickname } from './terms'
import { fold, HAN, misspelt, soundOf, tight, type Piece, type SearchQuery } from './query'

export interface RowText { title: string; body: string; name?: string; pinned?: boolean }
type Share = (text: string) => number

/** The share of a run of characters or syllables that stands in a text, two by two; 0 if it is less than `least`. */
function share(run: ArrayLike<string>, least: number, hasPair: (one: string, two: string) => boolean): number {
  const there = Array.from(run, () => false)
  for (let i = 0; i < run.length - 1; i++) if (hasPair(run[i], run[i + 1])) there[i] = there[i + 1] = true
  const part = there.filter(Boolean).length / run.length
  return part >= least ? part : 0
}
/** Whether a text holds any of the words. */
function holding(words: string[], listed = false): Share {
  const any = new RegExp(words.map(word => expression(word, listed)).join('|'))
  return text => (words.length && any.test(text) ? 1 : 0)
}
/** How much of a piece a text holds. */
function holdingPiece({ own, run, sound, letters }: Piece): Share {
  if (letters) return text => (misspelt(letters, text.match(/[a-z]{4,}/g) ?? []) ? 1 : 0)
  if (run) return text => share(run, 0.5, (one, two) => text.includes(one + two))
  if (!sound) return holding(own)
  return text => {
    const heard = ` ${Array.from(text, c => (HAN.test(c) ? soundOf(c) : c)).join(' ')} `
    return share(sound, 0.6, (one, two) => heard.includes(` ${one} ${two} `))
  }
}

/**
 * The rows come in the order of the server, which stays the order among equals, so the sort the visitor chose still
 * decides there. With `cut`, what holds little of the query is left out. `guess`: the row holds no word as typed and
 * no other word for one, only what was probably meant.
 */
export function rankRows<T>(rows: T[], query: SearchQuery, textOf: (row: T) => RowText, cut: boolean): { row: T; guess: boolean }[] {
  const read = (text: string) => tight(fold(text)), typed = nickname(query), author = typed && new RegExp(typed)
  const texts = rows.map(row => {
    const { title, body, name, pinned } = textOf(row)
    return { title: read(title), body: read(body), named: !!author && !!name && author.test(read(name)), pinned: !!pinned }
  })
  // Rows that hold a word as typed or another word for it. One that holds only a guess stands behind them all.
  const sure = rows.map(() => false), guess = rows.map(() => false)
  const place = (measure: Share) => texts.map(t => Math.max(measure(t.title), 0.5 * measure(t.body)))
  const hits = query.pieces.map(piece => {
    const own = place(holdingPiece(piece)), same = place(holding(piece.same, true))
    // Where somebody wrote the word as typed, perhaps with the same slip, what was meant counts half. Chinese is no
    // slip once people write it: "雨散" means "雨伞" only where nobody writes "雨散".
    const near = place(holding(piece.near, true)), part = !own.some(Boolean) ? 0.8 : HAN.test(piece.own[0]) ? 0 : 0.5
    // The word inside a longer one counts less where somebody writes the longer one, else as if it had been typed alone.
    const inside = own.some(Boolean) || same.some(Boolean) ? 0.4 : 1
    const parts = place(holding(piece.parts ?? [])), others = place(holding(piece.partsSame ?? [], true))
    return own.map((h, i) => {
      const held = Math.max(h, 0.9 * same[i], inside * Math.max(parts[i], 0.9 * others[i]), texts[i].named ? 0.5 : 0)
      if (held) sure[i] = true
      if (near[i]) guess[i] = true
      return Math.max(held, part * near[i])
    })
  })
  // The fewer rows hold a piece, the more it says. One that nobody holds says nothing about the others.
  const weights = hits.map(h => h.filter(Boolean).length).map(count => (count ? Math.log(1 + Math.max(rows.length, 20) / (1 + count)) : 0))
  const total = weights.reduce((a, b) => a + b, 0) || 1
  // Everything as typed in the title, question words too, comes before all else.
  const words = tight(query.text).split(' ')
  // Then comes what holds all of it side by side anywhere, before what holds parts.
  const together = query.pieces.length > 1 ? new RegExp(expression(query.asked)) : null
  // A number alone is no answer: "iphone 13" does not ask for everything on the 13th.
  const number = query.pieces.map(piece => /^\d+$/.test(piece.own[0])), numbers = number.every(Boolean)
  const scored = rows.map((row, i) => ({
    row, i, pinned: texts[i].pinned, sure: sure[i], whole: words.every(word => texts[i].title.includes(word)),
    together: !!together && (together.test(texts[i].title) || together.test(texts[i].body)), counts: numbers || hits.some((h, p) => h[i] && !number[p]),
    score: Math.round(hits.reduce((sum, h, p) => sum + h[i] * weights[p], 0) / total * 20) / 20,
  }))
  const least = 0.25 * Math.max(0, ...scored.map(r => r.score))
  return scored.filter(r => !cut || (r.counts && r.score > 0 && r.score >= least))
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || Number(b.whole) - Number(a.whole) || Number(b.together) - Number(a.together)
      || Number(b.sure) - Number(a.sure) || b.score - a.score || a.i - b.i)
    .map(r => ({ row: r.row, guess: guess[r.i] && !r.sure && !r.whole && !r.together }))
}
export const orderRows = <T>(...ranked: Parameters<typeof rankRows<T>>): T[] => rankRows<T>(...ranked).map(r => r.row)
