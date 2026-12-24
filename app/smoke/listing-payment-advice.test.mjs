import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'

const source = path => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8')
function load(path) {
  const js = ts.transpileModule(source(path), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
  }).outputText
  const exports = {}
  const dir = path.slice(0, path.lastIndexOf('/') + 1)
  new Function('exports', 'require', js)(exports, spec => load(`${dir}${spec.replace(/^\.\//, '')}.ts`))
  return exports
}

const details = load('utils/listingDetails.ts')
const categories = JSON.parse(source('utils/index.ts')
  .match(/BROWSE_CATEGORIES: ItemCategory\[\] = (\[[^\]]+\])/)[1].replace(/'/g, '"').replace(/,\s*\]/, ']'))
// The listing page shows whatever its advice line evaluates to for this item.
const expression = source('pages/detail/index.vue').match(/class="st-text">\{\{ (.*?) \}\}/)?.[1]
const render = new Function('item', 't', ...Object.keys(details), `return ${expression}`)
const expected = category => category === 'housing' ? 'listingDetails.paymentHousing'
  : category === 'rideshare' ? 'listingDetails.paymentRide' : 'listingDetails.paymentItem'

for (const lang of ['zh', 'en']) test(`payment advice follows the kind of deal in ${lang}`, () => {
  const copy = load(`composables/i18n/messages/${lang}.ts`).default
  const t = key => copy[key]
  assert.equal(categories.length, 10)
  const shown = categories.map(category => render({ category }, t, ...Object.values(details)))
  assert.equal(new Set(shown).size, 3, 'sublets, rides and other things each have their own advice')
  for (const [index, category] of categories.entries()) {
    assert.ok(copy[expected(category)], expected(category))
    assert.equal(shown[index], copy[expected(category)], category)
    assert.equal(details.listingPaymentAdvice(category, t), shown[index], category)
  }
})
