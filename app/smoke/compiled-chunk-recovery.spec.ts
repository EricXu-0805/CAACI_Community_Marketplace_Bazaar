import { test, expect } from '@playwright/test'
import { installTopicFixture, text, TOPIC } from './community-topic-fixture'

// This case needs Vite's emitted preload wrapper; a dev-server event mock
// cannot prove that Vue's handled lazy-route rejection reaches our recovery.
test('a missing compiled route reloads once and restores the requested journey', async ({ page }) => {
  const lifecycle: string[] = []
  page.on('console', message => {
    if (message.text().startsWith('chunk-fixture:') || message.type()==='error') lifecycle.push(message.text().slice(0,400))
  })
  page.on('pageerror', error => lifecycle.push('pageerror:'+error.message))
  page.on('framenavigated', frame => { if (frame===page.mainFrame()) lifecycle.push('navigation:'+frame.url()) })
  await page.addInitScript(() => {
    localStorage.setItem('welcomed', '1')
    localStorage.setItem('lang', 'en')
    window.addEventListener('vite:preloadError', event => {
      console.info('chunk-fixture:preload', String((event as Event & { payload?: Error }).payload?.message))
      queueMicrotask(() => console.info('chunk-fixture:handled', String(event.defaultPrevented)))
    })
  })
  await page.routeWebSocket(/supabase\.co/, socket => socket.close())
  await page.route('**/*.supabase.co/**', route => route.fulfill({ contentType: 'application/json', body: '[]' }))
  // Model a deployment: the open entry references a removed hash, while the
  // refreshed entry references the current one. WebKit can remember a failed
  // module URL across reloads, so returning 404 once for an unchanged hash is
  // a different (persistent resource failure) scenario.
  let servedOldEntry = false, failedUrl = '', reloads = 0, entryRequests = 0
  await page.route('**/assets/index-*.js', async route => {
    entryRequests++
    if (servedOldEntry) return route.continue()
    const response = await route.fetch()
    const source = await response.text()
    expect(source).toMatch(/pages-publish-index\.[\w-]+\.js/)
    servedOldEntry = true
    const loaderPattern = /(import\("\.\/pages-publish-index\.[^"]+"\).*?\.then\()([$\w]+)=>([$\w]+\(\2\.default\|\|\2\))/
    expect(source).toMatch(loaderPattern)
    const instrumented = source.replace(loaderPattern, (_match, prefix, arg, body) =>
      `${prefix}${arg}=>{if(!${arg})console.error('chunk-fixture:undefined-route-module');return ${body}}`)
    await route.fulfill({ response, body: instrumented.replaceAll(/pages-publish-index\.[\w-]+\.js/g, 'pages-publish-index.removed-release.js') })
  })
  await page.route('**/assets/pages-publish-index.removed-release.js', route => {
    failedUrl = route.request().url()
    return route.fulfill({ status: 404, contentType: 'text/plain', body: 'Previous release chunk unavailable' })
  })
  await page.goto('/#/pages/index/index')
  await expect(page.getByRole('button', { name: 'Post', exact: true })).toBeVisible()
  page.on('load', () => { reloads++ })
  try {
    await page.getByRole('button', { name: 'Post', exact: true }).click()
    await expect(page.getByRole('textbox', { name: 'Email', exact: true })).toBeVisible()
  } catch (error) {
    // This fixture contains no real account data. CI disables screenshots, so
    // retain the recovery state needed to distinguish routing from caching.
    console.error('chunk-fixture:failure', JSON.stringify({ lifecycle, failedUrl, reloads, entryRequests,
      browser: await page.evaluate(() => ({ href:location.href, online:navigator.onLine,
        reloadAt:sessionStorage.getItem('caaci:chunk-reload-at'), text:document.body.innerText.slice(0,300) })).catch(()=>({ unavailable:true })) }))
    throw error
  }
  expect(failedUrl).toContain('/assets/pages-publish-index.')
  expect(reloads).toBe(1)
  // A cancelled Vite preload event resolves its import to undefined. uni-app's
  // generated route then dereferences .default, masking the original failure.
  expect(lifecycle.filter(message => /(?:undefined|null).*default|default.*(?:undefined|null)/i.test(message))).toEqual([])
  expect(lifecycle).not.toContain('chunk-fixture:undefined-route-module')
  await expect(page).toHaveURL(/pages\/login\/index\?intent=/)
  await expect(page.getByText('The connection timed out, click the screen to try again.')).toHaveCount(0)
})

// The search is a file of its own that comes with the first search (src/search/load.ts), and the page can do without.
test('without the file of the search the page asks the server as before and is not reloaded', async ({ page }) => {
  await installTopicFixture(page, { user: null })
  const asked: string[][] = []
  await page.route('**/rest/v1/rpc/search_community_posts', route => {
    asked.push(route.request().postDataJSON().terms_in)
    return route.fulfill({ json: [TOPIC] })
  })
  let missing = 0
  await page.route(/\/assets\/search-index\.[\w-]+\.js$/, route => {
    missing++
    return route.fulfill({ status: 404, contentType: 'text/plain', body: 'Previous release chunk unavailable' })
  })
  await page.goto('/#/pages/plaza/index?view=all', { waitUntil: 'networkidle' })
  let reloads = 0
  page.on('load', () => { reloads++ })
  await page.locator('.sb-input input, .cx-search input').filter({ visible: true }).fill('desk')
  await expect.poll(() => asked.at(-1)).toContain('desk')
  await expect(page.locator('.topic-row').getByRole('heading')).toHaveText(TOPIC.title)
  // The recovery of a missing page says so at once and reloads half a second later.
  await page.waitForTimeout(1200)
  expect(missing).toBeGreaterThan(0)
  expect(reloads).toBe(0)
  await expect(page.locator('uni-toast')).toHaveCount(0)
})

test('a new version is announced until it is answered, never in the place of a question already asked', async ({ page }) => {
  await installTopicFixture(page)
  let released = false
  await page.route(url => url.pathname === '/' && url.searchParams.has('_v'), route => released
    ? route.fulfill({ contentType: 'text/html', body: '<script type="module" src="/assets/index-nextrelease.js"></script>' })
    : route.continue())
  await page.goto('/#/pages/settings/index', { waitUntil: 'networkidle' })
  const title = page.locator('uni-modal .uni-modal__title')
  const comeBack = () => Promise.all([
    page.waitForResponse(response => new URL(response.url()).searchParams.has('_v')),
    page.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')) }),
  ])
  released = true

  const signOut = page.locator('[role="button"][aria-label="Sign Out"]').first()
  await signOut.click()
  await expect(title).toHaveText(text('settings.signOutTitle'))
  await comeBack()
  await page.waitForTimeout(500)
  await expect(title, 'the notice took the place of the question').toHaveText(text('settings.signOutTitle'))

  const no = async () => {
    await page.locator('uni-modal .uni-modal__btn_default').click()
    await expect(page.locator('uni-modal')).toBeHidden()
  }
  await no()
  await comeBack()
  await expect(title).toHaveText(text('app.updateTitle'))

  // A request that was under way can end with a question of its own.
  await signOut.dispatchEvent('click')
  await expect(title).toHaveText(text('settings.signOutTitle'))
  await no()
  await comeBack()
  await expect(title, 'the notice nobody answered never came back').toHaveText(text('app.updateTitle'))

  await no()
  await comeBack()
  await page.waitForTimeout(500)
  await expect(page.locator('uni-modal'), 'the same version was announced again').toBeHidden()
})
