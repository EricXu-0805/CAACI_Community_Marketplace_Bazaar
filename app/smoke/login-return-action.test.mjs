import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import ts from 'typescript'

/*
 * D-70 V4: what a signed-out reader was doing when the sign-in page opened travels with the
 * sign-in return, on the same record: same storage, same thirty minutes, same one-time id.
 *
 * A reply box takes text before anybody signs in, and asks for an account only at "send" or at
 * "reply" under another reply. Signing in changes the account, which empties the box, so the text
 * was lost. The record now carries the topic, the text and the reply that was being answered.
 * It is handed to the page the return opens, once, for the account that signed in, and to nobody
 * else: leaving the sign-in page, thirty minutes, another account or another topic end it.
 *
 * The module runs here as shipped. The pages that stage and collect the draft are exercised in
 * guest-reply-draft-survives-sign-in.spec.ts.
 */
const read = path => readFile(new URL(path, import.meta.url), 'utf8')
const moduleUrl = async path => {
  const compiled = ts.transpileModule(await read(path), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 },
  }).outputText
  return `data:text/javascript;base64,${Buffer.from(compiled).toString('base64')}`
}
const intentUrl = await moduleUrl('../src/api/navigationIntent.ts')
const intent = await import(intentUrl)
const topicPage = await read('../src/pages/post/index.vue')
const communityPage = await read('../src/pages/plaza/index.vue')

const guest = { userId: null, identityGeneration: 4 }
const accountA = { userId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', identityGeneration: 8 }
const accountB = { userId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', identityGeneration: 9 }
const TOPIC_ID = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'
const OTHER_TOPIC_ID = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'
const REPLY_ID = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd'
const TOPIC_PAGE = '/pages/post/index'
const COMMUNITY_PAGE = '/pages/plaza/index'
const TOPIC = `${TOPIC_PAGE}?id=${TOPIC_ID}`
const THIRTY_MINUTES = 30 * 60 * 1000
const NONCE = 'nonce-reply-draft1'
const draft = (extra = {}) => ({ kind: 'reply', postId: TOPIC_ID, text: 'Written before signing in', replyToId: REPLY_ID, ...extra })

// A signed-out reader is sent to sign in from `target` at t=100 and signs in as account A at t=200.
function signIn(target, action) {
  intent.clearLoginReturnIntent()
  assert.equal(intent.stageLoginReturnIntent(target, guest, { nonce: NONCE, now: 100, action }), NONCE)
  assert.equal(intent.authorizeLoginReturnIntent(NONCE, accountA, { now: 200 }), true)
}
// What the page the return opens is handed, for the account asking.
const returned = (target, action, page = TOPIC_PAGE, account = accountA) => {
  signIn(target, action)
  assert.equal(typeof intent.consumeActiveAuthorizedLoginReturnIntent(accountA, { now: 300 }), 'string')
  return intent.consumeLoginReturnAction(page, account, { now: 301 })
}

test('a reply draft comes back with the return, once, for the account that signed in', () => {
  signIn(TOPIC, draft())
  // Looking at where the return goes hands nothing over, and nothing is waiting before it is taken.
  assert.equal(intent.peekActiveAuthorizedLoginReturnIntent(accountA, { now: 250 }), TOPIC)
  assert.equal(intent.consumeLoginReturnAction(TOPIC_PAGE, accountA, { now: 251 }), null)
  // Taking the return removes the record. What it carried is handed over as it goes.
  assert.equal(intent.consumeActiveAuthorizedLoginReturnIntent(accountA, { now: 300 }), TOPIC)
  assert.equal(intent.peekActiveAuthorizedLoginReturnIntent(accountA, { now: 301 }), null)
  assert.deepEqual(intent.consumeLoginReturnAction(TOPIC_PAGE, accountA, { now: 302 }), draft())
  assert.equal(intent.consumeLoginReturnAction(TOPIC_PAGE, accountA, { now: 303 }), null, 'the draft is handed over once')
})

test('a reply to the topic itself, and a box that was still empty, come back too', () => {
  assert.deepEqual(returned(TOPIC, draft({ replyToId: null })), draft({ replyToId: null }))
  assert.deepEqual(returned(TOPIC, draft({ text: '' })), draft({ text: '' }))
})

test('the draft is in no address', () => {
  signIn(TOPIC, draft())
  const login = intent.buildLoginRoute(NONCE)
  const back = intent.consumeActiveAuthorizedLoginReturnIntent(accountA, { now: 300 })
  assert.equal(login, `/pages/login/index?intent=${NONCE}`)
  assert.equal(back, TOPIC)
  for (const address of [login, back]) {
    assert.ok(!decodeURIComponent(address).includes('Written'), address)
    assert.ok(!address.includes(REPLY_ID), address)
  }
})

test('the update a reply sheet was opened on is named, so the community page can open it again', () => {
  const sheetDraft = draft({ postId: OTHER_TOPIC_ID })
  assert.deepEqual(returned(`${COMMUNITY_PAGE}?view=all`, sheetDraft, COMMUNITY_PAGE), sheetDraft)
})

test('a sign-in page that is left without signing in ends the draft and keeps the return', () => {
  intent.clearLoginReturnIntent()
  intent.stageLoginReturnIntent(TOPIC, guest, { nonce: NONCE, now: 100, action: draft() })
  // Another sign-in page, or none, ends nothing.
  intent.discardStagedLoginReturnAction('nonce-of-another-page', { now: 150 })
  intent.discardStagedLoginReturnAction(null, { now: 150 })
  assert.equal(intent.authorizeLoginReturnIntent('nonce-of-another-page', accountA, { now: 150 }), false)
  intent.discardStagedLoginReturnAction(NONCE, { now: 150 })
  // The reader comes back to the same sign-in page after all and signs in.
  assert.equal(intent.authorizeLoginReturnIntent(NONCE, accountA, { now: 200 }), true)
  assert.equal(intent.consumeActiveAuthorizedLoginReturnIntent(accountA, { now: 300 }), TOPIC)
  assert.equal(intent.consumeLoginReturnAction(TOPIC_PAGE, accountA, { now: 301 }), null)
})

test('a return that waits behind the consent page keeps its draft when the sign-in page closes', () => {
  signIn(TOPIC, draft())
  // The sign-in page closes because the reader signed in; the consent page is in front for a while.
  intent.discardStagedLoginReturnAction(NONCE, { now: 250 })
  assert.equal(intent.consumeActiveAuthorizedLoginReturnIntent(accountA, { now: 300 }), TOPIC)
  assert.deepEqual(intent.consumeLoginReturnAction(TOPIC_PAGE, accountA, { now: 301 }), draft())
})

test('thirty minutes end the draft with the return, and a draft handed over late is not shown', () => {
  signIn(TOPIC, draft())
  assert.equal(intent.consumeActiveAuthorizedLoginReturnIntent(accountA, { now: 100 + THIRTY_MINUTES + 1 }), null)
  assert.equal(intent.consumeLoginReturnAction(TOPIC_PAGE, accountA, { now: 100 + THIRTY_MINUTES + 2 }), null)

  signIn(TOPIC, draft())
  assert.equal(intent.consumeActiveAuthorizedLoginReturnIntent(accountA, { now: 100 + THIRTY_MINUTES }), TOPIC)
  assert.equal(intent.consumeLoginReturnAction(TOPIC_PAGE, accountA, { now: 100 + THIRTY_MINUTES + 1 }), null)
})

test('A to B to A never shows A\'s draft to B, and never brings it back for A', () => {
  // B is the account when the return is asked for: the record is revoked, draft and all.
  signIn(TOPIC, draft())
  assert.equal(intent.consumeActiveAuthorizedLoginReturnIntent(accountB, { now: 300 }), null)
  assert.equal(intent.consumeActiveAuthorizedLoginReturnIntent(accountA, { now: 301 }), null)
  assert.equal(intent.consumeLoginReturnAction(TOPIC_PAGE, accountA, { now: 302 }), null)

  // The return was taken as A, and the account changed before the page collected the draft.
  signIn(TOPIC, draft())
  assert.equal(intent.consumeActiveAuthorizedLoginReturnIntent(accountA, { now: 300 }), TOPIC)
  assert.equal(intent.consumeLoginReturnAction(TOPIC_PAGE, accountB, { now: 301 }), null)
  assert.equal(intent.consumeLoginReturnAction(TOPIC_PAGE, accountA, { now: 302 }), null)
})

test('a draft belongs to one topic and to the page that has its reply box', () => {
  // Written under another topic than the one the return opens.
  assert.equal(returned(TOPIC, draft({ postId: OTHER_TOPIC_ID })), null)
  // Collected by another page than the one the return opened.
  assert.equal(returned(TOPIC, draft(), COMMUNITY_PAGE), null)
  signIn(TOPIC, draft())
  intent.consumeActiveAuthorizedLoginReturnIntent(accountA, { now: 300 })
  intent.consumeLoginReturnAction(COMMUNITY_PAGE, accountA, { now: 301 })
  assert.equal(intent.consumeLoginReturnAction(TOPIC_PAGE, accountA, { now: 302 }), null, 'the first page to ask ends it')
  // A page without a reply box carries none.
  assert.equal(returned(`/pages/detail/index?id=${TOPIC_ID}`, draft(), '/pages/detail/index'), null)
})

test('only a well-formed draft is kept, up to the length the reply boxes take', () => {
  const limits = [[topicPage, 'commentText'], [communityPage, 'commentModel']].map(([page, model]) => {
    const box = page.match(new RegExp(`v-model="${model}"[\\s\\S]*?maxlength="(\\d+)"`))
    assert.ok(box, 'the page has a reply box with a length limit')
    return Number(box[1])
  })
  assert.equal(limits[0], limits[1], 'both reply boxes take the same length')
  const [limit] = limits
  assert.deepEqual(returned(TOPIC, draft({ text: 'a'.repeat(limit) })), draft({ text: 'a'.repeat(limit) }))
  for (const malformed of [
    draft({ text: 'a'.repeat(limit + 1) }), draft({ text: null }), draft({ text: { toString: () => 'x' } }),
    draft({ postId: 'not-a-topic' }), draft({ postId: undefined }),
    draft({ replyToId: 'temp-1763700000000-ab12' }), draft({ replyToId: undefined }), draft({ replyToId: 7 }),
    draft({ kind: 'send' }), 'reply', null, [draft()],
  ]) {
    assert.equal(returned(TOPIC, malformed), null, JSON.stringify(malformed))
    // The return itself is not lost with it.
    signIn(TOPIC, malformed)
    assert.equal(intent.consumeActiveAuthorizedLoginReturnIntent(accountA, { now: 300 }), TOPIC)
  }
  // Nothing but the four fields is carried.
  assert.deepEqual(returned(TOPIC, draft({ next: 'https://evil.test', html: '<b>' })), draft())
  // Ids are compared as the addresses write them.
  assert.deepEqual(
    returned(TOPIC, draft({ postId: TOPIC_ID.toUpperCase(), replyToId: REPLY_ID.toUpperCase() })),
    draft(),
  )
})

test('an ordinary sign-in hands nothing over', () => {
  assert.equal(returned(TOPIC, undefined), null)
  assert.equal(returned(`${COMMUNITY_PAGE}?view=all`, undefined, COMMUNITY_PAGE), null)
})

test('a full-page trip to a sign-in provider keeps the draft with the record, and a tampered copy is refused', async () => {
  const values = new Map()
  globalThis.window = {
    sessionStorage: {
      getItem: key => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, value),
      removeItem: key => values.delete(key),
    },
  }
  try {
    const before = await import(`${intentUrl}#provider-before`)
    assert.equal(before.stageLoginReturnIntent(TOPIC, guest, { nonce: NONCE, now: 100, action: draft() }), NONCE)
    assert.equal(values.size, 1, 'the draft is kept in the one record, under the one key')
    const [[key, stored]] = [...values]
    assert.deepEqual(JSON.parse(stored).action, draft())

    // A fresh module instance stands for the page that loads when the provider sends the reader back.
    const after = await import(`${intentUrl}#provider-after`)
    assert.equal(after.authorizeLoginReturnIntent(NONCE, accountA, { now: 200 }), true)
    assert.equal(after.consumeActiveAuthorizedLoginReturnIntent(accountA, { now: 300 }), TOPIC)
    assert.deepEqual(after.consumeLoginReturnAction(TOPIC_PAGE, accountA, { now: 301 }), draft())
    assert.equal(values.size, 0, 'nothing of the draft stays behind in the session')

    // The stored copy is read back through the same checks as a draft that is being staged.
    values.set(key, JSON.stringify({ ...JSON.parse(stored), action: draft({ text: 'a'.repeat(5000) }) }))
    const tampered = await import(`${intentUrl}#provider-tampered`)
    assert.equal(tampered.authorizeLoginReturnIntent(NONCE, accountA, { now: 200 }), false)
    assert.equal(values.size, 0)
  } finally {
    delete globalThis.window
  }
})

/*
 * D-70 V5: "New topic" for a signed-out reader. The same record carries "open the editor", with the
 * board the reader was on and, from a search that found nothing, the words that become the title.
 * It ends the way a reply draft ends. The page side is in new-topic-continues-after-sign-in.spec.ts.
 */
const { POST_CATEGORIES, POST_TITLE_MAX } = await import(await moduleUrl('../src/utils/communityPost.ts'))
const compose = (extra = {}) => ({ kind: 'compose', board: 'campus-life', title: '', ...extra })
const editorFor = action => returned(COMMUNITY_PAGE, action, COMMUNITY_PAGE)

test('"New topic" comes back with the return, once, with its board and its title', () => {
  assert.ok(POST_CATEGORIES.length > 0, 'the boards the page knows were read')
  for (const board of [null, ...POST_CATEGORIES]) {
    const action = compose({ board, title: 'Where to park near campus' })
    assert.deepEqual(returned(`${COMMUNITY_PAGE}?view=all`, action, COMMUNITY_PAGE), action)
  }
  signIn(`${COMMUNITY_PAGE}?board=campus-life`, compose())
  assert.equal(intent.consumeActiveAuthorizedLoginReturnIntent(accountA, { now: 300 }), `${COMMUNITY_PAGE}?board=campus-life`)
  assert.deepEqual(intent.consumeLoginReturnAction(COMMUNITY_PAGE, accountA, { now: 301 }), compose())
  assert.equal(intent.consumeLoginReturnAction(COMMUNITY_PAGE, accountA, { now: 302 }), null, 'the editor opens once')
})

test('only the community page opens the editor, on a board it knows, with a title a topic can have', () => {
  // The editor counts a title in characters, so a title of the longest length is kept whatever its characters.
  const longest = '\u{1f33d}'.repeat(POST_TITLE_MAX)
  assert.deepEqual(editorFor(compose({ title: longest })), compose({ title: longest }))
  for (const malformed of [
    compose({ title: `${longest}a` }), compose({ title: null }), compose({ title: undefined }),
    compose({ board: 'unknown' }), compose({ board: undefined }), compose({ board: 7 }),
  ]) assert.equal(editorFor(malformed), null, JSON.stringify(malformed))
  // Nothing but the three fields is carried.
  assert.deepEqual(editorFor(compose({ text: 'body', images: ['x'] })), compose())
  // No other page has the editor, and no other page is handed it.
  assert.equal(returned(TOPIC, compose(), TOPIC_PAGE), null)
  assert.equal(returned('/pages/events/index', compose(), '/pages/events/index'), null)
  assert.equal(returned(COMMUNITY_PAGE, compose(), TOPIC_PAGE), null)
})

test('leaving the sign-in page, thirty minutes and another account end "New topic" as they end a reply draft', () => {
  intent.clearLoginReturnIntent()
  intent.stageLoginReturnIntent(COMMUNITY_PAGE, guest, { nonce: NONCE, now: 100, action: compose() })
  intent.discardStagedLoginReturnAction(NONCE, { now: 150 })
  assert.equal(intent.authorizeLoginReturnIntent(NONCE, accountA, { now: 200 }), true)
  assert.equal(intent.consumeActiveAuthorizedLoginReturnIntent(accountA, { now: 300 }), COMMUNITY_PAGE)
  assert.equal(intent.consumeLoginReturnAction(COMMUNITY_PAGE, accountA, { now: 301 }), null)

  signIn(COMMUNITY_PAGE, compose())
  assert.equal(intent.consumeActiveAuthorizedLoginReturnIntent(accountA, { now: 100 + THIRTY_MINUTES + 1 }), null)
  assert.equal(intent.consumeLoginReturnAction(COMMUNITY_PAGE, accountA, { now: 100 + THIRTY_MINUTES + 2 }), null)

  signIn(COMMUNITY_PAGE, compose())
  assert.equal(intent.consumeActiveAuthorizedLoginReturnIntent(accountB, { now: 300 }), null)
  assert.equal(intent.consumeActiveAuthorizedLoginReturnIntent(accountA, { now: 301 }), null)
  assert.equal(intent.consumeLoginReturnAction(COMMUNITY_PAGE, accountA, { now: 302 }), null)
})

const SAVED_SEARCH_PAGE = '/pages/saved-searches/index'
const searchRequest = (extra = {}) => ({
  kind: 'save-search', keyword: '\u684c\u5b50/\u6905\u5b50', listingType: 'sell', ...extra,
})

test('a saved search form comes back once with its words and listing type', () => {
  for (const listingType of ['sell', 'wanted']) {
    const action = searchRequest({ listingType })
    signIn(SAVED_SEARCH_PAGE, action)
    assert.equal(intent.consumeActiveAuthorizedLoginReturnIntent(accountA, { now: 300 }), SAVED_SEARCH_PAGE)
    assert.deepEqual(intent.consumeLoginReturnAction(SAVED_SEARCH_PAGE, accountA, { now: 301 }), action)
    assert.equal(intent.consumeLoginReturnAction(SAVED_SEARCH_PAGE, accountA, { now: 302 }), null)
  }
  assert.deepEqual(
    returned(SAVED_SEARCH_PAGE, searchRequest({ keyword: 'a'.repeat(60) }), SAVED_SEARCH_PAGE),
    searchRequest({ keyword: 'a'.repeat(60) }),
  )
  assert.deepEqual(
    returned(SAVED_SEARCH_PAGE, searchRequest({ keyword: '\u{1f4da}'.repeat(30) }), SAVED_SEARCH_PAGE),
    searchRequest({ keyword: '\u{1f4da}'.repeat(30) }),
  )
})

test('a saved search action keeps its return when its values or page do not match', () => {
  for (const action of [
    searchRequest({ keyword: 'a'.repeat(61) }), searchRequest({ keyword: '' }),
    searchRequest({ keyword: '   ' }), searchRequest({ keyword: null }),
    searchRequest({ listingType: 'both' }), searchRequest({ listingType: 'unknown' }),
  ]) {
    signIn(SAVED_SEARCH_PAGE, action)
    assert.equal(intent.consumeActiveAuthorizedLoginReturnIntent(accountA, { now: 300 }), SAVED_SEARCH_PAGE)
    assert.equal(intent.consumeLoginReturnAction(SAVED_SEARCH_PAGE, accountA, { now: 301 }), null)
  }
  signIn(COMMUNITY_PAGE, searchRequest())
  assert.equal(intent.consumeActiveAuthorizedLoginReturnIntent(accountA, { now: 300 }), COMMUNITY_PAGE)
  assert.equal(intent.consumeLoginReturnAction(COMMUNITY_PAGE, accountA, { now: 301 }), null)
})

test('a saved search action belongs to the returning account and page', () => {
  assert.equal(returned(SAVED_SEARCH_PAGE, searchRequest(), SAVED_SEARCH_PAGE, accountB), null)
  assert.equal(intent.consumeLoginReturnAction(SAVED_SEARCH_PAGE, accountA, { now: 302 }), null)
  assert.equal(returned(SAVED_SEARCH_PAGE, searchRequest(), COMMUNITY_PAGE), null)
  assert.equal(intent.consumeLoginReturnAction(SAVED_SEARCH_PAGE, accountA, { now: 302 }), null)
})
