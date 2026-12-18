import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'

// D-65: a required title or topic body is checked with hasVisibleText where the form already checks it,
// so input of only invisible characters is asked for again in the form's own words.
const source = path => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8')
const compile = input => `data:text/javascript;base64,${Buffer.from(ts.transpileModule(input, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 },
}).outputText).toString('base64')}`

// communityEvents.ts as the app ships it, with its two imports compiled the same way.
const { hasVisibleText } = await import(compile(source('utils/communityEvents.ts')
  .replace("'./eventLinks'", `'${compile(source('utils/eventLinks.ts'))}'`)
  .replace("'./eventTime'", `'${compile(source('utils/eventTime.ts'))}'`)))

function script(path) {
  const text = source(path)
  const body = [...text.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)].map(match => match[1]).join('\n')
  return ts.createSourceFile(path, body, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS)
}

function nodes(root, keep) {
  const found = []
  const visit = node => {
    if (keep(node)) found.push(node)
    ts.forEachChild(node, visit)
  }
  visit(root)
  return found
}

const importsHasVisibleText = tree => tree.statements.some(node => ts.isImportDeclaration(node)
  && node.moduleSpecifier.text === '../../utils/communityEvents'
  && node.importClause?.namedBindings?.elements?.some(element => element.name.text === 'hasVisibleText'))

function needTitleCheck(path) {
  const tree = script(path)
  assert.ok(importsHasVisibleText(tree), `${path} imports hasVisibleText`)
  const checks = nodes(tree, node => ts.isIfStatement(node)
    && node.thenStatement.getText(tree).includes("t('publish.needTitle')"))
  assert.equal(checks.length, 1, `${path}: one check shows publish.needTitle`)
  assert.equal(checks[0].expression.getText(tree), '!hasVisibleText(form.title)')
}

test('plaza/index.vue asks for a visible topic title and body, and clears each error on visible input', () => {
  const path = 'pages/plaza/index.vue'
  const tree = script(path)
  assert.ok(importsHasVisibleText(tree), `${path} imports hasVisibleText`)
  const submit = tree.statements.find(node => ts.isFunctionDeclaration(node) && node.name?.text === 'onSubmitPost')
  assert.ok(submit, 'onSubmitPost')
  const errors = nodes(submit, node => ts.isVariableDeclaration(node) && node.name.getText(tree) === 'errors')
  assert.equal(errors.length, 1, 'one errors object in onSubmitPost')
  assert.ok(ts.isObjectLiteralExpression(errors[0].initializer), 'errors is an object literal')
  const initial = Object.fromEntries(errors[0].initializer.properties
    .map(property => [property.name.getText(tree), property.initializer.getText(tree)]))
  assert.equal(initial.title, '!hasVisibleText(composerTitle.value)')
  assert.equal(initial.body, '!hasVisibleText(composerText.value)')
  for (const field of ['composerTitle', 'composerText']) {
    const watchers = nodes(tree, node => ts.isCallExpression(node) && node.expression.getText(tree) === 'watch'
      && node.arguments[0]?.getText(tree) === field)
    assert.equal(watchers.length, 1, `one watch(${field}, ...)`)
    const conditions = nodes(watchers[0].arguments[1], node => ts.isIfStatement(node))
      .map(node => node.expression.getText(tree))
    assert.deepEqual(conditions, ['hasVisibleText(value)'], `watch(${field}, ...)`)
  }
})

test('publish/index.vue asks for a visible title with the needTitle toast', () => {
  needTitleCheck('pages/publish/index.vue')
})

test('publish/edit.vue asks for a visible title with the needTitle toast', () => {
  needTitleCheck('pages/publish/edit.vue')
})

test('no single code point that trim() removes counts as visible text', () => {
  const trimmed = []
  for (let codePoint = 0; codePoint <= 0x10FFFF; codePoint++) {
    if (String.fromCodePoint(codePoint).trim() === '') trimmed.push(codePoint)
  }
  assert.equal(trimmed.length, 25)
  for (const codePoint of trimmed) {
    assert.equal(hasVisibleText(String.fromCodePoint(codePoint)), false,
      `U+${codePoint.toString(16).toUpperCase().padStart(4, '0')}`)
  }
})
