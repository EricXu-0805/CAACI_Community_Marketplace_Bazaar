<template>
  <view class="page secondary-page secondary-page--search has-sidebar" :class="mpThemeClass" :style="mpChrome">
    <!-- #ifdef H5 -->
    <AppSidebar current="index" />
    <!-- #endif -->
    <view class="secondary-content">
    <text class="sr-only" role="heading" aria-level="1">{{ t('a11y.search') }}</text>
    <!-- #ifndef H5 -->
    <AppToast />
    <!-- #endif -->
    <!--
      Search page — refinement-pass layout (moved here from the
      home dropdown). Focused input + cancel, recent searches,
      category browse grid. On submit we hand the latest typed intent back to
      the home feed through a one-shot runtime channel that home's onShow()
      consumes.
    -->
    <view class="page-header">
      <view class="search-field">
        <UIcon name="search" size="xs" color="text-faint" aria-hidden="true" />
        <input
          v-model="query"
          :placeholder="t('home.search')"
          :aria-label="t('home.search')"
          class="sf-input"
          confirm-type="search"
          :focus="true"
          @confirm="onSubmit"
        />
        <view v-if="query" class="sf-clear hit-target" role="button" :aria-label="t('a11y.searchClear')" @click="query = ''"><UIcon name="close" size="xs" color="currentColor" aria-hidden="true" /></view>
      </view>
      <text class="cancel-btn" role="button" @click="goBack">{{ t('filter.cancel') }}</text>
    </view>

    <scroll-view class="body" scroll-y :show-scrollbar="false">
      <view v-if="recent.length > 0" class="section">
        <view class="sec-header">
          <text class="sec-title">{{ t('home.recentSearch') }}</text>
          <text class="sec-clear" role="button" @click="clearHistory">{{ t('filter.reset') }}</text>
        </view>
        <view class="chip-row u-stagger">
          <view
            v-for="h in recent"
            :key="h"
            class="chip"
            role="button"
            :aria-label="h"
            @click="pick(h)"
          >
            <text class="chip-text">{{ h }}</text>
            <view class="chip-x hit-target" role="button" :aria-label="t('a11y.delete')" @click.stop="removeOne(h)"></view>
          </view>
        </view>
      </view>

      <view class="section">
        <view class="sec-header">
          <text class="sec-title">{{ t('home.browseByCategory') }}</text>
        </view>
        <view class="cat-grid u-stagger">
          <view
            v-for="c in categories"
            :key="'c'+c.value"
            class="cat-tile"
            role="button"
            :aria-label="c.label"
            @click="pickCategory(c.value)"
          >
            <UIcon :name="c.icon" size="sm" color="ink-soft" />
            <text class="cat-label">{{ c.label }}</text>
          </view>
        </view>
      </view>
    </scroll-view>
    </view>
  </view>
</template>

<script setup lang="ts">
// #ifdef H5
import AppSidebar from '../../components/AppSidebar.vue'
// #endif
import { mpChromeVars, mpThemeClass } from '../../composables/useMpChrome'
const mpChrome = mpChromeVars()
// #ifndef H5
import AppToast from '../../components/AppToast.vue'
// #endif
import { computed, ref, onMounted, onUnmounted } from 'vue'
import { useI18n } from '../../composables/useI18n'
import { useAuth } from '../../composables/useAuth'
import type { ItemCategory } from '../../types'
import { BROWSE_CATEGORIES, navigateBackOr } from '../../utils'
import UIcon from '../../components/UIcon.vue'
import {
  captureAccountIdentityGeneration,
  getActiveAccountId,
  onAccountTransition,
} from '../../composables/accountScope'
import {
  readAccountPrivateStorage,
  removeAccountPrivateStorage,
  writeAccountPrivateStorage,
} from '../../api/accountLocalPrivacy'
import { consumeSearchWords, stageHomeNavigationIntent } from '../../api/navigationIntent'

const { t } = useI18n()
const { awaitAuthReady } = useAuth()

// The words the market is searching for, handed over once by its search field, or none.
// An account change drops them with the rest of the page's state.
let openedWith = consumeSearchWords({
  userId: getActiveAccountId(),
  identityGeneration: captureAccountIdentityGeneration(),
}) ?? ''
const query = ref(openedWith)
const recent = ref<string[]>([])
let pageMounted = true

const stopAccountTransitionListener = onAccountTransition(() => {
  // accountLocalPrivacy erases the durable keys immediately after the
  // authoritative transition. Clear the already-mounted refs synchronously so
  // the old owner's query/history cannot survive until Vue remounts this page.
  openedWith = ''
  query.value = ''
  recent.value = []
})
onMounted(async () => {
  // Do not render device-persisted search history until useAuth has reconciled
  // its owner marker with the authoritative session.  This closes the cold
  // start window where account A's history could flash on an anonymous or B
  // page before the transition listener ran.
  await awaitAuthReady()
  if (!pageMounted) return
  try {
    const stored = readAccountPrivateStorage<unknown>('searchHistory', '[]')
    if (!stored.allowed) {
      recent.value = []
      return
    }
    const parsed = typeof stored.value === 'string'
      ? JSON.parse(stored.value)
      : stored.value
    recent.value = Array.isArray(parsed)
      ? parsed.filter(value => typeof value === 'string').slice(0, 8)
      : []
  } catch {
    recent.value = []
  }
})
onUnmounted(() => {
  pageMounted = false
  stopAccountTransitionListener()
})

const MAX_HISTORY = 8
const STORAGE_KEY = 'searchHistory'

/* Registry cat-* icons; housing aliases to home-regular per registry note. */
const CATEGORY_ICON: Record<string, string> = {
  electronics: 'cat-electronics',
  furniture: 'cat-furniture',
  housing: 'home',
  clothing: 'cat-clothing',
  books: 'cat-books',
  vehicles: 'cat-transport',
  rideshare: 'cat-transport',
  daily: 'cat-daily',
  food: 'cat-food',
  other: 'cat-other',
}
const catKeys: (ItemCategory | null)[] = [...BROWSE_CATEGORIES]
const categories = computed(() => catKeys.map(k => ({
  value: k,
  label: t('cat.' + k),
  icon: CATEGORY_ICON[k || 'other'] || 'tag',
})))

function saveToHistory(text: string) {
  const trimmed = text.trim()
  if (!trimmed) return
  recent.value = [trimmed, ...recent.value.filter(s => s !== trimmed)].slice(0, MAX_HISTORY)
  writeAccountPrivateStorage(STORAGE_KEY, JSON.stringify(recent.value))
}

function onSubmit(e?: { detail?: { value?: string } }) {
  // uni hands what is typed to `query` at most every 100 ms; Enter carries the words the box shows.
  if (typeof e?.detail?.value === 'string') query.value = e.detail.value
  const text = query.value.trim()
  // Emptied on a page that opened with the words of a search, the market drops that search.
  if (!text && !openedWith) return
  saveToHistory(text)
  stageHomeNavigationIntent(
    { kind: 'query', query: text },
    {
      userId: getActiveAccountId(),
      identityGeneration: captureAccountIdentityGeneration(),
    },
  )
  // Old builds persisted these handoff keys. They are cleanup-only now:
  // current navigation state lives in the typed runtime channel above.
  removeAccountPrivateStorage('pending_search')
  removeAccountPrivateStorage('pending_category')
  showResults()
}

function pick(text: string) {
  query.value = text
  onSubmit()
}

function pickCategory(cat: ItemCategory | null) {
  if (!cat) return
  stageHomeNavigationIntent(
    { kind: 'category', category: cat },
    {
      userId: getActiveAccountId(),
      identityGeneration: captureAccountIdentityGeneration(),
    },
  )
  removeAccountPrivateStorage('pending_category')
  removeAccountPrivateStorage('pending_search')
  showResults()
}

function removeOne(text: string) {
  recent.value = recent.value.filter(s => s !== text)
  writeAccountPrivateStorage(STORAGE_KEY, JSON.stringify(recent.value))
}

function clearHistory() {
  recent.value = []
  removeAccountPrivateStorage(STORAGE_KEY)
}

// Submission always belongs to the marketplace. Browser history may point to
// a profile, a saved search or an external deep link; only Cancel goes back.
function showResults() { uni.switchTab({ url: '/pages/index/index' }) }
function goBack() { navigateBackOr(() => uni.switchTab({ url: '/pages/index/index' })) }
</script>

<style lang="scss" scoped>
.page {
  min-height: 100vh;
  background: var(--canvas);
  max-width: 480px;
  margin: 0 auto;
  display: flex; flex-direction: column;
  padding-bottom: env(safe-area-inset-bottom, 0px);
  box-sizing: border-box;
  overflow-x: hidden;
}

/*
 * box-sizing + min-width: 0 on the flex parent and child are the
 * combination that keeps the cancel button visible no matter how long
 * the placeholder or typed query is. Without min-width: 0 on the flex-1
 * child, the input's intrinsic min-content width refuses to shrink,
 * pushing the cancel button off-screen on narrow viewports — which is
 * what users were seeing when they had to swipe to find it.
 */
.page-header {
  display: flex; align-items: center; gap: 10px;
  padding: 8px 16px;
  padding-top: calc(10px + var(--mp-status-bar, env(safe-area-inset-top, 0px)));
  /* #ifdef MP-WEIXIN */
  /* keep the cancel button out from under the native capsule */
  padding-right: var(--mp-navbar-right-pad, 0px);
  /* #endif */
  background: var(--canvas);
  border-bottom: 0.5px solid var(--border);
  box-sizing: border-box;
  width: 100%;
}

.search-field {
  flex: 1 1 auto;
  min-width: 0;
  display: flex; align-items: center; gap: 8px;
  background: var(--surface-alt);
  border: 0.5px solid var(--border-hair);
  border-radius: var(--radius-md);
  padding: 9px 13px;
  box-sizing: border-box;
}
.sf-input {
  flex: 1 1 auto;
  min-width: 0;
  font-size: 14px;
  color: var(--ink);
  letter-spacing: 0.02em;
  background: transparent;
  border: none; outline: none;
}
.sf-clear {
  width: 18px; height: 18px; border-radius: 50%;
  background: var(--ink-faint);
  color: #fff; font-size: 12px; font-weight: 600;
  display: flex; align-items: center; justify-content: center; flex-shrink: 0;
  cursor: pointer;
}
.cancel-btn {
  font-size: 14px;
  color: var(--ink);
  letter-spacing: 0.02em;
  cursor: pointer;
  flex-shrink: 0;
  &:active { opacity: 0.6; }
}

.body {
  flex: 1;
  padding: 4px 16px 24px;
  box-sizing: border-box;
}

.section {
  margin-top: 20px;
}
.sec-header {
  display: flex; align-items: baseline; justify-content: space-between;
  margin-bottom: 12px;
}
.sec-title {
  font-family: var(--font-serif);
  font-size: 15px; font-weight: 500;
  color: var(--ink);
  letter-spacing: 0.03em;
}
.sec-clear {
  font-size: 11px;
  color: var(--ink-quiet);
  letter-spacing: 0.02em;
  cursor: pointer;
  &:active { opacity: 0.6; }
}

/*
 * Recent-search chips — refinement-pass pattern:
 *   parchment bg pill + inline × remover. Tap chip body to search,
 *   tap × to delete just that entry (debounced via click.stop).
 */
.chip-row {
  display: flex; flex-wrap: wrap; gap: 7px;
}
.chip {
  display: inline-flex; align-items: center; gap: 6px;
  padding: 6px 10px 6px 12px;
  background: var(--parchment);
  color: var(--ink);
  border-radius: var(--radius-pill);
  font-size: 12px;
  letter-spacing: 0.02em;
  cursor: pointer;
  transition: background var(--dur-1, 120ms) var(--ease-std, ease);
  &:active { background: var(--frame); }
}
.chip-text { line-height: 1.2; }
.chip-x {
  width: 12px; height: 12px; position: relative; flex-shrink: 0;
  &::before, &::after {
    content: ''; position: absolute; top: 50%; left: 0; right: 0;
    height: 1.5px; background: var(--ink-quiet);
    border-radius: 1px;
  }
  &::before { transform: rotate(45deg); }
  &::after  { transform: rotate(-45deg); }
  &:active { opacity: 0.5; }
}

.cat-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
}
.cat-tile {
  display: flex; flex-direction: column; align-items: center; gap: 4px;
  padding: 12px 4px;
  background: var(--parchment);
  border-radius: var(--radius-md);
  cursor: pointer;
  transition: background var(--dur-1, 120ms) var(--ease-std, ease);
  &:active { background: var(--frame); }
}
.cat-label {
  font-size: 11px;
  color: var(--ink);
  letter-spacing: 0.02em;
  line-height: 1.2;
  text-align: center;
  overflow-wrap: break-word;
  word-break: break-word;
}
</style>
