/*
 * Writes app/src/search/tables.ts: the characters that Taiwan and Hong Kong write differently, and the character each
 * syllable of pinyin begins with. Both come from ICU (Unicode License v3) as it stands on the machine: `uconv` lies
 * beside PostgreSQL (Homebrew icu4c, apt icu-devtools), the order of the characters is the one Node has built in.
 *
 *   node scripts/make-search-tables.mjs           writes the file
 *   node scripts/make-search-tables.mjs --check   says whether the file is what this script writes
 *
 * The digest in the file is of this script and of what it wrote, so that a machine without uconv notices a change to
 * either as well (make-search-tables.test.mjs).
 */
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

export const TABLES = new URL('../app/src/search/tables.ts', import.meta.url)
const BREW = '/opt/homebrew/opt'

/** The newest uconv of this machine, or undefined. */
export function findUconv() {
  const brewed = existsSync(BREW) ? readdirSync(BREW).filter(name => /^icu4c@\d+$/.test(name)).sort().reverse() : []
  return [...brewed.map(name => `${BREW}/${name}/bin/uconv`), `${BREW}/icu4c/bin/uconv`, '/usr/bin/uconv'].find(existsSync)
}

/** Every character of the given rows of an old character set, in its own order. */
function charactersOf(encoding, from, to, low) {
  const out = [], decoder = new TextDecoder(encoding)
  for (let row = from; row <= to; row++) for (let cell = low; cell < 0xff; cell++) {
    const c = decoder.decode(new Uint8Array([row, cell]))
    if (/^[\u4e00-\u9fff]$/.test(c)) out.push(c)
  }
  return out
}

// A step is written in base 44, least first; the characters from DIGITS[44] on say that another one follows.
const DIGITS = Array.from({ length: 94 }, (_, i) => String.fromCharCode(33 + i)).filter(c => !'\\`\'"$'.includes(c))
const written = n => (n < 44 ? DIGITS[n] : DIGITS[44 + n % 44] + written(Math.floor(n / 44)))

export const digestOf = (...tables) => createHash('sha256').update([readFileSync(new URL(import.meta.url), 'utf8'), ...tables].join('\n')).digest('hex').slice(0, 16)

/** The text of tables.ts, made with this uconv and this Node. */
export function makeTables(uconv) {
  const convert = (rule, list) => execFileSync(uconv, ['-f', 'utf-8', '-t', 'utf-8', '-x', rule], { input: list.join('\n'), encoding: 'utf8' }).split('\n')
  // The 5,401 characters that Big5 calls common, and the 6,763 of GB 2312.
  const taiwan = charactersOf('big5', 0xa4, 0xc6, 0x40), mainland = charactersOf('gbk', 0xb0, 0xf7, 0xa1)
  const known = new Set(mainland), simple = convert('Traditional-Simplified', taiwan)
  const pairs = taiwan.map((c, i) => [c.codePointAt(), simple[i].codePointAt()])
    .filter(([a, b]) => a !== b && known.has(String.fromCodePoint(b))).sort((x, y) => x[0] - y[0])
  // Both columns nearly rise together, so the steps are small numbers. The second also steps back: 2n forward, 2n-1 back.
  let traditional = '', a0 = 0x4e00, b0 = 0x4e00
  for (const [a, b] of pairs) {
    traditional += written(a - a0) + written(b >= b0 ? 2 * (b - b0) : 2 * (b0 - b) - 1)
    a0 = a
    b0 = b
  }

  const read = convert('Han-Latin', mainland).map(s => s.trim().normalize('NFD').replace(/u\u0308/g, 'v').replace(/[\u0300-\u036f]/g, ''))
  const sound = new Map(mainland.map((c, i) => [c, read[i]]))
  const sorted = [...mainland].sort(new Intl.Collator('zh-u-co-pinyin').compare)
  const syllables = [...new Set(read)].map(s => {
    const at = sorted.flatMap((c, i) => (sound.get(c) === s ? [i] : [])), width = Math.min(4, at.length)
    // A rare second reading can stand alone further up; the syllable begins where its characters come thick.
    const first = at.find(i => sorted.slice(i, i + width).filter(c => sound.get(c) === s).length >= width * 0.75) ?? at[0]
    return [first, s + sorted[first]]
  }).sort((x, y) => x[0] - y[0]).map(([, text]) => text)

  const [version] = /[\d.]+$/.exec(execFileSync(uconv, ['--version'], { encoding: 'utf8' }).trim())
  return `/*
 * The characters that Taiwan and Hong Kong write differently, and the syllables of pinyin, for query.ts. Made by
 * scripts/make-search-tables.mjs from ICU ${version} and ${process.versions.icu} (uconv, Node; Unicode License v3), digest ${digestOf(traditional, syllables.join(''))}. Do not edit;
 * to add to it, change the script and run it again.
 */
/** ${pairs.length} traditional characters and their simplified form, as steps from one to the next (see the script). */
export const TRADITIONAL = '${traditional}'
/** ${syllables.length} syllables of pinyin, each with the character it begins with in the order of zh-u-co-pinyin. */
export const SYLLABLES = '${syllables.join('')}'
`
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const uconv = findUconv()
  if (!uconv) throw new Error('uconv is missing: brew install icu4c, or apt install icu-devtools')
  const text = makeTables(uconv)
  if (process.argv.includes('--check')) {
    const same = readFileSync(TABLES, 'utf8') === text
    console.log(same ? 'tables.ts is what this script writes' : 'tables.ts DIFFERS from what this script writes')
    process.exit(same ? 0 : 1)
  }
  writeFileSync(TABLES, text)
  console.log(`${Buffer.byteLength(text)} bytes written`)
}
