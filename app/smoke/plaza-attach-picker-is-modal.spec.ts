import { test, expect, type Page } from '@playwright/test'
import { supabaseRefForBuild } from './supabase-ref'
import { CURRENT_CONSENT_VERSION } from '../src/legal'

// Mocked HTTP sessions must never reach the hosted Realtime service.
test.beforeEach(async ({ page }) => {
  await page.routeWebSocket(/\.supabase\.co(?:[:/]|$)/, socket => socket.close())
})

/**
 * The attach-item picker says it is modal. It has to actually be modal.
 *
 * Its backdrop carried two classes: `sheet-mask`, declared only inside
 * detail/index.vue and saved-searches/index.vue — both `<style scoped>`, so it
 * resolved to nothing here — and `sheet-mask-over-composer`, which set a
 * z-index and nothing else. A z-index on a `position: static` element does
 * nothing, so the backdrop was a transparent 390x0 strip in normal flow.
 *
 * Measured on the unfixed page, with the picker open:
 *
 *   position: static · background: rgba(0,0,0,0) · rect: 390x0
 *   elementFromPoint(195, 80) -> textarea.uni-textarea-textarea
 *   tapping outside the sheet left it open
 *
 * So nothing was dimmed, the composer underneath stayed typeable, and the tap
 * that every sheet in this app closes on went to the composer instead. The
 * sheet is aria-modal="true", so assistive tech was told the page behind it was
 * inert while it was fully reachable.
 *
 * Computed style is what catches this one; the earlier occlusion work needed
 * elementFromPoint because the styles were all correct. Both are asserted here
 * because either alone can be satisfied without the other being true.
 */

const REF = supabaseRefForBuild()
const UID = '11111111-1111-4111-8111-111111111111'
const GEN = 'attach-picker-generation-0001'
const PROFILE = {
  id: UID, nickname: 'Test User', avatar_url: null, tos_version: CURRENT_CONSENT_VERSION,
  suspension_level: 0, suspended_until: null, is_illini_verified: true, bio: 'hi', location: 'UIUC',
}
// Well above the sheet, which is bottom-anchored at max-height 70vh.
const ABOVE_THE_SHEET_Y = 80

async function openPlazaComposer(page: Page) {
  await page.addInitScript(([ref, uid, gen]) => {
    localStorage.setItem('welcomed', '1')
    localStorage.setItem('lang', 'en')
    localStorage.setItem('theme_pref', 'light')
    localStorage.setItem(`sb-${ref}-auth-token`, JSON.stringify({
      tag: 'caaci-auth-value-v2', generation: gen,
      value: JSON.stringify({
        access_token: 'stub', token_type: 'bearer', expires_in: 3600,
        expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: 'r',
        user: { id: uid, email: 'a@illinois.edu', aud: 'authenticated', role: 'authenticated' },
      }),
    }))
    localStorage.setItem(`sb-${ref}-auth-token-auth-boundary-v2`, JSON.stringify({
      v: 2, mode: 'allowed', generation: gen,
    }))
  }, [REF, UID, GEN] as const)

  await page.route('**/*.supabase.co/**', async route => {
    const body = route.request().url().includes('/rpc/get_my_profile') ? PROFILE : []
    await route.fulfill({
      status: 200, contentType: 'application/json',
      headers: { 'content-range': '0-0/1' }, body: JSON.stringify(body),
    })
  })

  await page.goto('/#/pages/plaza/index', { waitUntil: 'networkidle' })
  await page.getByRole('button', { name: 'New topic', exact: true }).filter({ visible: true }).click({ timeout: 15_000 })
  await expect(page.locator('.comp-attach-btn').first()).toBeVisible({ timeout: 10_000 })
}

function whatIsAt(page: Page, y: number) {
  return page.evaluate(probeY => {
    const hit = document.elementFromPoint(window.innerWidth / 2, probeY) as HTMLElement | null
    return hit ? `${hit.tagName.toLowerCase()}.${String(hit.className)}` : 'nothing'
  }, y)
}

test('the attach picker covers the composer it opens over', async ({ page }) => {
  await openPlazaComposer(page)

  // The control comes first: before the picker opens, this point belongs to
  // the composer. Without it, every assertion below is satisfied by a page
  // that renders a permanent full-screen mask.
  expect(await page.evaluate(y => {
    const hit = document.elementFromPoint(window.innerWidth / 2, y)
    return !!hit && !!document.querySelector('.composer-fullpage')?.contains(hit)
  }, ABOVE_THE_SHEET_Y), 'the composer was not under the probe point').toBe(true)

  await page.locator('.comp-attach-btn').first().click()
  await expect(page.locator('.attach-sheet')).toBeVisible({ timeout: 10_000 })

  const mask = await page.evaluate(() => {
    const el = document.querySelector('.sheet-mask-over-composer') as HTMLElement | null
    if (!el) return null
    const style = getComputedStyle(el)
    const rect = el.getBoundingClientRect()
    return {
      position: style.position,
      transparent: style.backgroundColor === 'rgba(0, 0, 0, 0)',
      coversViewport: rect.width >= window.innerWidth && rect.height >= window.innerHeight,
    }
  })

  expect(mask, 'the backdrop element is gone entirely').not.toBeNull()
  // A z-index on a static element is inert, which is what made this invisible.
  expect(mask!.position, 'the backdrop is not positioned, so its z-index does nothing').not.toBe('static')
  expect(mask!.transparent, 'the backdrop dims nothing').toBe(false)
  expect(mask!.coversViewport, 'the backdrop does not cover the screen').toBe(true)
  expect(await whatIsAt(page, ABOVE_THE_SHEET_Y), 'the composer is still reachable behind an aria-modal dialog')
    .toContain('sheet-mask-over-composer')
})

test('tapping beside the attach picker closes it', async ({ page }) => {
  await openPlazaComposer(page)
  await page.locator('.comp-attach-btn').first().click()
  await expect(page.locator('.attach-sheet')).toBeVisible({ timeout: 10_000 })

  await page.mouse.click(page.viewportSize()!.width / 2, ABOVE_THE_SHEET_Y)

  await expect(page.locator('.attach-sheet'), 'the tap went to the composer instead of the backdrop')
    .toBeHidden({ timeout: 5_000 })
})

const myListings = (count: number) => Array.from({ length: count }, (_, index) => ({
  id: `99999999-9999-4999-8999-${String(index).padStart(12, '0')}`, user_id: UID, title: `My listing ${index + 1}`,
  title_i18n: null, price: 10 + index, images: [], image_dimensions: [], status: 'active', listing_type: 'sell',
}))

test('the attach picker list ends inside its sheet and its last item inside the window', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const items = myListings(12)
  await openPlazaComposer(page)
  await page.route('**/rest/v1/items?**', route => route.fulfill({
    status: 200, contentType: 'application/json', headers: { 'content-range': `0-${items.length - 1}/${items.length}` },
    body: JSON.stringify(new URL(route.request().url()).searchParams.get('user_id') === `eq.${UID}` ? items : []),
  }))
  await page.locator('.comp-attach-btn').first().click()
  await expect(page.locator('.attach-sheet')).toBeVisible({ timeout: 10_000 })
  await expect(page.locator('.as-item')).toHaveCount(items.length)

  const edges = await page.locator('.as-list').evaluate(element => ({
    list: element.getBoundingClientRect().right,
    parent: element.parentElement!.getBoundingClientRect().right,
  }))
  expect(edges.list).toBeLessThanOrEqual(edges.parent)

  const last = page.locator('.as-item').last()
  // Only the list's own vertical scroll moves, so a box wider than the window is not scrolled sideways into view.
  await last.evaluate(element => {
    let scroller = element.parentElement
    while (scroller && !/auto|scroll/.test(getComputedStyle(scroller).overflowY)) scroller = scroller.parentElement
    if (scroller) scroller.scrollTop = scroller.scrollHeight
  })
  const rect = await last.evaluate(element => {
    const box = element.getBoundingClientRect()
    return { left: box.left, right: box.right, top: box.top, bottom: box.bottom, width: window.innerWidth, height: window.innerHeight }
  })
  expect(rect.left).toBeGreaterThanOrEqual(0)
  expect(rect.right).toBeLessThanOrEqual(rect.width)
  expect(rect.top).toBeGreaterThanOrEqual(0)
  expect(rect.bottom).toBeLessThanOrEqual(rect.height)
})

test('control: with two listings the attach picker is only as tall as its content', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const items = myListings(2)
  await openPlazaComposer(page)
  await page.route('**/rest/v1/items?**', route => route.fulfill({
    status: 200, contentType: 'application/json', headers: { 'content-range': `0-${items.length - 1}/${items.length}` },
    body: JSON.stringify(new URL(route.request().url()).searchParams.get('user_id') === `eq.${UID}` ? items : []),
  }))
  await page.locator('.comp-attach-btn').first().click()
  await expect(page.locator('.attach-sheet')).toBeVisible({ timeout: 10_000 })
  await expect(page.locator('.as-item')).toHaveCount(items.length)
  const sizes = await page.locator('.attach-sheet').evaluate(sheet => {
    const rows = [...sheet.querySelectorAll('.as-item')].map(row => row.getBoundingClientRect())
    return {
      sheet: sheet.getBoundingClientRect().height,
      header: sheet.querySelector('.as-header')!.getBoundingClientRect().height,
      rows: rows[rows.length - 1].bottom - rows[0].top,
    }
  })
  // The title bar, the two rows and the list's space above (8px) and below them (16px), nothing more.
  // 8px and 16px are the vertical padding .as-list had before this change, so this is today's height.
  expect(sizes.sheet).toBeLessThanOrEqual(sizes.header + sizes.rows + 8 + 16 + 1)
})

for (const size of [{ width: 320, height: 568 }, { width: 390, height: 844 }, { width: 834, height: 1194 }, { width: 1194, height: 834 }]) {
  test(`keyboard keeps plaza tools and both comment entries reachable at ${size.width}px`, async ({ page }) => {
    await page.setViewportSize(size)
    await openPlazaComposer(page)
    const resizeVisualViewport = async (height = 280, top = 80) => {
      await page.evaluate(({ height, top }) => {
        Object.defineProperty(visualViewport!, 'height', { configurable: true, value: height })
        Object.defineProperty(visualViewport!, 'offsetTop', { configurable: true, value: top })
        visualViewport!.dispatchEvent(new Event('resize'))
      }, { height, top })
    }
    const inVisibleArea = async (selector: string) => {
      await expect.poll(async () => {
        const rect = (await page.locator(selector).boundingBox())!
        return rect.y >= 79 && rect.y + rect.height <= 361
      }, { message: `${selector} must stay within the panned, keyboard-shrunk viewport` }).toBe(true)
    }
    await page.locator('.comp-textarea textarea').fill('A campus question with the keyboard open')
    await resizeVisualViewport()
    await inVisibleArea('.composer-fullpage')
    await inVisibleArea('.comp-bottom-stack')
    await page.getByRole('button', { name: 'Link an item', exact: true }).tap()
    await inVisibleArea('.attach-sheet')
    await page.locator('.attach-sheet').getByRole('button', { name: 'Close', exact: true }).tap()
    await expect(page.locator('.comp-textarea textarea')).toHaveValue('A campus question with the keyboard open')

    const post = { id: '77777777-7777-4777-8777-777777777777', user_id: UID, content: 'Anyone selling a rice cooker?',
      images: [], comment_count: 0, like_count: 0, created_at: '2026-09-01T00:00:00Z', profile: PROFILE }
    await page.route('**/rest/v1/posts?**', route => route.fulfill({ contentType: 'application/json',
      body: JSON.stringify(route.request().headers().accept?.includes('vnd.pgrst.object') ? post : [post]) }))
    await page.goto(`/#/pages/post/index?id=${post.id}`)
    await page.locator('.input-wrapper textarea').fill('Is this still available?')
    await resizeVisualViewport()
    await inVisibleArea('.input-wrapper')
    await page.goto('/#/pages/plaza/index?view=all')
    // Reload also discards the previous composer instance retained by tab navigation.
    await page.reload()
    await page.getByRole('button', { name: 'Reply', exact: true }).tap()
    await page.locator('.comment-sheet').getByRole('textbox', { name: 'Write a reply…', exact: true }).fill('Interested in this item')
    await resizeVisualViewport()
    await inVisibleArea('.comment-sheet')
    await inVisibleArea('.ci-send')
    await page.locator('.comment-sheet').getByRole('button', { name: 'Close', exact: true }).tap()
    await expect(page.locator('.comment-sheet')).toHaveCount(0)
  })
}
