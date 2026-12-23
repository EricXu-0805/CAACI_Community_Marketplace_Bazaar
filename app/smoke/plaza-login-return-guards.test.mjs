import assert from 'node:assert/strict'
import test from 'node:test'
import { bounded, DRAFT, fixture, held, UPDATE } from './helpers/plaza-login-return-harness.mjs'

test('restoration waits for the block list before its by-id read', bounded, async () => {
  const h = fixture()
  const gate = held()
  h.moderation = gate.read
  const restored = h.restore(DRAFT)
  await gate.asked
  assert.deepEqual(h.reads, [])
  assert.equal(h.commentingPost.value, null)
  h.blockedIds.value.add(UPDATE.user_id)
  gate.release({ ok: true })
  await restored
  assert.deepEqual(h.reads, [UPDATE.id])
  assert.equal(h.commentingPost.value, null)
  assert.equal(h.dialogs[0]?.title, 'plaza.replyDraftPostGone')
  assert.equal(h.dialogs[0]?.content, DRAFT.text)
})

test('an unreadable block list cannot be treated as an empty block list', async () => {
  const h = fixture()
  h.moderation = async () => ({ ok: false, reason: 'load_failed' })
  await h.restore(DRAFT)
  assert.deepEqual(h.reads, [])
  assert.equal(h.commentingPost.value, null)
  assert.equal(h.dialogs[0]?.title, 'error.loadFailed')
  assert.equal(h.dialogs[0]?.content, DRAFT.text)
})

test('an account change while reading blocks ends the old restoration', bounded, async () => {
  const h = fixture()
  const gate = held()
  h.moderation = gate.read
  const restored = h.restore(DRAFT)
  await gate.asked
  h.changeAccount()
  gate.release({ ok: true })
  await restored
  assert.deepEqual(h.reads, [])
  assert.equal(h.commentingPost.value, null)
  assert.deepEqual(h.dialogs, [])
})

test('an account change during a by-id read never opens or reveals the old draft', bounded, async () => {
  const h = fixture()
  const post = held()
  h.post = post.read
  const restored = h.restore(DRAFT)
  await post.asked
  h.changeAccount()
  post.release(UPDATE)
  await restored
  assert.equal(h.commentingPost.value, null)
  assert.equal(h.commentText.value, '')
  assert.deepEqual(h.dialogs, [])
})
