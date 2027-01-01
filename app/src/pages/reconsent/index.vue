<template>
  <view class="page" :class="mpThemeClass" :style="mpChrome">
    <view class="header">
      <LanguageToggle class="header-language" />
      <text class="badge">{{ t(firstConsent ? 'reconsent.firstBadge' : 'reconsent.badge') }}</text>
      <text class="title" role="heading" aria-level="1">{{ t(firstConsent ? 'reconsent.firstTitle' : 'reconsent.title') }}</text>
      <text class="sub">{{ t(firstConsent ? 'reconsent.firstSub' : 'reconsent.sub') }}</text>
    </view>

    <scroll-view class="body-scroll" scroll-y :show-scrollbar="false">
      <view class="doc-card" role="button" :aria-label="t('legal.terms')" @click="openDoc('terms')">
        <view class="doc-icon doc-terms"></view>
        <view class="doc-info">
          <text class="doc-name">{{ t('legal.terms') }}</text>
          <text class="doc-meta">{{ t('reconsent.version') }} {{ termsVersion }}</text>
        </view>
        <view class="doc-chevron"></view>
      </view>
      <view class="doc-card" role="button" :aria-label="t('legal.privacy')" @click="openDoc('privacy')">
        <view class="doc-icon doc-privacy"></view>
        <view class="doc-info">
          <text class="doc-name">{{ t('legal.privacy') }}</text>
          <text class="doc-meta">{{ t('reconsent.version') }} {{ privacyVersion }}</text>
        </view>
        <view class="doc-chevron"></view>
      </view>
      <view class="doc-card" role="button" :aria-label="t('legal.guidelines')" @click="openDoc('guidelines')">
        <view class="doc-icon doc-guidelines"></view>
        <view class="doc-info">
          <text class="doc-name">{{ t('legal.guidelines') }}</text>
          <text class="doc-meta">{{ t('reconsent.version') }} {{ guidelinesVersion }}</text>
        </view>
        <view class="doc-chevron"></view>
      </view>

      <text class="summary">{{ t(firstConsent ? 'reconsent.firstSummary' : 'reconsent.summary') }}</text>
    </scroll-view>

    <view class="footer">
      <view class="btn-ghost" role="button" :aria-label="t('reconsent.decline')" @click="onDecline">
        <text>{{ t('reconsent.decline') }}</text>
      </view>
      <view :class="['btn-primary', { disabled: submitting }]" role="button" :aria-label="t('reconsent.accept')" @click="onAccept">
        <text>{{ submitting ? t('reconsent.saving') : t('reconsent.accept') }}</text>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { mpChromeVars, mpThemeClass } from '../../composables/useMpChrome'
const mpChrome = mpChromeVars()
import { computed, ref, onMounted, onUnmounted } from 'vue'
import { useI18n } from '../../composables/useI18n'
import { useSupabase } from '../../composables/useSupabase'
import { useAuth } from '../../composables/useAuth'
import { DIALOG_DANGER } from '../../utils/dialogColors'
import { friendlyErrorMessage } from '../../utils'
import {
  captureActiveAccountRequest,
  isAccountRequestCurrent,
  onAccountTransition,
} from '../../composables/accountScope'
import {
  TERMS_VERSION,
  PRIVACY_VERSION,
  GUIDELINES_VERSION,
  CURRENT_CONSENT_VERSION,
} from '../../legal'
import { captureException } from '../../utils/sentry'
import LanguageToggle from '../../components/LanguageToggle.vue'

const { t, lang } = useI18n()
const { supabase } = useSupabase()
const { currentUser, signOut, refreshProfile, awaitAuthReady, requireAuth } = useAuth()
let pageMounted = true

// New accounts intentionally start at tos_version='0' and use this same
// durable consent surface. Keep their first-time copy distinct from the
// genuinely updated-terms copy shown to returning users.
const firstConsent = computed(() => !currentUser.value?.tos_version || currentUser.value.tos_version === '0')

onMounted(async () => {
  const state = await awaitAuthReady()
  if (!pageMounted) return
  if (state !== 'authenticated') requireAuth()
})

const termsVersion = TERMS_VERSION
const privacyVersion = PRIVACY_VERSION
const guidelinesVersion = GUIDELINES_VERSION
const submitting = ref(false)
let consentSubmitEpoch = 0
const stopAccountTransitionListener = onAccountTransition(() => {
  consentSubmitEpoch += 1
  submitting.value = false
})

onUnmounted(() => {
  pageMounted = false
  consentSubmitEpoch += 1
  submitting.value = false
  stopAccountTransitionListener()
})

function openDoc(type: string) {
  uni.navigateTo({ url: `/pages/legal/index?type=${type}` })
}

async function onAccept() {
  if (submitting.value) return
  const state = await awaitAuthReady()
  if (!pageMounted) return
  if (submitting.value) return
  if (state !== 'authenticated') {
    requireAuth()
    return
  }
  const accountToken = captureActiveAccountRequest()
  if (!accountToken || !isAccountRequestCurrent(accountToken)) {
    requireAuth()
    return
  }
  const submitEpoch = ++consentSubmitEpoch
  submitting.value = true
  try {
    const { error } = await supabase.rpc('record_consent', {
      version_in: CURRENT_CONSENT_VERSION,
      expected_user_id_in: accountToken.userId,
    })
    if (!pageMounted || submitEpoch !== consentSubmitEpoch || !isAccountRequestCurrent(accountToken)) return
    if (error) throw error
    // Keep the in-memory profile authoritative before leaving this page.
    // Otherwise the global route gate still sees the previous tos_version and
    // correctly sends the user straight back here.
    // Do not synthesize gate fields locally when the secure self-profile RPC is
    // unavailable. The consent write committed, but suspension/TOS must be
    // re-read together before navigation can safely resume.
    await refreshProfile()
    if (!pageMounted || submitEpoch !== consentSubmitEpoch || !isAccountRequestCurrent(accountToken)) return
    uni.showToast({ title: t('reconsent.saved'), icon: 'success' })
    setTimeout(() => {
      if (pageMounted && submitEpoch === consentSubmitEpoch && isAccountRequestCurrent(accountToken)) {
        uni.switchTab({ url: '/pages/index/index' })
      }
    }, 800)
  } catch (e: any) {
    // This gate has no bypass: a user who cannot record consent cannot reach any
    // signed-in surface. A failure here is therefore never one user's bad luck —
    // if record_consent rejects the version the frontend sends, it rejects it for
    // everyone. Report it before the toast so an alert can fire on the tag; on
    // 2026-08-06 exactly this failure ran for hours with no signal at all.
    captureException(e, { tags: { source: 'reconsent.record_consent' } })
    if (submitEpoch !== consentSubmitEpoch || !isAccountRequestCurrent(accountToken)) return
    uni.showToast({ title: friendlyErrorMessage(e, lang.value as 'en' | 'zh') || t('reconsent.fail'), icon: 'none', duration: 2500 })
  } finally {
    if (submitEpoch === consentSubmitEpoch) submitting.value = false
  }
}

function onDecline() {
  const accountToken = captureActiveAccountRequest()
  if (!accountToken || !isAccountRequestCurrent(accountToken)) return
  uni.showModal({
    title: t('reconsent.declineTitle'),
    content: t(firstConsent.value ? 'reconsent.firstDeclineHint' : 'reconsent.declineHint'),
    confirmText: t('reconsent.signOut'),
    cancelText: t('reconsent.goBack'),
    confirmColor: DIALOG_DANGER,
    success: (r) => {
      // The native modal may outlive this account in another H5 tab. Never
      // let A's delayed confirmation sign out whichever account is current.
      if (r.confirm && pageMounted && isAccountRequestCurrent(accountToken)) void signOut()
    },
  })
}
</script>

<style lang="scss" scoped>
.page {
  height: 100vh; height: 100dvh;
  display: flex; flex-direction: column;
  background: var(--bg-page); max-width: 480px; margin: 0 auto;
}
.header {
  padding: 28px 24px 16px;
  padding-top: calc(28px + var(--mp-status-bar, env(safe-area-inset-top, 0px)));
  display: flex; flex-direction: column; gap: 6px;
}
.header .header-language { padding: 0; }
.badge {
  align-self: flex-start;
  padding: 3px 10px; border-radius: var(--radius-pill);
  background: var(--brand-ghost);
  font-size: 11px; color: var(--accent-action); font-weight: 700;
  letter-spacing: 0.04em; text-transform: uppercase;
  margin-bottom: 8px;
}
.title {
  font-family: var(--font-serif); font-size: 22px; font-weight: 600;
  color: var(--text-primary); letter-spacing: -0.02em;
}
.sub { font-size: 14px; color: var(--text-muted); line-height: 1.5; }

/* box-sizing: a uni <scroll-view> compiles to a <uni-scroll-view> custom
   element, which the global `view,text,...` border-box reset doesn't cover.
   Left as content-box, the 20px horizontal padding adds OUTSIDE the stretched
   flex width (390→430 on a 390px screen), pushing the cards + summary off the
   right edge. border-box keeps the padding inside the viewport. */
.body-scroll { flex: 1; min-height: 0; padding: 16px 20px; box-sizing: border-box; }
.doc-card {
  display: flex; align-items: center; gap: 14px;
  padding: 14px 16px; border-radius: 12px;
  background: var(--bg-elev-2); margin-bottom: 10px;
  cursor: pointer;
  &:active { background: var(--bg-inset); }
}
.doc-icon {
  width: 36px; height: 36px; border-radius: 10px;
  flex-shrink: 0; position: relative;
  background: var(--bg-elev-1);
}
.doc-terms { background: var(--campus-blue-soft); }
.doc-terms::before {
  content: ''; position: absolute; top: 9px; left: 11px;
  width: 14px; height: 18px; border: 2px solid var(--campus-blue);
  border-radius: 2px;
}
.doc-privacy { background: var(--success-soft); }
.doc-privacy::before {
  content: ''; position: absolute; top: 9px; left: 10px;
  width: 16px; height: 14px; border: 2px solid var(--accent-good);
  border-radius: 2px 2px 6px 6px;
}
.doc-privacy::after {
  content: ''; position: absolute; top: 5px; left: 13px;
  width: 10px; height: 10px; border: 2px solid var(--accent-good);
  border-bottom: none; border-radius: 5px 5px 0 0;
}
.doc-guidelines { background: var(--brand-soft); }
.doc-guidelines::before {
  content: ''; position: absolute; top: 10px; left: 11px;
  width: 14px; height: 16px; border: 2px solid var(--accent-action);
  border-radius: 2px;
}
.doc-guidelines::after {
  content: ''; position: absolute; top: 14px; left: 14px;
  width: 8px; height: 2px; background: var(--accent-action);
  box-shadow: 0 4px 0 var(--accent-action);
}
.doc-info { flex: 1; display: flex; flex-direction: column; gap: 2px; }
.doc-name { font-size: 15px; font-weight: 600; color: var(--text-primary); }
.doc-meta { font-size: 12px; color: var(--text-muted); }
.doc-chevron {
  width: 8px; height: 8px;
  border-top: 1.5px solid var(--text-faint); border-right: 1.5px solid var(--text-faint);
  transform: rotate(45deg);
}

.summary {
  display: block; margin-top: 12px; padding: 14px;
  background: var(--warning-soft); border-left: 3px solid var(--accent-warn);
  border-radius: 8px;
  font-size: 13px; color: var(--warning-text); line-height: 1.55;
}

.footer {
  display: flex; gap: 10px;
  padding: 14px 20px calc(14px + env(safe-area-inset-bottom, 0px));
  border-top: 0.5px solid var(--line-hair);
}
.btn-primary, .btn-ghost {
  flex: 1; text-align: center; padding: 14px;
  border-radius: 22px; font-size: 15px; font-weight: 600;
  cursor: pointer;
}
.btn-primary {
  background: var(--accent-primary); color: var(--ink-inverse);
  box-shadow: var(--shadow-cta);
  &.disabled { opacity: 0.4; pointer-events: none; }
}
.btn-ghost {
  background: var(--bg-subtle); color: var(--text-secondary);
  &:active { background: var(--bg-inset); }
}

/* Desktop (≥768px): the mobile layout pins the footer to the viewport bottom,
   which on a tall window leaves a large empty gap between the doc cards and the
   buttons. Center the whole group instead so it reads as a consent card, and
   let the footer sit right under the content. */
@media (min-width: 768px) {
  .page { justify-content: center; height: auto; min-height: 100dvh; padding: 24px 0; box-sizing: border-box; }
  .body-scroll { flex: 0 1 auto; }
  .footer { border-top: none; padding-bottom: 14px; }
}
</style>
