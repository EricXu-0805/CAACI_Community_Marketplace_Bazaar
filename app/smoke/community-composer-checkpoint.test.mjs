import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'

const page = readFileSync(new URL('../src/pages/plaza/index.vue', import.meta.url), 'utf8')
const script = page.match(/<script setup lang="ts">([\s\S]*?)<\/script>/)[1]
const ast = ts.createSourceFile('plaza.ts', script, ts.ScriptTarget.Latest, true)
const selected = ast.statements.filter(statement => {
  if (ts.isFunctionDeclaration(statement)
    && ['saveComposerDraft', 'removeComposerDraft', 'composerDraftStoredElsewhere'].includes(statement.name?.text)) return true
  return /checkpoint(?:Hidden)?ComposerDraft/.test(statement.getText(ast))
}).map(statement => statement.getText(ast)).join('\n')
const compiled = ts.transpileModule(selected, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
}).outputText

function fixture({ open = true, current = true, empty = false, photos = [], publishing = false, full = false, sent = false } = {}) {
  const token = { userId: 'account-a', generation: 1 }
  const window = new EventTarget()
  const document = Object.assign(new EventTarget(), { visibilityState: 'visible' })
  const cleanups = []
  const state = { attempts: [], removes: 0, stored: { title: 'Earlier draft' } }
  const scope = {
    window, document, onUnmounted: cleanup => cleanups.push(cleanup), watch: () => {},
    showComposer: { value: open }, composerAccountToken: token,
    isAccountRequestCurrent: candidate => current && candidate === token,
    composerPostId: { value: '33333333-3333-4333-8333-333333333333' }, composerRetryCreate: sent,
    composerMode: { value: 'topic' },
    composerTitle: { value: empty ? '' : 'Study group' },
    composerCategory: { value: 'campus-life' },
    composerText: { value: empty ? '' : 'Meet at the library' },
    composerAttachedItems: { value: [] },
    composerImages: { value: photos },
    outcomeUncertain: { value: false }, submitting: { value: publishing },
    COMPOSER_DRAFT_KEY: 'draft',
    // As openComposer read it: the stored draft is this editor's own.
    composerStoredDraft: JSON.stringify(state.stored),
    readAccountPrivateStorage: () => ({ value: state.stored }),
    removeAccountPrivateStorage: () => { state.removes++; state.stored = null },
    writeAccountPrivateStorage: (_key, value) => {
      state.attempts.push(value)
      if (full && value.images.length) return false
      state.stored = value
      return true
    },
  }
  const save = new Function(...Object.keys(scope), `${compiled}\nreturn saveComposerDraft`)(...Object.values(scope))
  return { state, scope, save, window, document, unmount: () => cleanups.forEach(cleanup => cleanup()) }
}

test('page departure keeps the current topic draft', () => {
  const h = fixture()
  h.window.dispatchEvent(new Event('pagehide'))
  assert.deepEqual(h.state.stored, {
    postId: h.scope.composerPostId.value, mode: 'topic', category: 'campus-life',
    title: 'Study group', text: 'Meet at the library', itemIds: [], images: [], outcomeUncertain: false, submitted: false,
  })
})

test('hidden documents checkpoint once and unmount removes the listeners', () => {
  const h = fixture()
  h.document.dispatchEvent(new Event('visibilitychange'))
  assert.equal(h.state.attempts.length, 0)
  h.document.visibilityState = 'hidden'
  h.document.dispatchEvent(new Event('visibilitychange'))
  assert.equal(h.state.attempts.length, 1)
  h.unmount()
  h.window.dispatchEvent(new Event('pagehide'))
  h.document.dispatchEvent(new Event('visibilitychange'))
  assert.equal(h.state.attempts.length, 1)
})

test('empty drafts remove their saved copy', () => {
  const h = fixture({ empty: true })
  h.window.dispatchEvent(new Event('pagehide'))
  assert.deepEqual([h.state.attempts.length, h.state.removes, h.state.stored], [0, 1, null])
})

test('text is retained when photos exceed available draft storage', () => {
  const h = fixture({ photos: ['data:image/png;base64,AA=='], full: true })
  h.window.dispatchEvent(new Event('pagehide'))
  assert.equal(h.state.attempts.length, 2)
  assert.deepEqual(h.state.attempts[0].images, ['data:image/png;base64,AA=='])
  assert.deepEqual(h.state.stored.images, [])
  assert.equal(h.state.stored.title, 'Study group')
  assert.equal(h.state.stored.text, 'Meet at the library')
  assert.deepEqual(h.scope.composerImages.value, ['data:image/png;base64,AA=='])
})

test('a publishing checkpoint retains its post identity and an unknown outcome', () => {
  const h = fixture({ publishing: true })
  h.window.dispatchEvent(new Event('pagehide'))
  assert.equal(h.state.stored.postId, h.scope.composerPostId.value)
  assert.equal(h.state.stored.outcomeUncertain, true)
  assert.equal(h.state.stored.submitted, true)
  assert.equal(h.scope.outcomeUncertain.value, false)
})

test('a draft whose id was sent records it', () => {
  const h = fixture({ sent: true })
  assert.equal(h.save(), true)
  assert.equal(h.state.stored.submitted, true)
})

test('closed editors and old accounts leave storage alone', () => {
  for (const options of [{ open: false }, { current: false }]) {
    const h = fixture(options)
    h.window.dispatchEvent(new Event('pagehide'))
    h.document.visibilityState = 'hidden'
    h.document.dispatchEvent(new Event('visibilitychange'))
    assert.deepEqual([h.state.attempts.length, h.state.removes], [0, 0])
  }
})

test('ordinary draft saving retains its current fields and outcome', () => {
  const h = fixture()
  assert.equal(h.save(), true)
  assert.equal(h.state.stored.title, 'Study group')
  assert.equal(h.state.stored.text, 'Meet at the library')
  assert.equal(h.state.stored.outcomeUncertain, false)
})

test('a draft that would store nothing removes its saved copy', () => {
  for (const options of [
    { empty: true, photos: ['blob:http://localhost/photo'] },
    { empty: true, photos: ['data:image/png;base64,AA=='], full: true },
  ]) {
    const h = fixture(options)
    h.window.dispatchEvent(new Event('pagehide'))
    assert.deepEqual([h.state.removes, h.state.stored], [1, null])
  }
})

test('a publishing checkpoint with only a local photo keeps its unknown result', () => {
  const h = fixture({ empty: true, photos: ['blob:http://localhost/photo'], publishing: true })
  h.window.dispatchEvent(new Event('pagehide'))
  assert.equal(h.state.removes, 0)
  assert.equal(h.state.stored.outcomeUncertain, true)
  assert.equal(h.state.stored.postId, h.scope.composerPostId.value)
})
