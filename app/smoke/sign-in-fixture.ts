import type { Page } from '@playwright/test'
import { CURRENT_CONSENT_VERSION } from '../src/legal'
import { READER, text } from './community-topic-fixture'
import { supabaseRefForBuild } from './supabase-ref'

/*
 * A reader who arrives signed out and signs in on the real login page. Install a guest fixture
 * first (installTopicFixture or installMemberEvents with no user); this answers the password
 * grant and the profile read that follows it, and leaves every other request to that fixture.
 */
export const SIGN_IN_EMAIL = 'reader@example.test'

/** The session the sign-in service answers with. Only for a page whose WebSockets are closed, as serveSignIn does. */
export const sessionFor = (user: string = READER) => ({
  access_token: 'stub', token_type: 'bearer', expires_in: 3600,
  expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: 'r',
  user: { id: user, email: SIGN_IN_EMAIL, aud: 'authenticated', role: 'authenticated' },
})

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
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(sessionFor(user)) })
  })
  await page.route('**/rest/v1/rpc/get_my_profile', route => route.fulfill({
    status: 200, contentType: 'application/json', body: JSON.stringify(fixture.profile),
  }))
  // Agreeing on the consent page is recorded, and the next profile read carries it.
  await page.route('**/rest/v1/rpc/record_consent', route => {
    fixture.profile.tos_version = CURRENT_CONSENT_VERSION
    return route.fulfill({ status: 200, contentType: 'application/json', body: 'null' })
  })
  return fixture
}

/**
 * The end of a sign-in through a provider. The app leaves for the provider's site and is loaded
 * again on the way back: at the login page it left, or at `address` if the app asked for another
 * one, with the provider's one-time code in it, and with the session that sign-in produced. This
 * is that reload. The session is put where the app's own storage keeps it, and the document is
 * loaded afresh, so nothing the page held in memory survives. No code verifier is stored, so the
 * stub code is never exchanged.
 */
export async function returnFromProvider(page: Page, user: string = READER, address: string = page.url()) {
  const landing = new URL(address, page.url())
  await page.addInitScript(([ref, uid, email]) => {
    const generation = 'provider-return-generation-0001'
    localStorage.setItem(`sb-${ref}-auth-token`, JSON.stringify({
      tag: 'caaci-auth-value-v2', generation,
      value: JSON.stringify({
        access_token: 'stub', token_type: 'bearer', expires_in: 3600,
        expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: 'r',
        user: { id: uid, email, aud: 'authenticated', role: 'authenticated' },
      }),
    }))
    localStorage.setItem(`sb-${ref}-auth-token-auth-boundary-v2`, JSON.stringify({ v: 2, mode: 'allowed', generation }))
  }, [supabaseRefForBuild(), user, SIGN_IN_EMAIL] as const)
  landing.searchParams.set('code', 'synthetic-provider-code')
  await page.goto(landing.toString())
}

/** Fills the login form that is on screen and submits it. */
export async function signInWithPassword(page: Page, say: (key: string) => string = text) {
  await page.getByRole('textbox', { name: say('login.email'), exact: true }).fill(SIGN_IN_EMAIL)
  await page.locator('input[type="password"]').fill('Synthetic-pass-1')
  await page.locator('.submit-btn').click()
}
