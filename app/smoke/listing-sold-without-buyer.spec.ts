import { test, expect, type Locator, type Page } from '@playwright/test'
import { CURRENT_CONSENT_VERSION } from '../src/legal'
import { messages } from '../src/composables/i18n/messages'
import { supabaseRefForBuild } from './supabase-ref'

const OWNER = '11111111-1111-4111-8111-111111111111'
const ITEM = '33333333-3333-4333-8333-333333333333'
const PROFILE = {
  id: OWNER, nickname: 'Seller', avatar_url: null, tos_version: CURRENT_CONSENT_VERSION,
  suspension_level: 0, suspended_until: null, is_illini_verified: true, location: 'UIUC', bio: '',
}

type Lang = 'en' | 'zh'
type Theme = 'light' | 'dark'
/** The sale in force: when it was recorded, to the microsecond, and who bought. */
interface Sale { confirmedAt: string; buyer?: { id: string; name: string } }
const FIRST_BUYER = { id: '22222222-2222-4222-8222-222222222221', name: 'First buyer' }
const NEXT_BUYER = { id: '22222222-2222-4222-8222-222222222222', name: 'Next buyer' }

async function seedListing(page: Page, lang: Lang, theme: Theme = 'light') {
  const item = {
    id: ITEM, user_id: OWNER, title: 'Desk lamp', price: 0, category: 'furniture',
    condition: 'like_new', listing_type: 'sell', status: 'active', negotiable: false,
    location: 'UIUC', images: [], image_dimensions: [], description: 'Pickup on campus.',
    view_count: 0, favorite_count: 0, created_at: '2026-12-22T18:00:00Z', profile: PROFILE,
  }
  const writes: Record<string, unknown>[] = []
  const f = {
    item, writes, undos: [] as Record<string, unknown>[], sale: null as Sale | null,
    /** Who can be sold to, as an accepted offer of each. */
    buyers: [] as typeof FIRST_BUYER[],
    loseUndoAnswer: false,
    /** The server looks at an undo after `beforeUndo`. Its answer leaves after `afterUndo`. */
    beforeUndo: Promise.resolve(),
    afterUndo: Promise.resolve(),
    sell(buyer?: typeof FIRST_BUYER) {
      sales += 1
      f.item.status = 'sold'
      f.sale = { confirmedAt: `2026-12-22T19:00:0${sales}.123456+00:00`, buyer }
    },
  }
  let sales = 0
  await page.addInitScript(({ ref, uid, lang, theme }) => {
    localStorage.setItem('welcomed', '1')
    localStorage.setItem('lang', lang)
    localStorage.setItem('theme_pref', theme)
    const generation = 'listing-sale-fixture-generation'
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
  }, { ref: supabaseRefForBuild(), uid: OWNER, lang, theme })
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
    if (url.pathname.endsWith('/rpc/get_my_profile')) body = PROFILE
    else if (url.pathname.endsWith('/rpc/mark_item_sold_without_buyer')) {
      writes.push(request.postDataJSON())
      f.sell()
      body = item
    } else if (url.pathname.endsWith('/rpc/get_item_sale_candidates')) {
      body = f.buyers.map(buyer => ({
        offer_id: `offer-of-${buyer.id}`, counterparty_id: buyer.id, counterparty_name: buyer.name, agreed_price: 10,
      }))
    } else if (url.pathname.endsWith('/rpc/mark_item_sold')) {
      const { p_offer_id: offer } = request.postDataJSON()
      f.sell(f.buyers.find(buyer => offer === `offer-of-${buyer.id}`))
      body = item
    } else if (url.pathname.endsWith('/rpc/undoable_item_sale')) {
      body = item.status === 'sold' && f.sale ? f.sale.confirmedAt : null
    } else if (url.pathname.endsWith('/rpc/undo_item_sale')) {
      f.undos.push(request.postDataJSON())
      await f.beforeUndo
      if (item.status === 'sold' && request.postDataJSON().confirmed_at_in !== f.sale?.confirmedAt) {
        return route.fulfill({
          status: 400, contentType: 'application/json', body: JSON.stringify({ code: 'P0001', message: 'sale_undo_changed' }),
        })
      }
      item.status = 'active'
      f.sale = null
      if (f.loseUndoAnswer) return route.abort()
      body = { ...item }
      await f.afterUndo
    } else if (url.pathname.endsWith('/rpc/get_transaction_rating_eligibility')) {
      const buyer = f.sale?.buyer
      body = { eligible: !!buyer, ratee_id: buyer?.id ?? null, ratee_nickname: buyer?.name ?? null, already_rated: false }
    } else if (url.pathname.endsWith('/items') || url.pathname.endsWith('/items_visible')) {
      body = url.searchParams.get('id') === `neq.${ITEM}` ? [] : [item]
    } else if (url.pathname.endsWith('/profiles')) body = [PROFILE]
    if ((request.headers().accept || '').includes('vnd.pgrst.object+json') && Array.isArray(body)) {
      body = body[0] ?? null
    }
    await route.fulfill({
      contentType: 'application/json', headers: { 'content-range': '0-0/1' }, body: JSON.stringify(body),
    })
  })
  return f
}

for (const width of [390, 1440]) {
  for (const lang of ['en', 'zh'] as const) {
    test.describe(`no-buyer sale at ${width}px in ${lang}`, () => {
      test.use({ viewport: { width, height: 900 }, isMobile: width < 600, hasTouch: width < 600 })
      for (const which of ['detail', 'profile']) {
        test(`${which}: the visible owner entry confirms and completes the sale`, async ({ page }) => {
          const f = await seedListing(page, lang)
          const copy = messages[lang]!
          await page.goto(`/#/pages/${which}/index${which === 'detail' ? `?id=${ITEM}` : ''}`)
          if (which === 'profile') {
            const more = page.locator('.horz-more').first()
            await expect(more).toBeVisible()
            await more.click()
            await page.locator('.uni-actionsheet__cell').filter({ hasText: copy['profile.markSold'] }).click()
          } else {
            await page.getByRole('button', { name: copy['profile.markSold'], exact: true }).click()
          }
          const modal = page.locator('.uni-modal')
          await expect(modal).toBeVisible()
          const cancel = modal.locator('.uni-modal__btn:not(.uni-modal__btn_primary)')
          await expect(cancel).toHaveCount(1)
          const confirm = modal.locator('.uni-modal__btn_primary')
          await expect(confirm).toBeVisible()
          const box = await confirm.boundingBox()
          expect(box).not.toBeNull()
          expect(box!.x).toBeGreaterThanOrEqual(0)
          expect(box!.x + box!.width).toBeLessThanOrEqual(width)
          expect(box!.y + box!.height).toBeLessThanOrEqual(900)
          await page.screenshot({ path: `test-results/d68-sale/${which}-${width}-${lang}.png`, animations: 'disabled' })
          const response = page.waitForResponse(result => (
            result.url().endsWith('/rpc/mark_item_sold_without_buyer')
            && result.request().method() === 'POST'
          ))
          await confirm.click()
          expect((await response).ok()).toBe(true)
          expect(f.writes).toEqual([{ p_item_id: ITEM, expected_user_id_in: OWNER }])
          expect(f.item.status).toBe('sold')
          await expect(modal).toBeHidden()
          if (which === 'detail') {
            await expect(page.getByRole('button', { name: copy['profile.markSold'], exact: true })).toHaveCount(0)
          } else {
            await expect(page.locator('.horz-more')).toHaveCount(0)
          }
        })
      }
    })
  }
}

const open = (page: Page, which: 'detail' | 'profile') => (
  page.goto(`/#/pages/${which}/index${which === 'detail' ? `?id=${ITEM}` : ''}`)
)
const button = (page: Page | Locator, name: string) => page.getByRole('button', { name, exact: true })
const toast = (page: Page) => page.locator('.uni-toast__content, .uni-simple-toast__text')

/** Confirms the sale from the page's own entry. */
async function sell(page: Page, which: 'detail' | 'profile', lang: Lang) {
  const copy = messages[lang]!
  if (which === 'profile') {
    await page.locator('.horz-more').first().click()
    await page.locator('.uni-actionsheet__cell').filter({ hasText: copy['profile.markSold'] }).click()
  } else await button(page, copy['profile.markSold']).click()
  const dialog = page.getByRole('dialog', { name: copy['profile.markSoldTitle'], exact: true })
  await button(dialog, copy['profile.markSoldConfirm']).click()
  await expect(toast(page)).toHaveText(copy['profile.markedSold'])
  // uni can leave a dialog on the screen for good that opens while this one fades out and is answered at once.
  await expect(dialog).toBeHidden()
}

/** What asks to take the sale back: a button of the listing's bar, or the menu of the sold card. */
async function undoEntry(page: Page, which: 'detail' | 'profile', lang: Lang) {
  const copy = messages[lang]!
  if (which === 'detail') return button(page, copy['profile.undoSold'])
  await page.getByRole('tab', { name: copy['profile.tabSold'] }).click()
  return page.locator('.horz-card.sold .horz-more')
}

/** What a phone cannot show: a page wider than the screen, a control outside it or on another, a cut label. */
function layoutProblems(page: Page, bar: string) {
  return page.evaluate((selector) => {
    const problems: string[] = []
    if (document.documentElement.scrollWidth > innerWidth) problems.push('the page scrolls sideways')
    const controls = [...document.querySelector(selector)!.children].filter(el => el.getClientRects().length)
    const boxes = controls.map(el => el.getBoundingClientRect())
    controls.forEach((el, index) => {
      const name = el.textContent!.trim(), box = boxes[index]
      if (box.left < 0 || box.right > innerWidth || box.bottom > innerHeight) problems.push(`${name}: outside the screen`)
      if (index && box.left < boxes[index - 1].right) problems.push(`${name}: on the control before it`)
      if (el.scrollWidth > el.clientWidth) problems.push(`${name}: cut`)
    })
    return problems
  }, bar)
}

for (const [width, theme] of [[320, 'dark'], [390, 'light'], [1440, 'light']] as const) {
  for (const lang of ['en', 'zh'] as const) {
    test.describe(`a sale taken back at ${width}px in ${lang}, ${theme}`, () => {
      test.use({ viewport: { width, height: 900 }, isMobile: width < 600, hasTouch: width < 600 })
      for (const which of ['detail', 'profile'] as const) {
        test(`${which}: the listing is on sale again once the seller confirms`, async ({ page }) => {
          const f = await seedListing(page, lang, theme)
          const copy = messages[lang]!
          // With a buyer the listing's bar is at its fullest: it offers the rating too.
          if (which === 'detail') f.buyers = [FIRST_BUYER]
          await open(page, which)
          await sell(page, which, lang)
          const entry = await undoEntry(page, which, lang)
          const rate = button(page, copy['rating.rateCounterparty'])
          await expect(entry).toBeVisible()
          if (which === 'detail') {
            await expect(rate).toBeVisible()
            expect(await layoutProblems(page, '.action-bar')).toEqual([])
          }

          await entry.click()
          const dialog = page.getByRole('dialog', { name: copy['profile.undoSoldTitle'], exact: true })
          await expect(dialog).toContainText(copy['profile.undoSoldHint'])
          const confirm = button(dialog, copy['profile.undoSoldConfirm'])
          for (const answer of [confirm, dialog.locator('.uni-modal__btn_default')]) {
            const box = (await answer.boundingBox())!
            expect(box.x).toBeGreaterThanOrEqual(0)
            expect(box.x + box.width).toBeLessThanOrEqual(width)
            expect(box.y + box.height).toBeLessThanOrEqual(900)
          }
          await page.screenshot({ path: `test-results/sale-taken-back/${which}-${width}-${lang}.png`, animations: 'disabled' })
          await dialog.locator('.uni-modal__btn_default').click()
          await expect(dialog).toBeHidden()
          await expect(entry).toBeVisible()
          expect(f.undos, 'a dialog that was cancelled takes nothing back').toEqual([])

          const sale = f.sale!.confirmedAt
          await entry.click()
          await confirm.click()
          await expect(toast(page)).toHaveText(copy['profile.soldUndone'])
          expect(f.undos).toEqual([{ p_item_id: ITEM, confirmed_at_in: sale, expected_user_id_in: OWNER }])
          expect(f.item.status).toBe('active')
          await expect(entry).toHaveCount(0)
          if (which === 'detail') {
            await expect(button(page, copy['profile.markSold'])).toBeVisible()
            await expect(rate).toHaveCount(0)
          } else {
            await page.getByRole('tab', { name: copy['profile.tabActive'] }).click()
            await expect(page.locator('.horz-card:not(.sold) .horz-more')).toBeVisible()
          }
          await page.screenshot({ path: `test-results/sale-taken-back/${which}-${width}-${lang}-after.png`, animations: 'disabled' })
        })
      }
    })
  }
}

// The dialog answers on release (key-press-answers-once.spec.ts): held until it is up, or for a moment.
for (const which of ['detail', 'profile'] as const) {
  test(`${which}: a sale is taken back from the keyboard`, async ({ page }) => {
    const f = await seedListing(page, 'en')
    const copy = messages.en!
    await open(page, which)
    await sell(page, which, 'en')
    const entry = await undoEntry(page, which, 'en')
    const dialog = page.getByRole('dialog', { name: copy['profile.undoSoldTitle'], exact: true })
    const ask = async () => {
      await entry.focus()
      await page.keyboard.down('Enter')
      await expect(dialog).toBeVisible()
      await page.keyboard.up('Enter')
      await expect(dialog.locator('.uni-modal__btn_default')).toBeFocused()
    }
    await ask()
    await page.keyboard.press('Escape', { delay: 120 })
    await expect(dialog).toBeHidden()
    expect(f.undos).toEqual([])
    await ask()
    await page.keyboard.press('Tab')
    await expect(button(dialog, copy['profile.undoSoldConfirm'])).toBeFocused()
    await page.keyboard.press('Enter', { delay: 120 })
    await expect(toast(page)).toHaveText(copy['profile.soldUndone'])
    expect(f.undos).toHaveLength(1)
    expect(f.item.status).toBe('active')
  })
}

/*
 * The seller has written half a rating of the first buyer. The sale is taken back, but the answer
 * never arrives, so the page still shows the listing as sold and keeps the words. Then the listing
 * goes to somebody else: those words must not stand under the next buyer's name.
 */
test('half a rating of one buyer is not shown under the next one', async ({ page }) => {
  const f = await seedListing(page, 'en')
  const copy = messages.en!
  const WORDS = 'Kind and on time'
  const kept = () => page.evaluate(() => localStorage.getItem('kept_input_v1') || '')
  const sheet = page.locator('.rating-sheet')
  f.buyers = [FIRST_BUYER]
  await open(page, 'detail')
  await sell(page, 'detail', 'en')
  await button(page, copy['rating.rateCounterparty']).click()
  await expect(sheet).toContainText(FIRST_BUYER.name)
  await sheet.locator('[role="radio"]').nth(3).click()
  await sheet.locator('textarea').fill(WORDS)
  await expect.poll(kept).toContain(WORDS)
  await button(sheet, copy['a11y.close']).click()
  await expect(sheet).toHaveCount(0)

  f.loseUndoAnswer = true
  await (await undoEntry(page, 'detail', 'en')).click()
  await button(page.getByRole('dialog', { name: copy['profile.undoSoldTitle'], exact: true }), copy['profile.undoSoldConfirm']).click()
  await expect.poll(() => f.undos.length).toBeGreaterThan(0)
  expect(f.item.status).toBe('active')
  await expect(await undoEntry(page, 'detail', 'en')).toBeVisible()

  f.buyers = [NEXT_BUYER]
  await page.goto('about:blank')
  await open(page, 'profile')
  await sell(page, 'profile', 'en')
  expect(f.sale?.buyer).toEqual(NEXT_BUYER)
  expect(await kept(), 'the words are still there; only their person is another').toContain(WORDS)
  await page.goto('about:blank')
  await open(page, 'detail')
  await button(page, copy['rating.rateCounterparty']).click()
  await expect(sheet).toContainText(NEXT_BUYER.name)
  await expect(sheet.locator('textarea')).toHaveValue('')
  await expect(sheet.locator('[role="radio"][aria-checked="true"]')).toHaveCount(0)
})

/*
 * While the undo is on its way the listing still shows as sold, and its buyer can still be rated.
 * What is written then is about that buyer, and goes with the sale it is about.
 */
for (const [ending, soldAgain] of [['the sale is taken back', false], ['the listing was sold again in another window', true]] as const) {
  test(`a rating begun during an undo is closed and forgotten when ${ending}`, async ({ page }) => {
    const f = await seedListing(page, 'en')
    const copy = messages.en!
    const WORDS = 'Kind and on time'
    const kept = () => page.evaluate(() => localStorage.getItem('kept_input_v1') || '')
    const sheet = page.locator('.rating-sheet')
    const rate = button(page, copy['rating.rateCounterparty'])
    f.buyers = [FIRST_BUYER]
    await open(page, 'detail')
    await sell(page, 'detail', 'en')
    let answer = () => {}
    f.beforeUndo = new Promise<void>(resolve => { answer = resolve })
    await (await undoEntry(page, 'detail', 'en')).click()
    await button(page.getByRole('dialog', { name: copy['profile.undoSoldTitle'], exact: true }), copy['profile.undoSoldConfirm']).click()
    await expect.poll(() => f.undos.length).toBe(1)
    await rate.click()
    await expect(sheet).toContainText(FIRST_BUYER.name)
    await sheet.locator('[role="radio"]').nth(3).click()
    await sheet.locator('textarea').fill(WORDS)
    await expect.poll(kept).toContain(WORDS)

    if (soldAgain) f.sell(NEXT_BUYER)
    answer()
    await expect(toast(page)).toHaveText(copy[soldAgain ? 'error.sale_undo_changed' : 'profile.soldUndone'])
    await expect(sheet).toHaveCount(0)
    expect(await kept()).not.toContain(WORDS)
    if (!soldAgain) return expect(rate).toHaveCount(0)
    await rate.click()
    await expect(sheet).toContainText(NEXT_BUYER.name)
    await expect(sheet.locator('textarea')).toHaveValue('')
    await expect(sheet.locator('[role="radio"][aria-checked="true"]')).toHaveCount(0)
  })
}

/*
 * Until the undo is answered the listing still shows as sold. Pressing again asks nothing and sends nothing: a second
 * answer could come when the listing is sold to somebody else.
 */
for (const which of ['detail', 'profile'] as const) {
  test(`${which}: an undo on its way is not asked for again, and the next sale can be taken back like the first`, async ({ page }) => {
    const f = await seedListing(page, 'en')
    const copy = messages.en!
    const dialog = page.getByRole('dialog', { name: copy['profile.undoSoldTitle'], exact: true })
    const confirm = button(dialog, copy['profile.undoSoldConfirm'])
    f.buyers = [FIRST_BUYER]
    await open(page, which)
    await sell(page, which, 'en')
    const sales = [f.sale!.confirmedAt]
    let answer = () => {}
    f.beforeUndo = new Promise<void>(resolve => { answer = resolve })
    const entry = await undoEntry(page, which, 'en')
    await entry.click()
    await confirm.click()
    await expect.poll(() => f.undos.length).toBe(1)
    await expect(dialog).toBeHidden()

    await entry.click()
    answer()
    await expect(toast(page)).toHaveText(copy['profile.soldUndone'])
    // A dialog of the second press would still be waiting for its answer.
    await expect(dialog).toBeHidden()
    expect(f.undos).toHaveLength(1)

    f.buyers = [NEXT_BUYER]
    if (which === 'profile') await page.getByRole('tab', { name: copy['profile.tabActive'] }).click()
    await sell(page, which, 'en')
    sales.push(f.sale!.confirmedAt)
    await (await undoEntry(page, which, 'en')).click()
    await confirm.click()
    await expect(toast(page)).toHaveText(copy['profile.soldUndone'])
    expect(f.undos.map(undo => undo.confirmed_at_in)).toEqual(sales)
  })
}

/*
 * For one listing one request is out at a time. A sale confirmed before an undo is answered goes out after it: the undo
 * cannot take the later sale back, and its answer finds nothing written about the next buyer that it could delete.
 */
test('a sale confirmed before an undo is answered goes out after it, and what is written about its buyer stays', async ({ page }) => {
  const f = await seedListing(page, 'en')
  const copy = messages.en!
  const WORDS = 'Kind and on time'
  const sheet = page.locator('.rating-sheet')
  const rate = button(page, copy['rating.rateCounterparty'])
  f.sell(FIRST_BUYER)
  let answer = () => {}
  f.afterUndo = new Promise<void>(resolve => { answer = resolve })
  await open(page, 'profile')
  await page.getByRole('tab', { name: copy['profile.tabSold'] }).click()
  await page.locator('.horz-card').click()
  await (await undoEntry(page, 'detail', 'en')).click()
  await button(page.getByRole('dialog', { name: copy['profile.undoSoldTitle'], exact: true }), copy['profile.undoSoldConfirm']).click()
  await expect.poll(() => f.item.status).toBe('active')

  await page.goBack()
  await expect(page.locator('.horz-card')).toBeVisible()
  await page.locator('.horz-card').click()
  f.buyers = [NEXT_BUYER]
  await button(page, copy['profile.markSold']).click()
  const dialog = page.getByRole('dialog', { name: copy['profile.markSoldTitle'], exact: true })
  await button(dialog, copy['profile.markSoldConfirm']).click()
  await expect(dialog).toBeHidden()
  await page.waitForTimeout(400)
  expect(f.item.status, 'the sale waits for the answer').toBe('active')
  answer()
  await expect(toast(page)).toHaveText(copy['profile.markedSold'])
  expect(f.sale?.buyer).toEqual(NEXT_BUYER)
  await rate.click()
  await expect(sheet).toContainText(NEXT_BUYER.name)
  await sheet.locator('[role="radio"]').nth(3).click()
  await sheet.locator('textarea').fill(WORDS)
  await button(sheet, copy['a11y.close']).click()
  await expect(sheet).toHaveCount(0)
  await rate.click()
  await expect(sheet.locator('textarea')).toHaveValue(WORDS)
  await expect(sheet.locator('[role="radio"][aria-checked="true"]')).toHaveCount(1)
})
