import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'

const source = path => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8')
const compile = input => ts.transpileModule(input, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
}).outputText

function moderation() {
  const input = source('composables/useModeration.ts')
  const report = input.slice(input.indexOf('  async function reportTarget('), input.indexOf('\n  async function blockUser('))
  const rows = []
  const token = { userId: 'reader' }
  const scope = {
    requireEntryAccountToken: async () => token,
    isAccountRequestCurrent: candidate => candidate === token,
    supabase: { from: table => {
      assert.equal(table, 'reports')
      return { insert: async row => { rows.push(row); return { error: null } } }
    } },
  }
  const send = new Function(...Object.keys(scope), `${compile(report)}; return reportTarget`)(...Object.values(scope))
  return { send, rows }
}

test('report notes end on a complete character at the limit', async () => {
  const h = moderation()
  await h.send('post', 'topic', 'reason', 'a'.repeat(499) + '\uD83D\uDE00')
  assert.equal(h.rows[0].note, 'a'.repeat(499))
})

test('control: short notes and complete emoji keep their text', async () => {
  const h = moderation()
  for (const note of ['', 'One sentence.', 'a'.repeat(498) + '\uD83D\uDE00']) {
    await h.send('post', 'topic', 'reason', note)
    assert.equal(h.rows.at(-1).note, note)
  }
})

for (const [label, result, expected] of [
  ['text', { confirm: true, content: '  One sentence.  ' }, 'One sentence.'],
  ['blanks', { confirm: true, content: ' \n ' }, ''],
  ['cancel', { confirm: false, content: 'Not included.' }, ''],
  ['fail', null, ''],
]) {
  test(`the report note helper resolves ${label}`, async () => {
    const input = source('utils/reportNote.ts').replace(/\/\/ #ifdef H5[\s\S]*?\/\/ #endif/g, '')
    let modal
    const module = { exports: {} }
    new Function('module', 'exports', 'uni', compile(input))(module, module.exports, {
      showModal(options) { modal = options },
    })
    const pending = module.exports.askReportNote(key => key)
    assert.equal(modal.editable, true)
    assert.equal(modal.title, 'report.noteTitle')
    assert.equal(modal.placeholderText, 'report.notePlaceholder')
    assert.equal(modal.confirmText, 'report.submit')
    assert.equal(modal.cancelText, 'welcome.skip')
    if (result) modal.success(result)
    else modal.fail()
    assert.equal(await pending, expected)
  })
}

for (const [path, name, args] of [
  ['components/ChatThread.vue', 'doReport', ['user', 'target']],
  ['pages/post/index.vue', 'promptReport', ['post', 'target']],
  ['pages/index/index.vue', 'promptReportItem', ['target']],
  ['pages/detail/index.vue', 'onReport', []],
  ['pages/plaza/index.vue', 'promptReport', ['post', 'target']],
  ['pages/seller/index.vue', 'promptReportUser', []],
  ['pages/event/EventMenu.vue', 'report', [{ id: 'event', discussion_post_id: 'target' }, { userId: 'reader' }]],
]) {
  // 'page': the page moved on under the question (browser Back), the account did not.
  for (const changed of [false, true, 'page']) {
    test(`${path}: the note is answered before submitting with ${changed === 'page' ? 'only the page changed' : `account changed ${changed}`}`, async () => {
      const script = source(path).match(/<script setup[^>]*>([\s\S]*?)<\/script>/)[1]
      const ast = ts.createSourceFile(path, script, ts.ScriptTarget.Latest, true)
      const fn = ast.statements.find(node => ts.isFunctionDeclaration(node) && node.name?.text === name)
      assert.ok(fn)
      let sheet
      let account = true
      let page = true
      let answerNote
      const note = new Promise(resolve => { answerNote = resolve })
      const rows = []
      const token = { userId: 'reader' }
      const scope = {
        currentUser: { value: { id: 'reader' } },
        otherUserId: { value: 'target' },
        item: { value: { id: 'target' } },
        seller: { value: { id: 'target' } },
        props: { event: { id: 'event' } },
        reported: { value: false },
        working: { value: false },
        mounted: true,
        threadEpoch: 1, postLoadEpoch: 1, homeAccountEpoch: 1, detailLoadEpoch: 1,
        plazaAccountEpoch: 1, sellerLoadEpoch: 1,
        captureAccountRequest: () => token,
        captureActiveAccountRequest: () => token,
        isAccountRequestCurrent: () => account,
        isThreadEpochCurrent: () => page,
        sellerRequestIsCurrent: () => page,
        awaitAuthReady: async () => {},
        requireAuth: () => true,
        askReportNote: () => note,
        reportTarget: async (...row) => { rows.push(row) },
        reportLoading: { show() {}, hide() {} },
        t: key => key,
        uni: { showActionSheet: options => { sheet = options }, showToast() {} },
      }
      const [open, leavePage] = new Function(...Object.keys(scope), `${compile(fn.getText(ast))}; return [${name}, () => {
        threadEpoch++; postLoadEpoch++; homeAccountEpoch++; detailLoadEpoch++; plazaAccountEpoch++; sellerLoadEpoch++; mounted = false
      }]`)(...Object.values(scope))
      await open(...args)
      const pending = sheet.success({ tapIndex: 0 })
      assert.deepEqual(rows, [])
      page = !changed
      account = changed !== true
      if (changed === 'page') leavePage()
      answerNote('One sentence.')
      await pending
      assert.deepEqual(rows, changed === true ? [] : [[
        path.includes('ChatThread') || path.includes('seller/') ? 'user'
          : path.includes('detail/') || path.includes('pages/index/') ? 'item' : 'post',
        'target', 'report.reasonSpam', 'One sentence.',
      ]])
    })
  }
}
