import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'

/*
 * The list of people a member has blocked is read as a whole, and a read can be on its way while the
 * member blocks or unblocks somebody. Its answer is then older than what the member has just done:
 * it must not show a blocked person's replies and listings again, nor hide somebody just unblocked.
 *
 * The shipped useModeration runs here with the shipped account scope. The server answers a read with
 * the rows it has when the request arrives, however late a test lets that answer through.
 */
const source = path => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8')
let loadId = 0
const moduleUrl = code => `data:text/javascript;base64,${Buffer.from(ts.transpileModule(code, {
  compilerOptions: { module: ts.ModuleKind.ES2022, target: ts.ScriptTarget.ES2022 },
}).outputText).toString('base64')}#${loadId}`

const READER = 'reader'
const BOB = 'bob'
const CAROL = 'carol'
const bounded = { timeout: 4000 }

async function load(...blocked) {
  loadId += 1
  const server = { rows: new Set(blocked), reads: 0, holdNext: false, refuse: null, held: [] }
  const answer = async steps => {
    const step = name => steps.find(([called]) => called === name)
    const filter = column => steps.find(([called, name]) => called === 'eq' && name === column)?.[2]
    const write = step('insert') || step('delete')
    if (write && server.refuse) return { data: null, error: server.refuse }
    if (step('insert')) server.rows.add(step('insert')[1].blocked_id)
    if (step('delete')) server.rows.delete(filter('blocked_id'))
    if (write) return { data: null, error: null }
    server.reads += 1
    const found = { data: [...server.rows].map(blocked_id => ({ blocked_id })), error: null }
    if (!server.holdNext) return found
    server.holdNext = false
    return new Promise(resolve => {
      server.held.push({ release: (instead = found) => resolve(instead) })
      server.noteAsked()
    })
  }
  // The next read waits until the test releases it. Resolves once the request has arrived.
  server.hold = () => {
    server.holdNext = true
    return new Promise(resolve => { server.noteAsked = resolve })
  }
  let signedIn = READER
  globalThis.__blockListTest = {
    auth: { getSession: async () => ({ data: { session: signedIn ? { user: { id: signedIn } } : null } }) },
    from(table) {
      assert.equal(table, 'blocks')
      const steps = []
      const chain = new Proxy({}, {
        get: (_, name) => name === 'then'
          ? (resolve, reject) => answer(steps).then(resolve, reject)
          : (...args) => { steps.push([name, ...args]); return chain },
      })
      return chain
    },
  }
  const scopeUrl = moduleUrl(source('composables/accountScope.ts'))
  const scope = await import(scopeUrl)
  const { useModeration } = await import(moduleUrl(source('composables/useModeration.ts')
    .replace("'vue'", `'${import.meta.resolve('vue')}'`)
    .replace("'./useSupabase'", `'${moduleUrl('export const useSupabase = () => ({ supabase: globalThis.__blockListTest })')}'`)
    .replace("'./accountScope'", `'${scopeUrl}'`)))
  const signIn = userId => { signedIn = userId; scope.transitionAccount(userId) }
  signIn(READER)
  const moderation = useModeration()
  return { server, moderation, signIn, blocked: () => [...moderation.blockedIds.value].sort() }
}
test.afterEach(() => { delete globalThis.__blockListTest })

test('a read that began before somebody was blocked does not show them again', bounded, async () => {
  const h = await load(CAROL)
  const asked = h.server.hold()
  const reading = h.moderation.loadBlockedIds()
  await asked
  await h.moderation.blockUser(BOB)
  assert.deepEqual(h.blocked(), [BOB])
  h.server.held[0].release()
  assert.deepEqual(await reading, { ok: true, userId: READER, cached: false })
  assert.deepEqual(h.blocked(), [BOB, CAROL])
  assert.equal(h.server.reads, 2)
  // What the second read brought stands for the account: nothing is asked for again.
  assert.deepEqual(await h.moderation.ensureLoaded(), { ok: true, userId: READER, cached: true })
  assert.equal(h.server.reads, 2)
})

test('a read that began before somebody was unblocked does not hide them again', bounded, async () => {
  const h = await load(BOB, CAROL)
  await h.moderation.loadBlockedIds()
  assert.deepEqual(h.blocked(), [BOB, CAROL])
  const asked = h.server.hold()
  const reading = h.moderation.loadBlockedIds()
  await asked
  await h.moderation.unblockUser(BOB)
  assert.deepEqual(h.blocked(), [CAROL])
  h.server.held[0].release()
  assert.deepEqual(await reading, { ok: true, userId: READER, cached: false })
  assert.deepEqual(h.blocked(), [CAROL])
  assert.equal(h.server.reads, 3)
})

test('somebody blocked while the list is read once more stays blocked too', bounded, async () => {
  const h = await load()
  const first = h.server.hold()
  const reading = h.moderation.loadBlockedIds()
  await first
  await h.moderation.blockUser(BOB)
  const second = h.server.hold()
  h.server.held[0].release()
  await Promise.race([second, reading])
  assert.equal(h.server.held.length, 2)
  await h.moderation.blockUser(CAROL)
  h.server.held[1].release()
  await reading
  assert.deepEqual(h.blocked(), [BOB, CAROL])
  assert.equal(h.server.reads, 3)
})

test('a list that cannot be read once more says so, and what was just done stays', bounded, async () => {
  const h = await load()
  const first = h.server.hold()
  const reading = h.moderation.loadBlockedIds()
  await first
  await h.moderation.blockUser(BOB)
  const second = h.server.hold()
  h.server.held[0].release()
  await Promise.race([second, reading])
  assert.equal(h.server.held.length, 2)
  const error = { message: 'down' }
  h.server.held[1].release({ data: null, error })
  assert.deepEqual(await reading, { ok: false, reason: 'load_failed', error })
  assert.deepEqual(h.blocked(), [BOB])
})

test('a write that was refused changes nothing, and the read it met is not made again', bounded, async () => {
  const h = await load(CAROL)
  const asked = h.server.hold()
  const reading = h.moderation.loadBlockedIds()
  await asked
  h.server.refuse = { code: '42501', message: 'refused' }
  await assert.rejects(h.moderation.blockUser(BOB), { message: 'refused' })
  await assert.rejects(h.moderation.unblockUser(CAROL), { message: 'refused' })
  h.server.held[0].release()
  assert.deepEqual(await reading, { ok: true, userId: READER, cached: false })
  assert.deepEqual([h.blocked(), h.server.reads], [[CAROL], 1])
})

test('a read of the account before is neither stored nor made again for the next one', bounded, async () => {
  const h = await load(CAROL)
  const asked = h.server.hold()
  const reading = h.moderation.loadBlockedIds()
  await asked
  await h.moderation.blockUser(BOB)
  h.signIn('other-reader')
  assert.deepEqual(h.blocked(), [])
  h.server.held[0].release()
  assert.deepEqual(await reading, { ok: false, reason: 'account_changed' })
  assert.deepEqual([h.blocked(), h.server.reads], [[], 1])
})
