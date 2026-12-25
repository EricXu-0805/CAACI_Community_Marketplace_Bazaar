import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import ts from 'typescript'

// The words of an empty market search open the saved-search form only for the account that left them.
const intentSource = await readFile(
  new URL('../src/api/navigationIntent.ts', import.meta.url),
  'utf8',
)
const compiledIntent = ts.transpileModule(intentSource, {
  compilerOptions: {
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.ES2022,
  },
}).outputText
const intent = await import(`data:text/javascript;base64,${Buffer.from(compiledIntent).toString('base64')}`)

const ACCOUNT_A = { userId: '11111111-1111-4111-8111-111111111111', identityGeneration: 3 }
const ACCOUNT_B = { userId: '22222222-2222-4222-8222-222222222222', identityGeneration: 4 }
const REQUEST = { keyword: 'desk chair', listingType: 'wanted' }

test('a saved-search request staged for one account is not handed to another', () => {
  intent.stageSavedSearchNavigationIntent(REQUEST, ACCOUNT_A)
  assert.equal(intent.consumeSavedSearchNavigationIntent(ACCOUNT_B), null)
  // Taken once: the account that left it does not get it back afterwards.
  assert.equal(intent.consumeSavedSearchNavigationIntent(ACCOUNT_A), null)
})

test('control: the account that staged the request takes it once', () => {
  intent.stageSavedSearchNavigationIntent(REQUEST, ACCOUNT_A)
  assert.deepEqual(intent.consumeSavedSearchNavigationIntent(ACCOUNT_A), REQUEST)
  assert.equal(intent.consumeSavedSearchNavigationIntent(ACCOUNT_A), null)
})
