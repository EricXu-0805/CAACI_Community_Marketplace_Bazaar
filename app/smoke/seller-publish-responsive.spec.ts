import { test, expect, type Page } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { CURRENT_CONSENT_VERSION } from '../src/legal'
import { supabaseRefForBuild } from './supabase-ref'
import en from '../src/composables/i18n/messages/en'
import zh from '../src/composables/i18n/messages/zh'
import { serveSignIn, signInWithPassword, SIGN_IN_EMAIL } from './sign-in-fixture'
import { messages as copyByLanguage } from '../src/composables/i18n/messages'
import { dealFixture } from './chat-deal-fixture'

test.use({ browserName: process.env.UI_AUDIT_BROWSER === 'webkit' ? 'webkit' : 'chromium' })
const ME = '11111111-1111-4111-8111-111111111111'
const PEER = '22222222-2222-4222-8222-222222222222'
const ITEM = '33333333-3333-4333-8333-333333333333'
const CONV = '44444444-4444-4444-8444-444444444444'
const POST = '55555555-5555-4555-8555-555555555555'
const OTHER = '66666666-6666-4666-8666-666666666666'
const profile = { id: ME, nickname: 'Demo buyer', avatar_url: null, bio: '', location: 'UIUC', tos_version: CURRENT_CONSENT_VERSION, suspension_level: 0, suspended_until: null, created_at: '2026-08-01T00:00:00Z' }
const peer = { ...profile, id: PEER, nickname: 'Demo seller' }
const item = { id: ITEM, user_id: PEER, title: 'Study desk', description: 'Desk with adjustable legs. Pickup after class.', price: 35, category: 'furniture', listing_type: 'sell', condition: 'good', status: 'active', images: [], image_dimensions: [], location: 'UIUC', created_at: '2026-09-01T00:00:00Z', profile: peer, view_count: 1, favorite_count: 0 }

async function fixture(page: Page, options: { anonymous?: boolean; blocked?: boolean; refuseUnblock?: boolean; race?: boolean; theme?: string; postContent?: string; pinned?: boolean; lang?: 'en' | 'zh' } = {}) {
  const writes: { path: string; data: any }[] = []
  const deletes: string[] = []
  const conversations: any[] = []
  const messages: any[] = []
  let blocked = options.blocked ?? false
  await page.addInitScript(({ ref, me, anonymous, theme, lang }) => {
    localStorage.setItem('welcomed', '1'); localStorage.setItem('lang', lang); localStorage.setItem('theme_pref', theme)
    if (anonymous) return
    const generation = 'seller-publish-responsive'
    localStorage.setItem(`sb-${ref}-auth-token`, JSON.stringify({ tag: 'caaci-auth-value-v2', generation, value: JSON.stringify({ access_token: 'stub', refresh_token: 'stub', token_type: 'bearer', expires_at: Math.floor(Date.now()/1000)+3600, user: { id: me, email: 'fixture@example.invalid', aud: 'authenticated', role: 'authenticated' } }) }))
    localStorage.setItem(`sb-${ref}-auth-token-auth-boundary-v2`, JSON.stringify({ v: 2, mode: 'allowed', generation }))
  }, { ref: supabaseRefForBuild(), me: ME, anonymous: options.anonymous, theme: options.theme || 'light', lang: options.lang ?? 'en' })
  await page.routeWebSocket(/supabase\.co/, socket => socket.close())
  await page.route(url => url.pathname.startsWith('/api/'), route => route.fulfill({ contentType: 'application/json', body: '{"flagged":false,"categories":[],"messages":[],"events":[]}' }))
  await page.route('**/*.supabase.co/**', async route => {
    const req = route.request(), url = new URL(req.url()), path = url.pathname
    const eq = (key: string) => url.searchParams.get(key)?.replace(/^eq\./, '')
    const single = (req.headers().accept || '').includes('vnd.pgrst.object')
    const send = (value: any, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(single && Array.isArray(value) ? value[0] ?? null : value) })
    if (req.method() === 'POST' && !path.includes('/rpc/')) writes.push({ path, data: req.postDataJSON() })
    if (path.endsWith('/rpc/get_my_profile')) return send(profile)
    if (path.endsWith('/profiles')) return send([profile, peer].filter(p => !eq('id') || p.id === eq('id')))
    if (path.endsWith('/blocks')) {
      if (req.method() === 'POST') blocked = true
      if (req.method() === 'DELETE') {
        deletes.push(path)
        if (options.refuseUnblock) return send({ message: 'unavailable' }, 503)
        blocked = false
      }
      return send(blocked ? [{ blocker_id: ME, blocked_id: PEER }] : [])
    }
    if (path.endsWith('/conversations')) {
      if (req.method() === 'POST') {
        const row = { ...req.postDataJSON(), id: CONV, buyer: profile, seller: peer, item: null, created_at: new Date().toISOString(), last_message_at: new Date().toISOString() }
        conversations.push(row)
        if (options.race) return send({ code: '23505', message: 'duplicate key' }, 409)
        return send(row)
      }
      return send(blocked ? [] : conversations.filter(c => (!eq('id') || c.id === eq('id')) && (url.searchParams.get('is_direct') !== 'eq.true' || c.is_direct)))
    }
    if (path.endsWith('/messages')) {
      if (req.method() === 'POST') { const row = { ...req.postDataJSON(), created_at: new Date().toISOString(), is_read: false }; messages.push(row); return send(row) }
      if (req.method() === 'PATCH') return send([])
      return send(messages.filter(m => (!eq('conversation_id') || m.conversation_id === eq('conversation_id')) && (!eq('id') || m.id === eq('id'))))
    }
    if (path.endsWith('/items') || path.endsWith('/items_visible')) return send([item].filter(i => (!eq('id') || i.id === eq('id')) && (!eq('user_id') || i.user_id === eq('user_id')) && (!eq('listing_type') || i.listing_type === eq('listing_type')) && (!eq('category') || i.category === eq('category'))))
    if (path.endsWith('/posts')) return send([{ id: POST, user_id: PEER, content: options.postContent ?? 'A quiet afternoon on campus.', is_pinned: options.pinned ?? false, images: [], profile: peer, created_at: item.created_at, like_count: 0, comment_count: 0, status: 'active', post_items: [] }])
    return send([])
  })
  return { writes, deletes, conversations, messages }
}

// Counts the menus and dialogs the page asks for from here on: a closed one stays in the page.
async function countQuestions(page: Page) {
  await page.evaluate(() => {
    type Ask = (options: unknown) => unknown
    const host = window as unknown as { uni: { showActionSheet: Ask; showModal: Ask }; __asked: number }
    host.__asked = 0
    for (const name of ['showActionSheet', 'showModal'] as const) {
      const ask = host.uni[name]
      host.uni[name] = options => { host.__asked += 1; return ask.call(host.uni, options) }
    }
  })
  return () => page.evaluate(() => (window as unknown as { __asked: number }).__asked)
}

/* Another member the reader blocked, who is in no conversation here. The block list is read once, at the
   start, before anybody else is blocked; lifting this block is answered here. */
async function blockAnother(page: Page) {
  let blocked = true
  await page.route('**/rest/v1/blocks?**', route => {
    const request = route.request(), url = new URL(request.url())
    if (request.method() === 'GET') return route.fulfill({ json: blocked ? [{ blocker_id: ME, blocked_id: OTHER }] : [] })
    if (request.method() !== 'DELETE' || url.searchParams.get('blocked_id') !== `eq.${OTHER}`) return route.fallback()
    blocked = false
    return route.fulfill({ status: 204 })
  })
}

// The reader lifts the block of that other member.
async function unblockAnother(page: Page) {
  await page.evaluate(async id => {
    const modulePath = '/src/composables/useModeration.ts'
    const { useModeration } = await import(modulePath)
    await useModeration().unblockUser(id)
  }, OTHER)
}

async function capture(page: Page, name: string) {
  if (!process.env.UI_AUDIT_CAPTURE) return
  const dir = resolve('../output/ui-followup-20260916', process.env.UI_AUDIT_CAPTURE)
  mkdirSync(dir, { recursive: true })
  await page.screenshot({ path: resolve(dir, `${name}.png`) })
}

for (const race of [false, true]) test(`seller DM ${race ? 'concurrent reverse-pair conflict' : 'start, send and reopen'} reuses conversation`, async ({ page }) => {
  const f = await fixture(page, { race })
  await page.goto(`/#/pages/seller/index?id=${PEER}`)
  await page.getByRole('button', { name: 'Message', exact: true }).click()
  await expect(page).toHaveURL(new RegExp(`pages/chat/index\\?id=${CONV}`))
  await expect(page.locator('.chat-header')).toContainText('Demo seller')
  await expect(page.locator('.chat-thread .item-card')).toHaveCount(0)
  await page.locator('.msg-input textarea').fill('Hi, are you around campus today?')
  await page.getByRole('button', { name: 'Send message', exact: true }).click()
  await expect.poll(() => f.messages.length).toBe(1)
  await page.goto(`/#/pages/seller/index?id=${PEER}`)
  await page.getByRole('button', { name: 'Message', exact: true }).click()
  await expect(page).toHaveURL(new RegExp(`pages/chat/index\\?id=${CONV}`))
  expect(f.writes.filter(w => w.path.endsWith('/conversations'))).toHaveLength(1)
  expect(f.conversations[0]).toMatchObject({ item_id: null, is_direct: true, buyer_id: ME, seller_id: PEER })
})

test('self and blocked seller have no message action', async ({ page }) => {
  await fixture(page, { blocked: true })
  for (const id of [ME, PEER]) {
    await page.goto(`/#/pages/seller/index?id=${id}`)
    await expect(page.locator('.seller-section, .blocked-state').first()).toBeVisible()
    await expect(page.getByRole('button', { name: 'Message', exact: true })).toHaveCount(0)
  }
})

test.describe('profile moderation', () => {
  test.setTimeout(30_000)
  for (const lang of ['en', 'zh'] as const) {
    const words = lang === 'en' ? en : zh
    test(`report a profile in ${lang}`, async ({ page }) => {
      const f = await fixture(page, { lang })
      await page.goto(`/#/pages/seller/index?id=${PEER}`)
      await page.locator('.seller-actions').getByRole('button', { name: words['a11y.more'], exact: true }).click()
      await page.getByText(words['report.reportUser'], { exact: true }).click()
      const sent = page.waitForResponse(response => response.request().method() === 'POST' && new URL(response.url()).pathname.endsWith('/reports'))
      await page.getByText(words['report.reasonAbuse'], { exact: true }).click()
      await page.getByRole('button', { name: words['welcome.skip'], exact: true }).click()
      await sent
      expect(f.writes.filter(write => write.path.endsWith('/reports')).map(write => write.data))
        .toEqual([{ reporter_id: ME, target_type: 'user', target_id: PEER, reason: words['report.reasonAbuse'], note: '' }])
      await expect(page.locator('.uni-simple-toast__text')).toHaveText(words['report.thanks'])
    })

    test(`block a profile in ${lang}`, async ({ page }) => {
      const f = await fixture(page, { lang })
      await page.goto(`/#/pages/seller/index?id=${PEER}`)
      await page.locator('.seller-actions').getByRole('button', { name: words['a11y.more'], exact: true }).click()
      await page.getByText(words['chat.blockUser'], { exact: true }).click()
      await expect(page.locator('uni-modal')).toContainText(words['block.hint'])
      const sent = page.waitForResponse(response => response.request().method() === 'POST' && new URL(response.url()).pathname.endsWith('/blocks'))
      await page.locator('.uni-modal__btn_primary').click()
      await sent
      await expect(page.locator('.blocked-title')).toHaveText(words['seller.blockedTitle'])
      await expect(page.locator('.seller-actions')).toHaveCount(0)
      expect(f.writes.filter(write => write.path.endsWith('/blocks')).map(write => write.data))
        .toEqual([{ blocker_id: ME, blocked_id: PEER }])
      await expect(page).toHaveURL(new RegExp(`pages/seller/index\\?id=${PEER}`))
      const unblock = page.locator('.blocked-state').getByRole('button', { name: words['plaza.unblock'], exact: true })
      await expect(unblock).toBeVisible()
      const removed = page.waitForResponse(response => response.request().method() === 'DELETE' && new URL(response.url()).pathname.endsWith('/blocks'))
      await unblock.click()
      await removed
      await expect(page.locator('.seller-section .nickname')).toHaveText(peer.nickname)
      await expect(page.locator('.gi-title')).toHaveText(item.title)
      await expect(page.locator('.blocked-state')).toHaveCount(0)
      expect(f.deletes).toHaveLength(1)
    })

    test(`a profile stays blocked after an unsuccessful unblock in ${lang}`, async ({ page }) => {
      const f = await fixture(page, { lang, blocked: true, refuseUnblock: true })
      await page.goto(`/#/pages/seller/index?id=${PEER}`)
      const unblock = page.locator('.blocked-state').getByRole('button', { name: words['plaza.unblock'], exact: true })
      await expect(unblock).toBeVisible()
      const removed = page.waitForResponse(response => response.request().method() === 'DELETE' && new URL(response.url()).pathname.endsWith('/blocks'))
      await unblock.click()
      await removed
      await expect(page.locator('.uni-simple-toast__text')).toHaveText(words['blocked.unblockFailed'])
      await expect(page.locator('.blocked-state')).toBeVisible()
      await expect(page.locator('.seller-actions')).toHaveCount(0)
      expect(f.deletes).toHaveLength(1)
    })
  }

  test('control: own and blocked profiles have no more action', async ({ page }) => {
    await fixture(page, { blocked: true })
    for (const id of [ME, PEER]) {
      await page.goto(`/#/pages/seller/index?id=${id}`)
      await expect(page.locator('.seller-section .nickname, .blocked-state').first()).toBeVisible()
      await expect(page.locator('.seller-actions')).toHaveCount(0)
    }
  })

  test('control: loading and missing profiles have no more action', async ({ page }) => {
    await fixture(page)
    let finishRead!: () => void
    const released = new Promise<void>(resolve => { finishRead = resolve })
    let profileRequested!: () => void
    const requested = new Promise<void>(resolve => { profileRequested = resolve })
    await page.route('**/rest/v1/profiles?**', async route => {
      profileRequested()
      await released
      return route.fulfill({ contentType: 'application/json', body: 'null' })
    })
    await page.goto(`/#/pages/seller/index?id=${PEER}`)
    await requested
    await expect(page.locator('.sk-avatar')).toBeVisible()
    await expect(page.locator('.seller-actions')).toHaveCount(0)
    finishRead()
    await expect(page.locator('.seller-unavailable')).toBeVisible()
    await expect(page.locator('.seller-actions')).toHaveCount(0)
  })

  test('signed out more action returns to the profile after sign in', async ({ page }) => {
    const f = await fixture(page, { anonymous: true })
    await serveSignIn(page)
    await page.goto(`/#/pages/seller/index?id=${PEER}`)
    await page.locator('.seller-actions').getByRole('button', { name: en['a11y.more'], exact: true }).click()
    await expect(page).toHaveURL(/pages\/login\/index\?intent=/)
    await signInWithPassword(page)
    await expect(page).toHaveURL(new RegExp(`pages/seller/index\\?id=${PEER}`))
    await expect(page.locator('.seller-actions')).toBeVisible()
    expect(f.writes.filter(write => /\/(?:reports|blocks)$/.test(write.path))).toEqual([])
  })

  for (const width of [390, 1180, 1280]) test(`three profile actions fit at ${width}px with a keyboard menu`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 })
    const f = await fixture(page)
    await page.goto(`/#/pages/seller/index?id=${PEER}`)
    const actions = page.locator('.seller-actions [role=button]')
    await expect(actions).toHaveCount(3)
    const boxes = await actions.evaluateAll(nodes => nodes.map(node => {
      const rect = node.getBoundingClientRect()
      return { x: rect.x, y: rect.y, width: rect.width, height: rect.height, overflow: node.scrollWidth > node.clientWidth }
    }))
    expect(Math.max(...boxes.map(box => box.y)) - Math.min(...boxes.map(box => box.y))).toBeLessThanOrEqual(1)
    for (const box of boxes) {
      expect(box.height).toBeGreaterThanOrEqual(40)
      expect(box.overflow).toBe(false)
    }
    expect(boxes[2].width).toBeGreaterThanOrEqual(40)
    const asked = await countQuestions(page)
    const menu = page.locator('.uni-actionsheet_toggle')
    // Held until the menu is up, then let go: the release leaves it open with nothing chosen.
    await actions.last().focus()
    await page.keyboard.down('Enter')
    await expect(page.getByText(en['report.reportUser'], { exact: true })).toBeVisible()
    await page.keyboard.up('Enter')
    await expect(menu).toHaveCount(1)
    await expect(page.getByText(en['report.reportUser'], { exact: true })).toBeVisible()
    await expect(page.getByText(en['chat.blockUser'], { exact: true })).toBeVisible()
    expect(await asked()).toBe(1)
    // Wide screens show the menu without its cancel row.
    await page.keyboard.press('Escape')
    await expect(menu).toHaveCount(0)
    expect(await asked()).toBe(1)
    expect(f.writes.filter(write => /\/(?:reports|blocks)$/.test(write.path))).toEqual([])
  })

  test('a profile menu left open across an account change does nothing', async ({ page }) => {
    const f = await fixture(page)
    await page.goto(`/#/pages/seller/index?id=${PEER}`)
    await page.locator('.seller-actions').getByRole('button', { name: en['a11y.more'], exact: true }).click()
    await expect(page.getByText(en['report.reportUser'], { exact: true })).toBeVisible()
    const asked = await countQuestions(page)
    await serveSignIn(page, { user: '66666666-6666-4666-8666-666666666666' })
    await page.evaluate(async email => {
      const modulePath = '/src/composables/useAuth.ts'
      const { useAuth } = await import(modulePath)
      await useAuth().signOut({ redirect: false })
      const { error } = await useAuth().signIn(email, 'Synthetic-pass-1')
      if (error) throw error
    }, SIGN_IN_EMAIL)
    // The profile is shown again for the account now signed in, with the menu still open over it.
    await expect(page.locator('.seller-actions')).toBeVisible()
    await page.getByText(en['report.reportUser'], { exact: true }).click()
    await expect(page.locator('.uni-actionsheet_toggle')).toHaveCount(0)
    expect(await asked()).toBe(0)
    expect(f.writes.filter(write => /\/(?:reports|blocks)$/.test(write.path))).toEqual([])
  })

  test('a mounted chat follows blocking on the profile above it', async ({ page }) => {
    const f = await fixture(page)
    f.conversations.push({ id: CONV, buyer_id: ME, seller_id: PEER, buyer: profile, seller: peer, item: null, is_direct: true })
    await page.goto(`/#/pages/chat/index?id=${CONV}`)
    await expect(page.locator('.msg-input textarea')).toBeVisible()
    await page.evaluate(id => (window as any).uni.navigateTo({ url: `/pages/seller/index?id=${id}` }), PEER)
    await page.locator('.seller-actions').getByRole('button', { name: en['a11y.more'], exact: true }).click()
    await page.getByText(en['chat.blockUser'], { exact: true }).click()
    await page.locator('.uni-modal__btn_primary').click()
    await expect(page.locator('.blocked-state')).toBeVisible()
    await page.locator('.secondary-page--seller .back-btn').click()
    await expect(page.locator('.cu-title')).toHaveText(en['seller.blockedTitle'])
    await expect(page.locator('.cu-sub')).toHaveText(en['seller.blockedSub'])
    await expect(page.locator('.msg-input textarea')).toHaveCount(0)
  })

  test('a mounted chat resumes after its profile is unblocked', async ({ page }) => {
    const f = await fixture(page)
    f.conversations.push({ id: CONV, buyer_id: ME, seller_id: PEER, buyer: profile, seller: peer, item: null, is_direct: true })
    await page.goto(`/#/pages/chat/index?id=${CONV}`)
    await expect(page.locator('.msg-input textarea')).toBeVisible()
    await page.evaluate(id => (window as any).uni.navigateTo({ url: `/pages/seller/index?id=${id}` }), PEER)
    await page.locator('.seller-actions').getByRole('button', { name: en['a11y.more'], exact: true }).click()
    await page.getByText(en['chat.blockUser'], { exact: true }).click()
    await page.locator('.uni-modal__btn_primary').click()
    const unblock = page.locator('.blocked-state').getByRole('button', { name: en['plaza.unblock'], exact: true })
    await expect(unblock).toBeVisible()
    let release!: () => void
    const held = new Promise<void>(resolve => { release = resolve })
    await page.route('**/rest/v1/blocks?**', async route => {
      if (route.request().method() === 'DELETE') await held
      await route.fallback()
    })
    const requested = page.waitForRequest(request => request.method() === 'DELETE' && new URL(request.url()).pathname.endsWith('/blocks'))
    await unblock.click()
    await requested
    await expect(unblock).toHaveAttribute('aria-disabled', 'true')
    await expect(unblock).toHaveCSS('opacity', '0.5')
    await unblock.dispatchEvent('click')
    release()
    await expect(page.locator('.seller-section .nickname')).toBeVisible()
    expect(f.deletes).toHaveLength(1)
    await page.locator('.secondary-page--seller .back-btn').click()
    await expect(page.locator('.msg-input textarea')).toBeVisible()
    await expect(page.locator('.chat-unavailable')).toHaveCount(0)
  })

  test('a mounted chat resumes when an unblock left behind completes', async ({ page }) => {
    const f = await fixture(page)
    f.conversations.push({ id: CONV, buyer_id: ME, seller_id: PEER, buyer: profile, seller: peer, item: null, is_direct: true })
    await page.goto(`/#/pages/chat/index?id=${CONV}`)
    await expect(page.locator('.msg-input textarea')).toBeVisible()
    await page.evaluate(id => (window as any).uni.navigateTo({ url: `/pages/seller/index?id=${id}` }), PEER)
    await page.locator('.seller-actions').getByRole('button', { name: en['a11y.more'], exact: true }).click()
    await page.getByText(en['chat.blockUser'], { exact: true }).click()
    await page.locator('.uni-modal__btn_primary').click()
    const unblock = page.locator('.blocked-state').getByRole('button', { name: en['plaza.unblock'], exact: true })
    await expect(unblock).toBeVisible()
    let release!: () => void
    const held = new Promise<void>(resolve => { release = resolve })
    await page.route('**/rest/v1/blocks?**', async route => {
      if (route.request().method() === 'DELETE') await held
      await route.fallback()
    })
    const isDelete = (request: { method(): string; url(): string }) => request.method() === 'DELETE' && new URL(request.url()).pathname.endsWith('/blocks')
    const requested = page.waitForRequest(isDelete)
    await unblock.click()
    await requested
    await page.locator('.secondary-page--seller .back-btn').click()
    await expect(page.locator('.cu-title')).toHaveText(en['seller.blockedTitle'])
    const removed = page.waitForResponse(response => isDelete(response.request()))
    release()
    await removed
    await expect(page.locator('.msg-input textarea')).toBeVisible()
    await expect(page.locator('.chat-unavailable')).toHaveCount(0)
    expect(f.deletes).toHaveLength(1)
  })

  /* Two columns: the right column opens the conversation again once an unblock left behind is stored. */
  test.describe('an unblock stored after the right column read the conversation', () => {
    async function unblockLeftBehind(page: Page, options: { refuseUnblock?: boolean; gone?: boolean } = {}) {
      await page.setViewportSize({ width: 1280, height: 800 })
      const f = await fixture(page, { refuseUnblock: options.refuseUnblock })
      f.conversations.push({ id: CONV, buyer_id: ME, seller_id: PEER, buyer: profile, seller: peer, item: null, is_direct: true })
      await page.goto('/#/pages/messages/index')
      await page.locator('.conv-item').click()
      const pane = page.locator('.msg-thread-pane')
      await expect(pane.locator('.msg-input textarea')).toBeVisible()
      await page.evaluate(id => (window as any).uni.navigateTo({ url: `/pages/seller/index?id=${id}` }), PEER)
      await page.locator('.seller-actions').getByRole('button', { name: en['a11y.more'], exact: true }).click()
      await page.getByText(en['chat.blockUser'], { exact: true }).click()
      await page.locator('.uni-modal__btn_primary').click()
      const unblock = page.locator('.blocked-state').getByRole('button', { name: en['plaza.unblock'], exact: true })
      await expect(unblock).toBeVisible()
      // While the block stands (or the conversation is gone) the server answers the conversation as PostgREST does when it has no row.
      let unblocked = false
      let reads = 0
      await page.route('**/rest/v1/conversations?**', route => {
        if (!(route.request().headers().accept || '').includes('vnd.pgrst.object')) return route.fallback()
        reads += 1
        if (unblocked && !options.gone) return route.fallback()
        return route.fulfill({ status: 406, contentType: 'application/json', body: JSON.stringify({
          code: 'PGRST116', details: 'The result contains 0 rows', hint: null, message: 'JSON object requested, multiple (or no) rows returned',
        }) })
      })
      let release!: () => void
      const held = new Promise<void>(resolve => { release = resolve })
      await page.route('**/rest/v1/blocks?**', async route => {
        if (route.request().method() === 'DELETE') await held
        await route.fallback()
      })
      const isDelete = (request: { method(): string; url(): string }) => request.method() === 'DELETE' && new URL(request.url()).pathname.endsWith('/blocks')
      const requested = page.waitForRequest(isDelete)
      await unblock.click()
      await requested
      const emptyAnswer = page.waitForResponse(response => response.status() === 406 && new URL(response.url()).pathname.endsWith('/conversations'))
      await page.locator('.secondary-page--seller .back-btn').click()
      await emptyAnswer
      await expect(pane.locator('.cu-title')).toHaveText(en['chat.unavailableTitle'])
      const readsBefore = reads
      const removed = page.waitForResponse(response => isDelete(response.request()))
      unblocked = !options.refuseUnblock
      release()
      const answer = await removed
      return { f, pane, answer, readsBefore, reads: () => reads }
    }
    /* Later, a page opened over the inbox and closed again: the right column is drawn anew and asks for
       the conversation once more. Whatever the answer before it started has been asked for by then. */
    async function laterRead(page: Page) {
      const read = page.waitForResponse(response => (
        (response.request().headers().accept || '').includes('vnd.pgrst.object') && new URL(response.url()).pathname.endsWith('/conversations')
      ))
      await page.evaluate(id => (window as any).uni.navigateTo({ url: `/pages/seller/index?id=${id}` }), PEER)
      await page.locator('.secondary-page--seller .back-btn').click()
      await read
    }

    test('the right column shows the message box again', async ({ page }) => {
      const { f, pane, answer } = await unblockLeftBehind(page)
      expect(answer.ok()).toBe(true)
      await expect(pane.locator('.msg-input textarea')).toBeVisible()
      await expect(pane.locator('.chat-unavailable')).toHaveCount(0)
      expect(f.deletes).toHaveLength(1)
    })

    test('control: a refused unblock leaves it closed', async ({ page }) => {
      const { pane, answer, readsBefore, reads } = await unblockLeftBehind(page, { refuseUnblock: true })
      expect(answer.status()).toBe(503)
      await expect(pane.locator('.cu-title')).toHaveText(en['chat.unavailableTitle'])
      await expect(pane.locator('.msg-input textarea')).toHaveCount(0)
      await laterRead(page)
      expect(reads()).toBe(readsBefore + 1)
    })

    test('a conversation that is gone is asked for once more and stays closed', async ({ page }) => {
      const { pane, answer, readsBefore, reads } = await unblockLeftBehind(page, { gone: true })
      expect(answer.ok()).toBe(true)
      await expect.poll(reads).toBe(readsBefore + 1)
      // The closed state is drawn again once that answer has been handled.
      await expect(pane.locator('.cu-title')).toHaveText(en['chat.unavailableTitle'])
      await expect(pane.locator('.msg-input textarea')).toHaveCount(0)
      await laterRead(page)
      expect(reads()).toBe(readsBefore + 2)
    })
  })

  /* A chat the server closed because the other member blocked the reader stays closed, without a
     second notice, when the reader lifts a block of somebody else. */
  test.describe('a chat the other member closed', () => {
    const unavailable = (response: { status(): number; url(): string }) => (
      response.status() === 406 && new URL(response.url()).pathname.endsWith('/conversations')
    )

    async function closedChat(page: Page) {
      await page.setViewportSize({ width: 1280, height: 800 })
      const f = await fixture(page)
      f.conversations.push({ id: CONV, buyer_id: ME, seller_id: PEER, buyer: profile, seller: peer, item: null, is_direct: true })
      await blockAnother(page)
      // The server answers the conversation as PostgREST does when it has no row.
      await page.route('**/rest/v1/conversations?**', route => (
        (route.request().headers().accept || '').includes('vnd.pgrst.object')
          ? route.fulfill({ status: 406, contentType: 'application/json', body: JSON.stringify({
            code: 'PGRST116', details: 'The result contains 0 rows', hint: null, message: 'JSON object requested, multiple (or no) rows returned',
          }) })
          : route.fallback()
      ))
      await page.goto('/#/pages/messages/index')
      await expect(page.locator('.conv-item')).toBeVisible()
      await page.evaluate(() => {
        const host = window as unknown as { uni: { showToast: (options: { title?: string }) => unknown }; __toasts: string[] }
        host.__toasts = []
        const show = host.uni.showToast
        host.uni.showToast = options => { host.__toasts.push(String(options?.title ?? '')); return show.call(host.uni, options) }
      })
      const answered = page.waitForResponse(unavailable)
      await page.locator('.conv-item').click()
      await answered
      const pane = page.locator('.msg-thread-pane')
      await expect(pane.locator('.cu-title')).toHaveText(en['chat.unavailableTitle'])
      const notices = async () => (await page.evaluate(() => (window as unknown as { __toasts: string[] }).__toasts))
        .filter(title => title === en['chat.unavailableTitle'])
      return { pane, notices }
    }

    test('control: opening it says it is unavailable', async ({ page }) => {
      const { notices } = await closedChat(page)
      expect(await notices()).toHaveLength(1)
    })

    test('a block of somebody else lifted leaves it closed without a second notice', async ({ page }) => {
      const { pane, notices } = await closedChat(page)
      const askedAgain = page.waitForResponse(unavailable)
      await unblockAnother(page)
      await askedAgain
      // The closed state is drawn again once that answer has been handled.
      await expect(pane.locator('.cu-title')).toHaveText(en['chat.unavailableTitle'])
      await expect(pane.locator('.msg-input textarea')).toHaveCount(0)
      expect(await notices()).toHaveLength(1)
    })
  })

  test('a profile open twice follows an unblock on the upper one', async ({ page }) => {
    const f = await fixture(page, { blocked: true })
    const openPages = () => page.evaluate(() => (window as unknown as { getCurrentPages: () => unknown[] }).getCurrentPages().length)
    const blockedState = page.locator('.blocked-state').filter({ visible: true })
    const nickname = page.locator('.seller-section .nickname').filter({ visible: true })
    await page.goto(`/#/pages/seller/index?id=${PEER}`)
    await expect(blockedState).toBeVisible()
    await page.evaluate(id => (window as any).uni.navigateTo({ url: `/pages/seller/index?id=${id}` }), PEER)
    await expect.poll(openPages).toBe(2)
    await blockedState.getByRole('button', { name: en['plaza.unblock'], exact: true }).click()
    await expect(nickname).toHaveText(peer.nickname)
    await page.locator('.secondary-page--seller .back-btn').filter({ visible: true }).click()
    await expect.poll(openPages).toBe(1)
    await expect(nickname).toHaveText(peer.nickname)
    await expect(page.locator('.blocked-state')).toHaveCount(0)
    expect(f.deletes).toHaveLength(1)
  })

  test('a mounted chat follows the shared block state', async ({ page }) => {
    const f = await fixture(page)
    f.conversations.push({ id: CONV, buyer_id: ME, seller_id: PEER, buyer: profile, seller: peer, item: null, is_direct: true })
    await page.goto(`/#/pages/chat/index?id=${CONV}`)
    await expect(page.locator('.msg-input textarea')).toBeVisible()
    await page.evaluate(async id => {
      const modulePath = '/src/composables/useModeration.ts'
      const { useModeration } = await import(modulePath)
      await useModeration().blockUser(id)
    }, PEER)
    await expect(page.locator('.cu-title')).toHaveText(en['seller.blockedTitle'])
    await expect(page.locator('.msg-input textarea')).toHaveCount(0)
  })

  test('two columns remount an unavailable conversation after a profile block', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 })
    const f = await fixture(page)
    f.conversations.push({ id: CONV, buyer_id: ME, seller_id: PEER, buyer: profile, seller: peer, item: null, is_direct: true })
    await page.goto('/#/pages/messages/index')
    await page.locator('.conv-item').click()
    await expect(page.locator('.msg-thread-pane .msg-input textarea')).toBeVisible()
    await page.evaluate(id => (window as any).uni.navigateTo({ url: `/pages/seller/index?id=${id}` }), PEER)
    await page.locator('.seller-actions').getByRole('button', { name: en['a11y.more'], exact: true }).click()
    await page.getByText(en['chat.blockUser'], { exact: true }).click()
    await page.locator('.uni-modal__btn_primary').click()
    await expect(page.locator('.blocked-state')).toBeVisible()
    await page.locator('.secondary-page--seller .back-btn').click()
    await expect(page.locator('.msg-thread-pane .cu-title')).toHaveText(en['chat.unavailableTitle'])
    await expect(page.locator('.msg-thread-pane .msg-input textarea')).toHaveCount(0)
  })

  test('control: blocking inside a chat keeps its notice and returns', async ({ page }) => {
    await fixture(page)
    await page.goto(`/#/pages/seller/index?id=${PEER}`)
    await page.getByRole('button', { name: en['seller.message'], exact: true }).click()
    await expect(page.locator('.msg-input textarea')).toBeVisible()
    await page.locator('.ch-more').click()
    await page.getByText(en['chat.blockUser'], { exact: true }).click()
    await page.evaluate(expected => {
      ;(window as any).__blockNotice = new Promise<void>((resolve, reject) => {
        const observer = new MutationObserver(() => {
          if (document.querySelector('body > div.sr-only[role="status"]')?.textContent?.trim() !== expected) return
          clearTimeout(timeout)
          observer.disconnect()
          resolve()
        })
        const timeout = setTimeout(() => { observer.disconnect(); reject(new Error('Block notice was not announced')) }, 10_000)
        observer.observe(document, { childList: true, subtree: true, characterData: true })
      })
    }, en['block.success'])
    await page.locator('.uni-modal__btn_primary').click()
    await page.evaluate(() => (window as any).__blockNotice)
    await expect(page).toHaveURL(new RegExp(`pages/seller/index\\?id=${PEER}`))
  })
})

for (const lang of ['zh', 'en'] as const) for (const owner of [false, true]) {
  test(`direct chat header ${lang} as ${owner ? 'seller' : 'buyer'} names the join month and opens the profile`, async ({ page }) => {
    const copy = copyByLanguage[lang]!
    const f = await dealFixture(page, { lang, owner, direct: true })
    const other = owner ? f.buyer : f.seller
    const reads: string[] = []
    page.on('request', request => {
      const url = new URL(request.url())
      if (url.pathname.endsWith('/conversations') && url.searchParams.get('id') === `eq.${CONV}`) reads.push(url.searchParams.get('select') || '')
    })
    await page.goto(`/#/pages/seller/index?id=${other.id}`)
    await page.getByRole('button', { name: copy['seller.message'], exact: true }).click()
    await expect(page).toHaveURL(new RegExp(`pages/chat/index\\?id=${CONV}`))
    const header = page.locator('.chat-header')
    await expect(header).toContainText(other.nickname)
    await expect(header).toContainText(copy['detail.sellerJoined'].replace('{month}', lang === 'zh' ? '2026.09' : 'Sep 2026'))
    for (const who of ['buyer', 'seller']) {
      expect(reads.some(select => new RegExp(`${who}:profiles![^(]+\\([^)]*is_illini_verified[^)]*created_at[^)]*avg_rating[^)]*rating_count`).test(select))).toBe(true)
    }
    await header.getByText(other.nickname, { exact: true }).click()
    await expect(page).toHaveURL(new RegExp(`pages/seller/index\\?id=${other.id}`))
  })
}

for (const kind of ['sell', 'wanted'] as const) test(`publish ${kind} from a category carries context into a fresh and cached composer`, async ({ page }) => {
  await fixture(page)
  await page.goto('/#/')
  if (kind === 'wanted') await page.getByRole('tab', { name: 'Wanted', exact: true }).click()
  await page.locator('.cat-bar').getByRole('button', { name: 'Electronics', exact: true }).click()
  await page.locator('.feed-publish').click()
  await expect(page.locator('.lt-seg.on')).toContainText(kind === 'wanted' ? 'Wanted' : 'Selling')
  await expect(page.locator('.field-value').first()).toContainText('Electronics')
  if (kind === 'wanted') {
    await expect(page.getByRole('heading', { name: 'Post a request', exact: true })).toBeVisible()
    await expect(page.getByRole('textbox', { name: 'Describe what you need, preferred condition and timing...', exact: true })).toBeVisible()
    await expect(page.locator('.image-tip')).toContainText('Add reference images')
    await expect(page.getByRole('button', { name: 'Flexible budget', exact: true })).toContainText('Discuss the price with the seller')
  }
  // An untouched category prefill is not a draft. Re-enter via
  // a different category to exercise uni-app's cached tab (no second onLoad).
  await page.locator('.tabbar').getByRole('button', { name: 'Home', exact: true }).click()
  await expect(page.getByText('Save', { exact: true })).toHaveCount(0)
  await expect(page.locator('.feed-publish')).toBeVisible()
  await page.locator('.cat-bar').getByRole('button', { name: 'Furniture', exact: true }).click()
  await page.locator('.feed-publish').click()
  await expect(page.locator('.field-value').first()).toContainText('Furniture')
})

test('a category entry preserves a saved draft when the user chooses Keep', async ({ page }) => {
  await fixture(page)
  await page.goto('/#/pages/publish/index')
  const title = page.getByRole('textbox', { name: 'Title (required)', exact: true })
  await title.fill('My existing listing draft')
  await page.locator('.image-tip').click()
  await page.locator('.tabbar').getByRole('button', { name: 'Home', exact: true }).click()
  await page.getByText('Save', { exact: true }).click()
  await page.getByRole('tab', { name: 'Wanted', exact: true }).click()
  await page.locator('.cat-bar').getByRole('button', { name: 'Electronics', exact: true }).click()
  await page.locator('.feed-publish').click()
  await page.getByText('Keep', { exact: true }).click()
  await expect(title).toHaveValue('My existing listing draft')
  await expect(page.locator('.lt-seg.on')).toContainText('Selling')
})

test('anonymous category publishing requests login without creating a listing', async ({ page }) => {
  const f = await fixture(page, { anonymous: true })
  await page.goto('/#/')
  await page.getByRole('tab', { name: 'Wanted', exact: true }).click()
  await page.locator('.cat-bar').getByRole('button', { name: 'Books', exact: true }).click()
  await page.locator('.feed-publish').click()
  await expect(page).toHaveURL(/pages\/login\/index\?intent=/)
  expect(f.writes.filter(w => w.path.endsWith('/items'))).toHaveLength(0)
})

test('authorized publish return parses type and category on initial page load', async ({ page }) => {
  await fixture(page)
  await page.goto('/#/pages/publish/index?listingType=wanted&category=books')
  await expect(page.locator('.lt-seg.on')).toContainText('Wanted')
  await expect(page.locator('.field-value').first()).toContainText('Books')
})

for (const [name, width, height] of [['phone',390,844],['ipad-portrait',820,1180],['ipad-landscape',1180,820],['mac',1920,1080]] as const) {
  for (const theme of ['light', 'dark']) test.describe(`${name} ${theme}`, () => {
    test.use({ viewport: { width, height } })
    test('deep routes keep navigation and usable content width', async ({ page }) => {
      await fixture(page, { theme })
      for (const route of ['settings/index','notifications/index','profile/edit','following/index','history/index','saved-searches/index','blocked/index','my-items/index','search/index','legal/index','illini-verify/index',`seller/index?id=${PEER}`,`post/index?id=${POST}`]) {
        await page.goto(`/#/pages/${route}`)
        const content = page.locator('.secondary-content')
        await expect(content).toBeVisible()
        await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true)
        const box = (await content.boundingBox())!
        expect(box.width, route).toBeGreaterThan(width >= 768 ? Math.min(width - 300, 750) : width - (route === 'illini-verify/index' ? 60 : 10))
        if (width >= 768) {
          await expect(page.locator('.app-sidebar')).toBeVisible()
          expect(box.x).toBeGreaterThanOrEqual(240)
          expect(box.x + box.width).toBeLessThanOrEqual(width)
        } else await expect(page.locator('.app-sidebar')).toBeHidden()
        if (['settings/index',`seller/index?id=${PEER}`].includes(route)) await capture(page, `${name}-${theme}-${route.split('/')[0]}`)
      }
      await page.goto('/#/pages/plaza/index')
      await page.locator(width >= 1024 ? '.cx-compose' : '.community-fab').click()
      const dialog = page.locator('.composer-fullpage')
      await expect(dialog).toBeVisible()
      await expect(dialog.getByRole('button', { name: 'Add photos', exact: true })).toBeVisible()
      // Visibility also includes the entrance animation. Measure the settled
      // layout, not a translucent frame with fractional transform rounding.
      await dialog.evaluate(async element => {
        await Promise.all(element.getAnimations().map(animation => animation.finished))
      })
      await expect(dialog).toHaveCSS('opacity', '1')
      await expect(dialog).toHaveCSS('transform', 'none')
      const box = (await dialog.boundingBox())!
      expect(box.width).toBeGreaterThan(width >= 768 ? 650 : 380)
      expect(box.height).toBeLessThanOrEqual(height)
      if (width >= 768) expect(box.height).toBeLessThan(height - 35)
      await capture(page, `${name}-${theme}-composer`)
      // Model the visual viewport shrinking for a software keyboard, including
      // iPad: the photo toolbar must remain in the visible area.
      const visibleHeight = height - 330
      await page.evaluate(h => {
        Object.defineProperty(visualViewport!, 'height', { configurable: true, value: h })
        Object.defineProperty(visualViewport!, 'offsetTop', { configurable: true, value: 0 })
        visualViewport!.dispatchEvent(new Event('resize'))
      }, visibleHeight)
      await expect.poll(async () => {
        const footer = (await dialog.locator('.comp-footer').boundingBox())!
        return footer.y + footer.height
      }).toBeLessThanOrEqual(visibleHeight + 1)
      await dialog.getByText('Cancel', { exact: true }).click()
      await expect(dialog).toHaveCount(0)
    })
  })
}

for (const width of [390, 1440]) test(`plaza long post ${width}px: compact accessible name and independent controls`, async ({ page }) => {
  const content = 'Campus update 校园动态\n' + 'Bring useful items and tell us what you need. 欢迎分享校园里的实用信息。\n'.repeat(28)
  await page.setViewportSize({ width, height: 900 })
  await fixture(page, { anonymous: true, postContent: content })
  await page.goto('/#/pages/plaza/index?view=all')
  const card = page.locator('.post-tappable')
  await expect(card).toHaveAccessibleName(/^Open post by Demo seller: Campus update 校园动态/)
  const label = await card.getAttribute('aria-label')
  expect(label!.length).toBeLessThan(180)
  expect(label).not.toMatch(/\n/)
  await expect(page.locator('.post-content')).toHaveText(content, { useInnerText: true })
  // Snapshot and computed name must both remain useful for a real long post.
  expect(await card.ariaSnapshot()).toContain('button "Open post by Demo seller:')
  await card.getByRole('button', { name: 'Demo seller', exact: true }).last().click()
  await expect(page).toHaveURL(new RegExp(`pages/seller/index\\?id=${PEER}`))
  await page.goto('/#/pages/plaza/index?view=all')
  await card.focus(); await page.keyboard.press('Enter')
  await expect(page).toHaveURL(new RegExp(`pages/post/index\\?id=${POST}`))
})

test('plaza long pinned post: expand and collapse keep full content readable', async ({ page }) => {
  const content = 'Campus update\n' + 'A long multilingual announcement. 校园公告。\n'.repeat(35)
  await fixture(page, { anonymous: true, postContent: content, pinned: true })
  await page.goto('/#/pages/plaza/index?view=all')
  await page.getByRole('button', { name: 'Tap to expand', exact: true }).click()
  await expect(page.locator('.post-tappable')).toHaveAttribute('role', 'group')
  await expect(page.locator('.post-content')).toHaveText(content, { useInnerText: true })
  await page.getByRole('button', { name: 'Collapse', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Tap to expand', exact: true })).toBeVisible()
  await expect(page).toHaveURL(/pages\/plaza\/index/)
})
