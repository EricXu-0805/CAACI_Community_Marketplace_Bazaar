import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import ts from '../node_modules/typescript/lib/typescript.js'

const source = await readFile(
  new URL('../src/pages/admin/index.vue', import.meta.url),
  'utf8',
)

function functionBlock(name, nextName) {
  const start = source.indexOf(`function ${name}`)
  const end = source.indexOf(`function ${nextName}`, start)
  assert.notEqual(start, -1, `${name} exists`)
  assert.notEqual(end, -1, `${nextName} follows ${name}`)
  return source.slice(start, end)
}

test('the current session token is visibly protected before revocation evidence can open', () => {
  assert.match(source, /function isCurrentAdminToken\(token: AdminTokenRow\): boolean[\s\S]*?whoami\.value\?\.token_id === token\.id/)
  assert.match(source, /v-if="isCurrentAdminToken\(token\)"[\s\S]*?admin\.currentToken/)
  assert.match(source, /disabled: isCurrentAdminToken\(token\) \|\| tokenMutationIds\.includes\(token\.id\) \|\| !tokenActionsReady/)
  assert.match(source, /isCurrentAdminToken\(token\) \? t\('admin\.currentTokenProtected'\) : t\('admin\.revokeToken'\)/)

  const open = functionBlock('openTokenRevoke', 'focusInvalidTokenRevokeEvidence')
  const confirm = functionBlock('confirmTokenRevoke', 'togglePin')
  assert.match(open, /isCurrentAdminToken\(token\)/)
  assert.match(confirm, /isCurrentAdminToken\(token\)/)
})

test('token inventory expiry uses the authoritative admin clock', () => {
  const status = functionBlock('tokenStatus', 'isCurrentAdminToken')
  assert.match(status, /Date\.parse\(token\.expires_at\) <= adminClockNow\(\)/)
  assert.doesNotMatch(status, /Date\.now\(\)/)
})

test('moderation writes are single-flight per action target and expose disabled controls', () => {
  assert.match(source, /const moderationMutationKeys = ref<string\[\]>\(\[\]\)/)
  assert.match(source, /function beginModerationMutation\(key: string\): boolean[\s\S]*?if \(moderationMutationBusy\(key\)\) return false[\s\S]*?moderationMutationKeys\.value = \[\.\.\.moderationMutationKeys\.value, key\]/)
  assert.match(source, /moderationMutationKeys\.value = \[\]/)

  for (const [name, nextName, keyHelper] of [
    ['resolveTargetReports', 'adminProfileTarget', 'reportMutationKey'],
    ['onTakedownContent', 'openUser', 'takedownMutationKey'],
    ['onLiftSuspension', 'onBanPrompt', 'liftMutationKey'],
    ['onBanPrompt', 'fmtTime', 'banMutationKey'],
  ]) {
    const block = functionBlock(name, nextName)
    assert.match(block, new RegExp(`const mutationKey = ${keyHelper}\\(`), name)
    assert.match(block, /beginModerationMutation\(mutationKey\)/, name)
    assert.match(block, /finally[\s\S]*?endModerationMutation\(mutationKey\)/, name)
  }

  assert.match(source, /disabled: reportMutationBusy\(g\)/)
  assert.match(source, /disabled: takedownMutationBusy\(detailRow\)/)
  assert.match(source, /disabled: liftMutationBusy\((?:s|detailRow)\)/)
  assert.match(source, /disabled: banMutationBusy\((?:u\.id|la\.id|w\.profile_id|detailRow\.target_user_id)\)/)
})

test('the action-target lock rejects a second dispatch until the first releases', () => {
  const start = source.indexOf('const moderationMutationKeys')
  const end = source.indexOf('\nconst warnings', start)
  assert.notEqual(start, -1)
  assert.notEqual(end, -1)
  const javascript = ts.transpileModule(source.slice(start, end), {
    compilerOptions: { module: ts.ModuleKind.None, target: ts.ScriptTarget.ES2022 },
  }).outputText
  const locks = Function(
    'ref',
    `${javascript}; return { moderationMutationBusy, beginModerationMutation, endModerationMutation, reportMutationKey, banMutationKey }`,
  )(value => ({ value }))

  const report = { target_type: 'item', target_id: 'target-a' }
  const reportKey = locks.reportMutationKey(report)
  assert.equal(locks.beginModerationMutation(reportKey), true)
  assert.equal(locks.moderationMutationBusy(reportKey), true)
  assert.equal(locks.beginModerationMutation(reportKey), false)
  assert.equal(locks.beginModerationMutation(locks.banMutationKey('target-a')), true)
  locks.endModerationMutation(reportKey)
  assert.equal(locks.moderationMutationBusy(reportKey), false)
  assert.equal(locks.beginModerationMutation(reportKey), true)
})

test('partial photo removal shows a persistent warning instead of a complete-success toast', async () => {
  const javascript = ts.transpileModule(functionBlock('onTakedownContent', 'openUser'), {
    compilerOptions: { module: ts.ModuleKind.None, target: ts.ScriptTarget.ES2022 },
  }).outputText
  for (const pending of [true, false]) {
    const modals = [], toasts = []
    let released = false, refreshed = false
    const deps = {
      showModerationReason: options => modals.push(options),
      captureAdminSessionOwner: () => ({}), takedownMutationKey: () => 'target',
      moderationMutationBusy: () => false, isAdminSessionOwnerCurrent: () => true,
      moderationReasonOrNotify: () => 'spam', beginModerationMutation: () => true,
      boundedAuditField: value => value, reportKindWords: value => value, t: key => key,
      endModerationMutation: () => { released = true },
      apiPost: async (body, owner, apply) => {
        assert.equal(body.action, 'takedown_content')
        const result = { media_cleanup_pending: pending }
        await apply(result)
        return result
      },
      closeDetail: () => {}, activeTab: { value: 'reports' },
      detailReportFor: () => null, showRemovedInDetail: async () => {},
      loadTab: async () => { refreshed = true }, loadStats: async () => {},
      showAdminRequestError: error => { throw error },
      uni: { showModal: options => modals.push(options), showToast: options => toasts.push(options) },
    }
    const run = Function(...Object.keys(deps), `${javascript}; return onTakedownContent;`)(...Object.values(deps))
    run({ target_type: 'item', target_id: 'synthetic-target' })
    await modals[0].success({ confirm: true, content: 'spam' })
    assert.equal(refreshed, true)
    assert.equal(released, true)
    if (pending) {
      assert.equal(toasts.length, 0)
      assert.equal(modals[1].title, 'admin.takedownMediaPendingTitle')
      assert.equal(modals[1].showCancel, false)
    } else {
      assert.equal(modals.length, 1)
      assert.equal(toasts[0].title, 'admin.toastTakedownDone')
    }
  }
})

test('a removal somebody else was faster with reads the open tab again; another refusal is only told', async () => {
  // A whole function, async or not, from its first line to its closing brace at the start of a line.
  const whole = name => {
    const at = source.search(new RegExp(`(?:async )?function ${name}\\(`))
    assert.notEqual(at, -1, `${name} exists`)
    return source.slice(at, source.indexOf('\n}\n', at) + 2)
  }
  // The real goneMeanwhile of item 4 c and the check it asks whether the panel shows this target.
  const javascript = ts.transpileModule([
    functionBlock('onTakedownContent', 'openUser'), whole('detailReportFor'), whole('goneMeanwhile'),
    whole('shownPanel'), whole('closeDetailIfStill'),
  ].join('\n'), {
    compilerOptions: { module: ts.ModuleKind.None, target: ts.ScriptTarget.ES2022 },
  }).outputText
  const remove = async (refusal, sessionEnds = false, shown = null) => {
    const seen = [], owner = { key: 'synthetic' }
    let ask, current = true
    const deps = {
      detailOpen: { value: !!shown }, detailKind: { value: 'report' }, detailRow: { value: shown },
      detailTargetId: { value: shown ? shown.id : '' },
      showRemovedInDetail: async row => {
        assert.equal(row, shown)
        seen.push('panel read again')
      },
      showModerationReason: options => { ask = options },
      captureAdminSessionOwner: () => owner, takedownMutationKey: () => 'target',
      moderationMutationBusy: () => false, isAdminSessionOwnerCurrent: () => current,
      moderationReasonOrNotify: () => 'spam', beginModerationMutation: () => true,
      boundedAuditField: value => value, reportKindWords: value => value, t: key => key,
      endModerationMutation: () => seen.push('unlocked'),
      apiPost: async () => {
        seen.push('write')
        current = !sessionEnds
        throw new Error(refusal)
      },
      closeDetail: () => seen.push('detail closed'), activeTab: { value: 'community_posts' },
      // Told to throw, it would leave its own failure to the caller.
      loadTab: async (tab, asked, throwOnError = false) => {
        assert.equal(asked, owner)
        assert.equal(throwOnError, false)
        seen.push(`read ${tab}`)
      },
      loadStats: async () => {},
      showAdminRequestError: (error, fallback) => seen.push(fallback),
      uni: { showModal: () => assert.fail('no dialog'), showToast: options => seen.push(options.title) },
    }
    const run = Function(...Object.keys(deps), `${javascript}; return onTakedownContent;`)(...Object.values(deps))
    run({ target_type: 'post', target_id: 'synthetic-target' })
    await ask.success({ confirm: true, content: 'spam' })
    return seen
  }
  assert.deepEqual(await remove('admin_mutation_not_found'), [
    'write', 'detail closed', 'admin.toastContentGone', 'read community_posts', 'unlocked',
  ])
  // A panel that shows this target's report stays open and reads it again (item 3 c).
  const report = { id: 'synthetic-report', target_type: 'post', target_id: 'synthetic-target' }
  assert.deepEqual(await remove('admin_mutation_not_found', false, report), [
    'write', 'admin.toastContentGone', 'read community_posts', 'panel read again', 'unlocked',
  ])
  assert.deepEqual(await remove('admin_mutation_conflict'), ['write', 'admin.toastTakedownFailed', 'unlocked'])
  // Locked or signed in with another token meanwhile: nothing of the new session is closed or read.
  assert.deepEqual(await remove('admin_mutation_not_found', true), ['write', 'admin.toastTakedownFailed'])
})
