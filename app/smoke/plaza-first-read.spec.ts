import { test, expect, type Page } from '@playwright/test'
import { CURRENT_CONSENT_VERSION } from '../src/legal'
import { supabaseRefForBuild } from './supabase-ref'

test.use({ browserName: 'webkit', viewport: { width: 820, height: 1180 } })

declare global {
  interface Window { __plazaEmptySeen: boolean }
}

const ME = '11111111-1111-4111-8111-111111111111'
const PEER = '22222222-2222-4222-8222-222222222222'
const POST = '33333333-3333-4333-8333-333333333333'
const profile = { id: ME, nickname: 'First read reader', avatar_url: null,
  tos_version: CURRENT_CONSENT_VERSION, suspension_level: 0, suspended_until: null,
  is_illini_verified: true, location: 'UIUC', bio: '' } as const
const peer = { ...profile, id: PEER, nickname: 'First read peer' } as const
const post = { id: POST, user_id: PEER, title: null, category: null,
  content: 'Synthetic first read discussion', images: [], like_count: 0, comment_count: 0,
  created_at: '2026-11-01T00:00:00Z', profile: peer, status: 'active' } as const
const EMPTY = '.feed-main .empty:not([role="alert"])'

/*
 * D-67: opening the plaza starts a read that waits for auth and, signed in, for the
 * block list before loadFeed raises `loading`. The block list read is held at a gate.
 * An observer installed before navigation records whether the empty state was ever
 * in the list, so "never shown" covers the whole hold, not one sample of it.
 */
async function openPlaza(page: Page, posts: unknown[], blocks: 'hold' | 'refuse') {
  let release = () => {}
  const released = new Promise<void>(resolve => { release = resolve })
  let requested = () => {}
  const blocksRequested = new Promise<void>(resolve => { requested = resolve })
  await page.addInitScript(([ref, uid, empty]) => {
    window.__plazaEmptySeen = false
    new MutationObserver(() => {
      if (document.querySelector(empty)) window.__plazaEmptySeen = true
    }).observe(document, { childList: true, subtree: true, attributes: true })
    localStorage.setItem('welcomed', '1')
    localStorage.setItem('lang', 'en')
    localStorage.setItem('theme_pref', 'light')
    const generation = 'plaza-first-read-generation'
    localStorage.setItem(`sb-${ref}-auth-token`, JSON.stringify({
      tag: 'caaci-auth-value-v2', generation, value: JSON.stringify({
        access_token: 'stub', refresh_token: 'stub', token_type: 'bearer',
        expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600,
        user: { id: uid, email: 'fixture@example.invalid', aud: 'authenticated', role: 'authenticated' },
      }),
    }))
    localStorage.setItem(`sb-${ref}-auth-token-auth-boundary-v2`,
      JSON.stringify({ v: 2, mode: 'allowed', generation }))
  }, [supabaseRefForBuild(), ME, EMPTY] as const)
  await page.routeWebSocket(/\.supabase\.co(?:[:/]|$)/, socket => socket.close())
  await page.route(url => url.pathname.startsWith('/api/'), route =>
    route.fulfill({ contentType: 'application/json', body: '{"flagged":false,"categories":[],"messages":[],"events":[]}' }))
  await page.route('**/*.supabase.co/**', async route => {
    const request = route.request(), path = new URL(request.url()).pathname
    if (path.endsWith('/rest/v1/blocks')) {
      requested()
      if (blocks === 'refuse') {
        await route.fulfill({ status: 500, contentType: 'application/json', body: '{"message":"refused"}' })
        return
      }
      await released
    }
    let body: unknown = []
    if (path.endsWith('/rpc/get_my_profile')) body = profile
    else if (path.endsWith('/profiles')) body = [profile, peer]
    else if (path.endsWith('/posts')) body = posts
    if (request.headers().accept?.includes('vnd.pgrst.object') && Array.isArray(body)) body = body[0] ?? null
    await route.fulfill({ status: 200, contentType: 'application/json',
      headers: { 'content-range': '0-0/1' }, body: JSON.stringify(body) })
  })
  await page.goto('/#/pages/plaza/index?view=all')
  await blocksRequested
  return release
}

const emptySeen = (page: Page) => page.evaluate(() => window.__plazaEmptySeen)

test('an unfinished first read shows the skeleton, never the empty state', async ({ page }) => {
  const release = await openPlaza(page, [post], 'hold')
  await expect(page.locator('.community-fab')).toBeVisible()
  await expect(page.locator('.post-skel-list')).toBeVisible()
  await expect(page.getByRole('button', { name: 'New topic', exact: true }).filter({ visible: true })).toHaveCount(1)
  expect(await emptySeen(page)).toBe(false)
  release()
  await expect(page.getByText(post.content, { exact: true })).toBeVisible()
  expect(await emptySeen(page)).toBe(false)
})

test('an empty list still says so once its read finishes', async ({ page }) => {
  const release = await openPlaza(page, [], 'hold')
  await expect(page.locator('.post-skel-list')).toBeVisible()
  expect(await emptySeen(page)).toBe(false)
  release()
  const empty = page.locator(EMPTY)
  await expect(empty).toBeVisible()
  await expect(empty.getByText('No topics yet. Try a specific question, like: where can I find a cheap desk in Urbana?', { exact: true })).toBeVisible()
  await expect(empty.getByRole('button', { name: 'New topic', exact: true })).toBeVisible()
})

test('a refused block list shows the error, not the skeleton', async ({ page }) => {
  await openPlaza(page, [post], 'refuse')
  await expect(page.getByText("Couldn't load. Check your connection and try again.", { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Retry', exact: true })).toBeVisible()
  await expect(page.locator('.post-skel-list')).toHaveCount(0)
})
