import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import ts from 'typescript'

const require = createRequire(import.meta.url)
const Vue = require('vue')
const compiler = require('@vue/compiler-sfc')
const source = path => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8')
const thread = compiler.parse(source('components/ChatThread.vue')).descriptor
const ast = ts.createSourceFile('ChatThread.ts', thread.scriptSetup.content, ts.ScriptTarget.Latest, true)
const options = { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS }

function bind(name, scope) {
  const node = ast.statements.find(statement => (
    ts.isFunctionDeclaration(statement) && statement.name?.text === name
  ))
  assert.ok(node, `missing ${name}`)
  const code = ts.transpileModule(node.getText(ast), { compilerOptions: options }).outputText
  return new Function(...Object.keys(scope), `${code}\nreturn ${name}`)(...Object.values(scope))
}

function friendly() {
  const src = source('utils/index.ts')
  const begin = src.indexOf('const RATE_LIMIT_MESSAGES')
  const fn = src.indexOf('export function friendlyErrorMessage')
  const code = ts.transpileModule(src.slice(begin, src.indexOf('\n}\n', fn) + 3), {
    compilerOptions: options,
  }).outputText
  const messages = Object.fromEntries(['en', 'zh'].map(lang => [
    lang, new Proxy({}, { get: (_, key) => `${lang}:${key}` }),
  ]))
  const module = { exports: {} }
  new Function('exports', 'messages', 'captureException', code)(
    module.exports, messages, () => {},
  )
  return module.exports.friendlyErrorMessage
}

for (const identifier of ['offer_pending_limit', 'rate_limit_offers_hour']) {
  test(`${identifier} resolves to its dictionary key`, () => {
    const message = friendly()
    for (const lang of ['en', 'zh']) {
      assert.equal(message({ message: identifier, code: '55000' }, lang), `${lang}:error.${identifier}`)
    }
  })

  test(`${identifier} keeps the offer draft and its panel error`, async () => {
    const scope = {
      conversationId: Vue.ref('conversation'),
      offerPriceInput: Vue.ref('25'),
      offerNoteInput: Vue.ref('pickup after class'),
      offerSubmitting: Vue.ref(false),
      offerPendingSheet: Vue.shallowRef(null),
      offerSheet: Vue.ref({ open: true, mode: 'new', targetId: '' }),
      threadEpoch: 1,
      isThreadEpochCurrent: epoch => epoch === 1,
      sentProposal: () => null, forgetSentProposal() {}, showsSentProposal: () => false,
      async makeOffer() { throw { code: '55000', message: identifier } },
      captureException() {},
      itemClosedUnderneath: () => false,
      uni: { showToast() {} },
      friendlyErrorMessage: friendly(),
      lang: Vue.ref('en'),
    }
    await bind('submitOfferSheet', scope)()
    assert.equal(scope.offerSheet.value.open, true)
    assert.equal(scope.offerPriceInput.value, '25')
    assert.equal(scope.offerNoteInput.value, 'pickup after class')
    assert.equal(scope.offerSubmitting.value, false)
    assert.equal(scope.offerSheet.value.error, `en:error.${identifier}`)
    const compiled = compiler.compileTemplate({ source: thread.template.content, filename: 'ChatThread.vue', id: 'limits' })
    assert.deepEqual(compiled.errors, [])
    assert.match(compiled.code, /offerSheet\.error/)
  })
}

for (const [entry, functionName] of [['offer', 'submitOfferSheet'], ['meetup', 'submitMeetupSheet']]) {
  for (const [label, identifiers, expectedReports] of [
    ['expected refusals stay out of error reporting', [
      'moderation_block:offer_note:sensitive_word', 'moderation_block:meetup_spot:sensitive_word',
      'offer_pending_limit', 'rate_limit_offers_hour',
    ], 0],
    ['unexpected failures remain reported', ['transport unavailable', 'permission denied', 'moderation_blocked'], 1],
  ]) {
    test(`${entry} ${label}`, async () => {
      for (const identifier of identifiers) {
        const reported = [], toasts = []
        const error = new Error(identifier)
        const scope = {
          conversationId: Vue.ref('conversation'),
          offerPriceInput: Vue.ref('25'), offerNoteInput: Vue.ref('after class'),
          offerSubmitting: Vue.ref(false), offerPendingSheet: Vue.shallowRef(null),
          offerSheet: Vue.ref({ open: true, mode: 'new', targetId: '' }),
          meetupSpotInput: Vue.ref('Library'), meetupNoteInput: Vue.ref('after class'),
          meetupSubmitting: Vue.ref(false), meetupPendingSheet: Vue.shallowRef(null),
          meetupSheet: Vue.ref({ open: true, mode: 'new', targetId: '' }),
          meetupAtIso: () => '2099-01-02T18:00:00Z',
          threadEpoch: 1, isThreadEpochCurrent: epoch => epoch === 1,
          sentProposal: () => null, forgetSentProposal() {}, showsSentProposal: () => false,
          async makeOffer() { throw error }, async proposeMeetup() { throw error },
          captureException: (...args) => reported.push(args),
          itemClosedUnderneath: () => false,
          friendlyErrorMessage: value => value.message,
          lang: Vue.ref('en'), uni: { showToast: value => toasts.push(value) },
        }
        await bind(functionName, scope)()
        assert.equal(reported.length, expectedReports)
        if (expectedReports) assert.deepEqual(reported[0], [error, { tags: { source: `chat.${entry}` } }])
        assert.equal(toasts[0].title, identifier)
        assert.equal(scope[`${entry}Sheet`].value.open, true)
        assert.equal(scope[`${entry}Submitting`].value, false)
      }
    })
  }
}
