import { expect, type Page } from '@playwright/test'
import { CURRENT_CONSENT_VERSION } from '../src/legal'
import { supabaseRefForBuild } from './supabase-ref'
import en from '../src/composables/i18n/messages/en'
import zh from '../src/composables/i18n/messages/zh'

export const publishWords = { en, zh }
export async function openPublishForm(page: Page, language: 'en' | 'zh' = 'en', theme = 'light') {
  const writes: string[] = []
  const uid = '11111111-1111-4111-8111-111111111111'
  await page.addInitScript(({ ref, uid, language, theme }) => {
    localStorage.setItem('welcomed', '1')
    localStorage.setItem('lang', language)
    localStorage.setItem('theme_pref', theme)
    const generation = 'publish-field-feedback'
    localStorage.setItem(`sb-${ref}-auth-token`, JSON.stringify({
      tag: 'caaci-auth-value-v2', generation,
      value: JSON.stringify({
        access_token: 'stub', refresh_token: 'stub', token_type: 'bearer',
        expires_at: Math.floor(Date.now() / 1000) + 3600, expires_in: 3600,
        user: { id: uid, email: 'test@example.invalid', aud: 'authenticated', role: 'authenticated' },
      }),
    }))
    localStorage.setItem(`sb-${ref}-auth-token-auth-boundary-v2`, JSON.stringify({ v: 2, mode: 'allowed', generation }))
  }, { ref: supabaseRefForBuild(), uid, language, theme })
  await page.routeWebSocket(/\.supabase\.co(?:[:/]|$)/, socket => socket.close())
  await page.route(url => url.pathname.startsWith('/api/'), route => route.fulfill({
    contentType: 'application/json', body: '{"flagged":false,"categories":[]}',
  }))
  await page.route('**/*.supabase.co/**', async route => {
    const request = route.request()
    const path = new URL(request.url()).pathname
    if (request.method() === 'POST' && (path.includes('/items') || path.includes('/storage/'))) writes.push(path)
    const body = path.endsWith('/get_my_profile')
      ? { id: uid, nickname: 'Demo account', avatar_url: null, tos_version: CURRENT_CONSENT_VERSION, suspension_level: 0, suspended_until: null, bio: '', location: '', is_illini_verified: true }
      : []
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify(body) })
  })
  await page.goto('/#/pages/publish/index')
  await expect(page.locator('.form')).toBeVisible()
  return writes
}
