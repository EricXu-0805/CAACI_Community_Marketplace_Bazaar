import assert from 'node:assert/strict'
import test from 'node:test'
import { readFile } from 'node:fs/promises'

/**
 * The digest must not print the database's dedup keys at the reader.
 *
 * Two triggers write an identifier into notifications.body and match on it so
 * the same alert is not queued twice — 016_follows.sql for a followed seller's
 * new listing, and 017/066/20260717143223 for a saved-search hit. It is a key,
 * not copy. The app translates it (BODY_SENTINEL_KEYS in
 * app/src/composables/useNotifications.ts); this email template did not, so
 * the line under the item title read "saved_search_match".
 *
 * These are the two most retention-critical rows in the digest — both say
 * "something you asked to hear about just appeared" — so they are also the
 * two a reader is most likely to act on.
 */

const DIGEST_URL = new URL('./notification-digest.js', import.meta.url)
const APP_I18N = ['en', 'zh'].map(lang =>
  new URL(`../app/src/composables/i18n/messages/${lang}.ts`, import.meta.url))

function extract(src, signature, what) {
  const start = src.indexOf(signature)
  assert.ok(start !== -1, `${what} no longer declared as \`${signature}\``)
  const end = src.indexOf('\n}\n', start)
  assert.ok(end > start, `${what} has no closing brace at column 0`)
  return src.slice(start, end + 3)
}

async function loadRenderer() {
  const src = await readFile(DIGEST_URL, 'utf8')
  const js = [
    extract(src, 'function esc(', 'esc'),
    src.slice(src.indexOf('const TYPE_ICON ='), src.indexOf('\n', src.indexOf('const TYPE_ICON ='))),
    extract(src, 'const BODY_SENTINELS = {', 'BODY_SENTINELS').replace(/\n\}\n$/, '\n}\n'),
    extract(src, 'const TITLE_SENTINELS = {', 'TITLE_SENTINELS').replace(/\n\}\n$/, '\n}\n'),
    extract(src, 'const BILINGUAL_TITLES = {', 'BILINGUAL_TITLES'),
    extract(src, 'function titleText(', 'titleText'),
    src.slice(src.indexOf('const PRICE_BODY_RE ='), src.indexOf('\n', src.indexOf('const PRICE_BODY_RE ='))),
    extract(src, 'function priceText(', 'priceText'),
    // bodyText closes over the unread-reminder pattern and the keyed-body one, so they have to come along.
    src.slice(src.indexOf('const UNREAD_COUNT_BODY_RE ='), src.indexOf('\n', src.indexOf('const UNREAD_COUNT_BODY_RE ='))),
    src.slice(src.indexOf('const KEYED_BODY_RE ='), src.indexOf('\n', src.indexOf('const KEYED_BODY_RE ='))),
    extract(src, 'function bodyText(', 'bodyText'),
    // A row's address starts at the app's origin. No deployment origin is set here, so it is the public one.
    "const EXPLICIT_APP_ORIGIN = ''",
    src.slice(src.indexOf('const DEFAULT_APP_URL ='), src.indexOf('\n', src.indexOf('const DEFAULT_APP_URL ='))),
    src.slice(src.indexOf('const APP_URL ='), src.indexOf('\n', src.indexOf('const APP_URL ='))),
    src.slice(src.indexOf('const UUID_RE ='), src.indexOf('\n', src.indexOf('const UUID_RE ='))),
    extract(src, 'function rowLink(', 'rowLink'),
    extract(src, 'function rowHtml(', 'rowHtml'),
    // digestSubject asks copyFor for the count.
    extract(src, 'function copyFor(', 'copyFor'),
    extract(src, 'function digestSubject(', 'digestSubject'),
  ].join('\n')
  return new Function(`${js}\nreturn {
    rowHtml, digestSubject, copyFor, titleText, bodyText, APP_URL, BODY_SENTINELS, TITLE_SENTINELS, BILINGUAL_TITLES,
  }`)()
}

// null is a reader who has never picked a language; the template falls back to
// the bilingual form it used before per-user language existed.
const READERS = ['en', 'zh', null]

/*
 * The sold and price-drop triggers write '$' || price::text, and price is
 * DECIMAL(10,2) — so the row says '$25.00' and '$0.00' where the app says '$25'
 * and Free. Both readers of that column reformat it; these are the shapes.
 */
const PRICE_BODIES = [
  ['a whole amount loses its cents', '$25.00', { en: '$25', zh: '$25' }],
  ['thousands are grouped', '$1234.50', { en: '$1,234.50', zh: '$1,234.50' }],
  ['a free item is not zero dollars', '$0.00', { en: 'Free', zh: '免费' }],
  ['a price drop keeps both sides', '$40.00 → $25.00', { en: '$40 → $25', zh: '$40 → $25' }],
  ['a drop to free says so', '$40.00 → $0.00', { en: '$40 → Free', zh: '$40 → 免费' }],
]

test('an amount is rendered the way the app renders it, not the way the row stores it', async () => {
  const { rowHtml } = await loadRenderer()
  const wrong = []
  for (const [label, body, expected] of PRICE_BODIES) {
    for (const lang of ['en', 'zh']) {
      const html = rowHtml({ type: 'sold', title: 'IKEA desk', body }, lang)
      if (!html.includes(expected[lang])) wrong.push(`${lang} ${label}: ${body} did not become ${expected[lang]}`)
      if (html.includes('0.00')) wrong.push(`${lang} ${label}: the raw ${body} reached the mail`)
    }
  }
  assert.deepEqual(wrong, [], `the mail printed a stored amount:\n  ${wrong.join('\n  ')}`)
})

test('a body that is neither a sentinel nor an amount is still printed', async () => {
  // The control. Without it the reformatting above is satisfied by a renderer
  // that drops every body it does not recognise.
  const { rowHtml } = await loadRenderer()
  for (const lang of ['en', 'zh', null]) {
    assert.match(rowHtml({ type: 'system', title: 't', body: '你有 3 条未读消息' }, lang), /你有 3 条未读消息/)
  }
})

/*
 * seed_digest_reminders (20260718260000) stores the unread reminder as one line
 * that carries both languages and the count twice. The notification list reads
 * the count back out and prints notif.unreadMessages; the mail printed the
 * stored line as it stood, so a reader who had chosen a language got both
 * under a headline already in theirs.
 */
const storedUnreadBody = count => (
  `\u4f60\u6709 ${count} \u6761\u672a\u8bfb\u6d88\u606f \u00b7 ${count} unread message${count === 1 ? '' : 's'}`
)
// The second cell of a row is its headline and then its body.
const bodyOf = html => [...html.matchAll(/<div[^>]*>([^<]*)<\/div>/g)].at(-1)[1]

test('the unread reminder is one sentence in the language the reader chose', async () => {
  const { rowHtml } = await loadRenderer()
  const [english, chinese] = await Promise.all(APP_I18N.map(async (file) => {
    const line = /'notif\.unreadMessages':\s*'([^']*)'/.exec(await readFile(file, 'utf8'))
    assert.ok(line, `notif.unreadMessages is missing from ${file}`)
    return line[1]
  }))
  const [one, many] = english.split('|')
  assert.ok(one && many && one !== many, 'the English sentence no longer has a singular and a plural form')

  for (const count of [1, 2, 21]) {
    const stored = storedUnreadBody(count)
    const row = { type: 'unread_message', title: 'x', body: stored }
    // The same sentence the notification list prints, plural agreement included.
    assert.equal(
      bodyOf(rowHtml(row, 'en')), (count === 1 ? one : many).replace('{count}', String(count)),
      `${count}: an English reader was not sent the one English sentence`,
    )
    assert.equal(
      bodyOf(rowHtml(row, 'zh')), chinese.replace('{count}', String(count)),
      `${count}: a Chinese reader was not sent the one Chinese sentence`,
    )
    // A reader who never chose a language keeps the line as it was stored.
    assert.equal(bodyOf(rowHtml(row, null)), stored, `${count}: an unknown reader lost a language`)
  }
})

test('a body that only resembles the unread reminder is printed as written', async () => {
  // The control. The pattern is the stored line and nothing looser: a sentence
  // somebody wrote that happens to count unread messages is not the reminder.
  const { rowHtml } = await loadRenderer()
  const stored = storedUnreadBody(3)
  for (const body of [
    stored.split(' \u00b7 ')[0],
    stored.split(' \u00b7 ')[1],
    `${stored}!`,
    `Re: ${stored}`,
    stored.replace(/3/g, 'three'),
  ]) {
    for (const lang of READERS) {
      assert.equal(bodyOf(rowHtml({ type: 'system', title: 'x', body }, lang)), body, `${lang ?? 'no language'}: ${body}`)
    }
  }
})

test('a dedup key never reaches the reader', async () => {
  const { rowHtml, BODY_SENTINELS } = await loadRenderer()
  const leaked = []
  for (const sentinel of Object.keys(BODY_SENTINELS)) {
    for (const lang of READERS) {
      const html = rowHtml({ type: 'system', title: 'IKEA desk', body: sentinel }, lang)
      if (html.includes(sentinel)) leaked.push(`${lang ?? 'no language'}: ${sentinel}`)
    }
  }
  assert.deepEqual(leaked, [], `printed verbatim in the mail:\n  ${leaked.join('\n  ')}`)
})

/*
 * The 20260903070000 activity keys carry their tap target as '<key>:<uuid>'
 * because the post or person they open fits neither item_id nor
 * conversation_id. The row id is routing data; printing it in the mail would
 * be the same bug as printing the dedup key. The address of the row's title is
 * the one place it may stand.
 */
const outsideAddresses = html => html.replace(/ href="[^"]*"/g, '')

test('a keyed body prints its sentence and not the id it routes with', async () => {
  const { rowHtml, BODY_SENTINELS } = await loadRenderer()
  const target = '0f3e5c1a-2b4d-4e6f-8a9b-1c2d3e4f5a6b'
  for (const key of ['new_follower', 'post_comment', 'post_like', 'post_comment_like']) {
    assert.ok(BODY_SENTINELS[key], `${key} lost its copy`)
    for (const lang of READERS) {
      const html = rowHtml({ type: 'system', title: 'x', body: `${key}:${target}` }, lang)
      assert.ok(!outsideAddresses(html).includes(target), `${lang ?? 'no language'}: ${key} printed its row id`)
      assert.ok(!html.includes(key), `${lang ?? 'no language'}: ${key} printed the key itself`)
      assert.ok(
        html.includes(BODY_SENTINELS[key][lang ?? 'zh']),
        `${lang ?? 'no language'}: ${key} lost its sentence`,
      )
    }
  }
})

test('a colon in real copy is not mistaken for a key', async () => {
  // The control for the parser above. Meetup bodies are a place and a clock
  // time; nothing about them may be swallowed.
  const { rowHtml } = await loadRenderer()
  for (const lang of READERS) {
    const html = rowHtml({ type: 'meetup', title: 'x', body: 'Illini Union · 3/5 14:30 CT' }, lang)
    assert.match(html, /Illini Union/)
    assert.match(html, /14:30 CT/)
  }
})

test('each reader gets the sentence in their own language', async () => {
  const { rowHtml, BODY_SENTINELS } = await loadRenderer()
  for (const [sentinel, forms] of Object.entries(BODY_SENTINELS)) {
    const en = rowHtml({ type: 'system', title: 'x', body: sentinel }, 'en')
    const zh = rowHtml({ type: 'system', title: 'x', body: sentinel }, 'zh')
    const both = rowHtml({ type: 'system', title: 'x', body: sentinel }, null)
    assert.ok(en.includes(forms.en) && !en.includes(forms.zh), `${sentinel}: an English reader got the wrong form`)
    assert.ok(zh.includes(forms.zh) && !zh.includes(forms.en), `${sentinel}: a Chinese reader got the wrong form`)
    assert.ok(both.includes(forms.zh) && both.includes(forms.en), `${sentinel}: an unknown reader lost a language`)
  }
})

/*
 * The mail and the notification list describe the same event, so they must
 * describe it the same way. Reading the app's strings here is what keeps them
 * from drifting apart once someone edits one side.
 */
test('the wording matches what the notification list says', async () => {
  const { BODY_SENTINELS } = await loadRenderer()
  const KEY_FOR = {
    saved_search_match: 'notif.savedSearchMatch',
    new_listing_from_followee: 'notif.followeeListing',
    transaction_rating_received: 'notif.ratingReceived',
    deal_marked_sold: 'notif.dealMarkedSold',
    deal_sale_undone: 'notif.saleUndone',
    new_follower: 'notif.newFollower',
    post_comment: 'notif.postComment',
    post_like: 'notif.postLike',
    post_comment_like: 'notif.commentLike',
    report_outcome_resolved: 'notif.reportResolved',
    report_outcome_dismissed: 'notif.reportDismissed',
    appeal_outcome_denied: 'notif.appealDenied',
  }
  // The list has to know the body in the first place. One it does not know is shown as it is stored.
  const list = await readFile(new URL('../app/src/composables/useNotifications.ts', import.meta.url), 'utf8')
  const known = /const BODY_SENTINEL_KEYS[^{]*\{([\s\S]*?)\n\}/.exec(list)[1]
  for (const sentinel of Object.keys(BODY_SENTINELS)) {
    assert.ok(known.includes(`\n  ${sentinel}: '${KEY_FOR[sentinel]}',`), `${sentinel} reaches the notification list as it is stored`)
  }
  for (const [file, lang] of APP_I18N.map((u, i) => [u, ['en', 'zh'][i]])) {
    const messages = await readFile(file, 'utf8')
    for (const [sentinel, forms] of Object.entries(BODY_SENTINELS)) {
      const key = KEY_FOR[sentinel]
      const line = new RegExp(`'${key}':\\s*'([^']*)'`).exec(messages)
      assert.ok(line, `${key} is missing from the ${lang} messages`)
      assert.equal(forms[lang], line[1], `${sentinel} (${lang}) says something different in the mail than in the app`)
    }
  }
})

/*
 * Control. Everything above is satisfied by a template that drops the body
 * line entirely, which would be a worse email with a green suite.
 */
test('bodies that are already copy are still printed', async () => {
  const { rowHtml } = await loadRenderer()
  for (const lang of READERS) {
    const html = rowHtml(
      { type: 'price_drop', title: 'Price drop', body: '你收藏的「IKEA 书桌」降到 $30' },
      lang,
    )
    assert.ok(html.includes('IKEA'), `${lang ?? 'no language'}: a plain body was dropped`)
    assert.ok(html.includes('$30'), `${lang ?? 'no language'}: a plain body lost its price`)
  }
})

/*
 * 20260903090000 stores the headline as a sentinel too, because a trigger
 * cannot know which language the reader picked. The mail is the one surface
 * where a raw key would arrive as the sentence a person reads first.
 */
test('a moderation outcome has a headline, not an identifier', async () => {
  const { rowHtml, TITLE_SENTINELS } = await loadRenderer()
  const TITLE_KEY_FOR = {
    report_resolved: 'notif.titleReportResolved',
    report_dismissed: 'notif.titleReportDismissed',
    appeal_denied: 'notif.titleAppealDenied',
  }
  assert.ok(Object.keys(TITLE_SENTINELS).length >= 3, 'the title sentinels are gone')
  for (const [sentinel, forms] of Object.entries(TITLE_SENTINELS)) {
    for (const lang of READERS) {
      const html = rowHtml({ type: 'system', title: sentinel, body: '' }, lang)
      assert.ok(!html.includes(sentinel), `${lang ?? 'no language'}: ${sentinel} printed the key itself`)
      assert.ok(html.includes(forms[lang ?? 'zh']), `${lang ?? 'no language'}: ${sentinel} lost its headline`)
    }
    const en = rowHtml({ type: 'system', title: sentinel, body: '' }, 'en')
    assert.ok(!en.includes(forms.zh), `${sentinel}: an English reader got both languages`)
    for (const [file, lang] of APP_I18N.map((u, i) => [u, ['en', 'zh'][i]])) {
      const key = TITLE_KEY_FOR[sentinel]
      const messages = await readFile(file, 'utf8')
      const line = new RegExp(`'${key}':\\s*'([^']*)'`).exec(messages)
      assert.ok(line, `${key} is missing from the ${lang} messages`)
      assert.equal(forms[lang], line[1], `${sentinel} (${lang}) reads differently in the mail than in the app`)
    }
  }
})

test('a title that is real copy is printed as written', async () => {
  // The control. notify_item_sold (065) writes the item's own title into this
  // column; a lookup that rewrote unknown titles would erase it.
  const { rowHtml } = await loadRenderer()
  for (const lang of READERS) {
    assert.match(rowHtml({ type: 'sold', title: 'IKEA 书桌 desk', body: '' }, lang), /IKEA 书桌 desk/)
  }
})

test('legacy system titles follow the selected language without rewriting user titles', async () => {
  const { rowHtml, BILINGUAL_TITLES } = await loadRenderer()
  const source = await readFile(new URL('../app/src/api/notifications.ts', import.meta.url), 'utf8')
  const mappings = [...source.matchAll(/'([^']+)': '(notif\.title[^']+)'/g)]
  assert.equal(Object.keys(BILINGUAL_TITLES).length, mappings.length)
  for (const [_, raw, key] of mappings) {
    const forms = BILINGUAL_TITLES[raw]
    for (const [index, lang] of ['en', 'zh'].entries()) {
      const catalog = await readFile(APP_I18N[index], 'utf8')
      const copy = new RegExp(`'${key}':\\s*'([^']*)'`).exec(catalog)
      assert.equal(forms[lang], copy[1])
      const html = rowHtml({ type: 'system', title: raw, body: '' }, lang)
      assert.ok(html.includes(forms[lang]), raw)
      assert.ok(!html.includes(forms[lang === 'en' ? 'zh' : 'en']), raw)
    }
    const fallback = rowHtml({ type: 'system', title: raw, body: '' }, null)
    assert.ok(fallback.indexOf(forms.en) < fallback.indexOf(forms.zh), raw)
  }
  for (const lang of ['en', 'zh', null]) {
    assert.match(rowHtml({ type: 'sold', title: '书桌 · study desk', body: '' }, lang), /书桌 · study desk/)
  }
})

/*
 * A row's title is a link to the page the row is about: the reply, the topic,
 * the member, the conversation or the listing. It is the page the notification
 * list opens for the same row, except that a mailed reminder of unread
 * messages opens its own conversation. The address is the app's origin, '/#'
 * and a path under /pages/.
 */
const TOPIC_ID = '0f3e5c1a-2b4d-4e6f-8a9b-1c2d3e4f5a6b'
const MEMBER_ID = '1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d'
const CONVERSATION_ID = '33333333-3333-4333-8333-333333333333'
const ITEM_ID = '77777777-7777-4777-8777-777777777777'
const WRITTEN_AT = '2026-11-02T00:00:09.123456+00:00'
const MEETUP_PLACE = 'Illini Union \u00b7 3/5 14:30 CT'
const LISTING_TITLE = 'IKEA desk'
const WARNING_REASON = 'Repeated listings of one item'

// The fixed title a trigger stores, found by its English half so the stored literal is not repeated here.
function storedTitle(titles, english) {
  const stored = Object.keys(titles).find(raw => titles[raw].en === english)
  assert.ok(stored, `no stored title reads "${english}" in English`)
  return stored
}

/*
 * One row of each kind the digest mails, as its trigger stores it, with the
 * path its title leads to and the column a mail of that row alone takes its
 * subject from. No column means the subject stays the count.
 */
function linkedRows({ BILINGUAL_TITLES }) {
  const title = english => storedTitle(BILINGUAL_TITLES, english)
  const topic = `/pages/post/index?id=${TOPIC_ID}`
  const chat = `/pages/chat/index?id=${CONVERSATION_ID}`
  const listing = `/pages/detail/index?id=${ITEM_ID}`
  const routed = { item_id: ITEM_ID, conversation_id: CONVERSATION_ID }
  return [
    ['a reply to a topic', { type: 'post_comment', title: title('New reply'), body: `post_comment:${TOPIC_ID}` },
      `${topic}&reply_at=${encodeURIComponent(WRITTEN_AT)}`, 'body'],
    ['a like on a topic', { type: 'post_like', title: title('New like'), body: `post_like:${TOPIC_ID}` }, topic, 'body'],
    ['a like on a reply', { type: 'post_like', title: title('Reply liked'), body: `post_comment_like:${TOPIC_ID}` }, topic, 'body'],
    ['a new follower', { type: 'follow', title: title('New follower'), body: `new_follower:${MEMBER_ID}` },
      `/pages/seller/index?id=${MEMBER_ID}`, 'body'],
    ['a new offer', { type: 'offer', title: title('New offer'), body: '$15', ...routed }, chat, 'title'],
    ['a declined offer', { type: 'offer', title: title('Offer declined'), body: '$15', ...routed }, chat, 'title'],
    ['a confirmed meetup', { type: 'meetup', title: title('Meetup confirmed'), body: MEETUP_PLACE, ...routed }, chat, 'title'],
    ['an offer under a title the template does not know', { type: 'offer', title: LISTING_TITLE, body: '$15', ...routed }, chat],
    ['a meetup under a title the template does not know',
      { type: 'meetup', title: LISTING_TITLE, body: MEETUP_PLACE, ...routed }, chat],
    ['a reminder of unread messages',
      { type: 'unread_message', title: title('Unread messages'), body: storedUnreadBody(3), conversation_id: CONVERSATION_ID },
      chat, 'body'],
    ['a price drop', { type: 'price_drop', title: LISTING_TITLE, body: '$40.00 \u2192 $25.00', item_id: ITEM_ID }, listing],
    ['a sold listing', { type: 'sold', title: LISTING_TITLE, body: '$25.00', item_id: ITEM_ID }, listing],
    ['a saved-search match', { type: 'system', title: LISTING_TITLE, body: 'saved_search_match', item_id: ITEM_ID }, listing, 'body'],
    ['a listing from a followed seller',
      { type: 'system', title: LISTING_TITLE, body: 'new_listing_from_followee', item_id: ITEM_ID }, listing, 'body'],
    ['a rating', { type: 'rating', title: title('New rating'), body: 'transaction_rating_received', item_id: ITEM_ID }, listing, 'body'],
    ['a purchase marked sold', { type: 'sold', title: title('Marked sold'), body: 'deal_marked_sold', item_id: ITEM_ID }, listing, 'body'],
    ['a sale taken back', { type: 'system', title: title('Sale taken back'), body: 'deal_sale_undone', item_id: ITEM_ID }, listing, 'body'],
  ].map(([label, row, path, says]) => [label, { created_at: WRITTEN_AT, ...row }, path, says])
}

// Rows whose title stays plain: the id is missing or is no UUID, or the row has no page of its own.
function plainRows({ BILINGUAL_TITLES }) {
  const title = english => storedTitle(BILINGUAL_TITLES, english)
  return [
    ['a reply whose topic id is no UUID',
      { type: 'post_comment', title: title('New reply'), body: 'post_comment:0f3e5c1a-2b4d-0e6f-8a9b-1c2d3e4f5a6b' }],
    ['a reply whose topic id is not an id at all', { type: 'post_comment', title: title('New reply'), body: 'post_comment:not-an-id' }],
    ['a reply without a topic id', { type: 'post_comment', title: title('New reply'), body: 'post_comment' }],
    ['a like without a topic id', { type: 'post_like', title: title('New like'), body: 'post_like' }],
    ['a follower without an id', { type: 'follow', title: title('New follower'), body: 'new_follower' }],
    ['an offer without a conversation', { type: 'offer', title: title('New offer'), body: '$15', item_id: ITEM_ID }],
    ['an offer whose conversation id is no UUID',
      { type: 'offer', title: title('New offer'), body: '$15', item_id: ITEM_ID, conversation_id: 'not-an-id' }],
    ['a meetup without a conversation',
      { type: 'meetup', title: title('Meetup confirmed'), body: MEETUP_PLACE, item_id: ITEM_ID, conversation_id: null }],
    ['a reminder of unread messages without a conversation',
      { type: 'unread_message', title: title('Unread messages'), body: storedUnreadBody(3) }],
    ['a price drop without a listing', { type: 'price_drop', title: LISTING_TITLE, body: '$40.00 \u2192 $25.00', item_id: null }],
    ['a sold listing whose id is no UUID', { type: 'sold', title: LISTING_TITLE, body: '$25.00', item_id: 'not-an-id' }],
    ['a warning', { type: 'system', title: title('You received a warning'), body: WARNING_REASON }],
    ['a report outcome', { type: 'system', title: 'report_resolved', body: 'report_outcome_resolved' }],
    ['an appeal outcome', { type: 'system', title: 'appeal_denied', body: 'appeal_outcome_denied' }],
  ].map(([label, row]) => [label, { created_at: WRITTEN_AT, ...row }])
}

test('the title of each kind of row links to the page it is about', async () => {
  const renderer = await loadRenderer()
  const { rowHtml, titleText, APP_URL } = renderer
  assert.match(APP_URL, /^https:\/\/[^/]+$/, 'the app origin is not an origin')
  const wrong = []
  for (const [label, row, path] of linkedRows(renderer)) {
    for (const lang of READERS) {
      const who = `${lang ?? 'no language'}: ${label}`
      const html = rowHtml(row, lang)
      const [, address, text] = /<a href="([^"]*)"[^>]*>([^<]*)<\/a>/.exec(html) || []
      if (address === undefined) {
        wrong.push(`${who} has a plain title`)
        continue
      }
      // The address stands in an attribute, so it is escaped like every other value in the row.
      if (/&(?!amp;)/.test(address)) wrong.push(`${who} carries an address that is not escaped`)
      if (address.replaceAll('&amp;', '&') !== `${APP_URL}/#${path}`) wrong.push(`${who} leads to ${address}`)
      if (text !== titleText(row.title, lang)) wrong.push(`${who} is not linked by its own title`)
      if ([TOPIC_ID, MEMBER_ID, CONVERSATION_ID, ITEM_ID].some(id => outsideAddresses(html).includes(id))) {
        wrong.push(`${who} printed an id outside its address`)
      }
    }
  }
  assert.deepEqual(wrong, [], `titles that do not lead to their page:\n  ${wrong.join('\n  ')}`)
})

test('a row with no page of its own, or with an id that is no UUID, keeps a plain title', async () => {
  const renderer = await loadRenderer()
  const { rowHtml, titleText } = renderer
  for (const [label, row] of plainRows(renderer)) {
    for (const lang of READERS) {
      const who = `${lang ?? 'no language'}: ${label}`
      const html = rowHtml(row, lang)
      assert.doesNotMatch(html, /<a\b|href=/, `${who} was given a link`)
      assert.ok(html.includes(`>${titleText(row.title, lang)}</div>`), `${who} lost its title`)
    }
  }
})

/*
 * The subject of a mail that carries one linked row says what happened: an
 * offer or a meetup by its fixed headline, a keyed body or the unread reminder
 * by its sentence. Everything else keeps the count.
 */
test('a mail of one row says in its subject what happened', async () => {
  const renderer = await loadRenderer()
  const { digestSubject, copyFor, titleText, bodyText } = renderer
  const wrong = []
  for (const [label, row, , says] of linkedRows(renderer)) {
    for (const lang of READERS) {
      const who = `${lang ?? 'no language'}: ${label}`
      const count = copyFor(lang).updates(1)
      const expected = says === 'title' ? titleText(row.title, lang) : says === 'body' ? bodyText(row.body, lang) : count
      const subject = digestSubject([row], lang)
      if (subject !== expected) wrong.push(`${who} is mailed under "${subject}", not "${expected}"`)
      if (says && expected === count) wrong.push(`${who} has no words of its own`)
    }
  }
  assert.deepEqual(wrong, [], `subjects that do not say what happened:\n  ${wrong.join('\n  ')}`)
})

test('one reply and one offer are named in the reader\'s language, or in both', async () => {
  const renderer = await loadRenderer()
  const { digestSubject, BODY_SENTINELS, BILINGUAL_TITLES } = renderer
  const row = label => linkedRows(renderer).find(([name]) => name === label)[1]
  for (const [label, forms] of [
    ['a reply to a topic', BODY_SENTINELS.post_comment],
    ['a new offer', BILINGUAL_TITLES[row('a new offer').title]],
  ]) {
    assert.equal(digestSubject([row(label)], 'zh'), forms.zh, `${label}: a Chinese reader got the wrong form`)
    assert.equal(digestSubject([row(label)], 'en'), forms.en, `${label}: an English reader got the wrong form`)
    const both = digestSubject([row(label)], null)
    assert.ok(both.includes(forms.en) && both.includes(forms.zh), `${label}: an unknown reader lost a language`)
  }
})

test('every other mail keeps the count for a subject', async () => {
  const renderer = await loadRenderer()
  const { digestSubject, copyFor } = renderer
  const linked = linkedRows(renderer).map(([, row]) => row)
  for (const lang of READERS) {
    for (const [label, row] of plainRows(renderer)) {
      assert.equal(digestSubject([row], lang), copyFor(lang).updates(1), `${lang ?? 'no language'}: ${label}`)
    }
    assert.equal(digestSubject(linked.slice(0, 2), lang), copyFor(lang).updates(2))
    assert.equal(digestSubject(linked, lang), copyFor(lang).updates(linked.length))
  }
})

test('a subject never carries an amount, a place or words somebody wrote', async () => {
  const renderer = await loadRenderer()
  const rows = [...linkedRows(renderer), ...plainRows(renderer)].map(([, row]) => row)
  for (const lang of READERS) {
    for (const mail of [...rows.map(row => [row]), rows]) {
      const subject = renderer.digestSubject(mail, lang)
      for (const kept of ['$', 'Illini Union', '14:30', LISTING_TITLE, WARNING_REASON]) {
        assert.ok(!subject.includes(kept), `${lang ?? 'no language'}: "${subject}" carries "${kept}"`)
      }
    }
  }
})
