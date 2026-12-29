import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { loadSearchModule } from '../app/smoke/search-fixture.mjs'
import { digestOf, findUconv, makeTables, TABLES } from './make-search-tables.mjs'

/*
 * app/src/search/tables.ts is what make-search-tables.mjs writes. Where uconv is installed the script runs again here.
 * Another version of ICU may know a few characters more or read one differently, so there 99 of 100 have to be the same
 * and all of the common ones. Without uconv the digest tells whether the file or the script changed alone, and the
 * tables are held against what Node itself knows.
 */
const { simplified, soundOf } = loadSearchModule()('search/query')
const committed = readFileSync(TABLES, 'utf8')
const table = (text, name) => new RegExp(`${name} = '([^']*)'`).exec(text)[1]
const syllables = text => new Map(Array.from(table(text, 'SYLLABLES').matchAll(/([a-z]+)(.)/gu), ([, sound, character]) => [character, sound]))

test('the digest in the file is of this script and of these tables', () => {
  assert.equal(/digest ([0-9a-f]{16})/.exec(committed)[1], digestOf(table(committed, 'TRADITIONAL'), table(committed, 'SYLLABLES')))
})

test('the script writes this file', { skip: !findUconv() && 'uconv (ICU) is not installed' }, () => {
  const made = makeTables(findUconv()), version = text => /from ICU ([\d.]+ and [\d.]+)/.exec(text)[1]
  if (version(made) === version(committed)) return assert.equal(made, committed)
  const [was, is] = [syllables(committed), syllables(made)]
  assert.ok([...was].filter(([character, sound]) => is.get(character) === sound).length >= was.size * 0.99)
  // The pairs are written as steps, so the texts are alike as far as the pairs are.
  const [before, after] = [table(committed, 'TRADITIONAL'), table(made, 'TRADITIONAL')]
  let same = 0
  while (same < before.length && before[same] === after[same]) same++
  let tail = 0
  while (tail < before.length - same && before.at(-1 - tail) === after.at(-1 - tail)) tail++
  assert.ok(same + tail >= before.length * 0.99, `${same + tail} of ${before.length}`)
})

test('the pairs are traditional characters and what they are simplified to', () => {
  const map = simplified()
  assert.equal(map.size, Number(/(\d+) traditional characters/.exec(committed)[1]))
  for (const [other, plain] of map) {
    assert.match(other + plain, /^[\u4e00-\u9fff]{2}$/)
    assert.notEqual(other, plain)
    assert.equal(map.has(plain), false, `${plain} is simplified once more`)
  }
  // library, vehicle, electricity, dragon, Taiwan, study, open, long, door, horse
  const some = '\u5716\u66f8\u9928\u8eca\u96fb\u9f8d\u81fa\u7063\u5b78\u958b\u9577\u9580\u99ac'
  assert.equal(Array.from(some, character => map.get(character)).join(''), '\u56fe\u4e66\u9986\u8f66\u7535\u9f99\u53f0\u6e7e\u5b66\u5f00\u957f\u95e8\u9a6c')
})

test('the syllables stand in the order Node sorts Chinese in, and common characters get their sound', () => {
  const { compare } = new Intl.Collator('zh-u-co-pinyin'), first = [...syllables(committed).keys()]
  assert.ok(first.length > 390)
  for (let i = 1; i < first.length; i++) assert.ok(compare(first[i - 1], first[i]) < 0, first[i])
  // zh counts as z and ng after a, e, i as n (see query.ts).
  for (const [text, sounds] of [
    ['\u6e38\u6cf3\u6e56\u5c71\u98ce', 'you yong hu san fen'], ['\u5929\u7a7a\u4eba\u6c34\u706b', 'tian kong ren sui huo'],
    ['\u5403\u559d\u73a9\u4e50\u7761', 'ci he wan le sui'], ['\u4e2d\u6587\u97f3\u4e66\u753b', 'zong wen yin su hua'],
  ]) assert.equal(Array.from(text, soundOf).join(' '), sounds)
})
