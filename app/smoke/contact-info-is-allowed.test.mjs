import assert from 'node:assert/strict'
import test from 'node:test'
import { readFile } from 'node:fs/promises'
import { loadCheckContent } from '../../scripts/fixtures/content-safety-client.mjs'

/**
 * Sharing contact details is allowed as of 2026-09-03: a phone number, an
 * email address, a WeChat or QQ ID, a Telegram or 小红书 handle all publish.
 * content_moderation_check drops its contact_info branches in the same
 * release, and this file's job is to keep the client from disagreeing with it.
 *
 * The direction matters. A client rule the database does not have refuses text
 * the server would accept, and the person typing has no way out — the screen
 * says no, and no edit makes it yes. That was PR #290. The old corpus lived
 * here and asserted the opposite; re-adding any one of CN_MOBILE, US_MOBILE,
 * EMAIL, WECHAT_HINT, WECHAT_LATIN or QQ_HINT reds the first test below.
 *
 * The must-refuse half is not decoration: without it a checkContent that
 * returned OK for everything would pass, and the sensitive-word lexicon and
 * the link rules are still live.
 */

const SOURCE_URL = new URL('../src/utils/contentSafety.ts', import.meta.url)

/** Every surface that runs the client checker before a write. */
const KINDS = ['post', 'comment', 'message', 'item_title', 'item_desc']

const MUST_PUBLISH = [
  ...["\u4ee3\u8bfe","\u4ee3\u53d1","\u83e0\u83dc","\u8d37\u6b3e","\u6c47\u7387","\u5927\u9ebb","escort"].flatMap(word => [
    ['an everyday word', word],
    ['an everyday word with a phone', word + ' 217-555-0199'],
    ['an everyday word with an account', word + ' @campusdesk'],
  ]),
  ['WeChat, Chinese', '加微信 lisa2024'],
  ['WeChat, latin', 'add me on wechat'],
  ['WeChat, the shorthand', 'vx: illinimarket'],
  ['WeChat, pinyin', '加weixin聊'],
  ['US phone, dashed', '217-555-0199'],
  ['US phone, no separators', 'call me 2175550123'],
  ['US phone, digit by digit', 'call me 2 1 7 5 5 5 0 1 2 3'],
  ['CN mobile', '13812345678'],
  ['CN mobile, full width', '１３８１２３４５６７８'],
  ['email', 'eric@illinois.edu'],
  ['email, in a sentence', 'reach me at a@b.edu'],
  ['QQ', 'QQ 12345678'],
  ['telegram', 'telegram @lisa'],
  ['小红书', '小红书 lisa_uiuc'],
  // Ordinary copy that a contact rule used to refuse by accident. It has to go
  // on publishing for the same reason as everything above it.
  ['ISBN-10', 'ISBN 7302224463 谭浩强 C程序设计 九成新'],
  ['a console, after the comma', 'Selling my TV, Xbox and a desk'],
  ['chat as a verb', 'text me and we chat about pickup'],
  /*
   * Ordinary marketplace copy that a client-only entry refused while the
   * database published it. Each was measured against production's
   * content_moderation_check on 2026-09-04, which returns NULL for all of them.
   *
   * The haggling line is the one that mattered: normalize() strips spaces, so
   * "a bit cheaper" becomes "abitcheaper", which contains 'bitch'. Asking a
   * seller to come down on price — the single most common message on a
   * marketplace — was refused as profanity, on a screen that names no word.
   */
  ['asking for a discount', 'Can you go a bit cheaper?'],
  ['the same word inside a sentence', "it's a bit cheaper than retail"],
  ['a receipt, Chinese', '带发票，原封未拆'],
  ['asking about a receipt', '有发票吗？'],
  ['pet food, the classic collision', 'Rabbit chow, 5 lb bag'],
  ['garden supplies', 'Weed killer, half bottle'],
  /*
   * D-69 U2: text the database publishes and the client still refused. The
   * first four held a word only the client carried. The fifth holds `forex`
   * across two ordinary words, which the space-stripped text cannot tell from
   * the word itself.
   */
  ['a visa question', '\u529e\u7b7e\u8bc1\u5927\u6982\u8981\u591a\u4e45'],
  ['a parent who will not agree', '\u6211\u5988\u6b7b\u6d3b\u4e0d\u540c\u610f'],
  ['choosing gymnastics', '\u4f53\u64cd\u4f60\u4f1a\u9009\u5417'],
  ['a pharmacy run', 'CVS drugstore run'],
  ['an example', 'For example, a desk'],
  ['a keyword inside another word', 'cryptocasino'],
  ['a spaced keyword followed by another letter', 'ghost writers'],
  // D-69 item 1 d: the everyday sentences content_moderation_check is to stop
  // refusing. Three of them hold `forex` across two words, which the client carries.
  ...[
    'Sublease for ex-roommate', 'Good for exercise', 'Please come by after 5pm', 'These computers still work',
    'The house comes with a parking spot', 'For example, the desk is 120cm', 'Available since start of semester',
    'The hero in this movie', 'Jack assembled the desk', 'Tables and rosters', 'Cheaper than any competitor',
    'Thanks to everyone who replied', 'Looking for someone who rents near Green St',
  ].map(text => ['an everyday sentence', text]),
]

const MUST_REFUSE = [
  ['blocklisted term, Chinese', '代写论文 100 一篇', 'sensitive_word'],
  ['blocklisted term, English', 'casino downtown', 'sensitive_word'],
  ['blocklisted term, obfuscated', '代­写论文', 'sensitive_word'],
  ['URL shortener', 'details at bit.ly/abc123', 'suspicious_link'],
  ['bare URL', 'see https://example.com/listing', 'suspicious_link'],
  ['a joined word with a suffix', 'casinos', 'sensitive_word'],
  ['a separated word with a suffix', 'c.a.s.i.n.os', 'sensitive_word'],
  // D-69 item 1 d: what confirming a long Latin word must go on refusing, for
  // the words the client carries: split by spaces, hidden characters, full
  // width, a doubled space inside a phrase, glued behind a separator.
  ...[
    'only fans', 'hire a ghost writer for essay', 'cas\u200Bino', '\uff43\uff41\uff53\uff49\uff4e\uff4f', 'FAKE  ID', 'fakeid',
    'buy-cocaine now', 'online_casino tonight', 'cheap,cocaine', 'go_kill yourself',
    '\uff22\uff55\uff59\uff0d\uff43\uff4f\uff43\uff41\uff49\uff4e\uff45',
    // The database refuses these two through a shorter word, so the client keeps them.
    'fuck you', 'fuck off',
  ].map(text => ['a word the client carries', text, 'sensitive_word']),
]

test('contact details publish on every surface that checks content', async () => {
  const checkContent = await loadCheckContent()
  const refused = []
  for (const [label, text] of MUST_PUBLISH) {
    for (const kind of KINDS) {
      const result = checkContent(text, { kind })
      if (!result.ok) {
        refused.push(`${label} (${kind}): ${result.category} [${result.matched}] — ${JSON.stringify(text)}`)
      }
    }
  }
  assert.deepEqual(refused, [],
    `the client refused what the database now accepts:\n${refused.join('\n')}`)
})

test('the lexicon and the link rules still refuse', async () => {
  const checkContent = await loadCheckContent()
  const leaked = []
  for (const [label, text, category] of MUST_REFUSE) {
    const result = checkContent(text, { kind: 'post' })
    if (result.ok || result.category !== category) {
      leaked.push(`${label}: expected ${category}, got ${result.category} — ${JSON.stringify(text)}`)
    }
  }
  assert.deepEqual(leaked, [], `the checker stopped refusing:\n${leaked.join('\n')}`)
})

/** The Latin words of five or more letters or digits in the shipped list: a hit on one has to be confirmed. */
async function loadLongLatinWords() {
  const list = /const SENSITIVE_WORDS_EN = (\[[\s\S]*?\n\])/.exec(await readFile(SOURCE_URL, 'utf8'))
  assert.ok(list, 'contentSafety.ts no longer declares SENSITIVE_WORDS_EN')
  return new Function(`return ${list[1]}`)()
    .filter(word => /^[a-z0-9 ]+$/.test(word) && word.replace(/ /g, '').length >= 5)
}

test('a long Latin word is refused wherever it starts a word, however its letters are spaced', async () => {
  const checkContent = await loadCheckContent()
  const words = await loadLongLatinWords()
  assert.ok(words.length >= 20, `${words.length} long Latin words: the list was not read whole`)
  const leaked = []
  for (const word of words) {
    const letters = word.replace(/ /g, '')
    for (const text of [
      word, `${word} is what this says`, `this says ${word} here`, `\u627e${word}`,
      // Split by spaces, these two read as everyday words (the hero in, for
      // ex-roommate), so the database does not ask for that form of them either.
      ...(['heroin', 'forex'].includes(letters) ? [] : [[...letters].join(' ')]),
    ]) {
      if (checkContent(text, { kind: 'post' }).category !== 'sensitive_word') leaked.push(JSON.stringify(text))
    }
  }
  assert.deepEqual(leaked, [], `the checker stopped refusing:\n${leaked.join('\n')}`)
})

test('a link is allowed where the caller says links are allowed', async () => {
  const checkContent = await loadCheckContent()
  // Control for the test above: it must be reacting to the link rule rather
  // than refusing everything that carries a dot.
  assert.equal(checkContent('see https://example.com/listing', { kind: 'post', allowLinks: true }).ok, true)
})

const EVERYDAY_PHRASES = JSON.parse(await readFile(new URL('../../scripts/fixtures/everyday-phrases.json', import.meta.url), 'utf8'))

/** One text as typed, with spaces between the characters, and in full width. */
const written = text => [text, [...text].join(' '), text.replace(/[!-~]/g, char => String.fromCharCode(char.charCodeAt(0) + 0xfee0))]

// The fixture names these words on its own. Read from the shipped list, a word that went missing there would go missing here too.
test('the client carries exactly the words its contract names, and refuses each of them', async () => {
  const checkContent = await loadCheckContent()
  const source = await readFile(SOURCE_URL, 'utf8')
  const shipped = ['SENSITIVE_WORDS_ZH', 'SENSITIVE_WORDS_EN'].flatMap(name =>
    new Function(`return ${new RegExp(`const ${name} = (\\[[\\s\\S]*?\\n\\])`).exec(source)[1]}`)())
  const { words } = EVERYDAY_PHRASES.client
  assert.deepEqual([...shipped].sort(), [...words].sort())
  const leaked = words.flatMap(word => KINDS.filter(kind => checkContent(word, { kind }).category !== 'sensitive_word').map(kind => [word, kind]))
  assert.deepEqual(leaked, [])
})

for (const { word, ordinary, refused } of EVERYDAY_PHRASES.client.phrases) {
  test(`the client tells ordinary phrases from refused ones: ${word}`, async () => {
    const checkContent = await loadCheckContent()
    assert.ok(EVERYDAY_PHRASES.client.words.includes(word) && ordinary.length >= 2 && refused.length >= 2)
    const answers = texts => texts.flatMap(written).flatMap(text => KINDS.map(kind => [text, kind, checkContent(text, { kind, checkLength: false }).category]))
    assert.deepEqual(answers(ordinary).filter(([, , category]) => category !== 'ok'), [])
    assert.deepEqual(answers(refused).filter(([, , category]) => category !== 'sensitive_word'), [])
  })
}

test('ordinary campus phrases pass the client contentSafety check', async () => {
  const checkContent = await loadCheckContent()
  const cases = EVERYDAY_PHRASES
  const refused = []
  for (const text of [...cases.measured, ...cases.excused.flatMap(row => row.ordinary),
    ...cases.replaced.flatMap(row => row.ordinary)]) {
    for (const value of written(text)) {
      const result = checkContent(value, { kind: 'post', checkLength: false, allowLinks: true })
      if (!result.ok) refused.push([value, result.category, result.matched])
    }
  }
  assert.deepEqual(refused, [])
})

// A mark takes the place of a surrounding that is set aside. Without it the characters on its two sides would meet and spell a word.
test('the client keeps the two sides of an ordinary surrounding apart', async () => {
  const checkContent = await loadCheckContent()
  const source = await readFile(SOURCE_URL, 'utf8')
  const surroundings = new Function(`return ${/const ORDINARY_SURROUNDINGS = (\[[\s\S]*?\n\])/.exec(source)[1]}`)()
  const { apart } = EVERYDAY_PHRASES.client
  assert.ok(apart.length >= 2)
  for (const text of apart) {
    const without = (pattern, mark) => text.replace(new RegExp(pattern, 'g'), mark)
    assert.ok(surroundings.some(([word, pattern]) => without(pattern, '').includes(word) && !without(pattern, '\u2400').includes(word)),
      `${JSON.stringify(text)} no longer needs the mark`)
    assert.deepEqual(written(text).flatMap(value => KINDS.map(kind => checkContent(value, { kind, checkLength: false }).category))
      .filter(category => category !== 'ok'), [], JSON.stringify(text))
  }
})

test('the corpus keeps both halves, so no constant answer satisfies it', () => {
  assert.ok(MUST_PUBLISH.length >= 20, 'lost the contact-channel half')
  // The haggling line has to stay: it is the one that proves the checker is
  // not refusing a word inside another word.
  assert.ok(MUST_PUBLISH.some(([, text]) => /a bit cheaper/i.test(text)),
    'the corpus no longer carries the substring collision that blocked haggling')
  assert.ok(MUST_REFUSE.length >= 4, 'lost the still-refused half')
  // One entry per removed rule, or a rule can come back with nothing to catch
  // it. Phone (both numbering plans), email, WeChat and QQ.
  for (const [what, pattern] of [
    ['a US phone number', /\d{3}[- ]?\d{3}[- ]?\d{4}|\d \d \d \d/],
    ['a CN mobile number', /1[3-9]\d{9}|１３８/],
    ['an email address', /@[a-z]/],
    ['a WeChat spelling', /wechat|weixin|微信|vx/i],
    ['a QQ number', /QQ \d/],
  ]) {
    assert.ok(MUST_PUBLISH.some(([, text]) => pattern.test(text)),
      `the corpus no longer carries ${what}`)
  }
})
