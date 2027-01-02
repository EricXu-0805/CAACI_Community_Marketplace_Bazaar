import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import ts from '../node_modules/typescript/lib/typescript.js'

const source = await readFile(new URL('../src/pages/admin/index.vue', import.meta.url), 'utf8')

function functionSource(name) {
  const start = source.indexOf(`function ${name}`)
  assert.notEqual(start, -1, `${name} exists`)
  let depth = 0
  let quote = ''
  let escaped = false
  for (let index = source.indexOf('{', start); index < source.length; index += 1) {
    const char = source[index]
    if (quote) {
      if (escaped) escaped = false
      else if (char === '\\') escaped = true
      else if (char === quote) quote = ''
      continue
    }
    if (char === "'" || char === '"' || char === '`') quote = char
    else if (char === '{') depth += 1
    else if (char === '}' && --depth === 0) {
      return `${source.slice(start - 6, start) === 'async ' ? 'async ' : ''}${source.slice(start, index + 1)}`
    }
  }
  throw new Error(`unterminated ${name}`)
}

const deferred = () => {
  let resolve, reject
  const promise = new Promise((yes, no) => { resolve = yes; reject = no })
  return { promise, resolve, reject }
}
const target = n => `70410000-0000-4000-8000-${String(n).padStart(12, '0')}`
const row = n => ({
  id: target(n), reporter_nickname: `Reporter ${n}`, reason: `reason-${n}`, note: null,
  status: 'pending', created_at: '2026-12-23T00:00:00Z', total_count: 1,
})

function harness(read) {
  const state = Object.fromEntries(Object.entries({
    detailOpen: false, detailLoading: false, detailKind: '', detailRow: null,
    detailError: false, detailReports: [], detailReportsError: false, detailTargetId: '',
    detailSanctions: null, detailSanctionsError: false, detailSanctionsExpanded: false,
    detailRemoved: false, reasonPrompt: null,
  }).map(([key, value]) => [key, { value }]))
  const script = [
    "const adminKey = { value: 'first' }; const unlocked = { value: true }; let adminSessionEpoch = 0;",
    'let detailDialogOpener = null; let reasonFocusHandOff = null;',
    source.slice(source.indexOf('let adminRequestEpoch = 0'), source.indexOf('\nfunction showAdminRequestError')),
    ...['ADMIN_UUID_PATTERN', 'ADMIN_ISO_TIMESTAMP_PATTERN'].map(name => source.match(new RegExp(`const ${name} = [^\\n]+`))[0]),
    ...[
      'hasExactAdminKeys', 'isAdminPlainObject', 'isAdminUuid', 'isNullableAdminString',
      'isAdminSafeInteger', 'isAdminIsoTimestamp', 'isStrictAdminRows', 'isStrictTargetReportRow',
      'isNullableAdminTimestamp', 'isPermanentSuspensionEnd', 'isAdminSuspensionEnd', 'isStrictSanctionRow', 'readSanctions',
      'loadAdminDetail', 'closeDetail',
    ].map(functionSource),
  ].join('\n')
  const javascript = ts.transpileModule(script, {
    compilerOptions: { module: ts.ModuleKind.None, target: ts.ScriptTarget.ES2022 },
  }).outputText
  const dependencies = {
    ...state, apiGet: read, activeAdminElement: () => null,
    showAdminRequestError: () => {}, t: key => key,
  }
  const api = Function(...Object.keys(dependencies), `${javascript}; return {
    loadAdminDetail, closeDetail,
    changeAccount() { adminSessionEpoch += 1; adminKey.value = 'second'; }
  }`)(...Object.values(dependencies))
  return { ...api, state }
}

function controlledRead() {
  const started = deferred()
  const pending = deferred()
  const read = async query => {
    if (query.resource === 'report') return { ...row(Number(query.id.slice(-1))), target_type: 'item', target_id: query.id }
    assert.equal(query.resource, 'target_reports')
    assert.equal(query.limit, '100')
    if (query.target_id === target(1)) {
      started.resolve()
      return pending.promise
    }
    return [row(2)]
  }
  return { read, started, pending }
}

test('a pending or failed supplemental read never blocks the primary detail', { timeout: 5000 }, async () => {
  const control = controlledRead()
  const h = harness(control.read)
  const load = h.loadAdminDetail('report', target(1))
  await control.started.promise
  assert.equal(h.state.detailLoading.value, false)
  assert.equal(h.state.detailRow.value.target_id, target(1))
  control.pending.reject(new Error('unavailable'))
  await load
  assert.equal(h.state.detailReportsError.value, true)
  assert.equal(h.state.detailError.value, false)
  assert.equal(h.state.detailRow.value.target_id, target(1))
})

for (const outcome of ['success', 'failure']) {
  test(`an older report ${outcome} cannot replace the current list`, { timeout: 5000 }, async () => {
    const control = controlledRead()
    const h = harness(control.read)
    const previous = h.loadAdminDetail('report', target(1))
    await control.started.promise
    await h.loadAdminDetail('report', target(2))
    if (outcome === 'success') control.pending.resolve([row(1)])
    else control.pending.reject(new Error('unavailable'))
    await previous
    assert.deepEqual(h.state.detailReports.value, [row(2)])
    assert.equal(h.state.detailReportsError.value, false)
    assert.equal(h.state.detailRow.value.target_id, target(2))
  })
}

test('an account switch invalidates an in-flight list even for the same report', { timeout: 5000 }, async () => {
  const control = controlledRead()
  const h = harness(control.read)
  const previous = h.loadAdminDetail('report', target(1))
  await control.started.promise
  h.changeAccount()
  control.pending.resolve([row(1)])
  await previous
  assert.deepEqual(h.state.detailReports.value, [])
  assert.equal(h.state.detailReportsError.value, false)
})

test('closing clears the loaded list and ignores a late result', { timeout: 5000 }, async () => {
  const control = controlledRead()
  const h = harness(control.read)
  await h.loadAdminDetail('report', target(2))
  assert.deepEqual(h.state.detailReports.value, [row(2)])
  h.closeDetail()
  assert.deepEqual(h.state.detailReports.value, [])
  const pending = h.loadAdminDetail('report', target(1))
  await control.started.promise
  h.closeDetail()
  control.pending.resolve([row(1)])
  await pending
  assert.deepEqual(h.state.detailReports.value, [])
  assert.equal(h.state.detailOpen.value, false)
})
