import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'

const source = path => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8')
const moduleUrl = code => `data:text/javascript;base64,${Buffer.from(ts.transpileModule(code, {
  compilerOptions: { module: ts.ModuleKind.ES2022, target: ts.ScriptTarget.ES2022 },
}).outputText).toString('base64')}`

async function load() {
  const scopeUrl = moduleUrl(source('composables/accountScope.ts'))
  const scope = await import(scopeUrl)
  const drafts = await import(moduleUrl(source('composables/chatDrafts.ts').replace("'./accountScope'", `'${scopeUrl}'`)
    .replace("'./useCampusSpots'", `'${moduleUrl(source('composables/useCampusSpots.ts'))}'`)))
  return { scope, drafts }
}

test('an offer or a meeting not sent is kept per sheet, as a copy', async () => {
  const { scope, drafts } = await load()
  scope.transitionAccount('a')
  const a = scope.captureActiveAccountRequest()
  const offer = { price: '80', note: 'pickup after class' }
  drafts.writeProposal(a, 'conversation-1:offer', offer)
  offer.price = '1'
  assert.deepEqual(drafts.readProposal(a, 'conversation-1:offer'), { price: '80', note: 'pickup after class' })
  drafts.readProposal(a, 'conversation-1:offer').price = '2'
  assert.equal(drafts.readProposal(a, 'conversation-1:offer').price, '80')
  assert.equal(drafts.readProposal(a, 'conversation-1:counter:offer-1'), null)
  assert.equal(drafts.readProposal(a, 'conversation-2:offer'), null)
  drafts.writeProposal(a, 'conversation-1:offer', null)
  assert.equal(drafts.readProposal(a, 'conversation-1:offer'), null)
  scope.transitionAccount(null)
})

test('kept proposals are gone after sign-out and for another account', async () => {
  const { scope, drafts } = await load()
  const meetup = { spot: 'Main Library', date: '2027-01-20', time: '15:00', note: 'by the door' }
  scope.transitionAccount('a')
  drafts.writeProposal(scope.captureActiveAccountRequest(), 'conversation-1:meetup', meetup)
  drafts.writeChatDraft(scope.captureActiveAccountRequest(), 'conversation-1', { text: 'typed', reply: null })
  scope.transitionAccount(null)
  assert.equal(drafts.readProposal(null, 'conversation-1:meetup'), null)
  scope.transitionAccount('a')
  const nextA = scope.captureActiveAccountRequest()
  assert.equal(drafts.readProposal(nextA, 'conversation-1:meetup'), null, 'sign-out erased it')

  drafts.writeProposal(nextA, 'conversation-1:reschedule:meetup-1', meetup)
  scope.transitionAccount('b')
  const b = scope.captureActiveAccountRequest()
  assert.equal(drafts.readProposal(b, 'conversation-1:reschedule:meetup-1'), null, 'another account reads nothing')
  scope.transitionAccount('a')
  assert.equal(drafts.readProposal(scope.captureActiveAccountRequest(), 'conversation-1:reschedule:meetup-1'), null)
  scope.transitionAccount(null)
})

test('a stale token reads and writes nothing', async () => {
  const { scope, drafts } = await load()
  scope.transitionAccount('a')
  const stale = scope.captureActiveAccountRequest()
  drafts.writeProposal(stale, 'conversation-1:offer', { price: '80', note: '' })
  scope.transitionAccount('a', true)
  const current = scope.captureActiveAccountRequest()
  assert.equal(drafts.readProposal(stale, 'conversation-1:offer'), null)
  drafts.writeProposal(stale, 'conversation-1:offer', { price: '90', note: '' })
  assert.equal(drafts.readProposal(current, 'conversation-1:offer'), null)
  drafts.writeProposal(current, 'conversation-1:offer', { price: '70', note: '' })
  drafts.writeProposal(stale, 'conversation-1:offer', null)
  assert.deepEqual(drafts.readProposal(current, 'conversation-1:offer'), { price: '70', note: '' })
  assert.equal(drafts.readProposal(null, 'conversation-1:offer'), null)
  scope.transitionAccount(null)
})
