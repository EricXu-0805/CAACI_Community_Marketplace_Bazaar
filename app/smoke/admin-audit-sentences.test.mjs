import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import ts from 'typescript'

/*
 * The audit log gives each kind of entry a sentence in the reader's language. fmtAuditEvent runs here
 * by itself with the real dictionaries: every sentence names who acted, the short id and the reason.
 */
const appRoot = new URL('../', import.meta.url)
const [admin, communityPost, zhSource, enSource] = await Promise.all([
  readFile(new URL('src/pages/admin/index.vue', appRoot), 'utf8'),
  readFile(new URL('src/utils/communityPost.ts', appRoot), 'utf8'),
  readFile(new URL('src/composables/i18n/messages/zh.ts', appRoot), 'utf8'),
  readFile(new URL('src/composables/i18n/messages/en.ts', appRoot), 'utf8'),
])

const javascript = (code, module = ts.ModuleKind.None) => ts.transpileModule(code, {
  compilerOptions: { module, target: ts.ScriptTarget.ES2022 },
}).outputText

function dictionary(code) {
  const exports = {}
  Function('exports', javascript(code, ts.ModuleKind.CommonJS))(exports)
  return exports.default
}

const words = { zh: dictionary(zhSource), en: dictionary(enSource) }
const categories = communityPost.slice(
  communityPost.indexOf('export const POST_CATEGORIES'),
  communityPost.indexOf('\nexport type PostCategory'),
).replace('export const', 'const')
const audit = admin.slice(admin.indexOf('type SafeAuditField'), admin.indexOf('\nasync function setTab'))

function formatter(lang) {
  const t = (key, params = {}) => String(words[lang][key] ?? key)
    .replace(/\{(\w+)\}/g, (whole, name) => (name in params ? String(params[name]) : whole))
  const fmtAuditEvent = Function(
    't',
    'MAX_AUDIT_FIELD_CHARS',
    `"use strict"; ${javascript(categories)}; ${javascript(audit)}; return fmtAuditEvent`,
  )(t, 160)
  return { t, fmtAuditEvent }
}

const ACTOR = 'Test moderator'
const TARGET = 'aaaa1111-0000-4000-8000-000000000001'
const POST = 'bbbb2222-0000-4000-8000-000000000002'
const EVENT = 'cccc3333-0000-4000-8000-000000000003'
const REASON = 'Synthetic reason for this test'
const row = (event_kind, details) => ({ event_kind, actor_nickname: ACTOR, target_id: TARGET, details })

const cases = [
  ['content_restored', { target_type: 'comment', reason: REASON }, 'admin.audit.content_restored', t => ({ type: t('admin.kind.comment'), id: 'aaaa1111' })],
  ['post_lock_changed', { post_id: POST, locked: true, reason: REASON }, 'admin.audit.post_lock_changed', () => ({ id: 'bbbb2222' })],
  ['post_lock_changed', { post_id: POST, locked: false, reason: REASON }, 'admin.audit.post_lock_changed.off', () => ({ id: 'bbbb2222' })],
  ['post_category_changed', { post_id: POST, from: 'campus-life', to: 'local-deals', reason: REASON }, 'admin.audit.post_category_changed',
    t => ({ id: 'bbbb2222', from: t('plaza.category.campus-life'), to: t('plaza.category.local-deals') })],
  ['post_category_changed', { post_id: POST, from: null, to: 'local-deals', reason: REASON }, 'admin.audit.post_category_changed',
    t => ({ id: 'bbbb2222', from: '\u2014', to: t('plaza.category.local-deals') })],
  ['event_hidden', { event_id: EVENT, changed: true, reason: REASON }, 'admin.audit.event_hidden', () => ({ id: 'cccc3333' })],
  ['event_unhidden', { event_id: EVENT, changed: true, reason: REASON }, 'admin.audit.event_unhidden', () => ({ id: 'cccc3333' })],
  ['post_official_changed', { post_id: POST, official: true, reason: REASON }, 'admin.audit.post_official_changed', () => ({ id: 'bbbb2222' })],
  ['post_official_changed', { post_id: POST, official: false, reason: REASON }, 'admin.audit.post_official_changed.off', () => ({ id: 'bbbb2222' })],
  ['post_featured_changed', { post_id: POST, featured: true, reason: REASON }, 'admin.audit.post_featured_changed', () => ({ id: 'bbbb2222' })],
  ['post_featured_changed', { post_id: POST, featured: false, reason: REASON }, 'admin.audit.post_featured_changed.off', () => ({ id: 'bbbb2222' })],
  ['event_discussion_created', { event_id: EVENT, post_id: POST, created: true, reason: REASON }, 'admin.audit.event_discussion_created', () => ({ id: 'cccc3333' })],
]

for (const lang of ['zh', 'en']) {
  test(`each governance entry reads as a sentence with its id and reason in ${lang}`, () => {
    const { t, fmtAuditEvent } = formatter(lang)
    for (const [kind, details, key, params] of cases) {
      const shown = fmtAuditEvent(row(kind, details))
      const label = `${kind} ${JSON.stringify(details)}`
      assert.ok(shown.startsWith(`${t(key, { actor: ACTOR, ...params(t) })} `), `${label}: ${shown}`)
      assert.ok(shown.includes(REASON), label)
      for (const code of [kind, 'comment', 'campus-life', 'local-deals']) assert.ok(!shown.includes(code), `${label} shows ${code}`)
    }
  })

  test(`a warning, a closed group and a removal read as sentences in ${lang}`, () => {
    const { t, fmtAuditEvent } = formatter(lang)
    const warned = fmtAuditEvent({ ...row('ban_applied', { level: 1, reason: REASON }), target_nickname: 'Test member' })
    assert.equal(warned, t('admin.audit.warned', { actor: ACTOR, target: 'Test member', reason: REASON }))

    const closed = fmtAuditEvent(row('report_status_changed', { to: 'dismissed', bulk: true, target_type: 'post', affected: 2 }))
    assert.equal(closed, t('admin.audit.reportsClosed', { actor: ACTOR, id: 'aaaa1111', to: t('admin.state.dismissed') }))
    assert.ok(!closed.includes('dismissed'))

    const removed = fmtAuditEvent(row('content_takedown', { target_type: 'comment', reason: REASON }))
    assert.ok(removed.includes('aaaa1111') && removed.includes(REASON) && removed.includes(t('admin.kind.comment')), removed)
    assert.ok(!removed.includes('comment'), removed)
  })

  test(`an unknown kind keeps its bounded code in ${lang}`, () => {
    const { t, fmtAuditEvent } = formatter(lang)
    assert.equal(fmtAuditEvent(row('future_kind', {})), t('admin.auditDefault', { kind: 'future_kind', actor: ACTOR }))
  })
}

for (const lang of ['zh', 'en']) {
  test(`a change whose details do not say which way it went gets the general line in ${lang}`, () => {
    const { t, fmtAuditEvent } = formatter(lang)
    for (const [kind, flag] of [['post_lock_changed', 'locked'], ['post_official_changed', 'official'], ['post_featured_changed', 'featured']]) {
      for (const details of [{}, { post_id: POST, reason: REASON }, { post_id: POST, [flag]: 'false', reason: REASON }]) {
        assert.equal(fmtAuditEvent(row(kind, details)), t('admin.auditDefault', { kind, actor: ACTOR }), `${kind} ${JSON.stringify(details)}`)
      }
    }
  })
}
