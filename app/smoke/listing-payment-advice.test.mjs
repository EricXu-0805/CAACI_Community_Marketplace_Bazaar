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

test('sublet and ride advice is for the one who pays', () => {
  const owner = '22222222-2222-4222-8222-222222222222'
  const other = '11111111-1111-4111-8111-111111111111'
  const pays = { sell: { owner: false, other: true, out: true }, wanted: { owner: true, other: false, out: false } }
  for (const category of categories) for (const kind of ['sell', 'wanted']) {
    const item = { category, listing_type: kind, user_id: owner }
    const seen = {
      owner: details.seesPaymentAdvice(item, owner),
      other: details.seesPaymentAdvice(item, other),
      out: details.seesPaymentAdvice(item, undefined),
    }
    const expected = details.hasCategoryDetails(category) ? pays[kind] : { owner: true, other: true, out: true }
    assert.deepEqual(seen, expected, `${category} ${kind}`)
    // A signed-in viewer gets what the chat gave before the rule was shared.
    for (const viewer of [owner, other]) {
      const ownsListing = viewer === item.user_id
      const before = !details.hasCategoryDetails(category) || (kind === 'wanted' ? ownsListing : !ownsListing)
      assert.equal(details.seesPaymentAdvice(item, viewer), before, `${category} ${kind}`)
    }
  }
})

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
