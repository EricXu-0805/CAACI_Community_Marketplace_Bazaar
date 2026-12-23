import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'

const appRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const home = readFileSync(resolve(appRoot, 'src/pages/index/index.vue'), 'utf8')

test('home scroll restoration cannot mutate an unmounted scroll-view', () => {
  assert.match(home, /import \{ onShow, onHide, onShareAppMessage, onShareTimeline, onUnload \}/)
  assert.match(home, /function clearScrollTimers\(\)/)
  assert.match(home, /onShow\(async \(\) => \{\s*homeVisible = true\s*const showEpoch = \+\+homeShowEpoch\s*clearScrollTimers\(\)/)
  assert.match(home, /await awaitAuthReady\(\)\s*if \(!homeVisible \|\| showEpoch !== homeShowEpoch\) return/)
  assert.match(home, /onHide\(\(\) => \{\s*homeVisible = false\s*homeShowEpoch \+= 1\s*clearScrollTimers\(\)/)
  assert.match(home, /onUnload\(\(\) => \{\s*homeVisible = false\s*homeShowEpoch \+= 1\s*clearScrollTimers\(\)/)

  // The feed's scroll container puts its own position back when the page returns, so the page
  // writes the position only to go back to the top: one guarded timer, and none started by onShow.
  const scrollTimers = [...home.matchAll(/scroll\w*Timer = setTimeout\(/g)]
  assert.equal(scrollTimers.length, 1, 'expected Back to top to keep the only guarded scroll timer')
  assert.match(home, /scrollResetTimer = setTimeout\(/)
  assert.equal([...home.matchAll(/scrollTopVal\.value = /g)].length, 2, 'expected only Back to top to write the scroll position')
  assert.doesNotMatch(home, /lastScrollTop/)
})
