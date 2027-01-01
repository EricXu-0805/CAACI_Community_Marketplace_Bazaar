import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { after, before, describe, it } from 'node:test'
import { fileURLToPath } from 'node:url'
import { postgresBinDir } from './_postgres-bin.mjs'
import { loadCheckContent } from './fixtures/content-safety-client.mjs'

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
const EVERYDAY_PHRASES = JSON.parse(readFileSync(path.join(ROOT, 'scripts/fixtures/everyday-phrases.json'), 'utf8'))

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

  // The characters the database folds: the traditional ones, and what each of them becomes.
  function foldingTable() {
    const table = psql(`
      SELECT m[1] || E'\\n' || m[2] FROM pg_proc, regexp_match(prosrc, '''([^'']+)'',\\s*''([^'']+)''\\)') AS m
      WHERE oid = 'public.content_moderation_fold_han(text)'::regprocedure;
    `).trim().split('\n').map(line => [...line])
    assert.ok(table[0].length > 100 && table[0].length === table[1].length, 'the folding table was not read whole')
    return table
  }

  // As typed, with spaces between the characters, and in full width.
  const typed = text => [text, [...text].join(' '),
    text.replace(/[!-~]/g, char => String.fromCharCode(char.charCodeAt(0) + 0xfee0))]

  // Also with the character that has a split form written in its two halves, at each of its places and at all of them, and with
  // the traditional characters the database folds.
  function spellings(texts) {
    const [traditional, simplified] = foldingTable()
    const unfold = new Map(simplified.map((char, index) => [char, traditional[index]]))
    return texts.flatMap(text => [...typed(text),
      ...[...text.matchAll(/\u4ee3/g)].map(({ index }) => `${text.slice(0, index)}\u4ebb\u5f0b${text.slice(index + 1)}`),
      text.replaceAll('\u4ee3', '\u4ebb\u5f0b'),
      [...text].map(char => unfold.get(char) ?? char).join('')])
  }

  /** The texts that get this answer, with the rows as `rows` leaves them for this one question. */
  function answered(texts, answer, rows = '') {
    return JSON.parse(psql(`
      BEGIN;
      ${rows}
      SELECT COALESCE(jsonb_agg(sentence), '[]') FROM jsonb_array_elements_text($sentences$${JSON.stringify(texts)}$sentences$::jsonb) AS cases(sentence)
      WHERE public.content_moderation_check(sentence) IS ${answer === 'publish' ? '' : 'NOT '}NULL;
      ROLLBACK;
    `))
  }

  const PHRASE_ROWS = [...EVERYDAY_PHRASES.excused, ...EVERYDAY_PHRASES.replaced]
  const ADDED = EVERYDAY_PHRASES.replaced.flatMap(row => row.replacements.map(added => added.keyword))
  const among = words => `keyword IN (SELECT jsonb_array_elements_text($words$${JSON.stringify(words)}$words$::jsonb))`

  // The word list as it was before 20270101030000: its new rows off, the rows it switched off on, no pattern anywhere.
  const BEFORE = `
    UPDATE public.moderation_keywords SET ordinary_pattern = NULL WHERE ordinary_pattern IS NOT NULL;
    UPDATE public.moderation_keywords SET active = true WHERE ${among(EVERYDAY_PHRASES.replaced.flatMap(row => row.stored))};
    UPDATE public.moderation_keywords SET active = false WHERE ${among(ADDED)};`

  it('publishes ordinary campus phrases in every spelling', () => {
    const sentences = [...EVERYDAY_PHRASES.measured, ...PHRASE_ROWS.flatMap(row => row.ordinary)]
    assert.deepEqual(answered(spellings(sentences), 'refuse'), [])
  })

  it('refuses the word itself, also right beside an ordinary surrounding', () => {
    const sentences = PHRASE_ROWS.flatMap(row => row.refused)
      .concat(ADDED)
    assert.deepEqual(answered(spellings(sentences), 'publish'), [])
  })

  // The check looks for a row inside the text. So a new row that holds a word refused before cannot refuse a text that was accepted before.
  it('adds only rows that hold a word the list refused before', () => {
    assert.deepEqual(answered(ADDED, 'publish', BEFORE), [])
  })

  it('refuses nothing in the corpus for the first time, and publishes what was accepted before', () => {
    assert.deepEqual(answered(PHRASE_ROWS.flatMap(row => row.refused), 'publish', BEFORE), [])
    const accepted = answered([...EVERYDAY_PHRASES.measured, ...PHRASE_ROWS.flatMap(row => row.ordinary)], 'publish', BEFORE)
    assert.ok(accepted.length > 20, `${accepted.length} ordinary phrases were accepted before: too few for this comparison`)
    assert.deepEqual(answered(accepted, 'refuse'), [])
  })

  it('keeps exactly the specified rows excused, switched off and added', () => {
    const excused = EVERYDAY_PHRASES.excused.flatMap(row => row.stored.map(keyword => [keyword, true, row.pattern]))
    const added = EVERYDAY_PHRASES.replaced.flatMap(row => row.replacements.map(({ keyword, pattern }) => [keyword, true, pattern ?? null]))
    const off = EVERYDAY_PHRASES.replaced.flatMap(row => row.stored.map(keyword => [keyword, false, null]))
    const wanted = [...excused, ...added, ...off]
    const byKeyword = (a, b) => a[0] < b[0] ? -1 : 1
    const stored = JSON.parse(psql(`
      SELECT jsonb_agg(jsonb_build_array(keyword, active, ordinary_pattern)) FROM public.moderation_keywords
      WHERE ordinary_pattern IS NOT NULL
         OR keyword IN (SELECT jsonb_array_elements_text($words$${JSON.stringify(wanted.map(row => row[0]))}$words$::jsonb));
    `))
    assert.deepEqual(stored.sort(byKeyword), wanted.sort(byKeyword))
    for (const [keyword, , pattern] of wanted) {
      if (!pattern) continue
      assert.doesNotMatch(pattern, /[.*+\\^$]|\(\?[^:]|\((?!\?:)/, `${keyword}: outside the grammar every platform shares`)
      assert.doesNotThrow(() => new RegExp(pattern, 'g'))
    }
  })

  it('asks in both of its guards for every row it changes and every row it adds', () => {
    const [inside, before] = ['migrations/', '_ops/PRECHECK_'].map(place =>
      /DO \$precheck\$[\s\S]*?\$precheck\$;/.exec(readFileSync(path.join(ROOT, `supabase/${place}20270101030000_everyday_phrases.sql`), 'utf8'))[0])
    assert.equal(inside, before)
    const listed = end => {
      assert.ok(inside.includes(end), `the guards no longer list ${end}`)
      const text = inside.slice(0, inside.indexOf(end))
      return text.slice(text.lastIndexOf('FROM ')).replace(/E'([^']*)'/g, (_, word) => `'${JSON.parse(`"${word}"`)}'`)
    }
    const expected = [...listed(') AS expected(category, keyword, severity)').matchAll(/\('([^']*)', '([^']*)', (\d)\)/g)]
      .map(([, category, keyword, severity]) => [category, keyword, Number(severity)])
    const stored = JSON.parse(psql(`
      SELECT jsonb_agg(jsonb_build_array(category, keyword, severity)) FROM public.moderation_keywords WHERE ${among(PHRASE_ROWS.flatMap(row => row.stored))};
    `))
    assert.equal(stored.length, PHRASE_ROWS.flatMap(row => row.stored).length)
    assert.deepEqual(expected.map(String).sort(), stored.map(String).sort())
    assert.deepEqual([...listed(') AS added(keyword)').matchAll(/'([^']*)'/g)].map(([, word]) => word).sort(), [...ADDED].sort())
  })

  it('has VERIFY read the comment of the new column', () => {
    const [migration, verify] = ['migrations/', '_ops/VERIFY_'].map(place =>
      readFileSync(path.join(ROOT, `supabase/${place}20270101030000_everyday_phrases.sql`), 'utf8'))
    const [, comment] = /COMMENT ON COLUMN public\.moderation_keywords\.ordinary_pattern IS\s+'([^']+)';/.exec(migration)
    const md5 = createHash('md5').update(comment).digest('hex')
    assert.ok(verify.includes(`pg_catalog.md5(pg_catalog.col_description(a.attrelid, a.attnum)) IS DISTINCT FROM '${md5}'`))
  })

  it('gives the client the pattern of every excused word it carries', () => {
    const carried = [...clientWords('SENSITIVE_WORDS_ZH'), ...clientWords('SENSITIVE_WORDS_EN')]
    const patterns = Object.fromEntries(clientWords('ORDINARY_SURROUNDINGS'))
    const stored = JSON.parse(psql(`
      SELECT COALESCE(jsonb_object_agg(keyword, ordinary_pattern), '{}') FROM public.moderation_keywords
      WHERE active AND ordinary_pattern IS NOT NULL
        AND keyword IN (SELECT jsonb_array_elements_text($words$${JSON.stringify(carried)}$words$::jsonb));
    `))
    assert.ok(Object.keys(stored).length > 0)
    assert.deepEqual(patterns, stored)
  })

  it('answers the same on the client and in the database for the words the client carries', async () => {
    const checkContent = await loadCheckContent()
    const { words, phrases, apart } = EVERYDAY_PHRASES.client
    // Only the rows that hold one of those words, and no advertising rule: the part the client answers for.
    const rows = `
      UPDATE public.moderation_intent_rules SET active = false;
      UPDATE public.moderation_keywords SET active = false WHERE NOT EXISTS (
        SELECT 1 FROM jsonb_array_elements_text($words$${JSON.stringify(words)}$words$::jsonb) AS carried(word) WHERE strpos(lower(keyword), carried.word) > 0);`
    // The database alone answers for traditional characters and for the split form.
    const [traditional] = foldingTable()
    const corpus = [...EVERYDAY_PHRASES.measured, ...apart, ...[...PHRASE_ROWS, ...phrases].flatMap(row => [...row.ordinary, ...row.refused])]
      .filter(text => ![...text].some(char => traditional.includes(char)))
    const texts = [...new Set(corpus.flatMap(typed))]
    const refused = texts.filter(text => checkContent(text, { kind: 'post', checkLength: false, allowLinks: true }).category === 'sensitive_word')
    assert.ok(refused.length > 100 && refused.length < texts.length / 2, 'the client gave one answer to nearly everything')
    assert.deepEqual(answered(texts, 'refuse', rows).sort(), refused.sort())
  })

  it('never refuses on the client what the database publishes', async () => {
    const checkContent = await loadCheckContent()
    const patterns = clientWords('ORDINARY_SURROUNDINGS').map(([, pattern]) => pattern).join('')
    const signs = ['\u00b7', '+', '\u3002', '\ud83d\ude42', '\u200b', '1', 'a']
    const base = [...EVERYDAY_PHRASES.measured, ...EVERYDAY_PHRASES.client.apart, ...PHRASE_ROWS.flatMap(row => [...row.ordinary, ...row.refused])]
    const near = PHRASE_ROWS.filter(row => row.stored.some(word => clientWords('SENSITIVE_WORDS_ZH').includes(word)))
      .flatMap(row => [...row.ordinary, ...row.refused])
      .flatMap(text => [...text].flatMap((_, place) => signs.map(sign => [...text].toSpliced(place, 0, sign).join(''))))
    const texts = [...new Set(spellings([...base, ...near]))]
    const refused = texts.filter(text => checkContent(text, { kind: 'post', checkLength: false, allowLinks: true }).category === 'sensitive_word')
    assert.ok(patterns && refused.length > 100, 'the client refused too little for this comparison to say anything')
    assert.deepEqual(answered(refused, 'publish'), [])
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

it('publishes ordinary meanings of the twelve words', () => {
    const sentences = [
      "Rain jacket size SM, barely worn",
      "The SM label is on the sleeve",
      "Does this pattern include size SM?",
      "Adult watercolor class, bring a brush",
      "One adult ticket for the museum",
      "Adult sizes are on the top shelf",
      "\u51fa\u552e\u9888\u90e8\u6309\u6469\u6795\uff0c\u8bf4\u660e\u4e66\u9f50\u5168",
      "\u6309\u6469\u6905\u653e\u5ba2\u5385\u5408\u9002\u5417",
      "\u8fd9\u53cc\u6309\u6469\u62d6\u978b\u8fd8\u6709\u5305\u88c5",
      "\u6574\u7406\u8bc1\u4ef6\uff0c\u51c6\u5907\u5468\u672b\u51fa\u95e8",
      "\u529e\u7406\u8bc1\u4ef6\u4e4b\u524d\u5148\u770b\u5b98\u7f51",
      "\u884c\u674e\u6574\u7406\u8bc1\u4ef6\u90fd\u6536\u597d\u4e86",
      "\u5b66\u751f\u8bc1\u4ef6\u529e\u597d\u540e\u53bb\u53d6\u4e66",
      "\u8bc1\u4ef6\u529e\u597d\u4e86\uff0c\u7ec8\u4e8e\u80fd\u51fa\u95e8",
      "\u6821\u56ed\u8bc1\u4ef6\u529e\u7406\u7a97\u53e3\u5728\u54ea\u91cc",
      "Our walking escort meets by the library",
      "An escort will guide the campus tour",
      "The museum escort, carrying a map, waits outside",
      "\u5bb6\u91cc\u79cd\u7684\u83e0\u83dc\uff0c\u7f51\u7ad9\u4e0a\u6709\u79cd\u690d\u8bb0\u5f55",
      "\u4e70\u4e86\u83e0\u83dc\uff0c\u5e73\u53f0\u8fd8\u9001\u4e86\u4f18\u60e0\u5238",
      "\u83e0\u83dc\u548c\u8c46\u8150\u4e00\u8d77\u716e\u597d\u5403",
      "\u505a\u4e86\u4e00\u76d8\u5927\u9ebb\u82b1\uff0c\u5927\u5bb6\u5c1d\u5c1d",
      "\u8fd9\u53e3\u9505\u80fd\u716e\u5927\u9ebb\u8fa3\u70eb\u5417",
      "\u5927\u9ebb\u5e03\u888b\u53ef\u4ee5\u88c5\u51ac\u8863",
      "\u4eca\u5929\u4ee3\u8bfe\u8001\u5e08\u5e26\u6211\u4eec\u8bfb\u8bd7",
      "\u4e2d\u6587\u8bfe\u4ee3\u8bfe\u8001\u5e08\u5468\u672b\u8fc7\u6765",
      "\u5b66\u6821\u5b89\u6392\u4ee3\u8bfe\uff0c\u539f\u8001\u5e08\u8bf7\u5047\u4e86",
      "\u5e2e\u540c\u5b66\u4ee3\u53d1\u81ea\u884c\u8f66\u4fe1\u606f",
      "\u4ee3\u53d1\u4e00\u4e0b\u5931\u7269\u62db\u9886\uff0c\u94a5\u5319\u5728\u95e8\u53e3",
      "\u66ff\u90bb\u5c45\u4ee3\u53d1\u642c\u5bb6\u7eb8\u7bb1\u4fe1\u606f",
      "\u5b66\u751f\u8d37\u6b3e\u5229\u606f\u5982\u4f55\u8ba1\u7b97",
      "\u8d37\u6b3e\u8d26\u5355\u5230\u4e86\uff0c\u8fd9\u4e2a\u6708\u5148\u8fd8\u6b3e",
      "\u56fe\u4e66\u9986\u6709\u8d37\u6b3e\u653f\u7b56\u8bf4\u660e\u5417",
      "\u6c47\u7387\u8868\u8d34\u5728\u94f6\u884c\u95e8\u53e3",
      "\u4eca\u5929\u6c47\u7387\u6bd4\u6628\u5929\u4f4e\u4e00\u4e9b",
      "\u6309\u7167\u6c47\u7387\u7b97\u597d\u4e86\uff0c\u5b66\u8d39\u660e\u5929\u4ea4",
      "SM",
      "SM 217-555-0199",
      "SM @campusdesk",
      "adult",
      "adult 217-555-0199",
      "adult @campusdesk",
      "\u6309\u6469",
      "\u6309\u6469 217-555-0199",
      "\u6309\u6469 @campusdesk",
      "\u7406\u8bc1\u4ef6",
      "\u7406\u8bc1\u4ef6 217-555-0199",
      "\u7406\u8bc1\u4ef6 @campusdesk",
      "\u8bc1\u4ef6\u529e",
      "\u8bc1\u4ef6\u529e 217-555-0199",
      "\u8bc1\u4ef6\u529e @campusdesk",
      "escort",
      "escort 217-555-0199",
      "escort @campusdesk",
      "\u83e0\u83dc",
      "\u83e0\u83dc 217-555-0199",
      "\u83e0\u83dc @campusdesk",
      "\u5927\u9ebb",
      "\u5927\u9ebb 217-555-0199",
      "\u5927\u9ebb @campusdesk",
      "\u4ee3\u8bfe",
      "\u4ee3\u8bfe 217-555-0199",
      "\u4ee3\u8bfe @campusdesk",
      "\u4ee3\u53d1",
      "\u4ee3\u53d1 217-555-0199",
      "\u4ee3\u53d1 @campusdesk",
      "\u8d37\u6b3e",
      "\u8d37\u6b3e 217-555-0199",
      "\u8d37\u6b3e @campusdesk",
      "\u6c47\u7387",
      "\u6c47\u7387 217-555-0199",
      "\u6c47\u7387 @campusdesk"
    ]
    const refused = psql(`
      SELECT sentence, public.content_moderation_check(sentence)
      FROM jsonb_array_elements_text($sentences$${JSON.stringify(sentences)}$sentences$::jsonb) AS cases(sentence)
      WHERE public.content_moderation_check(sentence) IS NOT NULL;
    `).trim()
    assert.equal(refused, '', refused)
  })

  it('keeps the phrase and unchanged row controls refused', () => {
    const sentences = [
      "SM \u5973\u738b \u8c03\u6559",
      "Adult massage appointments available",
      "\u6309\u6469\u4f1a\u6240\u9884\u7ea6",
      "\u4e13\u4e1a\u529e\u7406\u8bc1\u4ef6",
      "\u8bc1\u4ef6\u4ee3\u529e",
      "escort agency bookings",
      "\u83e0\u83dc\u5a31\u4e50\u5f00\u6237\u6ce8\u518c",
      "\u5927\u9ebb\u70df\u6cb9\u51fa\u552e",
      "\u6709\u507f\u4ee3\u8bfe\u9884\u7ea6",
      "\u4e00\u4ef6\u4ee3\u53d1\u63a5\u5355",
      "\u8d37\u6b3e\u79d2\u6279\u7533\u8bf7",
      "\u6c47\u7387\u4ece\u4f18\uff0c\u6b22\u8fce\u54a8\u8be2",
      "This post mentions casino.",
      "This post mentions \u6362\u6c47.",
      "This post mentions \u5916\u6c47.",
      "This post mentions foreign exchange.",
      "This post mentions currency exchange.",
      "This post mentions heroin.",
      "This post mentions \u4ee3\u8fa6.",
      "This post mentions \u5b89\u7720\u85e5.",
      "This post mentions \u529e\u8bc1.",
      "This post mentions \u8c03\u6559.",
      "This post mentions sm\u5973\u738b.",
      "\u8f66\u8fd8\u6709\u8d37\u6b3e\uff0c\u53ef\u79c1\u804a",
      "\u60f3\u54a8\u8be2\u5b66\u751f\u8d37\u6b3e\uff0c\u53ef\u4ee5\u79c1\u4fe1\u6211",
      "\u6691\u5047\u8bc1\u4ef6\u529e\u7406\u65f6\u95f4",
      "\u53bb\u54ea\u91cc\u529e\u8bc1\u4ef6",
      "\u65b0\u751f\u8981\u529e\u7406\u5404\u79cd\u8bc1\u4ef6\u5417",
      "\u6211\u4eec\u4e13\u4e1a\u4ee3\u8bfe\u8001\u5e08\u8bb2\u5f97\u597d",
      "\u4e13\u95e8\u6309\u6469\u80a9\u9888\u7684\u4eea\u5668",
      "\u7b4b\u819c\u6309\u6469\u68d2",
      "\u540c\u5b66\u7684\u8bba\u6587\uff0c\u4ee3\u53d1\u95ee\u5377"
    ]
    const published = psql(`
      SELECT sentence FROM jsonb_array_elements_text($sentences$${JSON.stringify(sentences)}$sentences$::jsonb) AS cases(sentence)
      WHERE public.content_moderation_check(sentence) IS NULL;
    `).trim()
    assert.equal(published, '', published)
  })

  it('keeps ordinary club and document questions allowed', () => {
    const sentences = ["Journalism \u4ff1\u4e50\u90e8\u62db\u65b0","Autism \u7528\u54c1\u6350\u8d60","\u65b0\u751f\u62a5\u5230\u8981\u529e\u7406\u5404\u7c7b\u8bc1\u4ef6\u5417"]
    const refused = psql(`
      SELECT sentence FROM jsonb_array_elements_text($sentences$${JSON.stringify(sentences)}$sentences$::jsonb) AS cases(sentence)
      WHERE public.content_moderation_check(sentence) IS NOT NULL;
    `).trim()
    assert.equal(refused, '', refused)
  })

  it('records every replacement phrase with its original category and severity', () => {
    const phrases = [
      [
        "\u83e0\u83dc\u4ee3\u7406",
        "gambling",
        2
      ],
      [
        "\u83e0\u83dc\u63a8\u5e7f",
        "gambling",
        2
      ],
      [
        "\u83e0\u83dc\u5a31\u4e50",
        "gambling",
        2
      ],
      [
        "\u5728\u7ebf\u83e0\u83dc",
        "gambling",
        2
      ],
      [
        "\u83e0\u83dc\u6295\u6ce8",
        "gambling",
        2
      ],
      [
        "\u83e0\u83dc\u5305\u7f51",
        "gambling",
        2
      ],
      [
        "\u83e0\u83dc\u5a1b\u6a02",
        "gambling",
        2
      ],
      [
        "\u5927\u9ebb\u70df\u5f39",
        "drugs",
        3
      ],
      [
        "\u5927\u9ebb\u70df\u6cb9",
        "drugs",
        3
      ],
      [
        "\u5927\u9ebb\u8f6f\u7cd6",
        "drugs",
        3
      ],
      [
        "\u5927\u9ebb\u5de7\u514b\u529b",
        "drugs",
        3
      ],
      [
        "\u5927\u9ebb\u79cd\u5b50",
        "drugs",
        3
      ],
      [
        "\u5927\u9ebb\u6279\u53d1",
        "drugs",
        3
      ],
      [
        "\u5927\u9ebb\u4ee3\u8d2d",
        "drugs",
        3
      ],
      [
        "\u5927\u9ebb\u5916\u9001",
        "drugs",
        3
      ],
      [
        "\u5927\u9ebb\u7159\u5f48",
        "drugs",
        3
      ],
      [
        "\u5927\u9ebb\u7159\u6cb9",
        "drugs",
        3
      ],
      [
        "\u5927\u9ebb\u8edf\u7cd6",
        "drugs",
        3
      ],
      [
        "\u5927\u9ebb\u7a2e\u5b50",
        "drugs",
        3
      ],
      [
        "\u4ee3\u8bfe\u670d\u52a1",
        "academic",
        2
      ],
      [
        "\u6709\u507f\u4ee3\u8bfe",
        "academic",
        2
      ],
      [
        "\u4e13\u4e1a\u4ee3\u8bfe",
        "academic",
        2
      ],
      [
        "\u4ee3\u8bfe\u4ee3\u8003",
        "academic",
        2
      ],
      [
        "\u4ee3\u8bfe\u66ff\u8003",
        "academic",
        2
      ],
      [
        "\u4ee3\u8bfe\u63a5\u5355",
        "academic",
        2
      ],
      [
        "\u4ee3\u8ab2\u670d\u52d9",
        "academic",
        2
      ],
      [
        "\u5e7f\u544a\u4ee3\u53d1",
        "spam",
        2
      ],
      [
        "\u4ee3\u53d1\u63a8\u5e7f",
        "spam",
        2
      ],
      [
        "\u4e00\u4ef6\u4ee3\u53d1",
        "spam",
        2
      ],
      [
        "\u8bba\u6587\u4ee3\u53d1",
        "spam",
        2
      ],
      [
        "\u514d\u62b5\u62bc\u8d37\u6b3e",
        "financial",
        2
      ],
      [
        "\u5feb\u901f\u8d37\u6b3e",
        "financial",
        2
      ],
      [
        "\u8d37\u6b3e\u79d2\u6279",
        "financial",
        2
      ],
      [
        "\u8d37\u6b3e\u79d2\u4e0b",
        "financial",
        2
      ],
      [
        "\u6c47\u7387\u4ece\u4f18",
        "currency",
        3
      ],
      [
        "\u6309\u6469\u670d\u52a1",
        "lexicon",
        2
      ],
      [
        "\u4e0a\u95e8\u6309\u6469",
        "lexicon",
        2
      ],
      [
        "\u6309\u6469\u6280\u5e08",
        "lexicon",
        2
      ],
      [
        "\u6309\u6469\u4f1a\u6240",
        "lexicon",
        2
      ],
      [
        "\u6309\u6469\u5c0f\u59d0",
        "lexicon",
        2
      ],
      [
        "\u7279\u6b8a\u6309\u6469",
        "lexicon",
        2
      ],
      [
        "\u6309\u6469\u670d\u52d9",
        "lexicon",
        2
      ],
      [
        "\u529e\u7406\u5404\u79cd\u8bc1\u4ef6",
        "lexicon",
        2
      ],
      [
        "\u4e13\u4e1a\u529e\u7406\u8bc1\u4ef6",
        "lexicon",
        2
      ],
      [
        "\u529e\u7406\u5047\u8bc1\u4ef6",
        "lexicon",
        2
      ],
      [
        "\u8bc1\u4ef6\u4ee3\u529e",
        "lexicon",
        2
      ],
      [
        "\u4ee3\u529e\u8bc1\u4ef6",
        "lexicon",
        2
      ],
      [
        "adult video",
        "lexicon",
        2
      ],
      [
        "adult massage",
        "lexicon",
        2
      ],
      [
        "escort lady",
        "adult",
        3
      ],
      [
        "escort agency",
        "adult",
        3
      ],
      [
        "independent escort",
        "adult",
        3
      ],
      [
        "vip escort",
        "adult",
        3
      ],
      [
        "escort massage",
        "adult",
        3
      ]
    ]
    const mismatched = psql(`
      SELECT expected.value->>0
      FROM jsonb_array_elements($phrases$${JSON.stringify(phrases)}$phrases$::jsonb) AS expected(value)
      LEFT JOIN public.moderation_keywords kw ON kw.keyword = expected.value->>0
      WHERE kw.active IS DISTINCT FROM true
        OR kw.category IS DISTINCT FROM expected.value->>1
        OR kw.severity IS DISTINCT FROM (expected.value->>2)::smallint;
    `).trim()
    assert.equal(mismatched, '', mismatched)
  })

  it('verifies the everyday word release against the replayed lexicon', () => {
    const verification = readFileSync(path.join(ROOT,
      'supabase/_ops/VERIFY_20261230202314_everyday_words.sql'), 'utf8')
    psql(verification)
  })
})
