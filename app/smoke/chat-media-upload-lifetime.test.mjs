import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'

const OWNER = '11111111-1111-4111-8111-111111111111'
const CONV = '22222222-2222-4222-8222-222222222222'
const MESSAGE = '33333333-3333-4333-8333-333333333333'
let sequence = 0
const deferred = () => {
  let resolve
  const promise = new Promise(done => { resolve = done })
  return { promise, resolve }
}

async function fixture(t, type) {
  const upload = deferred(), started = deferred()
  const state = { current: true, cleanup: [], uploads: [], review: [] }
  const key = `__chatMediaUpload${sequence++}`
  const bindings = {
    isAccountRequestCurrent: () => state.current,
    useSupabase: () => ({ supabase: {
      auth: { getSession: async () => ({ data: { session: { user: { id: OWNER }, access_token: 'initiating-account-token' } } }) },
      storage: { from: bucket => ({
        upload: async (path, blob) => {
          state.uploads.push({ bucket, path, blob })
          started.resolve()
          return upload.promise
        },
      }) },
    } }),
    compressImage: async file => file,
    detectImageMimeType: async () => 'image/jpeg',
    preferredSupabasePublicKey: () => 'sb_publishable_fixture',
    waitForChatVideoReview: async () => { state.review.push(type) },
    platformFetch: async (url, options) => {
      if (options?.method === 'DELETE') {
        state.cleanup.push({ url, options })
        return { ok: true }
      }
      return { blob: async () => new Blob(['fixture'], { type: type === 'image' ? 'image/jpeg' : 'video/mp4' }) }
    },
  }
  globalThis[key] = bindings
  t.after(() => { delete globalThis[key] })
  async function load(path) {
    const enabled = [true]
    let input = readFileSync(new URL(path, import.meta.url), 'utf8').split('\n').filter(line => {
      const directive = line.match(/^\s*\/\/\s*#(ifdef|ifndef|endif)(?:\s+(\S+))?\s*$/)
      if (!directive) return enabled.at(-1)
      if (directive[1] === 'endif') enabled.pop()
      else enabled.push(enabled.at(-1) && (directive[1] === 'ifdef' ? directive[2] === 'H5' : directive[2] !== 'H5'))
      return false
    }).join('\n')
    input = input.replace(/^import[\s\S]*?from ['"][^'"]+['"];?\s*$/gm, '')
      .replaceAll('import.meta.env.VITE_CHAT_VIDEO_REVIEW_ENABLED', "'true'")
      .replaceAll('import.meta.env.VITE_SUPABASE_URL', "'https://fixture.supabase.test'")
      .replaceAll('import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY', "'sb_publishable_fixture'")
      .replaceAll('import.meta.env.VITE_SUPABASE_ANON_KEY', 'undefined')
    const js = ts.transpileModule(`const {${Object.keys(bindings).join(',')}} = globalThis.${key};\n${input}`, {
      compilerOptions: { module: ts.ModuleKind.ES2022, target: ts.ScriptTarget.ES2022 },
    }).outputText
    return import(`data:text/javascript;base64,${Buffer.from(js).toString('base64')}`)
  }
  Object.assign(bindings, await load('../src/utils/chatMedia.ts'))
  const api = (await load('../src/composables/useChatMedia.ts')).useChatMedia()
  return { state, upload, started, start: () => api.upload('picked-file', type, CONV, MESSAGE, { userId: OWNER, generation: 1 }) }
}

for (const type of ['image', 'video']) {
  test(`${type} upload for the same account returns its private path without deleting it`, async t => {
    const h = await fixture(t, type)
    const pending = h.start()
    await h.started.promise
    h.upload.resolve({ error: null })
    assert.equal(await pending, h.state.uploads[0].path)
    assert.deepEqual(h.state.cleanup, [])
  })

  test(`${type} upload finishing after account change is cleaned with the initiating bearer and never returned`, async t => {
    const h = await fixture(t, type)
    const pending = h.start()
    const rejected = assert.rejects(pending, /account_changed/)
    await h.started.promise
    h.state.current = false
    h.upload.resolve({ error: null })
    await rejected
    assert.equal(h.state.cleanup.length, 1, 'an account change abandoned the uploaded object')
    assert.equal(h.state.cleanup[0].options.headers.Authorization, 'Bearer initiating-account-token')
    assert.deepEqual(JSON.parse(h.state.cleanup[0].options.body), { prefixes: [h.state.uploads[0].path] })
    assert.deepEqual(h.state.review, [], 'the new account must not review the old upload')
  })
}
