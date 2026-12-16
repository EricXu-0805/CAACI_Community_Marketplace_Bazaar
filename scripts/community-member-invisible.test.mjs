import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { readMigration } from './fixtures/community-p3-database.mjs'
import {
  MIGRATION, MIGRATION_E, PRECHECK_E, REGRESSION_E, SKIP, VERIFY, VERIFY_E, readOps,
  startCampusManualDatabase, startMemberInvisibleDatabase,
} from './fixtures/community-member-events-database.mjs'

const INVISIBLE = String.raw`[\u00AD\u180E\u200B-\u200F\u202A-\u202E\u2060-\u2064\u2066-\u2069]`
const INVISIBLE_CODES = [173,6158,8203,8204,8205,8206,8207,8234,8235,8236,8237,8238,8288,8289,8290,8291,8292,8294,8295,8296,8297]
// Unicode 18.0.0 DerivedCoreProperties.txt, Default_Ignorable_Code_Point, Total code points: 4174
const DEFAULT_IGNORABLE_18 = [
  [0x00AD], [0x034F], [0x061C], [0x115F, 0x1160], [0x17B4, 0x17B5], [0x180B, 0x180F], [0x200B, 0x200F],
  [0x202A, 0x202E], [0x2060, 0x206F], [0x3164], [0xFE00, 0xFE0F], [0xFEFF], [0xFFA0], [0xFFF0, 0xFFF8],
  [0x1BCA0, 0x1BCA3], [0x1D173, 0x1D17A], [0xE0000, 0xE0FFF],
]
// One code point of a class: SQL writes \uXXXX or \UXXXXXXXX, JS writes \uXXXX or \u{X}.
const SQL_POINT = String.raw`\\(?:u([0-9A-F]{4})|U([0-9A-F]{8}))`
const JS_POINT = String.raw`\\u(?:([0-9A-F]{4})|\{([0-9A-F]{1,6})\})`
const sorted = codes => [...codes].sort((a, b) => a - b)
// Expand a bracketed class into its code points; anything but code points and ranges fails.
const expand = (value, point) => {
  assert.match(value, /^\[[^\]]+\]$/)
  const codes = new Set()
  const rest = value.slice(1, -1).replace(new RegExp(`${point}(?:-${point})?`, 'g'), (_, a, b, c, d) => {
    const first = parseInt(a ?? b, 16), last = c ?? d ? parseInt(c ?? d, 16) : first
    assert.ok(first <= last, value)
    for (let code = first; code <= last; code++) codes.add(code)
    return ''
  })
  assert.equal(rest, '', `unparsed class text in ${value}`)
  return codes
}
const classes = source => [...new Set([...source.matchAll(
  /pg_catalog\.regexp_replace\((?!pg_catalog\.regexp_replace\()([^\n]*?), '(\[[^']+\])', '', 'g'\)/g)].map(match => match[2]))]

test('SQL and client share the printable invisible-character policy', () => {
  const migration = readMigration(MIGRATION)
  const migrationE = readMigration(MIGRATION_E)
  const clientSource = readFileSync(new URL('../app/src/utils/communityEvents.ts', import.meta.url), 'utf8')
  const ignorable = new Set(DEFAULT_IGNORABLE_18.flatMap(([first, last = first]) =>
    Array.from({ length: last - first + 1 }, (_, n) => first + n)))
  assert.equal(ignorable.size, 4174)
  // 20261122035253 is history: its class is still the 21 code points of Z.
  assert.deepEqual(classes(migration), [INVISIBLE])
  assert.equal(Buffer.byteLength(INVISIBLE), 66)
  assert.match(INVISIBLE, /^[\x20-\x7E]+$/)
  const z = expand(INVISIBLE, SQL_POINT)
  assert.deepEqual(sorted(z), INVISIBLE_CODES)
  // E writes one class, Z_E: the table above without U+FEFF, which stays whitespace.
  const [classE, ...others] = classes(migrationE)
  assert.deepEqual(others, [])
  assert.match(classE, /^[\x20-\x7E]+$/)
  const zE = expand(classE, SQL_POINT)
  assert.equal(zE.size, 4173)
  assert.deepEqual(sorted(zE), sorted(ignorable).filter(code => code !== 0xFEFF))
  assert.ok([...z].every(code => zE.has(code)), 'Z_E contains Z')
  const client = /EVENT_INVISIBLE\s*=\s*\/(\[[^\n]+?\])\/g/.exec(clientSource)
  assert.ok(client)
  assert.deepEqual(sorted(expand(client[1], JS_POINT)), sorted(zE))
  for (const source of [migration, migrationE, readOps(PRECHECK_E), readOps(VERIFY), readOps(VERIFY_E),
    readOps(REGRESSION_E), clientSource]) {
    const raw = [...source].map(character => character.codePointAt(0)).filter(code => zE.has(code))
    assert.deepEqual(raw.map(code => `U+${code.toString(16).toUpperCase()}`), [], 'raw invisible code points')
  }
})

// The client directive is psql's; the server sees the rest, as through the hosted endpoint.
const ops = name => readOps(name).split('\n').filter(line => line !== '\\set ON_ERROR_STOP on').join('\n')
const refusal = (db, sql) => {
  try { db.sql(sql); return 'passed' } catch (error) { return /ERROR:\s+(.*)/.exec(String(error.stderr))?.[1] ?? String(error) }
}
// One function of E between its markers, taken as the post-replay hook takes it.
const fn = name => execFileSync('awk', [`/^-- d63:fn:${name}:end$/{f=0} f; /^-- d63:fn:${name}:begin$/{f=1}`,
  fileURLToPath(new URL(`../supabase/migrations/${MIGRATION_E}`, import.meta.url))], { encoding: 'utf8' })

test('the member invisible preflight and verification hold on the stand-in schema', { skip: SKIP }, () => {
  const precheck = ops(PRECHECK_E)
  const verify = ops(VERIFY_E)
  const before = startCampusManualDatabase()
  try {
    assert.equal(refusal(before, precheck), 'passed')
  } finally {
    before.stop()
  }
  const runbook = readFileSync(new URL('../RUNBOOK.md', import.meta.url), 'utf8')
  const succession = /^- After `20261216021530`, VERIFY_20261122035253:\n {2}`([^`\n]+)`\.$/m.exec(runbook)
  assert.ok(succession, 'RUNBOOK succession line')
  const db = startMemberInvisibleDatabase()
  try {
    assert.equal(refusal(db, precheck), 'community_member_invisible_precheck_already_applied')
    for (const name of ['VERIFY_20261207155104_community_campus_manual.sql', 'VERIFY_20261125004742_community_event_sync_cap.sql',
      'VERIFY_reply_notice_switch.sql']) {
      assert.equal(refusal(db, ops(name)), 'passed', name)
    }
    assert.equal(refusal(db, ops(VERIFY)), succession[1])
    // The stand-in schema grants nothing on public.update_updated_at(); that is the fixture, not E.
    // VERIFY_E stops there, so both member md5 rows (:29, :33) before it have passed.
    assert.equal(refusal(db, verify), 'community_member_events_function_grants:public.update_updated_at():')
    // 7.1a: the guard with Z back in its four places is the body VERIFY_20261122035253 pinned.
    const guard = fn('community_events_member_guard')
    const zE = classes(readMigration(MIGRATION_E))[0]
    assert.equal(guard.split(zE).length, 5)
    db.sql(guard.replaceAll(zE, INVISIBLE))
    assert.equal(refusal(db, verify),
      'community_member_events_function_body:private.community_events_member_guard():7eb7680e59995c1dc8e9d754603ed790:this migration')
  } finally {
    db.stop()
  }
})
