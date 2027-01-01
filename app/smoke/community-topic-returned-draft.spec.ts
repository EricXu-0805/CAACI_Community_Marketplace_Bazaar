import { test, expect } from '@playwright/test'
import { installTopicFixture, text, topicUrl, AUTHOR, TOPIC } from './community-topic-fixture'
import { serveSignIn, signInWithPassword } from './sign-in-fixture'

// A draft comes back through the real sign-in flow. If the topic has no reply box,
// the page offers the text for copying rather than sending it.
const TYPED = 'Written before signing in'
const reasons = ['missing', 'locked', 'blocked', 'restricted'] as const

for (const reason of reasons) {
  test(`a returned draft can be copied when its topic is ${reason}`, async ({ page }, testInfo) => {
    const width = reason === 'missing' || reason === 'locked' ? 390 : 1280
    await page.setViewportSize({ width, height: 844 })
    const fixture = await installTopicFixture(page, { user: null })
    const signIn = await serveSignIn(page)
    const writes: unknown[] = []
    await page.route('**/rest/v1/post_comments?**', route => {
      if (route.request().method() === 'POST') writes.push(route.request().postDataJSON())
      return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' })
    })
    await page.goto(topicUrl())
    await page.locator('.input-wrapper textarea').fill(TYPED)
    await page.locator('.send-btn').click()
    await expect(page).toHaveURL(/pages\/login\/index\?intent=[A-Za-z0-9_-]{12,80}$/)

    if (reason === 'missing') {
      fixture.topic.visible = false
      fixture.state = 'missing'
    } else if (reason === 'locked') {
      fixture.topic.locked_at = '2026-12-01T00:00:00Z'
    } else if (reason === 'blocked') {
      await page.route('**/rest/v1/blocks?**', route => route.fulfill({
        status: 200, contentType: 'application/json', body: JSON.stringify([{ blocked_id: AUTHOR }]),
      }))
    } else {
      signIn.profile.suspension_level = 2
      signIn.profile.suspended_until = '2100-12-03T12:34:56Z'
    }

    await signInWithPassword(page)
    await expect(page).toHaveURL(new RegExp(`pages/post/index\\?id=${TOPIC.id}$`))
    const notice = page.locator('uni-modal')
    await expect(notice.locator('.uni-modal__bd')).toHaveText(TYPED)
    await expect(notice.getByText(text('chat.copy'), { exact: true })).toBeVisible()
    await expect(page.locator('.input-wrapper textarea')).toHaveCount(0)
    expect(writes).toEqual([])
    await page.screenshot({ path: testInfo.outputPath(`returned-${reason}-${width}.png`), animations: 'disabled' })

    // Observe the operating-system clipboard boundary while exercising the real Copy button.
    await page.evaluate(() => {
      const host = window as unknown as {
        uni: { setClipboardData: (options: { data: string }) => void }
        __draftCopies: string[]
      }
      host.__draftCopies = []
      host.uni.setClipboardData = options => { host.__draftCopies.push(options.data) }
    })
    await notice.getByText(text('chat.copy'), { exact: true }).click()
    await expect(notice).not.toBeVisible()
    expect(await page.evaluate(() => (window as unknown as { __draftCopies: string[] }).__draftCopies)).toEqual([TYPED])
    expect(writes).toEqual([])
  })
}
