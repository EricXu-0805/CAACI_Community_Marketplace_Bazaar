import { test, expect, type Page } from '@playwright/test'
import { CURRENT_CONSENT_VERSION } from '../src/legal'
import { supabaseRefForBuild } from './supabase-ref'

/*
 * A muted conversation does not count toward the number on the Messages
 * entry, but an unread message in one is still unread. The phone's tab bar
 * says so with a bare dot and says "unread" in the entry's name. The desktop
 * sidebar showed the number and nothing else, so with only muted
 * conversations unread it read as an empty inbox: the same account, the same
 * moment, two different answers depending on the width of the window.
 *
 * The tab bar is the reference. Both components are mounted on the home page
 * at every width, so what the sidebar says is compared with what the tab bar
 * says for the same unread state.
 */

const ME = '11111111-1111-4111-8111-111111111111'
const PEER = '22222222-2222-4222-8222-222222222222'
const PROFILE = {
  id: ME, nickname: 'Demo reader', avatar_url: null, bio: '', location: 'UIUC',
  tos_version: CURRENT_CONSENT_VERSION, suspension_level: 0, suspended_until: null,
  created_at: '2026-08-01T00:00:00Z',
}
/* The shape useUnread asks for: one witness row per unread incoming message, at most. */
const conversation = (id: string, muted: boolean, unread: boolean) => ({
  id, buyer_id: ME, seller_id: PEER, is_muted_buyer: muted, is_muted_seller: false,
  is_unread_buyer: false, is_unread_seller: false, unread_messages: unread ? [{ id: `m-${id}` }] : [],
})
const MUTED_UNREAD = conversation('44444444-4444-4444-8444-444444444444', true, true)
const OPEN_UNREAD = conversation('55555555-5555-4555-8555-555555555555', false, true)
const OPEN_READ = conversation('66666666-6666-4666-8666-666666666666', false, false)

async function fixture(page: Page, conversations: ReturnType<typeof conversation>[]) {
  await page.addInitScript(({ ref, me }) => {
    localStorage.setItem('welcomed', '1'); localStorage.setItem('lang', 'en'); localStorage.setItem('theme_pref', 'light')
    const generation = 'sidebar-muted-unread'
    localStorage.setItem(`sb-${ref}-auth-token`, JSON.stringify({
      tag: 'caaci-auth-value-v2', generation,
      value: JSON.stringify({
        access_token: 'stub', refresh_token: 'stub', token_type: 'bearer',
        expires_at: Math.floor(Date.now() / 1000) + 3600,
        user: { id: me, email: 'fixture@example.invalid', aud: 'authenticated', role: 'authenticated' },
      }),
    }))
    localStorage.setItem(`sb-${ref}-auth-token-auth-boundary-v2`, JSON.stringify({ v: 2, mode: 'allowed', generation }))
  }, { ref: supabaseRefForBuild(), me: ME })
  await page.routeWebSocket(/supabase\.co/, socket => socket.close())
  await page.route(url => url.pathname.startsWith('/api/'), route => route.fulfill({ contentType: 'application/json', body: '{}' }))
  await page.route('**/*.supabase.co/**', async (route) => {
    const url = new URL(route.request().url())
    const path = url.pathname
    // A keyset scan ends on an empty page: everything is on the first one.
    const firstPage = !url.searchParams.has('id') || !url.searchParams.get('id')!.startsWith('gt.')
    const body = path.endsWith('/rpc/get_my_profile') ? PROFILE
      : path.endsWith('/conversations') ? (firstPage ? [...conversations].sort((a, b) => a.id.localeCompare(b.id)) : [])
        : path.endsWith('/profiles') ? [PROFILE]
          : []
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify(body) })
  })
}

/* The Messages entry of each bar. The tab bar is display:none at this width and still mounted. */
function entries(page: Page) {
  return {
    sidebar: page.locator('.app-sidebar .asb-nav .asb-item').nth(2),
    tab: page.locator('.tabbar .tab').nth(3),
  }
}

test.use({ viewport: { width: 1280, height: 800 } })

test('with only muted conversations unread the sidebar shows the dot and the name the tab bar does', async ({ page }) => {
  await fixture(page, [MUTED_UNREAD, OPEN_READ])
  await page.goto('/#/')
  const { sidebar, tab } = entries(page)
  await expect(sidebar).toBeVisible()

  // The reference: a bare dot, no number, and a name that says more than the entry's own label.
  await expect(tab.locator('.badge-dot-only')).toHaveCount(1)
  await expect(tab.locator('.badge-dot')).toHaveCount(0)
  const named = await tab.getAttribute('aria-label')
  expect(named).not.toBe(await tab.locator('.lbl').textContent())

  await expect(sidebar.locator('.asb-dot')).toBeVisible()
  await expect(sidebar.locator('.asb-badge')).toHaveCount(0)
  await expect(sidebar).toHaveAttribute('aria-label', named!)
})

test('an unmuted unread conversation is still a number, in both bars, and no dot', async ({ page }) => {
  // The control: the count is unchanged, and a muted conversation beside it adds nothing to it.
  await fixture(page, [MUTED_UNREAD, OPEN_UNREAD])
  await page.goto('/#/')
  const { sidebar, tab } = entries(page)
  await expect(sidebar.locator('.asb-badge')).toHaveText('1')
  await expect(sidebar.locator('.asb-dot')).toHaveCount(0)
  await expect(tab.locator('.badge-dot .badge-count')).toHaveText('1')
  await expect(sidebar).toHaveAttribute('aria-label', (await tab.getAttribute('aria-label'))!)
})

test('nothing unread is neither a dot nor a number, in both bars', async ({ page }) => {
  // The control for the dot: it is the muted unread that draws it, not being logged in.
  await fixture(page, [OPEN_READ])
  // An absence has no event to wait for, so let every read the page starts finish first.
  await page.goto('/#/', { waitUntil: 'networkidle' })
  const { sidebar, tab } = entries(page)
  await expect(sidebar).toBeVisible()
  await expect(sidebar.locator('.asb-dot, .asb-badge')).toHaveCount(0)
  await expect(tab.locator('.badge-dot, .badge-dot-only')).toHaveCount(0)
  const bare = await tab.locator('.lbl').textContent()
  await expect(tab).toHaveAttribute('aria-label', bare!)
  await expect(sidebar).toHaveAttribute('aria-label', bare!)
})

test('the community header shares the muted unread dot and accessible name', async ({ page }, testInfo) => {
  await fixture(page, [MUTED_UNREAD, OPEN_READ])
  await page.goto('/#/pages/plaza/index')
  const headerMessages = page.locator('.cx-right .cx-ib').first()
  const tab = page.locator('.tabbar .tab').nth(3)
  await expect(tab.locator('.badge-dot-only')).toHaveCount(1)
  await expect(headerMessages.locator('.cx-dot')).toBeVisible()
  await expect(headerMessages.locator('.cx-num')).toHaveCount(0)
  await expect(headerMessages).toHaveAttribute('aria-label', (await tab.getAttribute('aria-label'))!)
  await page.screenshot({ path: testInfo.outputPath('community-muted-unread.png') })
})
