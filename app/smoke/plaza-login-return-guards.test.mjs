import assert from 'node:assert/strict'
import test from 'node:test'
import { ANSWERED, bounded, DRAFT, fixture, held, UPDATE } from './helpers/plaza-login-return-harness.mjs'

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

// VA6: the sheet's replies are held until the test releases them. No timers are involved.
test('the restored text is visible before the explicitly held reply read finishes', bounded, async () => {
  const h = fixture()
  const replies = held()
  h.replies = replies.read
  const restored = h.restore(DRAFT)
  try {
    await replies.asked
    assert.equal(h.commentingPost.value?.id, UPDATE.id)
    assert.equal(h.loadingComments.value, true)
    assert.equal(h.commentText.value, DRAFT.text)
    assert.equal(h.replyTo.value, null, 'the reply target still needs validation')
  } finally {
    replies.release([ANSWERED])
    await restored
  }
  assert.equal(h.replyTo.value?.id, ANSWERED.id)
})

test('edits made while replies are held survive their explicitly released answer', bounded, async () => {
  const h = fixture()
  const replies = held()
  h.replies = replies.read
  const restored = h.restore(DRAFT)
  await replies.asked
  h.commentText.value = 'Edited while the replies were loading'
  replies.release([ANSWERED])
  await restored
  assert.equal(h.commentText.value, 'Edited while the replies were loading')
  assert.equal(h.replyTo.value?.id, ANSWERED.id)
  assert.equal(h.loadingComments.value, false)
})

test('closing the waiting sheet cancels its restored draft and reply target', bounded, async () => {
  const h = fixture()
  const replies = held()
  h.replies = replies.read
  const restored = h.restore(DRAFT)
  await replies.asked
  h.close()
  replies.release([ANSWERED])
  await restored
  assert.equal(h.commentingPost.value, null)
  assert.equal(h.commentText.value, '')
  assert.equal(h.replyTo.value, null)
})

for (const sameUpdate of [true, false]) {
  test(`a later sheet for ${sameUpdate ? 'the same' : 'another'} update never receives the old draft`, bounded, async () => {
    const h = fixture()
    const replies = held()
    h.replies = replies.read
    const restored = h.restore(DRAFT)
    await replies.asked
    h.close()
    h.replies = async () => [ANSWERED]
    await h.open(sameUpdate ? UPDATE : { ...UPDATE, id: 'another-update' })
    h.commentText.value = 'A new draft in the later sheet'
    replies.release([ANSWERED])
    await restored
    assert.equal(h.commentText.value, 'A new draft in the later sheet')
    assert.equal(h.replyTo.value, null)
  })
}

test('an account change during the reply read leaves the old draft cleared', bounded, async () => {
  const h = fixture()
  const replies = held()
  h.replies = replies.read
  const restored = h.restore(DRAFT)
  await replies.asked
  h.changeAccount()
  replies.release([ANSWERED])
  await restored
  assert.equal(h.commentingPost.value, null)
  assert.equal(h.commentText.value, '')
  assert.equal(h.replyTo.value, null)
  assert.deepEqual(h.dialogs, [])
})

test('a reply target that disappeared keeps the restored text and announces why', async () => {
  const h = fixture()
  h.replies = async () => []
  await h.restore(DRAFT)
  assert.equal(h.commentText.value, DRAFT.text)
  assert.equal(h.replyTo.value, null)
  assert.equal(h.toasts[0]?.title, 'plaza.replyTargetGone')
})
