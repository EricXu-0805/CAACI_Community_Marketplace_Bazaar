import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import ts from 'typescript'

/**
 * "Yesterday" on a chat time divider means the previous calendar day.
 *
 * Not every day is 24 hours long: the day the clocks change is 23 or 25. The
 * divider is worked out on the reader's own device clock, so these cases run
 * in a zone that changes its clocks and stand on the day after each change.
 *
 * The shipped function is run, not a copy of it. Only the clock and the
 * catalog lookup are replaced, and the lookup answers with the key it was
 * asked for, so the cases read which label was chosen rather than its wording.
 */

// Set before any Date exists, so every Date in this file reads this zone.
process.env.TZ = 'America/Chicago'

const require = createRequire(import.meta.url)
const compiler = require('@vue/compiler-sfc')
const thread = compiler.parse(
  readFileSync(new URL('../src/components/ChatThread.vue', import.meta.url), 'utf8'),
).descriptor.scriptSetup.content
const ast = ts.createSourceFile('ChatThread.ts', thread, ts.ScriptTarget.Latest, true)

function shipped(name) {
  const node = ast.statements.find(statement => (
    ts.isFunctionDeclaration(statement) && statement.name?.text === name
  ))
  assert.ok(node, `missing ${name}`)
  return ts.transpileModule(node.getText(ast), {
    compilerOptions: { target: ts.ScriptTarget.ES2022 },
  }).outputText
}

const formatChatTime = new Function(
  't',
  `${shipped('pad2')}\n${shipped('formatChatTime')}\nreturn formatChatTime`,
)(key => key)

function at(t, now) {
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse(now) })
}

test('the test zone changes its clocks on the two days used below', () => {
  const offset = instant => new Date(instant).getTimezoneOffset()
  assert.equal(offset('2026-03-07T18:00:00Z'), 360)
  assert.equal(offset('2026-03-08T18:00:00Z'), 300)
  assert.equal(offset('2026-10-31T18:00:00Z'), 300)
  assert.equal(offset('2026-11-01T18:00:00Z'), 360)
})

test('the day after the clocks go forward, the day before is yesterday', (t) => {
  at(t, '2026-03-09T17:00:00Z')
  // Before the change, after it, and the last minute of that 23-hour day.
  assert.equal(formatChatTime('2026-03-08T07:30:00Z'), 'chat.yesterday 01:30')
  assert.equal(formatChatTime('2026-03-08T20:30:00Z'), 'chat.yesterday 15:30')
  assert.equal(formatChatTime('2026-03-09T04:59:00Z'), 'chat.yesterday 23:59')
})

test('the day after the clocks go back, the day before is yesterday', (t) => {
  at(t, '2026-11-02T18:00:00Z')
  // Before the change, after it, and the last minute of that 25-hour day.
  assert.equal(formatChatTime('2026-11-01T05:30:00Z'), 'chat.yesterday 00:30')
  assert.equal(formatChatTime('2026-11-01T21:30:00Z'), 'chat.yesterday 15:30')
  assert.equal(formatChatTime('2026-11-02T05:59:00Z'), 'chat.yesterday 23:59')
})

test('around a clock change, today and two days ago keep their own labels', (t) => {
  // The control: a divider that calls every recent day "yesterday" passes the two cases above.
  at(t, '2026-03-09T17:00:00Z')
  assert.equal(formatChatTime('2026-03-09T14:05:00Z'), '09:05')
  assert.equal(formatChatTime('2026-03-08T05:30:00Z'), '3/7 23:30')
  t.mock.timers.setTime(Date.parse('2026-11-02T18:00:00Z'))
  assert.equal(formatChatTime('2026-11-02T15:05:00Z'), '09:05')
  assert.equal(formatChatTime('2026-11-01T04:30:00Z'), '10/31 23:30')
})

test('on an ordinary day, and across a month or a year, yesterday is still the day before', (t) => {
  at(t, '2026-06-10T17:00:00Z')
  assert.equal(formatChatTime('2026-06-10T13:00:00Z'), '08:00')
  assert.equal(formatChatTime('2026-06-09T13:00:00Z'), 'chat.yesterday 08:00')
  assert.equal(formatChatTime('2026-06-08T13:00:00Z'), '6/8 08:00')
  t.mock.timers.setTime(Date.parse('2026-05-01T17:00:00Z'))
  assert.equal(formatChatTime('2026-04-30T13:00:00Z'), 'chat.yesterday 08:00')
  t.mock.timers.setTime(Date.parse('2027-01-01T18:00:00Z'))
  assert.equal(formatChatTime('2026-12-31T14:00:00Z'), 'chat.yesterday 08:00')
})
