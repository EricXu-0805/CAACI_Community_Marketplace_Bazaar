import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const SOURCE_URL = new URL('../../app/src/utils/contentSafety.ts', import.meta.url)

/*
 * checkContent and everything it calls are pure functions over strings, but
 * the module's imports (BASE_URL, the account scope) cannot resolve outside a
 * bundler. Lift the pure region out and strip its type annotations, so this
 * exercises the shipped source rather than a copy of it.
 */
export async function loadCheckContent() {
  const src = await readFile(SOURCE_URL, 'utf8')
  const start = src.indexOf('const OK: SafetyResult')
  const end = src.indexOf('/* ---------- Remote AI moderation')
  assert.ok(start !== -1 && end > start, 'contentSafety.ts no longer exposes checkContent')

  // D-64: checkContent uses communityEvents' class and hasVisibleText; their three lines go in front, as shipped.
  const shared = (await readFile(new URL('../../app/src/utils/communityEvents.ts', import.meta.url), 'utf8')).split('\n')
    .filter(line => /^export (const EVENT_SPACE|const EVENT_INVISIBLE|function hasVisibleText)\b/.test(line))
    .map(line => line.replace(/^export /, '').replace('(value: string): boolean', '(value)'))
  const js = [...shared, src.slice(start, end)].join('\n')
    .replace(/export interface CheckOptions \{[\s\S]*?\n\}\n/, '')
    .replace(/^export /gm, '')
    .replace(/\(text: string, opts: CheckOptions\): SafetyResult \{/, '(text, opts) {')
    .replace(/const OK: SafetyResult =/, 'const OK =')
    .replace(/\((\w+): string\): (?:string|boolean) \{/g, '($1) {')
    .replace(/\((\w+): string\): \{ hit: boolean; matched: string\[\] \} \{/g, '($1) {')
    .replace(/const matched: string\[\] = \[\]/g, 'const matched = []')

  // If a future annotation survives the strip, `new Function` throws something
  // unhelpful about an unexpected token. Say what actually happened instead.
  assert.equal(/:\s*(string|boolean|SafetyResult|CheckOptions)\b/.test(js), false,
    'a type annotation survived the strip — teach this loader about it')
  return new Function(`${js}\nreturn checkContent`)()
}
