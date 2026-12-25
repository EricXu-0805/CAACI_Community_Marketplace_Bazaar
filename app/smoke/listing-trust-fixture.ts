import { type Page } from '@playwright/test'
import { CURRENT_CONSENT_VERSION } from '../src/legal'
import { supabaseRefForBuild } from './supabase-ref'

export const BUYER = '11111111-1111-4111-8111-111111111111'
export const SELLER = '22222222-2222-4222-8222-222222222222'
export const ITEM = '33333333-3333-4333-8333-333333333333'
export const CONV = '44444444-4444-4444-8444-444444444444'

export async function listingFixture(page: Page, options: {
  lang?: 'zh' | 'en'; theme?: string; owner?: boolean; anonymous?: boolean
  item?: Record<string, unknown>; joined?: string | null
} = {}) {
  const buyer = {
    id: BUYER, nickname: 'Buyer', avatar_url: null, bio: '', location: 'UIUC',
    tos_version: CURRENT_CONSENT_VERSION, suspension_level: 0, suspended_until: null,
    is_illini_verified: true, created_at: '2026-09-15T12:00:00Z',
  }
  const seller = { ...buyer, id: SELLER, nickname: 'Seller', created_at: options.joined === undefined ? '2026-09-15T12:00:00Z' : options.joined }
  const item = {
    id: ITEM, user_id: SELLER, title: 'Study desk', title_i18n: null, description: 'An adjustable desk.',
    price: 80, category: 'furniture', listing_type: 'sell', condition: 'good',
    status: 'active', negotiable: true, images: [], image_dimensions: [], location: 'UIUC',
    created_at: '2027-01-09T18:00:00Z', view_count: 1, favorite_count: 0, ...options.item,
  }
  const writes: { path: string; data: any }[] = []
  const selects: string[] = []
  let conversation: any = null
  await page.clock.setFixedTime(new Date('2027-01-12T18:00:00Z'))
  await page.addInitScript(({ ref, uid, lang, theme, anonymous }) => {
    localStorage.setItem('welcomed', '1')
    localStorage.setItem('lang', lang)
    localStorage.setItem('theme_pref', theme)
    if (anonymous) return
    const generation = 'listing-trust'
    localStorage.setItem(`sb-${ref}-auth-token`, JSON.stringify({
      tag: 'caaci-auth-value-v2', generation,
      value: JSON.stringify({
        access_token: 'stub', refresh_token: 'stub', token_type: 'bearer',
        expires_at: Math.floor(Date.now() / 1000) + 3600,
        user: { id: uid, email: 'fixture@example.invalid', aud: 'authenticated', role: 'authenticated' },
      }),
    }))
    localStorage.setItem(`sb-${ref}-auth-token-auth-boundary-v2`, JSON.stringify({ v: 2, mode: 'allowed', generation }))
  }, { ref: supabaseRefForBuild(), uid: options.owner ? SELLER : BUYER, lang: options.lang || 'en', theme: options.theme || 'light', anonymous: options.anonymous })
  await page.routeWebSocket(/\.supabase\.co(?:[:/]|$)/, socket => socket.close())
  await page.route(url => url.pathname.startsWith('/api/'), route => route.fulfill({
    contentType: 'application/json', body: '{"flagged":false,"categories":[],"messages":[],"events":[]}',
  }))
  await page.route('**/*.supabase.co/**', async route => {
    const req = route.request(), url = new URL(req.url()), path = url.pathname
    const eq = (key: string) => url.searchParams.get(key)?.replace(/^eq\./, '')
    const single = (req.headers().accept || '').includes('vnd.pgrst.object')
    const send = (value: any) => route.fulfill({
      contentType: 'application/json', headers: { 'content-range': '0-0/1' },
      body: JSON.stringify(single && Array.isArray(value) ? value[0] ?? null : value),
    })
    if (req.method() === 'POST' || req.method() === 'PATCH') writes.push({ path, data: req.postDataJSON() })
    if (path.endsWith('/rpc/get_my_profile')) return send(options.owner ? seller : buyer)
    if (path.endsWith('/profiles')) return send([buyer, seller].filter(p => !eq('id') || p.id === eq('id')))
    if (path.endsWith('/items') || path.endsWith('/items_visible')) {
      if (req.method() === 'PATCH') Object.assign(item, req.postDataJSON())
      const select = url.searchParams.get('select') || ''
      selects.push(select)
      const fields = select.match(/profile:profiles!items_user_id_fkey\(([^)]+)\)/)?.[1].split(',').map(s => s.trim())
      const profile = fields ? Object.fromEntries(Object.entries(seller).filter(([key]) => fields.includes(key))) : seller
      return send([item].filter(i => (!eq('id') || i.id === eq('id')) && (!eq('user_id') || i.user_id === eq('user_id')) && (!eq('status') || i.status === eq('status'))).map(i => ({ ...i, profile })))
    }
    if (path.endsWith('/conversations')) {
      if (req.method() === 'POST') conversation = {
        ...req.postDataJSON(), id: CONV, buyer, seller, item,
        created_at: '2027-01-12T18:00:00Z', last_message_at: '2027-01-12T18:00:00Z',
      }
      return send(conversation ? [conversation] : [])
    }
    return send([])
  })
  return { item, seller, writes, selects }
}
