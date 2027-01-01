import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import test from 'node:test'
import { LINUX_PG17_BIN } from './_postgres-bin.mjs'
import { REQUIRED_RELEASE_CHECKS } from './check-ci-first-release.mjs'

const ROOT = new URL('../', import.meta.url)

const source = async path => readFile(new URL(path, ROOT), 'utf8')

test('pre-push runs deterministic boundary tests for executable non-client changes', async () => {
  const hook = await source('.githooks/pre-push')

  assert.match(hook, /node --test --test-concurrency=2 \.\.\/api\/\*\.test\.mjs \.\.\/scripts\/\*\.test\.mjs smoke\/\*\.test\.mjs/)
  assert.match(hook, /needs_boundary_tests\(\)[\s\S]*\.github\/\*[\s\S]*\*\)[\s\S]*return 0/)
  assert.match(hook, /needs_client_builds\(\)[\s\S]*\.github\/\*\|\.githooks\/\*\)[\s\S]*return 1/)
  assert.match(hook, /supabase\/migrations\/\*\.sql\)[\s\S]*return 1/)
  assert.match(hook, /api\/\*\)[\s\S]*return 1/)
  assert.match(hook, /scripts\/\*\.mjs\|scripts\/\*\.sh\)[\s\S]*return 1/)
  assert.doesNotMatch(hook, /only docs\/migrations\/scripts\/api changed[^\n]*skipping/)
})

test('pre-push uses an isolated output directory for concurrent invocations', async () => {
  const hook = await source('.githooks/pre-push')

  assert.match(hook, /mktemp -d \/tmp\/illini-pre-push\.XXXXXX/)
  assert.match(hook, /UNI_OUTPUT_DIR="\$PRE_PUSH_TMP\/h5"/)
  assert.match(hook, /UNI_OUTPUT_DIR="\$PRE_PUSH_TMP\/mp-weixin"/)
  assert.doesNotMatch(hook, /\/tmp\/pre-push-(?:gate|typecheck|build)/)
})

test('public smoke skips missing configuration while account smoke is protected main-only', async () => {
  const ci = await source('.github/workflows/ci.yml')

  assert.match(ci, /id: smoke-config[\s\S]*can_run=false/)
  // The invariant is the gate, not the engine list: a fork PR without the
  // public credentials must not spend minutes downloading browsers for a job
  // that will skip. Which engines get installed is free to change — the
  // keyboard-journey sweep added Chromium — so match any engine list and bind
  // the nearest `if:`.
  assert.match(ci, /Install Playwright \([^)]*\)[\s\S]*?if: steps\.smoke-config\.outputs\.can_run == 'true'/)
  assert.match(ci, /name: Smoke \(logged-out page sweep only\)[\s\S]*id: smoke-run/)
  const publicJob = ci.slice(ci.indexOf('  public-smoke:'), ci.indexOf('  authenticated-smoke:'))
  assert.doesNotMatch(publicJob, /SMOKE_EMAIL|SMOKE_PASSWORD/)
  assert.match(publicJob, /github\.event_name == 'pull_request' && vars\.PR_SMOKE_SUPABASE_URL/)
  assert.ok(publicJob.indexOf('verify-public-read-schema.mjs') < publicJob.indexOf('install-ci-browsers.sh'))
  const boundaryJob = ci.slice(ci.indexOf('  boundary-tests:'), ci.indexOf('  build-h5:'))
  assert.match(boundaryJob, /postgresql-17/)
  assert.ok(boundaryJob.indexOf(`${LINUX_PG17_BIN}/initdb --version`) < boundaryJob.indexOf('node --test'))
  assert.match(ci, /authenticated-smoke:[\s\S]*?environment: staging-smoke/)
  assert.match(ci, /github\.event_name == 'push'[\s\S]*?refs\/heads\/main[\s\S]*?github\.event_name == 'workflow_dispatch'[\s\S]*?refs\/heads\/main/)
  assert.match(ci, /SMOKE_EXPECTED_SUPABASE_PROJECT_REF:[\s\S]*?SMOKE_EXPECTED_USER_ID:/)
  assert.match(ci, /Protected smoke refused:[\s\S]*?exit 1/)
  assert.doesNotMatch(ci, /continue-on-error:\s*true/)
  assert.match(ci, /SMOKE_ACCOUNT_IS_SYNTHETIC:\s*\$\{\{ secrets\.SMOKE_ACCOUNT_IS_SYNTHETIC \}\}/)
  assert.match(ci, /SMOKE_DATASET_IS_SYNTHETIC:\s*\$\{\{ secrets\.SMOKE_DATASET_IS_SYNTHETIC \}\}/)
  assert.doesNotMatch(ci, /actions\/upload-artifact/)
  assert.doesNotMatch(ci, /app\/test-results/)
})

test('each sweep runs all of its parts, and the release checks know every job by name', async () => {
  const ci = await source('.github/workflows/ci.yml')
  const jobs = Object.fromEntries(ci.slice(ci.indexOf('\njobs:\n')).split(/\n(?=  [a-z0-9-]+:\n)/).slice(1)
    .map(text => [text.match(/^  ([a-z0-9-]+):/)[1], text]))
  const names = Object.values(jobs).flatMap(text => {
    const name = text.match(/\n    name: (.+)\n/)[1]
    const parts = text.match(/\n        part: \[(.+)\]\n/)?.[1].split(', ')
    return parts ? parts.map(part => name.replace('${{ matrix.part }}', part)) : [name]
  })
  assert.deepEqual([...names].sort(), [...REQUIRED_RELEASE_CHECKS].sort())
  for (const sweep of ['public-smoke-part', 'staging-smoke-part']) {
    const parts = jobs[sweep].match(/\n        part: \[(.+)\]\n/)[1].split(', ')
    assert.deepEqual(parts, parts.map((_, i) => String(i + 1)))
    assert.ok(jobs[sweep].includes(`part \${{ matrix.part }} of ${parts.length}\n`))
    // The whole step, so that no other condition can leave a part green without its specs.
    const step = jobs[sweep].split('\n      - name: ').find(text => text.includes('npm run smoke -- '))
    assert.ok(step.includes(`\n        working-directory: app\n        run: npm run smoke -- --shard=\${{ matrix.part }}/${parts.length}\n`))
    assert.deepEqual(step.match(/\n        if: .+/g), sweep === 'public-smoke-part' ? ["\n        if: steps.smoke-config.outputs.can_run == 'true'"] : null)
    assert.doesNotMatch(jobs[sweep].slice(0, jobs[sweep].indexOf('\n    steps:')), sweep === 'public-smoke-part' ? /\n    if:/ : /pull_request/)
    assert.match(jobs[sweep], /\n      fail-fast: false\n/)
    assert.doesNotMatch(jobs[sweep], /SMOKE_(EMAIL|PASSWORD|ACCOUNT|DATASET|EXPECTED)/)
  }
  assert.match(jobs['public-smoke'], /needs: \[public-smoke-part\]\n    if: \$\{\{ !cancelled\(\) \}\}/)
  assert.match(jobs['public-smoke'], /RESULT: \$\{\{ needs\.public-smoke-part\.result \}\}\n        run: test "\$RESULT" = success\n/)
})

test('the account goes to the one spec that signs in with it', async () => {
  const ci = await source('.github/workflows/ci.yml')
  const folder = new URL('../app/smoke/', import.meta.url)
  const specs = (await readdir(folder)).filter(name => name.endsWith('.spec.ts'))
  const withAccount = []
  for (const name of specs) if (/SMOKE_(EMAIL|PASSWORD)/.test(await readFile(new URL(name, folder), 'utf8'))) withAccount.push(name)
  assert.equal(withAccount.length, 1)
  assert.ok(ci.includes(`\n        run: npm run smoke -- smoke/${withAccount[0]}\n`))
})

test('deterministic builds use an explicit non-production app origin', async () => {
  const [ci, hook] = await Promise.all([
    source('.github/workflows/ci.yml'),
    source('.githooks/pre-push'),
  ])

  assert.match(ci, /VITE_BASE_URL: https:\/\/ci-app-stub\.invalid/g)
  assert.equal((ci.match(/VITE_BASE_URL: https:\/\/ci-app-stub\.invalid/g) || []).length, 2)
  assert.match(hook, /VITE_BASE_URL="\$\{VITE_BASE_URL:-https:\/\/pre-push-app-stub\.invalid\}"/)
  assert.doesNotMatch(ci, /VITE_BASE_URL:\s*https:\/\/illinimarket\.com/)
  assert.doesNotMatch(hook, /VITE_BASE_URL[^\n]*illinimarket\.com/)
})

test('CI and pre-push verify built artifacts instead of checking only for a directory', async () => {
  const [ci, hook] = await Promise.all([
    source('.github/workflows/ci.yml'),
    source('.githooks/pre-push'),
  ])

  assert.match(ci, /verify-build-artifact\.mjs dist\/build\/h5 ci/)
  assert.match(ci, /verify-build-artifact\.mjs dist\/build\/mp-weixin none/)
  assert.match(hook, /verify-build-artifact\.mjs "\$PRE_PUSH_TMP\/h5" local/)
  assert.match(hook, /verify-build-artifact\.mjs "\$PRE_PUSH_TMP\/mp-weixin" none/)
})

test('the dependency audit is conditional, but the code it sits beside is not', async () => {
  /*
   * npm's audit endpoint answered 400 and then stopped answering for most of
   * 2026-09-03/04, and because the audit ran on every pull request, every one
   * of them waited out three 180s attempts to re-check a dependency tree it had
   * not touched. The complete dependency tree, including build tools, cannot
   * change unless app/package.json or app/package-lock.json does.
   *
   * What this pins is the shape, not the wording: the audit runs behind a
   * check, that check looks at both dependency files, and something runs it
   * when no pull request does. The control at the end is the point — gating the
   * audit must never quietly gate the tests beside it.
   */
  const ci = await source('.github/workflows/ci.yml')

  assert.match(ci, /^\s{2}schedule:\s*$/m,
    'nothing runs the audit when no pull request touches the dependency files')

  const boundary = ci.slice(ci.indexOf('  boundary-tests:'), ci.indexOf('\n  build-h5:'))
  assert.ok(boundary.includes('boundary-tests'), 'the Boundary regressions job moved')

  const audit = boundary.slice(boundary.indexOf('- name: Audit production and build dependencies'))
  assert.match(audit, /npm audit --audit-level=moderate/,
    'the dependency gate must include build tools, where qs and brace-expansion are used')
  assert.match(audit, /if: steps\.\w+\.outputs\.\w+ == 'true'/,
    'the audit step is unconditional again — a registry outage will block every merge')

  // Run the check's own pattern rather than matching its spelling: what
  // matters is which paths it would notice, not how it is written.
  const grep = boundary.match(/grep -qxE '([^']+)'/)
  assert.ok(grep, 'the dependency check no longer matches paths with an extended regex')
  const matchesPath = new RegExp(grep[1])
  for (const file of ['app/package.json', 'app/package-lock.json']) {
    assert.ok(matchesPath.test(file),
      `the dependency check would not notice a change to ${file}`)
  }
  assert.equal(matchesPath.test('app/src/pages/index/index.vue'), false,
    'the dependency check fires on files that cannot change production dependencies')

  // The control. Gating the audit is only safe while the steps that verify our
  // own code keep running on every push and every pull request.
  for (const step of ['Verify migration file integrity', 'API and client boundary tests']) {
    const body = boundary.slice(boundary.indexOf(`- name: ${step}`))
    const next = body.indexOf('\n      - name:')
    assert.doesNotMatch(
      next === -1 ? body : body.slice(0, next),
      /^\s+if:/m,
      `${step} became conditional — the required check would pass without running it`,
    )
  }
})
