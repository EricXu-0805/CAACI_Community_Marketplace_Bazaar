import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import ts from 'typescript'
import { ref } from 'vue'

// D-67: the plaza keeps its skeleton until the read that opening the page or changing
// account starts has settled. The statements are cut from pages/plaza/index.vue, so the
// page's own wrapper and transition listener run here against stubs the test settles.
const page = readFileSync(new URL('../src/pages/plaza/index.vue', import.meta.url), 'utf8')
const script = page.match(/<script setup lang="ts">([\s\S]*?)<\/script>/)[1]
const ast = ts.createSourceFile('page.ts', script, ts.ScriptTarget.ES2022, true, ts.ScriptKind.TS)
const variable = name => ast.statements.find(node => ts.isVariableStatement(node)
  && node.declarationList.declarations.some(declaration => declaration.name.getText(ast) === name))
const fn = name => ast.statements.find(node => ts.isFunctionDeclaration(node) && node.name?.text === name)
const cut = node => {
  assert.ok(node, 'a statement of the feed settling wrapper is missing')
  return node.getText(ast)
}
const body = [
  cut(variable('feedSettling')), cut(variable('feedSettlingRun')),
  cut(fn('reloadPlazaAndSettle')), cut(fn('holdFeedForAccountTransition')),
  cut(variable('stopFeedSettlingListener')),
  'return { feedSettling, reloadPlazaAndSettle }',
].join('\n')
const compiled = ts.transpileModule(body, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 },
}).outputText

function deferred() {
  let resolve, reject
  const promise = new Promise((done, fail) => { resolve = done; reject = fail })
  return { promise, resolve, reject }
}

function harness() {
  const view = ref('all')
  const currentUser = ref(null)
  const reads = []
  const auth = deferred()
  let listener = null
  const dependencies = {
    ref, view, currentUser,
    awaitAuthReady: () => auth.promise,
    reloadPlazaForCurrentAccount: () => {
      const read = deferred()
      reads.push(read)
      return read.promise
    },
    onAccountTransition: callback => { listener = callback; return () => {} },
    onUnmounted: () => {},
  }
  const runtime = new Function(...Object.keys(dependencies), compiled)(...Object.values(dependencies))
  return { ...runtime, view, currentUser, reads, auth, transition: value => listener(value) }
}

// Every case starts from a settled list view: one finished read, state false.
async function settled() {
  const h = harness()
  const first = h.reloadPlazaAndSettle()
  h.reads.at(-1).resolve()
  await first
  assert.equal(h.feedSettling.value, false)
  return h
}

test('a list view read keeps the skeleton until it settles', async () => {
  const h = await settled()
  const run = h.reloadPlazaAndSettle()
  assert.equal(h.feedSettling.value, true)
  h.reads.at(-1).resolve()
  await run
  assert.equal(h.feedSettling.value, false)
})

test('an older read that settles first leaves the newer read its skeleton', async () => {
  const h = await settled()
  const older = h.reloadPlazaAndSettle()
  const newer = h.reloadPlazaAndSettle()
  const [olderRead, newerRead] = h.reads.slice(-2)
  olderRead.resolve()
  await older
  assert.equal(h.feedSettling.value, true)
  newerRead.resolve()
  await newer
  assert.equal(h.feedSettling.value, false)
})

test('a read that throws still drops the skeleton', async () => {
  const h = await settled()
  const run = h.reloadPlazaAndSettle()
  h.reads.at(-1).reject(new Error('read failed'))
  await assert.rejects(run, /read failed/)
  assert.equal(h.feedSettling.value, false)
})

test('the home view never holds the list skeleton', async () => {
  const h = await settled()
  h.view.value = 'home'
  const run = h.reloadPlazaAndSettle()
  assert.equal(h.feedSettling.value, false)
  h.reads.at(-1).resolve()
  await run
})

test('a sign-in holds the skeleton until the read the watch starts settles', async () => {
  const h = await settled()
  h.transition({ userId: 'user-b' })
  assert.equal(h.feedSettling.value, true)
  h.currentUser.value = { id: 'user-b' }
  const run = h.reloadPlazaAndSettle()
  h.auth.resolve()
  await h.auth.promise
  assert.equal(h.feedSettling.value, true)
  h.reads.at(-1).resolve()
  await run
  assert.equal(h.feedSettling.value, false)
})

test('a sign-in whose profile never arrives drops the skeleton when auth settles', async () => {
  const h = await settled()
  h.transition({ userId: 'user-b' })
  assert.equal(h.feedSettling.value, true)
  h.auth.resolve()
  await h.auth.promise
  assert.equal(h.feedSettling.value, false)
})

test('a sign-out does not hold the skeleton', async () => {
  const h = await settled()
  h.transition({ userId: null })
  assert.equal(h.feedSettling.value, false)
})
