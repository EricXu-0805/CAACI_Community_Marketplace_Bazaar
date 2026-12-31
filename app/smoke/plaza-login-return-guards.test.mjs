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

for (const [text, told] of [[DRAFT.text, 'plaza.replyTargetBlocked'], ['', 'plaza.blockedAuthor']]) {
  test(`a reply target by somebody the reader has blocked is not answered, and ${text ? 'the restored text stays' : 'an empty box says only who that is'}`, async () => {
    const h = fixture()
    h.blockedIds.value.add(ANSWERED.user_id)
    await h.restore({ ...DRAFT, text })
    assert.deepEqual(h.toasts, [{ title: told, icon: 'none', duration: 3500 }])
    assert.deepEqual([h.commentText.value, h.replyTo.value, h.held()], [text, null, false])
    await h.send()
    assert.deepEqual(h.created, text ? [{ postId: UPDATE.id, text, parentId: null, replyToId: null }] : [])
  })
}

/*
 * FA2: the text is in the box before the replies are read, and the reply it answered is known only
 * once they are. Send in between used to send it to the update itself. NESTED answers the reply at
 * the head of its thread, so a reply to it goes under that head and names NESTED as the one answered.
 */
const NESTED = { ...ANSWERED, parent_comment_id: 'thread-head' }
const toUpdate = (text, postId = UPDATE.id) => ({ postId, text, parentId: null, replyToId: null })
const toNested = text => ({ postId: UPDATE.id, text: `@Author ${text}`, parentId: 'thread-head', replyToId: NESTED.id })
const unreadable = async () => { throw new Error('the replies cannot be read') }
// One turn of the event loop: everything the page chained on an answer has run by then.
const turn = () => new Promise(resolve => setImmediate(resolve))

test('Send does not send while the answered reply is still being looked up, and then sends to it', bounded, async () => {
  const h = fixture()
  const replies = held()
  h.replies = replies.read
  const restored = h.restore(DRAFT)
  await replies.asked
  // The text is in the box, the replies are on their way, and the reader taps Send.
  await h.send()
  assert.deepEqual(h.created, [], 'nothing is sent before the answered reply has been looked up')
  assert.deepEqual(
    [h.commentText.value, h.commentSubmitting.value, h.commentingPost.value?.id],
    [DRAFT.text, false, UPDATE.id],
  )
  replies.release([NESTED])
  await restored
  assert.equal(h.replyTo.value?.id, NESTED.id)
  assert.equal(h.commentText.value, DRAFT.text)
  await h.send()
  assert.deepEqual(h.created, [toNested(DRAFT.text)])
  assert.deepEqual([h.commentText.value, h.replyTo.value], ['', null])
})

test('when the answered reply turns out to be gone the reader is told, and Send then sends to the update', bounded, async () => {
  const h = fixture()
  const replies = held()
  h.replies = replies.read
  const restored = h.restore(DRAFT)
  await replies.asked
  await h.send()
  replies.release([])
  await restored
  assert.deepEqual(h.created, [])
  assert.deepEqual(h.toasts.map(toast => toast.title), ['plaza.replyTargetGone'])
  assert.deepEqual([h.commentText.value, h.replyTo.value], [DRAFT.text, null])
  await h.send()
  assert.deepEqual(h.created, [toUpdate(DRAFT.text)])
})

test('when the replies cannot be read the returned draft is sent as it stands', async () => {
  const h = fixture()
  h.replies = unreadable
  await h.restore(DRAFT)
  assert.deepEqual([h.commentsError.value, h.commentText.value, h.replyTo.value], [true, DRAFT.text, null])
  await h.send()
  assert.deepEqual(h.created, [toUpdate(DRAFT.text)])
})

test('reading the replies again holds Send again, and the draft then goes to the answered reply', bounded, async () => {
  const h = fixture()
  h.replies = unreadable
  await h.restore(DRAFT)
  const replies = held()
  h.replies = replies.read
  h.readAgain()
  await replies.asked
  await h.send()
  assert.deepEqual(h.created, [])
  assert.equal(h.commentText.value, DRAFT.text)
  replies.release([NESTED])
  await turn()
  assert.equal(h.replyTo.value?.id, NESTED.id)
  await h.send()
  assert.deepEqual(h.created, [toNested(DRAFT.text)])
})

// Only a returned draft that answered a reply waits. Every other send goes out while the replies load.
for (const [what, open] of [
  ['a returned draft that answered the update itself', h => h.restore({ ...DRAFT, replyToId: null })],
  ['a sheet the reader opened by a tap', h => h.open(UPDATE)],
]) {
  test(`${what} is sent while its replies are still loading`, bounded, async () => {
    const h = fixture()
    const replies = held()
    h.replies = replies.read
    const opened = open(h)
    await replies.asked
    assert.equal(h.held(), false, 'no reply is being looked up for it, so Send is not shown as waiting')
    h.commentText.value = 'Sent while the replies load'
    await h.send()
    assert.deepEqual(h.created, [toUpdate('Sent while the replies load')])
    replies.release([NESTED])
    await opened
    assert.equal(h.replyTo.value, null)
  })
}

test('a later sheet is not held by the reply an earlier sheet was waiting for', bounded, async () => {
  const h = fixture()
  const first = held()
  h.replies = first.read
  const restored = h.restore(DRAFT)
  await first.asked
  h.close()
  const second = held()
  h.replies = second.read
  const opened = h.open({ ...UPDATE, id: 'another-update' })
  await second.asked
  h.commentText.value = 'A reply in the later sheet'
  await h.send()
  assert.deepEqual(h.created, [toUpdate('A reply in the later sheet', 'another-update')])
  first.release([NESTED])
  second.release([])
  await Promise.all([restored, opened])
  assert.equal(h.replyTo.value, null)
})

/*
 * Round 3 of the review, all three on the wait that FA2 added.
 * GA1: the reader may have opened the update's sheet themselves while the draft was on its way.
 * GA2: once a send starts, whatever it sends, the returned draft no longer waits for a reply.
 * GA3: the wait shows. held() is the page's own flag for its Send button.
 */
test('a sheet the reader opened themselves while the draft was on its way gets the answered reply when its replies arrive', bounded, async () => {
  const h = fixture()
  const byId = held()
  const replies = held()
  h.post = byId.read
  h.replies = replies.read
  const restored = h.restore(DRAFT)
  await byId.asked
  // The update is being read by its id. Meanwhile the reader finds it and opens its sheet.
  const opened = h.open(UPDATE)
  await replies.asked
  byId.release(UPDATE)
  await restored
  // The sheet stays as the reader opened it, with the text in its box and its replies on their way.
  assert.deepEqual([h.commentText.value, h.loadingComments.value, h.replyTo.value], [DRAFT.text, true, null])
  await h.send()
  assert.deepEqual(h.created, [])
  replies.release([NESTED])
  await opened
  assert.equal(h.replyTo.value?.id, NESTED.id, 'the answered reply is set when that sheet\'s replies arrive')
  await h.send()
  assert.deepEqual(h.created, [toNested(DRAFT.text)])
})

test('sending the returned text as it stands ends the wait for the reply it answered', bounded, async () => {
  const h = fixture()
  h.replies = unreadable
  await h.restore(DRAFT)
  await h.send()
  assert.deepEqual(h.created, [toUpdate(DRAFT.text)])
  // The reader writes something new and reads the replies again. They are held.
  const replies = held()
  h.replies = replies.read
  h.readAgain()
  await replies.asked
  h.commentText.value = 'A reply written afterwards'
  await h.send()
  assert.deepEqual(
    h.created, [toUpdate(DRAFT.text), toUpdate('A reply written afterwards')],
    'the returned draft has gone out, so the reload holds nothing',
  )
  replies.release([NESTED])
  await turn()
  assert.equal(h.replyTo.value, null, 'the reply the sent draft answered is not put on what is written next')
})

test('the page marks Send as held while the answered reply is being looked up, and only then', bounded, async () => {
  const h = fixture()
  assert.equal(h.held(), false)
  const replies = held()
  h.replies = replies.read
  const restored = h.restore(DRAFT)
  await replies.asked
  assert.equal(h.held(), true, 'Send is shown as waiting while the replies are on their way')
  replies.release([NESTED])
  await restored
  assert.equal(h.held(), false)
  assert.equal(h.replyTo.value?.id, NESTED.id)
})

test('a failed read, a reload and a closed sheet each move the held mark with them', bounded, async () => {
  const h = fixture()
  h.replies = unreadable
  await h.restore(DRAFT)
  assert.equal(h.held(), false, 'the replies could not be read: the text can be sent as it stands')
  const replies = held()
  h.replies = replies.read
  h.readAgain()
  await replies.asked
  assert.equal(h.held(), true, 'the replies are on their way again, and the answered reply with them')
  h.close()
  assert.equal(h.held(), false, 'a closed sheet holds nothing')
  replies.release([NESTED])
  await turn()
  assert.deepEqual([h.held(), h.replyTo.value], [false, null])
})
