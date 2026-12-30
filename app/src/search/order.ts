/*
 * The rows that came back: which pieces of the query none of them holds, and the best first.
 */
import { expression, nickname } from './terms'
import { asTyped, calledBesides, fold, tight, type Piece, type SearchQuery } from './query'

export interface RowText { title: string; body: string; name?: string; pinned?: boolean }
type Share = (text: string) => number

const read = (text: string) => tight(fold(text))
/** Letters and digits only, so that no sign or space parts two words. */
const flat = (text: string) => text.replace(/[^\p{L}\p{N}]/gu, '')

/** The share of a run that stands in a text, two characters by two; 0 if it is less than half. */
function share(run: string, text: string): number {
  const there = Array.from(run, () => false)
  for (let i = 0; i < run.length - 1; i++) if (text.includes(run.slice(i, i + 2))) there[i] = there[i + 1] = true
  const part = there.filter(Boolean).length / run.length
  return part >= 0.5 ? part : 0
}
/** Whether a text holds any of the words. */
function holding(words: string[], listed = false): Share {
  const any = new RegExp(words.map(word => expression(word, listed)).join('|'))
  return text => (words.length && any.test(text) ? 1 : 0)
}
/** Whether an author has the nickname that was typed. */
function naming(query: SearchQuery): (name?: string) => boolean {
  const typed = nickname(query), author = typed && new RegExp(typed)
  return name => !!author && !!name && author.test(read(name))
}

/** The pieces with a guess that no row holds: not as typed, not by another word for it, and no part of it. */
export function unheld<T>(rows: T[], query: SearchQuery, textOf: (row: T) => RowText): Piece[] {
  const unsure = query.pieces.filter(piece => piece.near.length)
  if (!unsure.length) return []
  const texts = rows.map(textOf), named = naming(query)
  if (texts.some(({ name }) => named(name))) return []
  const all = texts.map(({ title, body }) => read(`${title}\n${body}`))
  return unsure.filter(({ own, same, parts = [] }) => {
    const words = [...own, ...parts.filter(part => part.length > 1)], called = holding(same, true)
    return !all.some(text => words.some(word => text.includes(word)) || called(text))
  })
}
/** For each piece that a guess stands for, as typed, the word most of the rows hold: a guess, or else another word for one. */
export function meantBy<T>(rows: T[], query: SearchQuery, missing: Piece[], textOf: (row: T) => RowText): { typed: string; meant: string }[] {
  const texts = missing.length ? rows.map(textOf).map(({ title, body }) => read(`${title}\n${body}`)) : []
  const most = (words: string[]) => words.map(word => ({ word, held: texts.filter(holding([word], true)).length }))
    .reduce((best, one) => (one.held > best.held ? one : best), { word: '', held: 0 }).word
  return missing.map(piece => ({ typed: asTyped(query, piece), meant: most(piece.near) || most(calledBesides(piece)) })).filter(pair => pair.meant)
}

/**
 * The rows come in the order of the server, which stays the order among equals, so the sort the visitor chose still
 * decides there. With `cut`, what holds little of the query is left out.
 */
export function orderRows<T>(rows: T[], query: SearchQuery, textOf: (row: T) => RowText, cut: boolean): T[] {
  const named = naming(query)
  const texts = rows.map(row => {
    const { title, body, name, pinned } = textOf(row)
    return { title: read(title), body: read(body), named: named(name), pinned: !!pinned }
  })
  const place = (measure: Share) => texts.map(t => Math.max(measure(t.title), 0.5 * measure(t.body)))
  const hits = query.pieces.map(({ own, run, same, parts = [], partsSame = [] }) => {
    const typed = place(run ? text => share(run, text) : holding(own)), other = place(holding(same, true))
    // The word inside a longer one counts less where somebody writes the longer one, else as if it had been typed alone.
    const inside = typed.some(Boolean) || other.some(Boolean) ? 0.4 : 1
    const part = place(holding(parts)), otherPart = place(holding(partsSame, true))
    return typed.map((h, i) => Math.max(h, 0.9 * other[i], inside * Math.max(part[i], 0.9 * otherPart[i]), texts[i].named ? 0.5 : 0))
  })
  // The fewer rows hold a piece, the more it says. One that nobody holds says nothing about the others.
  const weights = hits.map(h => h.filter(Boolean).length).map(count => (count ? Math.log(1 + Math.max(rows.length, 20) / (1 + count)) : 0))
  const total = weights.reduce((a, b) => a + b, 0) || 1
  // Everything as typed in the title, question words too, comes before all else.
  const words = tight(query.text).split(' ')
  // Then comes what holds all of it side by side anywhere, before what holds parts.
  const asked = query.pieces.length > 1 ? flat(query.asked) : ''
  // A number alone is no answer: "iphone 13" does not ask for everything on the 13th. That of a form is one: "8843表".
  const number = query.pieces.map(piece => /^(?:\d{1,3}|20\d\d)$/.test(piece.own[0])), numbers = number.every(Boolean)
  const scored = rows.map((row, i) => ({
    row, i, pinned: texts[i].pinned, whole: words.every(word => texts[i].title.includes(word)),
    together: !!asked && [texts[i].title, texts[i].body].some(text => flat(text).includes(asked)), counts: numbers || hits.some((h, p) => h[i] && !number[p]),
    score: Math.round(hits.reduce((sum, h, p) => sum + h[i] * weights[p], 0) / total * 20) / 20,
  }))
  const least = 0.25 * Math.max(0, ...scored.map(r => r.score))
  return scored.filter(r => !cut || (r.counts && r.score > 0 && r.score >= least))
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || Number(b.whole) - Number(a.whole) || Number(b.together) - Number(a.together) || b.score - a.score || a.i - b.i)
    .map(r => r.row)
}
