import { test, expect, chromium, webkit, devices, type JSHandle, type Page } from '@playwright/test'

const seller = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const rows = Array.from({ length: 20 }, (_, i) => ({
  id: `${String(i + 1).padStart(8, '0')}-3333-4333-8333-333333333333`, user_id: seller,
  title: `Scroll listing ${i + 1}`, description: '', title_i18n: null, description_i18n: null,
  source_lang: 'en', price: 10, status: 'active', category: 'other', condition: 'good',
  listing_type: 'sell', location: 'UIUC', images: [], image_dimensions: [],
  view_count: 0, favorite_count: 0, created_at: `2026-08-01T00:00:${String(59 - i).padStart(2, '0')}Z`,
  profile: { id: seller, nickname: 'Test seller', avatar_url: null },
}))

type Scroller = JSHandle<HTMLElement>
type HomeSignals = { homeLeft: Promise<number>; homeBack: Promise<number>; homeTop: Promise<number> }

// uni-app puts the element that scrolls somewhere inside <scroll-view>. The handle stays usable
// while the page is out of the document, so the same element is read again after the return.
function feedScroller(page: Page): Promise<Scroller> {
  return page.locator('.feed').evaluateHandle(root => [root, ...root.querySelectorAll('*')].find(node => {
    const element = node as HTMLElement
    return /(auto|scroll)/.test(getComputedStyle(element).overflowY)
      && element.scrollHeight > element.clientHeight + 4
  }) as HTMLElement)
}

const signal = (page: Page, name: keyof HomeSignals) =>
  page.evaluate(key => (window as unknown as HomeSignals)[key], name)

// Resolves on the scroll event, after uni-app's own listener has recorded the new position.
async function scrollFeedTo(scroller: Scroller, top: number) {
  await scroller.evaluate((element, target) => new Promise<void>((resolve, reject) => {
    const bound = setTimeout(() => reject(new Error(`the feed did not scroll to ${target}`)), 5_000)
    element.addEventListener('scroll', () => { clearTimeout(bound); resolve() }, { once: true })
    element.scrollTop = target
  }), top)
}

// A card under a point inside the visible feed: clicking there does not scroll the feed first.
async function cardInView(scroller: Scroller) {
  const card = await scroller.evaluate(element => {
    const view = element.getBoundingClientRect()
    for (let y = view.top + 40; y < view.bottom - 40; y += 12) {
      const hit = document.elementFromPoint(view.left + 40, y)?.closest('.card')
      if (hit) return { x: view.left + 40, y, title: hit.getAttribute('aria-label') || '' }
    }
    return null
  })
  expect(card, 'a card is on screen').not.toBeNull()
  return card!
}

// Armed while home is showing: resolves, once the feed is out of the document, with the position
// it had at the tap that left.
async function armLeave(scroller: Scroller) {
  await scroller.evaluate(element => {
    (window as unknown as HomeSignals).homeLeft = new Promise((resolve, reject) => {
      let tappedAt = -1
      window.addEventListener('click', () => { tappedAt = element.scrollTop }, { capture: true, once: true })
      const observer = new MutationObserver(() => {
        if (element.isConnected) return
        observer.disconnect()
        clearTimeout(bound)
        resolve(tappedAt)
      })
      const bound = setTimeout(() => {
        observer.disconnect()
        reject(new Error('the home feed never left the document'))
      }, 30_000)
      observer.observe(document.body, { childList: true, subtree: true })
    })
  })
}

// Armed while home is away: resolves with the feed position 300 ms after the first animation frame
// that follows the feed's return to the document. The 300 ms is the behaviour under test, not a
// wait for something to finish.
async function armReturn(scroller: Scroller) {
  await scroller.evaluate(element => {
    (window as unknown as HomeSignals).homeBack = new Promise((resolve, reject) => {
      const observer = new MutationObserver(() => {
        if (!element.isConnected) return
        observer.disconnect()
        clearTimeout(bound)
        requestAnimationFrame(() => setTimeout(() => resolve(element.scrollTop), 300))
      })
      const bound = setTimeout(() => {
        observer.disconnect()
        reject(new Error('the home feed did not return to the document'))
      }, 30_000)
      observer.observe(document.body, { childList: true, subtree: true })
    })
  })
}

// Resolves when a scroll event reports the top, however many presses it took to get there.
async function armTop(scroller: Scroller) {
  await scroller.evaluate(element => {
    (window as unknown as HomeSignals).homeTop = new Promise((resolve, reject) => {
      const bound = setTimeout(() => reject(new Error(`the feed stopped at ${element.scrollTop}`)), 5_000)
      element.addEventListener('scroll', function onScroll() {
        if (element.scrollTop !== 0) return
        element.removeEventListener('scroll', onScroll)
        clearTimeout(bound)
        resolve(element.scrollTop)
      })
    })
  })
}

// The suite's own browser is one engine per file, so each engine is launched here: the feed is put
// back by the engine's scroll container, and both engines have to do it.
for (const engine of [chromium, webkit]) {
  test(`home comes back where it was left, and Back to top still works (${engine.name()})`, async ({ baseURL }) => {
    const browser = await engine.launch()
    try {
      const page = await (await browser.newContext({ ...devices['iPhone 13'], baseURL })).newPage()
      await page.addInitScript(() => {
        localStorage.setItem('lang', 'en'); localStorage.setItem('welcomed', '1')
      })
      await page.route('**/*.supabase.co/**', async route => {
        const request = route.request()
        const url = new URL(request.url())
        if (!url.pathname.endsWith('/rest/v1/items')) {
          return route.fulfill({ contentType: 'application/json', body: '[]' })
        }
        if (request.headers().accept?.includes('application/vnd.pgrst.object+json')) {
          const id = url.searchParams.get('id')?.replace(/^eq\./, '')
          return route.fulfill({ contentType: 'application/json', body: JSON.stringify(rows.find(item => item.id === id)) })
        }
        // A later page names the row it continues after; a plain list also sends its two date conditions.
        const continued = url.searchParams.getAll('or').some(filter => filter.includes('created_at'))
        const firstPage = !continued && Number(url.searchParams.get('offset') || 0) === 0
        await route.fulfill({ contentType: 'application/json', body: JSON.stringify(firstPage ? rows : []) })
      })
      await page.goto('/#/pages/index/index')
      await expect(page.getByText('Scroll listing 1', { exact: true })).toBeVisible()
      const scroller = await feedScroller(page)
      const tabs = page.locator('.tabbar')
      const backToTop = page.getByRole('button', { name: 'Back to top', exact: true })

      await scrollFeedTo(scroller, 800)
      await expect(backToTop).toBeVisible()

      // Open an item, wait until its page shows it, then go back. A back that arrives before the
      // item page has loaded makes uni-app unload the home page instead, which is another story.
      const card = await cardInView(scroller)
      await armLeave(scroller)
      await page.mouse.click(card.x, card.y)
      const leftForItem = await signal(page, 'homeLeft')
      expect(leftForItem, 'left from the middle of the feed').toBeGreaterThan(600)
      await expect(page.getByRole('heading', { name: card.title, exact: true })).toBeVisible()
      expect(page.url()).toContain('/pages/detail/index?id=')
      await armReturn(scroller)
      await page.goBack()
      expect(Math.abs(await signal(page, 'homeBack') - leftForItem)).toBeLessThanOrEqual(2)

      // Switch to another bottom tab, wait until it is the current one, then switch back.
      const community = tabs.getByRole('button', { name: 'Community', exact: true })
      await armLeave(scroller)
      await community.click()
      const leftForTab = await signal(page, 'homeLeft')
      expect(leftForTab, 'left from the middle of the feed').toBeGreaterThan(600)
      await expect(community).toHaveAttribute('aria-current', 'page')
      await armReturn(scroller)
      await tabs.getByRole('button', { name: 'Home', exact: true }).click()
      expect(Math.abs(await signal(page, 'homeBack') - leftForTab)).toBeLessThanOrEqual(2)

      // Two presses in a row: the second arrives before the first has finished its two-step write.
      await armTop(scroller)
      await backToTop.evaluate(button => {
        (button as HTMLElement).click()
        ;(button as HTMLElement).click()
      })
      expect(await signal(page, 'homeTop')).toBe(0)
      await expect(backToTop).toBeHidden()

      // And once more after scrolling away again.
      await scrollFeedTo(scroller, 800)
      await armTop(scroller)
      await backToTop.click()
      expect(await signal(page, 'homeTop')).toBe(0)
    } finally {
      await browser.close()
    }
  })
}
