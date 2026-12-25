import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFile } from 'node:fs/promises'

const vercelUrl = new URL('../vercel.json', import.meta.url)

test('global Referrer-Policy sends origin only and never cross-origin path/query data', async () => {
  const config = JSON.parse(await readFile(vercelUrl, 'utf8'))
  const globalHeaders = config.headers.find(rule => rule.source === '/(.*)')?.headers || []
  const policies = globalHeaders
    .filter(header => header.key.toLowerCase() === 'referrer-policy')
    .map(header => header.value)

  assert.deepEqual(policies, ['strict-origin'])
  assert.equal(policies.includes('strict-origin-when-cross-origin'), false)
  assert.equal(policies.includes('unsafe-url'), false)
})

/*
 * The sign-in page asks Google for an empty answer before it leaves for Google. Without its address
 * in connect-src the browser refuses that question, and everybody is told that Google cannot be
 * reached. No other address of Google's is needed, so none is allowed.
 */
test('a page may ask Google the one question of the sign-in page, and nothing else', async () => {
  const config = JSON.parse(await readFile(vercelUrl, 'utf8'))
  const login = await readFile(new URL('../app/src/pages/login/index.vue', import.meta.url), 'utf8')
  const [, question] = login.match(/const GOOGLE_QUESTION = '([^']+)'/)
  const policy = config.headers.find(rule => rule.source === '/(.*)').headers
    .find(header => header.key === 'Content-Security-Policy').value
  assert.deepEqual(policy.match(/\S*google\S*/g), [`${question};`])
  assert.match(policy, new RegExp(`connect-src [^;]* ${question.replaceAll('.', '\\.')};`))
})
