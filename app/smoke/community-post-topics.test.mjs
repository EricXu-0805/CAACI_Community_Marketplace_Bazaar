import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import ts from 'typescript'
import { MINI_UNUSED_WEB_ASSETS } from '../mini-program-assets.mjs'
import { MINI_SHARE_IMAGES } from '../../scripts/verify-miniprogram.mjs'

const require = createRequire(import.meta.url)
const Vue = require('vue')
const { parse } = require('@vue/compiler-sfc')
const source = path => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8')
const compile = input => `data:text/javascript;base64,${Buffer.from(ts.transpileModule(input, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 },
}).outputText).toString('base64')}`
const topicModule = compile(source('utils/communityPost.ts'))
const { normalizePostTopic, hiddenTopicShare } = await import(topicModule)

// SPEC 6.10: a hidden topic is shared as a notice about itself. The card names the topic's page, so
// whoever opens it gets the same notice, and carries the app's icon: none of the topic's images, and
// not a screenshot of the author's own view of the text.
test('a hidden topic is shared without its title, its text or any of its images', () => {
  const said = { 'plaza.hidden': 'HIDDEN', 'app.name': 'APP' }
  const id = '33333333-3333-4333-8333-333333333333'
  assert.deepEqual(hiddenTopicShare(id, key => said[key]), {
    title: 'HIDDEN · APP', path: `/pages/post/index?id=${id}`, query: `id=${id}`, imageUrl: '/static/app-icon-192.png',
  })
})

// The card is only ever sent from the Mini Program, so its image has to be a file that package
// contains: a PNG (WeChat takes no SVG there) which the build does not delete as web-only, and
// which the check of the built package looks for (scripts/verify-miniprogram.mjs).
test('the image on a hidden topic\'s share card is a small PNG the Mini Program package keeps', () => {
  const image = hiddenTopicShare('33333333-3333-4333-8333-333333333333', key => key).imageUrl.replace(/^\//, '')
  assert.match(image, /^static\/[\w-]+\.png$/)
  assert.ok(!MINI_UNUSED_WEB_ASSETS.includes(image), `${image} is deleted from the WeChat package`)
  assert.ok(MINI_SHARE_IMAGES.includes(image), `${image} is not looked for in the built package`)
  // The main package has a size budget; this file is in it.
  const bytes = readFileSync(new URL(`../src/${image}`, import.meta.url)).length
  assert.ok(bytes > 0 && bytes <= 30 * 1024, `${image} is ${bytes} bytes`)
})

test('topic input keeps legacy updates nullable and rejects incomplete/invalid metadata', () => {
  assert.deepEqual(normalizePostTopic(), { title: null, category: null })
  assert.deepEqual(normalizePostTopic('  A question  ', 'campus-life'), { title: 'A question', category: 'campus-life' })
  for (const [title, category] of [['Title', null], [null, 'campus-life'], ['Title', 'furniture'], ['  ', 'campus-life']]) {
    assert.throws(() => normalizePostTopic(title, category), /post_topic_required/)
  }
  for (const title of ['x'.repeat(121), 'First\nsecond', 'First\rsecond']) assert.throws(() => normalizePostTopic(title, 'campus-life'), /post_title_invalid/)
  assert.equal(normalizePostTopic('界'.repeat(120), 'campus-life').title.length, 120)
  for (const body of ['', '   ', '\n\t', null]) {
    assert.throws(() => normalizePostTopic('A question', 'campus-life', body), /post_topic_body_required/)
  }
  assert.deepEqual(normalizePostTopic('A question', 'campus-life', ' Body '), { title: 'A question', category: 'campus-life' })
  assert.deepEqual(normalizePostTopic(null, null, ''), { title: null, category: null })
})

let sequence = 0
async function loadPlaza({ postError = null, attachmentError = null, switchAccountAfterInsert = false, switchAccountAfterModeration = false, suspectedAd = false, flagged = false, editAnswer = null } = {}) {
  const writes = [], cleared = [], moderated = [], query = [], rpc = [], gated = []
  const scopeUrl = compile(`${source('composables/accountScope.ts')}\n// fixture ${++sequence}`)
  const scope = await import(scopeUrl)
  scope.transitionAccount('user-a')
  const stub = {
    writes, cleared, moderated, list: { data: [], error: null },
    async moderationGate(...args) { gated.push(args); if (switchAccountAfterModeration) scope.transitionAccount('user-b') },
    supabase: {
      from(table) {
        let payload
        const chain = {
          insert(value) { payload = value; writes.push({ table, value }); return chain },
          select() { return chain }, order() { return chain }, range() { return chain }, in() { return chain },
          // P3.4: the list also filters by window and pages by a keyset.
          limit() { return chain }, not() { return chain }, is() { return chain }, gte() { return chain }, or() { return chain },
          eq(key, value) { query.push([key, value]); return chain },
          async single() {
            if (switchAccountAfterInsert) scope.transitionAccount('user-b')
            if (postError instanceof Error) throw postError
            return { data: postError ? null : { id: 'post-1', ...payload, images: [], post_items: [] }, error: postError }
          },
          then(resolve, reject) { return Promise.resolve(table === 'posts' ? stub.list : { data: [], error: table === 'post_items' ? attachmentError : null }).then(resolve, reject) },
        }
        return chain
      },
      async rpc(name, args) {
        rpc.push([name, args])
        if (name !== 'edit_my_topic') return { data: [], error: null }
        if (switchAccountAfterInsert) scope.transitionAccount('user-b')
        if (editAnswer instanceof Error) throw editAnswer
        return editAnswer ?? { data: { content: args.content_in, category: args.category_in ?? 'campus-life', source_lang: args.source_lang_in, edited_at: EDITED_AT }, error: null }
      },
    },
  }
  globalThis.__communityTopicTest = stub
  globalThis.uni = { showToast() {} }
  const mocks = {
    vue: 'export const ref = value => ({value}), shallowRef = ref',
    './useSupabase': 'export const useSupabase = () => ({ supabase: globalThis.__communityTopicTest.supabase })',
    './useAuth': "export const useAuth = () => ({currentUser: {value: {id: 'user-a'}}})",
    // D-69: deletePost removes a post's photos through useItems(); nothing here deletes a post.
    './useItems': 'export const useItems = () => ({})',
    './useModeration': 'export const useModeration = () => ({ensureLoaded: async()=>({ok:true}), blockedIds: {value: new Set()}})',
    // D-49 write backstop; these tests exercise unrestricted accounts.
    './useRestriction': 'export const assertWritesAllowed = () => {}',
    './useI18n': "export const useI18n=()=>({t:k=>k,lang:{value:'en'}})",
    '../utils': 'export const expandSearch=x=>[x], friendlyErrorMessage=e=>String(e)',
    '../utils/contentSafety': `export const checkContent=text=>({ok:!text.includes('forbidden'),category:'sensitive_word'}),
      clearLocalDuplicate=(token,kind,text)=>globalThis.__communityTopicTest.cleared.push(text),
      isLocalDuplicate=()=>false,
      remoteModerate=async(text)=>{globalThis.__communityTopicTest.moderated.push(text);return {flagged:${flagged},categories:${JSON.stringify(flagged ? ['hate'] : suspectedAd ? ['spam_ad'] : [])}}}`,
    './useWechatSecCheck': 'export const mpTextGate=async(...args)=>globalThis.__communityTopicTest.moderationGate(...args)',
    '../utils/sentry': 'export const addBreadcrumb=()=>{}, captureException=()=>{}',
    // D-74: the file of the search, which the web page loads with the first one, did not come.
    '../search/load': 'export const loadSearch = async () => null',
    '../utils/publicResource': 'export const assertI18nWrite=()=>{}, assertPublicMediaWrite=()=>{}, sanitizeItemResources=x=>x, sanitizePostResources=x=>x',
  }
  let input = source('composables/usePlaza.ts')
    .replace("'./accountScope'", `'${scopeUrl}'`)
    .replace("'../utils/communityPost'", `'${topicModule}'`)
    .replace("'../utils/region'", `'${compile(source('utils/region.ts'))}'`)
    .replace("'../api/mutationCommit'", `'${compile(source('api/mutationCommit.ts'))}'`)
  for (const [specifier, code] of Object.entries(mocks)) input = input.replace(`'${specifier}'`, `'${compile(code)}'`)
  const module = await import(`${compile(input)}#${sequence}`)
  return { ...module, plaza: module.usePlaza(), stub, scope, writes, cleared, moderated, gated, query, rpc }
}
const EDITED_AT = '2027-01-02T03:04:05.678901+00:00'
const topic = { title: 'Study group', category: 'campus-life' }

test('publishing includes topic metadata and moderates title plus body', async () => {
  const h = await loadPlaza()
  await h.plaza.createPost('Meet at the library', [], [], topic)
  assert.equal(h.writes[0].value.title, topic.title)
  assert.equal(h.writes[0].value.category, topic.category)
  assert.deepEqual(h.moderated, ['Study group\nMeet at the library'])
})

test('legacy publish still stores null metadata; validation fails before writing', async () => {
  let h = await loadPlaza()
  await h.plaza.createPost('Legacy update')
  assert.equal(h.writes[0].value.title, null)
  assert.equal(h.writes[0].value.category, null)
  for (const [body, items, metadata, error] of [
    ['Body', [], { title: 'Title' }, /post_topic_required/],
    ['Body', [], { ...topic, title: 'forbidden title' }, /moderation_block/],
    ['Body', ['1','2','3','4'], topic, /attach_item_cap/],
    ['', [], topic, /post_topic_body_required/],
    ['', [], {}, /content_required/],
  ]) {
    h = await loadPlaza()
    await assert.rejects(h.plaza.createPost(body, [], items, metadata), error)
    assert.equal(h.writes.length, 0)
  }
})

test('attachment failure retains the committed topic and returns partial success', async () => {
  const h = await loadPlaza({ attachmentError: { code: '42501', message: 'Denied' } })
  const result = await h.plaza.createPost('Body', [], ['item-1'], topic)
  assert.equal(result.partial, 'items_failed')
  assert.deepEqual(result.failedItemIds, ['item-1'])
  assert.equal(result.id, 'post-1')
  assert.equal(h.plaza.posts.value[0].title, topic.title)
  assert.deepEqual(h.cleared, [], 'committed post must retain duplicate guard')
  assert.deepEqual(h.writes.map(w => w.table), ['posts', 'post_items'])
})

test('unknown write and stale-account success retain duplicate guard; definite rejection releases it', async () => {
  for (const [options, expected, shouldClear] of [
    [{ postError: new Error('connection lost') }, 'unknown', false],
    [{ postError: { code: '23514', message: 'Invalid title' } }, 'not_committed', true],
    [{ switchAccountAfterInsert: true }, 'committed', false],
  ]) {
    const h = await loadPlaza(options)
    await assert.rejects(h.plaza.createPost('Body', [], [], topic), error => error.mutationCommitState === expected)
    assert.equal(h.cleared.length, shouldClear ? 1 : 0)
    assert.equal(h.plaza.posts.value.length, 0)
  }
})

test('category is applied on the server for ordinary and search pagination', async () => {
  const h = await loadPlaza()
  // The ordinary list pages by a keyset from P3.4 on (community-feed-sorts.test.mjs), so this reads its first page.
  await h.plaza.fetchPosts({ category: 'campus-life' })
  assert.ok(h.query.some(([key, value]) => key === 'category' && value === 'campus-life'))
  assert.ok(h.query.some(([key, value]) => key === 'region' && value === 'cu'))
  // The search function, which the mini-program asks, and the web page where its own read of the topics fails
  // (that one is in community-search.test.mjs).
  await h.plaza.fetchPosts({ category: 'alumni-career', search: 'Quantum', page: 2 })
  assert.equal(h.rpc[0][0], 'search_community_posts')
  assert.equal(h.rpc[0][1].category_in, 'alumni-career')
  assert.equal(h.rpc[0][1].offset_in, 40)
  assert.equal(h.rpc[0][1].region_in, 'cu')
})


test('account change while topic WeChat moderation is pending prevents any post write', async () => {
  const h = await loadPlaza({ switchAccountAfterModeration: true })
  await assert.rejects(h.plaza.createPost('Body', [], [], topic), error => error.mutationCommitState === 'not_committed')
  assert.equal(h.writes.length, 0)
  assert.equal(h.plaza.posts.value.length, 0)
  assert.deepEqual(h.cleared, ['Study group\nBody'])
})

// The author's editor. The topic as its page read it, and a save of what is in the editor.
const OWN = { id: 'post-1', user_id: 'user-a', title: 'Study group', category: 'campus-life', content: 'Meet at the library', source_lang: 'en',
  content_i18n: { zh: 'In the library' }, edited_at: '2026-12-30T10:20:30.123456+00:00', images: [], post_items: [] }
function editWith(h, content, category = null, more = {}) {
  h.plaza.posts.value = [{ ...OWN }, { ...OWN, id: 'post-2' }]
  return h.plaza.editTopic(OWN, { content, category }, {
    source_lang: 'en', unanswered: [], accountToken: h.scope.captureActiveAccountRequest(), confirmSuspectedAd: async () => true, ...more,
  })
}

test('an edit sends its text, the board only when it was chosen, and the time of the last edit as it was read', async () => {
  for (const [board, source_lang] of [[null, 'en'], ['living-rides', 'zh']]) {
    const h = await loadPlaza()
    const saved = await editWith(h, '  Meet at the Union  ', board, { source_lang })
    assert.deepEqual(h.rpc, [['edit_my_topic', {
      post_id_in: 'post-1', content_in: 'Meet at the Union', category_in: board, source_lang_in: source_lang,
      edited_at_in: OWN.edited_at, expected_user_id_in: 'user-a',
    }]])
    assert.equal(h.writes.length, 0)
    const values = { content: 'Meet at the Union', category: board ?? 'campus-life', source_lang, edited_at: EDITED_AT }
    assert.deepEqual(saved, values)
    assert.deepEqual(h.editedTopic.value, { id: 'post-1', ...values })
    // The row of the list is the topic as saved. The translation made from the old text is gone, the other rows stay.
    assert.deepEqual(h.plaza.posts.value, [{ ...OWN, ...values, content_i18n: null }, { ...OWN, id: 'post-2' }])
  }
})

test('the checks of a new topic look at an edited text, and a change of the board alone needs none', async () => {
  for (const [content, error, options] of [
    ['  ', /post_topic_body_required/], ['x'.repeat(2001), /content_too_long/], ['forbidden words', /moderation_block:sensitive_word/],
    ['Meet at the Union', /moderation_block:sensitive_word:ai\(hate\)/, { flagged: true }],
  ]) {
    const h = await loadPlaza(options)
    await assert.rejects(editWith(h, content), error)
    assert.deepEqual(h.rpc, [], content.slice(0, 20))
    assert.deepEqual(h.plaza.posts.value[0], OWN)
  }
  let h = await loadPlaza()
  await editWith(h, 'Meet at the Union')
  assert.deepEqual(h.moderated, ['Study group\nMeet at the Union'])
  assert.deepEqual(h.gated, [['Study group\nMeet at the Union', 3, h.scope.captureActiveAccountRequest()]])

  h = await loadPlaza()
  await editWith(h, OWN.content, 'living-rides')
  assert.deepEqual([h.moderated, h.gated], [[], []])
  assert.equal(h.rpc[0][1].content_in, OWN.content)
  assert.deepEqual(h.plaza.posts.value[0].content_i18n, OWN.content_i18n, 'a change of the board dropped the translation')
  // Spaces around the stored text are no change of it either.
  h = await loadPlaza()
  await h.plaza.editTopic({ ...OWN, content: 'Meet at the library\n' }, { content: 'Meet at the library', category: 'living-rides' }, {
    source_lang: 'en', unanswered: [], accountToken: h.scope.captureActiveAccountRequest(), confirmSuspectedAd: async () => true,
  })
  assert.deepEqual([h.moderated, h.rpc[0][1].content_in], [[], 'Meet at the library\n'])
})

test('a text that reads as an advertisement is sent only when its author says so', async () => {
  for (const [answer, requests] of [[false, 0], [true, 1]]) {
    const h = await loadPlaza({ suspectedAd: true })
    const saving = editWith(h, 'Meet at the Union', null, { confirmSuspectedAd: async () => answer })
    if (answer) await saving
    else await assert.rejects(saving, { message: 'ad_declined' })
    assert.equal(h.rpc.length, requests)
  }
})

test('an account change before an edit is sent sends nothing, and the answer to one that was sent is not shown to the next account', async () => {
  for (const [options, state, requests] of [[{ switchAccountAfterModeration: true }, 'not_committed', 0], [{ switchAccountAfterInsert: true }, 'committed', 1]]) {
    const h = await loadPlaza(options)
    await assert.rejects(editWith(h, 'Meet at the Union'), error => error.mutationCommitState === state)
    assert.equal(h.rpc.length, requests)
    assert.equal(h.editedTopic.value, null)
  }
  // A change of the board alone waits for no check: whose it is has to be asked before it is sent.
  const h = await loadPlaza(), accountToken = h.scope.captureActiveAccountRequest()
  h.scope.transitionAccount('user-b')
  await assert.rejects(editWith(h, OWN.content, 'living-rides', { accountToken }), error => error.mutationCommitState === 'not_committed')
  assert.equal(h.rpc.length, 0)
})

test('an edit the server refuses changes nothing here, and an answer without the topic is unknown', async () => {
  for (const [editAnswer, state, kept] of [
    [{ data: null, error: { code: '42501', message: 'topic_not_editable' } }, 'not_committed', 0],
    [{ data: null, error: { code: '', message: 'TypeError: Failed to fetch' } }, 'unknown', 1],
    [{ data: null, error: null }, 'unknown', 1],
    [new Error('connection lost'), 'unknown', 1],
  ]) {
    const h = await loadPlaza({ editAnswer }), unanswered = []
    await assert.rejects(editWith(h, 'Meet at the Union', null, { unanswered }), error => error.mutationCommitState === state)
    assert.equal(unanswered.length, kept)
    assert.deepEqual(h.plaza.posts.value[0], OWN)
    assert.equal(h.editedTopic.value, null)
  }
})

test('a list that was asked for before an edit shows the topic as it was saved', async () => {
  const h = await loadPlaza()
  let answer
  h.stub.list = new Promise(resolve => { answer = resolve })
  const reading = h.plaza.fetchPosts({ reset: true })
  await editWith(h, 'Meet at the Union', 'living-rides')
  answer({ data: [{ ...OWN }, { ...OWN, id: 'post-2' }], error: null })
  await reading
  const values = { content: 'Meet at the Union', category: 'living-rides', source_lang: 'en', edited_at: EDITED_AT }
  assert.deepEqual(h.plaza.posts.value.map(({ liked_by_me, ...row }) => row), [{ ...OWN, ...values, content_i18n: null }, { ...OWN, id: 'post-2' }])
  // A list asked for after the edit is shown as it was read: the topic may have been edited elsewhere since.
  h.stub.list = { data: [{ ...OWN, content: 'From another tab' }], error: null }
  await h.plaza.fetchPosts({ reset: true })
  assert.deepEqual(h.plaza.posts.value.map(row => row.content), ['From another tab'])
})

test('two topics saved while one list is on its way are both in it as they were saved', async () => {
  const h = await loadPlaza()
  const other = { ...OWN, id: 'post-2', title: 'Rides', content: 'To Chicago on Friday', content_i18n: { zh: 'On Friday' } }
  const save = (topic, content, category) => h.plaza.editTopic(topic, { content, category }, {
    source_lang: 'en', unanswered: [], accountToken: h.scope.captureActiveAccountRequest(), confirmSuspectedAd: async () => true,
  })
  let answer
  h.stub.list = new Promise(resolve => { answer = resolve })
  const reading = h.plaza.fetchPosts({ reset: true })
  await save(OWN, 'Meet at the Union', 'living-rides')
  await save(other, 'To Chicago on Saturday', null)
  answer({ data: [{ ...OWN }, { ...other }], error: null })
  await reading
  assert.deepEqual(h.plaza.posts.value.map(row => [row.content, row.category, row.content_i18n, row.edited_at]), [
    ['Meet at the Union', 'living-rides', null, EDITED_AT],
    ['To Chicago on Saturday', 'campus-life', null, EDITED_AT],
  ])
})

// A page's own script as it ships. What it imports is handed in; whatever a test does not name answers
// anything and does nothing.
const nothing = new Proxy(function () {}, {
  get: (_, key) => (key === Symbol.toPrimitive ? () => '' : /^(?:then|__v_)/.test(String(key)) ? undefined : nothing), apply: () => nothing,
})
const { ref, shallowRef, computed, watch, nextTick } = Vue
function runPage(path, given, names) {
  const script = parse(source(path)).descriptor.scriptSetup.content.replace(/^import[\s\S]*?from ['"][^'"]+['"]\n/gm, '')
  const js = ts.transpileModule(script, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 } }).outputText
  const scope = new Proxy({}, {
    has: (_, key) => typeof key === 'string' && !(key in globalThis),
    get: (_, key) => (key === Symbol.unscopables ? undefined : { ref, shallowRef, computed, watch, nextTick, ...given }[key] ?? nothing),
  })
  return new Function('scope', `with (scope) {\n${js}\nreturn { ${names} }\n}`)(scope)
}
const settled = () => new Promise(resolve => setImmediate(resolve))
// Reads that a test answers itself, in the order it chooses.
function answeredByHand() {
  const asked = []
  return { asked, read: (...args) => new Promise((resolve, reject) => { asked.push({ args, answer: resolve, fail: reject }) }) }
}
const SAVED = { id: 'post-1', content: 'Meet at the Union', category: 'living-rides', source_lang: 'en', edited_at: EDITED_AT }

test('an edited topic leaves the list of its old board, and the home is read once more', async () => {
  const h = await loadPlaza()
  let homeReads = 0
  const editedTopic = Vue.shallowRef(null)
  const page = runPage('pages/plaza/index.vue', {
    usePlaza: () => ({ ...h.plaza }), editedTopic,
    computed: read => ({ get value() { return read() } }),
    useCommunityHome: () => ({ homeData: Vue.ref({}), homeFailed: Vue.ref(false), loadHome: async () => { homeReads += 1 }, clearHome() {} }),
    communityNavigation: { pendingBoard: null, pendingView: null, pendingSearch: null },
    onShow: shown => { h.show = shown },
  }, 'visiblePosts, selectedCategory, view, showHome')
  const listed = () => page.visiblePosts.value.map(row => row.id)
  h.plaza.posts.value = [{ ...OWN }, { ...OWN, id: 'post-2' }]
  page.view.value = 'board'
  page.selectedCategory.value = 'campus-life'
  assert.deepEqual(listed(), ['post-1', 'post-2'])

  await h.plaza.editTopic(OWN, { content: 'Meet at the Union', category: 'living-rides' }, {
    source_lang: 'en', unanswered: [], accountToken: h.scope.captureActiveAccountRequest(), confirmSuspectedAd: async () => true,
  })
  editedTopic.value = h.editedTopic.value
  await settled()
  assert.deepEqual(listed(), ['post-2'])
  page.selectedCategory.value = 'living-rides'
  assert.deepEqual(listed(), ['post-1'])
  assert.equal(homeReads, 0, 'the home was read while a board is shown')

  // The home is read when it is shown again, and only once.
  page.showHome()
  assert.equal(homeReads, 1)
  h.show()
  assert.equal(homeReads, 1)
  // An edit that is told while the home is on screen has it read at once.
  editedTopic.value = { ...SAVED }
  await settled()
  assert.equal(homeReads, 2)
  h.show()
  assert.equal(homeReads, 2)
})

test('the seller page shows an edited topic, also when an older reading of its list answers later', async () => {
  const { applyTopicEdit } = await loadPlaza()
  const seller = async () => {
    const list = answeredByHand(), editedTopic = Vue.shallowRef(null)
    const page = runPage('pages/seller/index.vue', {
      editedTopic, applyTopicEdit, usePlaza: () => ({ fetchUserPosts: list.read }), useAuth: () => ({ currentUser: Vue.ref({ id: 'user-a' }) }),
      captureAccountRequest: () => 'user-a', isAccountRequestCurrent: () => true,
    }, 'sellerId, userPosts, postsLoading, switchTab')
    page.sellerId.value = 'user-a'
    const edit = async () => { editedTopic.value = { ...SAVED }; await settled() }
    return { ...page, asked: list.asked, edit, texts: () => page.userPosts.value.map(row => row.content) }
  }
  const old = () => [{ ...OWN }, { ...OWN, id: 'post-2', content: 'Another topic' }]

  // The list was asked for twice. The second answer is shown, the topic is edited, then the first one comes.
  let page = await seller()
  page.switchTab('posts'); page.switchTab('items'); page.switchTab('posts')
  assert.equal(page.asked.length, 2)
  page.asked[1].answer(old())
  await settled()
  assert.deepEqual(page.texts(), ['Meet at the library', 'Another topic'])
  await page.edit()
  assert.deepEqual(page.texts(), ['Meet at the Union', 'Another topic'])
  assert.equal(page.userPosts.value[0].content_i18n, null)
  page.asked[0].answer(old())
  await settled()
  assert.deepEqual(page.texts(), ['Meet at the Union', 'Another topic'])
  assert.equal(page.asked.length, 2, 'a list that is read already was read again')

  // The only reading is still under way: its answer may be older than the edit, so the list is asked for again.
  page = await seller()
  page.switchTab('posts')
  await page.edit()
  assert.equal(page.asked.length, 2)
  page.asked[0].answer(old())
  await settled()
  assert.deepEqual(page.texts(), [])
  assert.equal(page.postsLoading.value, true)
  page.asked[1].answer([{ ...OWN, ...SAVED, content_i18n: null }])
  await settled()
  assert.deepEqual(page.texts(), ['Meet at the Union'])
  assert.equal(page.postsLoading.value, false)

  // A list nobody has opened is not read for an edit.
  page = await seller()
  await page.edit()
  assert.equal(page.asked.length, 0)
})

test('an event shows the edited text of its discussion, also when an older reading of it answers later', async () => {
  const detail = answeredByHand(), editedTopic = Vue.shallowRef(null)
  let open
  const page = runPage('pages/event/detail/index.vue', {
    editedTopic, onLoad: opened => { open = opened },
    useCommunityEvents: () => ({
      findEvent: async () => ({ id: 'event-1', source_type: 'member', summary: null, summary_en: null, discussion_post_id: 'post-1' }),
      memberEventDescription: detail.read,
    }),
    useI18n: () => ({ t: key => key, tc: key => key, lang: Vue.ref('en'), localize: (translations, text) => translations?.en ?? text }),
  }, 'summary')
  open({ id: 'event-1' })
  await settled()
  assert.deepEqual(detail.asked[0].args, ['post-1'])
  editedTopic.value = { ...SAVED, id: 'post-2', content: 'Another topic' }
  await settled()
  assert.equal(page.summary.value, '')
  editedTopic.value = { ...SAVED }
  await settled()
  assert.equal(page.summary.value, 'Meet at the Union')
  detail.asked[0].answer({ content: OWN.content, content_i18n: { en: 'The old translation' } })
  await settled()
  assert.equal(page.summary.value, 'Meet at the Union')

  // A translation that is shown stays while its text does, and goes with it.
  open({ id: 'event-1' })
  await settled()
  detail.asked[1].answer({ content: OWN.content, content_i18n: { en: 'The translation' } })
  await settled()
  editedTopic.value = { ...SAVED, content: OWN.content }
  await settled()
  assert.equal(page.summary.value, 'The translation')
  editedTopic.value = { ...SAVED }
  await settled()
  assert.equal(page.summary.value, 'Meet at the Union')
})

test('an edit left unsent does not come back to an account that has been restricted since', () => {
  const left = new Map(), currentUser = Vue.ref({ id: 'user-a', restricted: false })
  const page = runPage('pages/post/index.vue', {
    useAuth: () => ({ currentUser }), stopIfRestricted: () => false, isSuspensionActive: account => !!account.restricted,
    resolveHtmlElement: () => null,
    leaveForm: (_, id, form) => left.set(id, form),
    takeLeftForm: (_, id) => { const form = left.get(id); left.delete(id); return form },
  }, 'post, edit, openEditor, typeText, keepEditor, dropEditor, reopenEditor')
  const leaveOne = () => {
    page.post.value = { ...OWN }
    page.openEditor()
    page.typeText('Not sent yet')
    page.keepEditor()
    page.dropEditor()
  }
  leaveOne()
  page.reopenEditor({ ...OWN })
  assert.equal(page.edit.value?.text, 'Not sent yet')

  page.dropEditor()
  leaveOne()
  currentUser.value = { id: 'user-a', restricted: true }
  page.reopenEditor({ ...OWN })
  assert.equal(page.edit.value, null)
  // It is dropped, not put off.
  currentUser.value = { id: 'user-a', restricted: false }
  page.reopenEditor({ ...OWN })
  assert.equal(page.edit.value, null)
})

// The page of a topic, read for its author. `told` is what the page passes on: to the browsing history, and to the
// events the board of a topic can make it part of.
async function topicPage(given) {
  const { applyTopicEdit, storesTopicEdit } = await loadPlaza()
  const told = []
  const page = runPage('pages/post/index.vue', {
    useAuth: () => ({ currentUser: Vue.ref({ id: 'user-a' }), awaitAuthReady: async () => {} }),
    captureAccountRequest: userId => ({ userId }), isAccountRequestCurrent: () => true, isSuspensionActive: () => false,
    stopIfRestricted: () => false, takeLeftForm: () => undefined, readKept: () => undefined, resolveHtmlElement: () => null,
    hasVisibleText: text => !!text.trim(), friendlyErrorMessage: error => error.message, applyTopicEdit, storesTopicEdit,
    useHistory: () => ({ addPostToHistory: topic => { told.push(topic.content) } }),
    useCommunityEvents: () => ({ findTopicEvent: async id => { told.push(`event of ${id}`); return null } }),
    useI18n: () => ({ t: key => key, tc: key => key, lang: Vue.ref('en'), localize: (_, text) => text }),
    ...given,
    usePlaza: () => ({ posts: Vue.ref([]), fetchPost: async () => ({ ...OWN }), fetchComments: async () => [], ...given.plaza }),
  }, 'post, postId, edit, editError, attachPendingIds, loadPostForCurrentAccount, openEditor, typeText, chooseBoard, saveEdit, onRetryAttach')
  page.postId.value = OWN.id
  await page.loadPostForCurrentAccount()
  return { ...page, told }
}

test('a save reaches the browsing history, and a topic that moves is looked for among the events', async () => {
  for (const [category, told] of [['campus-life', ['Meet at the Union']], ['events-social', ['Meet at the Union', 'event of post-1']]]) {
    const page = await topicPage({ plaza: { editTopic: async () => ({ ...SAVED, category }) } })
    assert.deepEqual(page.told, [OWN.content])
    page.openEditor()
    page.typeText('Meet at the Union')
    if (category !== OWN.category) page.chooseBoard(category)
    await page.saveEdit()
    assert.equal(page.edit.value, null)
    assert.deepEqual(page.told.slice(1), told)
  }
})

test('after a refused edit the editor says what the author can do next', async () => {
  const conflict = Object.assign(new Error('topic_edit_conflict'), { code: 'P0001' })
  const fixed = Object.assign(new Error('topic_board_fixed'), { code: '23514' })
  const failed = new Error('Failed to fetch')
  for (const [refusal, read, said, shown] of [
    // A newer text comes with its own translation.
    [conflict, { ...SAVED, title: OWN.title, category: OWN.category, content_i18n: { zh: 'At the Union' } }, 'topic_edit_conflict', 'Meet at the Union'],
    // The next press would be refused like this one: there is nothing newer to put the text on.
    [conflict, failed, 'Failed to fetch', OWN.content],
    [conflict, null, 'topic_not_editable', OWN.content],
    [fixed, null, 'topic_not_editable', OWN.content],
    // The board shown is the stored one as far as this page knows, and the text can be saved.
    [fixed, failed, 'topic_board_fixed', OWN.content],
  ]) {
    let reads = 0
    const page = await topicPage({ plaza: {
      editTopic: async () => { throw refusal },
      fetchPost: async () => { reads += 1; if (reads === 1) return { ...OWN }; if (read === failed) throw failed; return read },
    } })
    page.openEditor()
    page.typeText('My version')
    page.chooseBoard('living-rides')
    await page.saveEdit()
    assert.equal(page.editError.value, said)
    assert.equal(page.edit.value.text, 'My version')
    assert.equal(page.edit.value.category, refusal === fixed ? OWN.category : 'living-rides')
    assert.equal(page.post.value.content, shown)
    assert.deepEqual(page.post.value.content_i18n, read?.content_i18n ?? OWN.content_i18n)
  }
})

test('linking listings again while a topic is edited takes no newer text past the editor', async () => {
  let reads = 0
  const newer = { ...OWN, content: 'From another tab', edited_at: EDITED_AT, post_items: [{ item: { id: 'item-1' } }] }
  const page = await topicPage({ plaza: {
    fetchPost: async () => { reads += 1; return reads === 1 ? { ...OWN } : { ...newer } },
    retryAttachPostItems: async () => ({ linked: ['item-1'], pending: [], unavailable: [], capped: [] }),
  } })
  page.openEditor()
  page.typeText('My version')
  page.attachPendingIds.value = ['item-1']
  await page.onRetryAttach()
  assert.deepEqual(page.post.value.post_items, newer.post_items)
  // A save still says which text it was written over, so the other edit is not replaced without a word.
  assert.deepEqual([page.post.value.content, page.post.value.edited_at], [OWN.content, OWN.edited_at])
})
