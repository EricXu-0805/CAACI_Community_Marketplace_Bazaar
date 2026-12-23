import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'

const source = readFileSync(new URL('../src/pages/detail/useRatings.ts', import.meta.url), 'utf8')
const script = ts.createSourceFile('ratings.ts', source, ts.ScriptTarget.Latest, true)
const body = script.statements
  .filter(statement => !ts.isImportDeclaration(statement))
  .map(statement => statement.getText(script)).join('\n')
const js = ts.transpileModule(body.replace('export function useRatings', 'function useRatings'), {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
}).outputText

test('review pages use both ordering fields and retain the requested bound', async () => {
  const calls = []
  const cursor = { created_at: '2026-12-01T00:00:00Z', id: '55555555-5555-4555-8555-555555555510' }
  const rows = [{ id: '55555555-5555-4555-8555-555555555509', created_at: cursor.created_at }]
  const query = {
    select(value) { calls.push(['select', value]); return this },
    eq(...args) { calls.push(['eq', ...args]); return this },
    order(...args) { calls.push(['order', ...args]); return this },
    or(value) { calls.push(['or', value]); return this },
    limit(value) { calls.push(['limit', value]); return this },
    then(resolve, reject) { return Promise.resolve({ data: rows, error: null }).then(resolve, reject) },
  }
  const useRatings = new Function('useSupabase', 'useAuth', `${js}; return useRatings`)(
    () => ({ supabase: { from: table => { assert.equal(table, 'ratings'); return query } } }),
    () => ({ currentUser: { value: null } }),
  )
  assert.deepEqual(await useRatings().fetchForUser('seller-1', 50, cursor), rows)
  assert.deepEqual(calls.filter(call => call[0] === 'order'), [
    ['order', 'created_at', { ascending: false }],
    ['order', 'id', { ascending: false }],
  ])
  assert.deepEqual(calls.filter(call => call[0] === 'limit'), [['limit', 50]])
  assert.deepEqual(calls.filter(call => call[0] === 'eq'), [['eq', 'ratee_id', 'seller-1']])
  assert.deepEqual(calls.filter(call => call[0] === 'or'), [[
    'or', `created_at.lt.${cursor.created_at},and(created_at.eq.${cursor.created_at},id.lt.${cursor.id})`,
  ]])
})

test('a review page from an earlier detail request leaves the current page alone', { timeout: 3000 }, async () => {
  const detail = readFileSync(new URL('../src/pages/detail/index.vue', import.meta.url), 'utf8')
  const pageScript = ts.createSourceFile(
    'detail.ts', detail.match(/<script setup lang="ts">([\s\S]*?)<\/script>/)[1],
    ts.ScriptTarget.Latest, true,
  )
  const declarations = pageScript.statements.filter(statement => (
    ts.isFunctionDeclaration(statement)
    && ['showMoreReviews', 'detailRequestIsCurrent'].includes(statement.name?.text)
  ))
  assert.equal(declarations.length, 2)
  const compiled = ts.transpileModule(declarations.map(statement => statement.getText(pageScript)).join('\n'), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
  }).outputText
  let deliver
  let requestStarted
  const rows = new Promise(resolve => { deliver = resolve })
  const started = new Promise(resolve => { requestStarted = resolve })
  const initial = [{ id: 'review-1', created_at: '2026-12-01T00:00:00Z' }]
  const scope = {
    item: { value: { id: 'item-1', user_id: 'seller-1' } },
    currentUser: { value: null },
    alive: true,
    detailLoadEpoch: 1,
    sellerReviews: { value: initial },
    reviewsExpanded: { value: true },
    reviewsLoading: { value: false },
    reviewsHasMore: { value: true },
    reviewsError: { value: false },
    REVIEW_FETCH: 50,
    fetchForUser: async () => { requestStarted(); return rows },
    reportSellerProofFailure: () => assert.fail('a completed page does not report a failure'),
  }
  const showMore = new Function('scope', `with (scope) { ${compiled}; return showMoreReviews }`)(scope)
  const pending = showMore()
  await started
  scope.detailLoadEpoch += 1
  const replacement = [{ id: 'review-current', created_at: '2026-12-02T00:00:00Z' }]
  scope.sellerReviews.value = replacement
  scope.reviewsLoading.value = false
  scope.reviewsHasMore.value = false
  deliver([{ id: 'review-old', created_at: '2026-11-01T00:00:00Z' }])
  await pending
  assert.equal(scope.sellerReviews.value, replacement)
  assert.equal(scope.reviewsLoading.value, false)
  assert.equal(scope.reviewsHasMore.value, false)
  assert.equal(scope.reviewsError.value, false)
})
