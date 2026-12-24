import { expect, type Page } from '@playwright/test'
import { CURRENT_CONSENT_VERSION } from '../src/legal'
import { messages } from '../src/composables/i18n/messages'
import { supabaseRefForBuild } from './supabase-ref'

export const OWNER = '11111111-1111-4111-8111-111111111111'
export const ITEM = '33333333-3333-4333-8333-333333333333'
export const TITLE = '\u5b9c\u5bb6\u4e66\u684c'

export async function seedShareListing(page: Page, options: {
  lang?: 'en' | 'zh'
  owner?: boolean
  status?: string
  listingType?: 'sell' | 'wanted'
} = {}) {
  const { lang = 'en', owner = true, status = 'active', listingType = 'sell' } = options
  const profile = {
    id: OWNER, nickname: 'Seller', avatar_url: null, tos_version: CURRENT_CONSENT_VERSION,
    suspension_level: 0, suspended_until: null, is_illini_verified: false, location: 'UIUC', bio: '',
  }
  const item = {
    id: ITEM, user_id: OWNER, title: TITLE, title_i18n: { zh: TITLE, en: 'IKEA desk' },
    source_lang: 'zh', description_i18n: null, price: 80, category: 'furniture',
    condition: 'good', listing_type: listingType, status, negotiable: false,
    location: 'UIUC', images: [], image_dimensions: [], description: 'Desk for pickup.',
    view_count: 0, favorite_count: 0, created_at: '2026-12-22T18:00:00Z', profile,
  }
  await page.clock.setFixedTime(new Date('2026-11-27T16:00:00Z'))
  await page.addInitScript(({ ref, uid, lang, owner }) => {
    localStorage.setItem('welcomed', '1')
    localStorage.setItem('lang', lang)
    localStorage.setItem('theme_pref', 'light')
    if (!owner) return
    const generation = 'listing-share-fixture'
    localStorage.setItem(`sb-${ref}-auth-token`, JSON.stringify({
      tag: 'caaci-auth-value-v2', generation,
      value: JSON.stringify({
        access_token: 'stub', refresh_token: 'stub', token_type: 'bearer', expires_in: 3600,
        expires_at: Math.floor(Date.now() / 1000) + 3600,
        user: { id: uid, email: 'seller@example.invalid', aud: 'authenticated', role: 'authenticated' },
      }),
    }))
    localStorage.setItem(`sb-${ref}-auth-token-auth-boundary-v2`, JSON.stringify({
      v: 2, mode: 'allowed', generation,
    }))
  }, { ref: supabaseRefForBuild(), uid: OWNER, lang, owner })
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
    if (url.pathname.endsWith('/rpc/get_my_profile')) body = profile
    else if (url.pathname.endsWith('/items') || url.pathname.endsWith('/items_visible')) {
      body = url.searchParams.get('id') === `neq.${ITEM}` ? [] : [item]
    } else if (url.pathname.endsWith('/profiles')) body = [profile]
    if ((request.headers().accept || '').includes('vnd.pgrst.object+json') && Array.isArray(body)) {
      body = body[0] ?? null
    }
    await route.fulfill({
      contentType: 'application/json', headers: { 'content-range': '0-0/1' }, body: JSON.stringify(body),
    })
  })
  return messages[lang]!
}

export async function openCardShareMenu(page: Page) {
  await page.locator('.card-more').first().click()
  await expect(page.locator('.uni-actionsheet__cell').first()).toBeVisible()
}
