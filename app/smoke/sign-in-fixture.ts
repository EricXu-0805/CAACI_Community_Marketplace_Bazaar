import type { Page } from '@playwright/test'
import { CURRENT_CONSENT_VERSION } from '../src/legal'
import { READER, text } from './community-topic-fixture'

/*
 * A reader who arrives signed out and signs in on the real login page. Install a guest fixture
 * first (installTopicFixture or installMemberEvents with no user); this answers the password
 * grant and the profile read that follows it, and leaves every other request to that fixture.
 */
export const SIGN_IN_EMAIL = 'reader@example.test'

export interface SignInFixture {
  /** What the profile read answers. A test may change it between two reads. */
  profile: Record<string, unknown>
  /** Each grant the login page asked for, by its grant type. */
  grants: string[]
}

export async function serveSignIn(page: Page, options: { readonly user?: string } = {}): Promise<SignInFixture> {
  const user = options.user ?? READER
  const fixture: SignInFixture = {
    profile: {
      id: user, nickname: 'Reader', avatar_url: null, tos_version: CURRENT_CONSENT_VERSION, bio: '', location: 'UIUC',
      is_illini_verified: true, suspension_level: 0, suspended_until: null,
    },
    grants: [],
  }
  // The session this hands out is synthetic and must never reach the hosted Realtime service.
  await page.routeWebSocket(/\.supabase\.co(?:[:/]|$)/, socket => socket.close())
  await page.route('**/auth/v1/token?**', route => {
    fixture.grants.push(new URL(route.request().url()).searchParams.get('grant_type') || '')
    return route.fulfill({
      status: 200, contentType: 'application/json',
      body: JSON.stringify({
        access_token: 'stub', token_type: 'bearer', expires_in: 3600,
        expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: 'r',
        user: { id: user, email: SIGN_IN_EMAIL, aud: 'authenticated', role: 'authenticated' },
      }),
    })
  })
  await page.route('**/rest/v1/rpc/get_my_profile', route => route.fulfill({
    status: 200, contentType: 'application/json', body: JSON.stringify(fixture.profile),
  }))
  return fixture
}

/** Fills the login form that is on screen and submits it. */
export async function signInWithPassword(page: Page, say: (key: string) => string = text) {
  await page.getByRole('textbox', { name: say('login.email'), exact: true }).fill(SIGN_IN_EMAIL)
  await page.locator('input[type="password"]').fill('Synthetic-pass-1')
  await page.locator('.submit-btn').click()
}
