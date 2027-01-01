<script setup lang="ts">
import { ref, watch, onUnmounted } from 'vue'
import { onLaunch, onShow } from "@dcloudio/uni-app"
import { useAuth } from "./composables/useAuth"
import { useI18n } from "./composables/useI18n"
import { useTheme } from "./composables/useTheme"
// #ifdef MP-WEIXIN
import { useUnread } from './composables/useUnread'
import { useNotifications } from './composables/useNotifications'
// #endif
import { CURRENT_CONSENT_VERSION } from './legal'
// #ifdef H5
import { startAcquisition, attributeNewAccount } from './api/acquisition'
// #endif
import { captureException } from './utils/sentry'
import { isSuspensionActive } from './utils/suspension'
import { startRestrictionNotice } from './composables/useRestriction'
import { platformFetch } from './composables/useSupabase'
import { readBoundedText } from './api/responseBody'
import {
  canonicalReturnRoute,
  consumeActiveAuthorizedLoginReturnIntent,
  peekActiveAuthorizedLoginReturnIntent,
  welcomeRouteFromLaunch,
} from './api/navigationIntent'
import {
  captureAccountIdentityGeneration,
  getActiveAccountId,
  onAccountTransition,
} from './composables/accountScope'

/*
 * Self-hosted brand webfont.
 *
 * Fraunces used to come from fonts.googleapis.com at runtime — one remote
 * origin, blocking critical-path CSS, no SRI, and a third-party cookie
 * dependency that the CSP had to special-case. Fontsource ships the face
 * with @font-face + unicode-range + woff2, Vite bundles the CSS, and the
 * font files land on our own origin so:
 *   · no 3rd-party DNS/TLS handshake before first paint
 *   · CSP frame-src/connect-src no longer needs googleapis.com
 *   · fonts are cacheable under our own asset-hash rules
 * font-display: swap is baked into the face, so the system fallback renders
 * immediately and Fraunces swaps in once decoded. Dynamic Chinese content
 * intentionally stays on the device's native CJK families: shipping both
 * complete Noto Sans SC and Noto Serif SC produced 201 WOFF2 shards (11 MB)
 * and made user-generated glyph coverage an unbounded mobile cost.
 *
 * H5-only: mini-program platforms ignore @font-face webfonts anyway.
 */
// #ifdef H5
import '@fontsource-variable/fraunces/opsz.css'
// #endif

let stopNetworkNotice: (() => void) | undefined
onUnmounted(() => stopNetworkNotice?.())

const {
  init,
  currentUser,
  authState,
  profileLoadState,
  ensureProfileReady,
  refreshProfile,
} = useAuth()
const { t, lang } = useI18n()
useTheme()
// #ifdef MP-WEIXIN
// Own the session watchers even when a share opens a non-tab page first.
// Both composables guard repeated callers and handle account transitions.
useUnread()
useNotifications()
// #endif
// #ifdef H5
watch(() => [currentUser.value?.id, currentUser.value?.tos_version], ([id, consent]) => {
  if (id && consent) void attributeNewAccount(id, consent)
})
// #endif

/*
 * OAuth-callback affordance overlay (H5 only).
 *
 * Tracks whether the SPA booted with an OAuth `?code=` in the URL
 * (set synchronously by extractAuthCodeFromUrl below). When true,
 * onLaunch raises a uni.showLoading modal with mask:true that
 * covers the home/welcome page during the ~1.5–4.5s PKCE-exchange
 * + fetchProfile resolution window — see audit
 *   §"Where the perceptible delay originates"
 * for the full chain. The watcher below dismisses the modal as
 * soon as currentUser populates; an 8s safety timer prevents a
 * silently-failed exchange from leaving the modal stuck on screen.
 *
 * App.vue cannot render UI directly in uni-app (no <template>
 * block on the application instance), so the affordance is the
 * native uni.showLoading modal rather than a custom Vue overlay.
 * mp-weixin never enters this branch (extractAuthCodeFromUrl is
 * `#ifdef H5`, and the typeof-window guard short-circuits anyway).
 */
const oauthCallbackInFlight = ref(false)

/*
 * Re-consent + suspension gate.
 *
 * Runs whenever the logged-in profile changes (login, signup, page
 * refresh). Decides in order:
 *   1. If user is permanently suspended (active L5) → /pages/suspended/index.
 *      Active L2-L4 browse (D-49): the server refuses their writes, the
 *      client stops each write early and shows a notice (useRestriction).
 *   2. Else if profile.tos_version < CURRENT_CONSENT_VERSION → /pages/reconsent/index.
 *   3. Else let the user through.
 *
 * O1 (2026-05-20): the onboarding flow was removed entirely. The previous
 * gate branch `if (!u.onboarded_at) → /pages/onboarding/index` was dropped
 * because F1/F1b/F1c all failed real-device verification on the nickname
 * input glyph clipping bug and audit revealed the wizard was collecting
 * mostly redundant or dead data (nickname is already in the signup form
 * for email users / available as full_name for Google OAuth; campus_area
 * column is never read elsewhere; avatar is editable post-signup via
 * profile/edit). The remaining load-bearing piece — legal consent — is
 * already handled by the reconsent branch below: new users have
 * tos_version='0' (per migration 032) which is < CURRENT_CONSENT_VERSION,
 * so they naturally fall through to the existing reconsent page on first
 * login. See docs/memory/o1_onboarding_removed.md.
 *
 * Onboarding route stays registered in pages.json + this exempt list as
 * an intentional orphan to keep any stale deep-link safe from 404.
 *
 * We exempt a handful of routes from the redirect so users can actually
 * READ the ToS and Privacy on those screens, and so the routing step
 * of the gate itself doesn't fight with auth / password-reset flows.
 */
const GATE_READING_PAGES = new Set([
  'pages/legal/index',
  // A recovery-scoped session is established before the password update.
  // Do not interrupt that critical flow; the navigation interceptor below
  // applies the pending gate to whichever route it tries to open next.
  'pages/reset-password/index',
])
const RETURN_RESUME_GATE_PAGES = new Set([
  'pages/profile-recovery/index',
  'pages/suspended/index',
  'pages/reconsent/index',
])

function navigationIntentOwner() {
  return {
    userId: getActiveAccountId(),
    identityGeneration: captureAccountIdentityGeneration(),
  }
}

function currentPagePath(): string {
  try {
    const pages = getCurrentPages() as Array<{ route?: string }>
    if (pages.length === 0) return ''
    return pages[pages.length - 1].route || ''
  } catch {
    return ''
  }
}

function requiredGatePath(): string | null {
  if (authState.value === 'authenticated' && profileLoadState.value !== 'ready') {
    return '/pages/profile-recovery/index'
  }
  const u = currentUser.value
  if (!u) return null
  if (isSuspensionActive(u) && (u.suspension_level || 0) >= 5) {
    return '/pages/suspended/index'
  }
  // O1 (2026-05-20): onboarding branch removed. New users (tos_version='0'
  // < CURRENT_CONSENT_VERSION per migration 032 default) fall through to
  // the reconsent check below — which is the canonical legal-consent surface.
  // See docs/memory/o1_onboarding_removed.md.
  if (!u.tos_version || u.tos_version < CURRENT_CONSENT_VERSION) {
    return '/pages/reconsent/index'
  }
  return null
}

function pathFromUrl(url?: string): string {
  return String(url || '').replace(/^\//, '').split(/[?#]/, 1)[0]
}

function gateDestinationAllowed(target: string, destination: string): boolean {
  const path = pathFromUrl(destination)
  return path === pathFromUrl(target) || GATE_READING_PAGES.has(path)
}

function enforceConsentGate() {
  const target = requiredGatePath()
  if (!target) return
  const here = currentPagePath()
  if (gateDestinationAllowed(target, here)) return
  uni.reLaunch({ url: target })
}

let gateNavigationTimer: ReturnType<typeof setTimeout> | null = null
function queueGateNavigation() {
  if (gateNavigationTimer) clearTimeout(gateNavigationTimer)
  gateNavigationTimer = setTimeout(() => {
    gateNavigationTimer = null
    const target = requiredGatePath()
    if (target) {
      enforceConsentGate()
      return
    }
    // A login return remains pending while profile recovery, suspension, or
    // re-consent owns navigation. Once that gate clears, resume atomically.
    const here = currentPagePath()
    if (!RETURN_RESUME_GATE_PAGES.has(here)) return
    const destination = consumeActiveAuthorizedLoginReturnIntent(navigationIntentOwner())
    if (destination) {
      uni.reLaunch({ url: destination })
    } else if (
      here === 'pages/profile-recovery/index'
      && authState.value === 'authenticated'
      && profileLoadState.value === 'ready'
      && currentUser.value?.id === getActiveAccountId()
    ) {
      // A late session/profile response can recover without another gesture.
      // Keep this fallback with the login-return owner so the two cannot race.
      uni.reLaunch({ url: '/pages/index/index' })
    }
  }, 100)
}

watch([currentUser, authState, profileLoadState], queueGateNavigation)
// Whoever signs in is no first-time visitor, whichever page the gate opens next.
onAccountTransition(({ userId }) => {
  if (userId) { try { uni.setStorageSync('welcomed', '1') } catch {} }
})
startRestrictionNotice()
uni.$on('auth:resume-profile-recovery', queueGateNavigation)
onUnmounted(() => {
  uni.$off('auth:resume-profile-recovery', queueGateNavigation)
  if (gateNavigationTimer) clearTimeout(gateNavigationTimer)
})

// App.onShow covers foreground/resume transitions.  Route changes inside an
// already-running app do not fire it, so navigation APIs are intercepted too:
// this closes the old race where currentUser resolved on exempt /login and the
// later reLaunch('/home') happened without another currentUser change.
onShow(() => {
  if (authState.value === 'unavailable') {
    void init()
    return
  }
  if (authState.value === 'authenticated') {
    const profileTask = profileLoadState.value === 'ready'
      ? refreshProfile()
      : ensureProfileReady()
    void profileTask.catch((error) => {
      captureException(error, { tags: { source: 'app-profile-foreground-refresh' }, level: 'warning' })
    }).finally(() => setTimeout(enforceConsentGate, 0))
    return
  }
  setTimeout(enforceConsentGate, 0)
})

// #ifdef H5
/*
 * Same-document route changes bypass every interceptor above.
 *
 * On H5 the router is hash-based, so browser Back, a hash edited in the
 * address bar, and a deep link opened into an already-running PWA all change
 * the route without calling navigateTo/redirectTo/reLaunch/switchTab/
 * navigateBack — and App.onShow does not fire either, because the app never
 * left the foreground. A suspended user, or one whose tos_version is behind
 * CURRENT_CONSENT_VERSION, could therefore press Back off the gate page and
 * reach any route. Re-run the same decision on the events those navigations
 * do emit.
 */
let sameDocumentGateQueued = false
function enforceConsentGateForSameDocumentNavigation() {
  // One Back emits both popstate and hashchange, and the redirect below emits
  // another hashchange of its own. Coalescing into a single deferred check
  // keeps that from recursing: by the time it runs, the URL already names the
  // gate page and gateDestinationAllowed lets it stand.
  if (sameDocumentGateQueued) return
  sameDocumentGateQueued = true
  setTimeout(() => {
    sameDocumentGateQueued = false
    const target = requiredGatePath()
    if (!target) return
    // getCurrentPages() still reports the route being left at this point, and
    // that route is usually the gate page itself — which would read as
    // "already there" and skip the redirect. The URL is the truth here.
    const here = pathFromUrl(String(location.hash || '').replace(/^#/, ''))
    if (gateDestinationAllowed(target, here)) return
    uni.reLaunch({ url: target })
  }, 0)
}
// #endif

let gateInterceptorsInstalled = false
function installGateNavigationInterceptors() {
  if (gateInterceptorsInstalled || typeof uni.addInterceptor !== 'function') return
  gateInterceptorsInstalled = true

  for (const api of ['navigateTo', 'redirectTo', 'reLaunch']) {
    uni.addInterceptor(api, {
      invoke(args: { url?: string }) {
        const target = requiredGatePath()
        if (!target) {
          const pending = peekActiveAuthorizedLoginReturnIntent(navigationIntentOwner())
          if (!pending) return
          const leavingGate = RETURN_RESUME_GATE_PAGES.has(currentPagePath())
          if (!leavingGate && pending !== args?.url) return
          const destination = consumeActiveAuthorizedLoginReturnIntent(navigationIntentOwner())
          if (destination && args) args.url = destination
          return
        }
        if (gateDestinationAllowed(target, args?.url || '')) return
        // Mutating the intercepted destination avoids a nested navigation and
        // works across H5 and mini-program implementations.
        if (args) args.url = target
      },
    })
  }

  uni.addInterceptor('switchTab', {
    invoke(args: { url?: string }) {
      const target = requiredGatePath()
      if (!target) {
        if (!RETURN_RESUME_GATE_PAGES.has(currentPagePath())) return
        const destination = consumeActiveAuthorizedLoginReturnIntent(navigationIntentOwner())
        if (!destination) return
        // The pending target may not be a tab page. Cancel this switchTab and
        // resume with the route-agnostic primitive.
        setTimeout(() => uni.reLaunch({ url: destination }), 0)
        return false
      }
      if (gateDestinationAllowed(target, args?.url || '')) return
      // Gate pages are not tabBar entries, so rewriting switchTab.url would be
      // rejected by uni-app. Cancel it and reLaunch with the correct primitive.
      setTimeout(() => uni.reLaunch({ url: target }), 0)
      return false
    },
  })

  uni.addInterceptor('navigateBack', {
    invoke() {
      const target = requiredGatePath()
      if (!target) return
      // Legal/recovery pages may sit above an unrestricted page in the stack.
      // Cancel the pop and replace the stack with the required gate instead.
      setTimeout(() => uni.reLaunch({ url: target }), 0)
      return false
    },
  })

  // #ifdef H5
  window.addEventListener('popstate', enforceConsentGateForSameDocumentNavigation)
  window.addEventListener('hashchange', enforceConsentGateForSameDocumentNavigation)
  // #endif
}

/*
 * OAuth-callback overlay dismissal.
 *
 * Kept as a separate watcher (not merged into the consent-gate one
 * above) so the two concerns stay independent: consent-gate has a
 * 100ms debounce + may navigate away; this just hides the modal as
 * soon as currentUser populates. The 8s safety timer in onLaunch
 * is the failure-mode cover (silent PKCE/profile failure → modal
 * still dismisses), so most of the time this watcher fires first.
 */
watch(currentUser, (user) => {
  if (user && oauthCallbackInFlight.value) {
    oauthCallbackInFlight.value = false
    try { uni.hideLoading() } catch {}
  }
})

/*
 * extractAuthCodeFromUrl — synchronous PKCE-code rescue, runs before
 * supabase-js init can race us for the URL.
 *
 * Bug shape across the three rounds of investigation:
 *
 *   r1 (63bf953): redirectTo was '${origin}/' → Supabase bounced users
 *     to root, supabase-js consumed the recovery URL there but
 *     PASSWORD_RECOVERY fired before reset-password page existed.
 *
 *   r2 (86e45aa): changed redirectTo to '${origin}/#/pages/reset-
 *     password/index'. Predicted caveat: '?code=' might land in the
 *     hash fragment (after '#'), invisible to supabase-js's search-
 *     only detector. Built this function to handle THAT case.
 *
 *   r3 (this commit): user re-tested with new SMTP and showed actual
 *     evidence — '?code=' lands in window.location.search (BEFORE the
 *     '#'), not the hash. Browser parses it like:
 *       window.location.search = '?code=<pkce>'
 *       window.location.hash   = '#/pages/reset-password/index'
 *     supabase-js's detectSessionInUrl finds the search-side code,
 *     auto-exchanges it, and fires SIGNED_IN + INITIAL_SESSION — but
 *     NOT PASSWORD_RECOVERY (race / v2 implementation difference for
 *     search-based PKCE auto-exchange). Reset-password page's listener
 *     never receives the event, falls through to invalid-recovery
 *     error.
 *
 * Fix: pre-empt supabase-js's auto-detect by extracting the code from
 * EITHER search or hash (whichever the deployment lands it in), stash
 * it on window, clean the URL. The reset-password page then exchanges
 * the stashed code in onMounted AFTER subscribing the PASSWORD_RECOVERY
 * listener — so the synchronous event from exchangeCodeForSession's
 * resolve is caught.
 *
 * Why check search first:
 *   The user's verified evidence shows search is where Supabase actually
 *   puts it for the hash-routed redirectTo. Hash-side detection stays
 *   as a fallback for any future Supabase config / version change that
 *   shifts the code into the fragment.
 *
 * Why not just exchange right here?
 *   1. The supabase client doesn't exist yet — useSupabase()/createClient
 *      run inside the setTimeout below.
 *   2. exchangeCodeForSession's resolve fires PASSWORD_RECOVERY
 *      synchronously to subscribed listeners. The reset-password page's
 *      listener subscribes in onMounted, which runs AFTER this entry
 *      hook. If we exchanged here, the event would fire before any
 *      listener was subscribed → lost.
 *
 * Why history.replaceState rewrite the URL:
 *   1. Once we've stashed the code, leaving it in the URL invites
 *      supabase-js's detectSessionInUrl to also see it and auto-
 *      exchange (which is exactly what failed in r2's evidence —
 *      SIGNED_IN fires from the auto-exchange, no PASSWORD_RECOVERY).
 *      Cleaning the URL before supabase-js runs guarantees only OUR
 *      exchange (in reset-password's onMounted) actually happens.
 *   2. Browsers show the cleaner URL to the user.
 *   3. Back-button navigation can't replay the code.
 *
 * H5 only — mp targets don't have window.location / hash routing.
 */
function extractAuthCodeFromUrl(): void {
  // #ifdef H5
  if (typeof window === 'undefined') return
  const hash = window.location.hash || ''
  const search = window.location.search || ''

  /*
   * Expired / invalid email link (signup-confirm OR password recovery):
   * Supabase redirects to `${origin}/#error=access_denied&error_code=otp_expired
   * &error_description=...` with NO code. Without this branch the code-probe
   * below finds nothing and returns, leaving the unroutable `#error=...` hash —
   * the router can't match it, so the user sees a blank screen. Catch it here:
   * clear the hash and send them to login with a notice. Error-only and
   * orthogonal to the PKCE / recovery / OAuth code paths (which all require a
   * `code`; an error redirect never carries one).
   */
  const errInUrl = /[#?&]error_code=/.test(hash) || /[#?&]error_code=/.test(search)
  const onResetRoute = (hash.split('?')[0] || '').toLowerCase().includes('/pages/reset-password/')
  // Let the reset-password page render its own tailored "link expired" UI; only
  // rescue the root/signup-confirm case, which otherwise blanks on `#error=`.
  if (errInUrl && !onResetRoute) {
    try { window.history.replaceState(null, '', window.location.pathname) } catch {}
    setTimeout(() => {
      uni.reLaunch({ url: '/pages/login/index' })
      setTimeout(() => uni.showToast({
        title: '邮件链接已失效，请重新获取 · Link expired, request a new one',
        icon: 'none',
        duration: 3500,
      }), 300)
    }, 0)
    return
  }

  /*
   * Two locations to probe, in priority order:
   *   1. window.location.search → '?code=xxx' before any '#'.
   *      This is what Supabase actually emits for hash-routed
   *      redirectTo (verified in r3 evidence).
   *   2. window.location.hash → '?code=xxx' AFTER the '#', as part
   *      of the fragment query. Predicted shape from r2; kept as
   *      fallback since some Supabase setups / future versions might
   *      place the code there.
   */
  let code: string | null = null
  let foundIn: 'search' | 'hash' | null = null

  if (search) {
    const params = new URLSearchParams(search)
    const c = params.get('code')
    if (c) {
      code = c
      foundIn = 'search'
    }
  }

  if (!code) {
    const codeInHash = hash.match(/[?&]code=([^&]+)/)
    if (codeInHash && codeInHash[1]) {
      code = decodeURIComponent(codeInHash[1])
      foundIn = 'hash'
    }
  }

  if (!code || !foundIn) {
    return
  }

  /*
   * Distinguish a recovery code (must be stashed for reset-password to
   * exchange in onMounted) from a non-recovery PKCE code (e.g. an
   * OAuth-callback redirect, which lands on `${origin}/` and should
   * be left for supabase-js's detectSessionInUrl pipeline to consume
   * as part of the SIGNED_IN flow).
   *
   * The cheap, reliable signal is the hash route component:
   *
   *   · Recovery email → redirectTo is `${origin}/#/pages/reset-password/index`
   *     so window.location.hash starts with '#/pages/reset-password/'.
   *   · Google OAuth   → redirectTo is `${origin}/`
   *     so window.location.hash is '' (empty) or '#/' or '#/pages/index/index'
   *     depending on which page first renders post-redirect.
   *   · Any other PKCE return shape we add later (Apple, GitHub, magic
   *     link, etc.) defaults to the OAuth branch — they go to the home
   *     page and supabase-js handles them transparently.
   *
   * If we stashed an OAuth code instead of letting supabase-js consume
   * it, two things break: (a) the SIGNED_IN event never fires (because
   * detectSessionInUrl can't find the code we just removed), and (b)
   * the reset-password page never mounts on a fresh OAuth login, so
   * __pendingAuthCode would sit in window forever and the user would
   * land on the home page un-authenticated despite the URL having
   * shown a valid code. The route check below prevents that footgun.
   */
  const hashRoute = (hash.split('?')[0] || '').toLowerCase()
  const isRecoveryRoute = hashRoute.includes('/pages/reset-password/')
  if (!isRecoveryRoute) {
    /*
     * Affordance flag for the OAuth-callback overlay. Read in onLaunch
     * after this function returns to decide whether to raise a
     * uni.showLoading modal during the PKCE-exchange + fetchProfile
     * window. `(window as any)` because we don't extend the global
     * Window interface for a single internal flag; the leading semicolon
     * makes the assignment safe after the preceding block.
     */
    ;(window as any).__oauthInFlight = true
    return
  }

  ;(window as any).__pendingAuthCode = code

  try {
    /*
     * Strip code+state from wherever they were found, leaving any other
     * query params intact (lang, ref, etc.). state= is the PKCE round-
     * trip companion to code= and goes with it.
     */
    let newSearch = search
    let newHash = hash

    if (foundIn === 'search') {
      const params = new URLSearchParams(search)
      params.delete('code')
      params.delete('state')
      const remaining = params.toString()
      newSearch = remaining ? '?' + remaining : ''
    } else {
      // foundIn === 'hash' — strip from the hash's query portion
      const hashStr = hash.startsWith('#') ? hash.slice(1) : hash
      const qIdx = hashStr.indexOf('?')
      let path = hashStr
      let query = ''
      if (qIdx >= 0) {
        path = hashStr.slice(0, qIdx)
        query = hashStr.slice(qIdx + 1)
      }
      const params = new URLSearchParams(query)
      params.delete('code')
      params.delete('state')
      const remaining = params.toString()
      newHash = '#' + path + (remaining ? '?' + remaining : '')
    }

    const newUrl = window.location.pathname + newSearch + newHash
    window.history.replaceState({}, '', newUrl)
  } catch {
    console.warn('[auth] URL cleanup failed; recovery code remains stashed in memory')
  }
  // #endif
}

function detectAuthRecoveryAndRoute(): boolean {
  // #ifdef H5
  if (typeof window === 'undefined') return false
  const hash = window.location.hash || ''
  const search = window.location.search || ''
  /*
   * Supabase returns users from a password-reset email in TWO shapes,
   * depending on the auth flow:
   *
   *   · PKCE flow (our current setting, `flowType: 'pkce'`):
   *       https://site.com/?code=<uuid>
   *     The exchange is done via supabase.auth.exchangeCodeForSession(code).
   *
   *   · Implicit flow (legacy):
   *       https://site.com/#access_token=<jwt>&refresh_token=<jwt>&type=recovery
   *     The exchange is done via supabase.auth.setSession({...}).
   *
   * Previous iterations of this code only looked at the hash, missing
   * PKCE entirely — users were silently dropped at the home page with
   * no password form. We now detect BOTH and stash whichever parameters
   * are present on `window` so the reset-password page can consume them
   * after uni-app's reLaunch wipes the URL.
   */
  /*
   * Hash-route guard mirrors extractAuthCodeFromUrl's Fix 6 check.
   * Without it, this function — which runs from setTimeout(0) AFTER
   * Fix 6's gatekeeper — fires on Google OAuth callbacks too: their
   * URL shape is /?code=<pkce>&state=<...> with empty hash, identical
   * at the regex level to a recovery email link. Pre-fix the
   * uni.reLaunch below hijacked OAuth callbacks to reset-password
   * page, where getSession() found a valid SIGNED_IN session but
   * PASSWORD_RECOVERY never fired (PKCE OAuth fires SIGNED_IN, not
   * recovery — confirmed across r1–r4 of P0-3) and the page surfaced
   * "重置链接无效或已过期". Diagnosis in
   * _ai_notes/OAUTH_RESET_PW_DIAGNOSIS.md (option 1).
   *
   * hashIsRecovery stays UNGATED — it covers the implicit-flow
   * recovery shape (#access_token=&type=recovery) which never
   * collides with OAuth (OAuth never lands access_token in hash).
   * Only searchIsRecovery needs the route gate, and the gate is the
   * same one Fix 6 uses in extractAuthCodeFromUrl (lines ~232-238):
   * a code in window.location.search counts as recovery only when
   * the hash route also points at /pages/reset-password/.
   *
   * Recovery email URL /?code=X#/pages/reset-password/index still
   * matches isRecoveryRoute=true, so this guard is a no-op for the
   * exception-fallback safety net (case #9 in the diagnosis): if
   * extractAuthCodeFromUrl threw and didn't strip+stash the code,
   * the URL still has ?code= AND the hash still routes to reset-
   * password, so searchIsRecovery is true here and the legacy
   * __authRecoverySearch path on reset-password's onMounted picks
   * up the slack.
   */
  const hashRoute = (hash.split('?')[0] || '').toLowerCase()
  const isRecoveryRoute = hashRoute.includes('/pages/reset-password/')
  const hashIsRecovery = hash.includes('type=recovery') || hash.includes('access_token=')
  const searchIsRecovery = /[?&]code=[^&]+/.test(search) && isRecoveryRoute
  if (!hashIsRecovery && !searchIsRecovery) return false

  const onReset = hash.startsWith('#/pages/reset-password')
  if (onReset) return false

  try {
    ;(window as any).__authRecoveryHash = hash
    ;(window as any).__authRecoverySearch = search
  } catch {}

  uni.reLaunch({ url: '/pages/reset-password/index' })
  return true
  // #endif
  // #ifndef H5
  return false
  // #endif
}

// #ifdef H5
let roleButtonA11yInstalled = false
const AUTO_TABINDEX_ATTR = 'data-auto-role-tabindex'
const AUTO_UNI_BUTTON_ROLE_ATTR = 'data-auto-uni-button-role'
const AUTO_ARIA_DISABLED_ATTR = 'data-auto-role-aria-disabled'
const UNI_FORM_CONTROL_SELECTOR = 'uni-input, uni-textarea, uni-picker'
const AUTO_NATIVE_LABEL_ATTR = 'data-auto-native-aria-label'
const AUTO_NATIVE_LABELLEDBY_ATTR = 'data-auto-native-aria-labelledby'
const NATIVE_KEYBOARD_INTERACTIVE_SELECTOR = [
  'button',
  'input',
  'select',
  'textarea',
  'a[href]',
  'summary',
  'video[controls]',
  'audio[controls]',
  '[contenteditable]:not([contenteditable="false"])',
].join(', ')

function roleButtonDisabled(el: HTMLElement): boolean {
  return el.hasAttribute('disabled')
    || (!el.hasAttribute(AUTO_ARIA_DISABLED_ATTR) && el.getAttribute('aria-disabled') === 'true')
    || el.getAttribute('data-disabled') === 'true'
    || el.classList.contains('disabled')
    || el.classList.contains('is-disabled')
}

function syncRoleButtonFocusability(el: HTMLElement) {
  const isUniButton = el.matches('uni-button')
  if (isUniButton && !el.hasAttribute('role')) {
    // uni-app compiles a Vue <button> to a non-native <uni-button> custom
    // element on H5. Browsers otherwise expose it as an unfocusable generic
    // (tabIndex=-1), so the login/verification/edit submit controls disappear
    // from both keyboard navigation and the accessibility tree.
    el.setAttribute('role', 'button')
    el.setAttribute(AUTO_UNI_BUTTON_ROLE_ATTR, '')
  }

  const isRoleButton = el.getAttribute('role') === 'button'
  const disabled = roleButtonDisabled(el)
  if (isRoleButton) {
    // Generic uni-app <view role="button"> controls often express their
    // disabled state only through a `.disabled` / `.is-disabled` class. Mirror
    // that state into ARIA as well as removing the automatic tab stop, so AT
    // does not announce an inert control as enabled. Author-provided ARIA is
    // preserved; the private marker only owns attributes that this shim added.
    if (disabled && (!el.hasAttribute('aria-disabled') || el.hasAttribute(AUTO_ARIA_DISABLED_ATTR))) {
      // Avoid writing the same observed attribute value again: doing so can
      // enqueue another MutationObserver record and create a microtask loop.
      if (el.getAttribute('aria-disabled') !== 'true') el.setAttribute('aria-disabled', 'true')
      el.setAttribute(AUTO_ARIA_DISABLED_ATTR, '')
    } else if (!disabled && el.hasAttribute(AUTO_ARIA_DISABLED_ATTR)) {
      el.removeAttribute(AUTO_ARIA_DISABLED_ATTR)
      el.removeAttribute('aria-disabled')
    }
  } else if (el.hasAttribute(AUTO_ARIA_DISABLED_ATTR)) {
    el.removeAttribute(AUTO_ARIA_DISABLED_ATTR)
    el.removeAttribute('aria-disabled')
  }

  const nativeInteractive = el.matches('button, input, select, textarea, a[href], summary')

  if (!isRoleButton || nativeInteractive || disabled) {
    if (el.hasAttribute(AUTO_TABINDEX_ATTR)) {
      el.removeAttribute(AUTO_TABINDEX_ATTR)
      el.removeAttribute('tabindex')
    }
    return
  }

  if (!el.hasAttribute('tabindex')) {
    el.setAttribute('tabindex', '0')
    el.setAttribute(AUTO_TABINDEX_ATTR, '')
  } else if (el.hasAttribute(AUTO_TABINDEX_ATTR) && el.getAttribute('tabindex') !== '0') {
    // An author-provided tabindex always wins over the automatic default.
    el.removeAttribute(AUTO_TABINDEX_ATTR)
  }
}

function scanRoleButtons(root: ParentNode | HTMLElement) {
  if (root instanceof HTMLElement) syncRoleButtonFocusability(root)
  root.querySelectorAll<HTMLElement>('[role="button"], uni-button').forEach(syncRoleButtonFocusability)
}

function transferUniFormControlName(
  host: HTMLElement,
  sourceAttr: 'aria-label' | 'aria-labelledby',
  cacheAttr: string,
) {
  const nativeControl = host.querySelector<HTMLElement>('input, textarea')
  if (!nativeControl) return

  const currentValue = host.getAttribute(sourceAttr)?.trim()
  if (currentValue) {
    host.setAttribute(cacheAttr, currentValue)
    nativeControl.setAttribute(sourceAttr, currentValue)

    // uni-app places accessibility attributes on its custom-element wrapper
    // instead of the actual H5 form control. Keeping the name on both nodes
    // produces a named generic wrapper and can make getByLabel/AT navigation
    // ambiguous, so retain the value in a private cache and expose it only on
    // the native input/textarea. Vue will re-add the wrapper attribute when a
    // bound value (for example the active language) changes; the observer then
    // transfers the new value again.
    host.removeAttribute(sourceAttr)
    return
  }

  const cachedValue = host.getAttribute(cacheAttr)?.trim()
  if (cachedValue && nativeControl.getAttribute(sourceAttr) !== cachedValue) {
    nativeControl.setAttribute(sourceAttr, cachedValue)
  }
}

function mirrorUniFormControlState(
  host: HTMLElement,
  stateAttr: 'aria-describedby' | 'aria-invalid',
) {
  const nativeControl = host.querySelector<HTMLElement>('input, textarea')
  if (!nativeControl) return
  const value = host.getAttribute(stateAttr)
  if (value === null) nativeControl.removeAttribute(stateAttr)
  else if (nativeControl.getAttribute(stateAttr) !== value) nativeControl.setAttribute(stateAttr, value)
}

function syncUniFormControlName(host: HTMLElement) {
  if (!host.matches(UNI_FORM_CONTROL_SELECTOR)) return
  transferUniFormControlName(host, 'aria-label', AUTO_NATIVE_LABEL_ATTR)
  transferUniFormControlName(host, 'aria-labelledby', AUTO_NATIVE_LABELLEDBY_ATTR)
  // Unlike accessible names, these state/relationship attributes remain on
  // the wrapper so Vue can remove them authoritatively when validation clears.
  // Mirror each current value to the inner native H5 control on every observed
  // change; otherwise aria-invalid/describedby would stop at <uni-input>.
  mirrorUniFormControlState(host, 'aria-describedby')
  mirrorUniFormControlState(host, 'aria-invalid')
}

function scanUniFormControlNames(root: ParentNode | HTMLElement) {
  if (root instanceof HTMLElement) {
    const host = root.matches(UNI_FORM_CONTROL_SELECTOR)
      ? root
      : root.closest<HTMLElement>(UNI_FORM_CONTROL_SELECTOR)
    if (host) syncUniFormControlName(host)
  }
  root.querySelectorAll<HTMLElement>(UNI_FORM_CONTROL_SELECTOR).forEach(syncUniFormControlName)
}

/*
 * uni.showToast is the app's dominant async-feedback channel — 239 call sites
 * across 30 files — and uni-app's H5 toast renders as <uni-toast> with no
 * role, no aria-live and no ARIA of any kind. Every "Saved", "Failed to send"
 * and "Link copied" reached nobody using a screen reader.
 *
 * Announcing centrally through an interceptor rather than at the call sites:
 * one place to be right, and it cannot drift as new toasts are added.
 * mp-weixin is deliberately excluded — there uni.showToast calls through to
 * wx.showToast, which the platform announces itself.
 */
let toastAnnouncerInstalled = false
function installToastAnnouncer() {
  if (toastAnnouncerInstalled || typeof document === 'undefined') return
  if (typeof uni.addInterceptor !== 'function') return
  toastAnnouncerInstalled = true

  const region = document.createElement('div')
  region.className = 'sr-only'
  region.setAttribute('role', 'status')
  region.setAttribute('aria-live', 'polite')
  region.setAttribute('aria-atomic', 'true')
  document.body.appendChild(region)

  let clearTimer: ReturnType<typeof setTimeout> | undefined
  uni.addInterceptor('showToast', {
    invoke(args: { title?: string; icon?: string }) {
      const message = String(args?.title || '').trim()
      if (!message) return
      // Repeating the same string is a no-op for a live region, and a failed
      // retry that says the same thing twice is exactly when the user most
      // needs to hear it. Blanking first forces the second announcement.
      region.textContent = ''
      clearTimeout(clearTimer)
      setTimeout(() => { region.textContent = message }, 50)
      clearTimer = setTimeout(() => { region.textContent = '' }, 5_000)
    },
  })
}

/*
 * Page titles (2.4.2). 28 of 29 routes fell through to globalStyle's
 * "Illini Market", so document.title — the first thing announced on every
 * navigation, and the label of every browser tab and history entry — was
 * identical everywhere.
 *
 * Driven here rather than through pages.json because that file is static and
 * this app ships in two languages; a title baked at build time would be wrong
 * for half the users. Routes whose title is data (a listing, a seller, the
 * legal document being viewed) are deliberately absent: a generic label would
 * be no more useful than the one they already have, and the real title is only
 * known to the page.
 */
const PAGE_TITLE_KEYS: Record<string, string> = {
  '/pages/index/index': 'nav.home',
  '/pages/plaza/index': 'plaza.title',
  '/pages/post/index': 'plaza.title',
  '/pages/publish/index': 'publish.title',
  '/pages/publish/edit': 'publish.editTitle',
  '/pages/messages/index': 'nav.messages',
  '/pages/chat/index': 'nav.messages',
  '/pages/profile/index': 'nav.profile',
  '/pages/profile/edit': 'editProfile.title',
  '/pages/history/index': 'profile.history',
  '/pages/my-items/index': 'profile.myItemsTitle',
  '/pages/following/index': 'nav.following',
  '/pages/saved-searches/index': 'savedSearch.title',
  '/pages/search/index': 'a11y.search',
  '/pages/settings/index': 'settings.title',
  '/pages/account-link/index': 'wechat.title',
  '/pages/blocked/index': 'settings.blockedUsers',
  '/pages/notifications/index': 'notif.title',
  '/pages/login/index': 'login.signIn',
  '/pages/reset-password/index': 'resetPw.title',
  '/pages/illini-verify/index': 'illini.title',
  '/pages/onboarding/index': 'onboarding.s1Title',
  '/pages/reconsent/index': 'reconsent.title',
  '/pages/profile-recovery/index': 'auth.profileUnavailableTitle',
  '/pages/admin/index': 'admin.title',
  '/pages/welcome/index': 'app.name',
}

function syncDocumentTitle() {
  if (typeof document === 'undefined') return
  /*
   * The hash, not getCurrentPages(). uni writes the title during page setup,
   * at which point getCurrentPages() can still report the page being left —
   * which titled the detail page "Profile" and the seller page "Settings".
   * The hash is already the destination by then.
   */
  let path = ''
  try {
    path = (window.location.hash || '').replace(/^#/, '').split('?')[0]
  } catch { /* non-browser */ }
  if (!path) path = '/' + currentPagePath().replace(/^\//, '')
  if (path === '/') path = '/pages/index/index'

  const name = t('app.name')
  const key = PAGE_TITLE_KEYS[path]
  // A route with no static title of its own must still be reset: hash
  // navigation does not reload the document, so without this it keeps
  // whatever the previous page set.
  const next = key ? (t(key) === name ? name : `${t(key)} · ${name}`) : name
  if (document.title !== next) document.title = next
}

function installDocumentTitleSync() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return
  const schedule = () => setTimeout(syncDocumentTitle, 0)

  /*
   * Watching <title> rather than the route. uni-app's own useDocumentTitle
   * writes the static pages.json title during every page render, so hooking
   * navigation means racing it — and hashchange does not fire at all on a
   * cold load, which left 17 routes still reading "Illini Market". Reacting to
   * its write instead is ordering-independent. syncDocumentTitle is a no-op
   * once the title already matches, so this settles after one correction.
   */
  const titleEl = document.querySelector('title')
  if (titleEl) new MutationObserver(schedule).observe(titleEl, { childList: true, characterData: true, subtree: true })
  window.addEventListener('hashchange', schedule)
  watch(lang, schedule)
  schedule()
}

/*
 * uni.previewImage on H5 mounts a second Vue app on a <div id="u-a-p"> appended
 * to <body>, outside the router's page tree, and nothing tears it down when the
 * route changes. Tapping a photo on the detail page and then pressing browser
 * Back left the user on Home with the full-screen preview still painted over
 * it — verified with elementFromPoint, which returned the preview's <img> at
 * the centre of the home page.
 *
 * Hooked on the history events rather than in each page's onHide because the
 * overlay is global (detail, plaza, post and admin all open it) and every route
 * leave rewrites the hash — uni.navigateTo, navigateBack, switchTab and
 * reLaunch included.
 *
 * fail keeps this in uni's callback mode; the promise form rejects whenever no
 * preview is open, which is every ordinary navigation.
 */
function installPreviewImageRouteGuard() {
  if (typeof window === 'undefined') return
  const close = () => {
    try { uni.closePreviewImage({ fail: () => {} }) } catch { /* no preview open */ }
  }
  window.addEventListener('popstate', close)
  window.addEventListener('hashchange', close)
  onAccountTransition(close)
}

// The native H5 input emits confirm on Enter keyup even when keydown belonged
// to IME candidate selection. Keep that key pair out of uni's submit handlers
// without preventing the browser's composition/default editing behavior.
function installImeConfirmationGuard() {
  const composing = new WeakSet<HTMLElement>()
  const candidateEnter = new WeakSet<HTMLElement>()
  const field = (event: Event) => {
    const target = event.target
    return target instanceof HTMLElement && target.matches('input, textarea')
      && target.closest('uni-input, uni-textarea') ? target : null
  }
  document.addEventListener('compositionstart', event => {
    const target = field(event)
    if (target) composing.add(target)
  }, true)
  document.addEventListener('compositionend', event => {
    const target = field(event)
    if (target) composing.delete(target)
  }, true)
  document.addEventListener('keydown', event => {
    const target = field(event)
    if (!target || event.key !== 'Enter') return
    if (composing.has(target) || event.isComposing || event.keyCode === 229) {
      candidateEnter.add(target)
      event.stopImmediatePropagation()
    } else candidateEnter.delete(target)
  }, true)
  document.addEventListener('keyup', event => {
    const target = field(event)
    if (!target || event.key !== 'Enter') return
    const selecting = candidateEnter.has(target) || composing.has(target)
      || event.isComposing || event.keyCode === 229
    candidateEnter.delete(target)
    if (selecting) event.stopImmediatePropagation()
  }, true)
  document.addEventListener('blur', event => {
    const target = field(event)
    if (target) { composing.delete(target); candidateEnter.delete(target) }
  }, true)
}

// uni.previewImage lives outside the app tree. Give its existing close
// control a name/focus, and make the obscured page inert until it closes.
function installPreviewImageKeyboardAccess() {
  let activeHost: HTMLElement | null = null
  let cleanup: (() => void) | null = null
  const sweep = () => {
    const host = document.getElementById('u-a-p')
    const surface = host?.firstElementChild as HTMLElement | null
    const open = !!surface && getComputedStyle(surface).display !== 'none'
    if (activeHost && (host !== activeHost || !open)) {
      cleanup?.(); cleanup = null; activeHost = null
    }
    if (!host || !surface || !open || activeHost === host) return
    // The framework renders its close control as the surface's last div.
    const close = surface.lastElementChild as HTMLElement | null
    if (!close || close.tagName !== 'DIV' || !close.querySelector('svg')) return
    activeHost = host
    const restoreTo = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const route = window.location.href
    // The mount host has no box; the fixed surface is the visible dialog.
    surface.setAttribute('role', 'dialog')
    surface.setAttribute('aria-modal', 'true')
    surface.setAttribute('aria-label', t('a11y.previewImage'))
    close.setAttribute('role', 'button')
    close.setAttribute('aria-label', t('a11y.close'))
    close.setAttribute('tabindex', '0')
    const backgrounds = new Map<HTMLElement, boolean>()
    for (const element of Array.from(document.body.children)) {
      if (element instanceof HTMLElement && element !== host) {
        backgrounds.set(element, element.inert)
        element.inert = true
      }
    }
    claimInitialFocus(host, close, () => host.isConnected && getComputedStyle(surface).display !== 'none')
    const keydown = (event: KeyboardEvent) => {
      if (event.key === 'Tab') {
        event.preventDefault(); event.stopPropagation(); close.focus()
      } else if (event.key === 'Escape') {
        event.preventDefault(); event.stopPropagation(); close.click()
      }
    }
    host.addEventListener('keydown', keydown)
    cleanup = () => {
      host.removeEventListener('keydown', keydown)
      surface.removeAttribute('role'); surface.removeAttribute('aria-modal'); surface.removeAttribute('aria-label')
      for (const [element, inert] of backgrounds) element.inert = inert
      if (route === window.location.href && restoreTo?.isConnected) restoreTo.focus({ preventScroll: true })
    }
  }
  new MutationObserver(sweep).observe(document.body, {
    childList: true, subtree: true, attributes: true, attributeFilter: ['style'],
  })
}

/*
 * uni-app's H5 router has no catch-all route: a hash matching nothing in
 * pages.json renders no page at all. A returning user (welcomed set, so the
 * first-run reLaunch to /welcome does not fire) got a white screen with no
 * text, no tab bar, no error and no way out — the landing spot for stale links
 * and hand-edited URLs.
 *
 * __uniRoutes is the compiled form of pages.json, so it cannot drift from it.
 * Home is registered as path '/' with alias '/pages/index/index', so both
 * fields are checked, the way uni's own getRouteOptions does. If the global is
 * missing we call every route known: a guess must never navigate the user off
 * a page that was about to render.
 *
 * Only '#/'-prefixed hashes are judged. A non-route fragment ('#error=…',
 * '#access_token=…') belongs to the auth-link handling above.
 */
function h5HashRouteIsUnknown(hash: string): boolean {
  if (!hash.startsWith('#/')) return false
  const routes = (window as any).__uniRoutes
  if (!Array.isArray(routes) || routes.length === 0) return false
  const path = hash.slice(1).split(/[?#]/, 1)[0] || '/'
  return !routes.some((route: any) => route?.path === path || route?.alias === path)
}

function rescueUnknownHashRoute() {
  if (typeof window === 'undefined') return
  if (!h5HashRouteIsUnknown(window.location.hash || '')) return
  uni.reLaunch({ url: '/pages/index/index' })
  setTimeout(() => uni.showToast({
    title: t('app.routeNotFound'),
    icon: 'none',
    duration: 2500,
  }), 300)
}

function installUnknownRouteFallback() {
  if (typeof window === 'undefined') return
  window.addEventListener('hashchange', rescueUnknownHashRoute)
}

/*
 * uni.showActionSheet is the app's contextual menu — 22 call sites, and the
 * only destination of every Shift+F10 handler in the app. uni-app renders it
 * as plain <div class="uni-actionsheet__cell"> with no role, no tabindex, and
 * no focus move, verified in a browser: the options cannot be reached by
 * keyboard at all and a screen reader is told nothing opened.
 *
 * Enhancing it here rather than replacing it: the sheet is created by the
 * framework, so there is no call site to fix, and the same 22 callers keep
 * working unchanged.
 */
const SHEET_HOST = 'uni-actionsheet'
// A menu with a title starts with an empty cell, uni's room for the title.
const SHEET_CELL = '.uni-actionsheet__cell:not(:empty)'
let actionSheetA11yInstalled = false
let sheetOpener: HTMLElement | null = null

/*
 * An enhancer runs the instant the framework toggles a surface open, which is
 * at least a frame before that surface is focusable: focus() there is a no-op
 * and leaves the user on <body>. This retried across a fixed ten frames, which
 * was enough on a desktop and not enough on a loaded CI runner — the surface
 * became focusable after the budget had already run out, and the keyboard
 * never entered the dialog. Retry to a wall-clock deadline instead, and stop
 * early if the surface closes or something else legitimately takes focus.
 */
function claimInitialFocus(host: HTMLElement, target: HTMLElement, isOpen: () => boolean) {
  const deadline = Date.now() + 2000
  const attempt = () => {
    if (!isOpen() || document.activeElement === target) return
    if (document.activeElement instanceof HTMLElement && host.contains(document.activeElement)) return
    target.focus()
    if (document.activeElement !== target && Date.now() < deadline) requestAnimationFrame(attempt)
  }
  requestAnimationFrame(attempt)
}

function focusedElement() {
  const active = document.activeElement
  return active instanceof HTMLElement && active !== document.body ? active : null
}

// Asked once a dialog or a menu has closed, not when it opens. What has focus by
// then keeps it: a reply box the menu led to, or what opened the menu that closed
// together with the dialog. The item of a menu that is still open takes focus
// back; the item of a closed one is gone, so what opened that menu takes it.
function giveFocusBack(host: HTMLElement, to: HTMLElement | null) {
  const active = focusedElement()
  if (active && !host.contains(active)) return
  const menu = to?.closest(SHEET_HOST)
  ;(menu && !menu.querySelector('.uni-actionsheet_toggle') ? sheetOpener : to)?.focus()
}

function sheetCells(host: HTMLElement) {
  return Array.from(host.querySelectorAll<HTMLElement>(SHEET_CELL))
}

let overlayLabelSeq = 0
// Names a dialog or menu by its own text, and drops the name when that is gone.
function nameBy(host: HTMLElement, attr: string, selector: string) {
  const node = host.querySelector<HTMLElement>(selector)
  if (!node) { host.removeAttribute(attr); return }
  if (!node.id) node.id = `uni-overlay-a11y-${++overlayLabelSeq}`
  if (host.getAttribute(attr) !== node.id) host.setAttribute(attr, node.id)
}

function exposeSheetCells(host: HTMLElement) {
  nameBy(host, 'aria-labelledby', '.uni-actionsheet__title')
  for (const cell of sheetCells(host)) {
    if (cell.getAttribute('role') === 'menuitem') continue
    cell.setAttribute('role', 'menuitem')
    cell.setAttribute('tabindex', '0')
  }
}

function enhanceActionSheet(host: HTMLElement, restoreTo: HTMLElement | null) {
  const first = sheetCells(host)[0]
  if (!first) return
  host.setAttribute('role', 'dialog')
  host.setAttribute('aria-modal', 'true')
  const menu = host.querySelector<HTMLElement>('.uni-actionsheet__menu')
  if (menu && !menu.getAttribute('role')) menu.setAttribute('role', 'menu')
  exposeSheetCells(host)
  const isOpen = () => host.isConnected && !!host.querySelector('.uni-actionsheet_toggle')
  claimInitialFocus(host, first, isOpen)

  const cancel = host.querySelector<HTMLElement>('.uni-actionsheet__action ' + SHEET_CELL)
  const onKeydown = (event: KeyboardEvent) => {
    // From 500 x 500 px on uni hides its Cancel.
    const cells = sheetCells(host).filter(cell => cell.getClientRects().length > 0)
    const index = cells.indexOf(document.activeElement as HTMLElement)
    if (event.key === 'Escape') {
      event.preventDefault()
      ;(cancel || host.querySelector<HTMLElement>('.uni-actionsheet__mask'))?.click()
      return
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      const step = event.key === 'ArrowDown' ? 1 : -1
      cells[(index + step + cells.length) % cells.length]?.focus()
      return
    }
    // The cells are plain <div>s: nothing else turns a key into their click.
    if (event.key === 'Enter' || event.key === ' ') {
      if (index < 0) return
      event.preventDefault()
      if (event.repeat) return
      cells[index].click()
      // "Report" is answered by a second menu, asking why, in these same cells:
      // hence no repeats above, and focus back to the top here.
      requestAnimationFrame(() => { if (isOpen()) sheetCells(host)[0]?.focus() })
      return
    }
    // A modal has to keep focus inside it; without this, Tab walks straight
    // out into the page still rendered behind the sheet.
    if (event.key === 'Tab') {
      event.preventDefault()
      const step = event.shiftKey ? -1 : 1
      cells[(index + step + cells.length) % cells.length]?.focus()
    }
  }
  host.addEventListener('keydown', onKeydown)

  const teardown = new MutationObserver(() => {
    if (isOpen()) return
    teardown.disconnect()
    host.removeEventListener('keydown', onKeydown)
    giveFocusBack(host, restoreTo)
  })
  teardown.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] })
}

function installActionSheetKeyboardAccess() {
  if (actionSheetA11yInstalled || typeof document === 'undefined') return
  actionSheetA11yInstalled = true

  // A tap on a menu item is not one click but several: uni adds a click to every item each time a
  // menu opens or closes. A second menu asked for by the first of them took over these same items at
  // once, so one tap on "Report" also answered the question why, and in the first menu of a visit a
  // reason further down than that menu was long answered nothing. A menu therefore opens a task
  // later, when the tap that asked for it is over.
  // uni also keeps the last title for every later menu that gives none.
  if (typeof uni.addInterceptor === 'function') {
    uni.addInterceptor('showActionSheet', {
      invoke(args: { title?: string }) {
        args.title ??= ''
        return new Promise(resolve => setTimeout(() => resolve(args)))
      },
    })
  }

  const enhanced = new WeakSet<HTMLElement>()
  const sweep = () => {
    document.querySelectorAll<HTMLElement>(SHEET_HOST).forEach((host) => {
      const open = !!host.querySelector('.uni-actionsheet_toggle')
      if (!open) { enhanced.delete(host); return }
      if (enhanced.has(host)) { exposeSheetCells(host); return }
      enhanced.add(host)
      const active = focusedElement()
      sheetOpener = active?.closest(SHEET_HOST) ? sheetOpener : active
      enhanceActionSheet(host, sheetOpener)
    })
  }
  new MutationObserver(sweep).observe(document.body, {
    childList: true, subtree: true, attributes: true, attributeFilter: ['class'],
  })
}

/*
 * Same framework gap as the action sheet above, on the surface that guards the
 * destructive actions: `uni.showModal` is what 48 call sites use to confirm
 * signing out, deleting an account, banning a user, discarding a draft.
 *
 * uni renders it as plain <div class="uni-modal__btn"> with no role and
 * tabindex -1, and moves focus nowhere. Verified in a browser: a keyboard user
 * cannot reach either button, and a screen reader is not told a dialog opened —
 * it hears nothing while the page behind it silently stops responding.
 *
 * The host element is reused rather than removed: uni toggles `display`, so
 * "open" is a computed-style question, not a presence one.
 */
const MODAL_HOST = 'uni-modal'
const MODAL_BTN = '.uni-modal__btn'
let modalA11yInstalled = false

// What was open when Enter, Escape or Space went down, and where it went down.
// Kept for each key: a second one can be pressed before the first is let go.
const keyPresses = new Map<string, {
  on: EventTarget | null
  dialog: boolean
  wheel: boolean
  answered: boolean
}>()

const modalButtons = (host: HTMLElement) => Array.from(host.querySelectorAll<HTMLElement>(MODAL_BTN))
const modalCancel = (host: HTMLElement) => host.querySelector<HTMLElement>('.uni-modal__btn_default')
const dialogOpen = () => Array.from(document.querySelectorAll<HTMLElement>(MODAL_HOST))
  .some(host => getComputedStyle(host).display !== 'none')

// On every sweep, not only when the dialog opens: uni can put another one in the
// place of an open one, and then its Cancel is new, and its title too.
// Returns how many buttons there are.
function exposeModal(host: HTMLElement) {
  nameBy(host, 'aria-labelledby', '.uni-modal__title')
  nameBy(host, 'aria-describedby', '.uni-modal__bd')
  const buttons = modalButtons(host)
  for (const button of buttons) {
    if (button.getAttribute('role') === 'button') continue
    button.setAttribute('role', 'button')
    button.setAttribute('tabindex', '0')
  }
  return buttons.length
}

function enhanceModal(host: HTMLElement, restoreTo: HTMLElement | null) {
  host.setAttribute('role', 'dialog')
  host.setAttribute('aria-modal', 'true')

  // An editable dialog starts in its field. Confirmations start on the least
  // destructive action, and a one-button modal has nothing safer.
  const textarea = host.querySelector<HTMLTextAreaElement>('.uni-modal__textarea')
  const stopTouchmove = (event: TouchEvent) => event.stopPropagation()
  if (textarea) {
    const title = host.getAttribute('aria-labelledby')
    if (title) textarea.setAttribute('aria-labelledby', title)
    textarea.maxLength = 500
    textarea.addEventListener('touchmove', stopTouchmove)
  }
  const initial = textarea || host.querySelector<HTMLElement>('input') || modalCancel(host) || modalButtons(host)[0]
  claimInitialFocus(host, initial, () => host.isConnected && getComputedStyle(host).display !== 'none')

  const onKeydown = (event: KeyboardEvent) => {
    if (event.isComposing || event.keyCode === 229) return
    const buttons = modalButtons(host)
    const cancel = modalCancel(host)
    const index = buttons.indexOf(document.activeElement as HTMLElement)
    // Escape declines. With no cancel button there is nothing to decline to,
    // and synthesising a click on the primary would report a confirmation the
    // user never gave, so nothing is clicked there: uni closes the dialog as
    // cancelled when the key is released.
    if (event.key === 'Escape') {
      event.preventDefault()
      if (!cancel || event.repeat) return
      const press = keyPresses.get(event.key)
      if (press) press.answered = true
      cancel.click()
      return
    }
    if (event.key === 'Enter' || event.key === ' ') {
      if (index < 0) return
      event.preventDefault()
      // The next dialog comes up on these same buttons ("Change Password", then
      // why it failed), and a key still held must not answer that one too.
      if (event.repeat) return
      buttons[index].click()
      return
    }
    if (event.key === 'Tab') {
      event.preventDefault()
      const controls = textarea?.isConnected ? [textarea, ...buttons] : buttons
      const focusedIndex = controls.indexOf(document.activeElement as HTMLElement)
      const step = event.shiftKey ? -1 : 1
      const from = focusedIndex < 0 ? (step > 0 ? -1 : 0) : focusedIndex
      controls[(from + step + controls.length) % controls.length]?.focus()
    }
  }
  host.addEventListener('keydown', onKeydown)

  const teardown = new MutationObserver(() => {
    if (host.isConnected && getComputedStyle(host).display !== 'none') return
    teardown.disconnect()
    host.removeEventListener('keydown', onKeydown)
    textarea?.removeEventListener('touchmove', stopTouchmove)
    host.removeAttribute('aria-modal')
    giveFocusBack(host, restoreTo)
  })
  teardown.observe(document.body, {
    childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style'],
  })
}

function installModalKeyboardAccess() {
  if (modalA11yInstalled || typeof document === 'undefined') return
  modalA11yInstalled = true

  // The open dialog, and what it said.
  const enhanced = new WeakMap<HTMLElement, string>()
  const sweep = () => {
    document.querySelectorAll<HTMLElement>(MODAL_HOST).forEach((host) => {
      if (getComputedStyle(host).display === 'none') { enhanced.delete(host); return }
      const before = enhanced.get(host)
      const now = `${exposeModal(host)} ${host.textContent}`
      enhanced.set(host, now)
      if (before === undefined) enhanceModal(host, focusedElement())
      // Another question in the same element: focus may still be on the button that agreed to the last one.
      else if (before !== now) (modalCancel(host) || modalButtons(host)[0])?.focus()
    })
  }
  new MutationObserver(sweep).observe(document.body, {
    childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style'],
  })
}

/*
 * uni answers its own dialog and wheel picker when Enter or Escape is
 * released, from a listener on document. The press that opens one is released
 * a moment later, and that release was taken as the answer: "Delete account"
 * reached with the keyboard ran before its question could be read, Escape in
 * the composer dropped the draft without asking, and a time wheel closed at
 * once on the current time.
 *
 * So a release counts only for what was open when that key went down. Enter in
 * a dialog never does: enhanceModal has given it to the focused button on the
 * way down, and uni's own Enter means OK whatever is focused. Nor does an
 * Escape that has clicked Cancel: it would go on to the menu or wheel under the
 * dialog, or to the question that came next. The root element is reached before
 * document, so this runs first no matter when uni adds its listeners.
 */
function installKeyReleaseGuard() {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  const wheelOpen = () => Array.from(document.querySelectorAll<HTMLElement>('.uni-picker-toggle'))
    .some(wheel => wheel.getClientRects().length > 0)
  root.addEventListener('keydown', (event) => {
    if (event.isComposing || event.keyCode === 229) return
    if (event.key !== 'Enter' && event.key !== 'Escape' && event.key !== ' ') return
    if (!event.repeat) {
      keyPresses.set(event.key, { on: event.target, dialog: dialogOpen(), wheel: wheelOpen(), answered: false })
    }
    const press = keyPresses.get(event.key)
    // A repeat acts where the press began, not wherever focus has gone since.
    // An open wheel has the key to itself: the control that opened it and the
    // panel around that still have focus, and would act on it too.
    if ((event.repeat && event.target !== press?.on) || (press?.wheel && !press.dialog)) {
      event.preventDefault()
      event.stopPropagation()
    }
  }, true)
  root.addEventListener('keyup', (event) => {
    const press = keyPresses.get(event.key)
    keyPresses.delete(event.key)
    if (event.key !== 'Enter' && event.key !== 'Escape') return
    const heard = press?.dialog
      ? event.key === 'Escape' && !press.answered
      : !dialogOpen() && (press?.wheel || !wheelOpen())
    if (!heard) event.stopPropagation()
  })
}

function installRoleButtonKeyboardAccess() {
  if (roleButtonA11yInstalled || typeof document === 'undefined') return
  roleButtonA11yInstalled = true

  scanRoleButtons(document)
  scanUniFormControlNames(document)
  const observer = new MutationObserver((records) => {
    for (const record of records) {
      if (record.type === 'attributes') {
        const target = record.target as HTMLElement
        syncRoleButtonFocusability(target)
        const formHost = target.matches(UNI_FORM_CONTROL_SELECTOR)
          ? target
          : target.closest<HTMLElement>(UNI_FORM_CONTROL_SELECTOR)
        if (formHost) syncUniFormControlName(formHost)
        continue
      }
      const mutationTarget = record.target
      if (mutationTarget instanceof HTMLElement) {
        const formHost = mutationTarget.matches(UNI_FORM_CONTROL_SELECTOR)
          ? mutationTarget
          : mutationTarget.closest<HTMLElement>(UNI_FORM_CONTROL_SELECTOR)
        if (formHost) syncUniFormControlName(formHost)
      }
      record.addedNodes.forEach((node) => {
        if (node instanceof HTMLElement) {
          scanRoleButtons(node)
          scanUniFormControlNames(node)
        }
      })
    }
  })
  observer.observe(document.documentElement, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: [
      'role',
      'disabled',
      'aria-disabled',
      'data-disabled',
      'class',
      'tabindex',
      'aria-label',
      'aria-labelledby',
      'aria-describedby',
      'aria-invalid',
    ],
  })

  /*
   * The observer above batches its records, so a control can take focus in the
   * same frame it was rendered — before its name has been mirrored from the
   * <uni-input> wrapper onto the inner native control. A screen reader reads
   * the name at exactly that moment, and gets nothing. Reproduced on the admin
   * gate, whose input carries :aria-label in the source and still arrived
   * nameless when Tab reached it first.
   *
   * Capture phase, so the name is in place before any focus handler or
   * assistive technology can read it.
   */
  document.addEventListener('focusin', (event) => {
    if (event.target instanceof HTMLElement) scanUniFormControlNames(event.target)
  }, true)

  // Event delegation keeps dynamically-rendered uni-view nodes keyboard
  // operable without one listener per component. Native controls retain their
  // browser behaviour and disabled role buttons are inert.
  document.addEventListener('keydown', (event) => {
    if (event.defaultPrevented || event.repeat) return
    if (event.key !== 'Enter' && event.key !== ' ' && event.key !== 'Spacebar') return
    const origin = event.target
    if (!(origin instanceof HTMLElement) || origin.isContentEditable) return
    // Never synthesize a click for an event originating inside a native
    // interactive descendant. In particular, Space on <video controls> must
    // remain play/pause instead of bubbling to a role=button message row.
    if (origin.closest(NATIVE_KEYBOARD_INTERACTIVE_SELECTOR)) return
    const button = origin.closest<HTMLElement>('[role="button"]')
    if (!button || roleButtonDisabled(button)) return
    if (event.key !== 'Enter') event.preventDefault()
    // uni-picker uses an invisible native date/time input on desktop. Clicking
    // its visible child opens only uni's empty custom shell. A keyboard action
    // must reach the browser picker while the user-activation token is live.
    const pickerInput = button.closest('uni-picker')?.querySelector<HTMLInputElement>('input[type="date"], input[type="time"]')
    if (pickerInput && !pickerInput.disabled && typeof pickerInput.showPicker === 'function') {
      try { pickerInput.showPicker(); return } catch { /* use uni's fallback */ }
    }
    button.click()
  })
}
// #endif

onLaunch((launchOptions) => {
  // #ifdef H5
  startAcquisition()
  // #endif
  // Read the address this visit starts on before anything below can leave it:
  // it decides whether a first visit stays where it is. H5 hash routing is
  // authoritative when present.
  let launchHash = ''
  // #ifdef H5
  try { launchHash = typeof window !== 'undefined' ? window.location.hash : '' } catch {}
  // #endif
  const welcomeReturnRoute = welcomeRouteFromLaunch(launchOptions, launchHash)
  const canonicalWelcomeReturn = canonicalReturnRoute(welcomeReturnRoute)
  const launchRoutePath = (() => {
    const hashPath = launchHash.startsWith('#/')
      ? launchHash.slice(1).split(/[?#]/, 1)[0]
      : ''
    const optionPath = typeof launchOptions?.path === 'string'
      ? `/${launchOptions.path.replace(/^\//, '')}`
      : ''
    return hashPath || optionPath
  })()
  const welcomeRoutingExempt = new Set([
    // Public account-deletion guides link here. A first-time browser visitor
    // must reach Settings (and its sign-in action), not lose it to onboarding.
    '/pages/settings/index',
    '/pages/account-link/index',
    '/pages/legal/index',
    '/pages/reset-password/index',
    '/pages/profile-recovery/index',
    '/pages/suspended/index',
    '/pages/reconsent/index',
    '/pages/login/index',
    '/pages/welcome/index',
    // The button of a meetup mail opens the inbox, which asks a signed-out
    // reader to sign in there.
    '/pages/messages/index',
    // The mail about a new report opens the console, which asks for its own key.
    '/pages/admin/index',
  ]).has(launchRoutePath)
  // #ifdef H5
  installRoleButtonKeyboardAccess()
  installImeConfirmationGuard()
  installToastAnnouncer()
  installActionSheetKeyboardAccess()
  installModalKeyboardAccess()
  installKeyReleaseGuard()
  installDocumentTitleSync()
  installPreviewImageRouteGuard()
  installPreviewImageKeyboardAccess()
  installUnknownRouteFallback()
  // #endif
  /*
   * SYNCHRONOUS hash-PKCE-code rescue — must run BEFORE the setTimeout
   * below kicks off useSupabase() / createClient(). Once supabase-js
   * initializes, its detectSessionInUrl pipeline can choose to
   * history.replaceState the URL even when it didn't find anything to
   * exchange — wiping our hash code with it. Doing the extraction here,
   * synchronously in onLaunch's first tick, guarantees the code is
   * stashed and the URL cleaned before any of that runs.
   *
   * Wrapped in try/catch so a hash-parse oddity can never block the rest
   * of app boot — worst case we lose this one recovery attempt and the
   * existing /error= handling shows the user a friendly "link expired"
   * message in the .error block.
   */
  try {
    extractAuthCodeFromUrl()
  } catch {
    console.warn('[auth] Recovery URL parsing failed')
  }

  /*
   * OAuth-callback overlay raise.
   *
   * Reads the flag set inside extractAuthCodeFromUrl's OAuth-callback
   * branch (search-side ?code= with non-recovery hash). When raised,
   * the user sees a blocking native loading modal instead of the
   * home/welcome page rendering in logged-out state during the
   * ~1.5–4.5s PKCE-exchange + fetchProfile resolution window. The
   * watcher on currentUser (script-setup top) hides the modal as
   * soon as the profile lands; the 8s setTimeout below is the
   * silent-failure safety belt — if PKCE exchange or fetchProfile
   * fails for any reason (network, RLS), the modal still dismisses
   * so the user isn't trapped.
   *
   * mp-weixin never enters this branch: extractAuthCodeFromUrl is
   * `#ifdef H5`-guarded and never sets the flag; the typeof-window
   * guard short-circuits regardless. Cost on mp-weixin = one boolean
   * check per cold start.
   */
  if (typeof window !== 'undefined' && (window as any).__oauthInFlight) {
    oauthCallbackInFlight.value = true
    try {
      uni.showLoading({ title: t('login.signingIn'), mask: true })
    } catch {
      console.warn('[auth] Sign-in loading indicator failed')
    }
    setTimeout(() => {
      if (oauthCallbackInFlight.value) {
        oauthCallbackInFlight.value = false
        try { uni.hideLoading() } catch {}
      }
    }, 8000)
  }

  /*
   * Global error handlers — register FIRST and synchronously, so any
   * subsequent rejection in the deferred-init block is captured rather
   * than vanishing into the WeChat service-thread void.
   *
   * onError fires for synchronous JS exceptions in any page lifecycle;
   * onUnhandledRejection fires for promise rejections without a .catch.
   * Both surface in the WeChat DevTools Console panel, which is the
   * only debugging surface we have once the app reaches a real device.
   */
  uni.onError?.((err: any) => {
    captureException(err, { tags: { source: 'uni.onError' }, level: 'error' })
  })
  uni.onUnhandledRejection?.((e: any) => {
    const reason = e?.reason || e
    captureException(reason, { tags: { source: 'uni.onUnhandledRejection' }, level: 'error' })
  })

  /*
   * Stale-chunk auto-recovery (H5 only).
   *
   * After a Vercel deploy the user's open tab still references the
   * previous bundle's content-hashed filenames. The next lazy import
   * (uni-app generates one per page route) or <link rel="modulepreload">
   * fetches a path that no longer exists and rejects with one of:
   *   "Failed to fetch dynamically imported module"
   *   "Importing a module script failed."
   *   "Unable to preload CSS for /assets/index-*.css"
   *
   * Refreshing can recover these failures — the new index.html has
   * fresh hashes. Auto-reload turns the rejection into a brief
   * "App updated, refreshing…" toast and a window.location.reload()
   * so users don't see a broken nav. Preserve the rejected import: cancelling
   * Vite's event makes its wrapper resolve undefined, which uni-app's generated
   * route loader then dereferences as a module. Only suppress a truly unhandled
   * rejection after scheduling recovery; Vue must receive the original async
   * route failure rather than a misleading secondary TypeError.
   */
  // #ifdef H5
  if (typeof window !== 'undefined') {
    let chunkReloadScheduled = false
    const recoverChunk = (reason: any): boolean => {
      const msg = String(reason?.message || reason || '')
      if (!/Failed to fetch dynamically imported module|Importing a module script failed|Unable to preload CSS/i.test(msg)) return false
      if (chunkReloadScheduled) return true
      if (!navigator.onLine) return false
      // A missing chunk can also mean an outage. Persist the guard across the
      // reload so a second failure leaves the error visible instead of looping.
      try {
        const now = Date.now()
        const previous = Number(sessionStorage.getItem('caaci:chunk-reload-at') || 0)
        if (previous > 0 && now - previous < 30_000) return false
        sessionStorage.setItem('caaci:chunk-reload-at', String(now))
      } catch { return false }
      chunkReloadScheduled = true
      try { uni.showToast({ title: t('app.deployRefreshing'), icon: 'none', duration: 1200 }) } catch {}
      // Normal pagehide checkpoints preserve the active publish/chat drafts.
      setTimeout(() => { try { window.location.reload() } catch {} }, 500)
      return true
    }
    // Vue catches async route failures, so they need not become unhandled
    // rejections. Vite emits this event before handing the failure to Vue.
    // Whoever gets on without the file marks the failure right after that
    // (search/load.ts), so look at it a moment later.
    window.addEventListener('vite:preloadError', (e) => {
      const { payload } = e as Event & { payload?: { survived?: boolean } }
      setTimeout(() => { if (!payload?.survived) recoverChunk(payload) })
    })
    window.addEventListener('unhandledrejection', (e) => {
      if (recoverChunk(e.reason)) e.preventDefault()
    })

    /*
     * Proactive "new version available" check. This app has NO service worker,
     * so an open tab keeps running the bundle it booted with after a deploy —
     * users (and device QA) end up testing a stale build and report fixes as
     * "not done". On returning to the foreground we re-fetch index.html
     * (no-store) and compare the live entry-bundle hash to the one this tab
     * booted with; a mismatch means a deploy landed → offer a one-tap refresh.
     * Prompt at most once per distinct deployed hash so it never nags.
     */
    if (typeof document !== 'undefined') {
      const entryHash = (): string | null => {
        const s = document.querySelector('script[type="module"][src*="/assets/index-"]') as HTMLScriptElement | null
        const m = s?.src.match(/index-([\w-]+)\.js/)
        return m ? m[1] : null
      }
      const bootHash = entryHash()
      let answeredHash: string | null = null
      const checkVersion = async () => {
        if (!bootHash) return
        try {
          const response = await platformFetch(`/?_v=${Date.now()}`, { cache: 'no-store' })
          if (!response.ok) return
          const html = await readBoundedText(response, {
            maxBytes: 1024 * 1024,
            timeoutMs: 10_000,
          })
          const m = html.match(/\/assets\/index-([\w-]+)\.js/)
          const live = m ? m[1] : null
          // A question already on the screen would be replaced by this one, and whoever asked it
          // would wait for an answer for ever. The next return to the tab asks again.
          if (live && live !== bootHash && live !== answeredHash && !dialogOpen()) {
            uni.showModal({
              title: t('app.updateTitle'),
              content: t('app.updateAvailable'),
              confirmText: t('app.updateNow'),
              cancelText: t('app.updateLater'),
              // Only an answer counts: a question that takes the notice's place leaves it without one.
              success: (res) => {
                answeredHash = live
                if (res.confirm) { try { window.location.reload() } catch {} }
              },
            })
          }
        } catch {}
      }
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') checkVersion()
      })
      setTimeout(checkVersion, 45000)
    }
  }
  // #endif

  stopNetworkNotice?.()
  const notifyOffline = () => uni.showToast({ title: t('error.noNetwork'), icon: 'none', duration: 3000 })
  // Browser NetworkInformation is optional and Safari does not implement it.
  // uni.onNetworkStatusChange assumes its change API exists on partial shims.
  // The standard window event works without that experimental interface.
  // #ifdef H5
  window.addEventListener('offline', notifyOffline)
  stopNetworkNotice = () => window.removeEventListener('offline', notifyOffline)
  // #endif
  // #ifndef H5
  const handleNetwork = (res: { isConnected: boolean }) => { if (!res.isConnected) notifyOffline() }
  uni.onNetworkStatusChange?.(handleNetwork)
  stopNetworkNotice = () => uni.offNetworkStatusChange?.(handleNetwork)
  // #endif

  /*
   * Defer the heavy startup work (Supabase getSession round-trip, auth
   * subscription wire-up, and the first-launch reLaunch to /welcome)
   * to a 0-ms setTimeout so it runs AFTER the WeChat service thread
   * finishes its initial setData→view-thread handshake.
   *
   * Symptom this fixes: WeChat DevTools threw
   *   `Error: timeout at WAServiceMainContext.js?t=wechat&v=3.15.x:1`
   * with launch time stretching from ~1 s to 5 s+ and the first page
   * never painting (blank screen, no tabBar text). Two contributors:
   *
   *   1. WeChat 3.15.x base-library regression — confirmed by dcloud
   *      community + WeChat staff ("问题已知正在修复"). The runtime
   *      stricter-times the initial service-thread tick.
   *   2. Our own `init()` did `await supabase.auth.getSession()`
   *      synchronously inside onLaunch, blocking that tick with a
   *      network round-trip. Combined with `uni.reLaunch` firing in
   *      the same tick, the framework couldn't complete its initial
   *      setData before the timeout cutoff.
   *
   * setTimeout 0 yields the macrotask queue, lets the WeChat runtime
   * do its handshake, then runs init/reLaunch in the next loop. The
   * try/catch is the last line of defense — anything that throws here
   * gets logged to console instead of silently killing the boot.
   */
  setTimeout(() => {
    installGateNavigationInterceptors()
    try {
      void init().catch((err) => {
        captureException(err, { tags: { source: 'onLaunch.init' }, level: 'error' })
      })
    } catch (err) {
      captureException(err, { tags: { source: 'onLaunch.init' }, level: 'error' })
    }
    try {
      const routedToReset = detectAuthRecoveryAndRoute()
      if (!routedToReset && !welcomeRoutingExempt && !oauthCallbackInFlight.value && !uni.getStorageSync('welcomed')) {
        if (canonicalWelcomeReturn) {
          // A shared link opens what it points to. That page is this visitor's
          // introduction, so the welcome pages count as seen; the page stays
          // open even if that cannot be stored.
          try { uni.setStorageSync('welcomed', '1') } catch {}
        } else {
          const invalidReturn = !!launchRoutePath
            && launchRoutePath !== '/'
            && launchRoutePath !== '/pages/index/index'
          uni.reLaunch({
            url: `/pages/welcome/index${invalidReturn ? '?invalidReturn=1' : ''}`,
          })
        }
      } else if (!routedToReset) {
        // #ifdef H5
        // Cold load on an unknown hash: hashchange never fires for it, so the
        // listener above cannot see it. Runs after the welcome branch so a
        // first-run user still gets /welcome rather than a bare home redirect.
        rescueUnknownHashRoute()
        // #endif
      }
    } catch (err) {
      captureException(err, { tags: { source: 'onLaunch.welcomeRouting' }, level: 'error' })
    }

    /*
     * Hide WeChat's native bottom tabBar on mp-weixin. The pages.json
     * tabBar config is kept (uni.switchTab needs it for routing), but
     * we render our own CustomTabBar.vue inside each tab page, so the
     * native bar is a duplicate that overlaps. uni.hideTabBar persists
     * for the app lifecycle in mp-weixin — onLaunch is enough; we
     * don't need per-page onShow calls. H5 has its own #ifdef-guarded
     * `uni-tabbar { display: none }` rule in the global style above.
     */
    // #ifdef MP-WEIXIN
    try {
      // Cold starts can land on a non-tab page (welcome, detail, recovery).
      // WeChat reports that case asynchronously, so a synchronous try/catch
      // cannot consume it. Keep the launch call idempotent and explicitly
      // absorb the expected non-TabBar failure; CustomTabBar retries from an
      // actual tab page once one mounts.
      uni.hideTabBar({ animation: false, fail: () => {} })
    } catch {
      console.warn('[onLaunch] hideTabBar failed')
    }
    // #endif
  }, 0)
})
</script>

<style>
/*
 * ============================================================
 * Illini Market · 米白书院 (Ivory Academy) type + color system.
 *
 * The Fraunces brand face loads on H5 only from a bundled WOFF2. WeChat /
 * Alipay / Baidu mini-program builds and all Chinese glyphs use the native
 * system families, keeping dynamic marketplace text out of the font payload.
 *
 * Stack philosophy:
 *   · Display + prices + brand word-marks → Fraunces Variable (Latin) +
 *     the platform's Songti/serif family for Chinese.
 *   · UI body + meta + chips → platform sans families (PingFang SC /
 *     Microsoft YaHei / native Noto CJK) for small-screen clarity.
 *   · display=swap so we never block LCP behind webfonts; a system
 *     fallback renders immediately and swaps once Fraunces loads.
 * ============================================================ */
/*
 * Google Fonts @import removed — the brand webfont is self-hosted via the
 * @fontsource package imported in <script setup> above. Vite inlines the
 * @font-face declarations + WOFF2 assets onto our own
 * origin so there's no fonts.googleapis.com round-trip before first
 * paint, and the CSP no longer has to whitelist Google Fonts CDNs.
 */

page,
.page {
  /*
   * Body defaults + design tokens, scoped to BOTH the bare `page`
   * pseudo-element AND to any <view class="page"> root used across
   * the app. uni-app's mp-weixin compiler auto-injects its own
   * `page { --status-bar-height, ... }` rule AFTER our app.wxss,
   * which on some WXSS runtimes wipes out the preceding `page { ... }`
   * rule entirely (cascade-of-last-rule behaviour). Duplicating onto
   * .page gives us a second anchor that the framework never targets —
   * even if WXSS keeps only the framework's `page` rule, the class
   * rule on the root <view class="page"> still carries tokens and
   * inherits them to descendants. H5 is unaffected — :root{}
   * below still owns document-level tokens there.
   *
   * letter-spacing 0.02em + line-height 1.6 + warm-charcoal color
   * is the "anti-plastic" body stack per the refinement pass; tight
   * 0 letter-spacing + 1.4 line-height was the single biggest source
   * of the cram-scanned feel on CJK screens.
   */
  --text-primary:   #2A2A2E;
  --text-secondary: #57524B;
  --text-tertiary:  #6B6557;
  --text-muted:     #6B6459;
  --text-faint:     #B6AE9F;
  --text-subtle:    #6B6459;
  --text-disabled:  #C0BCB2;
  --ink:         #2A2A2E;
  --ink-soft:    #57524B;
  --ink-quiet:   #6B6459;
  --ink-faint:   #B6AE9F;
  --ink-inverse: #F5F0E6;
  --ink-disabled: #C0BCB2;
  --bg-page:    #F7F4EE;
  --bg-elev-1:  #FFFFFF;
  --bg-elev-2:  #F1ECE2;
  --bg-subtle:  #F1ECE2;
  --bg-inset:   #E9E2D4;
  --canvas:        #F7F4EE;
  --surface:       #FFFFFF;
  --surface-alt:   #F1ECE2;
  --parchment:     #F1ECE2;
  --frame:         #E9E2D4;
  --surface-rgb: 255, 255, 255;
  --canvas-rgb:  247, 244, 238;
  --paper:      #FFFFFF;
  --paper-2:    #F1ECE2;
  --paper-3:    #E9E2D4;
  --line-hair:  rgba(42, 42, 46, 0.06);
  --line-soft:  rgba(42, 42, 46, 0.10);
  --line-bold:  rgba(42, 42, 46, 0.16);
  --border:        #ECE5DA;
  --border-strong: #DBD2C2;
  --border-hair:   rgba(42, 42, 46, 0.05);
  --border-warm:   #ECE5DA;
  --brand:          #B9452C;
  --brand-deep:     #A23A22;
  --brand-soft:     #F5D9CE;
  --brand-ghost:    #FBEAE2;
  --brand-on-soft:  #A23A22;
  --campus-blue:      #13294B;
  --campus-blue-on-soft: var(--campus-blue);
  --campus-blue-soft: #E5EAF2;
  --campus-blue-deep: #0A1A33;
  --campus-blue-surface: #13294B;
  --campus-orange:    #FF5F05;
  --campus-orange-deep: #B33D00;
  --campus-orange-surface: #B33D00;
  --campus-orange-soft: #FFF1E6;
  --accent-primary:      var(--brand);
  --accent-primary-soft: var(--brand-soft);
  --accent-primary-deep: var(--brand-deep);
  --accent-action:       var(--brand);
  --accent-ink:          #2A2A2E;
  --accent-good:         var(--success);
  --accent-warn:         var(--warning);
  --accent-danger:       var(--danger);
  --success:      #567345;
  --success-soft: #E4EADA;
  --success-text: #3F5A31;
  --warning:      #D4923C;
  --warning-text: #8A5A13;
  --warning-surface: #8A5A13;
  --warning-soft: #F5E4CB;
  --danger:       #B53333;
  --danger-soft:  #F0D4D4;
  --board-campus-life:     #4F6A8A;
  --board-settling-market: #5E7343;
  --board-alumni-career:   #7A5A8C;
  --board-events-social:   #93591C;
  --board-local-deals:     #3D756D;
  --board-market:          #7A6A55;
  --radius-xs:    4px;
  --radius-sm:    8px;
  --radius-md:   12px;
  --radius-lg:   18px;
  --radius-xl:   28px;
  --radius-pill: 999px;
  --space-1:  4px;
  --space-2:  8px;
  --space-3: 12px;
  --space-4: 16px;
  --space-5: 20px;
  --space-6: 24px;
  --space-7: 32px;
  --space-8: 48px;
  --font-weight-regular: 400;
  --font-weight-medium:  500;
  --font-weight-semi:    600;
  --font-weight-bold:    700;
  --font-serif: 'Fraunces Variable', 'Songti SC', 'STSong', 'SimSun', 'Noto Serif CJK SC', Georgia, 'Times New Roman', serif;
  --font-hei:   -apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', 'Noto Sans CJK SC', 'Helvetica Neue', sans-serif;
  --font-mono:  'JetBrains Mono', 'SF Mono', Menlo, ui-monospace, monospace;
  --font-sans:  var(--font-hei);
  --shadow-hair:  0 0 0 1px rgba(54, 40, 28, 0.07);
  --shadow-soft:  0 1px 2px rgba(54, 40, 28, 0.05), 0 4px 14px rgba(54, 40, 28, 0.07);
  --shadow-pop:   0 2px 6px rgba(54, 40, 28, 0.06), 0 14px 30px rgba(54, 40, 28, 0.10);
  --shadow-float: 0 1px 2px rgba(54, 40, 28, 0.08), 0 26px 58px -16px rgba(54, 40, 28, 0.20);
  --shadow-cta:   0 2px 4px rgba(185, 69, 44, 0.15), 0 12px 28px -8px rgba(185, 69, 44, 0.28);
  --shadow-brand: 0 2px 4px rgba(185, 69, 44, 0.15), 0 12px 28px -8px rgba(185, 69, 44, 0.28);
  --shadow-fab:   0 4px 14px rgba(185, 69, 44, 0.30);
  --dur-1: 120ms;
  --dur-2: 220ms;
  --dur-3: 360ms;
  --dur-4: 560ms;
  --dur-5: 900ms;
  --ease-std:   cubic-bezier(0.4, 0, 0.2, 1);
  --ease-in:    cubic-bezier(0, 0, 0.2, 1);
  --ease-out:   cubic-bezier(0.4, 0, 1, 1);
  --ease-warm:  cubic-bezier(0.2, 0.8, 0.2, 1);
  --ease-crisp: cubic-bezier(0.7, 0, 0.3, 1);

  --t-display: 40px;   --lh-display: 1.08;  --ls-display: -0.025em;
  --t-h1:      28px;   --lh-h1:      1.18;  --ls-h1:      -0.02em;
  --t-h2:      22px;   --lh-h2:      1.25;  --ls-h2:      -0.015em;
  --t-h3:      17px;   --lh-h3:      1.3;   --ls-h3:      -0.01em;
  --t-body:    15px;   --lh-body:    1.6;   --ls-body:    0.02em;
  --t-caption: 13px;   --lh-caption: 1.45;
  --t-meta:    12px;   --lh-meta:    1.4;
  --t-micro:   11px;   --lh-micro:   1.4;
  --t-tag:     10px;   --lh-tag:     1;
  --t-price-lg: 22px;
  --t-price-md: 17px;
  --t-price-sm: 14px;
  --ls-price:  -0.02em;

  /*
   * WeChat mp-weixin custom-navbar tokens — capsule button awareness.
   *
   * Every mp-weixin page (with navigationStyle: custom) has the
   * native capsule (minimize + close buttons) anchored top-right:
   *   · width:  87 px on iOS, 87 px on Android
   *   · height: 32 px on both
   *   · top:    statusBar + 4 px (iOS) / + 8 px (Android)
   *   · right:  7 px (iOS) / 10 px (Android)
   * Source: WeChat official navbar guidelines, verified against
   * uni.getMenuButtonBoundingClientRect() output. Values stay
   * remarkably stable across WeChat 2.x → 3.15.x.
   *
   * Net "WeChat reserved top area" = statusBar (--status-bar-height,
   * 25-44 px device-dependent) + 44 px capsule slot. Custom navbars
   * MUST be at least 44 px tall AND keep clickable elements out of
   * the right ~104 px (capsule width 87 + right gap 7 + visual breath
   * 10) or they get hidden under / collide with the capsule.
   *
   * Usage:
   *   .your-navbar {
   *     padding-top: var(--mp-status-bar);
   *     min-height: calc(var(--mp-status-bar) + var(--mp-navbar-height));
   *     padding-right: var(--mp-navbar-right-pad);
   *   }
   * H5 keeps env(safe-area-inset-top) for notch via the existing
   * fallback chain.
   */
  --mp-status-bar:        var(--status-bar-height, env(safe-area-inset-top, 0px));
  --mp-navbar-height:     44px;   /* capsule 32 + 12 padding */
  --mp-navbar-right-pad:  104px;  /* capsule 87 + 7 right + 10 breath */
  /* #ifdef MP-WEIXIN */
  /* uni injects a FIXED page{--status-bar-height:25px} literal into the
     compiled app.wxss (no runtime setter), so the chain above resolves to
     25px on EVERY device — real WeChat status bars run 44-59px on notched
     phones and headers underlap the clock. env(safe-area-inset-top) is
     live in the WeChat webview; max() keeps the 25px floor on rectangular
     screens where the inset reports 0. */
  --mp-status-bar:        max(env(safe-area-inset-top, 25px), 25px);
  /* #endif */

  background-color: var(--canvas);
  font-family:
    'PingFang SC', 'Hiragino Sans GB', 'Noto Sans SC',
    -apple-system, BlinkMacSystemFont, 'SF Pro Display', 'SF Pro Text',
    'Helvetica Neue', 'Microsoft YaHei', system-ui, sans-serif;
  font-size: 15px;
  line-height: 1.6;
  color: var(--ink);
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  letter-spacing: 0.02em;
  font-feature-settings: 'kern';
}

/* ============================================
   On H5 mobile, uni-app's internal uni-page-wrapper
   / uni-page-body elements scroll instead of letting
   the inner .page do it. That makes the page header
   scroll off screen. The .page-lock class takes the
   page out of normal flow entirely (fixed inset 0),
   so there is nothing above it that can scroll.
   Desktop (>=768px) opts out since those pages want
   to scroll normally with the desktop nav on top.
   ============================================ */
html, body, uni-app, uni-page, uni-page-wrapper, uni-page-body, #app {
  overscroll-behavior: none;
  /* Paint the document root so no region ever falls through to the
     browser-default canvas (black under a dark-mode browser). On desktop
     the translucent fixed sidebar and short/centered pages would otherwise
     expose an unpainted band. --canvas is defined on :root and flips per
     theme ([data-theme=dark] + @media dark), so it resolves correctly here. */
  background: var(--canvas);
  min-height: 100%;
}

/*
 * .page-lock was originally introduced to fix an H5-only quirk:
 * uni-app's uni-page-wrapper / uni-page-body wrap the page and
 * scroll independently, which on mobile web let the page header
 * scroll off-screen. Taking .page out of flow (position: fixed
 * inset 0) forces the viewport to own the scroll.
 *
 * On mp-weixin the WeChat runtime owns page scrolling natively
 * — there is no uni-page-wrapper equivalent and `position: fixed`
 * on the whole page root fights the compositor, empirically
 * making descendant <text> nodes invisible during first paint.
 * H5-only via #ifdef so mp renders normally.
 */
/* #ifdef H5 */
@media (max-width: 767px) {
  .page-lock {
    position: fixed !important;
    top: 0; left: 0; right: 0; bottom: 0;
    max-width: none !important;
    margin: 0 !important;
    z-index: 1;
  }
}
/* #endif */

uni-tabbar, .uni-tabbar, .uni-tabbar-bottom {
  display: none !important;
}

/* ============================================
   Global scrollbar suppression for all uni-app
   <scroll-view> elements on H5. uni-app compiles
   scroll-view to a wrapper containing an inner
   <div class="uni-scroll-view"> which is the actual
   scroller. Page-level scoped styles can't reach that
   div, so we hide it globally here. This is stronger
   than per-component :show-scrollbar="false". Pages
   can still opt into visible scrollbars by overriding
   this on a specific class if needed.
   ============================================ */
uni-scroll-view ::-webkit-scrollbar,
.uni-scroll-view::-webkit-scrollbar {
  width: 0 !important;
  height: 0 !important;
  display: none !important;
  background: transparent !important;
}
uni-scroll-view, .uni-scroll-view {
  scrollbar-width: none !important;
  -ms-overflow-style: none !important;
}

view, text, input, button, textarea { box-sizing: border-box; }

/*
 * mp-weixin text color safety net.
 *
 * WeChat's `<text>` element is a native component, not a plain inline
 * box. CSS `color` and CSS custom properties set on `page` / `.page`
 * are NOT reliably inherited to `<text>` descendants on WXSS runtimes
 * (observed on base library 3.15.0 + uni-app Vue 3 SFC output). Result:
 * all bare `<text>{{ t('...') }}</text>` nodes rendered at #000 against
 * our intended ink, or worse — if the layout ancestor sets a dark
 * background, rendered transparent-on-dark.
 *
 * Hard-code the literal hex instead of `var(--ink)` so this works even
 * when custom properties fail to cascade (the failure mode we actually
 * hit: `page, .page { --ink: ... }` rule getting partially dropped by
 * the runtime after uni-app's own `page { --status-bar-height: ... }`
 * injection). Class-level `color: var(--ink)` rules on specific text
 * elements still win over this on cascade — they layer on top and
 * re-resolve when the var IS available. This is just the floor.
 *
 * H5 is unaffected — browsers inherit color from <html> / <body> /
 * .page just fine, and the hex matches --ink so no visual divergence.
 */
/*
 * The colour half of this floor is mp-only. On H5 it was actively harmful:
 * inheritance loses to ANY matching rule regardless of specificity, so
 * `text { color: … }` overrode the colour set on every coloured container.
 * A bare `<text>` inside a brand-filled button — "Chat with Seller",
 * "Follow", the my-items tab — rendered #2A2A2E on terracotta (2.69:1) in
 * light and cream on terracotta (2.36:1) in dark, no matter what the button
 * asked for. H5 has `.page { color: var(--ink) }` to inherit from, which is
 * both correct for ordinary text and correct inside a coloured parent.
 * The font stack stays global; only the colour is gated.
 */
text {
  font-family: 'PingFang SC', 'Hiragino Sans GB', 'Noto Sans SC',
    -apple-system, BlinkMacSystemFont, 'Helvetica Neue',
    'Microsoft YaHei', system-ui, sans-serif;
}

/* #ifndef H5 */
text {
  color: #2A2A2E;
}
/* #endif */

input, textarea {
  font-family: inherit;
  letter-spacing: inherit;
}

button:focus-visible,
.focusable:focus-visible {
  outline: 2px solid var(--brand) !important;
  outline-offset: 2px;
  border-radius: 4px;
}

/* #ifdef H5 */
/* uni hangs its toast, dialog, menu and wheel on body, outside every page. */
body {
  font-family: var(--font-sans);
}

/* Keep touch inputs readable without restricting the user's page zoom.
   Target uni's inner controls; bare input selectors are rewritten in H5.
   Preserve larger title/description styles through the inherited 1em. */
@media (hover: none) and (pointer: coarse) {
  .uni-input-input,
  .uni-textarea-textarea {
    font-size: max(16px, 1em);
  }
}

/* The runtime shim makes every custom role=button keyboard-focusable. Give
   those auto-added tab stops the same visible focus affordance as native
   controls. Keep attribute selectors out of WXSS, where one unsupported
   selector can invalidate the complete rule. */
[role="button"]:focus-visible,
uni-button:focus-visible {
  outline: 2px solid var(--brand) !important;
  outline-offset: 2px;
  border-radius: 4px;
}

/* Text fields already expose their caret and editable surface. Do not draw
   a second frame inside uni's native input or around the compound field.
   Keyboard focus on buttons/links remains visible through the rules above. */
input:focus-visible,
textarea:focus-visible,
.uni-input-input:focus-visible,
.uni-textarea-textarea:focus-visible {
  outline: none !important;
}
.search-field:focus-within,
.msg-input:focus-within { box-shadow: none; }
/* #endif */

/*
 * Enlarges a control's hit area without changing what it looks like, for the
 * WCAG 2.5.8 minimum of 24x24. Needed where a small control sits INSIDE a
 * larger one with a different action — the delete x on a recent-search chip
 * that also runs the search, the overflow menu on a post card that also opens
 * the post — because there the 24px spacing exception cannot apply and a near
 * miss performs the wrong action.
 *
 * Centred rather than `inset: -8px` with min-width/min-height: those grow only
 * right and down from the inset box, so a 12x12 control ended up with its
 * enlarged area offset from the glyph the user is aiming at.
 */
.hit-target {
  position: relative;
}
.hit-target::after {
  content: '';
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  width: 100%;
  height: 100%;
  min-width: 24px;
  min-height: 24px;
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}

/*
 * uni-app renders a placeholder as its own element and never themes it, so
 * all 51 placeholders in the app sat at the engine default #808080 — 3.35:1
 * on --bg-subtle in light, 3.63:1 in dark. Placeholder text is text, so 1.4.3
 * applies to it; it is also the only label many of these fields have.
 */
/* Selectors are doubled for specificity: uni ships
   `.uni-textarea-placeholder { color: grey }` at the same specificity but
   later in the cascade, so a single class loses to it and the textarea
   placeholders stayed at #808080 while the input ones were fixed. */
.input-placeholder.input-placeholder,
.textarea-placeholder.textarea-placeholder,
.uni-input-placeholder.uni-input-placeholder,
.uni-textarea-placeholder.uni-textarea-placeholder {
  color: var(--text-muted);
}

/*
 * ============================================================
 * Design tokens — Hybrid v5 (米白书院 commerce + UIUC accent)
 *
 * Source of truth (per dual-track tokens.css v2):
 *   /Users/xiaogangxu/Downloads/Illini Market Design System/
 *     uploads/illini-market-design-system.html
 *     uploads/illini-market-design-system-ff69aead.html
 *     tokens.css                  ← dual-track design intent
 *     uploads/uni.scss            ← matching SCSS source
 *
 * The two big design-system HTML files use 米白书院 throughout
 * (terracotta #C74A2F + warm charcoal #2A2A2E + cream #F5F0E6)
 * for ALL commerce, feed, detail, chat, profile, publish, and
 * tab-bar surfaces. UIUC navy + Illini orange are RESERVED for
 * specific moments of campus identity:
 *   · "Illini 认证" / verified-pickup badges
 *   · CAACI 官方 posts in plaza
 *   · 反诈 / scam-warning banners
 *   · academic seal moments (welcome, onboarding hero)
 * Never on prices, never on default CTAs.
 *
 * Why this beats v4 (UIUC Fusion):
 *   · navy ink on cream reads cold and corporate; warm-charcoal
 *     ink on cream reads bookish and lived-in (the anti-plastic
 *     direction the user has asked for since session 2).
 *   · terracotta carries the "stamp / seal / pottery" energy
 *     that matches the Fraunces serif headers.
 *   · UIUC identity is preserved — but as accreditation, not
 *     wallpaper. README.md explicitly names ivory_academy
 *     "PRIMARY" and marketplace "SECONDARY".
 *
 * Migration history:
 *   v1 — neutral grey (#fafafb + #1a1a1a black)
 *   v2 — warm campus market (#faf7f0 cream + #FF5A4C coral)
 *   v3 — 米白书院 (#F5F0E6 ivory + #C74A2F terracotta)
 *   v4 — UIUC Fusion (#FBF7EB + #13294B + #E84A27)
 *   v5 — Hybrid 双轨 (米白书院 + UIUC reserved) ← here
 *
 * Legacy variable names (--accent-primary, --bg-page, --text-*)
 * are preserved so every page cascades without code edits.
 */
/*
 * Design-token root — PLATFORM-SPLIT.
 *
 * First attempt used the combined selector list `:root, page { ... }`
 * on the theory that WXSS would ignore the unknown `:root` half and
 * apply the rule to `page`. That theory was wrong: WXSS appears to
 * reject the ENTIRE rule when any selector in the list is invalid,
 * so on mp-weixin the tokens never reached `page` and every
 * `var(--*)` lookup resolved to the CSS initial value (color
 * collapsed to black/transparent, backgrounds went white, text
 * became invisible on navy cards). The H5 side worked fine because
 * browsers happily drop the unknown `page` half of the list.
 *
 * Fix: split into two isolated rules with the same declaration block.
 * On H5, only `:root { ... }` takes effect (browsers don't know the
 * `page` element exists). On mp-weixin, only `page { ... }` takes
 * effect (WXSS doesn't know `:root`). The apparent duplication is
 * the price of cross-platform correctness; keep them in sync.
 */
:root {
  /* ---------- TEXT (warm charcoal — the anti-plastic ink) ---------- */
  --text-primary:   #2A2A2E;   /* ink       — warm charcoal */
  --text-secondary: #57524B;   /* ink-soft  — secondary, walnut */
  --text-tertiary:  #6B6557;
  --text-muted:     #6B6459;   /* ink-quiet — meta · stone */
  --text-faint:     #B6AE9F;   /* ink-faint — scaffolding */
  --text-subtle:    #6B6459;   /* readable secondary copy — AA on every light surface */
  --text-disabled:  #C0BCB2;

  /* ---------- NEW SEMANTIC NAMES (prefer these going forward) ---------- */
  --ink:         #2A2A2E;   /* warm charcoal — body + titles */
  --ink-soft:    #57524B;
  --ink-quiet:   #6B6459;
  --ink-faint:   #B6AE9F;
  --ink-inverse: #F5F0E6;   /* text on ink panels (cream) */
  --ink-disabled: #C0BCB2;

  /* ---------- SURFACES ----------
   * Three-layer stack:
   *   canvas (page bg)  — warm cream
   *   surface (card)    — slightly lighter paper
   *   surface-alt       — chip / inset / tab bar paper-fabric
   *   frame             — pressed chip / hover
   */
  --bg-page:    #F7F4EE;   /* canvas - page background */
  --bg-elev-1:  #FFFFFF;   /* surface - card (clean warm white) */
  --bg-elev-2:  #F1ECE2;   /* surface-alt - tab bar + inset bg */
  --bg-subtle:  #F1ECE2;   /* chip / input / meta bg */
  --bg-inset:   #E9E2D4;   /* pressed chip / frame */

  --canvas:        #F7F4EE;
  --surface:       #FFFFFF;
  --surface-alt:   #F1ECE2;
  --parchment:     #F1ECE2;   /* alias for tab bar treatment */
  --frame:         #E9E2D4;

  /*
   * Surface + canvas RGB triplets — for rgba() so frosted-glass
   * headers can fade out over the native surface color. Dark-
   * mode block below flips these to dark equivalents.
   */
  --surface-rgb: 255, 255, 255;
  --canvas-rgb:  247, 244, 238;

  /* Legacy paper aliases (back-compat with Phase 1-3 code) */
  --paper:      #FFFFFF;
  --paper-2:    #F1ECE2;
  --paper-3:    #E9E2D4;

  /* ---------- BORDERS (warm beige — paper-edge feel) ---------- */
  --line-hair:  rgba(42, 42, 46, 0.06);
  --line-soft:  rgba(42, 42, 46, 0.10);
  --line-bold:  rgba(42, 42, 46, 0.16);

  --border:        #ECE5DA;
  --border-strong: #DBD2C2;
  --border-hair:   rgba(42, 42, 46, 0.05);
  --border-warm:   #ECE5DA;   /* same as default; kept for back-compat */

  /* ---------- BRAND (terracotta — pottery red) ---------- */
  --brand:          #B9452C;   /* terracotta — CTA · current state · link · seal */
  --brand-deep:     #A23A22;   /* hover / pressed */
  --brand-soft:     #F5D9CE;   /* chip bg · soft fill */
  --brand-ghost:    #FBEAE2;   /* hover tint on white */
  /* Brand text sitting on --brand-soft. Light mode needs a deeper step:
   * --brand itself reaches only 3.97:1 on that tint, and darkening it far
   * enough would collapse it into --brand-deep. Dark mode needs no split. */
  --brand-on-soft:  #A23A22;

  /* ---------- UIUC Campus accents (verified · official · academic seal)
   * Use ONLY when surface is genuinely about university identity:
   *   · Illini 认证 badge → background var(--campus-blue-soft) + text var(--campus-blue)
   *   · CAACI 官方 post header → background var(--campus-blue) + text var(--ink-inverse)
   *   · "查看 UIUC 校历 / 校园活动" entry CTAs → use --campus-orange
   * NEVER: prices, regular CTAs, body text, default buttons.
   * --------------------------------------------------------- */
  --campus-blue:      #13294B;
  --campus-blue-on-soft: var(--campus-blue);
  --campus-blue-soft: #E5EAF2;
  --campus-blue-deep: #0A1A33;
  --campus-blue-surface: #13294B;
  --campus-orange:    #FF5F05;   /* canonical Illini Orange */
  --campus-orange-deep: #B33D00; /* Altgeld — AA on light gray */
  --campus-orange-surface: #B33D00; /* stable fill: white text stays AA in both themes */
  --campus-orange-soft: #FFF1E6;

  /* Legacy accent names map to brand so existing pages cascade.
   * Anything legacy that meant "this is the official brand color"
   * now resolves to terracotta. The two accent-good / warn / danger
   * are tuned to sit beside terracotta without clashing (sage olive
   * green, amber, vermilion). */
  --accent-primary:      var(--brand);
  --accent-primary-soft: var(--brand-soft);
  --accent-primary-deep: var(--brand-deep);
  --accent-action:       var(--brand);
  --accent-ink:          var(--ink);
  --accent-good:         var(--success);   /* sage olive — verified · free price */
  --accent-warn:         var(--warning);   /* amber — currency exchange warning */
  --accent-danger:       var(--danger);    /* vermilion — destructive */

  /* Explicit success / warn / danger pairs (soft bg + foreground) */
  --success:      #567345;
  --success-soft: #E4EADA;
  /* Text on --success-soft (the verified badge). --success reads 4.34:1
   * there; this step reads 6.28:1 (SPEC 9.5). */
  --success-text: #3F5A31;
  --warning:      #D4923C;
  --warning-text: #8A5A13;   /* AA foreground on white, canvas, inset and warning-soft */
  --warning-surface: #8A5A13; /* stable fill for white labels in both themes */
  --warning-soft: #F5E4CB;
  --danger:       #B53333;
  --danger-soft:  #F0D4D4;

  /* ---------- BOARDS (SPEC 9.5) ----------
   * One colour per community board, for its 3px bar and its name and
   * nothing else. 5.2–5.7:1 on white; none is the school's orange or navy. */
  --board-campus-life:     #4F6A8A;
  --board-settling-market: #5E7343;
  --board-alumni-career:   #7A5A8C;
  --board-events-social:   #93591C;
  --board-local-deals:     #3D756D;
  --board-market:          #7A6A55;

  /* ---------- RADII (ivory_academy 5 steps) ---------- */
  --radius-xs:    4px;
  --radius-sm:    8px;
  --radius-md:   12px;
  --radius-lg:   18px;
  --radius-xl:   28px;
  --radius-pill: 999px;

  /* ---------- SPACING (4pt grid) ---------- */
  --space-1:  4px;
  --space-2:  8px;
  --space-3: 12px;
  --space-4: 16px;
  --space-5: 20px;
  --space-6: 24px;
  --space-7: 32px;
  --space-8: 48px;

  /* ---------- WEIGHT ---------- */
  --font-weight-regular: 400;
  --font-weight-medium:  500;
  --font-weight-semi:    600;
  --font-weight-bold:    700;

  /* ---------- TYPE FAMILIES ---------- */
  --font-serif:
    'Fraunces Variable', 'Songti SC', 'STSong', 'SimSun', 'Noto Serif CJK SC',
    Georgia, 'Times New Roman', serif;
  --font-hei:
    -apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Hiragino Sans GB',
    'Microsoft YaHei', 'Noto Sans CJK SC', 'Helvetica Neue', sans-serif;
  --font-mono:
    'JetBrains Mono', 'SF Mono', Menlo, ui-monospace, monospace;
  --font-sans:  var(--font-hei);

  /* ---------- ELEVATION (warm ink alpha — paper drop shadow)
   * Apple-style 3-layer soft lift, tuned to warm cream canvas.
   * No heavy black drop-shadows — uses ink charcoal at low alpha
   * so the lift reads as "card on paper" instead of "screen". */
  --shadow-hair:       0 0 0 1px rgba(54, 40, 28, 0.07);
  --shadow-soft:       0 1px 2px rgba(54, 40, 28, 0.05),
                       0 4px 14px rgba(54, 40, 28, 0.07);
  --shadow-pop:        0 2px 6px rgba(54, 40, 28, 0.06),
                       0 14px 30px rgba(54, 40, 28, 0.10);
  --shadow-float:      0 1px 2px rgba(54, 40, 28, 0.08),
                       0 26px 58px -16px rgba(54, 40, 28, 0.20);
  --shadow-cta:        0 2px 4px rgba(185, 69, 44, 0.15),
                       0 12px 28px -8px rgba(185, 69, 44, 0.28);
  --shadow-brand:      var(--shadow-cta);
  --shadow-fab:        0 4px 14px rgba(185, 69, 44, 0.30);

  /* ----------------------------------------------------------
   * MOTION — 5 durations × 5 easing curves, from motion.html
   *
   *   dur-1 120ms  micro   button hover, chip toggle
   *   dur-2 220ms  tap     press state, card lift
   *   dur-3 360ms  sheet   bottom sheet, drawer, toast
   *   dur-4 560ms  page    page transition, detail open
   *   dur-5 900ms  story   onboarding, loading spinner
   *
   *   ease-std   default (slow-fast-slow)
   *   ease-in    element entrance
   *   ease-out   element exit
   *   ease-warm  card lift, like bounce (spring-ish)
   *   ease-crisp tab switch, emphasis
   * ---------------------------------------------------------- */
  --dur-1: 120ms;
  --dur-2: 220ms;
  --dur-3: 360ms;
  --dur-4: 560ms;
  --dur-5: 900ms;
  --ease-std:   cubic-bezier(0.4, 0, 0.2, 1);
  --ease-in:    cubic-bezier(0, 0, 0.2, 1);
  --ease-out:   cubic-bezier(0.4, 0, 1, 1);
  --ease-warm:  cubic-bezier(0.2, 0.8, 0.2, 1);
  --ease-crisp: cubic-bezier(0.7, 0, 0.3, 1);

  /* M1 — type scale + price scale tokens (kit v5 colors_and_type.css).
   * Consumed by global .t-* classes below. ls-body 0.02em + lh-body 1.6
   * is the kit's anti-plastic body stack — body text already applies
   * these inline above; tokens are the spec source. */
  --t-display: 40px;   --lh-display: 1.08;  --ls-display: -0.025em;
  --t-h1:      28px;   --lh-h1:      1.18;  --ls-h1:      -0.02em;
  --t-h2:      22px;   --lh-h2:      1.25;  --ls-h2:      -0.015em;
  --t-h3:      17px;   --lh-h3:      1.3;   --ls-h3:      -0.01em;
  --t-body:    15px;   --lh-body:    1.6;   --ls-body:    0.02em;
  --t-caption: 13px;   --lh-caption: 1.45;
  --t-meta:    12px;   --lh-meta:    1.4;
  --t-micro:   11px;   --lh-micro:   1.4;
  --t-tag:     10px;   --lh-tag:     1;
  --t-price-lg: 22px;
  --t-price-md: 17px;
  --t-price-sm: 14px;
  --ls-price:  -0.02em;
}

/* M1 — desktop type-scale bump (kit v5 colors_and_type.css:456-462).
 * H5 ≥768px only; mp-weixin is mobile and never hits this breakpoint
 * so no page/.page mirror is needed. */
/* #ifdef H5 */
@media (min-width: 768px) {
  :root {
    --t-display: 56px;   --lh-display: 1.05;
    --t-h1:      38px;   --lh-h1:      1.15;
    --t-h2:      26px;
    --t-body:    16px;
  }
}
/* #endif */

/*
 * ============================================================
 * Dark mode — "夜读书房" (night study)
 *
 * Two triggers (either one activates):
 *   1. html[data-theme="dark"]  — manual toggle (prefer this)
 *   2. @media (prefers-color-scheme: dark) — system setting
 *
 * Tuned to keep the "paper" feel even at night — warm-tinted
 * dark surfaces, cream-on-charcoal text. Brand terracotta
 * brightens from #C74A2F → #E06A4A so it stays legible on
 * dark canvas without burning the eye. UIUC campus blue
 * lifts from #13294B → #2A4A7B for dark-mode AA contrast on
 * the verified-badge soft surface.
 * ============================================================ */
[data-theme="dark"],
[data-theme="dark"] page,
[data-theme="dark"] .page {
  --ink:         #F0E8D6;
  --ink-soft:    rgba(240, 232, 214, 0.72);
  --ink-quiet:   rgba(240, 232, 214, 0.54);
  --ink-faint:   rgba(240, 232, 214, 0.32);
  --ink-inverse: #1C1A17;
  /* P1-1: AA-contrast placeholder text (splits --ink-quiet into two roles
   * so .55-alpha placeholders stop collapsing into the same value as
   * meta/caption text, which fails AA on the deepened dark canvas). */
  --ink-placeholder: rgba(240, 232, 214, 0.62);
  /* P2-2: page-title softener — prevents the 14:1 over-contrast that
   * pure cream-on-charcoal produces on hero titles. Used by .ph-title
   * scoped styles in dark only. */
  --ink-strong:      rgba(240, 232, 214, 0.92);

  --text-primary:   var(--ink);
  --text-secondary: var(--ink-soft);
  --text-tertiary:  var(--ink-soft);
  --text-muted:     var(--ink-quiet);
  --text-faint:     var(--ink-faint);
  --text-subtle:    rgba(240, 232, 214, 0.60);
  --text-disabled:  rgba(240, 232, 214, 0.22);

  /* P0-1: Surface ladder — widened ΔE so cards/chips/pressed states lift
   * visibly on dark. Canvas deepens 1 step; chip-bg + pressed-inset
   * lighten 1 step each; surface (#26231E) and frame (#332F28) stay as
   * middle anchors. Legacy `--bg-*` aliases mirror the new semantic
   * names so 198+ existing component usages get the visible benefit
   * automatically. */
  --bg-page:    #12100D;   /* graphite — deeper, less chocolate */
  --bg-elev-1:  #201E1A;
  --bg-elev-2:  #2C2A25;   /* chip bg — warm-graphite step */
  --bg-subtle:  #2C2A25;
  --bg-inset:   #383530;   /* pressed/inset */

  --canvas:     #12100D;   /* graphite — deeper, less chocolate */
  --surface:    #201E1A;
  --surface-alt: #2C2A25;
  /* P0-3: tab bar reverses depth direction in dark — bar is DEEPER than
   * canvas so it reads as a base shelf instead of a floating panel. */
  --parchment:  #0D0C0A;   /* now darker than canvas */
  --frame:      #34312B;
  --paper:      #201E1A;
  --paper-2:    #2C2A25;   /* alias of surface-alt */
  --paper-3:    #383530;   /* pressed/inset */

  --surface-rgb: 32, 30, 26;
  --canvas-rgb:  18, 16, 13;   /* matches new --canvas #12100D so frosted-glass headers fade without color banding */

  --line-hair:  rgba(240, 232, 214, 0.08);
  --line-soft:  rgba(240, 232, 214, 0.12);
  --line-bold:  rgba(240, 232, 214, 0.18);
  --border:        rgba(245, 240, 232, 0.12);
  --border-strong: rgba(245, 240, 232, 0.22);
  --border-hair:   rgba(245, 240, 232, 0.07);

  /* Brand — terracotta lifts to brighter ember on dark ink */
  --brand:       #E47B5F;
  --brand-deep:  #C45A3A;
  --brand-soft:  rgba(228, 123, 95, 0.15);
  --brand-ghost: rgba(228, 123, 95, 0.08);
  --brand-on-soft: var(--brand);

  /* Campus accents — UIUC navy lifts so verified pill stays legible */
  --campus-blue:      #6A8AC2;
  /* Navy accent as *text* on its own soft fill, the way --brand-on-soft is.
     #6A8AC2 reads 3.38:1 there and needs 4.5; no darkening of the fill can
     close that, so the foreground is what lifts. --campus-blue itself stays
     put because it is also a fill behind white text. */
  --campus-blue-on-soft: #8FA9D6;
  --campus-blue-soft: rgba(106, 138, 194, 0.15);
  --campus-blue-deep: #4A6BA0;
  --campus-blue-surface: #13294B;
  --campus-orange:    #FF7B33;
  --campus-orange-deep: #FF9560;
  --campus-orange-surface: #B33D00; /* stable fill: white text stays AA in both themes */
  --campus-orange-soft: rgba(255, 123, 51, 0.15);
  /* P1-2: campus chip surface for dark — keeps navy aesthetic without
   * the chip graying out into the warm dark canvas. */
  --campus-blue-chip-bg:     rgba(19, 41, 75, 0.45);
  --campus-blue-chip-border: rgba(106, 138, 194, 0.3);
  /* P1-4: profile user-card gradient — desaturated navy pair for dark
   * mode (was a solid --campus-blue-surface; gradient lifts the large
   * panel off the deepened canvas without graying its identity). */
  --user-card-grad-dark:     linear-gradient(135deg, #1A2540, #2C3E5C);

  --success:      #8BA670;
  --success-soft: rgba(139, 166, 112, 0.15);
  --warning:      #E5B170;
  --warning-text: #E5B170;
  --warning-surface: #8A5A13;
  --warning-soft: rgba(229, 177, 112, 0.15);
  --danger:       #E16D6D;
  --danger-soft:  rgba(224, 102, 102, 0.15);

  --accent-primary:      var(--brand);
  --accent-primary-soft: var(--brand-soft);
  --accent-primary-deep: var(--brand-deep);
  --accent-action:       var(--brand);
  --accent-good:   var(--success);
  --accent-warn:   var(--warning);
  --accent-danger: var(--danger);

  /* SPEC 9.5: the verified-badge text and the six board colours, lifted for
   * dark. Each board colour reads 6.3:1 on --bg-elev-1; --success-text clears
   * 4.5:1 on --success-soft over the canvas, a card and a chip alike. */
  --success-text: #9DB583;
  --board-campus-life:     #8BA2BC;
  --board-settling-market: #8DA96B;
  --board-alumni-career:   #AE97BC;
  --board-events-social:   #C2986A;
  --board-local-deals:     #61ADA2;
  --board-market:          #AD9D89;

  /* P0-2: shadows go warm-deep rgba(8,6,4,...) instead of pure black,
   * matching the warm canvas undertone so shadows read as "paper on
   * paper at night" rather than "object floating in void". --shadow-hair
   * becomes an Apple Big Sur–style inset top-edge highlight (a 0.5px
   * cream-tinted inset) so cards in dark mode catch a subtle edge-light
   * instead of relying on outline alone. */
  --shadow-hair: inset 0 0 0 0.5px rgba(240, 232, 214, 0.06);
  --shadow-soft: 0 1px 2px rgba(8, 6, 4, 0.6),  0 4px 12px rgba(8, 6, 4, 0.5);
  --shadow-pop:  0 2px 4px rgba(8, 6, 4, 0.7),  0 12px 28px rgba(8, 6, 4, 0.55);
  --shadow-float:0 1px 2px rgba(8, 6, 4, 0.7),  0 24px 56px -16px rgba(8, 6, 4, 0.7);
  --shadow-cta:  0 2px 4px rgba(224, 106, 74, 0.25), 0 12px 28px -8px rgba(224, 106, 74, 0.4);
}

/*
 * System-preference fallback — honors the user's OS theme when
 * they haven't manually overridden via data-theme="dark". Lets
 * the app ship with no settings UI and still feel dark-native
 * for night users.
 */
@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]),
  :root:not([data-theme="light"]) page,
  :root:not([data-theme="light"]) .page {
    --ink:         #F0E8D6;
    --ink-soft:    rgba(240, 232, 214, 0.72);
    --ink-quiet:   rgba(240, 232, 214, 0.54);
    --ink-faint:   rgba(240, 232, 214, 0.32);
    --ink-inverse: #1C1A17;
    /* P1-1 + P2-2: mirror of [data-theme="dark"] — see commentary there. */
    --ink-placeholder: rgba(240, 232, 214, 0.62);
    --ink-strong:      rgba(240, 232, 214, 0.92);

    --text-primary:   var(--ink);
    --text-secondary: var(--ink-soft);
    --text-tertiary:  var(--ink-soft);
    --text-muted:     var(--ink-quiet);
    --text-faint:     var(--ink-faint);
    --text-subtle:    rgba(240, 232, 214, 0.60);

    /* P0-1: widened surface ΔE — see [data-theme="dark"] block above for
     * the full rationale. Mirrored here so users who never toggle the
     * manual theme but have OS dark mode get the same ladder. */
    --bg-page:    #12100D;
    --bg-elev-1:  #201E1A;
    --bg-elev-2:  #2C2A25;
    --bg-subtle:  #2C2A25;
    --bg-inset:   #383530;

    --canvas:     #12100D;
    --surface:    #201E1A;
    --surface-alt: #2C2A25;
    /* P0-3: tab bar reverses depth direction (deeper than canvas). */
    --parchment:  #0D0C0A;
    --frame:      #34312B;
    --paper:      #201E1A;
    --paper-2:    #2C2A25;
    --paper-3:    #383530;

    --surface-rgb: 32, 30, 26;
    --canvas-rgb:  18, 16, 13;   /* matches new --canvas #12100D */

    --line-hair:  rgba(240, 232, 214, 0.08);
    --line-soft:  rgba(240, 232, 214, 0.12);
    --line-bold:  rgba(240, 232, 214, 0.18);
    --border:        rgba(245, 240, 232, 0.12);
    --border-strong: rgba(245, 240, 232, 0.22);
    --border-hair:   rgba(245, 240, 232, 0.07);
    --text-disabled: rgba(240, 232, 214, 0.22);

    --brand:       #E47B5F;
    --brand-deep:  #C45A3A;
    --brand-soft:  rgba(228, 123, 95, 0.15);
    --brand-ghost: rgba(228, 123, 95, 0.08);
    --brand-on-soft: var(--brand);
    --success:      #8BA670;
    --success-soft: rgba(139, 166, 112, 0.15);
    --warning:      #E5B170;
    --warning-text: #E5B170;
    --warning-surface: #8A5A13;
    --warning-soft: rgba(229, 177, 112, 0.15);
    --danger:       #E16D6D;
    --danger-soft:  rgba(224, 102, 102, 0.15);
    /* Aliases must follow their base token so var() resolves to the dark
       values. --accent-primary/-action were omitted here for months, so all
       85 call sites painted the light brand on a dark page. */
    --accent-primary:      var(--brand);
    --accent-primary-soft: var(--brand-soft);
    --accent-primary-deep: var(--brand-deep);
    --accent-action:       var(--brand);
    --accent-good:   var(--success);
    --accent-warn:   var(--warning);
    --accent-danger: var(--danger);

    /* SPEC 9.5: mirror of the [data-theme="dark"] block. */
    --success-text: #9DB583;
    --board-campus-life:     #8BA2BC;
    --board-settling-market: #8DA96B;
    --board-alumni-career:   #AE97BC;
    --board-events-social:   #C2986A;
    --board-local-deals:     #61ADA2;
    --board-market:          #AD9D89;

    --campus-blue:      #6A8AC2;
    --campus-blue-on-soft: #8FA9D6;
    --campus-blue-soft: rgba(106, 138, 194, 0.15);
    --campus-blue-deep: #4A6BA0;
    --campus-blue-surface: #13294B;
    --campus-orange:    #FF7B33;
    --campus-orange-deep: #FF9560;
    --campus-orange-soft: rgba(255, 123, 51, 0.15);
    /* P1-2 + P1-4: new dark-mode component tokens (see data-theme block). */
    --campus-blue-chip-bg:     rgba(19, 41, 75, 0.45);
    --campus-blue-chip-border: rgba(106, 138, 194, 0.3);
    --user-card-grad-dark:     linear-gradient(135deg, #1A2540, #2C3E5C);

    /* P0-2: warm-deep shadows + inset edge-light highlight — mirror of
     * the data-theme block. Adding these here also closes a pre-existing
     * gap where prefers-dark users (no manual theme) were inheriting
     * the LIGHT-mode shadow alphas on a dark canvas. */
    --shadow-hair: inset 0 0 0 0.5px rgba(240, 232, 214, 0.06);
    --shadow-soft: 0 1px 2px rgba(8, 6, 4, 0.6),  0 4px 12px rgba(8, 6, 4, 0.5);
    --shadow-pop:  0 2px 4px rgba(8, 6, 4, 0.7),  0 12px 28px rgba(8, 6, 4, 0.55);
    --shadow-float:0 1px 2px rgba(8, 6, 4, 0.7),  0 24px 56px -16px rgba(8, 6, 4, 0.7);
    --shadow-cta:  0 2px 4px rgba(224, 106, 74, 0.25), 0 12px 28px -8px rgba(224, 106, 74, 0.4);
  }
}

/*
 * ============================================================
 * Shared utility classes. Opt-in per page; not forced on
 * existing components so we don't break their scoped styles.
 *
 * Use serif on numbers + brand + prices + headings; sans on
 * everything else. Never mix serif for a 10-11px CN label —
 * it glyph-crams on retina screens.
 * ============================================================ */

/* ============================================================
 * M1 — kit v5 semantic type ladder (mirrored from
 * colors_and_type.css §SEMANTIC TYPE CLASSES, lines 336-373).
 *
 * Phase 1a (M1, this PR) installs definitions only. No surface
 * consumes these yet — `.t-*` migration is M3. Zero visual
 * change expected.
 * ============================================================ */
.t-display { font-family: var(--font-serif); font-weight: var(--font-weight-regular);
             font-size: var(--t-display); line-height: var(--lh-display);
             letter-spacing: var(--ls-display); color: var(--ink); }
.t-h1      { font-family: var(--font-serif); font-weight: var(--font-weight-medium);
             font-size: var(--t-h1); line-height: var(--lh-h1);
             letter-spacing: var(--ls-h1); color: var(--ink); }
.t-h2      { font-family: var(--font-serif); font-weight: var(--font-weight-medium);
             font-size: var(--t-h2); line-height: var(--lh-h2);
             letter-spacing: var(--ls-h2); color: var(--ink); }
.t-h3      { font-family: var(--font-serif); font-weight: var(--font-weight-medium);
             font-size: var(--t-h3); line-height: var(--lh-h3);
             letter-spacing: var(--ls-h3); color: var(--ink); }
.t-title    { font-family: var(--font-hei); font-weight: var(--font-weight-semi);
              font-size: 15px; line-height: 1.35; color: var(--ink); }
.t-body     { font-family: var(--font-hei); font-size: var(--t-body);
              line-height: var(--lh-body); letter-spacing: var(--ls-body);
              color: var(--ink); }
.t-caption  { font-family: var(--font-hei); font-size: var(--t-caption);
              line-height: var(--lh-caption); color: var(--ink); }
.t-meta     { font-family: var(--font-hei); font-size: var(--t-meta);
              line-height: var(--lh-meta); color: var(--ink-quiet); }
.t-micro    { font-family: var(--font-mono); font-size: var(--t-micro);
              line-height: var(--lh-micro); color: var(--ink-quiet);
              letter-spacing: 0.06em; }
.t-tag      { font-family: var(--font-mono); font-size: var(--t-tag);
              font-weight: var(--font-weight-medium); line-height: var(--lh-tag);
              letter-spacing: 0.12em; text-transform: uppercase; }
.t-eyebrow  { font-family: var(--font-mono); font-size: 11px;
              letter-spacing: 0.16em; text-transform: uppercase;
              color: var(--ink-quiet); }

.t-price        { font-family: var(--font-serif); font-weight: var(--font-weight-semi);
                  letter-spacing: var(--ls-price); color: var(--ink);
                  font-variant-numeric: tabular-nums; }
.t-price.lg     { font-size: var(--t-price-lg); }
.t-price.md     { font-size: var(--t-price-md); }
.t-price.sm     { font-size: var(--t-price-sm); }
.t-price.free   { color: var(--accent-good); }

/* ---------- SURFACES ---------- */
.u-card {
  background: var(--paper);
  border: 0.5px solid var(--border);
  border-radius: var(--radius-md);
  box-shadow: var(--shadow-soft);
}
.u-card.flat { box-shadow: none; }
.u-divider {
  height: 0.5px;
  background: var(--border-hair);
  width: 100%;
}

/* ---------- BUTTONS ----------
 *   .u-btn-primary = terracotta brand (backward-compat alias: the
 *                    previous coral `--accent-primary` callers now
 *                    inherit the ivory_academy brand tone with no
 *                    per-page edits)
 *   .u-btn-brand   = terracotta brand (explicit name)
 *   .u-btn-ink     = deep-ink CTA ladder — used for "default" action
 *                    buttons in ivory_academy (e.g. "Apply filters")
 *                    when brand should stay reserved for commits
 *                    ("Post Item", "Confirm Sold")
 *   .u-btn-ghost   = paper-2 neutral
 */
.u-btn-primary,
.u-btn-brand {
  background: var(--brand);
  color: var(--ink-inverse);
  padding: 12px 18px;
  border-radius: var(--radius-pill);
  font-size: 15px;
  font-weight: var(--font-weight-semi);
  text-align: center;
  cursor: pointer;
  border: 0;
  box-shadow: var(--shadow-cta);
  transition: background .15s ease, transform .08s ease;
}
.u-btn-primary:active,
.u-btn-brand:active { background: var(--brand-deep); box-shadow: var(--shadow-soft); }

.u-btn-ink {
  background: var(--ink);
  color: var(--canvas);
  padding: 12px 18px;
  border-radius: var(--radius-pill);
  font-size: 15px;
  font-weight: var(--font-weight-semi);
  text-align: center;
  cursor: pointer;
  border: 0;
  transition: opacity .15s ease, transform .08s ease;
}
.u-btn-ink:active { opacity: 0.9; }

.u-btn-ghost {
  background: var(--paper-2);
  color: var(--ink);
  padding: 12px 18px;
  border-radius: var(--radius-pill);
  font-size: 15px;
  font-weight: var(--font-weight-semi);
  text-align: center;
  cursor: pointer;
  border: 0;
}
.u-btn-ghost:active { background: var(--paper-3); }

/* Chip / pill rail — used in filters, tags, category bar */
.u-chip {
  font-size: 12px;
  font-weight: 500;
  padding: 6px 12px;
  border-radius: var(--radius-pill);
  background: transparent;
  color: var(--ink-soft);
  border: 0.5px solid var(--border-strong);
  display: inline-flex;
  align-items: center;
  gap: 4px;
  white-space: nowrap;
  cursor: pointer;
}
.u-chip.active {
  background: var(--ink);
  color: var(--ink-inverse);
  border-color: var(--ink);
}
.u-chip.brand {
  background: var(--brand-soft);
  color: var(--brand-on-soft);
  border-color: transparent;
}
.u-chip.warn {
  background: var(--warning-soft);
  color: var(--warning-text);
  border-color: transparent;
}

/* ---------- MOTION (transform/opacity only — mp-weixin safe) ---------- */
@keyframes heart-pop { 0% { transform: scale(1); } 40% { transform: scale(1.32); } 100% { transform: scale(1); } }
.u-anim-heart-pop { animation: heart-pop var(--dur-2) var(--ease-warm); }

/* ============================================================
 * v6 shared primitives — one source of truth so every surface
 * (feed, detail gallery, plaza mini-card, profile/seller grids,
 * search) renders photoless items + list entrances identically.
 * ============================================================ */

/* Branded photoless tile — warm theme-aware wash + a faded 集 seal,
   sized by the caller (it fills its box / inherits the aspect slot a
   real photo would take). Replaces the cold gray "No Image" SVG that
   read as a broken image — the single biggest undesigned tell. */
.u-thumb-ph {
  /* width only — height comes from the caller's inline aspect-ratio
     (feed cards) so the masonry slot is preserved. Fixed-height
     containers (detail hero, square tiles) add .u-thumb-ph--fill. */
  width: 100%;
  display: flex; align-items: center; justify-content: center;
  background: radial-gradient(125% 110% at 50% 0%, var(--surface-alt) 0%, var(--frame) 100%);
}
.u-thumb-ph--fill { height: 100%; }
.u-thumb-ph-seal {
  font-family: var(--font-serif);
  font-weight: 600; color: var(--brand);
  opacity: 0.16; line-height: 1;
  font-size: 42px;
}
.u-thumb-ph--sm .u-thumb-ph-seal,
.u-thumb-ph-seal.sm { font-size: 26px; }

/* Inline "求购 / WANTED" listing-type marker for the feed cards that don't use
   the UBadge image overlay (profile / seller / following / history rows). Solid
   campus-blue, matching .u-badge--wanted, so a buyer scanning a feed can tell a
   request from a sale at a glance. Pair with listingPriceLabel() so the price
   line reads "预算 $X / 面议" instead of "Free". */
.u-wanted-tag {
  display: inline-block;
  padding: 2px 6px;
  border-radius: var(--radius-xs);
  background: var(--campus-blue-surface);
  color: #fff;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.04em;
  line-height: 1.45;
}

/* The one line under a listing whose ride has left or whose rental has ended,
   wherever the listing still shows: search results, its own page, saved
   listings, a seller's page and my listings. Pair with listingPastNote(). */
.u-listing-past {
  display: block;
  margin-top: 4px;
  font-size: 12px;
  font-weight: 600;
  line-height: 1.5;
  color: var(--warning-text);
}

/* ── Liquid-glass chrome ──────────────────────────────────────────────────
 * Apple-style translucent + blurred surfaces for the app FRAME (tab bar, page
 * headers, bottom sheets, desktop sidebar) — content refracts through the
 * chrome instead of hiding behind a flat panel. Stays on the warm palette
 * because the fill derives from --surface-rgb, which flips per theme.
 *
 *   · .u-glass        — the surface (translucent fill + blur + rim-light + lift)
 *   · .u-glass--hair-t / --hair-b — add a hairline on the top/bottom edge
 *
 * H5 only gets the real backdrop blur; mp-weixin (no backdrop-filter) falls
 * back to the solid --surface so chrome never turns into an unreadable smear.
 * Reduced-transparency users also get the solid fill. The rim-light is an inset
 * top line (light catching the glass edge); the drop is a soft warm lift. */
.u-glass {
  /* #ifdef H5 */
  background: rgba(var(--surface-rgb), 0.60);
  -webkit-backdrop-filter: saturate(195%) blur(28px);
  backdrop-filter: saturate(195%) blur(28px);
  /* #endif */
  /* #ifndef H5 */
  background: var(--surface);
  /* #endif */
  box-shadow:
    inset 0 1px 0 0 rgba(255, 255, 255, 0.85),
    0 8px 28px -10px rgba(60, 42, 28, 0.28);
}
.u-glass--hair-b { border-bottom: 0.5px solid rgba(40, 30, 20, 0.07); }
.u-glass--hair-t { border-top: 0.5px solid rgba(40, 30, 20, 0.07); }

/* QA6 #11 — app-wide horizontal-scroll lock. `clip` (not `hidden`) so .page
   never becomes a scroll container — `hidden` flips overflow-y to `auto` and
   breaks viewport-relative position:sticky chrome. Pages with fixed-position
   children (e.g. saved-searches' FAB + sheets) could otherwise be panned
   sideways, clipping the header. Scoped horizontal scroll-views (the category
   rail etc.) have their own scroll context and are unaffected. */
page, .page { overflow-x: clip; }

[data-theme="dark"] .u-glass {
  /* #ifdef H5 */
  background: rgba(var(--surface-rgb), 0.46);
  /* #endif */
  box-shadow:
    inset 0 1px 0 0 rgba(255, 255, 255, 0.12),
    0 10px 30px -10px rgba(0, 0, 0, 0.6);
}
[data-theme="dark"] .u-glass--hair-b { border-bottom-color: rgba(245, 240, 232, 0.08); }
[data-theme="dark"] .u-glass--hair-t { border-top-color: rgba(245, 240, 232, 0.08); }

@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) .u-glass {
    /* #ifdef H5 */
    background: rgba(var(--surface-rgb), 0.46);
    /* #endif */
    box-shadow:
      inset 0 1px 0 0 rgba(255, 255, 255, 0.12),
      0 10px 30px -10px rgba(0, 0, 0, 0.6);
  }
  :root:not([data-theme="light"]) .u-glass--hair-b { border-bottom-color: rgba(245, 240, 232, 0.08); }
  :root:not([data-theme="light"]) .u-glass--hair-t { border-top-color: rgba(245, 240, 232, 0.08); }
}

/* #ifdef MP-WEIXIN */
/*
 * ============================================================
 * mp-weixin dark mode — auto (follow system) + manual override.
 *
 * Eric's call (2026-07): default follows the WeChat / system theme,
 * plus a manual light/dark/auto picker in Settings (no home-page
 * toggle). H5 flips via html[data-theme] + the CSS token blocks;
 * WXSS has no documentElement and understands neither :root nor
 * :not([attr]) (and one invalid selector in a list drops the whole
 * rule), so mp drives the flip with a plain `.theme-dark` class on
 * the page root — bound via :class="mpThemeClass" (global mixin in
 * main.ts), which resolves to 'theme-dark' whenever useTheme's isDark
 * is true (pref='dark', or pref='auto' + system dark). The class sets
 * the dark tokens on the root <view>; they shadow the inherited light
 * `page {}` tokens and cascade to all descendants. Scoped #ifdef
 * MP-WEIXIN. Values mirror the [data-theme="dark"] block verbatim.
 * ============================================================ */
.theme-dark {
  --ink:         #F0E8D6;
  --ink-soft:    rgba(240, 232, 214, 0.72);
  --ink-quiet:   rgba(240, 232, 214, 0.54);
  --ink-faint:   rgba(240, 232, 214, 0.32);
  --ink-inverse: #1C1A17;
  --ink-placeholder: rgba(240, 232, 214, 0.62);
  --ink-strong:      rgba(240, 232, 214, 0.92);

  --text-primary:   var(--ink);
  --text-secondary: var(--ink-soft);
  --text-tertiary:  var(--ink-soft);
  --text-muted:     var(--ink-quiet);
  --text-faint:     var(--ink-faint);
  --text-subtle:    rgba(240, 232, 214, 0.60);
  --text-disabled:  rgba(240, 232, 214, 0.22);

  --bg-page:    #12100D;
  --bg-elev-1:  #201E1A;
  --bg-elev-2:  #2C2A25;
  --bg-subtle:  #2C2A25;
  --bg-inset:   #383530;

  --canvas:     #12100D;
  --surface:    #201E1A;
  --surface-alt: #2C2A25;
  --parchment:  #0D0C0A;
  --frame:      #34312B;
  --paper:      #201E1A;
  --paper-2:    #2C2A25;
  --paper-3:    #383530;

  --surface-rgb: 32, 30, 26;
  --canvas-rgb:  18, 16, 13;

  --line-hair:  rgba(240, 232, 214, 0.08);
  --line-soft:  rgba(240, 232, 214, 0.12);
  --line-bold:  rgba(240, 232, 214, 0.18);
  --border:        rgba(245, 240, 232, 0.12);
  --border-strong: rgba(245, 240, 232, 0.22);
  --border-hair:   rgba(245, 240, 232, 0.07);

  --brand:       #E47B5F;
  --brand-deep:  #C45A3A;
  --brand-soft:  rgba(228, 123, 95, 0.15);
  --brand-ghost: rgba(228, 123, 95, 0.08);
  --brand-on-soft: var(--brand);

  --campus-blue:      #6A8AC2;
  /* Navy accent as *text* on its own soft fill, the way --brand-on-soft is.
     #6A8AC2 reads 3.38:1 there and needs 4.5; no darkening of the fill can
     close that, so the foreground is what lifts. --campus-blue itself stays
     put because it is also a fill behind white text. */
  --campus-blue-on-soft: #8FA9D6;
  --campus-blue-soft: rgba(106, 138, 194, 0.15);
  --campus-blue-deep: #4A6BA0;
  --campus-blue-surface: #13294B;
  --campus-orange:    #FF7B33;
  --campus-orange-deep: #FF9560;
  --campus-orange-surface: #B33D00;
  --campus-orange-soft: rgba(255, 123, 51, 0.15);
  --campus-blue-chip-bg:     rgba(19, 41, 75, 0.45);
  --campus-blue-chip-border: rgba(106, 138, 194, 0.3);
  --user-card-grad-dark:     linear-gradient(135deg, #1A2540, #2C3E5C);

  --success:      #8BA670;
  --success-soft: rgba(139, 166, 112, 0.15);
  --warning:      #E5B170;
  --warning-text: #E5B170;
  --warning-surface: #8A5A13;
  --warning-soft: rgba(229, 177, 112, 0.15);
  --danger:       #E16D6D;
  --danger-soft:  rgba(224, 102, 102, 0.15);

  --accent-primary:      var(--brand);
  --accent-primary-soft: var(--brand-soft);
  --accent-primary-deep: var(--brand-deep);
  --accent-action:       var(--brand);
  --accent-good:   var(--success);
  --accent-warn:   var(--warning);
  --accent-danger: var(--danger);

  --success-text: #9DB583;
  --board-campus-life:     #8BA2BC;
  --board-settling-market: #8DA96B;
  --board-alumni-career:   #AE97BC;
  --board-events-social:   #C2986A;
  --board-local-deals:     #61ADA2;
  --board-market:          #AD9D89;

  --shadow-hair: inset 0 0 0 0.5px rgba(240, 232, 214, 0.06);
  --shadow-soft: 0 1px 2px rgba(8, 6, 4, 0.6),  0 4px 12px rgba(8, 6, 4, 0.5);
  --shadow-pop:  0 2px 4px rgba(8, 6, 4, 0.7),  0 12px 28px rgba(8, 6, 4, 0.55);
  --shadow-float:0 1px 2px rgba(8, 6, 4, 0.7),  0 24px 56px -16px rgba(8, 6, 4, 0.7);
  --shadow-cta:  0 2px 4px rgba(224, 106, 74, 0.25), 0 12px 28px -8px rgba(224, 106, 74, 0.4);
}
.theme-dark text {
  color: #F0E8D6;
}
.theme-dark .u-glass {
  box-shadow:
    inset 0 1px 0 0 rgba(255, 255, 255, 0.12),
    0 10px 30px -10px rgba(0, 0, 0, 0.6);
}
.theme-dark .u-glass--hair-b { border-bottom-color: rgba(245, 240, 232, 0.08); }
.theme-dark .u-glass--hair-t { border-top-color: rgba(245, 240, 232, 0.08); }
/* #endif */

@media (prefers-reduced-transparency: reduce) {
  .u-glass {
    /* #ifdef H5 */
    background: var(--surface);
    -webkit-backdrop-filter: none;
    backdrop-filter: none;
    /* #endif */
  }
}

/* One-shot list entrance — fade + rise the first time an element
   mounts. `backwards` fill (not `both`) applies the from-state before
   start to avoid a first-frame flash, but does NOT retain the end-
   state, so it can't outrank an :active press transform afterwards. */
@keyframes u-rise {
  from { opacity: 0.65; transform: translateY(6px); }
  to   { opacity: 1; transform: none; }
}
.u-rise { animation: u-rise var(--dur-2, 220ms) var(--ease-warm, ease) backwards; }

/* #ifdef H5 */
/* Staggered list entrance — put .u-stagger on a container whose direct
   children are the cards/rows; each one fades + rises in sequence so a
   list "fans in" instead of popping as one block. The cascade caps at the
   9th child at 160 ms (later items share that delay) so long / paginated lists
   never wait seconds. transform/opacity only = GPU-cheap. The H5 block uses
   the universal selector; WXSS rejects `*`, so the mp twin below targets
   `> view` instead — every stagger container's direct children are views.
   Appended (load-more) rows animate on mount with their nth-child delay;
   already-settled rows are untouched. Honors reduced-motion below. */
.u-stagger > * { animation: u-rise var(--dur-2, 220ms) var(--ease-warm, ease) backwards; }
.u-stagger > *:nth-child(1)  { animation-delay: 0ms; }
.u-stagger > *:nth-child(2)  { animation-delay: 20ms; }
.u-stagger > *:nth-child(3)  { animation-delay: 40ms; }
.u-stagger > *:nth-child(4)  { animation-delay: 60ms; }
.u-stagger > *:nth-child(5)  { animation-delay: 80ms; }
.u-stagger > *:nth-child(6)  { animation-delay: 100ms; }
.u-stagger > *:nth-child(7)  { animation-delay: 120ms; }
.u-stagger > *:nth-child(8)  { animation-delay: 140ms; }
.u-stagger > *:nth-child(9)  { animation-delay: 160ms; }
.u-stagger > *:nth-child(10) { animation-delay: 160ms; }
.u-stagger > *:nth-child(n+11) { animation-delay: 160ms; }
@media (prefers-reduced-motion: reduce) {
  .u-stagger > * { animation: none; }
}
/* #endif */
/* #ifndef H5 */
.u-stagger > view { animation: u-rise var(--dur-2, 220ms) var(--ease-warm, ease) backwards; }
.u-stagger > view:nth-child(1)  { animation-delay: 0ms; }
.u-stagger > view:nth-child(2)  { animation-delay: 20ms; }
.u-stagger > view:nth-child(3)  { animation-delay: 40ms; }
.u-stagger > view:nth-child(4)  { animation-delay: 60ms; }
.u-stagger > view:nth-child(5)  { animation-delay: 80ms; }
.u-stagger > view:nth-child(6)  { animation-delay: 100ms; }
.u-stagger > view:nth-child(7)  { animation-delay: 120ms; }
.u-stagger > view:nth-child(8)  { animation-delay: 140ms; }
.u-stagger > view:nth-child(9)  { animation-delay: 160ms; }
.u-stagger > view:nth-child(10) { animation-delay: 160ms; }
.u-stagger > view:nth-child(n+11) { animation-delay: 160ms; }
@media (prefers-reduced-motion: reduce) {
  .u-stagger > view { animation: none; }
}
/* #endif */

/* Skeleton placeholder — a warm inset block that gently pulses while content
   loads. --bg-inset flips per theme, so it reads on light and dark. Pair with
   a per-list shape (avatar circle, text line) that overrides border-radius. */
.u-sk {
  background: var(--bg-inset);
  border-radius: 6px;
  animation: u-shimmer 1.5s ease-in-out infinite;
}
@keyframes u-shimmer {
  0%, 100% { opacity: 0.55; }
  50% { opacity: 1; }
}
@media (prefers-reduced-motion: reduce) {
  .u-sk { animation: none; }
}

/* Sheet backdrop fade-in — masks are v-if'd, so the dim sweeps in on
   mount (backwards fill = no first-frame flash). Pairs with the warm
   spring slide-up now shared by every bottom sheet. */
@keyframes u-fade-in { from { opacity: 0; } to { opacity: 1; } }
.u-mask-in { animation: u-fade-in var(--dur-2, 220ms) var(--ease-std, ease) backwards; }

@media (prefers-reduced-motion: reduce) {
  .u-rise { animation: none; }
  .u-mask-in { animation: none; }
}

/* ============================================================
 * Global tactile press — every button-like surface shrinks a
 * touch on tap and settles back on the warm curve, so the whole
 * app feels responsive ("丝滑"). On H5 :active arms on tap (uni
 * @click attaches the listener that enables it); on mp-weixin
 * :active never fires on view components — the press there is
 * hover-class="u-mp-pressed" (see the #ifndef H5 block below).
 * transform/opacity only = GPU-cheap + WXSS-safe.
 * Honors prefers-reduced-motion. The warm settle (ease-warm)
 * on release is what reads as silky vs. a flat linear snap.
 * ============================================================ */
.u-btn, .u-btn-primary, .u-btn-brand, .u-btn-ink, .u-btn-ghost,
.u-chip, .u-press, .tap,
[role="button"], button, uni-button {
  transition:
    transform 170ms var(--ease-warm, cubic-bezier(0.2, 0.8, 0.2, 1)),
    box-shadow var(--dur-2, 220ms) var(--ease-warm, cubic-bezier(0.2, 0.8, 0.2, 1)),
    background var(--dur-1, 120ms) var(--ease-std, ease),
    opacity var(--dur-1, 120ms) var(--ease-std, ease);
  -webkit-tap-highlight-color: transparent;
}
.u-chip:active, .u-press:active, .tap:active,
[role="button"]:active, button:active, uni-button:active,
.u-btn-primary:active, .u-btn-brand:active, .u-btn-ink:active, .u-btn-ghost:active {
  transform: scale(0.98);
}
@media (prefers-reduced-motion: reduce) {
  .u-anim-heart-pop { animation: none; }
  .u-btn, .u-btn-primary, .u-btn-brand, .u-btn-ink, .u-btn-ghost,
  .u-chip, .u-press, .tap, [role="button"], button, uni-button { transition: none; }
  .u-chip:active, .u-press:active, .tap:active, [role="button"]:active,
  button:active, uni-button:active,
  .u-btn-primary:active, .u-btn-brand:active, .u-btn-ink:active, .u-btn-ghost:active { transform: none; }
}

/* #ifndef H5 */
/* mp press: :active never fires on view components — WeChat's pressed-state
   mechanism is hover-class. Components opt in with hover-class="u-mp-pressed"
   (UButton root, CustomTabBar tabs). The base transition rule above contains
   [role="button"], an attribute selector WXSS rejects — and one invalid
   selector drops the WHOLE rule — so mp gets its own WXSS-safe copy here.
   Also strip the native <button> hairline WeChat draws via ::after on the
   4 form pages. */
.u-btn, .u-chip, .u-press, .tap, .tab, button {
  transition: transform 170ms var(--ease-warm, cubic-bezier(0.2, 0.8, 0.2, 1));
}
.u-mp-pressed {
  transform: scale(0.98);
}
button::after {
  border: none;
}
/* #endif */

/* ============================================================
 * Adaptive shell contract (iPad + Mac, ≥768px) — adaptive.css.
 *
 * Phones unchanged: the bottom CustomTabBar owns nav and the rail
 * stays display:none. From 768px up, AppSidebar.vue mounts as a
 * fixed left rail (replacing the old top DesktopNav); any page that
 * opts in with `.has-sidebar` on its root reserves the rail width
 * with padding-left, so its content flows in the remaining column
 * (multi-col feed / two-pane messages / centered reading panes are
 * handled per-page). One source of truth for the rail width so the
 * sidebar and the reservation can never drift apart.
 * ============================================================ */
/* #ifdef H5 */
/* H5-only: WXSS drops :root so the 240px FALLBACK applied on mp — WeChat
   on iPad exceeds 768px and tab pages grew a dead left band. */
:root { --sidebar-w: 240px; }
@media (min-width: 768px) {
  .has-sidebar { padding-left: var(--sidebar-w, 240px); box-sizing: border-box; }
}

/* Secondary routes share the same outer canvas as primary tabs. Reading
   surfaces are bounded independently of the viewport/desktop navigation. */
.secondary-content { width: 100%; min-width: 0; box-sizing: border-box; }
.secondary-page.secondary-page--post > .secondary-content { display: flex; flex-direction: column; flex: 1; min-height: 0; }
@media (min-width: 768px) {
  .page.secondary-page.has-sidebar { max-width: none; margin: 0; width: 100%; padding-left: var(--sidebar-w, 240px); padding-right: 0; }
  .secondary-page > .secondary-content {
    width: calc(100% - 48px); max-width: 1040px; margin: 24px auto;
  }
  .secondary-page .secondary-content > .header,
  .secondary-page .secondary-content > .page-header {
    min-height: 64px; padding: 12px 20px; box-sizing: border-box;
    border-radius: 16px 16px 0 0;
  }
  .secondary-page .header-title { font-size: 22px; line-height: 1.4; }
  .secondary-page .back-btn { min-width: 40px; min-height: 40px; flex-shrink: 0; }
  .secondary-page .secondary-content > .section { border-radius: 14px; overflow: hidden; }
  .secondary-page.secondary-page--form > .secondary-content,
  .secondary-page.secondary-page--reading > .secondary-content { max-width: 880px; }
  .secondary-page.secondary-page--catalog > .secondary-content,
  .secondary-page.secondary-page--seller > .secondary-content { max-width: 1360px; }
  .secondary-page.secondary-page--catalog .grid { grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 16px; padding: 20px; }
  .secondary-page.secondary-page--seller .items-grid { grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: 16px; margin: 20px 0; }
  .secondary-page.secondary-page--seller .grid-item { overflow: hidden; border-radius: 14px; }
  .secondary-page.secondary-page--seller .seller-section { border-radius: 0 0 16px 16px; padding: 32px 24px; }
  .secondary-page.secondary-page--seller .seller-tabs { margin-top: 24px; padding: 14px; border-radius: 14px; }
  .secondary-page.secondary-page--seller .st-chip { flex: 0 1 180px; height: 40px; }
  .secondary-page.secondary-page--post > .secondary-content { max-width: 1040px; overflow: hidden; border-radius: 16px; }
  .secondary-page.secondary-page--post .body { background: var(--bg-elev-1); }
  .secondary-page.secondary-page--post .images { max-width: 720px; margin-left: auto; margin-right: auto; }
}
@media (min-width: 1180px) {
  .secondary-page.secondary-page--seller > .secondary-content {
    display: grid; grid-template-columns: 300px minmax(0, 1fr); gap: 20px 28px; align-items: start;
  }
  .secondary-page.secondary-page--seller .secondary-content > .header { grid-column: 1 / -1; border-radius: 16px; }
  .secondary-page.secondary-page--seller .seller-section { grid-column: 1; grid-row: 2 / span 2; border-radius: 16px; position: sticky; top: 24px; }
  .secondary-page.secondary-page--seller .seller-tabs { grid-column: 2; margin-top: 0; }
  .secondary-page.secondary-page--seller [role="tabpanel"] { grid-column: 2; min-width: 0; }
  .secondary-page.secondary-page--seller .items-grid { margin-top: 0; }
}
/* #endif */

/* #ifdef H5 */
/* Native confirmations must cover the composer (1100) and its item picker
 * (1200), including the draft decision shown before closing the composer. */
uni-modal { z-index: 1400; }
/* So must a toast, which would lie behind the reply sheet (1101) and the photo viewer (1300). Only below
 * 768 px does .page-lock keep the page, with its sheets, below it. */
uni-toast { z-index: 1350; }
/* A menu must cover the reply sheet it opens from, and stay below what its entries lead to: the
 * confirmations above and the console's reason dialog (1200). uni gives its host no position. */
uni-actionsheet { position: relative; z-index: 1150; }
.uni-modal .uni-modal__textarea {
  height: 86px;
  font-family: inherit;
  font-size: 16px;
  line-height: 22px;
  overscroll-behavior: contain;
}
/* A dialog is drawn in the app's theme, and its words wrap whole: uni's own file paints it white with grey lines
 * and breaks words anywhere. The host element in front wins over that file. */
uni-modal .uni-modal { background-color: var(--bg-elev-1); }
uni-modal .uni-modal__title { color: var(--ink); word-break: normal; overflow-wrap: anywhere; }
uni-modal .uni-modal__bd { color: var(--text-muted); word-break: normal; overflow-wrap: anywhere; }
uni-modal .uni-modal__ft:after,
uni-modal .uni-modal__btn:after { color: var(--line-hair); border-color: var(--line-hair); }
uni-modal .uni-modal__textarea { background-color: var(--bg-subtle); color: var(--ink); }
/* uni writes the button colours into their style attribute, in the dark colours the pages pass. */
uni-modal .uni-modal__btn_default { color: var(--text-muted) !important; }
[data-theme="dark"] uni-modal .uni-modal__btn_primary { color: var(--ink) !important; }
[data-theme="dark"] uni-modal .uni-modal__btn_primary[style*="181, 51, 51"],
[data-theme="dark"] uni-modal .uni-modal__btn_primary[style*="192, 57, 43"] { color: var(--danger) !important; }
[data-theme="dark"] uni-modal .uni-modal__btn_primary[style*="212, 146, 60"] { color: var(--warning-text) !important; }
[data-theme="dark"] uni-modal .uni-modal__btn_primary[style*="82, 122, 69"] { color: var(--success) !important; }
@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) uni-modal .uni-modal__btn_primary { color: var(--ink) !important; }
  :root:not([data-theme="light"]) uni-modal .uni-modal__btn_primary[style*="181, 51, 51"],
  :root:not([data-theme="light"]) uni-modal .uni-modal__btn_primary[style*="192, 57, 43"] { color: var(--danger) !important; }
  :root:not([data-theme="light"]) uni-modal .uni-modal__btn_primary[style*="212, 146, 60"] { color: var(--warning-text) !important; }
  :root:not([data-theme="light"]) uni-modal .uni-modal__btn_primary[style*="82, 122, 69"] { color: var(--success) !important; }
}
/*
 * uni-app's H5 picker popup ships at z-index 999, which puts it UNDER any
 * in-app bottom sheet (ChatThread's offer/meetup sheets sit at 1000/1001).
 * Net effect: opening the meetup time picker from a sheet rendered the
 * popup dimmed behind the sheet mask, and tapping 完成/取消 hit the mask
 * instead — closing the whole sheet and eating the picked spot/date.
 * Pickers are a modal-on-top-of-modal; they must beat every app sheet.
 * (The popup is teleported to the uni-app root, NOT kept inside the
 * <uni-picker> element — selector must be the bare class.)
 */
.uni-picker-container { z-index: 1100 !important; }
/* A tablet's wheel picker can be wider than the control next to the right
 * edge. uni's anchored popover then puts Done outside the viewport. Keep the
 * date/time wheels and their actions in a bounded central dialog on H5. */
@media (min-width: 768px) {
  .uni-picker-container[class*="uni-date-"] .uni-picker-custom,
  .uni-picker-container[class*="uni-time-"] .uni-picker-custom {
    position: fixed !important;
    left: 50% !important;
    top: 50% !important;
    right: auto !important;
    bottom: auto !important;
    width: min(360px, calc(100vw - 32px)) !important;
    max-height: calc(100dvh - 32px);
    transform: translate(-50%, -50%) !important;
  }
}

/*
 * QA6 r7 — warm the native H5 action sheet (long-press → 置顶/免打扰/标记已读/
 * 删除, chat more-actions, report menus). uni ships it bare system-default
 * (flat rgb(252,252,253) card, 5px radius, 18px black rows, no separators) — Eric:
 * "太素". Re-skin to the app's bottom-sheet language: rounded elevated cards,
 * generous rows, hairline separators, themed ink + active state, quieter Cancel.
 * uni teleports the sheet to the document root (outside page scope) and sets some
 * inline styles, so this is a GLOBAL block with !important. CSS vars cascade from
 * :root, so it auto-adapts to dark theme. (mp uses the OS-native sheet — H5 only.)
 */
.uni-actionsheet__mask { background: rgba(28, 22, 16, 0.42) !important; }
.uni-actionsheet__menu,
.uni-actionsheet__action {
  background: var(--bg-elev-1) !important;
  border-radius: 16px !important;
  overflow: hidden;
  box-shadow: 0 10px 34px rgba(40, 30, 20, 0.16);
}
.uni-actionsheet__action { margin-top: 8px !important; }
.uni-actionsheet__cell {
  color: var(--text-primary) !important;
  font-size: 16px !important;
  font-weight: 500 !important;
  padding: 15px 16px !important;
  position: relative;
  transition: background 0.12s ease;
}
.uni-actionsheet__cell:active { background: var(--paper-2) !important; }
/* hairline between stacked menu rows (skip the last) */
.uni-actionsheet__menu .uni-actionsheet__cell:not(:last-child)::after {
  content: ''; position: absolute; left: 16px; right: 16px; bottom: 0;
  height: 0.5px; background: var(--line-hair);
}
/* optional title row (when an action sheet passes one) reads as a quiet caption */
.uni-actionsheet__title {
  color: var(--ink-quiet) !important;
  font-size: 13px !important;
  padding: 14px 16px !important;
}
/* the Cancel group stands apart — quieter ink, a touch heavier */
.uni-actionsheet__action .uni-actionsheet__cell {
  color: var(--ink-quiet) !important;
  font-weight: 600 !important;
}

/* ============================================================
 * Reduced motion, for everything the named guards above miss.
 *
 * Those guards name our own primitives (.u-rise, .u-sk, .u-stagger)
 * at class specificity. A page's scoped rule compiles to
 * `.spinner[data-v-1a2b3c]`, which outranks them — so the loading
 * spinners, the home shimmer, the typing blink and every entrance
 * keyframe declared inside an SFC kept animating for a user who
 * asked the OS to stop. `*` plus !important is the only thing that
 * wins against an attribute selector we do not control.
 *
 * 0.01ms rather than `none`: animations and transitions still fire
 * their events and still apply their fill state, so anything that
 * waits on transitionend or animates in from opacity 0 lands where
 * it should — instantly. iteration-count: 1 is what actually stops
 * the infinite ones.
 *
 * Inside the H5 block already: WeChat has no API that reports this
 * preference, so there is nothing for mp to honour.
 * ============================================================ */
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    animation-delay: 0ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    transition-delay: 0ms !important;
    scroll-behavior: auto !important;
  }
}
/* #endif */
</style>

<style>
/* #ifdef H5 */
/* The framework only sets max-width/max-height, leaving smaller originals at
   their intrinsic pixel size even inside a full-screen viewer. */
#u-a-p > div { z-index: 1300 !important; background: rgba(15,15,15,.96) !important; }
#u-a-p img { width: 100%; height: 100%; object-fit: contain; box-sizing: border-box; padding: 48px 12px; }
#u-a-p [role="button"][aria-label] { margin-top: env(safe-area-inset-top,0px); margin-right: 8px; border-radius: 22px; background: rgba(255,255,255,.1); }
@media(min-width:768px){ #u-a-p img { padding: 48px 72px; } }
/* #endif */
</style>
