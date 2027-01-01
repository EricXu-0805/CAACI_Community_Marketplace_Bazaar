import { test, expect, type Locator, type Page } from '@playwright/test'
import en from '../src/composables/i18n/messages/en'
import { DIALOG_DANGER, DIALOG_INK, DIALOG_WARN } from '../src/utils/dialogColors'

/**
 * Contrast as the browser actually paints it.
 *
 * The static token test reasons about CSS text, which leaves it blind to
 * anything the cascade decides: a fill declared on an ancestor, a nested SCSS
 * block, a rule it cannot parse. This walks the rendered DOM instead — for
 * every text node it takes the computed colour, composites the real stack of
 * translucent ancestors behind it, and measures. That is what caught
 * `--accent-primary` painting the light brand on a dark page across 22 routes
 * while every static check was green.
 *
 * Limits worth knowing: it only sees logged-out states, so chat bubbles, offer
 * cards and admin tables are out of reach, and it skips any element whose
 * backdrop is an image (that case is covered by the scrim test in
 * design-token-contrast-boundary.test.mjs).
 */

const PAGES = [
  'pages/index/index','pages/plaza/index','pages/post/index','pages/publish/index',
  'pages/publish/edit','pages/messages/index','pages/profile/index','pages/detail/index',
  'pages/history/index','pages/legal/index','pages/welcome/index','pages/settings/index',
  'pages/seller/index','pages/profile/edit','pages/notifications/index','pages/blocked/index',
  'pages/reset-password/index','pages/illini-verify/index','pages/login/index',
  'pages/following/index','pages/saved-searches/index','pages/search/index',
  'pages/onboarding/index','pages/reconsent/index','pages/profile-recovery/index',
  'pages/suspended/index','pages/admin/index','pages/my-items/index','pages/chat/index',
]

const PROBE = `(() => {
  const px = (s) => parseFloat(s) || 0
  const ch = (c) => { const s = c/255; return s <= 0.03928 ? s/12.92 : Math.pow((s+0.055)/1.055, 2.4) }
  const lum = ([r,g,b]) => 0.2126*ch(r) + 0.7152*ch(g) + 0.0722*ch(b)
  const ratio = (a,b) => { const [hi,lo] = [lum(a),lum(b)].sort((x,y)=>y-x); return (hi+0.05)/(lo+0.05) }
  const parse = (s) => { const m = /rgba?\\(([^)]+)\\)/.exec(s); if (!m) return null
    const p = m[1].split(',').map(Number); return [p[0],p[1],p[2], p.length>3?p[3]:1] }
  const over = (fg, bg) => [0,1,2].map(i => Math.round(fg[i]*fg[3] + bg[i]*(1-fg[3])))

  const out = []
  for (const el of document.querySelectorAll('*')) {
    const direct = [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())
    if (!direct) continue
    const cs = getComputedStyle(el)
    if (cs.visibility === 'hidden' || cs.display === 'none' || px(cs.opacity) === 0) continue
    const r = el.getBoundingClientRect()
    if (r.width < 2 || r.height < 2) continue
    const fg = parse(cs.color); if (!fg) continue

    // Walk up for the first opaque background; bail out on an image/gradient,
    // which we cannot sample from CSS.
    let node = el, bg = null, stack = [], imaged = false
    while (node && node !== document.documentElement.parentNode) {
      const s = getComputedStyle(node)
      if (s.backgroundImage && s.backgroundImage !== 'none') { imaged = true; break }
      const c = parse(s.backgroundColor)
      if (c && c[3] > 0) { if (c[3] >= 0.999) { bg = c; break } stack.push(c) }
      node = node.parentElement
    }
    if (imaged || !bg) continue
    let base = [bg[0],bg[1],bg[2]]
    for (const layer of stack.reverse()) base = over(layer, base)
    const fgc = fg[3] >= 0.999 ? [fg[0],fg[1],fg[2]] : over(fg, base)

    const size = px(cs.fontSize), weight = parseInt(cs.fontWeight) || 400
    const large = size >= 24 || (size >= 18.66 && weight >= 700)
    const need = large ? 3.0 : 4.5
    const got = ratio(fgc, base)
    if (got >= need) continue
    out.push({
      cls: (el.className && String(el.className).split(/\\s+/).filter(Boolean).slice(0,3).join('.')) || el.tagName.toLowerCase(),
      text: el.textContent.trim().slice(0, 28),
      ratio: Math.round(got*100)/100, need, size, weight,
      fg: cs.color, bg: 'rgb(' + base.join(',') + ')',
    })
  }
  return out
})()`

// The theme must be driven through the app's own `theme_pref` storage, not by
// setting html[data-theme] directly: useTheme installs a MutationObserver that
// restores the attribute, so a directly-set dark pass silently measures light.
for (const theme of ['light','dark']) {
  test(`runtime contrast sweep (${theme})`, async ({ page }) => {
    test.setTimeout(900_000)
    const all: any[] = []
    await page.addInitScript((t) => {
      localStorage.setItem('welcomed','1'); localStorage.setItem('lang','en')
      localStorage.setItem('theme_pref', t)
    }, theme)
    for (const route of PAGES) {
      await page.goto(`/#/${route}`, { waitUntil: 'networkidle' })
      await page.waitForTimeout(350)
      const found = await page.evaluate(PROBE)
      for (const f of found as any[]) all.push({ route, theme, ...f })
    }
    const report = all.map(f =>
      `${f.route} ${f.cls} — ${f.ratio}:1 (needs ${f.need}) ${f.fg} on ${f.bg}, ${f.size}px/${f.weight} "${f.text}"`)
    expect([...new Set(report)], `contrast failures in ${theme}:\n${[...new Set(report)].join('\n')}`).toEqual([])
  })
}

// D-78 item 27: uni's dialogs keep words whole and follow the theme. Each is opened with the arguments its page gives
// uni.showModal; the console's colours are its own literals.
test.describe('dialogs keep words whole and follow the theme', () => {
  test.use({ viewport: { width: 390, height: 844 } })
  type Dialog = { title: string; content?: string; confirmText?: string; cancelText?: string; confirmColor: string }
  const ARCHIVE: Dialog = { title: en['msg.archiveTitle'], content: en['msg.archiveHint'], confirmColor: DIALOG_INK }

  async function openDialog(page: Page, theme: 'light' | 'dark', dialog: Dialog) {
    await page.addInitScript((t) => {
      localStorage.setItem('welcomed', '1'); localStorage.setItem('lang', 'en'); localStorage.setItem('theme_pref', t)
    }, theme)
    await page.goto('/#/pages/index/index', { waitUntil: 'networkidle' })
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
    // Not returned: showModal settles only when the dialog is answered.
    await page.evaluate((options) => { (window as any).uni.showModal(options) }, dialog)
    const box = page.locator('uni-modal .uni-modal')
    await expect(box).toBeVisible()
    return box
  }
  // The parts of the dialog that PROBE finds below 4.5 (3 for large text): all of them, or those of one class.
  const dialogFailures = async (page: Page, part = 'uni-modal') => ((await page.evaluate(PROBE)) as { cls: string }[])
    .filter(found => found.cls.split('.').some(name => name.startsWith(part)))
  // The words of title and body that are drawn on more than one line.
  const brokenWords = (box: Locator) => box.evaluate((dialog) => {
    const broken: string[] = []
    for (const part of dialog.querySelectorAll('.uni-modal__title, .uni-modal__bd')) {
      const walker = document.createTreeWalker(part, NodeFilter.SHOW_TEXT)
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        for (const word of (node.textContent || '').matchAll(/\S+/g)) {
          const range = document.createRange()
          range.setStart(node, word.index!)
          range.setEnd(node, word.index! + word[0].length)
          if (new Set([...range.getClientRects()].map(rect => Math.round(rect.top))).size > 1) broken.push(word[0])
        }
      }
    }
    return broken
  })
  // The hue of a computed colour, in degrees.
  const hueOf = (color: string) => {
    const [r, g, b] = (color.match(/\d+(\.\d+)?/g) || []).slice(0, 3).map(v => Number(v) / 255)
    const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min
    if (!d) return NaN
    const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4
    return (h * 60 + 360) % 360
  }
  const confirmOf = (box: Locator) => box.locator('.uni-modal__btn_primary')
  const colorOf = (button: Locator) => button.evaluate(el => getComputedStyle(el).color)

  test('the dialog that archives a conversation breaks no word, in English at 390px', async ({ page }) => {
    const box = await openDialog(page, 'light', ARCHIVE)
    await expect(box.locator('.uni-modal__bd')).toHaveText(ARCHIVE.content!)
    expect(await brokenWords(box)).toEqual([])
  })

  test('in dark the dialog that archives a conversation is dark, and its texts and buttons reach 4.5', async ({ page }) => {
    const box = await openDialog(page, 'dark', ARCHIVE)
    expect(await box.evaluate(el => getComputedStyle(el).backgroundColor)).not.toBe('rgb(255, 255, 255)')
    expect(await dialogFailures(page)).toEqual([])
  })

  // Controls: each confirming button keeps the colour of what it does.
  test('in light the button that deletes a topic stays red', async ({ page }) => {
    const box = await openDialog(page, 'light', { title: en['plaza.deleteConfirm'], confirmColor: DIALOG_DANGER })
    await expect(confirmOf(box)).toHaveAttribute('style', /181, 51, 51/)
    expect(await colorOf(confirmOf(box))).toBe('rgb(181, 51, 51)')
    expect(await dialogFailures(page, 'uni-modal__btn_primary')).toEqual([])
  })

  for (const [name, dialog, style, hue] of [
    ['deleting a banner in the console is red', {
      title: en['admin.bannerDelete'], content: en['admin.bannerDeleteBody'].replace('{target}', 'Welcome week'),
      confirmText: en['admin.bannerDelete'], confirmColor: '#c0392b',
    }, /192, 57, 43/, [0, 20]],
    ['the question about a suspected ad has the warning colour', {
      title: en['moderation.adTitle'], content: en['moderation.adBody'], confirmText: en['moderation.adConfirm'],
      cancelText: en['moderation.adCancel'], confirmColor: DIALOG_WARN,
    }, /212, 146, 60/, [25, 50]],
    ['pinning a topic in the console is green', {
      title: en['admin.pinPostConfirmTitle'], confirmText: en['admin.pinPost'], confirmColor: '#527A45',
    }, /82, 122, 69/, [75, 140]],
  ] as const) {
    test(`in dark ${name}, at 4.5 at least`, async ({ page }) => {
      const box = await openDialog(page, 'dark', dialog)
      await expect(confirmOf(box)).toHaveAttribute('style', style)
      const h = hueOf(await colorOf(confirmOf(box)))
      expect(h, `hue ${h}`).toBeGreaterThanOrEqual(hue[0])
      expect(h, `hue ${h}`).toBeLessThanOrEqual(hue[1])
      expect(await dialogFailures(page, 'uni-modal__btn_primary')).toEqual([])
    })
  }
})
