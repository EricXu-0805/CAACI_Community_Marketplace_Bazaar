<template>
  <!--
    AppSidebar — desktop / iPad left rail (≥768px). Replaces the old top
    DesktopNav with the kit's `ima-sidebar` shell (adaptive.css). Hidden
    on phones via CSS (`display:none` until the 768px breakpoint), where
    CustomTabBar owns navigation. position:fixed so it's independent of
    each page's scroll/DOM — pages just reserve `padding-left:var(--sidebar-w)`
    on desktop via the global .has-sidebar contract in App.vue.

    Carries brand + primary nav (with unread badge) + Post CTA + me-card +
    theme/lang toggles, so on desktop every tab page can switch theme/lang
    (most page headers have no toggle of their own).

    H5-only via #ifdef: WeChat on iPad can exceed the 768px breakpoint,
    which would render this H5-designed rail in an untested mp context.
  -->
  <!-- #ifdef H5 -->
  <view class="app-sidebar u-glass" role="navigation" :aria-label="t('a11y.primaryNav')">
    <view class="asb-inner">
      <view class="asb-brand u-press" role="button" :aria-label="t('app.name')" @click="go('/pages/index/index')">
        <image class="asb-logo" :src="logoSrc" mode="aspectFit" :alt="t('app.name')" />
        <view class="asb-word">
          <text class="asb-name">{{ t('app.name') }}</text>
          <text class="asb-eyebrow">{{ regionLabel(lang) }}</text>
        </view>
      </view>

      <view class="asb-nav">
        <view :class="['asb-item', { on: current === 'index' }]" role="button" :aria-current="current === 'index' ? 'page' : undefined" @click="go('/pages/index/index')">
          <UIcon name="home" size="sm" :weight="current === 'index' ? 'filled' : 'regular'" :color="current === 'index' ? 'brand' : 'ink-soft'" />
          <text class="asb-label">{{ t('nav.home') }}</text>
        </view>
        <view :class="['asb-item', { on: current === 'plaza' }]" role="button" :aria-current="current === 'plaza' ? 'page' : undefined" @click="go('/pages/plaza/index')">
          <UIcon name="plaza" size="sm" :weight="current === 'plaza' ? 'filled' : 'regular'" :color="current === 'plaza' ? 'brand' : 'ink-soft'" />
          <text class="asb-label">{{ t('nav.plaza') }}</text>
        </view>
        <view :class="['asb-item', { on: current === 'messages' }]" role="button" :aria-label="messagesLabel" :aria-current="current === 'messages' ? 'page' : undefined" @click="go('/pages/messages/index')">
          <UIcon name="messages" size="sm" :weight="current === 'messages' ? 'filled' : 'regular'" :color="current === 'messages' ? 'brand' : 'ink-soft'" />
          <text class="asb-label">{{ t('nav.messages') }}</text>
          <!-- Muted conversations stay out of the count; an unread one still shows, as on the tab bar. -->
          <view v-if="unreadCount > 0" class="asb-badge">{{ unreadCount > 99 ? '99+' : unreadCount }}</view>
          <view v-else-if="hasMutedUnread" class="asb-dot"></view>
        </view>
        <view :class="['asb-item', { on: current === 'profile' }]" role="button" :aria-label="profileLabel" :aria-current="current === 'profile' ? 'page' : undefined" @click="go('/pages/profile/index')">
          <UIcon name="profile" size="sm" :weight="current === 'profile' ? 'filled' : 'regular'" :color="current === 'profile' ? 'brand' : 'ink-soft'" />
          <text class="asb-label">{{ t('nav.profile') }}</text>
          <!-- Unlabelled dot: the state it carries rides in the item's own name. -->
          <view v-if="unreadNotifCount > 0" class="asb-dot"></view>
        </view>
      </view>

      <view class="asb-foot">
        <view class="asb-post u-press" role="button" :aria-label="t('nav.post')" @click="go('/pages/publish/index')">
          <UIcon name="plus" size="sm" color="ink-inverse" />
          <text class="asb-post-label">{{ t('nav.post') }}</text>
        </view>

        <view class="asb-me u-press" role="button" :aria-label="t('nav.profile')" @click="go('/pages/profile/index')">
          <UAvatar class="asb-ava" :src="currentUser?.avatar_url" :owner="currentUser?.id" :fallback="defaultAvatarSrc" :alt="meName" />
          <text class="asb-me-nm">{{ meName }}</text>
        </view>

        <view class="asb-pills">
          <view class="asb-pill u-press" role="button" :aria-label="isDark ? t('a11y.themeLight') : t('a11y.themeDark')" @click="toggleTheme">
            <UIcon :name="isDark ? 'moon' : 'sun'" size="xs" color="ink-soft" />
            <text class="asb-pill-tx">{{ themeLabel }}</text>
          </view>
          <view class="asb-pill u-press" role="button" :aria-label="t('a11y.langToggle')" @click="toggleLang">
            <text :class="['asb-lang', { on: lang === 'zh' }]">中</text>
            <text class="asb-lang-sep">|</text>
            <text :class="['asb-lang', { on: lang === 'en' }]">EN</text>
          </view>
        </view>
        <view class="asb-legal">
          <a class="asb-legal-link" :href="lang === 'zh' ? '/community#zh' : '/community'">{{ t('settings.community') }}</a>
          <a class="asb-legal-link" :href="lang === 'zh' ? '/about#zh' : '/about'">{{ lang === 'zh' ? '关于' : 'About' }}</a>
          <a class="asb-legal-link" :href="lang === 'zh' ? '/privacy#zh' : '/privacy'">{{ lang === 'zh' ? '隐私' : 'Privacy' }}</a>
          <a class="asb-legal-link" :href="lang === 'zh' ? '/terms#zh' : '/terms'">{{ lang === 'zh' ? '条款' : 'Terms' }}</a>
        </view>
      </view>
    </view>
  </view>
  <!-- #endif -->
</template>

<script setup lang="ts">
import { computed } from 'vue'
import UAvatar from './UAvatar.vue'
import UIcon from './UIcon.vue'
import { useI18n } from '../composables/useI18n'
import { stopIfRestricted } from '../composables/useRestriction'
import { useUnread } from '../composables/useUnread'
import { useNotifications } from '../composables/useNotifications'
import { useTheme } from '../composables/useTheme'
import { useAuth } from '../composables/useAuth'
import { regionLabel } from '../utils/region'

defineProps<{ current: string }>()

const { t, tc, lang, toggleLang } = useI18n()
const { unreadCount, hasMutedUnread } = useUnread()
const { unreadNotifCount } = useNotifications()
const { isDark, setPref } = useTheme()
const { currentUser } = useAuth()

const logoSrc = computed(() => (isDark.value ? '/static/logo-mark-dark.svg' : '/static/logo-mark.svg'))
const themeLabel = computed(() =>
  isDark.value ? (lang.value === 'zh' ? '暗' : 'Dark') : (lang.value === 'zh' ? '亮' : 'Light'),
)
const defaultAvatarSrc = computed(() =>
  isDark.value ? '/static/default-avatar-dark.svg' : '/static/default-avatar.svg',
)
const meName = computed(() => currentUser.value?.nickname || t('nav.profile'))
// Mirrors CustomTabBar: the badge and the dot are text-free <view>s, so the
// state they carry only reaches a screen reader through the item's own name.
const messagesLabel = computed(() =>
  unreadCount.value > 0
    ? `${t('nav.messages')}, ${unreadCount.value} ${tc('a11y.unreadCount', unreadCount.value)}`
    : hasMutedUnread.value ? `${t('nav.messages')}, ${t('a11y.unread')}` : t('nav.messages'),
)
const profileLabel = computed(() =>
  unreadNotifCount.value > 0 ? `${t('nav.profile')}, ${t('a11y.unreadNotifications')}` : t('nav.profile'),
)

function go(url: string) {
  if (url === '/pages/publish/index' && stopIfRestricted()) return
  // The 5 shell destinations are all tabBar pages.
  uni.switchTab({ url })
}
function toggleTheme() {
  setPref(isDark.value ? 'light' : 'dark')
}
</script>

<style scoped>
/* Phone-first: hidden until the iPad/Mac breakpoint. */
.app-sidebar { display: none; }
.asb-legal { display: flex; justify-content: center; flex-wrap: wrap; gap: 12px; margin-top: 14px; font-size: 12px; }
.asb-legal-link { color: var(--ink-soft); text-decoration: none; }
/* #ifdef H5 */
.asb-legal-link:hover { text-decoration: underline; }
.asb-legal-link:focus-visible { outline: 2px solid var(--accent-primary); outline-offset: 4px; }
/* #endif */

@media (min-width: 768px) {
  .app-sidebar {
    display: block;
    position: fixed;
    top: 0;
    left: 0;
    bottom: 0;
    width: var(--sidebar-w, 240px);
    /* fill + lift now come from .u-glass; keep the rail's right edge */
    border-right: 0.5px solid var(--border);
    z-index: 300;
    box-sizing: border-box;
  }
  .asb-inner {
    height: 100%;
    display: flex;
    flex-direction: column;
    padding: 18px 12px 16px;
    box-sizing: border-box;
    overflow-y: auto;  /* short viewports (iPad landscape): rail scrolls, foot never clips */
  }

  .asb-brand {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 4px 10px 18px;
    cursor: pointer;
  }
  .asb-logo { width: 34px; height: 34px; border-radius: 9px; flex: none; }
  .asb-word { display: flex; flex-direction: column; min-width: 0; }
  .asb-name {
    font-family: var(--font-serif);
    font-size: 17px; font-weight: 600; color: var(--ink);
    letter-spacing: -0.01em; line-height: 1.15;
  }
  .asb-eyebrow {
    font-family: var(--font-mono);
    font-size: 9.5px; color: var(--ink-quiet);
    letter-spacing: 0.18em; text-transform: uppercase; margin-top: 2px;
  }

  .asb-nav { display: flex; flex-direction: column; gap: 2px; }
  .asb-item {
    display: flex; align-items: center; gap: 11px;
    height: 42px; padding: 0 12px; border-radius: 10px;
    background: transparent; color: var(--ink-soft); cursor: pointer;
    font-family: var(--font-hei); font-size: 14px; font-weight: 500;
    box-sizing: border-box;
  }
  .asb-item:hover:not(.on) { background: var(--surface-alt); }
  .asb-item.on { background: var(--brand-soft); color: var(--brand-on-soft); font-weight: 600; }
  .asb-label { flex: 1; min-width: 0; }
  .asb-badge {
    margin-left: auto; min-width: 18px; height: 18px; border-radius: 999px;
    background: var(--brand); color: var(--ink-inverse);
    font-family: var(--font-mono); font-size: 11px; font-weight: 600;
    display: flex; align-items: center; justify-content: center; padding: 0 5px;
  }
  .asb-dot {
    margin-left: auto; width: 7px; height: 7px; border-radius: 50%;
    background: var(--brand); flex: none;
  }

  .asb-foot { margin-top: auto; display: flex; flex-direction: column; gap: 10px; padding-top: 14px; }
  .asb-post {
    display: flex; align-items: center; justify-content: center;
    height: 44px; border-radius: 12px; cursor: pointer;
    background: var(--brand); color: var(--ink-inverse);
    font-family: var(--font-hei); font-size: 14px; font-weight: 600;
    box-shadow: var(--shadow-cta);
  }
  /* Optically center the LABEL, not the icon+label group. A negative left
     margin equal to (icon width + gap) cancels the icon's contribution to the
     flex centering, so "发布 / Post" sits dead-center and the + reads as a
     left adornment. Group-centering left the label visibly right-of-center
     (the icon's left weight is what read as "not centered"). Width-independent. */
  .asb-post :deep(.u-icon) { margin-left: -26px; margin-right: 6px; }
  /* The fill is --brand, which is the light step in dark mode: white reads 2.87:1 there. */
  .asb-post-label { color: var(--ink-inverse); }
  .asb-me {
    display: flex; align-items: center; gap: 10px; padding: 4px;
    border-radius: 10px; cursor: pointer;
  }
  .asb-me:hover { background: var(--surface-alt); }
  .asb-ava {
    width: 32px; height: 32px; border-radius: 50%; flex: none;
    background: var(--surface-alt); overflow: hidden;
  }
  .asb-me-nm {
    font-family: var(--font-hei); font-size: 13px; font-weight: 600;
    color: var(--ink); flex: 1; min-width: 0;
    overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  }
  .asb-pills { display: flex; gap: 8px; }
  .asb-pill {
    flex: 1; height: 32px; border: 1px solid var(--border-strong); border-radius: 999px;
    background: var(--surface-alt); color: var(--ink-soft); cursor: pointer;
    font-family: var(--font-hei); font-size: 12px; font-weight: 500;
    display: flex; align-items: center; justify-content: center; gap: 6px;
  }
  .asb-pill:hover { background: var(--bg-inset); }
  .asb-pill-tx { color: var(--ink-soft); }
  .asb-lang { color: var(--text-subtle); }
  .asb-lang.on { color: var(--ink); font-weight: 600; }
  .asb-lang-sep { color: var(--text-subtle); }

  /* Mac (wide) — tighten the rail a touch to match the kit's 232px. */
  @media (min-width: 1180px) {
    .asb-item { height: 38px; }
  }
}
</style>
