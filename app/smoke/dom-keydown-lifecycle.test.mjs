import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { effectScope, nextTick, ref } from 'vue'
import ts from 'typescript'

const compile = input => ts.transpileModule(input, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 },
}).outputText
const moduleUrl = input => `data:text/javascript;base64,${Buffer.from(compile(input)).toString('base64')}`
const elementSource = readFileSync(new URL('../src/utils/domElement.ts', import.meta.url), 'utf8')
const source = readFileSync(new URL('../src/composables/useDomKeydown.ts', import.meta.url), 'utf8')
const { useDomKeydown } = await import(moduleUrl(source
  .replace("'vue'", JSON.stringify(import.meta.resolve('vue')))
  .replace("'../utils/domElement'", JSON.stringify(moduleUrl(elementSource)))))

test('native keyboard bindings follow rendered rows and release removed elements', async () => {
  class Element extends EventTarget {}
  const original = globalThis.HTMLElement
  globalThis.HTMLElement = Element
  const scope = effectScope()
  const first = new Element()
  const second = new Element()
  const rows = ref([{ $el: first }])
  const seen = []
  try {
    scope.run(() => useDomKeydown(rows, event => seen.push(event.currentTarget)))
    await nextTick()
    first.dispatchEvent(new Event('keydown'))
    assert.deepEqual(seen, [first])
    rows.value.push({ $el: second })
    await nextTick()
    first.dispatchEvent(new Event('keydown'))
    second.dispatchEvent(new Event('keydown'))
    assert.deepEqual(seen, [first, first, second])
    rows.value.splice(0, 1)
    await nextTick()
    first.dispatchEvent(new Event('keydown'))
    second.dispatchEvent(new Event('keydown'))
    assert.deepEqual(seen, [first, first, second, second])
    scope.stop()
    second.dispatchEvent(new Event('keydown'))
    assert.equal(seen.length, 4)
  } finally {
    scope.stop()
    if (original === undefined) delete globalThis.HTMLElement
    else globalThis.HTMLElement = original
  }
})

test('a single native keyboard reference releases its previous element', async () => {
  class Element extends EventTarget {}
  const original = globalThis.HTMLElement
  globalThis.HTMLElement = Element
  const scope = effectScope()
  const first = new Element()
  const second = new Element()
  const element = ref({ $el: first })
  let calls = 0
  try {
    scope.run(() => useDomKeydown(element, () => { calls += 1 }))
    await nextTick()
    first.dispatchEvent(new Event('keydown'))
    element.value = { $el: second }
    await nextTick()
    first.dispatchEvent(new Event('keydown'))
    second.dispatchEvent(new Event('keydown'))
    assert.equal(calls, 2)
    element.value = null
    await nextTick()
    second.dispatchEvent(new Event('keydown'))
    assert.equal(calls, 2)
  } finally {
    scope.stop()
    if (original === undefined) delete globalThis.HTMLElement
    else globalThis.HTMLElement = original
  }
})
