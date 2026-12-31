import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { after, before, describe, it } from 'node:test'
import { bin, functionSql, readMigration, readOps, SKIP } from './fixtures/community-p3-database.mjs'
import { uniqueTitles } from './verify-staging-write-path.mjs'

/*
 * Migration I (20261223014705): a keyword of five or more Latin letters and digits is confirmed at a word start
 * after its substring match, so two ordinary words no longer close up into one ("Please come" held secom).
 *
 * The cluster is a throwaway PostgreSQL 17 one, booted like the cluster of moderation-contact-and-ad-policy.test.mjs.
 * Unlike that test, which installs the thirty keyword rows its corpora can reach, this one runs the moderation half
 * of the migration chain, so the keyword table is every row the chain seeds and switches off. Every sentence is
 * judged on the chain as 20260916222000 left it and after migration I, the state its three _ops files belong to.
 * On a tree without migration I the second reading equals the first and the sentences that must be allowed are
 * still refused. The sentences are judged once more, at the end, after the next definition of the function.
 */

const STEM = '20261223014705_moderation_latin_word_start'
const MIGRATION_I = `${STEM}.sql`
// The next definition of the keyword filter, and the word list it was written against.
const NEXT_STEM = '20261231120000_everyday_phrases'
const NEXT = `${NEXT_STEM}.sql`
const WORDS = '20261230202314_everyday_words.sql'
const PATTERNS = '20260916222000_precompute_moderation_patterns.sql'
const CHECK = 'public.content_moderation_check'
const NORMALIZE = 'public.content_moderation_normalize'
const COLUMN = 'latin_confirm_pattern'

// One statement of a migration, from its opening words to the semicolon that ends it.
function statement(source, opening) {
  const start = source.indexOf(opening)
  assert.ok(start >= 0 && source.indexOf(opening, start + 1) < 0, `${opening}: expected exactly once`)
  return source.slice(start, source.indexOf(';', start) + 1)
}

// The moderation half of the chain, in order. A migration that also writes to tables this cluster does not have
// gives only its statements on the keyword table and the two functions; the rest run whole.
function chainThroughPatterns() {
  const first = readMigration('024_content_moderation.sql')
  const seed = 'INSERT INTO public.moderation_keywords (keyword, category, severity) VALUES'
  return [
    'CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;',
    statement(first, 'CREATE TABLE IF NOT EXISTS public.moderation_keywords ('),
    statement(first, 'CREATE UNIQUE INDEX IF NOT EXISTS moderation_keywords_kw_uniq'),
    statement(first, 'ALTER TABLE public.moderation_keywords ENABLE ROW LEVEL SECURITY'),
    functionSql(first, NORMALIZE),
    functionSql(first, CHECK),
    statement(first, seed),
    readMigration('025_content_moderation_lexicon.sql'),
    statement(readMigration('057_function_privilege_hardening.sql'), `revoke execute on function ${CHECK}(text)`),
    statement(readMigration('071_remove_currency_exchange.sql'), seed),
    readMigration('20260901071645_english_profanity_keywords.sql'),
    readMigration('20260903023000_lexicon_marketplace_vocabulary.sql'),
    readMigration('20260903060000_allow_contact_info_and_layer_ad_detection.sql'),
    readMigration('20260904060000_ad_signals_stop_catching_ordinary_listings.sql'),
    `BEGIN;${readMigration('20260914220849_inline_moderation_han_fold.sql')}COMMIT;`,
    `BEGIN;${readMigration(PATTERNS)}COMMIT;`,
  ]
}

// Every migration after 20260916222000 that issues the keyword filter again, in order.
function laterDefinitions() {
  return readdirSync(new URL('../supabase/migrations/', import.meta.url))
    .filter(name => name.endsWith('.sql') && name > PATTERNS).sort()
    .filter(name => readMigration(name).includes(`FUNCTION ${CHECK}`))
}

// The two corpora of the frozen policy test (45 variants, 21 everyday sentences) with its intent and control
// sentences, cut from its source text: [id, is it an advertisement or a blocked control, text].
function frozenCorpora() {
  const source = readFileSync(new URL('./moderation-contact-and-ad-policy.test.mjs', import.meta.url), 'utf8')
  const cut = name => {
    const start = source.indexOf(`const ${name} = [`)
    assert.ok(start >= 0, `${name} is no longer in the frozen test`)
    return new Function(`return ${source.slice(source.indexOf('[', start), source.indexOf('\n]\n', start) + 2)}`)()
  }
  return {
    variants: cut('VARIANTS').map(([id, isAd, text]) => [id, isAd, text]),
    benign: [...cut('BENIGN'), ...cut('BENIGN_INTENT')].map(([id, text]) => [id, false, text]),
    controls: cut('CONTROLS').map(([id, text]) => [id, id.startsWith('block'), text]),
  }
}

// Item 1 d of D-69. Refused before the migration, allowed after it.
const EVERYDAY = [
  'Sublease for ex-roommate', 'Good for exercise', 'Please come by after 5pm', 'These computers still work',
  'The house comes with a parking spot', 'For example, the desk is 120cm', 'Available since start of semester',
  'The hero in this movie', 'Jack assembled the desk', 'Tables and rosters', 'Cheaper than any competitor',
  'Thanks to everyone who replied', 'Looking for someone who rents near Green St',
]
// What the migration gives up: a keyword right after a letter or digit, and a spaced spelling followed at once by
// a letter or digit. (The spaced spellings of heroin and forex are in the keyword table below.)
const ACCEPTED_LOSSES = ['cryptocasino', '100casino', 'ghost writers', 'dai xie2024']
// Refused before and after: spaced, separated, invisible and full-width spellings, and a keyword joined to the
// word before it by a separator.
const STILL_REFUSED = [
  'dai xie lun wen', 'dai kao', 'only fans', 'hire a ghost writer for essay', 'w h o r e',
  'w.h.o.r.e', 'w-h-o-r-e', 'w_h_o_r_e', 'cas\u200bino', '\uff43\uff41\uff53\uff49\uff4e\uff4f', 'FAKE  ID', 'fakeid',
  'buy-cocaine now', 'online_casino tonight', 'get.heroin here', 'cheap,cocaine', 'u.r.a.whore', 'go_kill yourself',
  '\uff22\uff55\uff59\uff0d\uff43\uff4f\uff43\uff41\uff49\uff4e\uff45',
]
// Ordinary text that is refused as it was before.
const STILL_FALSE_POSITIVE = ['hero-in', 'heroine', 'fake ideas', 'who re-sells']
// The sentences a keyword is put into, and the only two keywords whose spaced spelling the migration lets through.
const FRAMES = {
  alone: word => word,
  'sentence start': word => `${word} was written on the wall`,
  'mid-sentence': word => `they wrote ${word} on the wall`,
  'after a Chinese character': word => `\u627e${word}`,
  'letters spaced': word => [...word.replaceAll(' ', '')].join(' '),
}
const SPACED_ALLOWED = ['forex', 'heroin']
// The long Latin keywords WORDS switches off.
const EVERYDAY_WORDS = ['adrenaline', 'adult', 'amateur', 'escort', 'hardcore', 'suicide']
// A row NEXT switches off, and rows it adds: as listed, in traditional characters, and one listed in simplified ones only.
const LISTED_WORD = '\u6709\u610f\u8005'
const ADDED_WORDS = ['\u4ee3\u529e\u6bd5\u4e1a\u8bc1', '\u7562\u696d\u8b49\u6210\u7e3e\u55ae\u5b9a', '\u4ee3\u8fa6\u7562\u696d\u8b49']
// The two listing titles the staging write-path check sends, as it sends them.
const STAGING_TITLES = uniqueTitles('1756400000000')

// A text as an ASCII-only E'' literal.
const literal = text => `E'${[...text].map(char => {
  const code = char.codePointAt(0)
  if (char === "'") return "''"
  if (char === '\\') return '\\\\'
  if (code >= 0x20 && code < 0x7f) return char
  return code > 0xffff ? `\\U${code.toString(16).padStart(8, '0')}` : `\\u${code.toString(16).padStart(4, '0')}`
}).join('')}'`
const md5 = text => createHash('md5').update(text).digest('hex')
const bodyOf = sql => /AS (\$[a-z_]*\$)([\s\S]*?)\1/i.exec(sql)[2]
// The generation expression of the column, as the migration and VERIFY write it.
const expressionIn = sql => /\n( *CASE\n *WHEN pg_catalog\.lower\([\s\S]*?\n *END)\)/.exec(sql)[1]

describe('a long Latin keyword is confirmed at a word start (migration I)', { skip: SKIP, concurrency: 1 }, () => {
  let clusterDir = null
  let env = null
  const corpora = frozenCorpora()
  const later = laterDefinitions()
  const own = later.filter(name => name === MIGRATION_I)
  const issued = () => own.map(readMigration).join('\n')
  // The sentences judged in every reading: [group, name, text].
  const sentences = []
  const state = {}

  const psqlArgs = ['-X', '--quiet', '--tuples-only', '--no-align', '--field-separator=\t', '--set=ON_ERROR_STOP=1', '-d', 'postgres']
  const psql = sql => execFileSync(path.join(bin, 'psql'), psqlArgs, {
    input: `SET client_min_messages = warning;\n${sql}`, encoding: 'utf8', env, maxBuffer: 16 * 1024 * 1024, stdio: ['pipe', 'pipe', 'pipe'],
  })
  // null when the statements ran, otherwise the first error.
  const attempt = sql => {
    try { psql(sql); return null } catch (error) { return /ERROR:\s+(.*)/.exec(String(error.stderr))?.[1] ?? String(error.message) }
  }
  // One of the three _ops files of a migration as psql is handed it: its first error and its notices.
  const ops = (prefix, stem = STEM) => {
    const result = spawnSync(path.join(bin, 'psql'), psqlArgs, { input: readOps(`${prefix}_${stem}.sql`), encoding: 'utf8', env, maxBuffer: 16 * 1024 * 1024 })
    const output = `${result.stdout}\n${result.stderr}`
    return {
      error: /ERROR:\s+(.*)/.exec(output)?.[1] ?? (result.status === 0 ? null : `psql exited ${result.status}`),
      notices: [...output.matchAll(/NOTICE:\s+(.*)/g)].map(match => match[1]),
    }
  }
  const failedCases = run => run.notices.filter(line => /^LATINWS_CASE\|[^|]+\|pass=f/.test(line)).map(line => line.split('|')[1])

  // 'refused' or 'allowed' for every sentence, in order.
  const verdicts = () => {
    const out = psql(`SELECT v.n, coalesce(${CHECK}(v.t), 'allowed') FROM (VALUES\n${
      sentences.map(([, , text], index) => `(${index}, ${literal(text)})`).join(',\n')}) AS v(n, t) ORDER BY v.n;`)
    const answers = out.split('\n').filter(Boolean).map(line => line.split('\t')[1])
    assert.equal(answers.length, sentences.length, 'the sentences did not come back whole')
    assert.deepEqual([...new Set(answers)].sort(), ['allowed', 'sensitive_word'], 'a refusal is always sensitive_word')
    return answers.map(answer => answer === 'allowed' ? 'allowed' : 'refused')
  }
  // What must not change: every keyword row and intent rule, and everything about the three functions but the body
  // of the keyword filter.
  const fixed = () => psql(`SELECT fact FROM (
    SELECT 1 AS ord, 'keywords ' || count(*) || ' ' || md5(string_agg(concat_ws('|', id, keyword, category, severity, active, created_at, match_word_boundary, match_pattern), E'\\n' ORDER BY id)) AS fact
      FROM public.moderation_keywords
    UNION ALL
    SELECT 2, 'rules ' || count(*) || ' ' || md5(string_agg(concat_ws('|', noun, signals, active, created_at), E'\\n' ORDER BY noun)) FROM public.moderation_intent_rules
    UNION ALL
    SELECT 3, concat_ws('|', p.oid::regprocedure, pg_get_function_arguments(p.oid), pg_get_function_result(p.oid), l.lanname, p.prosecdef, p.provolatile,
             p.proconfig, p.proowner::regrole, p.proacl, CASE WHEN p.proname <> 'content_moderation_check' THEN md5(p.prosrc) END)
      FROM pg_proc AS p JOIN pg_language AS l ON l.oid = p.prolang
     WHERE p.proname IN ('content_moderation_check', 'content_moderation_normalize', 'content_moderation_fold_han')
    ) AS facts ORDER BY ord, fact;`)
  const reading = () => ({
    verdicts: verdicts(),
    fixed: fixed(),
    body: psql(`SELECT md5(prosrc) FROM pg_proc WHERE oid = '${CHECK}(text)'::regprocedure;`).trim(),
    precheck: ops('PRECHECK'),
    verify: ops('VERIFY'),
    regression: ops('REGRESSION'),
  })
  const switchOff = (words, active) => psql(`UPDATE public.moderation_keywords SET active = ${active} WHERE keyword IN (${words.map(word => `'${word}'`).join(', ')});`)
  const apply = names => names.map(name => attempt(readMigration(name))).filter(Boolean)
  const applyOwn = () => apply(own)
  // The database as it was before the migration: the earlier body back, the new column gone.
  const putBack = () => attempt(`${functionSql(readMigration(PATTERNS), CHECK)}\nALTER TABLE public.moderation_keywords DROP COLUMN ${COLUMN};`)

  before(() => {
    clusterDir = mkdtempSync(path.join(tmpdir(), 'caaci-latin-word-'))
    const data = path.join(clusterDir, 'data')
    env = {
      PATH: process.env.PATH, PGHOST: clusterDir, PGUSER: 'postgres', PGDATABASE: 'postgres', PGCLIENTENCODING: 'UTF8',
      PGPASSFILE: path.join(clusterDir, 'no-pgpass'), PGSERVICEFILE: path.join(clusterDir, 'no-pgservice'), PGCONNECT_TIMEOUT: '10',
    }
    let lastError = null
    for (const locale of ['en_US.UTF-8', 'C.UTF-8', 'zh_CN.UTF-8', null]) {
      try {
        execFileSync(path.join(bin, 'initdb'), ['-D', data, '-U', 'postgres', '-A', 'trust', '-E', 'UTF8', '--no-sync', ...(locale ? ['--locale', locale] : [])], { stdio: 'pipe' })
        lastError = null
        break
      } catch (error) {
        lastError = error
        rmSync(data, { recursive: true, force: true })
      }
    }
    if (lastError) throw lastError
    execFileSync(path.join(bin, 'pg_ctl'), ['-D', data, '-w', '-l', path.join(clusterDir, 'log'), '-o', `-c listen_addresses='' -k ${clusterDir}`, 'start'], { stdio: 'pipe' })
    for (const part of chainThroughPatterns()) psql(part)

    // Every active keyword made of five or more letters and digits, spaces between its words allowed.
    state.keywords = psql(`SELECT lower(keyword) FROM public.moderation_keywords
      WHERE active AND lower(keyword) ~ '^[a-z0-9 ]+$' AND length(replace(lower(keyword), ' ', '')) >= 5 ORDER BY 1;`).split('\n').filter(Boolean)
    for (const text of EVERYDAY) sentences.push(['everyday', text, text])
    for (const text of ACCEPTED_LOSSES) sentences.push(['accepted loss', text, text])
    for (const text of STILL_REFUSED) sentences.push(['still refused', text, text])
    for (const text of STILL_FALSE_POSITIVE) sentences.push(['still a false positive', text, text])
    for (const [frame, build] of Object.entries(FRAMES)) sentences.push(['frame', frame, build('lantern')])
    for (const [answer, title] of Object.entries(STAGING_TITLES)) sentences.push(['staging title', answer, title])
    for (const word of state.keywords) for (const [frame, build] of Object.entries(FRAMES)) sentences.push([frame, word, build(word)])
    for (const [group, rows] of Object.entries(corpora)) for (const [id, , text] of rows) sentences.push([`corpus ${group}`, id, text])

    state.before = reading()
    // The preflight reads no keyword row: two words switched off, as an operator may have done, do not fail it.
    switchOff(['forex', 'adult'], false)
    state.precheckSwitchedOff = ops('PRECHECK')
    switchOff(['forex', 'adult'], true)
    state.fixedAfterSwitching = fixed()

    state.applyErrors = applyOwn()
    state.after = reading()
    // Nor does the verification, and the regression does not judge a refusal whose keyword is switched off.
    switchOff(['forex', 'casino', 'whore'], false)
    state.switchedOff = { verify: ops('VERIFY'), regression: ops('REGRESSION') }
    switchOff(['forex', 'casino', 'whore'], true)

    state.againErrors = applyOwn()
    state.again = reading()
    state.putBackError = putBack()
    state.restored = reading()
    state.reapplyErrors = applyOwn()
    state.reapplied = reading()
  })

  after(() => {
    if (!clusterDir) return
    try {
      execFileSync(path.join(bin, 'pg_ctl'), ['-D', path.join(clusterDir, 'data'), '-m', 'immediate', 'stop'], { stdio: 'pipe' })
    } catch { /* the cluster is disposable; the directory goes either way */ }
    rmSync(clusterDir, { recursive: true, force: true })
  })

  // [name, verdict before, verdict after] of every sentence in the named groups.
  const judged = (...groups) => sentences.flatMap(([group, name, text], index) =>
    groups.includes(group) ? [[`${group}: ${name === text ? text : `${name} (${text})`}`, state.before.verdicts[index], state.after.verdicts[index]]] : [])
  const named = (rows, pick) => rows.filter(pick).map(([name]) => name)

  it('migration I is the next definition of the keyword filter, and one more follows it', () => {
    assert.deepEqual(later, [MIGRATION_I, NEXT])
    assert.deepEqual(state.applyErrors, [])
  })

  it('the chain seeds the long Latin keywords the sentences rely on', () => {
    // Control: nothing below can pass by reading an empty keyword list.
    assert.ok(state.keywords.length >= 60, `only ${state.keywords.length} long Latin keywords are active`)
    for (const word of ['casino', 'cocaine', 'daixie', 'daikao', 'fake id', 'forex', 'ghostwriter', 'heroin', 'kill yourself', 'onlyfans', 'secom', 'whore']) {
      assert.ok(state.keywords.includes(word), `${word} is not an active keyword of the chain`)
    }
    assert.deepEqual(named(judged('frame'), ([, was, is]) => was !== 'allowed' || is !== 'allowed'), [], 'the sentence frames must be allowed by themselves')
  })

  it('before the migration the everyday sentences are refused, with everything it gives up', () => {
    assert.deepEqual(named(judged('everyday', 'accepted loss'), ([, was]) => was !== 'refused'), [])
  })

  it('after it the everyday sentences are allowed', () => {
    assert.deepEqual(named(judged('everyday'), ([, , is]) => is !== 'allowed'), [])
  })

  it('spaced, separated, invisible and full-width spellings are refused before and after', () => {
    assert.deepEqual(named(judged('still refused'), ([, was, is]) => was !== 'refused' || is !== 'refused'), [])
  })

  it('every long keyword is refused alone, at a sentence start, mid-sentence and after a Chinese character', () => {
    const rows = judged('alone', 'sentence start', 'mid-sentence', 'after a Chinese character')
    assert.equal(rows.length, state.keywords.length * 4)
    assert.deepEqual(named(rows, ([, was, is]) => was !== 'refused' || is !== 'refused'), [])
  })

  it('with a space between its letters every long keyword is refused, heroin and forex excepted', () => {
    const rows = judged('letters spaced')
    assert.deepEqual(named(rows, ([, was]) => was !== 'refused'), [])
    assert.deepEqual(named(rows, ([, , is]) => is !== 'refused'),
      SPACED_ALLOWED.map(word => `letters spaced: ${word} (${FRAMES['letters spaced'](word)})`))
  })

  it('the accepted losses are allowed and the known false positives are still refused', () => {
    assert.deepEqual(named(judged('accepted loss'), ([, , is]) => is !== 'allowed'), [])
    assert.deepEqual(named(judged('still a false positive'), ([, was, is]) => was !== 'refused' || is !== 'refused'), [])
  })

  it('the staging write-path check keeps its accepted and its refused title', () => {
    assert.deepEqual(judged('staging title').map(([, was, is]) => `${was} ${is}`), ['allowed allowed', 'refused refused'])
  })

  it('the two corpora of the frozen policy test read the same before and after', () => {
    assert.equal(corpora.variants.length, 45)
    assert.equal(corpora.benign.length, 21 + 6)
    const rows = judged('corpus variants', 'corpus benign', 'corpus controls')
    // No sentence of either corpus differs, so no long Latin difference is listed.
    assert.deepEqual(named(rows, ([, was, is]) => was !== is), [])
    // And with the new definition they still say what that test pins: every advertisement and blocked control
    // refused, every contact handle, everyday sentence and allowed control let through.
    const wanted = [...corpora.variants, ...corpora.benign, ...corpora.controls].map(([, refused]) => refused ? 'refused' : 'allowed')
    assert.deepEqual(rows.map(([, , is]) => is), wanted)
  })

  it('nothing else changes its verdict', () => {
    const changed = sentences.flatMap(([group, name], index) => state.before.verdicts[index] === state.after.verdicts[index] ? [] : [`${group}: ${name}`])
    assert.deepEqual(changed, [
      ...EVERYDAY.map(text => `everyday: ${text}`),
      ...ACCEPTED_LOSSES.map(text => `accepted loss: ${text}`),
      ...SPACED_ALLOWED.map(word => `letters spaced: ${word}`),
    ])
  })

  it('no keyword row or intent rule changes, and the function keeps its signature, attributes, owner and grants', () => {
    assert.equal(state.fixedAfterSwitching, state.before.fixed, 'switching two keywords off and on again leaves the rows as they were')
    assert.equal(state.after.fixed, state.before.fixed)
    // Control: the reading holds the rows and the function as the chain leaves them, closed to every client role.
    assert.match(state.before.fixed, /^keywords \d{4} [0-9a-f]{32}\nrules \d+ [0-9a-f]{32}\n/)
    assert.match(state.before.fixed, /\ncontent_moderation_check\(text\)\|raw text\|text\|plpgsql\|t\|s\|\{search_path=public\}\|postgres\|\{postgres=X\/postgres\}\n/)
  })

  it('the stored body is the one the migration, its guard and VERIFY name', () => {
    const migration = issued()
    const pinned = md5(bodyOf(functionSql(migration, CHECK)))
    assert.equal(state.before.body, md5(bodyOf(functionSql(readMigration(PATTERNS), CHECK))))
    assert.equal(state.after.body, pinned)
    assert.ok(migration.includes(`IF stored = '${pinned}'`), 'the guard accepts the body the file itself issues')
    assert.ok(migration.includes(`IF stored IS DISTINCT FROM '${state.before.body}'`), 'the guard asks for the body of 20260916222000')
    assert.ok(readOps(`VERIFY_${STEM}.sql`).includes(`'${CHECK}(text)', '${pinned}'`))
    assert.ok(readOps(`PRECHECK_${STEM}.sql`).includes(`'${CHECK}(text)', '${state.before.body}'`))
  })

  it('the new body differs from the earlier one only by the confirmation, and the migration writes no row', () => {
    const migration = issued()
    const replaced = '        ELSE norm LIKE kw.match_pattern END'
    const kept = functionSql(readMigration(PATTERNS), CHECK).split('\n').filter(line => line !== replaced)
    const added = []
    let at = 0
    for (const line of functionSql(migration, CHECK).split('\n')) {
      if (line === kept[at]) at++
      else added.push(line)
    }
    assert.equal(at, kept.length, 'every other line of the earlier statement is still there, in order')
    assert.ok(added.some(line => line.includes('ELSE CASE WHEN norm LIKE kw.match_pattern')), 'the substring match stays the first test')
    assert.deepEqual(added.filter(line => /\b(RETURN|RAISE|PERFORM|EXECUTE)\b/.test(line)), [], 'no new return or error')
    const statements = migration.replace(/--[^\n]*/g, '')
    assert.deepEqual(statements.match(/\b(INSERT|UPDATE|DELETE|TRUNCATE|GRANT|REVOKE|DROP|TRIGGER|POLICY)\b/gi), null)
    assert.equal(statements.match(/\bALTER TABLE\b/g).length, 1)
    assert.equal(statements.match(/\bCREATE OR REPLACE FUNCTION\b/g).length, 1)
    assert.doesNotMatch(migration, /\\y/, 'no \\y word boundary: PostgreSQL counts a Chinese character as a word character')
    for (const source of [migration, ...['PRECHECK', 'VERIFY', 'REGRESSION'].map(prefix => readOps(`${prefix}_${STEM}.sql`))]) {
      assert.doesNotMatch(source, /[^\x0a\x20-\x7e]/, 'the migration and its three _ops files are ASCII only')
    }
  })

  it('PRECHECK passes before the migration, with keywords switched off too, and names it once applied', () => {
    assert.equal(state.before.precheck.error, null)
    assert.equal(state.precheckSwitchedOff.error, null)
    assert.deepEqual(state.before.precheck.notices, [])
    assert.equal(state.after.precheck.error, 'moderation_latin_word_start_precheck_already_applied')
  })

  it('VERIFY refuses a database without the migration and passes with it, whatever is switched off', () => {
    assert.equal(state.before.verify.error, `moderation_latin_word_start_function_body:${CHECK}(text):${state.before.body}`)
    assert.equal(state.after.verify.error, null)
    assert.deepEqual(state.after.verify.notices, ['moderation_latin_word_start_verified'])
    assert.equal(state.switchedOff.verify.error, null)
    // The expression VERIFY recomputes every pattern with is the one the migration stores.
    assert.equal(expressionIn(readOps(`VERIFY_${STEM}.sql`)), expressionIn(issued()))
  })

  it('REGRESSION fails before the migration exactly where it changes a verdict, and passes after it', () => {
    assert.deepEqual(failedCases(state.before.regression), ['everyday-sentences-allowed', 'every-long-keyword-letters-spaced', 'accepted-losses-allowed'])
    assert.match(state.before.regression.error, /^LATINWS regression failed:/)
    assert.equal(state.after.regression.error, null)
    assert.ok(state.after.regression.notices.includes('LATINWS_TOTAL|cases=12|pass=12|fail=0'))
    assert.equal(state.switchedOff.regression.error, null)
    assert.ok(state.switchedOff.regression.notices.includes('LATINWS_TOTAL|cases=12|pass=12|fail=0'))
  })

  it('applying the migration twice changes nothing', () => {
    assert.deepEqual(state.againErrors, [])
    assert.deepEqual(state.again.verdicts, state.after.verdicts)
    assert.equal(state.again.fixed, state.after.fixed)
    assert.equal(state.again.body, state.after.body)
    assert.equal(state.again.verify.error, null)
  })

  it('the earlier body and no new column give the earlier verdicts back, and the migration applies again', () => {
    assert.equal(state.putBackError, null)
    assert.deepEqual(state.restored.verdicts, state.before.verdicts)
    assert.equal(state.restored.fixed, state.before.fixed)
    assert.equal(state.restored.precheck.error, null)
    assert.deepEqual(state.reapplyErrors, [])
    assert.deepEqual(state.reapplied.verdicts, state.after.verdicts)
    assert.equal(state.reapplied.verify.error, null)
  })

  describe('each check can fail', () => {
    const verifyError = () => ops('VERIFY').error
    const precheckError = () => ops('PRECHECK').error
    const commented = name => functionSql(readMigration('20260903060000_allow_contact_info_and_layer_ad_detection.sql'), name).replace('  SELECT LOWER(', '  -- drifted\n  SELECT LOWER(')

    it('a keyword edit takes effect at once and the pattern cannot be written by hand', () => {
      psql("INSERT INTO public.moderation_keywords (keyword, category, severity) VALUES ('Latin Probeword', 'test', 1);")
      const answers = psql(`SELECT concat_ws(',', ${['latin probeword here', 'a latinprobeword', 'xlatin probeword', 'latin probewords', 'l a t i n p r o b e w o r d']
        .map(text => `coalesce(${CHECK}('${text}'), 'allowed')`).join(', ')});`).trim()
      assert.equal(answers, 'sensitive_word,sensitive_word,allowed,sensitive_word,sensitive_word')
      assert.match(attempt(`UPDATE public.moderation_keywords SET ${COLUMN} = 'forged' WHERE keyword = 'Latin Probeword';`), /can only be updated to DEFAULT/)
      // Four letters make it a short keyword, which has no pattern.
      psql("UPDATE public.moderation_keywords SET keyword = 'lprb' WHERE keyword = 'Latin Probeword';")
      assert.equal(psql(`SELECT ${COLUMN} IS NULL FROM public.moderation_keywords WHERE keyword = 'lprb';`).trim(), 't')
      psql("DELETE FROM public.moderation_keywords WHERE keyword = 'lprb';")
      assert.equal(verifyError(), null)
    })

    it('VERIFY names the earlier body, and the migration refuses a database that is neither before nor after it', () => {
      psql(functionSql(readMigration(PATTERNS), CHECK))
      assert.equal(verifyError(), `moderation_latin_word_start_function_body:${CHECK}(text):${state.before.body}`)
      assert.match(attempt(issued()), /^moderation_latin_word_start_precondition:columns:.*latin_confirm_pattern:text:s$/)
      psql(functionSql(issued(), CHECK).replace('RETURN NULL;\nEND;', 'RETURN NULL; -- drifted\nEND;'))
      assert.match(attempt(issued()), /^moderation_latin_word_start_precondition:function_body:[0-9a-f]{32}$/)
      psql(functionSql(issued(), CHECK))
      assert.equal(verifyError(), null)
    })

    it('VERIFY names a changed helper, attribute, grant, column and pattern', () => {
      psql(commented(NORMALIZE))
      assert.match(verifyError(), new RegExp(`^moderation_latin_word_start_function_body:${NORMALIZE.replace('.', '\\.')}\\(text\\):[0-9a-f]{32}$`))
      psql(functionSql(readMigration('20260903060000_allow_contact_info_and_layer_ad_detection.sql'), NORMALIZE))
      psql(`ALTER FUNCTION ${CHECK}(text) VOLATILE;`)
      assert.equal(verifyError(), `moderation_latin_word_start_function_settings:${CHECK}(text):postgres|t|v|search_path=public|text|plpgsql`)
      psql(`ALTER FUNCTION ${CHECK}(text) STABLE;`)
      psql(`GRANT EXECUTE ON FUNCTION ${CHECK}(text) TO authenticated;`)
      assert.equal(verifyError(), `moderation_latin_word_start_function_grants:${CHECK}(text):authenticated`)
      psql(`REVOKE EXECUTE ON FUNCTION ${CHECK}(text) FROM authenticated;`)
      psql('ALTER TABLE public.moderation_keywords ADD COLUMN drifted text;')
      assert.match(verifyError(), /^moderation_latin_word_start_columns:.*latin_confirm_pattern:text:s,drifted:text:$/)
      psql('ALTER TABLE public.moderation_keywords DROP COLUMN drifted;')
      // Without the exception for forex its pattern also takes the spaced spelling.
      const expression = expressionIn(issued())
      psql(`ALTER TABLE public.moderation_keywords ALTER COLUMN ${COLUMN} SET EXPRESSION AS (${expression.replace("IN ('heroin', 'forex')", "IN ('heroin')")});`)
      assert.equal(verifyError(), 'moderation_latin_word_start_pattern:row:forex')
      psql(`ALTER TABLE public.moderation_keywords ALTER COLUMN ${COLUMN} SET EXPRESSION AS (${expression});`)
      assert.equal(verifyError(), null)
    })

    it('PRECHECK names a changed body, attribute, grant and column', () => {
      assert.equal(putBack(), null)
      try {
        assert.equal(precheckError(), null)
        psql(commented(NORMALIZE))
        assert.equal(precheckError(), `moderation_latin_word_start_precheck_drift:${NORMALIZE}(text)`)
        psql(functionSql(readMigration('20260903060000_allow_contact_info_and_layer_ad_detection.sql'), NORMALIZE))
        psql(`ALTER FUNCTION ${CHECK}(text) VOLATILE;`)
        assert.equal(precheckError(), `moderation_latin_word_start_precheck_drift:settings:${CHECK}(text)`)
        psql(`ALTER FUNCTION ${CHECK}(text) STABLE;`)
        psql(`GRANT EXECUTE ON FUNCTION ${CHECK}(text) TO anon;`)
        assert.equal(precheckError(), `moderation_latin_word_start_precheck_drift:grants:${CHECK}(text)`)
        psql(`REVOKE EXECUTE ON FUNCTION ${CHECK}(text) FROM anon;`)
        psql('ALTER TABLE public.moderation_keywords ADD COLUMN drifted text;')
        assert.match(precheckError(), /^moderation_latin_word_start_precheck_drift:columns:.*match_pattern:text:s,drifted:text:$/)
        psql('ALTER TABLE public.moderation_keywords DROP COLUMN drifted;')
        assert.equal(precheckError(), null)
      } finally {
        assert.deepEqual(applyOwn(), [])
      }
      assert.equal(verifyError(), null)
    })
  })

  // Last, because nothing after it reads the state of migration I.
  describe('the next definition adds one condition to that of migration I', () => {
    before(() => {
      state.wordErrors = apply([WORDS])
      // The platform's default privileges give the server's role what this cluster does not.
      psql(`GRANT EXECUTE ON FUNCTION ${CHECK}(text) TO service_role;`)
      const checks = () => Object.fromEntries(['PRECHECK', 'VERIFY', 'REGRESSION'].map(prefix => [prefix, ops(prefix, NEXT_STEM)]))
      state.checksBefore = checks()
      // What its two guards say, the read-only one and the one inside it, to a word list that is not the reviewed one.
      const refusal = (change, undo) => {
        psql(change)
        const errors = [ops('PRECHECK', NEXT_STEM).error, ...apply([NEXT])]
        psql(undo)
        return errors
      }
      const switched = active => `UPDATE public.moderation_keywords SET active = ${active} WHERE keyword = '${LISTED_WORD}';`
      const valued = severity => `UPDATE public.moderation_keywords SET severity = ${severity} WHERE keyword = '${LISTED_WORD}';`
      const existing = word => refusal(`INSERT INTO public.moderation_keywords (keyword, category, severity) VALUES ('${word}', 'lexicon', 2);`,
        `DELETE FROM public.moderation_keywords WHERE keyword = '${word}';`)
      state.refusals = {
        off: refusal(switched(false), switched(true)),
        severity: refusal(valued(3), valued(2)),
        existing: ADDED_WORDS.map(existing),
        column: refusal('ALTER TABLE public.moderation_keywords ADD COLUMN drifted text;', 'ALTER TABLE public.moderation_keywords DROP COLUMN drifted;'),
      }
      state.nextErrors = apply([NEXT])
      state.checksAfter = checks()
      state.next = reading()
    })

    it('its statement is that of migration I with the condition on ordinary surroundings', () => {
      const confirmation = 'kw.latin_confirm_pattern IS NULL OR confirm ~ kw.latin_confirm_pattern'
      const earlier = `          THEN ${confirmation}\n`
      const added = [
        `          THEN (${confirmation})`,
        '            -- An ordinary surrounding is set aside first; the keyword must still be there.',
        '            AND (kw.ordinary_pattern IS NULL',
        "              OR regexp_replace(norm, kw.ordinary_pattern, E'\\u2400', 'g') LIKE kw.match_pattern)",
        '',
      ].join('\n')
      const statement = functionSql(issued(), CHECK)
      assert.equal(statement.split(earlier).length, 2, 'the line the condition is added to')
      assert.equal(functionSql(readMigration(NEXT), CHECK), statement.replace(earlier, () => added))
    })

    it('the stored body is the one its VERIFY names, and its guards ask for the body of migration I', () => {
      assert.deepEqual([...state.wordErrors, ...state.nextErrors], [])
      assert.equal(state.next.body, md5(bodyOf(functionSql(readMigration(NEXT), CHECK))))
      assert.ok(readOps(`VERIFY_${NEXT}`).includes(`'${CHECK}(text)', '${state.next.body}'`))
      for (const guard of [readMigration(NEXT), readOps(`PRECHECK_${NEXT}`)]) {
        assert.ok(guard.includes(`'${CHECK}(text)', '${state.after.body}'`))
      }
    })

    it('its guards refuse a listed row that is off or of another severity, a new row that exists in either script, and another column', () => {
      const twice = error => [error, error]
      assert.deepEqual(state.refusals.off, twice(`everyday_phrases_precheck_missing_or_inactive:${LISTED_WORD}`))
      assert.deepEqual(state.refusals.severity, twice(`everyday_phrases_precheck_severity:${LISTED_WORD}`))
      assert.deepEqual(state.refusals.existing, ADDED_WORDS.map(word => twice(`everyday_phrases_precheck_existing_phrase:${word}`)))
      assert.equal(state.refusals.column.length, 2)
      for (const error of state.refusals.column) {
        assert.match(error, /^everyday_phrases_precheck_columns:.*latin_confirm_pattern:text:s,drifted:text:$/)
      }
    })

    it('every sentence above is judged as after migration I, but for the words switched off since', () => {
      const changed = sentences.flatMap(([group, name], index) => state.next.verdicts[index] === state.after.verdicts[index] ? [] : [`${group}: ${name}`])
      assert.deepEqual(changed, EVERYDAY_WORDS.flatMap(word => Object.keys(FRAMES).map(frame => `${frame}: ${word}`)))
      assert.equal(state.next.regression.error, null)
      assert.ok(state.next.regression.notices.includes('LATINWS_TOTAL|cases=12|pass=12|fail=0'))
    })

    it('its own checks pass on their state only, and those of migration I end with it', () => {
      assert.equal(state.checksBefore.PRECHECK.error, null)
      assert.equal(state.checksBefore.VERIFY.error, `everyday_phrases_verify_body:${CHECK}(text):${state.after.body}`)
      assert.match(state.checksBefore.REGRESSION.error, /^everyday_phrases_regression_spelling:/)
      assert.equal(state.checksAfter.PRECHECK.error, `everyday_phrases_precheck_body:${CHECK}(text)=${state.next.body}`)
      assert.deepEqual(state.checksAfter.VERIFY, { error: null, notices: ['everyday_phrases_verified'] })
      assert.deepEqual(state.checksAfter.REGRESSION, { error: null, notices: ['everyday_phrases_regression_pass'] })
      assert.equal(state.next.verify.error, `moderation_latin_word_start_function_body:${CHECK}(text):${state.next.body}`)
    })
  })
})
