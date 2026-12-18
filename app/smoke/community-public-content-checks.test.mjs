import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'

const source = path => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8')
const compile = input => `data:text/javascript;base64,${Buffer.from(ts.transpileModule(input, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 },
}).outputText).toString('base64')}`

// The shipped contentSafety.ts, its bundler-only imports replaced as moderation-availability-boundary.test.mjs
// replaces them; communityEvents.ts is the real module, so the class here is the one the app ships.
const events = compile(source('utils/communityEvents.ts')
  .replace("'./eventLinks'", `'${compile(source('utils/eventLinks.ts'))}'`)
  .replace("'./eventTime'", `'${compile(source('utils/eventTime.ts'))}'`))
globalThis.__publicContentChecks = {}
const { checkContent } = await import(compile(source('utils/contentSafety.ts')
  .replace(/import \{ BASE_URL \} from '\.\.\/config\/runtime'\n/, "const BASE_URL = 'https://stub.invalid'\n")
  .replace(/import \{ readBoundedJson \} from '\.\.\/api\/responseBody'\n/,
    'const readBoundedJson = globalThis.__publicContentChecks.readBoundedJson\n')
  .replace(/import \{\n(?:[^}]*)\} from '\.\.\/composables\/accountScope'\n/,
    'const { captureAccountRequest, getActiveAccountId, isAccountRequestCurrent } = globalThis.__publicContentChecks\n')
  .replace(/await import\('\.\.\/composables\/useSupabase'\)/, 'globalThis.__publicContentChecks')
  .replace("'./communityEvents'", `'${events}'`)))
const { hasVisibleText } = await import(events)

const REQUIRED = { kind: 'post', judgeCopy: true, requireVisible: true }
// In EVENT_INVISIBLE, outside the Basic Multilingual Plane; and two code points just outside its ranges there.
const ASTRAL_INVISIBLE = ['\u{1D173}', '\u{E0041}', '\u{1BCA0}']
const ASTRAL_VISIBLE = ['\u{1BCA4}', '\u{1D172}']

test('hasVisibleText gives the same answer when asked twice', () => {
  for (const [value, visible] of [['a\u200B', true], ['\u200B\u3164', false], ['\u{E0041}x', true]]) {
    assert.equal(hasVisibleText(value), visible, value)
    assert.equal(hasVisibleText(value), visible, value)
  }
})

test('an astral invisible code point alone has no visible text and is refused as invisible_only', () => {
  for (const value of ASTRAL_INVISIBLE) {
    assert.equal(hasVisibleText(value), false, value)
    assert.equal(checkContent(value, REQUIRED).category, 'invisible_only', value)
  }
  for (const value of ASTRAL_VISIBLE) {
    assert.equal(hasVisibleText(value), true, value)
    assert.equal(checkContent(value, REQUIRED).ok, true, value)
  }
})

test('an astral invisible code point inside a disallowed word does not hide it', () => {
  for (const value of ASTRAL_INVISIBLE) {
    assert.equal(hasVisibleText(`cas${value}ino night`), true, value)
    assert.equal(checkContent(`cas${value}ino night`, REQUIRED).category, 'sensitive_word', value)
  }
})

test('the raw length is still measured first', () => {
  assert.equal(checkContent('\u200B'.repeat(2001), REQUIRED).category, 'too_long')
})

test('a description of only invisible characters passes when only the judgment copy is asked for', () => {
  assert.equal(checkContent('\u200B\u200B', { kind: 'item_desc', judgeCopy: true }).ok, true)
})

test('judgeCopy alone moderates the copy without the invisible code points', () => {
  assert.match(source('utils/contentSafety.ts'), /const SENSITIVE_WORDS_EN = \[[^\]]*'casino'/)
  const split = 'cas\u{E0041}ino'
  assert.equal(checkContent(split, { kind: 'item_desc', judgeCopy: true }).category, 'sensitive_word')
  assert.equal(checkContent(split, { kind: 'item_desc' }).ok, true)
  // Full-width kys, the shape of the nickname call: a short word matched on word boundaries.
  const fullWidth = '\uFF4B\uFF59\uFF53'
  assert.equal(checkContent(fullWidth, { kind: 'item_title' }).ok, true)
  assert.equal(checkContent(fullWidth, { kind: 'item_title', judgeCopy: true }).category, 'sensitive_word')
})

test('a nickname and the route of a listing are checked on the raw text, as before', () => {
  for (const kind of ['item_title', 'item_desc']) {
    assert.equal(checkContent('Champaign cas\u{E0041}ino', { kind }).ok, true, kind)
    assert.equal(checkContent('Champaign cas\u200Bino', { kind }).category, 'sensitive_word', kind)
  }
})

// The options of every checkContent call in a file, read from its syntax tree.
function checkOptions(path) {
  const text = source(path)
  const script = path.endsWith('.vue')
    ? [...text.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)].map(match => match[1]).join('\n')
    : text
  const tree = ts.createSourceFile(path, script, ts.ScriptTarget.Latest, true)
  const found = []
  const visit = node => {
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 'checkContent') found.push(node)
    ts.forEachChild(node, visit)
  }
  visit(tree)
  return found.map(call => {
    const options = call.arguments[1]
    assert.ok(options && ts.isObjectLiteralExpression(options), `${path}: checkContent takes an object literal`)
    return Object.fromEntries(options.properties.map(property => [property.name.text,
      property.initializer.kind === ts.SyntaxKind.TrueKeyword ? true
        : ts.isStringLiteral(property.initializer) ? property.initializer.text
          : property.initializer.getText(tree)]))
  })
}

test('publish/index.vue asks for both checks on the title and the judgment copy on the description', () => {
  assert.deepEqual(checkOptions('pages/publish/index.vue'), [
    { kind: 'item_title', judgeCopy: true, requireVisible: true },
    { kind: 'item_desc', judgeCopy: true },
  ])
})

test('useAuth.ts checks a nickname with its kind alone', () => {
  assert.deepEqual(checkOptions('composables/useAuth.ts'), [{ kind: 'item_title' }])
})

// D-65: W between invisible code points is no more visible than they are; U+0085 is W that trim() keeps.
test('W between invisible code points does not count as visible text', () => {
  assert.equal(hasVisibleText('\u200B \u200B'), false)
  assert.equal(hasVisibleText('\u200B\u3000\u200B'), false)
  assert.equal(hasVisibleText('\u0085'), false)
  assert.equal(checkContent('\u200B\u3000\u200B', REQUIRED).category, 'invisible_only')
  assert.equal(hasVisibleText('\u200B a'), true)
})

// D-65: with judgeCopy the link check reads the judgment copy, so an invisible code point does not split www.
test('judgeCopy checks links on the judgment copy', () => {
  assert.equal(checkContent('www\u200B.evil.com', { kind: 'post', judgeCopy: true }).category, 'suspicious_link')
  assert.equal(checkContent('www\u200B.evil.com', { kind: 'post' }).ok, true)
})
