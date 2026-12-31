import { test, expect, type Page } from '@playwright/test'
import { installTopicFixture, text, TOPIC } from './community-topic-fixture'
import { searchesPosts } from './posts-table.mjs'
import { serveSignIn, signInWithPassword } from './sign-in-fixture'

/*
 * D-70 V5 (SPEC 6.5, flow 2): "New topic" for a signed-out reader goes to the login page, and
 * the editor opens when they are back, on the board they were on. A search that found nothing
 * hands its words over as the title, as it does for a member.
 *
 * The reader used to come back to the list and had to find the button again. The sign-in return
 * now carries "open the editor", with the board and the title, on the record V4 put the reply
 * draft on. An ordinary sign-in opens nothing.
 */
const LOGIN_PAGE = /pages\/login\/index\?intent=[A-Za-z0-9_-]{12,80}$/
const QUESTION = 'Where to park near the engineering library'
const editor = (page: Page) => page.locator('.composer-fullpage')
const chosenBoard = (page: Page) => editor(page).locator('.topic-board-options .board-chip[aria-pressed="true"]')
const title = (page: Page) => editor(page).locator('.topic-title-input input')

async function openSignedOut(page: Page, address: string) {
  await installTopicFixture(page, { user: null })
  await serveSignIn(page)
  await page.goto(`/#${address}`, { waitUntil: 'networkidle' })
}
async function signInFromHere(page: Page) {
  await expect(page).toHaveURL(LOGIN_PAGE)
  await signInWithPassword(page)
}

test('from the community home, the editor opens after signing in', async ({ page }) => {
  await openSignedOut(page, '/pages/plaza/index')
  await page.locator('.community-fab').click()
  await signInFromHere(page)
  await expect(page).toHaveURL(/pages\/plaza\/index$/)
  await expect(editor(page)).toBeVisible()
  // The home is no board: none is chosen yet, and the title is the reader's to write.
  await expect(chosenBoard(page)).toHaveCount(0)
  await expect(title(page)).toHaveValue('')
})

test('from a board, the editor opens after signing in with that board chosen', async ({ page }) => {
  await openSignedOut(page, `/pages/plaza/index?board=${TOPIC.category}`)
  await page.locator('.bh-compose').click()
  await signInFromHere(page)
  await expect(page).toHaveURL(new RegExp(`pages/plaza/index\\?board=${TOPIC.category}$`))
  await expect(editor(page)).toBeVisible()
  await expect(chosenBoard(page)).toHaveText(text(`plaza.category.${TOPIC.category}`))
  await expect(title(page)).toHaveValue('')
})

test('from a search that found nothing, the editor opens after signing in with the search as its title', async ({ page }) => {
  await openSignedOut(page, '/pages/plaza/index?view=all')
  // The search answers with no topic at all.
  await page.route(url => searchesPosts(url.href), route => route.fulfill({
    status: 200, contentType: 'application/json', body: '[]',
  }))
  const search = page.locator('.sb-input input')
  await search.fill(QUESTION)
  await search.press('Enter')
  await page.locator('.empty .state-btn').click()
  await signInFromHere(page)
  await expect(page).toHaveURL(/pages\/plaza\/index\?view=all$/)
  await expect(editor(page)).toBeVisible()
  await expect(title(page)).toHaveValue(QUESTION)
  await expect(chosenBoard(page)).toHaveCount(0)
})

test('a sign-in that did not start from "New topic" opens no editor', async ({ page }) => {
  await openSignedOut(page, '/pages/plaza/index?view=all')
  // "Following" asks a signed-out reader to sign in, with a button of its own.
  await page.getByRole('tab', { name: text('plaza.tab.following'), exact: true }).click()
  await page.locator('.state-btn', { hasText: text('login.signIn') }).click()
  await signInFromHere(page)
  await expect(page).toHaveURL(/pages\/plaza\/index\?view=all$/)
  // The list is back and settled; nothing opened over it.
  await expect(page.getByRole('tab', { name: text('plaza.tab.following'), exact: true })).toBeVisible()
  await expect(page.locator('.topic-row, .post-card, .empty').first()).toBeVisible()
  await expect(editor(page)).toHaveCount(0)
})
