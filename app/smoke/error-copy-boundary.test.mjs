import assert from 'node:assert/strict'
import test from 'node:test'
import { readFile, readdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import ts from 'typescript'
import { createClient } from '@supabase/supabase-js'

/**
 * Whatever friendlyErrorMessage returns is what the user reads.
 *
 * It is the app's single error path — 100+ call sites hand it a rejection and
 * put the result straight into a toast — and its last line was
 * `err?.message || (lang === 'zh' ? '操作失败' : ...)`. Any Error with a
 * message therefore bypassed the Chinese fallback entirely, so the branch was
 * dead for everything except errors with no message at all.
 *
 * Measured over every string the app throws plus the browsers' transport
 * errors: of 89 messages, 13 were localized. 49 were machine sentinels shown
 * verbatim ('realtime_poll_non_monotonic_cursor'), and 27 were English shown
 * to a Chinese UI — including 'Load failed', which is what WebKit says when
 * campus wifi drops.
 *
 * The corpus is read out of src/ rather than written down here, so a newly
 * thrown string is covered the day it is added. Underscored sentinels satisfy
 * the language check through the guard's generic message, so plumbing code
 * costs nothing; a new user-facing English sentence has to be translated.
 */

const SRC = new URL('../src/', import.meta.url)
const UTILS = new URL('../src/utils/index.ts', import.meta.url)

const MACHINE_SENTINEL = /^[a-z0-9]+(_[a-z0-9]+)+(:[a-z0-9_]+)?$/
const HAS_CJK = /[一-鿿]/

async function walk(dir) {
  const out = []
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const child = resolve(dir.pathname ?? dir, entry.name)
    if (entry.isDirectory()) out.push(...await walk(new URL(`${entry.name}/`, dir)))
    else if (/\.(ts|vue)$/.test(entry.name)) out.push(child)
  }
  return out
}

async function thrownStrings() {
  const found = new Set()
  for (const file of await walk(SRC)) {
    const text = await readFile(file, 'utf8')
    for (const m of text.matchAll(/throw new Error\('([^']+)'\)/g)) found.add(m[1])
  }
  return [...found].sort()
}

/* What a source file without imports exports. */
async function evaluate(path) {
  const exports = {}
  new Function('exports', ts.transpileModule(await readFile(new URL(path, SRC), 'utf8'), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
  }).outputText)(exports)
  return exports
}

async function loadFriendlyErrorMessage() {
  const src = await readFile(UTILS, 'utf8')
  const messages = Object.fromEntries(await Promise.all(['en', 'zh'].map(async lang => (
    [lang, (await evaluate(`composables/i18n/messages/${lang}.ts`)).default]
  ))))
  const start = src.indexOf('const RATE_LIMIT_MESSAGES')
  const fnStart = src.indexOf('export function friendlyErrorMessage')
  assert.ok(start !== -1 && fnStart > start, 'utils/index.ts no longer lays out the message tables above friendlyErrorMessage')
  const js = src.slice(start, src.indexOf('\n}\n', fnStart) + 3)
    .replace(/const (\w+): Record<string, \{ en: string; zh: string \}> =/g, 'const $1 =')
    .replace(
      "export function friendlyErrorMessage(err: any, lang: 'en' | 'zh' = 'en'): string {",
      'function friendlyErrorMessage(err, lang = "en") {',
    )
    .replace(/ as keyof typeof MODERATION_MESSAGES/g, '')
  const reported = []
  const fn = new Function('captureException', 'messages', `${js}\nreturn friendlyErrorMessage`)(
    (_err, ctx) => reported.push(ctx?.tags?.source),
    messages,
  )
  return { friendlyErrorMessage: fn, reported }
}

/* What the three engines call a dropped connection. None is a sentence, and
   none of them has a Chinese form. */
const TRANSPORT = [
  'Load failed',
  'TypeError: Load failed',
  'Failed to fetch',
  'NetworkError when attempting to fetch resource.',
  'Network request failed',
  'The network connection was lost.',
]

/*
 * Deliberate exceptions to the language check.
 *
 * What a browser says of a request that was cancelled on purpose: whoever
 * cancelled it is not waiting to be told. An answer that took too long ends in
 * an AbortError too, with a message of this app's own, and that one does reach
 * a toast. Its sentence is checked further down.
 */
const NOT_LOCALIZED = new Set(['The operation was aborted.'])

test('no error message reaches the user as a machine sentinel', async () => {
  const { friendlyErrorMessage } = await loadFriendlyErrorMessage()
  const leaked = []
  for (const message of [...await thrownStrings(), ...TRANSPORT]) {
    for (const lang of ['en', 'zh']) {
      const out = friendlyErrorMessage(new Error(message), lang)
      if (MACHINE_SENTINEL.test(out)) leaked.push(`${lang}: ${message} -> ${out}`)
    }
  }
  assert.deepEqual(leaked, [], `these were shown to the user as-is:\n  ${leaked.join('\n  ')}`)
})

test('a Chinese reader gets Chinese', async () => {
  const { friendlyErrorMessage } = await loadFriendlyErrorMessage()
  const english = []
  for (const message of [...await thrownStrings(), ...TRANSPORT]) {
    if (NOT_LOCALIZED.has(message)) continue
    const zh = friendlyErrorMessage(new Error(message), 'zh')
    if (!HAS_CJK.test(zh)) english.push(`${message} -> ${zh}`)
  }
  assert.deepEqual(english, [], `English shown to a Chinese UI — add a zh form, or a mapping:\n  ${english.join('\n  ')}`)
})

test('a dropped connection says so, in both languages', async () => {
  const { friendlyErrorMessage } = await loadFriendlyErrorMessage()
  for (const message of TRANSPORT) {
    assert.match(
      friendlyErrorMessage(new Error(message), 'en'),
      /connection/i,
      `${message} should read as a connection problem in English`,
    )
    assert.match(
      friendlyErrorMessage(new Error(message), 'zh'),
      /网络/,
      `${message} should read as a connection problem in Chinese`,
    )
  }
})

test('an unmapped sentinel is reported rather than guessed at', async () => {
  const { friendlyErrorMessage, reported } = await loadFriendlyErrorMessage()
  const out = friendlyErrorMessage(new Error('some_brand_new_sentinel'), 'en')
  assert.equal(out, 'Something went wrong')
  assert.deepEqual(reported, ['error_copy.unmapped.some.brand.new.sentinel'])
})

/*
 * Control. Messages that were already localized must stay that way, and the
 * generic fallback must not swallow copy that was written for a reader —
 * without this, returning the generic string unconditionally passes
 * everything above while making the app less useful.
 */
test('specific messages are not flattened into the generic one', async () => {
  const { friendlyErrorMessage } = await loadFriendlyErrorMessage()
  const cases = [
    // The three shapes that reach the moderation branch. Only the first was
    // covered, and it is the only one where the category sits at position 1.
    ['moderation_block:sensitive_word', 'zh', /违规词/],
    ['moderation_block:item_title:sensitive_word', 'zh', /违规词/],
    ['moderation_block:sensitive_word:ai(hate,violence)', 'zh', /违规词/],
    ['content_too_long', 'zh', /内容太长/],
    ['rate_limit_items_hour', 'en', /Too many items/],
    ['File too large (max 5MB)', 'en', /5MB/],
    ['File too large (max 5MB)', 'zh', /5MB/],
    ['offer has expired', 'zh', /报价已过期/],
  ]
  for (const [message, lang, expected] of cases) {
    assert.match(friendlyErrorMessage(new Error(message), lang), expected,
      `${message} (${lang}) lost its specific copy`)
  }
})

/*
 * The database writes sentences too, and the corpus above cannot see them: it
 * reads throw sites out of src/, and 'a meetup proposal is already pending' is
 * raised by propose_meetup, not by any TypeScript. Those messages contain
 * spaces, so MACHINE_SENTINEL never matched, and they fell through to the last
 * line of friendlyErrorMessage and were shown word for word — lowercase, in
 * English, to whoever was reading. Two students racing each other over one
 * listing is enough to produce all four of the meetup ones.
 *
 * Postgres tags every error with a five-character SQLSTATE that PostgREST
 * passes through as `code`, and the data layer rethrows the PostgrestError
 * whole (`if (error) throw error`), so `code` is still there at the toast site
 * and is what separates a database sentence from anything the app wrote.
 */
const MIGRATIONS = new URL('../../supabase/migrations/', import.meta.url)

/* Every SQLSTATE the migrations actually raise with, minus the two that
   friendlyErrorMessage already branches on by code (42501, 23514). */
const DB_ERRCODES = ['P0001', '55000', '22023', 'P0002', '28000', '40001', '55P03']

/*
 * Messages raised from inside a function body — the ones a request can reach.
 * `DO $$ ... $$` blocks run once while the migration is being applied and can
 * never surface to anybody, so they are cut out first; leaving them in buries
 * the twenty-one that matter under a hundred more operator assertions.
 */
async function databaseSentences() {
  const found = new Set()
  for (const entry of await readdir(MIGRATIONS)) {
    if (!entry.endsWith('.sql')) continue
    const text = await readFile(new URL(entry, MIGRATIONS), 'utf8')
    const runtime = text.replace(/\bDO\s+\$([a-zA-Z_]*)\$[\s\S]*?\$\1\$/g, '')
    for (const m of runtime.matchAll(/RAISE\s+EXCEPTION\s+'((?:[^']|'')*)'/gi)) {
      const message = m[1].replace(/''/g, "'")
      // A '%' is a format placeholder, so the string is a diagnostic being
      // assembled for an operator, never a finished sentence for a reader.
      if (message.includes('%') || !message.includes(' ')) continue
      found.add(message)
    }
  }
  return [...found].sort()
}

test('a sentence raised by the database is never shown word for word', async () => {
  const { friendlyErrorMessage } = await loadFriendlyErrorMessage()
  const sentences = await databaseSentences()
  assert.ok(sentences.length > 10, 'the migration scan found nothing — it stopped reading the corpus')
  assert.ok(
    sentences.includes('a meetup proposal is already pending'),
    'the scan no longer sees the message this test was written for. Either the '
    + 'migrations reworded it — in which case the OFFER_MEETUP_MESSAGES entry for '
    + 'it is dead too and both need the new wording — or the scan is broken.',
  )

  const leaked = []
  for (const message of sentences) {
    for (const code of DB_ERRCODES) {
      for (const lang of ['en', 'zh']) {
        const out = friendlyErrorMessage({ message, code }, lang)
        if (out === message) leaked.push(`${lang} ${code}: ${message}`)
        else if (lang === 'zh' && !HAS_CJK.test(out)) leaked.push(`zh ${code}: ${message} -> ${out}`)
      }
    }
  }
  assert.deepEqual(leaked, [], `shown to the user as the database wrote it:\n  ${leaked.join('\n  ')}`)
})

test('an unmapped database sentence is reported rather than guessed at', async () => {
  const { friendlyErrorMessage, reported } = await loadFriendlyErrorMessage()
  assert.equal(friendlyErrorMessage({ message: 'the widget is out of alignment', code: '55000' }, 'en'), 'Something went wrong')
  assert.deepEqual(reported, ['error_copy.db.the.widget.is.out.of.alignment'])
})

/* The shape check has to hold both ways: a code the app invented for itself
   must not be mistaken for a SQLSTATE and have its message swallowed. */
test('only a SQLSTATE-shaped code counts as coming from the database', async () => {
  const { friendlyErrorMessage, reported } = await loadFriendlyErrorMessage()
  assert.equal(friendlyErrorMessage({ message: 'Upload stalled at 40%', code: 'ERR_UPLOAD' }, 'en'), 'Upload stalled at 40%')
  assert.equal(friendlyErrorMessage({ message: 'Upload stalled at 40%' }, 'en'), 'Upload stalled at 40%')
  assert.deepEqual(reported, [])
})

/*
 * Control for the corpus test above, which the generic fallback satisfies for
 * free: these four are races between two real people and have to say which one
 * happened, or the student is told "操作失败" for arranging a meetup that had
 * already been arranged.
 */
test('the meetup races two students can hit say what happened', async () => {
  const { friendlyErrorMessage } = await loadFriendlyErrorMessage()
  const cases = [
    ['a meetup proposal is already pending', 'zh', /等回复/],
    ['a meetup proposal is already pending', 'en', /waiting for a reply/],
    ['a meetup is already confirmed; reschedule it instead', 'zh', /改约/],
    ['another meetup is already confirmed', 'zh', /另一次面交/],
    ['only an accepted meetup can be rescheduled', 'zh', /已确认/],
  ]
  for (const [message, lang, expected] of cases) {
    assert.match(friendlyErrorMessage({ message, code: '55000' }, lang), expected,
      `${message} (${lang}) fell back to the generic message`)
  }
})

/*
 * PostgREST speaks for itself as well as for Postgres, and its codes are not
 * SQLSTATEs, so the shape check above lets them past. Its sentences are the
 * most operator-facing text in the whole path — 'Could not find the function
 * public.set_my_email_language(p_lang) in the schema cache' is what a reader
 * was shown while a migration sat unapplied, and 'JSON object requested,
 * multiple (or no) rows returned' is any .single() that found nothing.
 */
const POSTGREST_DIAGNOSTICS = [
  ['PGRST202', 'Could not find the function public.set_my_email_language(p_lang) in the schema cache'],
  ['PGRST203', 'Could not choose the best candidate function between: public.f(a), public.f(b)'],
  ['PGRST204', "Could not find the 'email_language' column of 'profiles' in the schema cache"],
  ['PGRST116', 'JSON object requested, multiple (or no) rows returned'],
  ['PGRST301', 'JWSError JWSInvalidSignature'],
  ['PGRST302', 'Anonymous access is disabled'],
]

test("PostgREST's own diagnostics are not shown to the reader", async () => {
  const { friendlyErrorMessage } = await loadFriendlyErrorMessage()
  const leaked = []
  for (const [code, message] of POSTGREST_DIAGNOSTICS) {
    for (const lang of ['en', 'zh']) {
      const out = friendlyErrorMessage({ code, message }, lang)
      if (out === message) leaked.push(`${lang} ${code}`)
      else if (lang === 'zh' && !HAS_CJK.test(out)) leaked.push(`zh ${code} -> ${out}`)
    }
  }
  assert.deepEqual(leaked, [], `shown as PostgREST wrote it:\n  ${leaked.join('\n  ')}`)
})

/*
 * A client that shipped ahead of its migration and an expired token look the
 * same to the reader and could not be more different to fix, so they are told
 * apart here — and only the first one is worth waking anybody for. An expired
 * token is a normal thing that happens to everyone every hour; reporting it
 * is how the last alarm ended up 80% one safe state.
 */
test('a migration that has not landed is reported; an expired token is not', async () => {
  const behind = await loadFriendlyErrorMessage()
  assert.match(behind.friendlyErrorMessage({ code: 'PGRST202', message: 'x' }, 'zh'), /刷新/)
  assert.deepEqual(behind.reported, ['error_copy.postgrest.PGRST202'])

  const expired = await loadFriendlyErrorMessage()
  assert.match(expired.friendlyErrorMessage({ code: 'PGRST301', message: 'JWSError JWSInvalidSignature' }, 'zh'), /重新登录/)
  assert.deepEqual(expired.reported, [], 'an expired token is a safe state and must not be reported')
})

/* Control: the branch must not swallow the copy already written for the one
   PostgREST case that had it. */
test('archive_conversation keeps the specific copy written for it', async () => {
  const { friendlyErrorMessage } = await loadFriendlyErrorMessage()
  const err = { code: 'PGRST202', message: 'Could not find the function public.archive_conversation in the schema cache' }
  assert.match(friendlyErrorMessage(err, 'zh'), /对话归档/)
  assert.match(friendlyErrorMessage(err, 'en'), /archiv/i)
})


/*
 * Every field the database moderates, taken from the migration rather than
 * written down here.
 *
 * private.assert_moderated_text raises `moderation_block:<field>:<category>`,
 * and friendlyErrorMessage read the segment at position 1 — the field name.
 * So 'moderation_block:item_title:sensitive_word' matched nothing in
 * MODERATION_MESSAGES and every database rejection was flattened to "内容未通过
 * 审核", which does not tell a student what to change. The seven specific
 * messages were reachable only from the client's own pre-check.
 *
 * The corpus scan above could not see this: it drops any RAISE message
 * containing '%' as "a diagnostic being assembled for an operator". That is
 * true of sentences and false of this one — 'moderation_block:%:%' is a
 * sentinel whose placeholders are filled with values a reader is shown. This
 * reads those call sites directly instead.
 */
async function moderatedFieldNames() {
  const found = new Set()
  for (const entry of await readdir(MIGRATIONS)) {
    if (!entry.endsWith('.sql')) continue
    const text = await readFile(new URL(entry, MIGRATIONS), 'utf8')
    for (const m of text.matchAll(/assert_moderated_text\([^,]+,\s*'([a-z_]+)'/g)) {
      found.add(m[1])
    }
  }
  return [...found].sort()
}

test('a rejection from the database says which rule it broke', async () => {
  const { friendlyErrorMessage } = await loadFriendlyErrorMessage()
  const fields = await moderatedFieldNames()
  assert.ok(fields.length >= 8,
    `the migration scan found ${fields.length} moderated fields — it stopped reading the corpus`)
  assert.ok(fields.includes('item_title') && fields.includes('message_content'))

  const GENERIC = { zh: '内容未通过审核', en: 'Content blocked by moderation' }
  const MODERATION_SENSITIVE_ZH = '内容包含违规词，请修改后重试'
  const flattened = []
  for (const field of fields) {
    for (const [lang, expected] of [['zh', '违规词'], ['en', 'disallowed terms']]) {
      const out = friendlyErrorMessage(new Error(`moderation_block:${field}:sensitive_word`), lang)
      if (!out.includes(expected)) flattened.push(`${lang}: ${field} -> ${out}`)
    }
  }
  assert.deepEqual(flattened, [],
    `these lost the reason and were shown the generic sentence:\n  ${flattened.join('\n  ')}`)

  // Control: a category nobody has written copy for still falls back, so the
  // lookup above is finding real entries rather than matching anything.
  for (const lang of ['zh', 'en']) {
    assert.equal(
      friendlyErrorMessage(new Error('moderation_block:item_title:no_such_category'), lang),
      GENERIC[lang],
    )
  }

  // A segment that names an inherited Object property must not be treated as a
  // category. Segments come from a database field name and, on the AI path,
  // from a provider's category list, so `part in MODERATION_MESSAGES` would
  // match 'constructor' and hand back an object with no `zh`/`en`, showing the
  // reader nothing at all.
  for (const hostile of ['constructor', 'toString', '__proto__']) {
    assert.equal(
      friendlyErrorMessage(new Error(`moderation_block:${hostile}:sensitive_word`), 'zh'),
      MODERATION_SENSITIVE_ZH,
      `a '${hostile}' segment must be skipped, not looked up`,
    )
  }

  // Control: a field name must never be mistaken for a category. If one is ever
  // added to MODERATION_MESSAGES, the search would answer with the field and
  // this pins that it does not happen silently.
  for (const field of fields) {
    assert.equal(
      friendlyErrorMessage(new Error(`moderation_block:${field}`), 'en'),
      GENERIC.en,
      `${field} is being read as a category`,
    )
  }
})

// D-64: a required public text, or one of its translations, refused because nothing in it is visible,
// is asked for again in the words of content_required, whether the database or the client refused it.
test('a public text with nothing visible is asked for again, in both languages', async () => {
  const { friendlyErrorMessage } = await loadFriendlyErrorMessage()
  for (const lang of ['en', 'zh']) {
    const asked = friendlyErrorMessage(new Error('content_required'), lang)
    assert.notEqual(asked, 'content_required')
    for (const sentinel of [
      'public_write_boundary:post_title_invisible',
      'public_write_boundary:post_content_invisible',
      'public_write_boundary:comment_content_invisible',
      'public_write_boundary:item_title_invisible',
      'public_write_boundary:post_content_i18n_en_invisible',
      'public_write_boundary:comment_content_i18n_en_invisible',
      'public_write_boundary:item_title_i18n_zh_invisible',
      'moderation_block:invisible_only',
    ]) assert.equal(friendlyErrorMessage(new Error(sentinel), lang), asked, `${lang} ${sentinel}`)
  }
})

// D-65: the database also accepts a zh-Hant translation, so its key carries a capital and a hyphen;
// the refusal is asked for again like the others, as a plain Error and as the database's 22023 error.
test('a zh-Hant translation with nothing visible is asked for again, in both languages', async () => {
  const { friendlyErrorMessage } = await loadFriendlyErrorMessage()
  const shapes = message => [['Error', new Error(message)], ['22023', { message, code: '22023' }]]
  for (const lang of ['en', 'zh']) {
    const asked = friendlyErrorMessage(new Error('content_required'), lang)
    assert.notEqual(asked, 'content_required')
    for (const sentinel of [
      'public_write_boundary:post_content_i18n_zh-Hant_invisible',
      'public_write_boundary:comment_content_i18n_zh-Hant_invisible',
      'public_write_boundary:item_title_i18n_zh-Hant_invisible',
    ]) {
      for (const [shape, err] of shapes(sentinel)) {
        assert.equal(friendlyErrorMessage(err, lang), asked, `${lang} ${shape} ${sentinel}`)
      }
    }
    for (const other of [
      'public_write_boundary:post_content_i18n_zh-Hant_invisible:x',
      'public_write_boundary:post_content_i18n_zh-Hant_language_shape',
    ]) {
      for (const [shape, err] of shapes(other)) {
        assert.notEqual(friendlyErrorMessage(err, lang), asked, `${lang} ${shape} ${other}`)
      }
    }
  }
})

/*
 * The sign-in service refuses in English only, and when no usable answer comes back there is no
 * sentence at all: the installed client calls a service that is down "{}" and a Wi-Fi login page
 * "Unexpected token '<'", and a database call puts "AbortError: " before the app's own time limit.
 * So the answers below go through that client and through the app's real limits, and what comes out
 * is what a page hands on.
 */
const client = fetch => createClient('https://project.supabase.co', 'legacy-anon-test', {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  global: { fetch },
})
const signUp = fetch => client(fetch).auth.signUp({ email: 'fixture@example.invalid', password: 'Abcdefg1' })
const resetPassword = fetch => client(fetch).auth.resetPasswordForEmail('fixture@example.invalid')
const readTopics = fetch => client(fetch).from('posts').select('id')
const askOwnSite = fetch => fetch('https://www.site.test/api/translate')
  .then(response => response.json())
  .then(() => ({ error: null }), error => ({ error }))

const refuse = (status, code, message) => async () => new Response(JSON.stringify({ code, message }), {
  status, headers: { 'x-supabase-api-version': '2024-01-01' },
})
const askedAgain = seconds => `For security purposes, you can only request this after ${seconds} seconds.`
const webPage = status => async () => new Response('<!doctype html><title>Wi-Fi login</title>', { status })
const noAnswer = () => new Promise(() => {})
const halfAnAnswer = async () => new Response(new ReadableStream({
  start(body) { body.enqueue(new TextEncoder().encode('[')) },
}))

/* What the reader has to learn, in both languages, and every occasion for it. */
const OCCASIONS = [
  [/ 41 秒后再试/, /again in 41s/, [
    ['a second code within the minute', signUp, refuse(429, 'over_email_send_rate_limit', askedAgain(41))],
    ['a second code, refused without a code of its own', signUp, refuse(429, undefined, askedAgain(41))],
  ]],
  [/ 1 秒后再试/, /again in 1s/, [
    ['a second code as the minute ends', signUp, refuse(429, 'over_email_send_rate_limit', askedAgain(0))],
  ]],
  [/最多等一小时/, /up to an hour/, [
    ['the site may send no more mail for now', signUp, refuse(429, 'over_email_send_rate_limit', 'email rate limit exceeded')],
    ['no more mail, said without a code', signUp, refuse(429, undefined, 'email rate limit exceeded')],
    ['no more mail, said in other words', signUp, refuse(429, 'over_email_send_rate_limit', 'Mail is limited')],
  ]],
  [/换个网络/, /another network/, [
    ['too many requests from one network', signUp, refuse(429, 'over_request_rate_limit', 'Request rate limit reached')],
    ['too many requests, said without a code', signUp, refuse(429, undefined, 'Request rate limit reached')],
    ['too many requests, said in other words', signUp, refuse(429, 'over_request_rate_limit', 'Slow down')],
  ]],
  [/没有发出去.*检查邮箱地址/, /couldn't send the code.*email address/, [
    ['the mail of a sign-up failed', signUp, refuse(500, 'unexpected_failure', 'Error sending confirmation email')],
    ['the mail of a password reset failed', resetPassword, refuse(500, 'unexpected_failure', 'Error sending recovery email')],
  ]],
  [/连不上服务器.*过几分钟再试/, /Couldn't reach the server.*in a few minutes/, [
    ['the sign-in service is down', signUp, webPage(503)],
    ['a web page instead of the sign-in service', signUp, webPage(200)],
    ['a web page with an error status', signUp, webPage(500)],
    ['no answer from the sign-in service', signUp, noAnswer],
    ['a web page in place of data', readTopics, webPage(200)],
    ['a web page with an error status in place of data', readTopics, webPage(500)],
    ['no answer to a database call', readTopics, noAnswer],
    ['no connection in the mini-program', readTopics, async () => { throw new Error('request:fail timeout') }],
    ['half an answer to a database call', readTopics, halfAnAnswer],
    ["no answer from the site's own address", askOwnSite, noAnswer],
    ["half an answer from the site's own address", askOwnSite, halfAnAnswer],
  ]],
]

test('a code that is not sent and an answer that never comes are told in both languages', async t => {
  // The client prints every request that fails, which is all of them here.
  t.mock.method(console, 'error', () => {})
  const { friendlyErrorMessage, reported } = await loadFriendlyErrorMessage()
  const { withTransportDeadlines } = await evaluate('api/transportBoundary.ts')
  const wrong = []
  for (const [zh, en, occasions] of OCCASIONS) {
    for (const [occasion, call, answer] of occasions) {
      // Shortened only where the limit is what ends the wait: a slow machine must not cut an answer off.
      const limits = answer === noAnswer || answer === halfAnAnswer
        ? { headerTimeoutMs: 15, structuredBodyTimeoutMs: 15 } : {}
      const { error } = await call(withTransportDeadlines(answer, limits))
      for (const [lang, expected] of [['zh', zh], ['en', en]]) {
        const told = friendlyErrorMessage(error, lang)
        if (!expected.test(told) || (lang === 'zh' && /[a-z]/i.test(told))) wrong.push(`${lang}: ${occasion} -> ${told}`)
      }
    }
  }
  // Reported from here is only what has no sentence of its own, and all of these have one.
  assert.deepEqual({ wrong, reported }, { wrong: [], reported: [] },
    `told wrongly, or reported as unknown:\n  ${[...wrong, ...reported].join('\n  ')}`)
})

/*
 * Control for the table above, which an over-eager pattern satisfies as well. A request that was
 * cancelled on purpose is no fault of the network and is still reported if it gets this far; another
 * refusal of the sign-in service, and an ordinary sentence, are not taken for one of these.
 */
test('a cancelled request, another refusal and an ordinary sentence are not taken for a failed connection', async () => {
  const { friendlyErrorMessage, reported } = await loadFriendlyErrorMessage()
  const cancelled = Object.assign(new Error('request_aborted'), { name: 'AbortError' })
  assert.equal(friendlyErrorMessage(cancelled, 'zh'), '操作失败')
  assert.equal(friendlyErrorMessage(cancelled, 'en'), 'Something went wrong')
  assert.deepEqual(reported, ['error_copy.unmapped.request.aborted', 'error_copy.unmapped.request.aborted'])
  // As the mini-program words it.
  assert.doesNotMatch(friendlyErrorMessage(new Error('request:fail abort'), 'en'), /reach the server/)

  const { error: banned } = await signUp(refuse(400, 'user_banned', 'User is banned'))
  assert.equal(banned.name, 'AuthApiError')
  for (const error of [banned, new Error('Upload stalled at 40%')]) {
    assert.doesNotMatch(friendlyErrorMessage(error, 'en'), /network|code|Something went wrong/)
    assert.doesNotMatch(friendlyErrorMessage(error, 'zh'), /网络|验证码|操作失败/)
  }
})

/*
 * The limit on replies is a rule of the database, and the reader was told to wait a minute for
 * something that takes up to an hour. The number and the hour are read from the newest migration
 * that raises the refusal, so the sentence cannot fall behind the rule again.
 */
test('the reply limit a reader is told is the one the database keeps', async () => {
  const { friendlyErrorMessage } = await loadFriendlyErrorMessage()
  let rule = ''
  for (const entry of (await readdir(MIGRATIONS)).filter(name => name.endsWith('.sql')).sort()) {
    const text = await readFile(new URL(entry, MIGRATIONS), 'utf8')
    if (/RAISE\s+EXCEPTION\s+'rate_limit_comments_hour'/i.test(text)) rule = text
  }
  const [, limit] = /INTERVAL '1 hour(?: 1 second)?';\s+IF last_hour >= (\d+) THEN\s+RAISE\s+EXCEPTION\s+'rate_limit_comments_hour'/i.exec(rule) || []
  assert.ok(limit, 'the newest rule no longer counts the replies of one hour; the sentence needs the new rule')

  const wrong = []
  for (const [lang, expected] of [
    ['zh', new RegExp(`每小时.* ${limit} 条`)],
    ['en', new RegExp(`\\b${limit} replies an hour\\b(?!.*minute)`)],
  ]) {
    const told = friendlyErrorMessage({ message: 'rate_limit_comments_hour', code: 'P0001' }, lang)
    if (!expected.test(told)) wrong.push(`${lang}: ${told}`)
  }
  assert.deepEqual(wrong, [], `the rule is ${limit} replies an hour, and the reader is told:\n  ${wrong.join('\n  ')}`)
})
