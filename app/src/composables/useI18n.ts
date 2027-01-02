import { ref, computed } from 'vue'
import type { Lang } from './i18n/types'
import { DEFAULT_LANG, SUPPORTED_LANGS, coerceLang } from './i18n/types'
import { detectSystemLang } from './i18n/detect'
import { messages } from './i18n/messages'
import { getAutoLocalized, scheduleAutoTranslate } from './i18n/translate'
import { detectsAsForeign, interpolate } from './i18n/format'
import { captureAccountRequest, getActiveAccountId, isAccountRequestCurrent } from './accountScope'

export type { Lang } from './i18n/types'
export { SUPPORTED_LANGS, DEFAULT_LANG } from './i18n/types'

const currentLang = ref<Lang>(DEFAULT_LANG)

const uniLocale = (lang: Lang) => (lang === 'zh' ? 'zh-Hans' : 'en')

// #ifdef H5
/*
 * uni takes the language of its own words (the Cancel of a menu, the buttons of a dialog) from this key when the
 * app is created, before any setup of ours runs, and falls back to the browser's language. uni.setLocale writes
 * the same key, but only once the app stands. So it is written here, when this module is imported, from the
 * language ensureLangInit will choose. A browser that refuses the write keeps uni's own choice.
 */
try {
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem('UNI_LOCALE', uniLocale(coerceLang(localStorage.getItem('lang')) || detectSystemLang()))
  }
} catch {}
// #endif

/*
 * Lang resolution is deferred until the FIRST useI18n() call, not run
 * at module-import time. On mp-weixin, modules are imported during
 * the WeChat service-thread bootstrap — calling uni.getStorageSync
 * and uni.getSystemInfoSync at that point used to race with the
 * runtime's own setData handshake and contributed to the
 * `WAServiceMainContext.js timeout` blank-screen we hit on 3.15.x.
 *
 * Lazy init is idempotent (the boolean guard), so the first page
 * setup() call pays a one-time cost and every subsequent useI18n()
 * call short-circuits. H5 is unaffected — there's no service-thread
 * boundary to race with there.
 */
let langInitialized = false
function ensureLangInit() {
  if (langInitialized) return
  langInitialized = true
  try {
    const saved = coerceLang(uni.getStorageSync('lang'))
    if (saved) {
      currentLang.value = saved
    } else {
      currentLang.value = detectSystemLang()
    }
  } catch {}
  syncUniLocale(currentLang.value)
}

/*
 * Mirror the choice to the server so off-platform email can be written in the
 * language the reader actually picked. Device storage above stays the source of
 * truth for the UI; this is write-only and nothing reads it back, so a failure
 * here can never affect what the app renders.
 *
 * The Supabase client is imported dynamically, not at module scope. useI18n is
 * pulled in during the mp-weixin service-thread bootstrap, which is exactly the
 * window ensureLangInit() above is careful to stay out of. Both a user
 * language action and useAuth's post-transition sync run after that bootstrap.
 *
 * Signed-out users have nowhere to store this. Once auth adopts an active
 * account, useAuth dynamically calls syncActiveAccountEmailLanguage() so the
 * language already resolved on the signed-out surface is not lost.
 */
let confirmedEmailLanguage: { userId: string; generation: number; lang: Lang } | null = null
let emailLanguageSyncQueue: Promise<void> = Promise.resolve()

async function runEmailLanguageSync(
  userId: string,
  next: Lang,
  accountToken: ReturnType<typeof captureAccountRequest>,
): Promise<void> {
  if (!isAccountRequestCurrent(accountToken) || currentLang.value !== next) return
  if (
    confirmedEmailLanguage?.userId === userId
    && confirmedEmailLanguage.generation === accountToken.generation
    && confirmedEmailLanguage.lang === next
  ) return

  try {
    const { useSupabase } = await import('./useSupabase')
    if (!isAccountRequestCurrent(accountToken) || currentLang.value !== next) return
    const { supabase } = useSupabase()
    const { error } = await supabase.rpc('set_my_email_language', { p_lang: next })
    // Supabase resolves PostgREST failures as { error } rather than rejecting
    // the promise. Only a confirmed, still-current write may suppress retries.
    if (error || !isAccountRequestCurrent(accountToken) || currentLang.value !== next) return
    confirmedEmailLanguage = { userId, generation: accountToken.generation, lang: next }
  } catch {
    // Keep the target unconfirmed. A later auth event or language action queues
    // another attempt, while email continues to use its bilingual fallback.
  }
}

function persistEmailLanguage(next: Lang): Promise<void> {
  const userId = getActiveAccountId()
  if (!userId) return Promise.resolve()
  const accountToken = captureAccountRequest(userId)
  // Serialize writes so a slow request for the previous language cannot land
  // after a newer selection and become the final server value.
  emailLanguageSyncQueue = emailLanguageSyncQueue.then(() => (
    runEmailLanguageSync(userId, next, accountToken)
  ))
  return emailLanguageSyncQueue
}

export function syncActiveAccountEmailLanguage(): Promise<void> {
  ensureLangInit()
  return persistEmailLanguage(currentLang.value)
}

/* Keep uni-app's own locale in step — otherwise the built-in chrome
   (showModal 确定/取消 vs OK/Cancel buttons) ignores the app language. */
function syncUniLocale(lang: Lang) {
  try { uni.setLocale(uniLocale(lang)) } catch {}
  // #ifdef H5
  /*
   * index.html declares lang="en" statically, and says why: the CSP allows no
   * inline script, so the shell cannot follow the reader's saved choice before
   * any script runs. Nothing corrected it afterwards, so an English reader's
   * entire document stayed declared as Chinese on every route — a screen
   * reader picks the wrong voice for every string it reads, and the crawler
   * that renders a shared link reads the same wrong declaration.
   *
   * This is the one choke point: ensureLangInit calls it for the saved or
   * detected language, and setLang calls it on every switch.
   */
  try {
    if (typeof document !== 'undefined' && document.documentElement) {
      document.documentElement.lang = lang
    }
  } catch {}
  // #endif
}

export function useI18n() {
  ensureLangInit()
  function t(key: string, params?: Record<string, string | number>): string {
    const primary = messages[currentLang.value]?.[key]
    const fallback = messages[DEFAULT_LANG]?.[key]
    const raw = primary ?? fallback ?? key
    return interpolate(raw, params)
  }

  /*
   * Count-aware variant of t() for English plural agreement
   * ("1 item found" vs "2 items found"). A message encodes the two
   * English forms separated by `|` — singular left, plural right:
   *   en: 'item found|items found'   → n === 1 picks left, else right
   *   zh: '件商品'                    → no `|`, returned whole for any n
   * Chinese (and any form without a `|`) is returned unchanged, so the
   * caller can pass the count unconditionally and the right form falls
   * out per language. Interpolation still runs after the form is chosen.
   */
  function tc(key: string, n: number, params?: Record<string, string | number>): string {
    const primary = messages[currentLang.value]?.[key]
    const fallback = messages[DEFAULT_LANG]?.[key]
    const raw = primary ?? fallback ?? key
    const pipe = raw.indexOf('|')
    const form = pipe === -1 ? raw : n === 1 ? raw.slice(0, pipe) : raw.slice(pipe + 1)
    return interpolate(form, params)
  }

  function setLang(next: Lang) {
    if (!SUPPORTED_LANGS.some((l) => l.code === next)) return
    currentLang.value = next
    try { uni.setStorageSync('lang', next) } catch {}
    syncUniLocale(next)
    void persistEmailLanguage(next)
  }

  function toggleLang() {
    setLang(currentLang.value === 'zh' ? 'en' : 'zh')
  }

  /*
   * Pick the best localized string out of a jsonb map like
   *   { zh: '小米手机', en: 'Xiaomi phone' }
   *
   * Fallback chain: current UI lang → default lang → first available
   * value in the map → the `original` argument → empty string. This is
   * the canonical read helper every page should use to show
   * item.title / item.description / post.content so that an empty i18n
   * map or a missing language never ends up rendering as blank text.
   */
  function localize(
    map: Record<string, string> | null | undefined,
    original?: string | null,
  ): string {
    const hit = map?.[currentLang.value]
    if (typeof hit === 'string' && hit.trim() && !detectsAsForeign(hit, currentLang.value)) return hit
    // A partial map must not bypass the target-language cache or translation.
    // Prefer the author's original over an unrelated fallback translation.
    const text = original || (map && Object.values(map).find(v => typeof v === 'string' && v.trim())) || ''
    if (!text) return ''
    /*
     * Auto-translate escape hatch: when the DB row has no i18n map (yet
     * — async publish translation still in flight, or a legacy pre-015
     * row), check the session cache. If a background fetch has
     * completed, render its result; otherwise schedule the fetch and
     * show the original in the meantime. The shared cache is reactive, so the
     * template re-renders the instant the fetch lands.
     */
    const cached = getAutoLocalized(text, currentLang.value)
    if (cached !== undefined) return cached
    if (detectsAsForeign(text, currentLang.value)) {
      scheduleAutoTranslate(text, currentLang.value)
    }
    return text
  }

  /*
   * Reactive auto-translating localizer, for rows that don't yet have
   * a title_i18n / content_i18n map (legacy rows published before the
   * 015 migration, or brand-new rows whose async translation hasn't
   * upserted back yet).
   *
   * Given an `original` string, returns a computed that:
   *   1. Tries localize(map, original) first (instant if pre-translated)
   *   2. If that returns `original` AND the current UI lang is not the
   *      detected source lang, kicks off a background fetch to the
   *      translator and updates reactively once resolved
   *   3. Caches per-text in module scope so repeated renders across
   *      many cards only hit the endpoint once
   *
   * While translating, the caller still sees the original (no blank
   * flash). On failure silently continues to show original — that's
   * the "author's original language" fallback, same as localize().
   */
  function useAutoLocalize(
    mapGetter: () => Record<string, string> | null | undefined,
    originalGetter: () => string | null | undefined,
  ) {
    const pendingFetch = ref(false)
    const result = computed(() => {
      return localize(mapGetter(), originalGetter())
    })
    return { result, pendingFetch }
  }

  const lang = computed(() => currentLang.value)

  return { t, tc, lang, setLang, toggleLang, localize, useAutoLocalize }
}
