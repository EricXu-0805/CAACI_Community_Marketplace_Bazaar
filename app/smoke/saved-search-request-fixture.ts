import { expect, type Page } from '@playwright/test'
import { CURRENT_CONSENT_VERSION } from '../src/legal'
import { messages } from '../src/composables/i18n/messages'
import { supabaseRefForBuild } from './supabase-ref'

export const SEARCH_READER = '11111111-1111-4111-8111-111111111111'
export const SEARCH_WORDS = '\u684c\u5b50/\u6905\u5b50'

export async function seedSearchRequest(page: Page, options: {
  lang?: 'en' | 'zh'
  signedIn?: boolean
  theme?: 'light' | 'dark'
} = {}) {
  const { lang = 'en', signedIn = true, theme = 'light' } = options
  const fixture = {
    created: [] as Record<string, unknown>[],
    reads: [] as string[],
    readError: false,
    profile: {
      id: SEARCH_READER, nickname: 'Reader', avatar_url: null, bio: '', location: 'UIUC',
      tos_version: CURRENT_CONSENT_VERSION, suspension_level: 0, suspended_until: null,
    },
  }
  await page.clock.setFixedTime(new Date('2026-11-27T16:00:00Z'))
  await page.addInitScript(({ ref, uid, lang, signedIn, theme }) => {
    localStorage.setItem('welcomed', '1')
    localStorage.setItem('lang', lang)
    localStorage.setItem('theme_pref', theme)
    if (!signedIn) return
    const generation = 'saved-search-request-fixture'
    localStorage.setItem(`sb-${ref}-auth-token`, JSON.stringify({
      tag: 'caaci-auth-value-v2', generation,
      value: JSON.stringify({
        access_token: 'stub', refresh_token: 'stub', token_type: 'bearer', expires_in: 3600,
        expires_at: Math.floor(Date.now() / 1000) + 3600,
        user: { id: uid, email: 'reader@example.invalid', aud: 'authenticated', role: 'authenticated' },
      }),
    }))
    localStorage.setItem(`sb-${ref}-auth-token-auth-boundary-v2`, JSON.stringify({
      v: 2, mode: 'allowed', generation,
    }))
  }, { ref: supabaseRefForBuild(), uid: SEARCH_READER, lang, signedIn, theme })
  await page.routeWebSocket(/supabase\.co/, socket => socket.close())
  await page.route('**/*', async route => {
    const request = route.request()
    const url = new URL(request.url())
    if (['localhost', '127.0.0.1'].includes(url.hostname)) {
      if (!url.pathname.startsWith('/api/')) return route.continue()
      return route.fulfill({ contentType: 'application/json', body: '{}' })
    }
    if (url.hostname !== `${supabaseRefForBuild()}.supabase.co`) return route.abort()
    let body: unknown = []
    let status = 200
    if (url.pathname.endsWith('/rpc/get_my_profile')) body = fixture.profile
    else if (url.pathname.endsWith('/profiles')) body = [fixture.profile]
    else if (url.pathname.endsWith('/saved_searches')) {
      fixture.reads.push(request.method())
      if (request.method() === 'POST') {
        body = {
          id: 'saved-request', created_at: '2026-11-27T16:00:00Z', last_notified_at: null,
          ...request.postDataJSON(),
        }
        fixture.created.push(body as Record<string, unknown>)
      } else body = fixture.created
    } else if (fixture.readError && (url.pathname.endsWith('/items') || url.pathname.endsWith('/items_visible'))) {
      status = 500
      body = { message: 'Read unavailable' }
    }
    await route.fulfill({
      status, contentType: 'application/json',
      headers: { 'content-range': '*/0' }, body: JSON.stringify(body),
    })
  })
  return { ...fixture, state: fixture, copy: messages[lang]! }
}

export async function searchForRequest(page: Page, words = SEARCH_WORDS) {
  await page.goto('/#/pages/search/index')
  const input = page.locator('.sf-input input')
  await input.fill(words)
  // A home page that was open before shows its old empty state until the words are asked for, and none while they are read.
  const answered = page.waitForResponse(response => response.url().includes('/rpc/search_items_fuzzy'))
  await input.press('Enter')
  await expect(page).toHaveURL(/#\/(?:pages\/index\/index)?$/)
  await expect(page.locator('.search-proxy .sf-text:visible')).toHaveText(words.trim())
  await answered
  await expect(page.locator('.empty .empty-btn').first()).toBeVisible()
}
