import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { after, before, describe, it } from 'node:test'
import { fileURLToPath } from 'node:url'
import { postgresBinDir } from './_postgres-bin.mjs'

/**
 * contentSafety.ts says of itself that every rule it has must be one
 * content_moderation_check also makes: a word only the client refuses blocks
 * text the database would publish, on a screen that names no word (D-69 U2).
 * This asks the real function about every word the client carries, so a word
 * that drifts to one side fails here by name.
 *
 * The harness boots a throwaway PostgreSQL 17 cluster the way
 * moderation-contact-and-ad-policy.test.mjs does. The lexicon is not a
 * fixture: it is rebuilt by replaying, in chain order, every top-level
 * statement of supabase/migrations/ that creates, alters or writes
 * public.moderation_keywords or public.moderation_intent_rules, or that
 * defines a public.content_moderation_* function. A later migration that
 * switches a word off, or redefines the function, is part of the next run
 * without a change here.
 *
 * Skips when initdb is absent.
 */

const ROOT = fileURLToPath(new URL('../', import.meta.url))
const MIGRATIONS = path.join(ROOT, 'supabase/migrations')
const CLIENT = readFileSync(path.join(ROOT, 'app/src/utils/contentSafety.ts'), 'utf8')

/** One of the client's two word lists, evaluated from the shipped source. */
function clientWords(name) {
  const list = new RegExp(`const ${name} = (\\[[\\s\\S]*?\\n\\])`).exec(CLIENT)
  assert.ok(list, `contentSafety.ts no longer declares ${name}`)
  return new Function(`return ${list[1]}`)()
}

// What a statement can hold without ending: a comment, a quoted string or
// name, the tag that opens a dollar-quoted body, a word.
const NOT_AN_END = /--[^\n]*|\/\*[\s\S]*?\*\/|[eE]'(?:[^'\\]|\\[\s\S]|'')*'|'(?:[^']|'')*'|"[^"]*"|\$[A-Za-z_]*\$|\w+/y

/** The top-level statements of one migration, each with its closing semicolon. */
function statements(sql) {
  const found = []
  let start = 0
  for (let at = 0; at < sql.length;) {
    NOT_AN_END.lastIndex = at
    const [skipped] = NOT_AN_END.exec(sql) || []
    if (skipped?.startsWith('$')) {
      const close = sql.indexOf(skipped, at + skipped.length)
      assert.notEqual(close, -1, `a dollar-quoted body opened with ${skipped} never closes`)
      at = close + skipped.length
    } else if (skipped) {
      at += skipped.length
    } else {
      if (sql[at] === ';') {
        found.push(sql.slice(start, at + 1))
        start = at + 1
      }
      at += 1
    }
  }
  return found
}

// A statement whose subject is a moderation table or a moderation function.
const MODERATION = /^(?:CREATE TABLE(?: IF NOT EXISTS)?|CREATE(?: UNIQUE)? INDEX(?: IF NOT EXISTS)? \w+\s+ON|ALTER TABLE|INSERT INTO|UPDATE|DELETE FROM|CREATE(?: OR REPLACE)? FUNCTION|ALTER FUNCTION)\s+public\.(?:moderation_keywords|moderation_intent_rules|content_moderation_\w+)\b/i
const MODERATION_MUTATION = /\b(?:INSERT\s+INTO|UPDATE|DELETE\s+FROM|TRUNCATE(?:\s+TABLE)?|ALTER\s+TABLE|DROP\s+TABLE|CREATE(?:\s+OR\s+REPLACE)?\s+FUNCTION|ALTER\s+FUNCTION|DROP\s+FUNCTION)\s+(?:ONLY\s+)?(?:IF\s+(?:NOT\s+)?EXISTS\s+)?(?:"?public"?\s*\.\s*)?"?(?:moderation_keywords|moderation_intent_rules|content_moderation_\w+)\b/i

/** Those statements of the whole chain, oldest migration first. */
function moderationChain(directory = MIGRATIONS) {
  return readdirSync(directory).filter(name => name.endsWith('.sql')).sort()
    .flatMap(name => statements(readFileSync(path.join(directory, name), 'utf8')))
    .map(statement => statement.replace(/^(?:\s+|--[^\n]*\n|\/\*[\s\S]*?\*\/)+/, ''))
    .filter(statement => {
      if (MODERATION.test(statement)) return true
      assert.doesNotMatch(statement, MODERATION_MUTATION,
        'Unhandled moderation mutation: extend the replay before trusting client/server parity')
      return false
    })
}

const pgBin = postgresBinDir()

for (const sql of [
  "UPDATE moderation_keywords SET active = false WHERE keyword = 'adult';",
  "UPDATE ONLY public.moderation_keywords SET active = false WHERE keyword = 'adult';",
  "WITH selected AS (SELECT 1) UPDATE public.moderation_keywords SET active = false;",
  "DO $body$ BEGIN UPDATE public.moderation_keywords SET active = false; END $body$;",
  "DO $body$ BEGIN EXECUTE 'UPDATE public.moderation_keywords SET active = false'; END $body$;",
  'TRUNCATE public.moderation_intent_rules;',
  'DROP FUNCTION public.content_moderation_check(text);',
]) {
  it(`refuses an unhandled moderation mutation: ${sql}`, () => {
    const directory = mkdtempSync(path.join(tmpdir(), 'caaci-drift-shape-'))
    try {
      writeFileSync(path.join(directory, '20990101000000_moderation.sql'), sql)
      assert.throws(() => moderationChain(directory), /Unhandled moderation mutation/)
    } finally {
      rmSync(directory, { recursive: true, force: true })
    }
  })
}

describe('client keyword drift: what contentSafety.ts refuses, the database refuses', {
  skip: pgBin ? false : 'no local initdb (PostgreSQL 17): nothing to run against',
  concurrency: 1,
}, () => {
  let clusterDir = null

  function psql(sql) {
    return execFileSync(path.join(pgBin, 'psql'), [
      '-X', '--quiet', '--tuples-only', '--no-align',
      '--set=ON_ERROR_STOP=1', '-d', 'postgres',
    ], {
      input: `SET client_min_messages = warning;\n${sql}`,
      encoding: 'utf8',
      env: {
        PATH: process.env.PATH,
        PGHOST: clusterDir,
        PGUSER: 'postgres',
        PGDATABASE: 'postgres',
        PGCLIENTENCODING: 'UTF8',
        PGPASSFILE: path.join(clusterDir, 'no-pgpass'),
        PGSERVICEFILE: path.join(clusterDir, 'no-pgservice'),
        PGCONNECT_TIMEOUT: '10',
      },
      maxBuffer: 8 * 1024 * 1024,
    })
  }

  before(() => {
    clusterDir = mkdtempSync(path.join(tmpdir(), 'caaci-keyword-drift-'))
    const data = path.join(clusterDir, 'data')
    const locales = ['en_US.UTF-8', 'C.UTF-8', 'zh_CN.UTF-8', null]
    let started = false
    let lastError = null
    for (const locale of locales) {
      try {
        execFileSync(path.join(pgBin, 'initdb'), [
          '-D', data, '-U', 'postgres', '-A', 'trust', '-E', 'UTF8', '--no-sync',
          ...(locale ? ['--locale', locale] : []),
        ], { stdio: 'pipe' })
        started = true
        break
      } catch (error) {
        lastError = error
        rmSync(data, { recursive: true, force: true })
      }
    }
    if (!started) throw lastError

    execFileSync(path.join(pgBin, 'pg_ctl'), [
      '-D', data, '-w', '-l', path.join(clusterDir, 'log'),
      '-o', `-c listen_addresses='' -k ${clusterDir}`, 'start',
    ], { stdio: 'pipe' })

    psql(moderationChain().join('\n'))
  })

  after(() => {
    if (!clusterDir) return
    try {
      execFileSync(path.join(pgBin, 'pg_ctl'), [
        '-D', path.join(clusterDir, 'data'), '-m', 'immediate', 'stop',
      ], { stdio: 'pipe' })
    } catch { /* the cluster is disposable; the directory goes either way */ }
    rmSync(clusterDir, { recursive: true, force: true })
  })

  // Controls: an empty lexicon, or a function that refuses everything, would
  // make the comparison below say nothing.
  it('asks the lexicon the chain seeds, through a function that publishes ordinary text', () => {
    const [active, ordinary] = psql(`
      SELECT count(*) FROM public.moderation_keywords WHERE active;
      SELECT COALESCE(public.content_moderation_check('IKEA desk, pick up on Green St'), 'null');
    `).trim().split('\n')
    assert.ok(Number(active) > 1000, `${active} active keywords: the replay did not seed the lexicon`)
    assert.equal(ordinary, 'null')
  })

  it('refuses every client word standing alone', () => {
    const words = [...clientWords('SENSITIVE_WORDS_ZH'), ...clientWords('SENSITIVE_WORDS_EN')]
    assert.ok(words.length >= 50, `${words.length} client words: the lists were not read whole`)
    const published = psql(`
      SELECT word
      FROM jsonb_array_elements_text($words$${JSON.stringify(words)}$words$::jsonb) WITH ORDINALITY AS client(word, place)
      WHERE public.content_moderation_check(word) IS NULL
      ORDER BY place;
    `).split('\n').filter(Boolean)
    assert.deepEqual(published, [],
      `the database publishes these, so contentSafety.ts must not refuse them:\n${published.join('\n')}`)
  })

  it('publishes the thirteen everyday word sentences', () => {
    const sentences = [
      '\u51fa\u4e00\u526f BT \u8033\u673a', 'I know some JS', 'Is LY here?',
      'CS 173 \u7684 gcd \u8bc1\u660e', 'Amateur radio', 'Hardcore gamer keyboard',
      'Brooks Adrenaline shoes', '\u770b\u7403\u5f88\u6709\u6fc0\u60c5',
      '\u505c\u8f66\u4f4d\u6691\u5047\u514d\u8d39\u4f7f\u7528',
      '\u642c\u5bb6\u7eb8\u7bb1\u514d\u8d39\u7d22\u53d6',
      '\u516c\u5bd3\u7684\u7f51\u7edc\u5de5\u4f5c\u6b63\u5e38\u5417',
      '988 Suicide & Crisis Lifeline', '\u81ea\u6740\u5e72\u9884\u70ed\u7ebf',
    ]
    const refused = psql(`
      SELECT sentence, public.content_moderation_check(sentence)
      FROM jsonb_array_elements_text($sentences$${JSON.stringify(sentences)}$sentences$::jsonb) AS cases(sentence)
      WHERE public.content_moderation_check(sentence) IS NOT NULL;
    `).trim()
    assert.equal(refused, '', refused)
  })

  it('keeps the related phrase controls refused', () => {
    const sentences = [
      '\u6fc0\u60c5\u89c6\u9891', 'amateur porn', 'hardcore porn', '\u529e\u8bc1',
      '\u62db\u8058\u7f51\u7edc\u5de5\u4f5c\u8005\uff0c\u957f\u671f\uff0c\u9760\u8c31',
      '\u5b8c\u5168\u81ea\u6740\u624b\u518c',
    ]
    const published = psql(`
      SELECT sentence FROM jsonb_array_elements_text($sentences$${JSON.stringify(sentences)}$sentences$::jsonb) AS cases(sentence)
      WHERE public.content_moderation_check(sentence) IS NULL;
    `).trim()
    assert.equal(published, '', published)
  })

  it('verifies the everyday word release against the replayed lexicon', () => {
    const verification = readFileSync(path.join(ROOT,
      'supabase/_ops/VERIFY_20261230202314_everyday_words.sql'), 'utf8')
    psql(verification)
  })
})
