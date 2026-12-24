import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { containsNames, wholeNames } from '../../scripts/fixtures/reserved-nickname-cases.mjs'

const client = readFileSync(new URL('../src/utils/contentSafety.ts', import.meta.url), 'utf8')
const migrations = new URL('../../supabase/migrations/', import.meta.url)

test('the SQL and client nickname lists use the same matching groups', () => {
  const sql = process.env.NICKNAME_SQL_BASE64
    ? Buffer.from(process.env.NICKNAME_SQL_BASE64, 'base64').toString('utf8')
    : readdirSync(migrations).filter(name => name.endsWith('.sql')).sort()
      .map(name => readFileSync(new URL(name, migrations), 'utf8')).join('\n')
  const definitions = [...sql.matchAll(
    /CREATE (?:OR REPLACE )?FUNCTION private\.is_reserved_nickname\(raw text\)[\s\S]*?AS (\$[a-z_]*\$)([\s\S]*?)\1;/g,
  )]
  assert.ok(definitions.length, 'the migration chain defines the nickname list')
  const body = definitions.at(-1)[2]
  for (const [name, required] of [['contains', containsNames], ['whole', wholeNames]]) {
    const sqlList = body.match(new RegExp(`${name}_names constant text\\[\\] := ARRAY\\[([\\s\\S]*?)\\]`))
    const clientList = client.match(new RegExp(`const ${name}Names = (\\[[\\s\\S]*?\\n  \\])`))
    assert.ok(sqlList, `${name} SQL list`)
    assert.ok(clientList, `${name} client list`)
    const databaseNames = [...sqlList[1].matchAll(/E?'((?:[^']|'')*)'/g)].map(match =>
      match[1].replace(/''/g, "'").replace(/\\u([0-9a-f]{4})/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16))))
    const clientNames = new Function(`return ${clientList[1]}`)()
    assert.deepEqual(clientNames, databaseNames)
    for (const value of required) assert.ok(databaseNames.includes(value))
    assert.equal(new Set(databaseNames).size, databaseNames.length)
  }
})
