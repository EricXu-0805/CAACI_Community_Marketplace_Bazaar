import { test, expect, type Page } from '@playwright/test'
import { supabaseRefForBuild } from './supabase-ref'
import { CURRENT_CONSENT_VERSION } from '../src/legal'
import { messages } from '../src/composables/i18n/messages'
import { readFile } from 'node:fs/promises'

const UID = 'd7200000-0000-4000-8000-000000000001'
const REF = supabaseRefForBuild()

async function settingsFixture(page: Page, options: {
  lang?: 'en' | 'zh'; off?: boolean; placeholder?: boolean; fail?: boolean; answer?: Promise<void>
} = {}) {
  const lang = options.lang || 'en'
  const email = options.placeholder ? 'wx_fixture' + '@wechat.placeholder' : 'member@example.invalid'
  const profile = { id: UID, email, nickname: 'Reminder member', tos_version: CURRENT_CONSENT_VERSION,
    onboarded_at: '2026-01-01T00:00:00Z', suspension_level: 0, suspended_until: null,
    email_digest_opt_out: !!options.off }
  const writes: unknown[] = []
  await page.routeWebSocket(/\.supabase\.co(?:[:/]|$)/, socket => socket.close())
  await page.addInitScript(({ ref, uid, email, lang }) => {
    localStorage.setItem('welcomed', '1')
    localStorage.setItem('lang', lang)
    localStorage.setItem('theme_pref', 'light')
    const generation = 'reminder-fixture-generation-0001'
    localStorage.setItem(`sb-${ref}-auth-token`, JSON.stringify({
      tag: 'caaci-auth-value-v2', generation,
      value: JSON.stringify({ access_token: 'stub', refresh_token: 'stub', token_type: 'bearer',
        expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600,
        user: { id: uid, email, aud: 'authenticated', role: 'authenticated' } }),
    }))
    localStorage.setItem(`sb-${ref}-auth-token-auth-boundary-v2`,
      JSON.stringify({ v: 2, mode: 'allowed', generation }))
  }, { ref: REF, uid: UID, email, lang })
  await page.route('**/*.supabase.co/**', async route => {
    const path = new URL(route.request().url()).pathname
    if (path.endsWith('/rpc/set_my_email_reminders')) {
      const body = route.request().postDataJSON()
      writes.push(body)
      if (options.answer) await options.answer
      if (options.fail) {
        await route.fulfill({ status: 503, json: { message: 'unavailable' } })
      } else {
        profile.email_digest_opt_out = !body.p_on
        await route.fulfill({ status: 204 })
      }
      return
    }
    const body = path.endsWith('/rpc/get_my_profile') ? profile
      : path === '/auth/v1/user' ? { id: UID, email }
        : path.endsWith('/rpc/edge_rate_hit') ? true : []
    await route.fulfill({ status: 200, json: body })
  })
  await page.route('**/api/auth/wechat-capabilities', route => route.fulfill({ json: { account_link: false } }))
  await page.goto('/#/pages/settings/index')
  await expect(page.getByRole('heading', { name: messages[lang]!['settings.title'], exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: messages[lang]!['profile.signOut'], exact: true })).toBeVisible()
  return { profile, writes, lang }
}

async function mailUnsubscribe(page: Page, profile: { email_digest_opt_out: boolean }) {
  const source = await readFile('../api/unsubscribe.js', 'utf8')
  const load = new Function('process', 'fetch', 'deploymentBoundaryResponse', 'evaluateDeploymentBoundary',
    source.replace(/^import .*\n/, '').replace('export const config', 'const config')
      .replace('export default async function handler', 'async function handler') + '\nreturn handler')
  const handler = load({ env: { SUPABASE_URL: 'https://supabase.test', SUPABASE_SERVICE_ROLE_KEY: 'stub' } },
    async (input: string, init: RequestInit = {}) => {
      const url = new URL(input)
      if (url.pathname.endsWith('/rpc/edge_rate_hit')) return Response.json(true)
      expect(url.pathname).toBe('/rest/v1/profiles')
      expect(init.method).toBe('PATCH')
      expect(JSON.parse(String(init.body))).toEqual({ email_digest_opt_out: true })
      profile.email_digest_opt_out = true
      return new Response(null, { status: 204 })
    }, () => null, () => ({ ok: true }))
  await page.route('**/api/unsubscribe?*', async route => {
    const response = await handler(new Request(route.request().url(), { method: route.request().method() }))
    await route.fulfill({ status: response.status, headers: Object.fromEntries(response.headers),
      body: await response.text() })
  })
  await page.goto('/api/unsubscribe?t=' + UID)
  await page.getByRole('button', { name: /Confirm unsubscribe/ }).click()
  await expect(page.getByRole('heading', { name: /You're unsubscribed/ })).toBeVisible()
}

for (const lang of ['en', 'zh'] as const) {
  test(`a reminder choice persists after reload (${lang})`, async ({ page }) => {
    const { writes } = await settingsFixture(page, { lang })
    const row = page.getByRole('button', { name: messages[lang]!['settings.emailReminders'] || 'Email reminders', exact: true })
    await expect(row).toHaveAttribute('aria-pressed', 'true')
    await expect(row).toHaveAccessibleDescription(messages[lang]!['settings.emailRemindersHint']!)
    expect(writes).toEqual([])
    await row.click()
    await expect(row).toHaveAttribute('aria-pressed', 'false')
    await expect(row).toContainText(messages[lang]!['settings.emailRemindersOff'] || 'Off')
    expect(writes).toEqual([{ p_on: false }])
    await page.reload()
    await expect(row).toHaveAttribute('aria-pressed', 'false')
    expect(writes).toEqual([{ p_on: false }])
    await row.click()
    await expect(row).toHaveAttribute('aria-pressed', 'true')
    expect(writes).toEqual([{ p_on: false }, { p_on: true }])
  })

  test(`a choice answered after leaving settings shows when settings opens again (${lang})`, async ({ page }) => {
    let answer!: () => void
    const answered = new Promise<void>((resolve) => { answer = resolve })
    const { profile, writes } = await settingsFixture(page, { lang, answer: answered })
    const name = messages[lang]!['settings.emailReminders'] || 'Email reminders'
    const row = page.getByRole('button', { name, exact: true })
    await expect(row).toHaveAttribute('aria-pressed', 'true')
    const asked = page.waitForRequest(request => request.url().includes('/rpc/set_my_email_reminders'))
    await row.click()
    await asked
    await page.locator('.secondary-page--settings .back-btn').click()
    await expect(page).toHaveURL(/pages\/profile\/index/)
    await expect(row).toHaveCount(0)
    const arrived = page.waitForResponse(response => response.url().includes('/rpc/set_my_email_reminders'))
    answer()
    await arrived
    expect(profile.email_digest_opt_out).toBe(true)
    await page.locator('.menu-row').and(page.getByRole('button', { name: messages[lang]!['settings.title'], exact: true })).click()
    await expect(page.getByRole('heading', { name: messages[lang]!['settings.title'], exact: true })).toBeVisible()
    await expect(row).toHaveAttribute('aria-pressed', 'false')
    await expect(row).toContainText(messages[lang]!['settings.emailRemindersOff'] || 'Off')
    expect(writes).toEqual([{ p_on: false }])
  })

  test(`a refused choice keeps the current state (${lang})`, async ({ page }) => {
    const { writes } = await settingsFixture(page, { lang, fail: true })
    const row = page.getByRole('button', { name: messages[lang]!['settings.emailReminders'] || 'Email reminders', exact: true })
    await expect(row).toHaveAttribute('aria-pressed', 'true')
    await row.click()
    await expect(page.locator('uni-toast')).toBeVisible()
    await expect(row).toHaveAttribute('aria-pressed', 'true')
    expect(writes).toEqual([{ p_on: false }])
  })
}

test('a placeholder mailbox has no reminder row', async ({ page }) => {
  const { writes } = await settingsFixture(page, { placeholder: true })
  await expect(page.getByRole('button', { name: messages.en!['settings.emailReminders'] || 'Email reminders', exact: true })).toHaveCount(0)
  await expect(page.getByRole('button', { name: messages.en!['settings.changePassword'], exact: true })).toHaveCount(0)
  expect(writes).toEqual([])
})

test('the mail unsubscribe choice appears in settings and keeps site notices', async ({ page }) => {
  const { profile, writes } = await settingsFixture(page)
  await mailUnsubscribe(page, profile)
  expect(profile.email_digest_opt_out).toBe(true)
  await page.goto('/#/pages/settings/index')
  await expect(page.getByRole('button', { name: messages.en!['settings.emailReminders'] || 'Email reminders', exact: true }))
    .toHaveAttribute('aria-pressed', 'false')
  expect(writes).toEqual([])
  await page.route('**/rest/v1/notifications?*', async route => {
    await route.fulfill({ status: 200, headers: { 'content-range': '0-0/1' }, json: [{
      id: 'd7200000-0000-4000-8000-000000000003', user_id: UID, type: 'system',
      title: 'Account notice', body: 'A notice is available', is_read: false,
      created_at: '2026-12-24T17:00:00Z', item_id: null, conversation_id: null,
    }] })
  })
  await page.goto('/#/pages/notifications/index')
  await expect(page.getByText('A notice is available', { exact: true })).toBeVisible()
})
