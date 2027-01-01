import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'

const source = path => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8')
const compile = input => `data:text/javascript;base64,${Buffer.from(ts.transpileModule(input, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 },
}).outputText).toString('base64')}`
const POST = '33333333-3333-4333-8333-333333333333'
const topic = { postId: POST, title: 'Study group', category: 'campus-life' }
let sequence = 0

async function fixture({ writeError, readError, commitBeforeError = false, localDuplicate = false, switchOnRead = false } = {}) {
  const scopeUrl = compile(`${source('composables/accountScope.ts')}\n// ${++sequence}`)
  const scope = await import(scopeUrl)
  scope.transitionAccount('user-a')
  const rows = new Map(), reads = [], writes = [], edits = []
  const state = {
    user: { value: { id: 'user-a' } }, rows, reads, writes, edits, readError, localDuplicate, loseEdits: 0, holdEdit: null, holdRead: null,
    supabase: {
      // edit_my_topic as the database answers it (scripts/community-topic-edit.test.mjs runs the function itself):
      // what is stored already is returned, an edit that came first refuses, and a lost answer leaves what it stored.
      async rpc(name, args) {
        assert.equal(name, 'edit_my_topic')
        edits.push({ content: args.content_in, category: args.category_in, edited_at: args.edited_at_in })
        const row = rows.get(args.post_id_in)
        const board = args.category_in ?? row.category
        if (row.content !== args.content_in || row.category !== board) {
          if (row.edited_at !== args.edited_at_in) return { data: null, error: { code: 'P0001', message: 'topic_edit_conflict' } }
          rows.set(row.id, { ...row, content: args.content_in, category: board, source_lang: args.source_lang_in, edited_at: `edit-${edits.length}` })
        }
        if (state.loseEdits > 0) {
          state.loseEdits -= 1
          return { data: null, error: { code: '', message: 'TypeError: Failed to fetch' } }
        }
        if (state.holdEdit) await state.holdEdit
        const { content, category, source_lang, edited_at } = rows.get(row.id)
        return { data: { content, category, source_lang, edited_at }, error: null }
      },
      from(table) {
        let payload
        const filters = []
        const chain = {
          insert(value) { payload = value; writes.push({ table, value }); return chain },
          select(fields) { chain.fields = fields; return chain },
          eq(key, value) { filters.push([key, value]); return chain },
          order() { return chain },
          async single() {
            assert.equal(table, 'posts')
            const row = { ...payload, images: payload.images || [], post_items: [] }
            if (commitBeforeError || !writeError) rows.set(row.id, row)
            if (writeError instanceof Error) throw writeError
            return { data: writeError ? null : row, error: writeError || null }
          },
          async maybeSingle() {
            reads.push({ table, filters, fields: chain.fields })
            if (switchOnRead) scope.transitionAccount('user-b')
            const error = state.readError
            if (error) return { data: null, error }
            const found = [...rows.values()].find(row => filters.every(([key, value]) => row[key] === value)) || null
            // Read as it was when it was asked for, however late the answer comes.
            if (state.holdRead && table === 'posts') await state.holdRead
            return { data: found && { ...found }, error: null }
          },
          then(resolve, reject) { return Promise.resolve({ data: [], error: null }).then(resolve, reject) },
        }
        return chain
      },
    },
  }
  globalThis.__postIdempotency = state
  const mocks = {
    vue: 'export const ref=value=>({value}),shallowRef=ref',
    './useSupabase': 'export const useSupabase=()=>({supabase:globalThis.__postIdempotency.supabase})',
    './useAuth': 'export const useAuth=()=>({currentUser:globalThis.__postIdempotency.user})',
    // D-69: deletePost removes a post's photos through useItems(); nothing here deletes a post.
    './useItems': 'export const useItems=()=>({})',
    './useModeration': 'export const useModeration=()=>({blockedIds:{value:new Set()},ensureLoaded:async()=>({ok:true})})',
    // D-49 write backstop; these tests exercise unrestricted accounts.
    './useRestriction': 'export const assertWritesAllowed=()=>{}',
    './useI18n': "export const useI18n=()=>({t:k=>k,lang:{value:'en'}})",
    '../utils': 'export const expandSearch=x=>[x],friendlyErrorMessage=e=>String(e)',
    '../utils/contentSafety': `export const checkContent=()=>({ok:true}),clearLocalDuplicate=()=>{},
      isLocalDuplicate=()=>globalThis.__postIdempotency.localDuplicate,remoteModerate=async()=>({flagged:false,categories:[]})`,
    './useWechatSecCheck': 'export const mpTextGate=async()=>{}',
    '../utils/sentry': 'export const addBreadcrumb=()=>{},captureException=()=>{}',
    // D-74: the file of the search, which the web page loads with the first one. Nothing here depends on it.
    '../search/load': 'export const loadSearch = async () => null',
    '../utils/publicResource': 'export const assertI18nWrite=()=>{},assertPublicMediaWrite=()=>{},sanitizeItemResources=x=>x,sanitizePostResources=x=>x',
  }
  let input = source('composables/usePlaza.ts')
    .replace("'./accountScope'", `'${scopeUrl}'`)
    .replace("'../utils/communityPost'", `'${compile(source('utils/communityPost.ts'))}'`)
    .replace("'../utils/region'", `'${compile(source('utils/region.ts'))}'`)
    .replace("'../api/mutationCommit'", `'${compile(source('api/mutationCommit.ts'))}'`)
  for (const [specifier, mock] of Object.entries(mocks)) input = input.replace(`'${specifier}'`, `'${compile(mock)}'`)
  const module = await import(`${compile(input)}#${sequence}`)
  return { ...state, state, scope, ...module, plaza: module.usePlaza() }
}

// The editor restores a stored draft; what it then passes as retryCreate is what createPost decides by.
async function restoredRetryCreate(draft) {
  const script = source('pages/plaza/index.vue').match(/<script setup lang="ts">([\s\S]*?)<\/script>/)[1]
  const ast = ts.createSourceFile('plaza.ts', script, ts.ScriptTarget.Latest, true)
  const open = ast.statements.find(node => ts.isFunctionDeclaration(node) && node.name?.text === 'openComposer')
  const token = { userId: 'user-a', generation: 1 }
  const scope = {
    awaitAuthReady: async () => {}, requireAuth: () => true, currentUser: { value: { id: 'user-a' } },
    isSuspensionActive: () => false, composerDialogOpener: null, activeElement: () => null,
    composerSessionId: 0, composerAccountToken: null, captureAccountRequest: () => token, isAccountRequestCurrent: () => true,
    createClientMessageId: () => 'new-post', composerRetryCreate: false, selectedCategory: { value: null },
    POST_CATEGORIES: ['campus-life'], nextTick: () => {}, t: key => key,
    readAccountPrivateStorage: () => ({ value: draft }), COMPOSER_DRAFT_KEY: 'plaza_composer_draft_v1',
  }
  for (const name of ['composerPostId', 'outcomeUncertain', 'publicationMissing', 'draftRestored', 'composerMode',
    'composerTitle', 'composerCategory', 'composerErrors', 'composerText', 'composerImages', 'composerAttachedItems',
    'showAttachSheet', 'composerFocused', 'showComposer']) scope[name] = { value: null }
  const body = ts.transpileModule(open.getText(ast), { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText
  const runtime = new Function(...Object.keys(scope), `${body}\nreturn { openComposer, retryCreate: () => composerRetryCreate }`)(...Object.values(scope))
  await runtime.openComposer()
  assert.equal(scope.composerPostId.value, draft.postId)
  return runtime.retryCreate()
}

test('response lost after INSERT retries the same post id and leaves exactly one row', async () => {
  const h = await fixture({ writeError: new Error('response lost'), readError: new Error('offline'), commitBeforeError: true })
  await assert.rejects(h.plaza.createPost('Body', [], [], topic), error => error.mutationCommitState === 'unknown')
  assert.equal(h.rows.size, 1)
  h.state.readError = null
  h.state.localDuplicate = true
  assert.deepEqual(await h.plaza.createPost('Body', [], [], { ...topic, retryCreate: true }), { id: POST, partial: false })
  assert.equal(h.rows.size, 1)
  assert.equal(h.writes.length, 1)
  assert.equal(h.writes[0].value.id, POST)
  assert.deepEqual(h.reads.at(-1).filters, [['id', POST], ['user_id', 'user-a']])
  assert.match(h.reads.at(-1).fields, /title, category/)
})

for (const error of [{ code: '23505', message: 'duplicate key' }, { code: 'P0001', message: 'duplicate_post' }]) {
  test(`${error.code} ${error.message} recovers the same owner and id`, async () => {
    const h = await fixture({ writeError: error, commitBeforeError: true })
    assert.deepEqual(await h.plaza.createPost('Body', [], [], topic), { id: POST, partial: false })
    assert.equal(h.rows.size, 1)
    assert.equal(h.reads.length, 1)
  })
}

test('retry reads before edited-field validation and duplicate checks and deduplicates the feed', async () => {
  const h = await fixture({ localDuplicate: true })
  h.rows.set(POST, { id: POST, user_id: 'user-a', title: 'Original', content: 'Body', images: [], post_items: [] })
  for (let i = 0; i < 2; i++) {
    assert.deepEqual(await h.plaza.createPost('', [], [], { postId: POST, retryCreate: true, title: 'Incomplete' }), { id: POST, partial: false })
  }
  assert.equal(h.writes.length, 0)
  assert.equal(h.plaza.posts.value.length, 1)
})

test('a check never inserts; absent rows stay absent and read errors remain unknown', async () => {
  const h = await fixture()
  assert.equal(await h.plaza.recoverCreatedPost(POST), null)
  h.state.readError = { code: '503', message: 'offline' }
  await assert.rejects(h.plaza.recoverCreatedPost(POST), error => error.mutationCommitState === 'unknown')
  assert.equal(h.writes.length, 0)
  assert.equal(h.rows.size, 0)
})

test('an unknown write with an absent recovery row stays unknown', async () => {
  const h = await fixture({ writeError: new Error('timeout') })
  await assert.rejects(h.plaza.createPost('Body', [], [], topic), error => error.mutationCommitState === 'unknown')
  assert.equal(h.reads.length, 1)
  assert.equal(h.rows.size, 0)
})

test('a retry refused for the hourly limit is not submitted once the recovery read finds no such post', async () => {
  const h = await fixture({ writeError: { code: 'P0001', message: 'rate_limit_posts_hour' } })
  await assert.rejects(h.plaza.createPost('Body', [], [], { ...topic, retryCreate: true }),
    { mutationCommitState: 'not_committed', code: 'P0001', message: 'rate_limit_posts_hour' })
  assert.equal(h.reads.length, 2)
  assert.equal(h.writes.length, 1)
  assert.equal(h.rows.size, 0)
})

test('duplicate_post for a different post id remains a deterministic refusal', async () => {
  const h = await fixture({ writeError: { code: 'P0001', message: 'duplicate_post' } })
  const otherId = '44444444-4444-4444-8444-444444444444'
  h.rows.set(otherId, { id: otherId, user_id: 'user-a', content: 'Body', images: [], post_items: [] })
  await assert.rejects(h.plaza.createPost('Body', [], [], topic), error => error.mutationCommitState === 'not_committed')
  assert.equal(h.rows.size, 1)
  assert.equal(h.reads.length, 1)
  assert.equal(h.plaza.posts.value.length, 0)
})

test('recovery cannot return another owner or apply stale-account completion', async () => {
  let h = await fixture()
  h.rows.set(POST, { id: POST, user_id: 'user-b', images: [], post_items: [] })
  assert.equal(await h.plaza.recoverCreatedPost(POST), null)
  assert.equal(h.plaza.posts.value.length, 0)
  h = await fixture({ switchOnRead: true })
  h.rows.set(POST, { id: POST, user_id: 'user-a', images: [], post_items: [] })
  await assert.rejects(h.plaza.recoverCreatedPost(POST), error => error.mutationCommitState === 'unknown')
  assert.equal(h.plaza.posts.value.length, 0)
})

test('invalid client post ids are rejected before either a read or write', async () => {
  const h = await fixture()
  for (const postId of ['not-a-uuid', '33333333-3333-1333-8333-333333333333']) {
    await assert.rejects(h.plaza.createPost('Body', [], [], { ...topic, postId }), /Invalid post id/)
  }
  assert.equal(h.reads.length, 0)
  assert.equal(h.writes.length, 0)
})

test('recovered posts retain only missing item links for detail-page retry', async () => {
  const h = await fixture()
  h.rows.set(POST, { id: POST, user_id: 'user-a', images: [], post_items: [{ display_order: 0, item: { id: 'item-1' } }] })
  assert.deepEqual(await h.plaza.recoverCreatedPost(POST, ['item-1', 'item-2']), { id: POST, partial: 'items_failed', failedItemIds: ['item-2'] })
  assert.deepEqual(h.readPendingPostItems('user-a', POST), ['item-1', 'item-2'], 'keep original order for attachment retry')
  assert.equal(h.writes.length, 0)
})

test('account-owned composer drafts are erased on account switch and sign out', async () => {
  const privacy = await import(compile(`${source('api/accountLocalPrivacy.ts')}\n// idempotency draft`))
  const values = new Map()
  const storage = {
    getStorageSync: key => values.get(key),
    setStorageSync: (key, value) => values.set(key, value),
    removeStorageSync: key => values.delete(key),
  }
  const key = 'plaza_composer_draft_v1'
  privacy.reconcileAccountPrivateStorage('user-a', null, storage)
  assert.equal(privacy.writeAccountPrivateStorage(key, { postId: POST, outcomeUncertain: true }, storage), true)
  privacy.reconcileAccountPrivateStorage('user-b', 'user-a', storage)
  assert.equal(values.has(key), false)
  privacy.writeAccountPrivateStorage(key, { text: 'B draft' }, storage)
  privacy.reconcileAccountPrivateStorage(null, 'user-b', storage)
  assert.equal(values.has(key), false)
})

test('a first create whose id holds another topic of this account is not taken as posted', async () => {
  const h = await fixture({ writeError: { code: '23505', message: 'duplicate key' } })
  h.rows.set(POST, { id: POST, user_id: 'user-a', title: 'Other group', category: 'campus-life', content: 'Other body', images: [], post_items: [] })
  h.rememberPendingPostItems('user-a', POST, ['item-9'])
  await assert.rejects(h.plaza.createPost('Body', [], ['item-1'], topic),
    error => error.message === 'post_id_taken' && error.mutationCommitState === 'not_committed')
  assert.equal(h.reads.length, 1)
  assert.deepEqual(h.readPendingPostItems('user-a', POST), ['item-9'])
  // Only an id that was sent is decided by the id alone. A draft stored before its id was sent
  // (another tab may have used the id since) is compared again; one stored without the mark counts as sent.
  const draft = { postId: POST, mode: 'topic', title: 'Study group', category: 'campus-life', text: 'Body', itemIds: [], images: [], outcomeUncertain: false }
  await assert.rejects(h.plaza.createPost('Body', [], [], { ...topic, retryCreate: await restoredRetryCreate({ ...draft, submitted: false }) }),
    error => error.message === 'post_id_taken')
  for (const stored of [{ ...draft, submitted: true }, draft]) {
    assert.deepEqual(await h.plaza.createPost('Body', [], [], { ...topic, retryCreate: await restoredRetryCreate(stored) }), { id: POST, partial: false })
  }
})

test('a first create whose id holds the same topic is posted, spaces aside', async () => {
  const h = await fixture({ writeError: { code: '23505', message: 'duplicate key' } })
  h.rows.set(POST, { id: POST, user_id: 'user-a', title: ' Study group ', category: 'campus-life', content: 'Body ', images: [], post_items: [] })
  assert.deepEqual(await h.plaza.createPost(' Body', [], [], topic), { id: POST, partial: false })
  assert.equal(h.reads.length, 1)
})

// What a topic's author has open: the stored topic as the page read it, and what the editor has sent without an answer.
const STORED = { id: POST, user_id: 'user-a', title: 'Study group', category: 'campus-life', content: 'Text A', source_lang: 'en',
  content_i18n: { zh: 'A' }, edited_at: null, status: 'active', images: [], post_items: [] }
async function editing(options) {
  const h = await fixture(options)
  h.rows.set(POST, { ...STORED })
  h.plaza.posts.value = [{ ...STORED }]
  const unanswered = []
  const accountToken = h.scope.captureActiveAccountRequest()
  const save = (content, category = null) => h.plaza.editTopic({ ...STORED }, { content, category }, {
    source_lang: 'en', unanswered, accountToken, confirmSuspectedAd: async () => true,
  })
  return Object.assign(h, {
    unanswered, save, stored: () => h.rows.get(POST),
    giveUp: () => h.plaza.settleTopicEdit({ ...STORED }, unanswered, accountToken),
    async loseAnswer(content, category) {
      h.state.loseEdits = 1
      await assert.rejects(save(content, category), error => error.mutationCommitState === 'unknown')
      assert.equal(unanswered.length, 1)
    },
  })
}
const EDITED = content => ({ content, category: 'campus-life', source_lang: 'en' })

test('an edit whose answer was lost is stored once, and a second press with the same text gets it back', async () => {
  const h = await editing()
  await h.loseAnswer('Text B')
  assert.equal(h.stored().content, 'Text B')
  assert.deepEqual(await h.save('Text B'), { ...EDITED('Text B'), edited_at: 'edit-1' })
  assert.equal(h.stored().edited_at, 'edit-1', 'the second press wrote the topic again')
  assert.deepEqual(h.unanswered, [])
  assert.equal(h.plaza.posts.value[0].content, 'Text B')
})

test('a second press with another text does not take its own first save for someone else\'s edit', async () => {
  const h = await editing()
  await h.loseAnswer('Text B', 'living-rides')
  assert.equal((await h.save('Text C', 'living-rides')).content, 'Text C')
  assert.deepEqual(h.edits.map(sent => [sent.content, sent.edited_at]), [['Text B', null], ['Text C', null], ['Text C', 'edit-1']])
  assert.deepEqual([h.stored().content, h.stored().category], ['Text C', 'living-rides'])
  assert.deepEqual(h.unanswered, [])
})

test('the first text saved again after a lost answer is stored over the second', async () => {
  const h = await editing()
  await h.loseAnswer('Text B')
  assert.equal((await h.save('Text A')).content, 'Text A')
  assert.equal(h.stored().content, 'Text A')
})

test('an edit made elsewhere is still reported after a lost answer, and so is a second one', async () => {
  const h = await editing()
  await h.loseAnswer('Text B')
  h.rows.set(POST, { ...h.stored(), content: 'From another tab', edited_at: 'elsewhere' })
  await assert.rejects(h.save('Text C'), { mutationCommitState: 'not_committed', message: 'topic_edit_conflict' })
  assert.equal(h.stored().content, 'From another tab')
  assert.deepEqual(h.unanswered, [{ content: 'Text B', category: null }], 'a refused save was kept as one without an answer')
  // The second try can meet another edit too. It is reported then, and not sent a third time.
  const again = await editing()
  await again.loseAnswer('Text B')
  const { rpc } = again.state.supabase
  again.state.supabase.rpc = (name, args) => {
    again.rows.set(POST, { ...again.stored(), edited_at: `saved again ${again.edits.length}` })
    return rpc(name, args)
  }
  await assert.rejects(again.save('Text C'), { message: 'topic_edit_conflict' })
  assert.equal(again.edits.length, 3)
  // Without a save of its own there is nothing to compare: the topic is not read for it.
  const other = await editing()
  other.rows.set(POST, { ...other.stored(), content: 'From another tab', edited_at: 'elsewhere' })
  await assert.rejects(other.save('Text C'), { message: 'topic_edit_conflict' })
  assert.equal(other.reads.length, 0)
})

test('an account change while the stored topic is read after a conflict sends nothing more', async () => {
  const h = await editing({ switchOnRead: true })
  await h.loseAnswer('Text B')
  await assert.rejects(h.save('Text C'), error => error.mutationCommitState === 'not_committed')
  assert.equal(h.edits.length, 2)
})

test('an edit given up without an answer is read once more: what it stored reaches the list and the open pages', async () => {
  const h = await editing()
  await h.loseAnswer('Text B', 'living-rides')
  assert.equal(h.plaza.posts.value[0].content, 'Text A')
  const expected = { ...EDITED('Text B'), category: 'living-rides', edited_at: 'edit-1' }
  assert.deepEqual(await h.giveUp(), expected)
  assert.deepEqual(h.editedTopic.value, { id: POST, ...expected })
  const { content, category, content_i18n, edited_at } = h.plaza.posts.value[0]
  assert.deepEqual({ content, category, content_i18n, edited_at }, { content: 'Text B', category: 'living-rides', content_i18n: null, edited_at: 'edit-1' })
  assert.equal(h.edits.length, 1, 'giving up sent the edit again')
  assert.match(h.reads.find(read => read.table === 'posts').fields, /, edited_at$/)
})

test('an edit given up stays as it was when it is not what is stored, or when that cannot be read', async () => {
  for (const change of [
    h => h.rows.set(POST, { ...STORED }),
    // The old text was sent again, without an answer either. That is what is stored, and what the page shows.
    h => { h.rows.set(POST, { ...STORED }); h.unanswered.push({ content: 'Text A', category: null }) },
    h => h.rows.set(POST, { ...h.stored(), content: 'From another tab', edited_at: 'elsewhere' }),
    h => h.rows.set(POST, { ...h.stored(), category: 'student-orgs' }),
    h => { h.state.readError = { code: '503', message: 'offline' } },
    h => h.rows.delete(POST),
  ]) {
    const h = await editing()
    await h.loseAnswer('Text B', 'living-rides')
    change(h)
    assert.equal(await h.giveUp(), null, String(change))
    assert.equal(h.editedTopic.value, null, String(change))
    assert.deepEqual(h.plaza.posts.value, [STORED], String(change))
  }
})

test('the reading of an edit given up is dropped when a later save was sent, or another account came', async () => {
  const saveC = h => h.plaza.editTopic({ ...h.stored() }, { content: 'Text C', category: null }, {
    source_lang: 'en', unanswered: [], accountToken: h.scope.captureActiveAccountRequest(), confirmSuspectedAd: async () => true,
  })
  for (const [name, before, meanwhile, shown] of [
    ['a later save', () => {}, saveC, 'Text C'],
    // It was sent before the topic was read, and answered while that answer was on its way.
    ['a save that was under way', async h => {
      const stored = h.stored()
      let answer
      h.state.holdEdit = new Promise(resolve => { answer = resolve })
      const saving = saveC(h)
      while (h.edits.length < 2) await new Promise(resolve => setImmediate(resolve))
      const saved = h.stored()
      h.rows.set(POST, stored)
      h.finishSave = () => { h.rows.set(POST, saved); answer(); return saving }
    }, h => h.finishSave(), 'Text C'],
    ['a later save that is still under way', () => {}, async h => {
      h.state.holdEdit = new Promise(() => {})
      void saveC(h)
      while (h.edits.length < 2) await new Promise(resolve => setImmediate(resolve))
    }, 'Text A'],
    ['another account', () => {}, async h => { h.scope.transitionAccount('user-b'); h.plaza.posts.value = [{ ...STORED }] }, 'Text A'],
  ]) {
    const h = await editing()
    await h.loseAnswer('Text B')
    await before(h)
    let answer
    h.state.holdRead = new Promise(resolve => { answer = resolve })
    const late = h.giveUp()
    await meanwhile(h)
    answer()
    assert.equal(await late, null, name)
    assert.equal(h.plaza.posts.value[0].content, shown, name)
    assert.equal(h.editedTopic.value?.content ?? 'Text A', shown, name)
  }
})

test('a topic that was asked for before an edit was stored is shown as it was saved', async () => {
  for (const [name, since] of [
    ['nothing else was saved', async () => {}],
    ['another topic was saved after it', async h => {
      const other = { ...STORED, id: '44444444-4444-4444-8444-444444444444' }
      h.rows.set(other.id, other)
      await h.plaza.editTopic({ ...other }, { content: 'Another text', category: null }, {
        source_lang: 'en', unanswered: [], accountToken: h.scope.captureActiveAccountRequest(), confirmSuspectedAd: async () => true,
      })
    }],
  ]) {
    const h = await editing()
    let answer
    h.state.holdRead = new Promise(resolve => { answer = resolve })
    const reading = h.plaza.fetchPost(POST)
    await h.save('Text B', 'living-rides')
    await since(h)
    answer()
    const { content, category, content_i18n, edited_at } = await reading
    assert.deepEqual([content, category, content_i18n, edited_at], ['Text B', 'living-rides', null, 'edit-1'], name)
  }
})
