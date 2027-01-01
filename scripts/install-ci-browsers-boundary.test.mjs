import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { chmod, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import test from 'node:test'

const SCRIPT = fileURLToPath(new URL('./install-ci-browsers.sh', import.meta.url))
const HAS_TIMEOUT = spawnSync('timeout', ['--version']).status === 0
// CI's runner may become root without a password, so there the real sudo is tried as well.
const REAL_SUDO = Boolean(process.env.CI) && spawnSync('sudo', ['-n', 'true']).status === 0

// A process that has ended but is not collected yet (Z) counts as ended.
const running = pid => /^[^Z]/.test(spawnSync('ps', ['-o', 'stat=', '-p', String(pid)], { encoding: 'utf8' }).stdout.trim())
async function stillRunning(pids) {
  for (let waited = 0; waited < 10_000 && pids.some(running); waited += 200) await sleep(200)
  return pids.filter(running)
}

/** Runs the script with stand-ins: each call of Playwright takes the next of `steps` (ok, fail or hang); dpkg is found
 * at work once, or, when it is `stuck`, until it is killed, and then hangs in its recovery as well. */
async function run(steps, { browsers = ['webkit', 'chromium'], stuck = false } = {}) {
  const dir = await mkdtemp(join(tmpdir(), 'install-ci-browsers-'))
  try {
    await mkdir(join(dir, 'node_modules/.bin'), { recursive: true })
    await mkdir(join(dir, 'bin'))
    await writeFile(join(dir, 'steps'), steps.join('\n') + '\n')
    for (const file of ['calls', 'users', 'pids', 'dpkg-at-work', ...(stuck ? ['dpkg-stuck'] : [])]) await writeFile(join(dir, file), '')
    // Both the stand-in and its child ignore TERM, as a helper of apt may.
    const hang = `trap '' TERM; sleep 120 & echo "$$ $!" >> "${dir}/pids"; wait`
    const files = {
      'node_modules/.bin/playwright': `#!/usr/bin/env bash
id -u >> "${dir}/users"; n=$(($(wc -l < "${dir}/users"))); echo "$*" >> "${dir}/calls"
case "$(sed -n "\${n}p" "${dir}/steps")" in
  ok) exit 0 ;;
  hang) ${hang} ;;
  *) exit 1 ;;
esac
`,
      'bin/dpkg': `#!/usr/bin/env bash
echo "dpkg $*" >> "${dir}/calls"; if [ -e "${dir}/dpkg-stuck" ]; then ${hang}; fi
`,
      'bin/pgrep': `#!/usr/bin/env bash
echo "pgrep $*" >> "${dir}/calls"; [ -e "${dir}/dpkg-at-work" ] || exit 1
[ -e "${dir}/dpkg-stuck" ] || rm "${dir}/dpkg-at-work"
`,
      'bin/pkill': `#!/usr/bin/env bash
echo "pkill $*" >> "${dir}/calls"; rm "${dir}/dpkg-at-work" 2>/dev/null
`,
      ...(REAL_SUDO ? {} : { 'bin/sudo': '#!/usr/bin/env bash\nexec "$@"\n' }),
    }
    for (const [path, text] of Object.entries(files)) {
      await writeFile(join(dir, path), text)
      await chmod(join(dir, path), 0o755)
    }
    const started = Date.now()
    const child = spawn('bash', [SCRIPT, ...browsers], {
      cwd: dir, stdio: ['ignore', 'pipe', 'ignore'],
      env: {
        ...process.env,
        PATH: `${join(dir, 'bin')}:${process.env.PATH}`,
        // Good steps are under the limit too: a slow machine must not look like a stalled download.
        BROWSER_INSTALL_LIMIT_SECONDS: '20',
      },
    })
    let output = ''
    child.stdout.on('data', data => { output += data })
    const status = await new Promise(resolve => child.on('close', resolve))
    const took = Date.now() - started
    const lines = async file => (await readFile(join(dir, file), 'utf8')).split('\n').filter(Boolean)
    const pids = (await lines('pids')).flatMap(line => line.split(' ')).map(Number)
    return {
      status, took, pids, calls: await lines('calls'), users: (await lines('users')).map(Number),
      warnings: (output.match(/^::warning::/gm) ?? []).length, left: await stillRunning(pids),
    }
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}

const DEPS = 'install-deps webkit chromium'
const BROWSERS = 'install webkit chromium'
const LOOK = 'pgrep -x dpkg'
const RECOVERY = ['pkill -KILL -x dpkg', 'dpkg --configure -a']

test('a browser install that goes well runs once, the packages as root and the browsers as the runner', { skip: !HAS_TIMEOUT }, async () => {
  const { status, calls, warnings, users } = await run(['ok', 'ok'])
  assert.deepEqual({ status, calls, warnings }, { status: 0, calls: [DEPS, BROWSERS], warnings: 0 })
  assert.deepEqual(users, [REAL_SUDO ? 0 : process.getuid(), process.getuid()])
})

test('a stalled package or browser download is ended, with everything it started, and begun again', { skip: !HAS_TIMEOUT, timeout: 90_000 }, async () => {
  const [packages, browsers] = await Promise.all([run(['hang', 'ok', 'ok']), run(['ok', 'hang', 'ok', 'ok'])])
  for (const [got, calls] of [
    [packages, [DEPS, LOOK, LOOK, ...RECOVERY, DEPS, BROWSERS]],
    [browsers, [DEPS, BROWSERS, LOOK, LOOK, ...RECOVERY, DEPS, BROWSERS]],
  ]) {
    assert.deepEqual({ status: got.status, calls: got.calls, warnings: got.warnings }, { status: 0, calls, warnings: 1 })
    assert.equal(got.pids.length, 2, 'the stalled call and its child were seen')
    assert.deepEqual(got.left, [], 'neither is still running')
  }
})

test('an install that fails three times fails the job', { skip: !HAS_TIMEOUT }, async () => {
  const { status, calls, warnings } = await run(['fail', 'ok', 'fail', 'fail'])
  assert.deepEqual({ status, calls, warnings }, {
    status: 1, warnings: 3,
    calls: [DEPS, LOOK, LOOK, ...RECOVERY, DEPS, BROWSERS, LOOK, ...RECOVERY, DEPS],
  })
  assert.equal((await run([], { browsers: [] })).status, 2, 'a call without a browser is refused')
})

test('a dpkg that does not end is ended, and so is a recovery that hangs', { skip: !HAS_TIMEOUT, timeout: 90_000 }, async () => {
  const { status, took, calls, warnings, pids, left } = await run(['fail', 'ok', 'ok'], { stuck: true })
  assert.deepEqual({ status, calls, warnings }, {
    status: 0, warnings: 1, calls: [DEPS, ...Array(5).fill(LOOK), ...RECOVERY, DEPS, BROWSERS],
  })
  assert.ok(took > 9_000, 'dpkg has its time to end, and so has the recovery')
  assert.equal(pids.length, 2, 'the recovery and its child were seen')
  assert.deepEqual(left, [], 'neither is still running')
})

test('every CI job installs its browsers through the script', async () => {
  assert.ok(HAS_TIMEOUT || !process.env.CI, 'CI must have the timeout command')
  const ci = await readFile(new URL('../.github/workflows/ci.yml', import.meta.url), 'utf8')
  assert.doesNotMatch(ci, /playwright install/)
  assert.deepEqual(ci.match(/run: bash \.\.\/scripts\/install-ci-browsers\.sh .*/g), [
    'run: bash ../scripts/install-ci-browsers.sh chromium webkit',
    'run: bash ../scripts/install-ci-browsers.sh webkit chromium',
    'run: bash ../scripts/install-ci-browsers.sh webkit chromium',
    'run: bash ../scripts/install-ci-browsers.sh webkit chromium',
  ])
})
