import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import ts from 'typescript'
import { moduleUrl, postgrestDouble } from './postgrest-double.mjs'

/*
 * D-69 U4: deleting your own post also removes its photos.
 *
 * usePlaza's deletePost sent DELETE by id alone and stopped there. The photos stayed in the
 * public bucket and kept counting against what one member may store, and a DELETE that removed
 * no row was shown as a success. The real deletePost runs here against a PostgREST double, with
 * the real removeOwnedItemImages of useItems behind it, so what is asserted is the request that
 * reaches Storage.
 */
const require = createRequire(import.meta.url)
const Vue = require('vue')
const source = path => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8')
const compile = input => ts.transpileModule(input, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 },
}).outputText
const load = path => import(moduleUrl(compile(source(path))))
const { ownedItemImagePaths } = await load('utils/itemStorage.ts')
const { mutationCommitState, mutationOutcomeError } = await load('api/mutationCommit.ts')

const ORIGIN = 'https://storage.invalid'
const MEMBER = 'member-a'
const NEXT_MEMBER = 'member-b'
const POST = 'post-1'
const photo = name => `${ORIGIN}/storage/v1/object/public/item-images/items/${MEMBER}/${name}`
const PHOTOS = [photo('one.jpg'), photo('two.jpg')]
const deleted = { data: { id: POST, images: PHOTOS }, error: null }

// The cleanup deleteItem already uses, cut from useItems.ts by name and run as written.
function ownedImageCleanup(scope) {
  const items = source('composables/useItems.ts')
  const start = items.indexOf('  async function removeOwnedItemImages(')
  const end = items.indexOf('\n  async function deleteItem(', start)
  assert.ok(start >= 0 && end > start, 'useItems.ts: missing removeOwnedItemImages')
  const body = compile(items.slice(start, end).replaceAll('import.meta.env', 'env'))
  return new Function(...Object.keys(scope), `${body}\nreturn removeOwnedItemImages`)(...Object.values(scope))
}

function fixture() {
  const db = postgrestDouble()
  // `current` is whether the member who started the delete is still the one signed in.
  const h = { db, current: true, session: MEMBER, removals: [], reported: [], removal: { error: null } }
  db.supabase.auth = { getSession: async () => ({ data: { session: { user: { id: h.session } } } }) }
  db.supabase.storage = {
    from: bucket => ({ remove: async paths => { h.removals.push({ bucket, paths }); return h.removal } }),
  }
  const token = { userId: MEMBER }
  const account = {
    captureAccountRequest: () => token,
    isAccountRequestCurrent: candidate => candidate === token && h.current,
    getActiveAccountId: () => h.session,
  }
  const captureException = (_error, context) => { h.reported.push(context?.tags?.source) }
  const removeOwnedItemImages = ownedImageCleanup({
    supabase: db.supabase, env: { VITE_SUPABASE_URL: ORIGIN }, ownedItemImagePaths, captureException,
    getActiveAccountId: account.getActiveAccountId,
  })
  // The real usePlaza, the way community-reply-delete-reread.test.mjs runs it: what it imports is handed in.
  const mocks = {
    ref: Vue.ref, shallowRef: Vue.shallowRef, useSupabase: () => ({ supabase: db.supabase }),
    useAuth: () => ({ currentUser: Vue.ref({ id: MEMBER }) }),
    useI18n: () => ({ t: key => key, lang: Vue.ref('en') }),
    onAccountTransition: () => {}, useItems: () => ({ removeOwnedItemImages }),
    captureException, mutationOutcomeError, ...account,
  }
  const input = source('composables/usePlaza.ts').replace(/^import[\s\S]*?from ['"][^'"]+['"]\n/gm, '')
  h.plaza = new Function(...Object.keys(mocks),
    `${compile(input).replace(/\bexport /g, '')}; return usePlaza()`)(...Object.values(mocks))
  h.plaza.posts.value = [
    { id: POST, user_id: MEMBER, images: PHOTOS },
    { id: 'post-2', user_id: NEXT_MEMBER, images: [] },
  ]
  h.listed = () => h.plaza.posts.value.map(post => post.id)
  return h
}

test('deleting your own post asks Storage to remove both of its photos', async () => {
  const h = fixture()
  h.db.reset({ posts: [deleted] })
  await h.plaza.deletePost(POST)
  assert.deepEqual(h.removals, [{ bucket: 'item-images', paths: [`items/${MEMBER}/one.jpg`, `items/${MEMBER}/two.jpg`] }])
  // One statement removes the row and answers with the photos of the version it removed, and it
  // names the owner: a second read could return photos that were replaced in between.
  const [statement, ...others] = h.db.calls
  assert.deepEqual(others, [], 'the photos come back from the DELETE itself')
  assert.equal(statement.table, 'posts')
  assert.deepEqual(statement.steps.filter(([step]) => step === 'delete' || step === 'eq'),
    [['delete'], ['eq', 'id', POST], ['eq', 'user_id', MEMBER]])
  assert.deepEqual(h.listed(), ['post-2'])
  assert.deepEqual(h.reported, [])
})

test('a photo cleanup that fails is reported, and the post is deleted all the same', async () => {
  const h = fixture()
  h.removal = { error: new Error('storage unavailable') }
  h.db.reset({ posts: [deleted] })
  await h.plaza.deletePost(POST)
  assert.equal(h.removals.length, 1, 'the cleanup was attempted')
  assert.deepEqual(h.listed(), ['post-2'])
  assert.deepEqual(h.reported, ['plaza.delete_cleanup', 'plaza.delete_image_cleanup'])
})

test('a delete that removes no row is an error, and the post stays in the list', async () => {
  const h = fixture()
  h.db.reset({ posts: [{ data: null, error: null }] })
  await assert.rejects(h.plaza.deletePost(POST))
  assert.deepEqual(h.listed(), [POST, 'post-2'])
  assert.deepEqual(h.removals, [])
})

test('a delete the server refuses is still an error, and the post stays in the list (control)', async () => {
  const h = fixture()
  const refusal = { code: '42501', message: 'permission denied for table posts' }
  h.db.reset({ posts: [{ data: null, error: refusal }] })
  await assert.rejects(h.plaza.deletePost(POST), error => error === refusal)
  assert.deepEqual(h.listed(), [POST, 'post-2'])
  assert.deepEqual(h.removals, [])
})

test('nothing is sent when the account has already changed', async () => {
  const h = fixture()
  h.current = false
  await assert.rejects(h.plaza.deletePost(POST), error => mutationCommitState(error) === 'not_committed')
  assert.deepEqual(h.db.calls, [])
  assert.deepEqual(h.listed(), [POST, 'post-2'])
})

test('a delete answered after the account changed leaves the next account alone', async () => {
  const h = fixture()
  // The account changes while the DELETE is on its way back; the session is the next member's by then.
  const late = { then: resolve => { h.current = false; h.session = NEXT_MEMBER; resolve(deleted) } }
  h.db.reset({ posts: [late] })
  await assert.rejects(h.plaza.deletePost(POST), error => mutationCommitState(error) === 'committed')
  assert.deepEqual(h.listed(), [POST, 'post-2'], 'the list is the next account\'s to fill')
  assert.deepEqual(h.removals, [], 'nothing is removed under the next member\'s session')
})
