import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'
import { moduleUrl } from './postgrest-double.mjs'

/*
 * On H5 a page's loading mask stays up at least 300 ms from show to hide, so that a notice still fading out has ended
 * when it goes. The uni here keeps one popup as uni-h5 does: a toast takes the place of the loading, and
 * hideLoading leaves a toast alone. In the mini-program a hide goes at once: there hideLoading closes a toast too.
 */
function forPlatform(input, platform) {
  const enabled = [true]
  return input.split('\n').filter(line => {
    const start = line.match(/^\s*\/\/\s*#(ifdef|ifndef)\s+(.+)$/)
    if (start) {
      const matches = start[2].split(/\s*\|\|\s*/).includes(platform)
      enabled.push(enabled.at(-1) && (start[1] === 'ifdef' ? matches : !matches))
      return false
    }
    if (/^\s*\/\/\s*#endif/.test(line)) { enabled.pop(); return false }
    return enabled.at(-1)
  }).join('\n')
}
const load = platform => import(moduleUrl(ts.transpileModule(
  forPlatform(readFileSync(new URL('../src/composables/ownedLoading.ts', import.meta.url), 'utf8'), platform),
  { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 } },
).outputText))
const { createOwnedLoading } = await load('H5')
const miniProgram = await load('MP-WEIXIN')

function popup(t, oneSurface = false) {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 0 })
  const state = { shown: '' }
  globalThis.uni = {
    showLoading: () => { state.shown = 'loading' },
    showToast: () => { state.shown = 'toast' },
    hideLoading: () => { if (oneSurface || state.shown === 'loading') state.shown = '' },
    hideToast: () => { if (state.shown === 'toast') state.shown = '' },
  }
  return state
}

test('a mask hidden early stays until 300 ms after it was shown, then tells its caller', async t => {
  const state = popup(t)
  const loading = createOwnedLoading()
  const owner = loading.show('Loading')
  t.mock.timers.tick(10)
  const hidden = loading.hide(owner)
  assert.equal(state.shown, 'loading')
  t.mock.timers.tick(289)
  assert.equal(state.shown, 'loading')
  t.mock.timers.tick(1)
  assert.equal(state.shown, '')
  assert.equal(await hidden, true)
})

test('a mask that has stood 300 ms goes at once, and another owner cannot hide it', async t => {
  const state = popup(t)
  const loading = createOwnedLoading()
  const owner = loading.show('Loading')
  assert.equal(await loading.hide(owner + 1), false)
  t.mock.timers.tick(300)
  const hidden = loading.hide(owner)
  assert.equal(state.shown, '')
  assert.equal(await hidden, true)
})

test('a new show while a hide waits makes that hide void', async t => {
  const state = popup(t)
  const loading = createOwnedLoading()
  const first = loading.show('Loading')
  t.mock.timers.tick(10)
  const firstHidden = loading.hide(first)
  t.mock.timers.tick(90)
  assert.equal(state.shown, 'loading')
  const second = loading.show('Loading')
  t.mock.timers.tick(300)
  assert.equal(state.shown, 'loading')
  assert.equal(await firstHidden, false)
  const secondHidden = loading.hide(second)
  assert.equal(state.shown, '')
  assert.equal(await secondHidden, true)
})

test('cancel keeps the same 300 ms, and a new show makes it void too', t => {
  const state = popup(t)
  const loading = createOwnedLoading()
  loading.show('Loading')
  t.mock.timers.tick(10)
  loading.cancel()
  t.mock.timers.tick(289)
  assert.equal(state.shown, 'loading')
  t.mock.timers.tick(1)
  assert.equal(state.shown, '')

  loading.show('Loading')
  t.mock.timers.tick(10)
  loading.cancel()
  t.mock.timers.tick(90)
  assert.equal(state.shown, 'loading')
  loading.show('Loading')
  t.mock.timers.tick(300)
  assert.equal(state.shown, 'loading')
})

test('a hide put off by one loader leaves the mask another loader showed meanwhile', async t => {
  const state = popup(t)
  const first = createOwnedLoading()
  const second = createOwnedLoading()
  const owner = first.show('Loading')
  t.mock.timers.tick(10)
  const hidden = first.hide(owner)
  t.mock.timers.tick(90)
  second.show('Loading')
  t.mock.timers.tick(200)
  assert.equal(state.shown, 'loading')
  assert.equal(await hidden, false)
})

test('a cancel put off by one loader leaves the mask another loader showed meanwhile', t => {
  const state = popup(t)
  const first = createOwnedLoading()
  const second = createOwnedLoading()
  first.show('Loading')
  t.mock.timers.tick(10)
  first.cancel()
  t.mock.timers.tick(90)
  second.show('Loading')
  t.mock.timers.tick(200)
  assert.equal(state.shown, 'loading')
})

test('in the mini-program a notice shown right after a hide stays', async t => {
  const state = popup(t, true)
  const loading = miniProgram.createOwnedLoading()
  const owner = loading.show('Loading')
  t.mock.timers.tick(10)
  const hidden = loading.hide(owner)
  globalThis.uni.showToast({ title: 'Updated', icon: 'none' })
  t.mock.timers.tick(300)
  assert.equal(state.shown, 'toast')
  assert.equal(await hidden, true)
})

test('in the mini-program hide and cancel take the mask away at once', async t => {
  const state = popup(t, true)
  const loading = miniProgram.createOwnedLoading()
  const owner = loading.show('Loading')
  t.mock.timers.tick(10)
  const hidden = loading.hide(owner)
  assert.equal(state.shown, '')
  assert.equal(await hidden, true)

  loading.show('Loading')
  t.mock.timers.tick(10)
  loading.cancel()
  assert.equal(state.shown, '')
})

test('a notice shown while a hide waits is not hidden by it', t => {
  const state = popup(t)
  const loading = createOwnedLoading()
  const owner = loading.show('Loading')
  t.mock.timers.tick(10)
  loading.hide(owner)
  t.mock.timers.tick(40)
  globalThis.uni.showToast({ title: 'Updated', icon: 'none' })
  t.mock.timers.tick(300)
  assert.equal(state.shown, 'toast')
})
