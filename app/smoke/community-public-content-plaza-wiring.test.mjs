import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'

const source = path => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8')
const compile = input => `data:text/javascript;base64,${Buffer.from(ts.transpileModule(input, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 },
}).outputText).toString('base64')}`
const topicModule = compile(source('utils/communityPost.ts'))

let sequence = 0
async function loadPlaza({ postError = null, attachmentError = null, switchAccountAfterInsert = false, switchAccountAfterModeration = false } = {}) {
  const writes = [], cleared = [], moderated = [], query = [], rpc = []
  const scopeUrl = compile(`${source('composables/accountScope.ts')}\n// fixture ${++sequence}`)
  const scope = await import(scopeUrl)
  scope.transitionAccount('user-a')
  const stub = {
    writes, cleared, moderated,
    async moderationGate() { if (switchAccountAfterModeration) scope.transitionAccount('user-b') },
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
          then(resolve, reject) { return Promise.resolve({ data: [], error: table === 'post_items' ? attachmentError : null }).then(resolve, reject) },
        }
        return chain
      },
      async rpc(name, args) { rpc.push([name, args]); return { data: [], error: null } },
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
    '../utils/contentSafety': `export const checkContent=(text,options)=>{(globalThis.__communityTopicTest.checks ??= []).push({ text, options });return {ok:true}},
      clearLocalDuplicate=(token,kind,text)=>globalThis.__communityTopicTest.cleared.push(text),
      isLocalDuplicate=()=>false,
      remoteModerate=async(text)=>{globalThis.__communityTopicTest.moderated.push(text);return {flagged:false,categories:[]}}`,
    './useWechatSecCheck': 'export const mpTextGate=async()=>globalThis.__communityTopicTest.moderationGate()',
    '../utils/sentry': 'export const addBreadcrumb=()=>{}, captureException=()=>{}',
    // D-74: the file of the search, which the web page loads with the first one. Nothing here depends on it.
    '../search/load': 'export const loadSearch = async () => null',
    '../utils/publicResource': 'export const assertI18nWrite=()=>{}, assertPublicMediaWrite=()=>{}, sanitizeItemResources=x=>x, sanitizePostResources=x=>x',
  }
  let input = source('composables/usePlaza.ts')
    .replace("'./accountScope'", `'${scopeUrl}'`)
    .replace("'../utils/communityPost'", `'${topicModule}'`)
    .replace("'../utils/region'", `'${compile(source('utils/region.ts'))}'`)
    .replace("'../api/mutationCommit'", `'${compile(source('api/mutationCommit.ts'))}'`)
  for (const [specifier, code] of Object.entries(mocks)) input = input.replace(`'${specifier}'`, `'${compile(code)}'`)
  const { usePlaza } = await import(`${compile(input)}#${sequence}`)
  return { plaza: usePlaza(), writes, cleared, moderated, query, rpc }
}

test('usePlaza asks for both checks on a topic title, its body and a reply', async () => {
  const h = await loadPlaza()
  await h.plaza.createPost('Meet at the library', [], [], { title: 'Study group', category: 'campus-life' })
  await h.plaza.createComment('post-1', 'See you there')
  const both = { judgeCopy: true, requireVisible: true }
  assert.deepEqual(globalThis.__communityTopicTest.checks, [
    { text: 'Study group', options: { kind: 'post', ...both } },
    { text: 'Meet at the library', options: { kind: 'post', ...both } },
    { text: 'See you there', options: { kind: 'comment', ...both } },
  ])
})
