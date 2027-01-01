import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import ts from 'typescript'

/*
 * D-68 P6: an update that is only photos or linked items has no title, and one space where its
 * text would be. Wherever a topic is named by its title or its first words, such an update still
 * has to be called something a person can read: the rows of "my topics", and the line that is
 * copied with a topic's link. (The share card is checked in api/_share-boundary.test.mjs.)
 */
const require = createRequire(import.meta.url)
const compiler = require('@vue/compiler-sfc')
const Vue = require('vue')
const source = path => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8')
const compile = input => ts.transpileModule(input, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
}).outputText
// A module's exports. Nothing used here calls what the module imports.
function load(path) {
  const module = { exports: {} }
  new Function('module', 'exports', 'require', compile(source(path)))(module, module.exports, () => ({}))
  return module.exports
}
const messages = {
  en: load('composables/i18n/messages/en.ts').default,
  zh: load('composables/i18n/messages/zh.ts').default,
}
const translate = lang => (key, params = {}) => {
  assert.ok(key in messages[lang], key)
  return messages[lang][key].replace(/\{(\w+)\}/g, (_, name) => String(params[name]))
}
const { topicRowTitle } = load('composables/useTopicLists.ts')
const sfc = path => compiler.parse(source(path), { filename: path }).descriptor
const statements = path => {
  const ast = ts.createSourceFile(path, sfc(path).scriptSetup.content, ts.ScriptTarget.Latest, true)
  return { ast, list: ast.statements }
}

const WITHOUT_TEXT = { id: 'update-1', title: null, category: null, content: ' ', comment_count: 0, created_at: '2026-12-01T00:00:00Z' }
const WITH_TEXT = { ...WITHOUT_TEXT, id: 'update-2', content: 'Lunch at noon\nby the quad' }

// The rows of "my topics" as the page's own template draws them: each row's accessible name and
// the line it shows.
function myTopicRows(rows, lang) {
  const path = 'pages/my-topics/index.vue'
  const find = node => {
    const classes = node.props?.find(prop => prop.type === 6 && prop.name === 'class')?.value?.content || ''
    if (classes.split(/\s+/).includes('row')) return node
    return node.children?.map(find).find(Boolean)
  }
  const row = find(sfc(path).template.ast)
  assert.ok(row, 'the page draws its rows from one element')
  const { code, errors } = compiler.compileTemplate({
    source: row.loc.source, filename: path, id: 'my-topics',
    compilerOptions: { mode: 'function', prefixIdentifiers: true },
  })
  assert.deepEqual(errors, [])
  const t = translate(lang)
  // The page's own name for a row, where it declares one. Before the fix it declared none, and
  // the template asked topicRowTitle directly.
  const { ast, list } = statements(path)
  const declared = list.filter(ts.isVariableStatement)
    .flatMap(node => [...node.declarationList.declarations])
    .find(node => node.name.getText(ast) === 'rowTitle')
  const rowTitle = declared && new Function('topicRowTitle', 't',
    `return ${compile(declared.initializer.getText(ast))}`)(topicRowTitle, t)
  const state = { rows, t, topicRowTitle, ...(rowTitle ? { rowTitle } : {}) }
  const anything = new Proxy(() => '', { get: () => anything })
  const ctx = new Proxy(state, { get: (target, key) => key in target ? target[key] : anything })
  const text = node => typeof node === 'string' ? node
    : Array.isArray(node) ? node.map(text).join('')
      : node && typeof node === 'object' ? text(node.children) : ''
  const drawn = []
  const walk = node => {
    if (Array.isArray(node)) { node.forEach(walk); return }
    if (!node || typeof node !== 'object') return
    const classes = String(node.props?.class || '').split(/\s+/)
    if (classes.includes('row')) drawn.push({ name: node.props['aria-label'] })
    if (classes.includes('row-title')) drawn.at(-1).line = text(node)
    walk(node.children)
  }
  const warn = console.warn
  console.warn = () => {}
  try { walk(new Function('Vue', code)(Vue)(ctx, [])) } finally { console.warn = warn }
  return drawn
}

for (const lang of ['en', 'zh']) {
  test(`my topics names the row of an update that has no text (${lang})`, () => {
    const [bare, worded] = myTopicRows([WITHOUT_TEXT, WITH_TEXT], lang)
    assert.match(bare.name, /\S/, 'the row is a button with no name')
    assert.equal(bare.line, bare.name)
    // Control: an update with text is still named by its first line.
    assert.deepEqual(worded, { name: 'Lunch at noon', line: 'Lunch at noon' })
  })
}

// What "copy link" puts on the clipboard for a topic: a line of its words, then the link.
function copiedLink(path, name, post) {
  const { ast, list } = statements(path)
  const fn = list.find(node => ts.isFunctionDeclaration(node) && node.name?.text === name)
  assert.ok(fn, `${path}: missing ${name}`)
  const copied = []
  const scope = {
    post: Vue.ref(post), BASE_URL: 'https://app.example.test', t: translate('en'),
    uni: { setClipboardData: clip => { copied.push(clip.data) }, showToast() {} },
    shareListing: data => { copied.push(`${data.text}\n${data.url}`) },
  }
  new Function(...Object.keys(scope), `${compile(fn.getText(ast))}\nreturn ${name}`)(...Object.values(scope))(post)
  assert.equal(copied.length, 1)
  const [line, link] = copied[0].split('\n')
  return { line, link }
}

for (const [path, name] of [['pages/post/index.vue', 'onShare'], ['pages/plaza/index.vue', 'onSharePost']]) {
  test(`${path}: the line copied with the link of an update that has no text is not blank`, () => {
    const bare = copiedLink(path, name, WITHOUT_TEXT)
    // Not the space the update is stored with, and not only the ellipsis that ends the line.
    assert.match(bare.line, /^[^\s\u2026]/)
    assert.equal(bare.link, 'https://app.example.test/share-post/update-1')
    // Control: an update with text is still copied with its own words.
    assert.match(copiedLink(path, name, WITH_TEXT).line, /^Lunch at noon by the quad/)
  })
}
