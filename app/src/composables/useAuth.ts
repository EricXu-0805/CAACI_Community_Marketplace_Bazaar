import { ref, computed } from 'vue'
import {
  useSupabase,
  prepareSupabaseAuthPersistence,
  failClosedSupabaseSignOut,
  canAcceptSupabaseAuthSession,
} from './useSupabase'
import { useModeration } from './useModeration'
import {
  deviceFingerprintHash,
  deviceUASnippet,
  isExpectedFingerprintDeferral,
} from '../utils/fingerprint'
import { passwordValid } from '../utils'
import { checkContent, isReservedNickname, remoteModerate } from '../utils/contentSafety'
import { addBreadcrumb, captureAuthFailure, captureException } from '../utils/sentry'
import { safeAvatarUrl, sanitizeProfileResource } from '../utils/publicResource'
import type { Profile } from '../types'
import {
  captureAccountIdentityGeneration,
  captureAccountRequest,
  getActiveAccountId,
  isAccountRequestCurrent,
  isAccountIdentityGenerationCurrent,
  isAccountTransitionCurrent,
  transitionAccount,
  type AccountRequestToken,
} from './accountScope'
import {
  isDefinitiveMutationRejection,
  mutationCommitState,
  mutationOutcomeError,
} from '../api/mutationCommit'
import { reconcileAccountPrivateStorage } from '../api/accountLocalPrivacy'
import { freshWechatCode, wechatAccountRequest } from '../api/wechatAccountLink'
import {
  buildLoginRoute,
  loginReturnRouteFromPage,
  stageLoginReturnIntent,
  type LoginReturnAction,
} from '../api/navigationIntent'

const currentUser = ref<Profile | null>(null)
const isLoggedIn = computed(() => !!currentUser.value)
const loading = ref(false)
export type AuthState = 'initializing' | 'authenticated' | 'anonymous' | 'unavailable'
const authState = ref<AuthState>('initializing')
const authInitialized = computed(() => authState.value !== 'initializing')
export type ProfileLoadState = 'idle' | 'loading' | 'ready' | 'error'
const profileLoadState = ref<ProfileLoadState>('idle')
const profileLoadError = ref<unknown>(null)

let authSubscription: { unsubscribe: () => void } | null = null
let authInitPromise: Promise<void> | null = null
let authInitInFlight = false
let authReadVersion = 0
let authAuthorityVersion = 0
let lastAuthInitAt = 0
let initialAnonymousBroadcastComplete = false
let profileRetryPromise: Promise<boolean> | null = null
let profileRetryForUser: string | null = null
let lastProfileRetryAt = 0

const PROFILE_RETRY_DELAYS_MS = [0, 350, 1100] as const
const PROFILE_RETRY_COOLDOWN_MS = 3000
const AUTH_RETRY_COOLDOWN_MS = 3000

function hasOwn(value: object, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(value, key)
}

function isGateCompleteProfile(value: unknown, userId: string): value is Profile {
  if (!value || typeof value !== 'object') return false
  const row = value as Record<string, unknown>
  return row.id === userId
    && typeof row.nickname === 'string'
    && hasOwn(row, 'tos_version')
    && hasOwn(row, 'suspension_level')
    && typeof row.suspension_level === 'number'
    && hasOwn(row, 'suspended_until')
}

let resolveAuthReady: ((state: AuthState) => void) | null = null
let authReadyPromise = new Promise<AuthState>((resolve) => { resolveAuthReady = resolve })

function beginAuthTransition() {
  if (authState.value === 'initializing') return
  authState.value = 'initializing'
  authReadyPromise = new Promise<AuthState>((resolve) => { resolveAuthReady = resolve })
}

function settleAuthState(state: Exclude<AuthState, 'initializing'>) {
  authState.value = state
  resolveAuthReady?.(state)
  resolveAuthReady = null
}

function awaitAuthReady(): Promise<AuthState> {
  if (authState.value !== 'initializing') return Promise.resolve(authState.value)
  return authReadyPromise
}

async function withAuthInitTimeout<T>(promise: PromiseLike<T>, timeoutMs = 10000): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | null = null
  try {
    return await Promise.race([
      promise,
      new Promise<T>((_, reject) => {
        timer = setTimeout(() => reject(new Error('auth_init_timeout')), timeoutMs)
      }),
    ])
  } finally {
    if (timer) clearTimeout(timer)
  }
}

/*
 * Race-guard counter for concurrent fetchProfile calls. On cold start, init()
 * fires fetchProfile twice concurrently — once from onAuthStateChange's
 * INITIAL_SESSION event and once from getSession() resolution. Without this
 * guard, the slower call's failure path could overwrite the faster call's
 * success on currentUser, hiding the entire isLoggedIn-gated UI until app
 * full-quit + reopen rebuilds the JS module. Mirrors the requestId pattern
 * in composables/useItems.ts and composables/usePlaza.ts.
 */
let latestProfileRequestId = 0

const ALLOWED_PROFILE_FIELDS = ['nickname', 'avatar_url', 'bio', 'location', 'status_text', 'status_emoji'] as const
type AllowedProfileUpdate = Partial<Pick<Profile, typeof ALLOWED_PROFILE_FIELDS[number]>>

function sanitizeStatus(raw: string, maxLen: number): string {
  return raw
    .replace(/<[^>]*>/g, '')
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLen)
}

export function useAuth() {
  const { supabase } = useSupabase()

  function reconcileLocalPrivacy(nextUserId: string | null, previousUserId: string | null) {
    const result = reconcileAccountPrivateStorage(nextUserId, previousUserId)
    // A device with no local storage reports every key as unresolved on every
    // page load, which drowned the real signal: 80% of production Sentry volume
    // was crawlers, and one fast crawl trips the >10-events-in-5-minutes alert.
    if (result.deviceStorageUnavailable) return
    if (result.unresolvedKeys.length > 0 || !result.ownerRecorded) {
      const error = new Error('account_private_storage_cleanup_unverified')
      captureException(error, {
        tags: { source: 'auth-account-private-storage', cleanup_attempted: String(result.cleanupAttempted) },
        extra: { unresolvedKeys: result.unresolvedKeys },
        level: 'warning',
      })
    }
  }

  async function applySession(
    session: { user: { id: string } } | null,
    options: { settle: boolean; forceAnonymous?: boolean; source: string }
  ) {
    if (session?.user && !canAcceptSupabaseAuthSession()) {
      throw new Error('auth_session_boundary_superseded')
    }
    // Any authoritative session (including direct sign-in) supersedes a
    // snapshot read that started earlier, even when the user id is unchanged.
    authAuthorityVersion += 1
    if (!session?.user) {
      // Invalidate both profile requests and every account-scoped request
      // before clearing refs.  A completion already queued in the microtask
      // queue can no longer restore the previous identity after sign-out.
      latestProfileRequestId += 1
      profileRetryPromise = null
      profileRetryForUser = null
      const previousUserId = getActiveAccountId()
      const forceInitialAnonymous = !initialAnonymousBroadcastComplete
      // Consume the one-shot before notifying listeners. An explicit sign-out
      // and getSession can both confirm anonymous ownership; marking it first
      // also makes two concurrently-started applySession tasks safe.
      if (forceInitialAnonymous) initialAnonymousBroadcastComplete = true
      const anonymousGeneration = transitionAccount(
        null,
        // A cold start can restore page/composable refs from account-owned
        // storage before Supabase has proved that there is no session.  The
        // first authoritative anonymous handshake must therefore emit a
        // transition even though accountScope also starts at null; otherwise
        // mounted page-local state that is not in the storage reset registry
        // can keep the previous device owner's data after storage is erased.
        options.forceAnonymous === true
          || previousUserId !== null
          || forceInitialAnonymous,
      )
      currentUser.value = null
      profileLoadState.value = 'idle'
      profileLoadError.value = null
      reconcileLocalPrivacy(null, previousUserId)
      if (
        options.settle
        && isAccountTransitionCurrent(anonymousGeneration, null)
      ) settleAuthState('anonymous')
      return
    }

    const userId = session.user.id
    const previousUserId = getActiveAccountId()
    const identityChanged = previousUserId !== userId
    if (identityChanged) {
      beginAuthTransition()
      latestProfileRequestId += 1
      profileRetryPromise = null
      profileRetryForUser = null
      currentUser.value = null
      profileLoadState.value = 'idle'
      profileLoadError.value = null
      transitionAccount(userId)
      reconcileLocalPrivacy(userId, previousUserId)
    }

    // useI18n resolves device/system language before auth is necessarily
    // ready. Once this session owns accountScope, mirror that existing choice
    // to the per-user email preference. The dynamic import avoids making the
    // auth module and its mini-program bootstrap path depend on i18n eagerly.
    // Every authenticated auth event is a retry opportunity; useI18n only
    // deduplicates a write after Supabase confirms it without an RPC error.
    const accountToken = captureAccountRequest(userId)
    void import('./useI18n').then(({ syncActiveAccountEmailLanguage }) => {
      if (!isAccountRequestCurrent(accountToken)) return
      return syncActiveAccountEmailLanguage()
    }).catch(() => {})

    try {
      /*
       * preserveCurrent, because this runs on every auth event — including the
       * background TOKEN_REFRESHED that fires roughly hourly. Without it the
       * refresh cleared currentUser and set profileLoadState to 'loading'
       * before the first request left the device, App.vue's gate treats any
       * non-'ready' state as profile-recovery, and a browsing user with a
       * perfectly valid session was reLaunched off their page ~26 s into a
       * flaky connection. It only preserves a row we already hold for this same
       * user, and a final failure after all retries still clears it and routes.
       */
      await ensureProfileReady({ force: true, preserveCurrent: true })
    } catch (err) {
      console.warn('[auth] fetch profile failed')
      captureException(err, { tags: { source: `fetchProfile-${options.source}` } })
    } finally {
      if (options.settle && isAccountRequestCurrent(accountToken)) {
        // Session and profile readiness are separate states. A valid session
        // may settle as authenticated after a profile failure, but App.vue then
        // routes only to the fail-closed recovery surface until the complete
        // gate-bearing row is fetched.
        settleAuthState('authenticated')
      }
    }

    if (isAccountRequestCurrent(accountToken)) {
      recordFingerprint().catch(() => {})
    }
  }

  function subscribeToAuth() {
    if (authSubscription) return
    const { loadBlockedIds } = useModeration()

    /*
     * Wire onAuthStateChange BEFORE getSession so the listener is
     * already attached when getSession's INITIAL_SESSION event fires.
     * Prior order called getSession twice with onAuthStateChange in
     * between — two network round-trips on cold start (worse on mp
     * where each is ~1 s) and a window where TOKEN_REFRESHED could
     * fire and trigger a third fetchProfile.
     */
    try {
      const { data } = supabase.auth.onAuthStateChange((event, session) => {
        // auth-js also emits INITIAL_SESSION(null) when reading/refreshing the
        // stored session fails, without passing that error to the listener.
        // Only a successful getSession(null) or an explicit SIGNED_OUT proves
        // anonymous ownership; do not erase drafts on that ambiguous event.
        if (!session?.user && event !== 'SIGNED_OUT') return
        if (session?.user && !canAcceptSupabaseAuthSession()) return
        const sessionTask = applySession(session, {
          // An event owns its readiness barrier. A stalled getSession must
          // neither hold a complete event hostage nor settle its profile early.
          settle: true,
          forceAnonymous: event === 'SIGNED_OUT',
          source: `authchange-${String(event).toLowerCase()}`,
        })
        const accountToken = session?.user ? captureAccountRequest(session.user.id) : null
        void sessionTask.then(() => {
          if (isAccountRequestCurrent(accountToken)) {
            void loadBlockedIds().then(result => {
              if (!result.ok && result.reason === 'load_failed') {
                console.warn('loadBlockedIds failed after auth change')
                if (result.error) captureException(result.error, { tags: { source: 'authchange-blocks' } })
              }
            }).catch(err => {
              console.warn('[auth] load blocked accounts failed')
              captureException(err, { tags: { source: 'authchange-blocks' } })
            })
          }
        }).catch(err => {
          console.warn('[auth] state application failed')
          captureException(err, { tags: { source: 'authchange-apply' } })
        })
      })
      authSubscription = data.subscription
    } catch (err) {
      console.warn('[auth] state listener setup failed')
    }
  }

  async function initializeAuth(readVersion: number) {
    subscribeToAuth()
    const authorityVersion = authAuthorityVersion
    const isCurrentRead = () => readVersion === authReadVersion
      && authorityVersion === authAuthorityVersion
    let failureReported = false
    const unavailable = (error: unknown) => {
      if (!isCurrentRead()) return
      if (!failureReported) {
        failureReported = true
        console.warn('[auth] session bootstrap unavailable')
        captureException(error, { tags: { source: 'getSession-init' } })
      }
      // A deadline/read failure proves neither anonymous nor signed out.
      // Leave account ownership unreconciled: existing private readers deny
      // access to owned drafts until a real session/anonymous result arrives.
      settleAuthState('unavailable')
    }
    try {
      // Observe the original read, not only Promise.race's winning value.
      // A late result can recover unless an event, sign-out, or retry already
      // superseded it. Consume late errors too, without an unhandled rejection.
      const sessionTask = Promise.resolve(supabase.auth.getSession()).then(async ({ data, error }) => {
        if (!isCurrentRead()) return
        if (error) throw error
        await applySession(data.session, { settle: true, source: 'init' })
      }).catch(unavailable)
      await withAuthInitTimeout(sessionTask)
    } catch (error) {
      unavailable(error)
    }
  }

  function init(): Promise<void> {
    if (authInitPromise && (
      authInitInFlight
      || authState.value !== 'unavailable'
      || Date.now() - lastAuthInitAt < AUTH_RETRY_COOLDOWN_MS
    )) return authInitPromise
    lastAuthInitAt = Date.now()
    authInitInFlight = true
    const readVersion = ++authReadVersion
    beginAuthTransition()
    const task = initializeAuth(readVersion).finally(() => {
      if (readVersion === authReadVersion) authInitInFlight = false
    })
    // Successful initialization remains idempotent. Unavailable attempts may
    // be retried explicitly or on foreground, sharing the existing listener.
    authInitPromise = task
    return task
  }

  async function recordFingerprint() {
    try {
      const hash = await deviceFingerprintHash()
      const ua   = deviceUASnippet()
      if (!hash || !/^[0-9a-f]{64}$/.test(hash)) return
      // supabase.rpc resolves with { error } rather than throwing, so the catch
      // below never saw a server-side failure. record_fingerprint returned 500
      // on every sign-in for any profile at the 20-hash cap and nothing said so.
      const response = await supabase
        .rpc('record_fingerprint', {
          fp_hash_in: hash,
          ua_snippet_in: ua,
        })
        .retry(false)
      if (response.error && isExpectedFingerprintDeferral(response)) {
        addBreadcrumb({
          category: 'auth',
          message: 'fingerprint_write_deferred',
          level: 'info',
        })
        return
      }
      if (response.error) {
        console.warn('[auth] fingerprint record rejected')
        captureException(response.error, { tags: { source: 'auth-record-fingerprint' } })
      }
    } catch (err) {
      console.warn('[auth] fingerprint record failed')
      captureException(err, { tags: { source: 'auth-record-fingerprint' } })
    }
  }

  async function fetchProfile(userId: string): Promise<boolean> {
    /*
     * Race-guarded against the dual-invocation pattern in init() above:
     * onAuthStateChange's INITIAL_SESSION and getSession() both fire
     * fetchProfile on cold start. requestId is captured at entry and
     * rechecked after every await; on mismatch we abandon the write so
     * the slower call cannot clobber the faster call's authoritative
     * state. See latestProfileRequestId comment at module top.
     */
    const requestId = ++latestProfileRequestId
    const accountToken = captureAccountRequest(userId)
    const controller = new AbortController()

    try {
      // Keep the deadline inside fetchProfile. Wrapping fetchProfile itself in
      // Promise.race lets its original async body continue after the caller has
      // timed out and can repopulate currentUser after the retry loop entered
      // the fail-closed error state. The abort also releases the underlying H5
      // fetch / mini-program request instead of leaving three orphaned reads.
      const { data, error, status } = await withAuthInitTimeout(
        supabase.rpc('get_my_profile').abortSignal(controller.signal),
        6000,
      )
      if (requestId !== latestProfileRequestId || !isAccountRequestCurrent(accountToken)) return false

      if (error) throw Object.assign(error, { status })
      if (isGateCompleteProfile(data, userId)) {
        currentUser.value = sanitizeProfileResource(data as Profile)
        return true
      }
      // Never substitute the public profile projection here. It intentionally
      // omits suspension and consent fields; treating it as authoritative lets
      // an RPC outage erase the very values used by the global access gate.
      const incomplete: any = new Error('profile_gate_fields_unavailable')
      incomplete.code = 'PROFILE_INCOMPLETE'
      throw incomplete
    } catch (err) {
      if (requestId !== latestProfileRequestId || !isAccountRequestCurrent(accountToken)) return false
      throw err
    } finally {
      controller.abort()
    }
  }

  async function loadProfileWithRetry(
    userId: string,
    options: { preserveCurrent?: boolean } = {},
  ): Promise<boolean> {
    const accountToken = captureAccountRequest(userId)
    const preserveCurrent = options.preserveCurrent === true
      && profileLoadState.value === 'ready'
      && currentUser.value?.id === userId
    // Foreground authority refreshes keep the last complete profile visible
    // while retries are in flight. A final failure still clears it and enters
    // the fail-closed recovery route below.
    if (!preserveCurrent) {
      currentUser.value = null
      profileLoadState.value = 'loading'
    }
    profileLoadError.value = null
    let lastError: unknown = new Error('profile_load_failed')

    for (const delayMs of PROFILE_RETRY_DELAYS_MS) {
      if (delayMs > 0) await new Promise(resolve => setTimeout(resolve, delayMs))
      if (!isAccountRequestCurrent(accountToken)) return false
      try {
        const loaded = await fetchProfile(userId)
        if (!isAccountRequestCurrent(accountToken)) return false
        if (loaded && (currentUser.value as Profile | null)?.id === userId) {
          profileLoadState.value = 'ready'
          profileLoadError.value = null
          return true
        }
      } catch (error) {
        lastError = error
      }
    }

    if (!isAccountRequestCurrent(accountToken)) return false
    currentUser.value = null
    profileLoadState.value = 'error'
    profileLoadError.value = lastError
    addBreadcrumb({
      category: 'auth',
      level: 'error',
      message: 'Complete gate-bearing profile unavailable',
      data: { userId },
    })
    throw lastError
  }

  function ensureProfileReady(
    options: { force?: boolean; preserveCurrent?: boolean } = {},
  ): Promise<boolean> {
    const userId = getActiveAccountId()
    if (!userId) return Promise.resolve(false)
    if (
      !options.force
      && profileLoadState.value === 'ready'
      && currentUser.value?.id === userId
    ) return Promise.resolve(true)
    if (profileRetryPromise && profileRetryForUser === userId) return profileRetryPromise
    if (
      !options.force
      && profileLoadState.value === 'error'
      && Date.now() - lastProfileRetryAt < PROFILE_RETRY_COOLDOWN_MS
    ) return Promise.resolve(false)

    lastProfileRetryAt = Date.now()
    profileRetryForUser = userId
    const task = loadProfileWithRetry(userId, {
      preserveCurrent: options.preserveCurrent,
    })
    profileRetryPromise = task
    return task.finally(() => {
      if (profileRetryPromise === task) {
        profileRetryPromise = null
        profileRetryForUser = null
      }
    })
  }

  async function refreshProfile() {
    await ensureProfileReady({ force: true, preserveCurrent: true })
  }

  async function signUp(email: string, password: string, nickname: string) {
    loading.value = true
    try {
      // Backstop the client password policy (the UI gates first). Tag the
      // error with the gotrue weak_password code so callers localize it.
      if (!passwordValid(password)) {
        const e: any = new Error('Password does not meet the policy')
        e.code = 'weak_password'
        throw e
      }

      // Email confirmation now uses a 6-digit OTP code (verifyOtp), not a magic
      // link — so no emailRedirectTo. The login page shows an in-app code panel
      // after sign-up; the "Confirm signup" Supabase template must render
      // {{ .Token }}. See supabase/email-templates/README.md. (Mail scanners
      // pre-fetch single-use links, which made the link flow read "expired" on
      // an instant click — the same failure that moved password reset to OTP.)
      await prepareSupabaseAuthPersistence()
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { nickname },
        },
      })
      if (error) throw error
      if (data.session?.user) {
        await applySession(data.session, { settle: true, source: 'signup' })
      }
      return { data, error: null }
    } catch (error: any) {
      captureAuthFailure(error, 'auth-signup')
      return { data: null, error }
    } finally {
      loading.value = false
    }
  }

  async function signIn(email: string, password: string) {
    loading.value = true
    try {
      await prepareSupabaseAuthPersistence()
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      })
      if (error) throw error
      if (data.session?.user) {
        // Do not return success while the previous account can still be on
        // screen. This also makes post-login navigation wait for the profile
        // needed by the suspension/re-consent gate.
        await applySession(data.session, { settle: true, source: 'signin' })
      }
      return { data, error: null }
    } catch (error: any) {
      captureAuthFailure(error, 'auth-signin')
      return { data: null, error }
    } finally {
      loading.value = false
    }
  }

  async function signInWithWeChat(options: { createAccount?: boolean; linkCode?: string; confirmation?: string; isCurrent?: () => boolean } = {}): Promise<{ data: any; error: any }> {
    // #ifndef MP-WEIXIN
    return { data: null, error: new Error('wechat_login_only_available_on_mp_weixin') }
    // #endif
    // #ifdef MP-WEIXIN
    if (loading.value || getActiveAccountId()) return { data: null, error: new Error('account_changed') }
    const identityGeneration = captureAccountIdentityGeneration()
    loading.value = true
    try {
      const code = await freshWechatCode()
      if (!isAccountIdentityGenerationCurrent(identityGeneration, null) || options.isCurrent?.() === false) throw new Error('account_changed')
      const linking = !!options.linkCode && !!options.confirmation
      const payload = await wechatAccountRequest(linking ? 'link_confirm' : 'login', {
        js_code: code,
        ...(linking ? { link_code: options.linkCode, confirmation: options.confirmation } : { create_account: options.createAccount === true }),
      })
      if (!isAccountIdentityGenerationCurrent(identityGeneration, null) || options.isCurrent?.() === false) throw new Error('account_changed')
      if (typeof payload.access_token !== 'string' || payload.access_token.length < 16
        || typeof payload.refresh_token !== 'string' || payload.refresh_token.length < 12 || payload.refresh_token.length > 16_384
        || /[\s\u0000-\u001F\u007F]/.test(payload.refresh_token)
        || typeof payload.user?.id !== 'string') throw new Error('invalid_session')

      await prepareSupabaseAuthPersistence()
      if (!isAccountIdentityGenerationCurrent(identityGeneration, null) || options.isCurrent?.() === false) throw new Error('account_changed')
      const { data: sessionData, error } = await supabase.auth.setSession({
        access_token: payload.access_token,
        refresh_token: payload.refresh_token,
      })
      if (error) throw error
      if (sessionData.session?.user?.id !== payload.user.id) throw new Error('invalid_session')
      if (sessionData.session?.user) {
        await applySession(sessionData.session, { settle: true, source: 'wechat-signin' })
      }
      return { data: payload, error: null }
    } catch (error: any) {
      return { data: null, error }
    } finally {
      loading.value = false
    }
    // #endif
  }

  async function signOut(options: { redirect?: boolean } = {}): Promise<boolean> {
    const { clearBlocked } = useModeration()
    // Invalidate the account generation before awaiting the auth request.  No
    // in-flight A response can repopulate shared state during sign-out.
    latestProfileRequestId += 1
    authAuthorityVersion += 1
    profileRetryPromise = null
    profileRetryForUser = null
    const previousUserId = getActiveAccountId()
    transitionAccount(null, true)
    const signOutIdentityGeneration = captureAccountIdentityGeneration()
    currentUser.value = null
    profileLoadState.value = 'idle'
    profileLoadError.value = null
    settleAuthState('anonymous')
    clearBlocked()
    // This boundary is deliberately synchronous. Account-transition listeners
    // reset every loaded module singleton, while reconcileLocalPrivacy clears
    // unscoped persistent data plus loaded history/translation memory. A lazy
    // import after the revoke wait could resume after account B signs in and
    // erase B's newly-created state.
    reconcileLocalPrivacy(null, previousUserId)
    try {
      // Local storage is blocked and purged before the best-effort server
      // revoke. auth-js 2.103.x otherwise returns early on network/5xx logout
      // failures and leaves the persisted refresh token able to rehydrate on
      // the next launch. The helper then invokes tokenless local signOut to
      // preserve the normal SIGNED_OUT subscriber event and purges once more.
      const result = await failClosedSupabaseSignOut()
      /*
       * Local purge is authoritative for this device, so both branches below
       * still leave the user signed out here — and both leave the server-side
       * session alive, which is the whole point of reporting them. A refresh
       * token that was copied off the device stays usable until it expires.
       * Staging sessions kept accumulating one per CI run with nothing but a
       * console.warn to say so.
       */
      if (result.remoteRevokeError) {
        console.warn('[auth] remote session revoke failed after local purge')
        captureException(result.remoteRevokeError, { tags: { source: 'auth-remote-revoke' } })
      }
      if (previousUserId && !result.accessTokenFound) {
        console.warn('[auth] no access token to revoke at sign-out')
        captureException(new Error('auth_logout_access_token_missing'), {
          tags: { source: 'auth-remote-revoke-skipped' },
        })
      }
      if (result.storageClearFallbackUsed) {
        addBreadcrumb({
          category: 'auth',
          level: 'warning',
          message: 'Full app storage clear used during fail-closed logout',
        })
      }
      if (!result.crossRestartProtected) {
        const restartProtectionError = new Error('auth_logout_cross_restart_protection_unverified')
        console.warn('[useAuth] logout could not verify cross-restart protection')
        captureException(restartProtectionError, { tags: { source: 'auth-cross-restart-protection' } })
      }
      if (result.stopAutoRefreshError || result.firstPurgeError || result.signedOutEventError || result.finalPurgeError) {
        const cleanupError = result.finalPurgeError
          || result.firstPurgeError
          || result.signedOutEventError
          || result.stopAutoRefreshError
        console.warn('[auth] local cleanup failed')
        if (cleanupError) captureException(cleanupError, { tags: { source: 'auth-local-purge' } })
      }
    } catch (err) {
      console.warn('[auth] fail-closed sign-out orchestration failed')
      captureException(err, { tags: { source: 'auth-signout-orchestration' } })
    }
    // A new login may complete after the revoke task releases its persistence
    // lock. Never let this old sign-out remove B's realtime channels or own B's
    // navigation. Identity-lineage equality rejects A -> null -> B -> null,
    // while tolerating the extra forced null -> null SIGNED_OUT event emitted
    // by this same fail-closed logout.
    if (!isAccountIdentityGenerationCurrent(signOutIdentityGeneration, null)) return false
    supabase.removeAllChannels()
    // Most callers want the normal signed-out home redirect. Flows that must
    // present a result first (durable account deletion, profile recovery) own
    // their single destination and explicitly suppress this navigation.
    if (
      options.redirect !== false
      && isAccountIdentityGenerationCurrent(signOutIdentityGeneration, null)
    ) {
      uni.reLaunch({ url: '/pages/index/index' })
    }
    return true
  }

  async function updateProfile(
    updates: AllowedProfileUpdate,
    options?: { accountToken?: AccountRequestToken },
  ) {
    // Capture authority before the first async session read. Otherwise a
    // caller that omitted the optional token could start under A, resume after
    // B signs in, and silently reinterpret A's form payload as B's update.
    const entryUserId = getActiveAccountId()
    const accountToken = options?.accountToken
      || (entryUserId ? captureAccountRequest(entryUserId) : null)
    if (!accountToken || !isAccountRequestCurrent(accountToken)) {
      return {
        error: mutationOutcomeError(
          new Error('Account changed while updating profile'),
          'not_committed',
        ),
      }
    }

    let session: any
    try {
      const response = await supabase.auth.getSession()
      session = response.data.session
    } catch (error) {
      return { error: mutationOutcomeError(error, 'not_committed') }
    }
    if (
      !session?.user
      || session.user.id !== accountToken.userId
      || !isAccountRequestCurrent(accountToken)
    ) {
      return { error: mutationOutcomeError(new Error('Not authenticated'), 'not_committed') }
    }

    const userId = accountToken.userId
    let mutationStarted = false
    let committed = false
    const assertAccountCurrent = () => {
      if (accountToken.userId !== userId || !isAccountRequestCurrent(accountToken)) {
        throw mutationOutcomeError(
          new Error('Account changed while updating profile'),
          committed ? 'committed' : 'not_committed',
        )
      }
    }

    try {
      assertAccountCurrent()
      const sanitized: Record<string, any> = Object.fromEntries(
        Object.entries(updates).filter(([k]) =>
          (ALLOWED_PROFILE_FIELDS as readonly string[]).includes(k)
        )
      )
      if (typeof sanitized.status_text === 'string') {
        sanitized.status_text = sanitizeStatus(sanitized.status_text, 60)
        if (!sanitized.status_text) sanitized.status_text = null
      }
      if (typeof sanitized.status_emoji === 'string') {
        sanitized.status_emoji = sanitizeStatus(sanitized.status_emoji, 8)
        if (!sanitized.status_emoji) sanitized.status_emoji = null
      }
      if (typeof sanitized.avatar_url === 'string') {
        const rawAvatar = sanitized.avatar_url.trim()
        if (rawAvatar) {
          const localAvatar = safeAvatarUrl(rawAvatar, userId)
          if (!localAvatar) throw new Error('invalid_public_media')
          sanitized.avatar_url = localAvatar
        } else {
          sanitized.avatar_url = ''
        }
      }
      // Nickname moderation (L1): items/posts/comments are screened; nicknames
      // were not, yet they show on every card/post/comment/chat. Block offensive
      // terms / contact-info / links (not length — the form + the server trigger
      // 067 own that). Server trigger is the authoritative gate; this gives
      // friendly pre-submit feedback.
      if (typeof sanitized.nickname === 'string') {
        const trimmed = sanitized.nickname.trim()
        const c = checkContent(trimmed, { kind: 'item_title' })
        if (!c.ok && c.category !== 'too_short' && c.category !== 'too_long') {
          throw new Error(`moderation_block:${c.category}`)
        }
        if ((currentUser.value?.id !== userId || currentUser.value.nickname !== trimmed)
          && isReservedNickname(trimmed)) {
          throw new Error('nickname_reserved')
        }
        const ai = await remoteModerate(trimmed, accountToken)
        if (ai.flagged) throw new Error('moderation_block:sensitive_word')
        sanitized.nickname = trimmed
      }

      assertAccountCurrent()
      mutationStarted = true
      let error: any
      try {
        const response = await supabase
          .from('profiles')
          .update(sanitized)
          .eq('id', userId)
        error = response.error
      } catch (writeError) {
        throw mutationOutcomeError(writeError, 'unknown')
      }

      if (error?.code === '42703' && /status_/.test(String(error.message || ''))) {
        // 42703 is a definite rejection, so retrying the compatible payload is
        // safe, but only while the original account generation is still live.
        console.warn('[useAuth] profiles.status_* missing — retrying without (run migration 021)')
        delete sanitized.status_text
        delete sanitized.status_emoji
        assertAccountCurrent()
        try {
          const response = await supabase
            .from('profiles')
            .update(sanitized)
            .eq('id', userId)
          error = response.error
        } catch (writeError) {
          throw mutationOutcomeError(writeError, 'unknown')
        }
      }

      if (error) {
        throw mutationOutcomeError(
          error,
          isDefinitiveMutationRejection(error) ? 'not_committed' : 'unknown',
        )
      }

      committed = true
      assertAccountCurrent()
      if (currentUser.value?.id === userId) {
        currentUser.value = sanitizeProfileResource({
          ...currentUser.value,
          ...sanitized,
        } as Profile)
      }
      return { error: null }
    } catch (error) {
      const tagged = mutationCommitState(error)
        ? error
        : mutationOutcomeError(
          error,
          committed ? 'committed' : mutationStarted ? 'unknown' : 'not_committed',
        )
      return { error: tagged }
    }
  }

  function requireAuth(
    returnTarget?: string,
    navigation: 'navigateTo' | 'redirectTo' | 'reLaunch' = 'navigateTo',
    // What the visitor was doing, to be handed back with the return once they have signed in.
    action?: LoginReturnAction,
    // 'signup' opens the login page on its sign-up tab; buildLoginRoute takes no other value.
    mode?: unknown,
  ) {
    // During hydration, null profile does not mean anonymous.  Callers that can
    // await should use awaitAuthReady(); synchronous guards must not send a
    // known in-flight session to the login page.
    if (authState.value === 'initializing') return false
    if (authState.value === 'unavailable') {
      uni.reLaunch({ url: '/pages/profile-recovery/index' })
      return false
    }
    if (authState.value === 'anonymous') {
      let currentTarget: string | null = returnTarget || null
      if (!currentTarget) {
        try {
          const pages = getCurrentPages() as unknown[]
          currentTarget = loginReturnRouteFromPage(pages[pages.length - 1])
        } catch {}
      }
      const nonce = currentTarget
        ? stageLoginReturnIntent(
            currentTarget,
            {
              userId: getActiveAccountId(),
              identityGeneration: captureAccountIdentityGeneration(),
            },
            { action },
          )
        : null
      // Automatic page gates replace the inaccessible page so cancelling
      // login cannot reveal it and immediately push another login screen.
      // Public-page actions keep the default push and their browsing context.
      const url = buildLoginRoute(nonce, mode)
      if (navigation === 'reLaunch') uni.reLaunch({ url })
      else if (navigation === 'redirectTo') uni.redirectTo({ url })
      else uni.navigateTo({ url })
      return false
    }
    // A public profile projection is not enough to evaluate suspension/TOS.
    // Keep the authenticated session on the dedicated recovery surface until
    // the full self-profile RPC succeeds.
    if (profileLoadState.value !== 'ready' || !isLoggedIn.value) {
      uni.reLaunch({ url: '/pages/profile-recovery/index' })
      return false
    }
    return true
  }

  return {
    currentUser,
    isLoggedIn,
    loading,
    authState,
    authInitialized,
    profileLoadState,
    profileLoadError,
    awaitAuthReady,
    init,
    signUp,
    signIn,
    signInWithWeChat,
    signOut,
    refreshProfile,
    ensureProfileReady,
    updateProfile,
    requireAuth,
  }
}
