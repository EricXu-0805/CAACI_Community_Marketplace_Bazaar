import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

const appRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const source = relativePath => readFileSync(resolve(appRoot, relativePath), 'utf8')

function moduleDataUrl(input) {
  return `data:text/javascript;base64,${Buffer.from(input).toString('base64')}`
}

function compiledDataUrl(input) {
  const output = ts.transpileModule(input, {
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.ES2022,
    },
  }).outputText
  return moduleDataUrl(output)
}

test('useItems asks for both checks on the title, the judgment copy on the description and nothing new on the route', async () => {
  const accountScopeUrl = compiledDataUrl(source('src/composables/accountScope.ts'))
  const accountScope = await import(accountScopeUrl)
  const refused = () => Promise.reject(new Error('write refused by this test'))
  const chain = {}
  for (const name of ['select', 'eq', 'neq', 'insert', 'update', 'upsert', 'delete', 'in', 'is', 'match', 'order', 'limit']) chain[name] = () => chain
  chain.maybeSingle = refused
  chain.single = refused
  chain.then = (resolve, reject) => refused().then(resolve, reject)
  globalThis.__accountPageTestSupabase = {
    auth: { getSession: async () => ({ data: { session: { user: { id: 'account-a' } } } }) },
    from: () => chain,
  }
  globalThis.__communityTopicTest = { checks: [] }

  const mocks = {
    vue: 'export const ref = value => ({ value })',
    './useSupabase': 'export function useSupabase(){ return { supabase: globalThis.__accountPageTestSupabase } }',
    './useDiscovery': 'export function useDiscovery(){ return { hiddenIds: { value: new Set() }, loadHiddenItems: async () => {} } }',
    './useModeration': 'export function useModeration(){ return { blockedIds: { value: new Set() }, ensureLoaded: async () => ({ ok: true }) } }',
    './useI18n': "export function useI18n(){ return { t: key => key, lang: { value: 'en' } } }",
    '../utils': 'export const compressImage=async x=>x, detectImageMimeType=()=>\"image/jpeg\", expandSearch=x=>[x], friendlyErrorMessage=e=>String(e), getImageDimensions=async()=>({w:1,h:1}), storedImageDimensions=d=>d',
    '../utils/listingDetails': source('src/utils/listingDetails.ts').replace("'./campusTime'", `'${compiledDataUrl(source('src/utils/campusTime.ts'))}'`),
    '../utils/campusTime': source('src/utils/campusTime.ts'),
    '../utils/listingLocation': 'export const listingLocationTerms = area => [area]',
    '../utils/contentSafety': 'export const checkContent=(text,options)=>{(globalThis.__communityTopicTest.checks ??= []).push({ text, options });return {ok:true}}, clearLocalDuplicate=()=>{}, isLocalDuplicate=()=>false, remoteModerate=async()=>({flagged:false,categories:[]})',
    './useWechatSecCheck': 'export const mpTextGate=async()=>{}, mpImageCheck=async()=>{}',
    '../api/searchItems': 'export const searchItemsWithCompatibility=async()=>({data:[],error:null,hasMore:false})',
    '../api/mutationCommit': 'export const isDefinitiveMutationRejection=()=>false, mutationCommitState=()=>\"not_committed\", mutationOutcomeError=e=>e, shouldCompensateMutationFailure=()=>false',
    '../utils/itemStorage': 'export const ownedItemImagePaths=()=>[], uploadLimitRefusal=()=>null',
    '../utils/publicResource': 'export const assertI18nWrite=()=>{}, assertPublicMediaWrite=()=>{}, sanitizeItemResources=x=>x',
    '../utils/sentry': 'export const captureException=()=>{}',
    // D-74: the file of the search, which the web page loads with the first one. Nothing here depends on it.
    '../search/load': 'export const loadSearch = async () => null',
    // D-49 write backstop and refusal parser; this test reads as an unrestricted account.
    './useRestriction': 'export const assertWritesAllowed=()=>{}',
    '../utils/suspension': source('src/utils/suspension.ts'),
  }

  let itemsInput = source('src/composables/useItems.ts')
    .replace("'./accountScope'", `'${accountScopeUrl}'`)
  for (const [specifier, moduleSource] of Object.entries(mocks)) {
    itemsInput = itemsInput.replace(`'${specifier}'`, `'${compiledDataUrl(moduleSource)}'`)
  }
  const { useItems } = await import(compiledDataUrl(itemsInput))
  const { createItem, updateItem } = useItems()
  accountScope.transitionAccount('account-a')
  const details = { kind: 'rideshare', origin: 'Champaign', destination: 'Chicago', departure_date: '2027-01-15', departure_time: '09:30', seats: 2, price_unit: 'person', time_zone: 'America/Chicago' }
  await assert.rejects(createItem({ title: 'Ride to Chicago', description: 'Leaving Friday morning', price: 20, category: 'rideshare', condition: 'good', location: '', images: [], listing_details: details }))
  const created = globalThis.__communityTopicTest.checks.splice(0)
  await assert.rejects(updateItem('00000000-0000-4000-8000-000000000001', { title: 'Ride to Chicago', description: 'Leaving Friday morning', category: 'rideshare', listing_details: details }))
  const updated = globalThis.__communityTopicTest.checks.splice(0)
  // Fewer than three checks means the harness stopped before the write, not a result about these options.
  assert.equal(created.length, 3, 'createItem reached its write')
  assert.equal(updated.length, 3, 'updateItem reached its write')
  const title = { kind: 'item_title', judgeCopy: true, requireVisible: true }, description = { kind: 'item_desc', judgeCopy: true }
  assert.deepEqual(created.map(check => check.options), [{ kind: 'item_desc' }, title, description])
  assert.deepEqual(updated.map(check => check.options), [title, description, { kind: 'item_desc' }])
  assert.deepEqual([created[1].text, created[2].text, updated[0].text, updated[1].text], ['Ride to Chicago', 'Leaving Friday morning', 'Ride to Chicago', 'Leaving Friday morning'])
})
