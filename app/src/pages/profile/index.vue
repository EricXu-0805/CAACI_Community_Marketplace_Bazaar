<template>
  <view class="page has-sidebar" :class="mpThemeClass" :style="mpChrome">
    <!-- #ifndef H5 -->
    <AppToast />
    <!-- #endif -->
    <!-- #ifdef H5 -->
    <AppSidebar current="profile" />
    <!-- #endif -->

    <!--
      Profile page — campus-market redesign.

      Structure mirrors the reference mock:
        1. Gradient user card (avatar + nickname + location + edit button)
        2. 4-stat strip (non-clickable, just numbers)
        3. Quick-actions grid (4 colorful icon buttons)
        4. 我发布的 (active listings, horizontal scroll)
        5. 已售 (sold listings, horizontal scroll, hidden when empty)
        6. 我收藏的 (favorites, 2-col grid)
        7. 更多 (settings / blocked / sign out)

      Previous 3-tab filter (listed/saved/sold) is gone — the mock
      surfaces everything sequentially so users don't hunt in tabs.
    -->
    <!-- .page-header is display:none at >=768px, and display:none drops the
         node from the accessibility tree — so the heading has to live outside
         it or Mac/iPad get no heading at all. -->
    <text class="sr-only" role="heading" aria-level="1">{{ t('nav.profile') }}</text>

    <view class="page-header u-glass u-glass--hair-b">
      <text class="ph-title">{{ t('nav.profile') }}</text>
    </view>

    <view v-if="authState === 'initializing'" class="login-section">
      <view class="avatar-placeholder">
        <view class="ap-head"></view>
        <view class="ap-body"></view>
      </view>
      <text class="login-hint">{{ t('home.loading') }}</text>
    </view>

    <view v-else-if="authState === 'unavailable'" class="login-section" role="status" aria-live="polite">
      <text class="login-hint">{{ t('auth.sessionUnavailableTitle') }}</text>
      <text class="login-hint">{{ t('auth.sessionUnavailableBody') }}</text>
      <view
        class="login-btn"
        role="button"
        tabindex="0"
        :aria-label="t('home.retry')"
        @click="retrySession"
        @keydown.enter.prevent="retrySession"
        @keydown.space.prevent="retrySession"
      >{{ t('home.retry') }}</view>
    </view>

    <view v-else-if="authState === 'anonymous'" class="login-section">
      <view class="avatar-placeholder">
        <view class="ap-head"></view>
        <view class="ap-body"></view>
      </view>
      <text class="login-hint">{{ t('profile.signInHint') }}</text>
      <view class="login-btn" role="button" :aria-label="t('profile.signIn')" @click="goLogin">{{ t('profile.signIn') }}</view>
    </view>

    <view v-else-if="isLoggedIn" class="logged-in-wrap">
      <!-- User card -->
      <view class="user-card">
        <view class="user-card-bg user-card-layer"></view>
        <view class="user-row user-card-layer">
          <UAvatar :src="currentUser?.avatar_url" :owner="currentUser?.id" :fallback="defaultAvatarSrc" :alt="currentUser?.nickname || 'avatar'" class="avatar-big" />
          <view class="user-info">
            <view class="name-row">
              <text class="nickname">{{ currentUser?.nickname }}</text>
              <UBadge v-if="currentUser?.is_illini_verified" variant="illini" :aria-label="t('profile.illiniVerified')" :label="t('profile.illiniVerified')" />
            </view>
            <view class="user-meta-row">
              <view v-if="currentUser?.uid" class="uid-row" role="button" :aria-label="t('profile.uid')" @click.stop="copyUid">
                <text class="uid-label">{{ t('profile.uid') }}</text>
                <text class="uid-value">{{ currentUser.uid }}</text>
              </view>
              <view class="location">
                <UIcon name="location-pin" size="xs" />
                <text class="location-text">{{ myLocation }}</text>
              </view>
            </view>
            <text class="user-status" v-if="currentUser?.status_text || currentUser?.status_emoji">
              <text v-if="currentUser?.status_emoji" class="us-emoji">{{ currentUser.status_emoji }}</text>
              <text v-if="currentUser?.status_text" class="us-text">{{ currentUser.status_text }}</text>
            </text>
            <text class="user-bio" v-if="currentUser?.bio">{{ currentUser.bio }}</text>
          </view>
          <view class="edit-btn" role="button" :aria-label="t('a11y.edit')" @click="onEditProfile">
            <view class="edit-icon"></view>
            <text class="edit-label">{{ t('profile.edit') }}</text>
          </view>
        </view>

        <!-- 4-stat strip. Every stat opens the matching full list: the rails
             below are horizontal, so without this a user with many listings
             had to swipe blindly instead of scanning a grid. -->
        <view class="stats-row user-card-layer">
          <view class="stat-item" role="button" :aria-label="t('profile.listed')" @click="goMyItems('listed')">
            <text class="stat-num">{{ itemsReady && !itemsError ? listedItems.length : '—' }}</text>
            <text class="stat-label">{{ t('profile.listed') }}</text>
          </view>
          <view class="stat-divider"></view>
          <view class="stat-item" role="button" :aria-label="t('profile.saved')" @click="goMyItems('saved')">
            <text class="stat-num">{{ savedReady && !savedError ? savedItems.length : '—' }}</text>
            <text class="stat-label">{{ t('profile.saved') }}</text>
          </view>
          <view class="stat-divider"></view>
          <view class="stat-item" role="button" :aria-label="t('profile.sold')" @click="goMyItems('sold')">
            <text class="stat-num">{{ itemsReady && !itemsError ? soldItems.length : '—' }}</text>
            <text class="stat-label">{{ t('profile.sold') }}</text>
          </view>
          <view class="stat-divider"></view>
          <view class="stat-item" role="button" :aria-label="t('profile.browsed')" @click="goHistory">
            <text class="stat-num">{{ totalBrowsed }}</text>
            <text class="stat-label">{{ t('profile.browsed') }}</text>
          </view>
        </view>
      </view>

      <!-- Illini verify prompt -->
      <view v-if="!currentUser?.is_illini_verified" class="verify-prompt" role="button" :aria-label="t('profile.verifyTitle')" @click="onVerifyIllini">
        <view class="vp-icon"><UIcon name="check" size="sm" color="currentColor" aria-hidden="true" /></view>
        <view class="vp-text">
          <text class="vp-title">{{ t('profile.verifyTitle') }}</text>
          <text class="vp-sub">{{ t('profile.verifySub') }}</text>
        </view>
        <UIcon class="vp-arrow" name="chevron-right" size="xs" color="campus-blue" aria-hidden="true" />
      </view>

      <!-- SPEC 6.9, from P3.2 on: 通知 → 我的物品 → 我的话题 → 我的收藏 → 订阅的话题 →
           关注的人 → 最近浏览 → 订阅的搜索 → 设置. -->
      <view class="section-block">
        <view class="list-menu list-menu--first">
          <view class="menu-row" role="button" :aria-label="t('notif.title')" @click="goNotifications">
            <UIcon name="bell" size="sm" color="ink-soft" />
            <text class="menu-row-text">{{ t('notif.title') }}</text>
            <view v-if="unreadNotifCount > 0" class="menu-badge">{{ unreadNotifCount }}</view>
            <UIcon name="chevron-right" size="sm" color="text-faint" />
          </view>
        </view>
      </view>

      <!-- 我的发布 — 在售 / 已售 标签 (v5 kit; 草稿 deferred per decision) -->
      <view class="section-block">
        <view class="my-tabs" role="tablist" :aria-label="t('profile.listed')">
          <view
            :class="['my-tab', { active: myTab === 'active' }]"
            role="tab"
            :tabindex="myTab === 'active' ? 0 : -1"
            :aria-selected="myTab === 'active' ? 'true' : 'false'"
            aria-controls="profile-listings-panel"
            @click="myTab = 'active'"
            ref="activeTabEl"
          >
            <text class="my-tab-label">{{ t('profile.tabActive') }}</text>
            <text v-if="listedItems.length > 0" class="my-tab-count">{{ listedItems.length }}</text>
          </view>
          <view
            :class="['my-tab', { active: myTab === 'sold' }]"
            role="tab"
            :tabindex="myTab === 'sold' ? 0 : -1"
            :aria-selected="myTab === 'sold' ? 'true' : 'false'"
            aria-controls="profile-listings-panel"
            @click="myTab = 'sold'"
            ref="soldTabEl"
          >
            <text class="my-tab-label">{{ t('profile.tabSold') }}</text>
            <text v-if="soldItems.length > 0" class="my-tab-count">{{ soldItems.length }}</text>
          </view>
          <!-- The rail below only scrolls sideways, so give the active tab a
               way out to the full grid instead of making users swipe. -->
          <view
            v-if="currentListings.length > 0"
            class="see-all"
            role="button"
            :aria-label="t('profile.seeAll')"
            @click="goMyItems(myTab === 'sold' ? 'sold' : 'listed')"
          >
            <text class="see-all-label">{{ t('profile.seeAll') }}</text>
            <UIcon name="chevron-right" size="xs" color="text-faint" />
          </view>
        </view>
        <view v-if="itemsLoading || !itemsReady" id="profile-listings-panel" class="empty-mini" role="tabpanel" aria-busy="true">
          <text class="empty-mini-text">{{ t('home.loading') }}</text>
        </view>
        <view v-else-if="itemsError" id="profile-listings-panel" class="empty-mini" role="tabpanel" aria-live="assertive">
          <text class="empty-mini-text">{{ t('error.loadFailed') }}</text>
          <view class="mini-retry" role="button" tabindex="0" @click="retryLoadMine" @keydown.enter.prevent="retryLoadMine" @keydown.space.prevent="retryLoadMine">{{ t('home.retry') }}</view>
        </view>
        <view v-else-if="currentListings.length === 0" id="profile-listings-panel" class="empty-mini" role="tabpanel">
          <UEmptyArt name="bag" :size="104" />
          <text class="empty-mini-text">{{ myTab === 'sold' ? t('profile.noSold') : t('profile.noListings') }}</text>
          <view v-if="myTab !== 'sold'" class="mini-retry" role="button" tabindex="0" @click="goPublish" @keydown.enter.prevent="goPublish" @keydown.space.prevent="goPublish">{{ t('home.publishSell') }}</view>
        </view>
        <scroll-view v-else id="profile-listings-panel" scroll-x class="horz-scroll" :show-scrollbar="false" role="tabpanel">
          <view class="horz-row u-stagger" :key="myTab">
            <view
              v-for="item in currentListings"
              :key="item.id"
              :class="['horz-card', { sold: item.status === 'sold' }]"
              role="button"
              :aria-label="localize(item.title_i18n, item.title)"
              @click="goDetail(item.id)"
              @touchstart="cardLongPress.onTouchstart(item)"
              @touchend="cardLongPress.onTouchend"
              @touchcancel="cardLongPress.onTouchcancel"
              @touchmove="cardLongPress.onTouchmove"
            >
              <view
                class="horz-more"
                role="button"
                tabindex="0"
                :aria-label="t('a11y.more') + ': ' + localize(item.title_i18n, item.title)"
                :aria-haspopup="item.status === 'sold' ? undefined : 'menu'"
                :title="t('a11y.more') + ': ' + localize(item.title_i18n, item.title)"
                @click.stop="onCardLongPress(item)"
                @keydown.enter.stop.prevent="onCardLongPress(item)"
                @keydown.space.stop.prevent="onCardLongPress(item)"
                @touchstart.stop
                @touchend.stop
                @touchcancel.stop
                @touchmove.stop
              >
                <UIcon name="more-horizontal" size="xs" color="currentColor" />
              </view>
              <image
                v-if="thumbUrl(item.images?.[0], 'list')"
                :src="thumbUrl(item.images?.[0], 'list')"
                :alt="localize(item.title_i18n, item.title)"
                class="horz-img"
                mode="aspectFill"
                lazy-load
              />
              <view v-else class="horz-img u-thumb-ph u-thumb-ph--fill"><text class="u-thumb-ph-seal">玉</text></view>
              <view class="horz-info">
                <text class="horz-title">{{ localize(item.title_i18n, item.title) }}</text>
                <view class="horz-price-row">
                  <text v-if="item.listing_type === 'wanted'" class="u-wanted-tag">{{ t('item.wanted') }}</text>
                  <text :class="['horz-price', { free: item.listing_type !== 'wanted' && (!item.price || item.price === 0) }]">{{ listingPriceLabel(item, t) }}</text>
                </view>
                <text v-if="listingPastNote(item)" class="u-listing-past">{{ t(listingPastNote(item)) }}</text>
                <text v-if="item.status !== 'active'" :class="['horz-status', item.status]">
                  {{ t('status.' + item.status) }}
                </text>
              </view>
            </view>
          </view>
        </scroll-view>
      </view>

      <view class="section-block">
        <view class="list-menu list-menu--first">
          <view class="menu-row" role="button" :aria-label="t('profile.myTopics')" data-test="my-topics" @click="goTopics('mine')">
            <UIcon name="messages" size="sm" color="ink-soft" />
            <text class="menu-row-text">{{ t('profile.myTopics') }}</text>
            <UIcon name="chevron-right" size="sm" color="text-faint" />
          </view>
        </view>
      </view>

      <!-- 我收藏的 -->
      <view class="section-block">
        <view
          class="block-title-row"
          :class="{ tappable: savedItems.length > 0 }"
          :role="savedItems.length > 0 ? 'button' : undefined"
          :aria-label="savedItems.length > 0 ? t('profile.seeAll') : undefined"
          @click="savedItems.length > 0 && goMyItems('saved')"
        >
          <text class="block-title">{{ t('profile.savedSection') }}</text>
          <view v-if="savedItems.length > 0" class="btr-right">
            <text class="block-count">{{ savedItems.length }}</text>
            <UIcon name="chevron-right" size="xs" color="text-faint" />
          </view>
        </view>
        <!-- 商品｜话题: saved listings are shown here, saved topics on their own page. -->
        <view class="saved-kinds" role="tablist" :aria-label="t('profile.savedSection')">
          <text class="saved-kind active" role="tab" aria-selected="true">{{ t('profile.savedItems') }}</text>
          <text class="saved-kind" role="tab" tabindex="0" aria-selected="false" data-test="saved-topics"
            @click="goTopics('saved')" @keydown.enter.prevent="goTopics('saved')" @keydown.space.prevent="goTopics('saved')">{{ t('profile.savedTopics') }}</text>
        </view>
        <view v-if="savedLoading || !savedReady" class="empty-mini" aria-busy="true">
          <text class="empty-mini-text">{{ t('home.loading') }}</text>
        </view>
        <view v-else-if="savedError" class="empty-mini" aria-live="assertive">
          <text class="empty-mini-text">{{ t('error.loadFailed') }}</text>
          <view class="mini-retry" role="button" tabindex="0" @click="retryLoadMine" @keydown.enter.prevent="retryLoadMine" @keydown.space.prevent="retryLoadMine">{{ t('home.retry') }}</view>
        </view>
        <view v-else-if="savedItems.length === 0" class="empty-mini">
          <UEmptyArt name="favorites" :size="104" />
          <text class="empty-mini-text">{{ t('profile.noSaved') }}</text>
          <view class="mini-retry" role="button" tabindex="0" @click="goBrowse" @keydown.enter.prevent="goBrowse" @keydown.space.prevent="goBrowse">{{ t('discovery.browse') }}</view>
        </view>
        <view v-else class="fav-grid u-stagger">
          <view
            v-for="item in savedItems"
            :key="item.id"
            class="fav-card u-rise"
            role="button"
            :aria-label="localize(item.title_i18n, item.title)"
            @click="goDetail(item.id)"
          >
            <view class="fav-img-wrap">
              <image
                v-if="thumbUrl(item.images?.[0], 'list')"
                :src="thumbUrl(item.images?.[0], 'list')"
                :alt="localize(item.title_i18n, item.title)"
                class="fav-img"
                mode="aspectFill"
                lazy-load
              />
              <view v-else class="fav-img u-thumb-ph u-thumb-ph--fill"><text class="u-thumb-ph-seal">玉</text></view>
            </view>
            <view class="fav-body">
              <text class="fav-title">{{ localize(item.title_i18n, item.title) }}</text>
              <view class="fav-meta">
                <text v-if="item.listing_type === 'wanted'" class="u-wanted-tag">{{ t('item.wanted') }}</text>
                <text :class="['fav-price', { free: item.listing_type !== 'wanted' && (!item.price || item.price === 0) }]">{{ listingPriceLabel(item, t) }}</text>
                <text v-if="item.status === 'sold'" class="fav-status sold">{{ t('status.sold') }}</text>
                <text v-else-if="item.status === 'reserved'" class="fav-status reserved">{{ t('status.reserved') }}</text>
                <text v-else-if="item.profile" class="fav-seller">{{ item.profile.nickname }}</text>
              </view>
              <text v-if="listingPastNote(item)" class="u-listing-past">{{ t(listingPastNote(item)) }}</text>
            </view>
          </view>
        </view>
      </view>

      <view class="section-block">
        <view class="list-menu list-menu--first">
          <view class="menu-row" role="button" :aria-label="t('profile.watchedTopics')" data-test="watched-topics" @click="goTopics('watched')">
            <UIcon name="bell" size="sm" color="ink-soft" />
            <text class="menu-row-text">{{ t('profile.watchedTopics') }}</text>
            <UIcon name="chevron-right" size="sm" color="text-faint" />
          </view>
          <view class="menu-row" role="button" :aria-label="t('nav.following')" @click="goFollowing">
            <UIcon name="heart" size="sm" color="ink-soft" />
            <text class="menu-row-text">{{ t('nav.following') }}</text>
            <UIcon name="chevron-right" size="sm" color="text-faint" />
          </view>
          <view class="menu-row" role="button" :aria-label="t('profile.history')" @click="goHistory">
            <UIcon name="history" size="sm" color="ink-soft" />
            <text class="menu-row-text">{{ t('profile.history') }}</text>
            <UIcon name="chevron-right" size="sm" color="text-faint" />
          </view>
          <view class="menu-row" role="button" :aria-label="t('savedSearch.title')" @click="goSavedSearches">
            <UIcon name="search" size="sm" color="ink-soft" />
            <text class="menu-row-text">{{ t('savedSearch.title') }}</text>
            <UIcon name="chevron-right" size="sm" color="text-faint" />
          </view>
        </view>
      </view>

      <!-- 更多 -->
      <view class="section-block">
        <text class="block-title">{{ t('profile.moreSection') }}</text>
        <view class="list-menu">
          <view class="menu-row" role="button" :aria-label="t('settings.title')" @click="goSettings">
            <UIcon name="settings" size="sm" color="ink-soft" />
            <text class="menu-row-text">{{ t('settings.title') }}</text>
            <UIcon name="chevron-right" size="sm" color="text-faint" />
          </view>
        </view>
      </view>

      <view style="height: 80px;"></view>
    </view>

    <CustomTabBar current="profile" />
  </view>
</template>

<script setup lang="ts">
import { useDomKeydown } from '../../composables/useDomKeydown'
import { mpChromeVars, mpThemeClass } from '../../composables/useMpChrome'
const mpChrome = mpChromeVars()
// #ifndef H5
import AppToast from '../../components/AppToast.vue'
// #endif
import { ref, computed, nextTick, watch } from 'vue'
import { onShow, onHide, onPullDownRefresh, onShareAppMessage, onShareTimeline, onUnload } from '@dcloudio/uni-app'
import { useAuth } from '../../composables/useAuth'
import { useI18n } from '../../composables/useI18n'
import { stopIfRestricted } from '../../composables/useRestriction'
import { captureAccountIdentityGeneration, getActiveAccountId } from '../../composables/accountScope'
import { stagePublishNavigationIntent } from '../../api/navigationIntent'
import { useTheme } from '../../composables/useTheme'
// #ifdef H5
import AppSidebar from '../../components/AppSidebar.vue'
// #endif
import CustomTabBar from '../../components/CustomTabBar.vue'
import UAvatar from '../../components/UAvatar.vue'
import UBadge from '../../components/UBadge.vue'
import UIcon from '../../components/UIcon.vue'
import UEmptyArt from '../../components/UEmptyArt.vue'
import { localizeLocation } from '../../composables/useCampusSpots'
import { useItems } from '../../composables/useItems'
import { useFavorites } from '../../composables/useFavorites'
import { useNotifications } from '../../composables/useNotifications'
import { useLongPress } from '../../composables/useLongPress'
import { writeKept } from '../../composables/keptInput'
import type { Item } from '../../types'
import { formatPrice, friendlyErrorMessage, listingPriceLabel, thumbUrl } from '../../utils'
import { listingPastNote } from '../../utils/listingDetails'
import { captureException } from '../../utils/sentry'
import { safeAvatarThumbUrl } from '../../utils/publicResource'
import {
  createAccountPageScope,
  type AccountPageRequest,
} from '../../composables/accountPageScope'
import { readAccountPrivateStorage } from '../../api/accountLocalPrivacy'

const { t, lang, localize } = useI18n()

// Keep owner-action failures visible to both the seller and diagnostics.
function reportOwnerActionFailure(source: string, error: unknown): void {
  // #ifdef H5
  captureException(error, { tags: { source }, level: 'warning' })
  // #endif
}
const { isDark } = useTheme()
const defaultAvatarSrc = computed(() =>
  isDark.value ? '/static/default-avatar-dark.svg' : '/static/default-avatar.svg'
)
const { currentUser, isLoggedIn, authState, awaitAuthReady, requireAuth, init } = useAuth()

function retrySession() {
  if (authState.value === 'unavailable') void init()
}
const myLocation = computed(() =>
  localizeLocation(currentUser.value?.location, lang.value as 'en' | 'zh') || 'UIUC'
)
const {
  items: homeItems,
  fetchMyItems,
  updateItemStatus,
  fetchItemSaleCandidates,
  markItemSold,
  markItemSoldWithoutBuyer,
  undoableItemSale,
  undoItemSale,
  deleteItem,
} = useItems()
const { loadMyFavorites, fetchMyFavoriteItems } = useFavorites()
const { unreadNotifCount, fetchNotifications } = useNotifications()

const myItems = ref<Item[]>([])
const savedItems = ref<Item[]>([])
const itemsReady = ref(false)
const savedReady = ref(false)
const itemsLoading = ref(false)
const savedLoading = ref(false)
// Listings and favorites fail independently. A single global flag made one
// failed endpoint erase a successful section and made retry briefly repaint
// both sections as a healthy empty account.
const itemsError = ref(false)
const savedError = ref(false)
const totalBrowsed = ref(0)

/*
 * Read the browse-history count from local storage. Source-of-truth for
 * what gets shown next to the "Browsed" stat on the profile.
 *
 * Pre-fix this read 'browse_history' — a key that was never written by
 * any code path. useHistory.ts has been writing to 'viewHistory' (items)
 * and 'postViewHistory' (plaza posts) since the composable was added,
 * so the count was permanently 0. Reading both keys mirrors what the
 * /pages/history/index page actually displays (items + posts in two
 * tabs), so a user who has viewed 3 items and 2 posts sees "5".
 *
 * Each storage value is a JSON-stringified array of objects (Item or
 * Post). uni storage on H5 returns the parsed object directly when
 * setStorageSync was given a non-string; on mp it returns the string.
 * Handle both shapes so we don't depend on platform quirks.
 */
function loadBrowsedCount() {
  let total = 0
  for (const key of ['viewHistory', 'postViewHistory'] as const) {
    try {
      const stored = readAccountPrivateStorage<unknown>(key, '')
      if (!stored.allowed) continue
      const raw = stored.value
      if (typeof raw === 'string' && raw) {
        const arr = JSON.parse(raw)
        if (Array.isArray(arr)) total += arr.length
      } else if (Array.isArray(raw)) {
        total += raw.length
      }
    } catch { /* corrupt key — skip */ }
  }
  totalBrowsed.value = total
}

const listedItems = computed(() => myItems.value.filter(i => i.status !== 'sold'))
const soldItems = computed(() => myItems.value.filter(i => i.status === 'sold'))

// 我的发布 — 在售 / 已售 sub-tabs (v5 kit). 草稿 (drafts) deferred per
// decision: there's no draft item status in the schema yet.
const myTab = ref<'active' | 'sold'>('active')
const currentListings = computed(() => (myTab.value === 'sold' ? soldItems.value : listedItems.value))

function clearProfilePrivateState() {
  myItems.value = []
  savedItems.value = []
  totalBrowsed.value = 0
  myTab.value = 'active'
  itemsReady.value = false
  savedReady.value = false
  itemsLoading.value = false
  savedLoading.value = false
  itemsError.value = false
  savedError.value = false
}

const profilePageScope = createAccountPageScope(() => {
  // This callback runs synchronously inside transitionAccount(). The previous
  // account's refs are gone before Vue can render the newly-adopted identity.
  clearProfilePrivateState()
})
const profileActionScope = createAccountPageScope(() => {})
let profilePageVisible = false
let profileShowEpoch = 0

function beginOwnedItemAction(item: Item): AccountPageRequest | null {
  const uid = currentUser.value?.id
  if (!uid || item.user_id !== uid) return null
  return profileActionScope.begin(uid)
}

const activeTabEl = ref<unknown>(null)
const soldTabEl = ref<unknown>(null)
useDomKeydown(activeTabEl, event => onMyTabKeydown(event, 'active'))
useDomKeydown(soldTabEl, event => onMyTabKeydown(event, 'sold'))

function onMyTabKeydown(event: KeyboardEvent, current: 'active' | 'sold') {
  const keys: Array<'active' | 'sold'> = ['active', 'sold']
  const index = keys.indexOf(current)
  let nextIndex = index
  if (event.key === 'ArrowRight' || event.key === 'ArrowDown') nextIndex = (index + 1) % keys.length
  else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') nextIndex = (index - 1 + keys.length) % keys.length
  else if (event.key === 'Home') nextIndex = 0
  else if (event.key === 'End') nextIndex = keys.length - 1
  else if (event.key === 'Enter' || event.key === ' ' || event.key === 'Spacebar') {
    event.preventDefault()
    myTab.value = current
    return
  } else return

  event.preventDefault()
  myTab.value = keys[nextIndex]
  const tabList = (event.currentTarget as HTMLElement | null)?.parentElement
  nextTick(() => tabList?.querySelectorAll<HTMLElement>('[role="tab"]')[nextIndex]?.focus())
}

onShareAppMessage(() => {
  const u = currentUser.value
  if (!u) return { title: t('share.marketplace'), path: '/pages/index/index' }
  return {
    title: t('share.profile', { name: u.nickname || t('app.user') }),
    path: `/pages/seller/index?id=${u.id}`,
    imageUrl: safeAvatarThumbUrl(u.avatar_url, u.id) || defaultAvatarSrc.value,
  }
})

onShareTimeline(() => {
  const u = currentUser.value
  if (!u) return { title: t('share.marketplace') }
  return {
    title: t('share.profile', { name: u.nickname || t('app.user') }),
    query: `id=${u.id}`,
    imageUrl: safeAvatarThumbUrl(u.avatar_url, u.id) || defaultAvatarSrc.value,
  }
})

async function loadMine(
  uid: string,
  options: { forceItems?: boolean; showError?: boolean } = {},
): Promise<{ itemsOk: boolean; savedOk: boolean }> {
  const request = profilePageScope.begin(uid)
  if (!request) return { itemsOk: false, savedOk: false }
  itemsLoading.value = true
  savedLoading.value = true
  itemsError.value = false
  savedError.value = false

  const [itemsResult, savedResult] = await Promise.allSettled([
    fetchMyItems(uid, {
      force: options.forceItems,
      accountToken: request.accountToken,
    }),
    Promise.all([
      loadMyFavorites(uid),
      fetchMyFavoriteItems(uid),
    ]).then(([, favItems]) => favItems),
  ])
  if (!profilePageScope.isCurrent(request)) return { itemsOk: false, savedOk: false }

  if (itemsResult.status === 'fulfilled') myItems.value = itemsResult.value
  else itemsError.value = true
  if (savedResult.status === 'fulfilled') savedItems.value = savedResult.value
  else savedError.value = true

  itemsReady.value = true
  savedReady.value = true
  itemsLoading.value = false
  savedLoading.value = false
  const result = {
    itemsOk: !itemsError.value,
    savedOk: !savedError.value,
  }
  void fetchNotifications().catch(() => {})
  if ((!result.itemsOk || !result.savedOk) && options.showError !== false) {
    uni.showToast({ title: t('error.loadFailed'), icon: 'none' })
  }
  return result
}

function retryLoadMine() {
  const uid = currentUser.value?.id
  if (!uid || itemsLoading.value || savedLoading.value) return
  void loadMine(uid, { forceItems: true })
}

onShow(async () => {
  profilePageVisible = true
  const showEpoch = ++profileShowEpoch
  // A tab cold-start can fire onShow before the persisted session/profile has
  // been restored. Waiting avoids both a false sign-in prompt and the old
  // one-shot loadMine() early return.
  await awaitAuthReady()
  if (!profilePageVisible || showEpoch !== profileShowEpoch) return
  const uid = currentUser.value?.id
  if (!uid) {
    profilePageScope.invalidate()
    clearProfilePrivateState()
    return
  }
  loadBrowsedCount()
  await loadMine(uid)
})

onHide(() => {
  profilePageVisible = false
  profileShowEpoch += 1
  profilePageScope.invalidate()
  profileActionScope.invalidate()
})

// A tab page survives cross-tab auth changes. The authoritative account-scope
// listener above already erased A synchronously; this watcher starts B's load
// only after B's gate-bearing profile is ready.
watch(() => currentUser.value?.id || null, (uid, previousUid) => {
  if (uid === previousUid) return
  profilePageScope.invalidate()
  clearProfilePrivateState()
  if (!uid) return
  loadBrowsedCount()
  void loadMine(uid)
})

onUnload(() => {
  profilePageVisible = false
  profileShowEpoch += 1
  clearProfilePrivateState()
  profilePageScope.dispose()
  profileActionScope.dispose()
})

/*
 * Long-press on a listing card opens an action sheet so users can still
 * edit / mark-sold / unreserve / delete without needing dedicated tap
 * targets on the card body (the new horizontal-scroll card is too small
 * to fit buttons inline).
 */
/* 3s threshold prevents accidental edit/markSold/delete from a
   thumb resting on a card while scrolling. Owner actions are
   destructive enough to warrant the longer hold. */
const cardLongPress = useLongPress<[Item]>((item) => onCardLongPress(item), 3000)

function onCardLongPress(item: Item) {
  if (undoing?.accountToken.userId === item.user_id || (item.status === 'sold' && stopIfRestricted())) return
  const actionRequest = beginOwnedItemAction(item)
  if (!actionRequest) return
  if (item.status === 'sold') {
    void undoSale(item.id, actionRequest)
    return
  }

  const actions: Array<{ label: string; run: () => void | Promise<void> }> = []
  if (item.status === 'active') {
    actions.push({ label: t('profile.edit'), run: () => {
      if (profileActionScope.isCurrent(actionRequest)) goEdit(item.id)
    } })
    actions.push({ label: t('profile.markSold'), run: () => markAsSold(item.id, actionRequest) })
  } else if (item.status === 'reserved') {
    actions.push({ label: t('profile.markSold'), run: () => markAsSold(item.id, actionRequest) })
    actions.push({ label: t('detail.unreserve'), run: () => unreserveItem(item.id, actionRequest) })
  }
  actions.push({ label: t('profile.delete'), run: () => onDeleteItem(item.id, actionRequest) })

  uni.showActionSheet({
    itemList: actions.map(a => a.label),
    success: (res) => {
      if (!profileActionScope.isCurrent(actionRequest)) return
      const picked = actions[res.tapIndex]
      if (picked) picked.run()
    },
  })
}

onPullDownRefresh(async () => {
  try {
    const uid = currentUser.value?.id
    if (!uid) return
    loadBrowsedCount()
    // Explicit refresh bypasses the my-items SWR TTL guard. loadMine owns the
    // account token + page epoch, so a late pull from A cannot clear/replace B.
    const loaded = await loadMine(uid, { forceItems: true, showError: false })
    if ((!loaded.itemsOk || !loaded.savedOk) && currentUser.value?.id === uid) {
      uni.showToast({ title: t('error.loadFailed'), icon: 'none' })
    }
  } catch (error) {
    console.warn('[profile] refresh failed')
    uni.showToast({ title: t('error.loadFailed'), icon: 'none' })
  } finally {
    uni.stopPullDownRefresh()
  }
})

function formatJoinDate(dateStr: string): string {
  const d = new Date(dateStr)
  return `${d.getFullYear()}-${d.getMonth() + 1}`
}

function goLogin() {
  requireAuth('/pages/profile/index')
}

function goDetail(id: string) {
  uni.navigateTo({ url: `/pages/detail/index?id=${id}` })
}

function goBrowse() { uni.switchTab({ url: '/pages/index/index' }) }
function goPublish() {
  if (stopIfRestricted()) return
  stagePublishNavigationIntent({ listingType: 'sell', category: '' }, {
    userId: getActiveAccountId(), identityGeneration: captureAccountIdentityGeneration(),
  })
  uni.switchTab({ url: '/pages/publish/index' })
}

function goEdit(id: string) {
  if (stopIfRestricted()) return
  uni.navigateTo({ url: `/pages/publish/edit?id=${id}` })
}

function onEditProfile() { if (!stopIfRestricted()) uni.navigateTo({ url: '/pages/profile/edit' }) }

function onVerifyIllini() {
  uni.navigateTo({ url: '/pages/illini-verify/index' })
}
function goNotifications() { uni.navigateTo({ url: '/pages/notifications/index' }) }
function goSettings() { uni.navigateTo({ url: '/pages/settings/index' }) }
function goHistory() { uni.navigateTo({ url: '/pages/history/index' }) }
function goMyItems(tab: 'listed' | 'sold' | 'saved') {
  uni.navigateTo({ url: `/pages/my-items/index?tab=${tab}` })
}
function goFollowing() { uni.navigateTo({ url: '/pages/following/index' }) }
function goTopics(view: 'mine' | 'watched' | 'saved') { uni.navigateTo({ url: `/pages/my-topics/index?view=${view}` }) }
function goSavedSearches() { uni.navigateTo({ url: '/pages/saved-searches/index' }) }

function copyUid() {
  if (!currentUser.value?.uid) return
  uni.setClipboardData({
    data: currentUser.value.uid,
    success: () => uni.showToast({ title: t('profile.uidCopied'), icon: 'success' }),
  })
}

async function markAsSold(id: string, actionRequest: AccountPageRequest) {
  if (!profileActionScope.isCurrent(actionRequest)) return
  const isCurrent = () => profileActionScope.isCurrent(actionRequest)
  try {
    const candidates = await fetchItemSaleCandidates(id, {
      accountToken: actionRequest.accountToken,
    })
    if (!isCurrent()) return
    if (candidates.length === 0) {
      // If the RPC response was lost after commit, the next candidate lookup
      // is intentionally empty because the item is terminal. Refresh once and
      // surface the committed outcome instead of offering another confirmation.
      const uid = actionRequest.accountToken.userId
      if ((await loadMine(uid, { forceItems: true })).itemsOk && isCurrent()) {
        if (myItems.value.some(item => item.id === id && item.status === 'sold')) {
          uni.showToast({ title: t('profile.markedSold'), icon: 'success' })
          return
        }
      } else {
        // A reread that failed has not shown the listing is still unsold, and
        // loadMine has already reported the failure, so stop here.
        return
      }
      confirmSale(null)
      return
    }
    if (candidates.length > 6) {
      uni.showModal({
        title: t('profile.chooseAcceptedOffer'),
        content: t('profile.tooManyAcceptedOffers'),
        confirmText: t('profile.openMessages'),
        success: (res) => { if (res.confirm && isCurrent()) uni.switchTab({ url: '/pages/messages/index' }) },
      })
      return
    }
    function confirmSale(candidate: typeof candidates[number] | null) {
      if (!isCurrent()) return
      uni.showModal({
        title: t('profile.markSoldTitle'),
        content: candidate
          ? t('profile.confirmDealWith')
            .replace('{name}', candidate.counterparty_name || t('app.user'))
            .replace('{price}', formatPrice(candidate.agreed_price, t('home.free')))
          : t('profile.markSoldWithoutBuyerHint'),
        confirmText: t('profile.markSoldConfirm'),
        success: async (res) => {
          if (!res.confirm || !isCurrent()) return
          const uid = actionRequest.accountToken.userId
          try {
            if (candidate) {
              await markItemSold(id, candidate.offer_id, { accountToken: actionRequest.accountToken })
            } else {
              await markItemSoldWithoutBuyer(id, { accountToken: actionRequest.accountToken })
            }
            if (!isCurrent()) return
            homeItems.value = homeItems.value.filter(i => i.id !== id)
            if (!(await loadMine(uid, { forceItems: true })).itemsOk) return
            if (!isCurrent()) return
            uni.showToast({ title: t('profile.markedSold'), icon: 'success' })
          } catch (error: any) {
            if (!isCurrent()) return
            if (!candidate && error?.code === 'PGRST202') {
              uni.showModal({ title: t('profile.saleOfferRequiredTitle'), content: t('profile.saleOfferRequired'), showCancel: false })
              return
            }
            if (!candidate && error?.message === 'accepted_offer_exists') {
              await markAsSold(id, actionRequest)
              return
            }
            reportOwnerActionFailure('profile.mark_item_sold', error)
            uni.showToast({
              title: friendlyErrorMessage(error, lang.value as 'en' | 'zh') || t('profile.markFail'),
              icon: 'none',
              duration: 2500,
            })
            // Sold by an earlier press, whose answer this one put aside: the card still shows the listing for sale.
            if (error?.message === 'sale_already_attributed') void loadMine(uid, { forceItems: true, showError: false })
          }
        },
      })
    }
    if (candidates.length === 1) {
      confirmSale(candidates[0])
      return
    }
    uni.showActionSheet({
      itemList: candidates.map(candidate => `${candidate.counterparty_name} · ${formatPrice(candidate.agreed_price, t('home.free'))}`),
      success: (res) => {
        const candidate = candidates[res.tapIndex]
        if (candidate) confirmSale(candidate)
      },
    })
  } catch (error: any) {
    if (!isCurrent()) return
    reportOwnerActionFailure('profile.sale_candidates', error)
    uni.showToast({
      title: friendlyErrorMessage(error, lang.value as 'en' | 'zh') || t('profile.markFail'),
      icon: 'none',
      duration: 2500,
    })
  }
}

async function unreserveItem(id: string, actionRequest: AccountPageRequest) {
  if (!profileActionScope.isCurrent(actionRequest)) return
  const uid = actionRequest.accountToken.userId
  try {
    await updateItemStatus(id, 'active')
    if (!profileActionScope.isCurrent(actionRequest)) return
    if (!(await loadMine(uid, { forceItems: true })).itemsOk) return
    if (!profileActionScope.isCurrent(actionRequest)) return
    uni.showToast({ title: t('detail.unreserved'), icon: 'success' })
  } catch (error: any) {
    if (!profileActionScope.isCurrent(actionRequest)) return
    reportOwnerActionFailure('profile.unreserve_item', error)
    uni.showToast({
      title: friendlyErrorMessage(error, lang.value as 'en' | 'zh') || t('profile.markFail'),
      icon: 'none',
      duration: 2500,
    })
  }
}

// One undo at a time. Until it is answered its card still shows as sold, and no menu opens: another action begun on this
// page would discard the answer. Kept is the request that is out, not only whose it is: another account signing in
// meanwhile is not held up, and when the first one comes back and undoes again, its older answer ends nothing.
let undoing: AccountPageRequest | null = null

async function undoSale(id: string, actionRequest: AccountPageRequest) {
  const isCurrent = () => profileActionScope.isCurrent(actionRequest)
  const { accountToken } = actionRequest
  const uid = accountToken.userId
  const fail = (error: any) => {
    reportOwnerActionFailure('profile.undo_item_sale', error)
    uni.showToast({
      title: friendlyErrorMessage(error, lang.value as 'en' | 'zh') || t('profile.markFail'),
      icon: 'none',
      duration: 2500,
    })
  }
  try {
    const confirmedAt = await undoableItemSale(id, { accountToken })
    if (!isCurrent()) return
    if (!confirmedAt) {
      // The card can be older than the listing: an undo whose answer was lost, or one from another tab.
      if (!(await loadMine(uid, { forceItems: true })).itemsOk || !isCurrent()) return
      const listing = myItems.value.find(item => item.id === id)
      if (listing?.status === 'sold') {
        uni.showToast({ title: t('profile.soldItemProtected'), icon: 'none', duration: 2500 })
        return
      }
      writeKept(accountToken, `rating:${id}`, null)
      if (listing) uni.showToast({ title: t('profile.soldUndone'), icon: 'success' })
      return
    }
    uni.showModal({
      title: t('profile.undoSoldTitle'),
      content: t('profile.undoSoldHint'),
      confirmText: t('profile.undoSoldConfirm'),
      success: async (res) => {
        if (!res.confirm || !isCurrent()) return
        undoing = actionRequest
        try {
          await undoItemSale(id, confirmedAt, { accountToken })
          // Once this page was left, what the seller has written since can be about a later sale.
          if (!isCurrent()) return
          writeKept(accountToken, `rating:${id}`, null)
          if (!(await loadMine(uid, { forceItems: true })).itemsOk) return
          if (!isCurrent()) return
          uni.showToast({ title: t('profile.soldUndone'), icon: 'success' })
        } catch (error: any) {
          if (!isCurrent()) return
          fail(error)
          if (error?.message === 'sale_undo_changed') void loadMine(uid, { forceItems: true, showError: false })
        } finally {
          if (undoing === actionRequest) undoing = null
        }
      },
    })
  } catch (error: any) {
    if (isCurrent()) fail(error)
  }
}

function onDeleteItem(id: string, actionRequest: AccountPageRequest) {
  if (!profileActionScope.isCurrent(actionRequest)) return
  uni.showModal({
    title: t('profile.deleteTitle'),
    content: t('profile.deleteConfirm'),
    success: async (res) => {
      if (!res.confirm || !profileActionScope.isCurrent(actionRequest)) return
      const uid = actionRequest.accountToken.userId
      try {
        await deleteItem(id)
        if (!profileActionScope.isCurrent(actionRequest)) return
        if (!(await loadMine(uid, { forceItems: true })).itemsOk) return
        if (!profileActionScope.isCurrent(actionRequest)) return
        uni.showToast({ title: t('profile.deleted'), icon: 'success' })
      } catch (error: any) {
        if (!profileActionScope.isCurrent(actionRequest)) return
        reportOwnerActionFailure('profile.delete_item', error)
        uni.showToast({
          title: friendlyErrorMessage(error, lang.value as 'en' | 'zh') || t('profile.deleteFailed'),
          icon: 'none',
          duration: 2500,
        })
      }
    },
  })
}
</script>

<style lang="scss" scoped>
.page {
  min-height: 100vh; background: var(--bg-subtle);
  max-width: 480px; margin: 0 auto; padding-bottom: calc(70px + env(safe-area-inset-bottom, 0px));
}

.page-header {
  padding: 11px 16px;
  padding-top: calc(11px + var(--mp-status-bar, env(safe-area-inset-top, 0px)));
  /* fill + blur + bottom hairline come from .u-glass + .u-glass--hair-b */
  position: sticky; top: 0; z-index: 50;
}
.ph-title { font-size: 17px; font-weight: 700; color: var(--text-primary); }

/* P1 §1.6: soften page-title color in dark — pure cream-on-charcoal
 * (--text-primary → --ink #F0E8D6) hits ~14:1 contrast on the
 * deepened dark canvas, which reads as "shouting" for a header.
 * Drop to --ink-strong (0.92α) for a more comfortable ~12:1 while
 * staying well above AA. Scoped-style specificity beats the App.vue
 * global rule, so the override has to live per-page. Light unchanged. */
/* #ifdef H5 */
[data-theme="dark"] .ph-title { color: var(--ink-strong); }
@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) .ph-title { color: var(--ink-strong); }
}
/* #endif */
/* #ifdef H5 */
@media (min-width: 768px) {
  .page-header { display: none; }
  .page { padding-bottom: 0; max-width: none; margin: 0; }
  .logged-in-wrap,
  .login-section {
    max-width: 980px;
    margin-left: auto;
    margin-right: auto;
  }
}
/* #endif */

.login-section {
  background: var(--bg-elev-1); display: flex; flex-direction: column;
  align-items: center; padding: 64px 16px; gap: 12px;
}

.avatar-placeholder {
  width: 72px; height: 72px; border-radius: 50%;
  background: var(--bg-subtle); position: relative;
}
.ap-head {
  position: absolute; top: 14px; left: 50%; transform: translateX(-50%);
  width: 18px; height: 18px; border-radius: 50%;
  border: 2.5px solid var(--text-faint);
}
.ap-body {
  position: absolute; bottom: 12px; left: 50%; transform: translateX(-50%);
  width: 30px; height: 14px; border-radius: 15px 15px 0 0;
  border: 2.5px solid var(--text-faint); border-bottom: none;
}

.login-hint { color: var(--text-subtle); font-size: 14px; }
.login-btn {
  margin-top: 4px; padding: 10px 36px;
  background: var(--accent-primary); color: var(--ink-inverse); border-radius: 22px;
  font-size: 14px; font-weight: 600; cursor: pointer;
  &:active { opacity: 0.8; }
}

/*
 * Profile — campus-market redesign CSS.
 *
 * Page wrapper (.logged-in-wrap) becomes the vertical scroll container.
 * Sections (.section-block) stack one-per-concept with 12px gaps on a
 * cream page background. Each block is a white rounded card with the
 * shared shadow-soft token — matches the Xiaohongshu/campus-market feel.
 */
.logged-in-wrap {
  padding: 0 12px;
}

/* ===== User card (米白书院 passport pattern) =====
 *
 * Deep UIUC-navy panel pinned to --campus-blue-surface, a constant
 * that does NOT lift in dark mode (always #13294B). The plain
 * --campus-blue token DOES lift to a periwinkle (#6A8AC2) in dark
 * for verified-badge text legibility on soft surfaces — using it
 * here would make this large panel float visually on dark canvas,
 * breaking the "passport" read. --campus-blue-surface stays navy
 * in BOTH modes. Light: navy on cream, high contrast. Dark: navy
 * on near-black — still distinct because navy has cool hue vs the
 * warm dark canvas.
 *
 * Seal arc + avatar shadow use hardcoded Illini-orange alpha
 * (not var(--brand)) so they stay the same warm terracotta
 * tone in both themes — they're decorative, not brand-state.
 */
.user-card {
  position: relative;
  background: var(--campus-blue-surface);
  border-radius: var(--radius-xl);
  margin-top: 10px;
  padding: 22px 18px 0;
  box-shadow: var(--shadow-pop);
  overflow: hidden;
  /*
   * This panel is pinned navy in BOTH themes (light: --campus-blue-surface,
   * dark: --user-card-grad-dark), so its text must stay ivory in both. The
   * global --ink-inverse means "text on an inverse surface" and correctly
   * flips to near-black in dark mode (dark-mode ink panels are light) — which
   * rendered the nickname / uid / edit / stat numbers black-on-navy here. Pin
   * it to fixed ivory for this subtree so every descendant that reads
   * --ink-inverse stays legible. Light mode is unchanged (already #F5F0E6).
   */
  --ink-inverse: #F5F0E6;
  color: var(--ink-inverse);
  /* decorative Illini-orange arc top-right — seal-like, low opacity */
  &::before {
    content: '';
    position: absolute;
    top: -40px; right: -40px;
    width: 140px; height: 140px;
    border-radius: 50%;
    background: radial-gradient(circle at 30% 30%, rgba(185, 69, 44, 0.45), rgba(185, 69, 44, 0) 65%);
    pointer-events: none;
  }
  /*
   * All direct children must stack above the terracotta arc ::before.
   * Every direct layer carries an explicit class because component WXSS
   * rejects both universal and tag-name selectors.
   */
  & > .user-card-layer { position: relative; z-index: 1; }
}
.user-card-bg { display: none; }

/*
 * Dark-mode override for the passport panel (v3 P1, spec §1.2).
 *
 * The light treatment pins to --campus-blue-surface (constant #13294B)
 * for high contrast against the cream canvas — see the comment above
 * the .user-card rule for the full rationale. On the deepened dark
 * canvas (#15130F after P1.1) that constant navy reads muddy against
 * the warm-charcoal page background: the panel loses its "passport"
 * lift and visually merges with the canvas.
 *
 * --user-card-grad-dark (#1A2540 → #2C3E5C) is a desaturated navy pair
 * tuned for dark canvas. It keeps the cool-hue campus identity vs the
 * warm canvas, but the gradient transition restores the visual lift
 * the solid color loses. All inner card content (avatar, nickname,
 * stats-row, illini badge, edit-btn) stays pinned to ivory and reads
 * fine over either gradient stop.
 *
 * Light mode is unchanged.
 */
/* #ifdef H5 */
[data-theme="dark"] .user-card {
  background: var(--user-card-grad-dark);
}
@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) .user-card {
    background: var(--user-card-grad-dark);
  }
}
/* #endif */
/* #ifdef MP-WEIXIN */
/* mp flips via the .theme-dark class on the page root (see App.vue); WXSS
   can't match the H5 [data-theme] / :root:not(...) guards above. */
.theme-dark .user-card { background: var(--user-card-grad-dark); }
/* #endif */

.user-row { display: flex; align-items: center; gap: 14px; }
.avatar-big {
  width: 72px; height: 72px; border-radius: 50%;
  background: linear-gradient(135deg, var(--brand-soft) 0%, var(--brand) 100%);
  flex-shrink: 0;
  box-shadow: 0 6px 16px rgba(185, 69, 44, 0.35);
  border: 2px solid var(--ink-inverse);
}
.user-info { flex: 1; min-width: 0; }
.name-row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
/* Subtle ivory verification chip on the fixed navy profile surface. */
.name-row :deep(.u-badge--illini) {
  background: rgba(245, 240, 230, 0.12);
  color: #F5F0E6;
  border: 1px solid rgba(245, 240, 230, 0.3);
  border-radius: 999px;
  padding: 3px 9px;
  font-size: 11px;
  box-shadow: none;
}
/*
 * Name + meta on the user card pin to ivory (#F5F0E6) since the
 * card background is pinned to navy. Using var(--canvas) here would
 * flip to dark in dark mode and disappear against the navy panel.
 */
.nickname {
  font-family: var(--font-serif);
  font-size: 22px;
  font-weight: 500;
  letter-spacing: -0.3px;
  color: var(--ink-inverse);
}
/* illini badge → components/UBadge.vue (variant illini). */
.user-meta-row {
  display: flex; align-items: center; gap: 8px; margin-top: 6px; flex-wrap: wrap;
}
.uid-row {
  display: inline-flex; align-items: center; gap: 3px;
  padding: 2px 8px;
  background: rgba(245, 240, 230, 0.12);
  border-radius: var(--radius-pill);
  cursor: pointer;
  &:active { background: rgba(245, 240, 230, 0.2); }
}
.uid-label { font-size: 10px; color: rgba(245, 240, 230, 0.6); font-weight: 500; }
.uid-value {
  font-size: 11px; color: var(--ink-inverse); font-weight: 500; letter-spacing: 0.05em;
  font-family: var(--font-mono);
}
/* UIcon inherits the rgba cream via currentColor. */
.location { display: inline-flex; align-items: center; gap: 3px; color: rgba(245, 240, 230, 0.72); }
.location-text { font-size: 12px; color: rgba(245, 240, 230, 0.72); }
.user-status { display: inline-flex; align-items: center; gap: 4px; margin-top: 6px; }
.us-emoji { font-size: 14px; line-height: 1; }
.us-text { font-size: 13px; color: rgba(245, 240, 230, 0.82); line-height: 1.3; }
.user-bio { font-size: 13px; color: rgba(245, 240, 230, 0.78); margin-top: 4px; display: block; line-height: 1.4; }

.edit-btn {
  height: 32px; padding: 0 12px; border-radius: var(--radius-pill);
  background: rgba(245, 240, 230, 0.12);
  display: flex; align-items: center; gap: 6px;
  cursor: pointer; flex-shrink: 0;
  border: 0.5px solid rgba(245, 240, 230, 0.18);
  &:active { background: rgba(245, 240, 230, 0.22); }
}
/* On a narrow phone Edit goes to a line of its own, so it covers neither the name nor the campus mark. Up to 389px,
   which leaves the English mark room in the fonts of a real phone. 90px: the avatar's 76px (72px and its border) and the
   14px gap, so the name stays beside the avatar. */
@media (max-width: 389px) {
  .user-row { flex-wrap: wrap; }
  .user-info { flex: 1 1 calc(100% - 90px); }
  .edit-btn { margin-left: auto; }
}
.edit-label {
  font-size: 13px; font-weight: 600; color: var(--ink-inverse);
  opacity: 0.9; line-height: 1; white-space: nowrap;
}
.edit-icon {
  width: 14px; height: 14px; position: relative;
  &::before {
    content: ''; position: absolute; bottom: 0; left: 0;
    width: 14px; height: 2px; background: var(--ink-inverse); border-radius: 1px;
    opacity: 0.82;
  }
  &::after {
    content: ''; position: absolute; top: 0; right: 2px;
    width: 2px; height: 10px; background: var(--ink-inverse);
    border-radius: 1px; transform: rotate(-40deg);
    transform-origin: bottom center;
    opacity: 0.82;
  }
}

/* ===== 4-stat strip inside the user card =====
   Lives in the bottom edge of the navy panel; numbers render in
   serif so they feel like a "passport" data plate, not a UI counter.
   All inner text pins to ivory since the panel bg is pinned navy. */
.stats-row {
  display: flex; align-items: stretch;
  margin: 20px -18px 0;
  padding: 14px 18px 14px;
  border-top: 0.5px solid rgba(245, 240, 230, 0.12);
  background: rgba(31, 29, 27, 0.18);
}
.stat-item {
  flex: 1; text-align: center;
  display: flex; flex-direction: column; align-items: center; gap: 4px;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  &:active { opacity: 0.6; }
}
.stat-divider {
  width: 0.5px;
  background: rgba(245, 240, 230, 0.14);
  margin: 6px 0;
}
.stat-num {
  font-family: var(--font-serif);
  font-size: 22px;
  font-weight: 500;
  letter-spacing: -0.02em;
  color: var(--ink-inverse);
  display: block;
  line-height: 1;
  font-feature-settings: 'tnum';
}
.stat-label {
  font-size: 11px;
  color: rgba(245, 240, 230, 0.64);
  letter-spacing: 0.04em;
  display: block;
  line-height: 1;
}

/*
 * Illini verify prompt — this is the ONE place we let UIUC campus
 * blue through, because Illini verification IS an official
 * university affordance. Tokenized to --campus-blue so dark mode
 * can override it to a lighter navy if legibility demands.
 */
.verify-prompt {
  display: flex; align-items: center; gap: 12px;
  margin-top: 12px; padding: 12px 14px;
  background: var(--paper);
  border: 0.5px solid var(--border);
  border-left: 3px solid var(--campus-blue);
  border-radius: var(--radius-md);
  cursor: pointer;
  box-shadow: var(--shadow-soft);
  transition: background var(--dur-1, 120ms) var(--ease-std, ease);
  &:active { background: var(--paper-2); }
}
.vp-icon {
  width: 28px; height: 28px; border-radius: 50%;
  background: var(--campus-blue); color: #fff;
  display: flex; align-items: center; justify-content: center;
  font-size: 14px; font-weight: 700; flex-shrink: 0;
}
.vp-text { flex: 1; min-width: 0; }
.vp-title { font-size: 13px; font-weight: 600; color: var(--campus-blue); display: block; }
.vp-sub { font-size: 11px; color: var(--ink-soft); margin-top: 2px; display: block; }
.vp-arrow { flex-shrink: 0; }

/* ===== Section blocks (shared wrapper for quick-actions / horz / fav / more) ===== */
.section-block {
  background: var(--paper);
  border: 0.5px solid var(--border);
  border-radius: var(--radius-lg);
  margin-top: 12px;
  padding: 16px 14px;
  box-shadow: var(--shadow-soft);
}
.block-title {
  font-family: var(--font-serif);
  font-size: 17px;
  font-weight: 500;
  letter-spacing: -0.2px;
  color: var(--ink);
  display: block;
  line-height: 1.2;
  &::before {
    content: '';
    display: inline-block;
    width: 3px; height: 14px;
    background: var(--brand);
    border-radius: 2px;
    margin-right: 8px;
    vertical-align: -1px;
  }
}
.block-title-row {
  display: flex; align-items: baseline; justify-content: space-between;
  margin-bottom: 12px;
  &.tappable {
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;
    &:active { opacity: 0.6; }
  }
}
.btr-right { display: flex; align-items: center; gap: 2px; }
.block-count { font-size: 12px; color: var(--text-muted); }

.see-all {
  margin-left: auto;
  display: flex; align-items: center; gap: 1px;
  padding: 6px 2px 6px 8px;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  &:active { opacity: 0.6; }
}
.see-all-label { font-size: 12px; color: var(--text-muted); }

/* ===== 我的发布 在售/已售 sub-tabs (v5) ===== */
.my-tabs { display: flex; gap: 8px; margin-bottom: 12px; }
.my-tab {
  display: inline-flex; align-items: center; gap: 6px;
  height: 32px; padding: 0 14px;
  border-radius: var(--radius-pill);
  background: var(--surface-alt);
  cursor: pointer;
  transition: background var(--dur-1) var(--ease-std), transform var(--dur-1) var(--ease-std);
  &:active { transform: scale(0.96); }
}
.my-tab.active { background: var(--ink); }
.my-tab-label { font-size: 13px; font-weight: 500; color: var(--ink-quiet); line-height: 1; }
.my-tab.active .my-tab-label { color: var(--ink-inverse); font-weight: 600; }
.my-tab-count {
  font-family: var(--font-mono); font-size: 10px; font-weight: 600;
  min-width: 16px; height: 16px; padding: 0 4px; border-radius: 999px;
  display: inline-flex; align-items: center; justify-content: center;
  background: var(--frame); color: var(--ink-quiet); line-height: 1;
}
.my-tab.active .my-tab-count { background: rgba(255, 255, 255, 0.22); color: var(--ink-inverse); }

/* ===== Menu rows (SPEC 6.9 order) ===== */
.list-menu--first { margin-top: 0; }
.menu-badge {
  min-width: 18px; height: 18px; padding: 0 5px; border-radius: 9px; box-sizing: border-box;
  background: var(--accent-danger); color: var(--ink-inverse); font-size: 12px; font-weight: 700;
  display: flex; align-items: center; justify-content: center;
}
.saved-kinds { display: flex; gap: 8px; margin-top: 10px; }
.saved-kind {
  min-height: 28px; padding: 0 12px; border-radius: 14px; font-size: 13px; line-height: 28px;
  background: var(--bg-subtle); color: var(--text-secondary); cursor: pointer;
  &.active { background: var(--accent-primary); color: var(--ink-inverse); }
}

/* ===== Horizontal scroll card (我发布的 / 已售) ===== */
.horz-scroll { white-space: nowrap; margin: 0 -4px; }
.horz-row { display: inline-flex; gap: 10px; padding: 0 4px 4px; }
.horz-card {
  width: 130px; flex-shrink: 0;
  position: relative;
  background: var(--bg-elev-1);
  border-radius: var(--radius-md);
  overflow: hidden;
  box-shadow: 0 1px 4px rgba(60,40,20,0.05);
  cursor: pointer;
  transition: transform 0.15s;
  &:active { transform: scale(0.97); }
  &.sold { opacity: 0.85; }
}
.horz-more {
  position: absolute;
  top: 6px;
  right: 6px;
  z-index: 2;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  background: rgba(31, 29, 27, 0.74);
  border: 0.5px solid rgba(255, 255, 255, 0.34);
  box-shadow: 0 1px 4px rgba(31, 29, 27, 0.2);
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  &:active { background: rgba(31, 29, 27, 0.9); }
  &:focus-visible {
    outline: 2px solid var(--brand);
    outline-offset: 2px;
  }
}
.horz-img {
  width: 130px; height: 130px;
  display: block;
  background: var(--bg-subtle);
}
.horz-info { padding: 8px 10px 10px; }
.horz-title {
  font-size: 12px; line-height: 1.45; letter-spacing: 0.02em;
  color: var(--text-primary);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  min-height: 32px;
}
/* Prices render in the 米白书院 serif ladder + terracotta — matches
   the design system's "price is the only confident number on the
   page" principle. Free items drop to sage (--success) so 免费 / Free
   reads as a positive-state affordance, not a price. */
/* QA6 r5: flex-wrap so a wanted card's [WANTED] badge + "Budget $12" serif
   price (together ~135px) wrap to two lines inside the 130px card instead of
   the price overflowing/colliding with the badge. Mirrors .fav-meta, which
   already wraps. */
.horz-price-row { display: flex; align-items: center; flex-wrap: wrap; gap: 5px; row-gap: 3px; margin-top: 4px; }
.horz-price {
  font-family: var(--font-serif);
  font-size: 17px; font-weight: 600;
  letter-spacing: -0.01em;
  color: var(--ink);
  display: block;
  line-height: 1;
  font-feature-settings: 'tnum';
}
.horz-price.free { color: var(--success); }
.horz-status {
  font-size: 10px; padding: 1px 6px; border-radius: 4px;
  margin-top: 4px; align-self: flex-start;
  display: inline-block;
  &.reserved { color: var(--warning-text); background: var(--warning-soft); }
  &.sold { color: var(--text-muted); background: var(--bg-subtle); }
}

/* ===== Favorites 2-col grid ===== */
.fav-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  margin-top: 12px;
}
.fav-card {
  background: var(--bg-elev-1);
  border-radius: var(--radius-lg);
  overflow: hidden;
  box-shadow: 0 1px 4px rgba(60,40,20,0.05);
  cursor: pointer;
  transition: transform 0.15s;
  &:active { transform: scale(0.98); }
}
/*
 * Square, filled tile. The slot is a fixed cell of a 2-column grid, so
 * `contain` could never show the whole photo AND fill the cell — it just
 * traded the crop for a beige letterbox band, which is what made the grid
 * look empty. `cover` on a square keeps landscape and portrait thumbs
 * equally legible; the real photo is one tap away on the detail page.
 * mode="aspectFill" is the half that mp-weixin honours (WXSS object-fit
 * does not apply to <image>); object-fit is the half H5 honours.
 */
.fav-img-wrap {
  width: 100%;
  aspect-ratio: 1 / 1;
  background: var(--bg-subtle);
  overflow: hidden;
}
.fav-img {
  width: 100%; height: 100%;
  display: block;
  object-fit: cover;
  background: var(--bg-subtle);
}
.fav-body { padding: 8px 10px 10px; }
.fav-title {
  font-size: 12px; color: var(--text-primary); line-height: 1.45; letter-spacing: 0.02em;
  display: -webkit-box; -webkit-line-clamp: 2;
  -webkit-box-orient: vertical; overflow: hidden;
}
.fav-meta { display: flex; align-items: center; justify-content: space-between; gap: 6px; margin-top: 5px; flex-wrap: wrap; }
.fav-price {
  font-family: var(--font-serif);
  font-size: 17px; font-weight: 600;
  letter-spacing: -0.01em;
  color: var(--ink);
  line-height: 1;
  font-feature-settings: 'tnum';
}
.fav-price.free { color: var(--success); }
.fav-seller { font-size: 10px; color: var(--text-subtle); }
.fav-status {
  font-size: 10px; padding: 1px 6px; border-radius: 4px;
  &.reserved { color: var(--warning-text); background: var(--warning-soft); }
  &.sold { color: var(--text-muted); background: var(--bg-subtle); }
}

/* ===== Empty-state mini ===== */
.empty-mini {
  display: flex; flex-direction: column; align-items: center;
  padding: 28px 16px; gap: 8px;
  text-align: center;
}
.empty-mini-text { font-size: 13px; color: var(--text-muted); }
/* Mirrors .ci-retry in the plaza comment sheet. */
.mini-retry {
  min-height: 44px; padding: 0 18px; border-radius: 8px;
  display: inline-flex; align-items: center; justify-content: center;
  background: var(--accent-action); color: var(--ink-inverse); font-weight: 650;
}

/* ===== More menu (list) ===== */
.list-menu { margin-top: 12px; }
.menu-row {
  display: flex; align-items: center; gap: 10px;
  padding: 12px 4px;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  &:active { opacity: 0.55; }
}
.menu-row-text { flex: 1; font-size: 14px; color: var(--text-primary); }
</style>
