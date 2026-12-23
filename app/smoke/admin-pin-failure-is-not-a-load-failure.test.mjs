import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import ts from '../node_modules/typescript/lib/typescript.js'

/*
 * Pinning a post is a write. When the server refused it, the console said
 * "Load failed": the sentence for a list that could not be read, under a list
 * that had just been read and was still on screen. The owner was left to work
 * out whether the post was pinned.
 *
 * Everything that reaches the fallback is a refusal made before anything was
 * written. An outcome that is not known locks the console with its own
 * sentence, and so does a reload that fails after the write went through, so
 * "nothing changed" is true of every case the fallback speaks for.
 *
 * The page's own functions run here, against a transport that answers what the
 * case says. `t` returns the key it was asked for, so what is compared is the
 * key and never a sentence.
 */

const source = await readFile(new URL('../src/pages/admin/index.vue', import.meta.url), 'utf8')

function pageFunction(name, nextName) {
  const start = source.search(new RegExp(`^(?:async )?function ${name}\\(`, 'm'))
  const end = source.indexOf(`\nfunction ${nextName}(`, start)
  assert.ok(start !== -1 && end > start, `admin/index.vue no longer declares ${name} before ${nextName}`)
  return ts.transpileModule(source.slice(start, end), {
    compilerOptions: { target: ts.ScriptTarget.ES2022 },
  }).outputText
}

class AdminSessionChangedError extends Error {
  constructor() {
    super('admin_session_changed')
    this.name = 'AdminSessionChangedError'
  }
}

/* One confirmed tap on a post's pin control, answered by `answer`. */
async function confirmPin(answer) {
  const owner = { key: 'owner-key' }
  const toasts = []
  const writes = []
  let reloads = 0
  const scope = {
    AdminSessionChangedError,
    t: key => key,
    uni: {
      showToast: toast => toasts.push(toast.title),
      showModal: options => { scope.modal = options },
    },
    isAdminSessionChangedError: err => err instanceof AdminSessionChangedError,
    isCampusRefusal: () => false,
    campusErrorText: code => code,
    captureAdminSessionOwner: () => owner,
    isAdminSessionOwnerCurrent: candidate => candidate === owner,
    adminPostTarget: post => post.id,
    plazaWriteBusy: { value: false },
    pinMutationIds: { value: [] },
    loadPlaza: async () => { reloads += 1 },
    apiPost: async (body, _owner, applyDefinitiveResult) => {
      writes.push(body)
      const result = await answer()
      await applyDefinitiveResult(result)
      return result
    },
  }
  const { togglePin } = new Function(...Object.keys(scope), `
    ${pageFunction('showAdminRequestError', 'lockAdminAfterReplayedOutcome')}
    ${pageFunction('togglePin', 'adminPrefersReducedMotion')}
    return { togglePin }
  `)(...Object.values(scope))

  await togglePin({ id: 'post-1', is_pinned: false })
  assert.ok(scope.modal, 'pinning no longer asks before it writes')
  await scope.modal.success({ confirm: true })
  return { toasts, writes, reloads: () => reloads, busy: scope.pinMutationIds.value }
}

const refused = code => () => { throw new Error(code) }

test('a refused pin is told as a change that did not happen, not as a list that did not load', async () => {
  // Each of these is answered before the server writes anything, and none has a sentence of its own.
  for (const code of ['admin_mutation_not_found', 'admin_mutation_invalid', 'invalid_id', 'rate_limited']) {
    const attempt = await confirmPin(refused(code))
    assert.deepEqual(attempt.writes, [{ action: 'set_post_pinned', post_id: 'post-1', pinned: true }])
    assert.deepEqual(attempt.toasts, ['admin.toastUpdateFailed'], `${code} was told as ${attempt.toasts}`)
  }
})

test('a refused pin still rereads the list and frees the row', async () => {
  // The control for the handler's own recovery: the row on screen has to be the server's, and
  // the next tap has to be possible.
  const attempt = await confirmPin(refused('admin_mutation_not_found'))
  assert.equal(attempt.reloads(), 1)
  assert.deepEqual(attempt.busy, [])
})

test('a refusal the console has a sentence for keeps that sentence', async () => {
  // The control. Without it the first test is satisfied by saying one thing about every failure.
  for (const [code, key] of [
    ['admin_mutation_conflict', 'admin.toastMutationConflict'],
    ['admin_capability_denied', 'admin.errCapabilityDenied'],
    ['post_not_topic', 'admin.errNotTopic'],
    ['admin_read_stale', 'admin.readWriteBlocked'],
  ]) {
    assert.deepEqual((await confirmPin(refused(code))).toasts, [key], code)
  }
})

test('a pin that went through, and a console that locked, say nothing here', async () => {
  const done = await confirmPin(async () => ({ ok: true }))
  assert.deepEqual(done.toasts, [])
  assert.equal(done.reloads(), 1)
  assert.deepEqual(done.busy, [])

  // Locking the console tells the owner why in its own toast and throws this; a second
  // sentence from the pin handler would sit on top of it.
  const locked = await confirmPin(() => { throw new AdminSessionChangedError() })
  assert.deepEqual(locked.toasts, [])
})
