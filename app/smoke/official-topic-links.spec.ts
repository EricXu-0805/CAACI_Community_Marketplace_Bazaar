import { test, expect, type Page } from '@playwright/test'

const POST = '33333333-3333-4333-8333-333333333333'
const TITLE = 'Official page addresses'
const BODIES = {
  zh: '\u5165\u5b66\uff1aisss.illinois.edu/students/check-in\u3002\n\n\u4ea4\u901a\uff1amtd.org\n\u53ec\u56de\uff1acpsc.gov/Recalls.',
  en: 'Arrival: isss.illinois.edu/students/check-in.\n\nTravel: mtd.org\nRecalls: cpsc.gov/Recalls.',
}
const ADDRESSES = ['isss.illinois.edu/students/check-in', 'mtd.org', 'cpsc.gov/Recalls']

async function topic(page: Page, lang: 'zh' | 'en', official: boolean) {
  await page.clock.setFixedTime(new Date('2026-12-24T18:00:00Z'))
  await page.addInitScript(language => {
    localStorage.setItem('welcomed', '1')
    localStorage.setItem('lang', language)
    localStorage.setItem('theme_pref', 'light')
  }, lang)
  await page.routeWebSocket(/\.supabase\.co(?:[:/]|$)/, socket => socket.close())
  await page.route('**/*', route => {
    const url = new URL(route.request().url())
    if (['localhost', '127.0.0.1'].includes(url.hostname)) return route.continue()
    return route.fulfill({ contentType: 'application/json', body: '[]' })
  })
  await page.route('**/rest/v1/posts?**', route => {
    const row = {
      id: POST, user_id: '11111111-1111-4111-8111-111111111111', title: TITLE, category: 'campus-life',
      content: BODIES.zh, content_i18n: BODIES, source_lang: 'zh', is_official: official, is_pinned: false,
      images: [], image_dimensions: null, post_items: [], like_count: 0, comment_count: 0,
      status: 'active', created_at: '2026-12-23T18:00:00Z',
      profile: { nickname: 'Topic author', avatar_url: null, is_illini_verified: false },
    }
    const body = route.request().headers().accept?.includes('vnd.pgrst.object') ? row : [row]
    return route.fulfill({ contentType: 'application/json', body: JSON.stringify(body) })
  })
  await page.goto(`/#/pages/post/index?id=${POST}`)
  await expect(page.locator('.post-topic-title')).toHaveText(TITLE)
}

for (const lang of ['zh', 'en'] as const) {
  test(`official topic addresses open in a new tab in ${lang}`, async ({ page }) => {
    await topic(page, lang, true)
    const body = page.locator('.content-wrap .content')
    await expect(body.getByRole('link')).toHaveCount(ADDRESSES.length)
    for (const address of ADDRESSES) {
      const link = body.getByRole('link', { name: address, exact: true })
      await expect(link).toHaveAttribute('href', `https://${address}`)
      await expect(link).toHaveAttribute('target', '_blank')
      await expect(link).toHaveAttribute('rel', 'noopener noreferrer')
      await expect(link).toHaveCSS('text-decoration-line', 'underline')
      const colours = await link.evaluate(element => {
        const probe = document.createElement('span')
        probe.style.color = 'var(--brand)'
        element.appendChild(probe)
        const expected = getComputedStyle(probe).color
        probe.remove()
        return { actual: getComputedStyle(element).color, expected }
      })
      expect(colours.actual).toBe(colours.expected)
    }
    await page.context().route('https://mtd.org/**', route => route.fulfill({
      contentType: 'text/html', body: '<!doctype html><title>Linked page</title>',
    }))
    const opened = page.waitForEvent('popup', { timeout: 10_000 })
    await body.getByRole('link', { name: 'mtd.org', exact: true }).click()
    const popup = await opened
    await expect(popup).toHaveURL('https://mtd.org/')
    expect(await popup.evaluate(() => window.opener)).toBeNull()
    await popup.close()
    if (lang === 'en') {
      await page.locator('.translate-btn').click()
      expect(await body.innerText()).toBe(BODIES.zh)
      await expect(body.getByRole('link')).toHaveCount(ADDRESSES.length)
      await expect(page.locator('.post-card')).toHaveAttribute('aria-label', `${TITLE}: ${BODIES.zh}`)
    }
  })

  test(`official topic text and line breaks stay unchanged in ${lang}`, async ({ page }) => {
    await topic(page, lang, true)
    expect(await page.locator('.content-wrap .content').innerText()).toBe(BODIES[lang])
    await expect(page.locator('.post-card')).toHaveAttribute('aria-label', `${TITLE}: ${BODIES[lang]}`)
  })

  test(`normal topic addresses remain plain text in ${lang}`, async ({ page }) => {
    await topic(page, lang, false)
    const body = page.locator('.content-wrap .content')
    expect(await body.innerText()).toBe(BODIES[lang])
    await expect(body.getByRole('link')).toHaveCount(0)
    await expect(page.locator('.post-card')).toHaveAttribute('aria-label', `${TITLE}: ${BODIES[lang]}`)
  })
}
