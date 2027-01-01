<template>
  <view class="page secondary-page secondary-page--seller has-sidebar" :class="mpThemeClass" :style="mpChrome">
    <!-- #ifdef H5 -->
    <AppSidebar current="index" />
    <!-- #endif -->
    <view class="secondary-content">
    <!-- #ifndef H5 -->
    <AppToast />
    <!-- #endif -->
    <view class="header">
      <view class="back-btn" role="button" :aria-label="t('a11y.back')" @click="goBack"><UIcon name="chevron-left" size="xs" color="accent-primary" /></view>
      <text class="header-title" role="heading" aria-level="1">{{ seller?.nickname || t('app.user') }}</text>
      <!-- #ifdef H5 -->
      <!-- D-73 item 5: a signed-out reader changes the language here. From 768px the sidebar has the button. -->
      <LanguageToggle v-if="authState === 'anonymous'" class="header-language" />
      <!-- #endif -->
    </view>

    <view v-if="blocked" class="blocked-state">
      <view class="blocked-icon"></view>
      <text class="blocked-title">{{ t('seller.blockedTitle') }}</text>
      <text class="blocked-sub">{{ t('seller.blockedHere') }}</text>
      <view class="blocked-unblock" :class="{ disabled: unblocking }" role="button" tabindex="0" :aria-disabled="unblocking ? 'true' : 'false'"
        @click="onUnblock" @keydown.enter.prevent="onUnblock" @keydown.space.prevent="onUnblock">
        <text class="le-retry-label">{{ t('plaza.unblock') }}</text>
      </view>
    </view>

    <view v-else-if="loading" class="seller-section">
      <view class="sk-avatar u-sk"></view>
      <view class="sk-line u-sk" style="width: 96px"></view>
      <view class="sk-line u-sk" style="width: 200px"></view>
      <view class="sk-trust u-sk"></view>
    </view>

    <view v-else-if="seller" class="seller-section">
      <UAvatar :src="seller.avatar_url" :owner="seller.id" :fallback="defaultAvatarSrc" :alt="seller.nickname || 'avatar'" class="avatar" />
      <view class="name-row">
        <text class="nickname">{{ seller.nickname }}</text>
        <UBadge v-if="seller.is_illini_verified" variant="illini" :label="t('profile.illiniVerified')" />
      </view>
      <text v-if="seller.status_text || seller.status_emoji" class="user-status">
        <text v-if="seller.status_emoji" class="us-emoji">{{ seller.status_emoji }}</text>
        <text v-if="seller.status_text" class="us-text">{{ seller.status_text }}</text>
      </text>
      <text v-if="seller.bio" class="bio">{{ seller.bio }}</text>
      <view class="loc-row">
        <view class="loc-dot"></view>
        <text class="loc-text">{{ sellerLocation }}</text>
      </view>

      <view v-if="!isOwnProfile" class="seller-actions">
      <view
        :class="['follow-btn', { following: isFollowing(seller.id), disabled: followingActionActive }]"
        role="button"
        :aria-label="isFollowing(seller.id) ? t('follow.following') : t('follow.follow')"
        :aria-pressed="isFollowing(seller.id) ? 'true' : 'false'"
        :aria-disabled="followingActionActive ? 'true' : 'false'"
        @click="onToggleFollow"
      >
        <text>{{ isFollowing(seller.id) ? t('follow.following') : t('follow.follow') }}</text>
      </view>

        <view class="message-btn" :class="{ disabled: contactingSeller }" role="button"
          :aria-label="t('seller.message')" :aria-disabled="contactingSeller ? 'true' : 'false'" @click="contactSeller">
          <UIcon name="chat-bubble" size="xs" color="currentColor" />
          <text>{{ contactingSeller ? t('login.wait') : t('seller.message') }}</text>
        </view>
        <view class="seller-more" role="button" tabindex="0" :aria-label="t('a11y.more')" @click="onMoreActions">
          <UIcon name="more-horizontal" size="sm" color="currentColor" />
        </view>
      </view>

      <view class="trust-row">
        <view class="trust-stat">
          <text class="trust-num">{{ activeCount }}</text>
          <text class="trust-label">{{ t('seller.active') }}</text>
        </view>
        <view class="trust-divider"></view>
        <view class="trust-stat">
          <text class="trust-num">{{ soldCount }}</text>
          <text class="trust-label">{{ t('seller.sold') }}</text>
        </view>
        <view class="trust-divider"></view>
        <view v-if="seller.rating_count && seller.rating_count > 0" class="trust-stat">
          <text class="trust-num">{{ (seller.avg_rating ?? 0).toFixed(1) }}/5</text>
          <text class="trust-label">{{ seller.rating_count }} {{ tc('rating.count', seller.rating_count) }}</text>
        </view>
        <view v-else class="trust-stat">
          <text class="trust-num">{{ joinLabel }}</text>
          <text class="trust-label">{{ t('seller.joined') }}</text>
        </view>
      </view>
    </view>

    <view v-else-if="notFound" class="load-error seller-unavailable" role="status">
      <view class="le-icon"></view>
      <text class="le-title">{{ t('seller.notFound') }}</text>
      <view class="seller-browse" role="button" tabindex="0"
        @click="goBrowse" @keydown.enter.prevent="goBrowse" @keydown.space.prevent="goBrowse">
        <text class="le-retry-label">{{ t('detail.backHome') }}</text>
      </view>
    </view>

    <view v-else-if="loadError" class="load-error" role="alert" aria-live="assertive" aria-atomic="true">
      <view class="le-icon"></view>
      <text class="le-title">{{ t('error.loadFailed') }}</text>
      <view class="le-retry" role="button" :aria-label="t('home.retry')" @click="retryLoad">
        <text class="le-retry-label">{{ t('home.retry') }}</text>
      </view>
    </view>

    <!-- 商品 (default) / 动态 dual tabs — 2026-06 meeting decision: the
         seller page leads with listings, plaza activity one tap away. -->
    <template v-if="!blocked && !loadError && !notFound">
    <view class="seller-tabs" role="tablist" :aria-label="seller?.nickname || t('app.user')">
      <view
        v-for="tab in sellerTabs"
        :key="tab.key"
        :class="['st-chip', { active: activeTab === tab.key }]"
        role="tab"
        :tabindex="activeTab === tab.key ? 0 : -1"
        :aria-selected="activeTab === tab.key ? 'true' : 'false'"
        :aria-controls="'seller-' + tab.key + '-panel'"
        @click="switchTab(tab.key)"
        ref="sellerTabEls" :data-key="tab.key"
      >
        <text class="t-tag st-label">{{ tab.label }}</text>
      </view>
    </view>

    <view v-if="activeTab === 'items'" id="seller-items-panel" role="tabpanel">
      <view v-if="loading" class="items-grid">
        <view v-for="n in 4" :key="'gs' + n" class="gi-skel">
          <view class="gi-skel-img u-sk"></view>
          <view class="gi-info">
            <view class="sk-line u-sk" style="width: 80%"></view>
            <view class="sk-line u-sk" style="width: 45%"></view>
          </view>
        </view>
      </view>
      <view v-else class="items-grid u-stagger">
        <view
          v-for="item in sellerItems"
          :key="item.id"
          class="grid-item"
          role="button"
          :aria-label="localize(item.title_i18n, item.title)"
          @click="goDetail(item.id)"
        >
          <view class="gi-img-wrap">
            <image v-if="thumbUrl(item.images?.[0], 'list')" :src="thumbUrl(item.images?.[0], 'list')" :alt="localize(item.title_i18n, item.title)" class="gi-img" mode="aspectFit" lazy-load />
            <view v-else class="gi-img u-thumb-ph u-thumb-ph--fill"><text class="u-thumb-ph-seal">玉</text></view>
            <view v-if="pickupBadge(item)" class="badge-safe-corner" :class="{ 'badge-safe-corner--shared': !pickupBadge(item)!.spot }" :aria-label="pickupBadge(item)!.label">
              <UIcon v-if="pickupBadge(item)!.spot" name="check" size="xs" color="ink-inverse" />
              <text class="bsc-label">{{ pickupBadge(item)!.label }}</text>
            </view>
          </view>
          <view class="gi-info">
            <text class="gi-title">{{ localize(item.title_i18n, item.title) }}</text>
            <view class="gi-price-row">
              <text v-if="item.listing_type === 'wanted'" class="u-wanted-tag">{{ t('item.wanted') }}</text>
              <text class="gi-price">{{ listingPriceLabel(item, t) }}</text>
            </view>
            <text v-if="listingPastNote(item)" class="u-listing-past">{{ t(listingPastNote(item)) }}</text>
          </view>
        </view>
      </view>

      <view v-if="sellerItems.length === 0 && !loading" class="empty">
        <UEmptyArt name="bag" />
        <text>{{ t('seller.noItems') }}</text>
      </view>
    </view>

    <view v-else id="seller-posts-panel" role="tabpanel">
      <view v-if="postsLoading" class="posts-list">
        <view v-for="n in 3" :key="'ps' + n" class="sp-skel">
          <view class="sk-line u-sk" style="width: 92%"></view>
          <view class="sk-line u-sk" style="width: 70%"></view>
          <view class="sk-line u-sk" style="width: 36%"></view>
        </view>
      </view>
      <view v-else-if="postsError" class="load-error" role="alert" aria-live="assertive" aria-atomic="true">
        <view class="le-icon"></view>
        <text class="le-title">{{ t('error.loadFailed') }}</text>
        <view class="le-retry" role="button" :aria-label="t('home.retry')" @click="retryPosts">
          <text class="le-retry-label">{{ t('home.retry') }}</text>
        </view>
      </view>
      <view v-else-if="userPosts.length === 0" class="empty">
        <UEmptyArt name="posts" />
        <text>{{ t('seller.noPosts') }}</text>
      </view>
      <view v-else class="posts-list u-stagger">
        <view v-for="post in userPosts" :key="post.id" class="sp-card u-rise" role="button" :aria-label="post.title || localize(post.content_i18n, post.content)" @click="goPost(post.id)">
          <text v-if="post.category" class="sp-board">{{ t(`plaza.category.${post.category}`) }}</text>
          <text v-if="post.title" class="sp-title">{{ post.title }}</text>
          <text class="sp-content">{{ localize(post.content_i18n, post.content) }}</text>
          <view v-if="post.images?.length" class="sp-imgs">
            <image
              v-for="(img, i) in post.images.slice(0, 3)"
              :key="i"
              :src="thumbUrl(img, 'list')"
              :alt="localize(post.content_i18n, post.content)"
              class="sp-img"
              mode="aspectFill"
              lazy-load
            />
            <view v-if="post.images.length > 3" class="sp-img sp-more">
              <text class="sp-more-text">+{{ post.images.length - 3 }}</text>
            </view>
          </view>
          <view class="sp-meta">
            <text>{{ formatTime(post.created_at) }}</text>
            <text>·</text>
            <view class="sp-stat"><UIcon name="heart" size="xs" color="text-faint" /><text>{{ post.like_count }}</text></view>
            <text>·</text>
            <view class="sp-stat"><UIcon name="chat-bubble" size="xs" color="text-faint" /><text>{{ post.comment_count }}</text></view>
          </view>
        </view>
      </view>
    </view>
    </template>
    </view>
  </view>
</template>

<script setup lang="ts">
import { useDomKeydown } from '../../composables/useDomKeydown'
// #ifdef H5
import AppSidebar from '../../components/AppSidebar.vue'
import LanguageToggle from '../../components/LanguageToggle.vue'
// #endif
import { mpChromeVars, mpThemeClass } from '../../composables/useMpChrome'
const mpChrome = mpChromeVars()
// #ifndef H5
import AppToast from '../../components/AppToast.vue'
// #endif
import { ref, computed, nextTick, onUnmounted, watch } from 'vue'
import { onLoad, onHide, onShareAppMessage, onShareTimeline } from '@dcloudio/uni-app'
import { useSupabase } from '../../composables/useSupabase'
import { useI18n } from '../../composables/useI18n'
import { useModeration } from '../../composables/useModeration'
import { askReportNote } from '../../utils/reportNote'
import { useTheme } from '../../composables/useTheme'
import { useAuth } from '../../composables/useAuth'
import { useMessages, openConversationPage } from '../../composables/useMessages'
import { useFollow } from '../../composables/useFollow'
import { usePlaza, editedTopic, applyTopicEdit } from '../../composables/usePlaza'
import { createOwnedLoading } from '../../composables/ownedLoading'
import { localizeLocation, pickupTier } from '../../composables/useCampusSpots'
import type { Profile, Item, Post } from '../../types'
import { listingPriceLabel, formatTime, formatJoinMonth, thumbUrl, friendlyErrorMessage, navigateBackOr } from '../../utils'
import { listingPastNote } from '../../utils/listingDetails'
import { DIALOG_DANGER } from '../../utils/dialogColors'
import { safeAvatarThumbUrl, sanitizeItemResources, sanitizeProfileResource } from '../../utils/publicResource'
import UAvatar from '../../components/UAvatar.vue'
import UBadge from '../../components/UBadge.vue'
import UEmptyArt from '../../components/UEmptyArt.vue'
import UIcon from '../../components/UIcon.vue'
import {
  captureAccountRequest,
  isAccountRequestCurrent,
  onAccountTransition,
  type AccountRequestToken,
} from '../../composables/accountScope'

const { t, tc, lang, localize } = useI18n()
const { isDark } = useTheme()
const defaultAvatarSrc = computed(() =>
  isDark.value ? '/static/default-avatar-dark.svg' : '/static/default-avatar.svg'
)
const { supabase } = useSupabase()
const { ensureLoaded, isBlocked, blockedIds, reportTarget, blockUser, unblockUser } = useModeration()
const { currentUser, authState, requireAuth, awaitAuthReady } = useAuth()
const { getOrCreateDirectConversation } = useMessages()
const { isFollowing, toggleFollow, loadMyFollowing } = useFollow()

const { fetchUserPosts } = usePlaza()

function pickupBadge(it: Item): { spot: boolean; label: string } | null {
  const tier = pickupTier(it.location, it.location_verified)
  if (!tier) return null
  return { spot: tier === 'spot', label: t(tier === 'spot' ? 'pickup.safeSpot' : 'pickup.verifiedPickup') }
}

const seller = ref<Profile | null>(null)
const sellerItems = ref<Item[]>([])
const sellerLocation = computed(() =>
  localizeLocation(seller.value?.location, lang.value as 'en' | 'zh') || 'UIUC'
)
const soldCount = ref(0)
const loading = ref(true)
const blocked = ref(false)
const loadError = ref(false)
const notFound = ref(false)
let sellerLoadEpoch = 0
let sellerPageMounted = true
const followingActionActive = ref(false)
let followingActionEpoch = 0
const reportLoading = createOwnedLoading()

/* 商品 (default) / 动态 tabs. Posts load lazily on first switch so the
   common path (browsing listings) costs no extra query. ?tab=posts
   deep-links straight to the 动态 tab (plaza entry uses this). */
type SellerTabKey = 'items' | 'posts'
const activeTab = ref<SellerTabKey>('items')
const sellerTabs = computed<{ key: SellerTabKey; label: string }[]>(() => [
  { key: 'items', label: t('seller.tabItems') },
  { key: 'posts', label: t('seller.tabPosts') },
])
const sellerId = ref('')
watch(() => blockedIds.value.has(sellerId.value), nowBlocked => {
  if (nowBlocked) blocked.value = true
  // Lifted elsewhere, e.g. on another copy of this profile: show it again.
  else if (blocked.value && !unblocking.value) void loadSellerWithModerationGate()
})
const userPosts = ref<Post[]>([])
const postsLoading = ref(false)
const postsError = ref(false)
let postsLoaded = false
// The readings of the list. Only the last one is shown: the answers to the others are older.
let postsReads = 0

async function loadPosts() {
  if (postsLoaded || !sellerId.value) return
  const requestEpoch = sellerLoadEpoch
  const read = ++postsReads
  const accountToken = currentUser.value
    ? captureAccountRequest(currentUser.value.id)
    : null
  const isCurrent = () => read === postsReads && sellerRequestIsCurrent(accountToken, requestEpoch)
  postsError.value = false
  postsLoading.value = true
  try {
    const rows = await fetchUserPosts(sellerId.value)
    if (!isCurrent()) return
    userPosts.value = rows
    postsLoaded = true
  } catch {
    if (isCurrent()) postsError.value = true
  } finally {
    if (isCurrent()) postsLoading.value = false
  }
}

watch(editedTopic, edited => {
  if (!edited) return
  const shown = userPosts.value.find(row => row.id === edited.id)
  if (shown) applyTopicEdit(shown, edited)
  // A reading that is under way may have begun before the edit, so another one takes its place.
  if (postsLoading.value) void loadPosts()
})

function retryPosts() {
  postsLoaded = false
  void loadPosts()
}

function switchTab(key: SellerTabKey) {
  activeTab.value = key
  if (key === 'posts') loadPosts()
}

const sellerTabEls = ref<unknown[]>([])
useDomKeydown(sellerTabEls, event => onSellerTabKeydown(event, (event.currentTarget as HTMLElement).dataset.key as SellerTabKey))

function onSellerTabKeydown(event: KeyboardEvent, current: SellerTabKey) {
  const order: SellerTabKey[] = ['items', 'posts']
  let nextIndex = order.indexOf(current)
  if (event.key === 'ArrowRight' || event.key === 'ArrowDown') nextIndex = (nextIndex + 1) % order.length
  else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') nextIndex = (nextIndex - 1 + order.length) % order.length
  else if (event.key === 'Home') nextIndex = 0
  else if (event.key === 'End') nextIndex = order.length - 1
  else return
  event.preventDefault()
  const tabList = (event.currentTarget as HTMLElement | null)?.parentElement
  switchTab(order[nextIndex])
  nextTick(() => tabList?.querySelectorAll<HTMLElement>('[role="tab"]')[nextIndex]?.focus())
}

function goPost(id: string) {
  uni.navigateTo({ url: `/pages/post/index?id=${id}` })
}

const isOwnProfile = computed(() => currentUser.value?.id && seller.value?.id === currentUser.value.id)
const activeCount = computed(() => sellerItems.value.length)

async function onMoreActions() {
  const actionEpoch = sellerLoadEpoch
  await awaitAuthReady()
  if (!sellerPageMounted || actionEpoch !== sellerLoadEpoch || !requireAuth() || !currentUser.value || !seller.value || isOwnProfile.value || blocked.value) return
  const accountToken = captureAccountRequest(currentUser.value.id)
  const targetUserId = seller.value.id
  uni.showActionSheet({
    itemList: [t('report.reportUser'), t('chat.blockUser')],
    success: (res) => {
      if (!sellerRequestIsCurrent(accountToken, actionEpoch) || seller.value?.id !== targetUserId) return
      if (res.tapIndex === 0) promptReportUser()
      else if (res.tapIndex === 1) promptBlockUser()
    },
  })
}

function promptReportUser() {
  if (!currentUser.value || !seller.value) return
  const accountToken = captureAccountRequest(currentUser.value.id)
  const actionEpoch = sellerLoadEpoch
  const targetUserId = seller.value.id
  const actionIsCurrent = () => sellerRequestIsCurrent(accountToken, actionEpoch) && seller.value?.id === targetUserId
  const reasons = [t('report.reasonSpam'), t('report.reasonAbuse'), t('report.reasonMisleading'), t('report.reasonOther')]
  uni.showActionSheet({
    itemList: reasons,
    success: async (res) => {
      if (!actionIsCurrent()) return
      const reason = reasons[res.tapIndex]
      const note = await askReportNote(t)
      if (!isAccountRequestCurrent(accountToken)) return
      const loadingOwner = reportLoading.show(t('report.submitting') || t('login.wait'))
      try {
        await reportTarget('user', targetUserId, reason, note)
        reportLoading.hide(loadingOwner)
        if (!actionIsCurrent()) return
        uni.showToast({ title: t('report.thanks'), icon: 'none', duration: 2500 })
      } catch (err: any) {
        reportLoading.hide(loadingOwner)
        if (!actionIsCurrent()) return
        uni.showToast({ title: friendlyErrorMessage(err, lang.value as 'en' | 'zh') || t('report.failed'), icon: 'none' })
      }
    },
  })
}

function promptBlockUser() {
  if (!currentUser.value || !seller.value) return
  const accountToken = captureAccountRequest(currentUser.value.id)
  const actionEpoch = sellerLoadEpoch
  const targetUserId = seller.value.id
  const actionIsCurrent = () => sellerRequestIsCurrent(accountToken, actionEpoch) && seller.value?.id === targetUserId
  uni.showModal({
    title: t('block.confirm'),
    content: t('block.hint'),
    confirmColor: DIALOG_DANGER,
    success: async (res) => {
      if (!res.confirm || !actionIsCurrent()) return
      try {
        await blockUser(targetUserId)
        if (!actionIsCurrent()) return
        uni.showToast({ title: t('block.success'), icon: 'success' })
      } catch (err: any) {
        if (!actionIsCurrent()) return
        uni.showToast({ title: friendlyErrorMessage(err, lang.value as 'en' | 'zh') || t('block.failed'), icon: 'none' })
      }
    },
  })
}

onShareAppMessage(() => {
  const s = seller.value
  if (!s) return { title: t('share.marketplace'), path: '/pages/index/index' }
  return {
    title: t('share.profile', { name: s.nickname || t('app.user') }),
    path: `/pages/seller/index?id=${s.id}`,
    imageUrl: safeAvatarThumbUrl(s.avatar_url, s.id) || defaultAvatarSrc.value,
  }
})

onShareTimeline(() => {
  const s = seller.value
  if (!s) return { title: t('share.marketplace') }
  return {
    title: t('share.profile', { name: s.nickname || t('app.user') }),
    query: `id=${s.id}`,
    imageUrl: safeAvatarThumbUrl(s.avatar_url, s.id) || defaultAvatarSrc.value,
  }
})

async function onToggleFollow() {
  if (followingActionActive.value) return
  const operationEpoch = ++followingActionEpoch
  const entryLoadEpoch = sellerLoadEpoch
  const operationIsCurrent = () => (
    sellerPageMounted
    && operationEpoch === followingActionEpoch
    && entryLoadEpoch === sellerLoadEpoch
  )
  let actionIsCurrent = operationIsCurrent
  followingActionActive.value = true
  try {
    await awaitAuthReady()
    if (!operationIsCurrent() || !requireAuth() || !seller.value || !currentUser.value) return
    const targetSellerId = seller.value.id
    const accountToken = captureAccountRequest(currentUser.value.id)
    actionIsCurrent = () => (
      operationIsCurrent()
      && isAccountRequestCurrent(accountToken)
      && seller.value?.id === targetSellerId
    )
    const nowFollowing = await toggleFollow(targetSellerId)
    if (!actionIsCurrent()) return
    uni.showToast({
      title: t(nowFollowing ? 'follow.followed' : 'follow.unfollowed'),
      icon: 'none',
      duration: 1500,
    })
  } catch (err: any) {
    if (!actionIsCurrent()) return
    uni.showToast({ title: friendlyErrorMessage(err, lang.value as 'en' | 'zh') || t('error.actionFailed'), icon: 'none' })
  } finally {
    if (operationEpoch === followingActionEpoch) followingActionActive.value = false
  }
}
const contactingSeller = ref(false)
let contactEpoch = 0
async function contactSeller() {
  if (contactingSeller.value) return
  const epoch = ++contactEpoch
  const loadEpoch = sellerLoadEpoch
  const isCurrent = () => sellerPageMounted && epoch === contactEpoch && loadEpoch === sellerLoadEpoch
  let actionIsCurrent = isCurrent
  contactingSeller.value = true
  try {
    await awaitAuthReady()
    if (!isCurrent() || !requireAuth() || !seller.value || !currentUser.value || isOwnProfile.value) return
    const peerId = seller.value.id
    const token = captureAccountRequest(currentUser.value.id)
    actionIsCurrent = () => isCurrent() && isAccountRequestCurrent(token) && seller.value?.id === peerId
    const gate = await ensureLoaded()
    if (!actionIsCurrent()) return
    if (!gate.ok || isBlocked(peerId)) throw new Error('conversation_unavailable')
    const conversation = await getOrCreateDirectConversation(token.userId, peerId)
    if (actionIsCurrent()) openConversationPage(conversation.id)
  } catch (error) {
    if (actionIsCurrent()) uni.showToast({ title: friendlyErrorMessage(error, lang.value as 'en' | 'zh') || t('detail.chatFail'), icon: 'none' })
  } finally {
    if (epoch === contactEpoch) contactingSeller.value = false
  }
}
onHide(() => { contactEpoch += 1; contactingSeller.value = false })
const joinLabel = computed(() => formatJoinMonth(seller.value?.created_at, lang.value) || '\u2014')

function sellerRequestIsCurrent(accountToken: AccountRequestToken | null, requestEpoch: number): boolean {
  return sellerPageMounted
    && requestEpoch === sellerLoadEpoch
    && (!accountToken || isAccountRequestCurrent(accountToken))
}

const unblocking = ref(false)
async function onUnblock() {
  if (unblocking.value || !currentUser.value || !blocked.value) return
  const accountToken = captureAccountRequest(currentUser.value.id)
  const requestEpoch = sellerLoadEpoch
  const targetSellerId = sellerId.value
  const actionIsCurrent = () => sellerRequestIsCurrent(accountToken, requestEpoch) && sellerId.value === targetSellerId
  unblocking.value = true
  try {
    await unblockUser(targetSellerId)
    if (actionIsCurrent()) await loadSellerWithModerationGate()
  } catch {
    if (actionIsCurrent()) uni.showToast({ title: t('blocked.unblockFailed'), icon: 'none' })
  } finally {
    unblocking.value = false
  }
}

async function loadSellerData(accountToken: AccountRequestToken | null, requestEpoch: number) {
  const uid = sellerId.value
  if (!uid) {
    // The caller has already raised `loading`; returning without clearing it
    // strands the page on its skeletons. Both re-entry points — retryLoad()
    // and the account-transition watcher — land here when the link never
    // carried an id.
    loadError.value = true
    loading.value = false
    return
  }
  loading.value = true
  loadError.value = false
  notFound.value = false

  const fetchSellerProfile = async () => {
    const full = 'id, nickname, avatar_url, bio, location, is_illini_verified, created_at, avg_rating, rating_count, status_text, status_emoji'
    const legacy = 'id, nickname, avatar_url, bio, location, is_illini_verified, created_at, avg_rating, rating_count'
    const first = await supabase.from('profiles').select(full).eq('id', uid).single()
    if (first.error?.code === '42703') {
      console.warn('[seller] profiles.status_* missing — falling back (run migration 021)')
      return await supabase.from('profiles').select(legacy).eq('id', uid).single()
    }
    return first
  }

  try {
    const [profileRes, itemsRes, soldRes] = await Promise.all([
      fetchSellerProfile(),
      supabase.from('items').select('id, user_id, title, title_i18n, price, category, images, image_dimensions, status, listing_details, listing_type, location, location_verified, created_at').eq('user_id', uid).eq('status', 'active').order('created_at', { ascending: false }),
      supabase.from('items').select('id', { count: 'estimated', head: true }).eq('user_id', uid).eq('status', 'sold'),
    ])
    if (!sellerRequestIsCurrent(accountToken, requestEpoch)) return

    if (!profileRes.data && (!profileRes.error || profileRes.error.code === 'PGRST116')) {
      notFound.value = true
      return
    }
    // Other profile read failures keep the retry action.
    if (profileRes.error && !profileRes.data) {
      loadError.value = true
      return
    }
    if (itemsRes.error) {
      uni.showToast({ title: friendlyErrorMessage(itemsRes.error, lang.value as 'en' | 'zh'), icon: 'none' })
    }
    if (profileRes.data) seller.value = sanitizeProfileResource(profileRes.data as Profile)
    if (itemsRes.data) sellerItems.value = (itemsRes.data as Item[]).map(sanitizeItemResources)
    soldCount.value = soldRes.count || 0
  } catch (err: any) {
    if (!sellerRequestIsCurrent(accountToken, requestEpoch)) return
    console.error('[seller] load failed')
    loadError.value = true
  } finally {
    if (sellerRequestIsCurrent(accountToken, requestEpoch)) loading.value = false
  }

  if (!loadError.value && !notFound.value && accountToken && sellerRequestIsCurrent(accountToken, requestEpoch)) {
    await loadMyFollowing()
  }
}

async function loadSellerWithModerationGate() {
  const requestEpoch = ++sellerLoadEpoch
  loading.value = true
  loadError.value = false
  notFound.value = false
  blocked.value = false
  seller.value = null
  sellerItems.value = []
  soldCount.value = 0
  userPosts.value = []
  postsLoaded = false
  postsLoading.value = false
  postsError.value = false
  await awaitAuthReady()
  if (requestEpoch !== sellerLoadEpoch) return
  const accountToken = currentUser.value
    ? captureAccountRequest(currentUser.value.id)
    : null
  if (accountToken && !isAccountRequestCurrent(accountToken)) return
  if (currentUser.value) {
    const gate = await ensureLoaded()
    if (!sellerRequestIsCurrent(accountToken, requestEpoch)) return
    if (!gate.ok) {
      loadError.value = true
      loading.value = false
      return
    }
  }
  if (isBlocked(sellerId.value)) {
    blocked.value = true
    loading.value = false
    return
  }
  await loadSellerData(accountToken, requestEpoch)
  if (!sellerRequestIsCurrent(accountToken, requestEpoch)) return
  if (!loadError.value && !notFound.value && !blocked.value && activeTab.value === 'posts') await loadPosts()
}

const stopAccountTransitionListener = onAccountTransition(() => {
  sellerLoadEpoch += 1
  reportLoading.cancel()
  contactEpoch += 1
  contactingSeller.value = false
  followingActionEpoch += 1
  followingActionActive.value = false
  loading.value = true
  loadError.value = false
  notFound.value = false
  blocked.value = false
  seller.value = null
  sellerItems.value = []
  userPosts.value = []
  postsLoaded = false
  postsLoading.value = false
  postsError.value = false
  void Promise.resolve().then(() => loadSellerWithModerationGate())
})
onUnmounted(() => {
  sellerPageMounted = false
  sellerLoadEpoch += 1
  reportLoading.cancel()
  contactEpoch += 1
  contactingSeller.value = false
  followingActionEpoch += 1
  followingActionActive.value = false
  stopAccountTransitionListener()
})

function retryLoad() { void loadSellerWithModerationGate() }

onLoad(async (options) => {
  if (!options?.id) {
    // `loading` starts true and only the load functions below clear it, so
    // returning here left the page on its skeletons with no error, no retry
    // and nothing to wait for. A link without an id is the one case that
    // never reaches them; give it the same terminal state a bad id gets.
    loading.value = false
    loadError.value = true
    return
  }
  const uid = options.id
  sellerId.value = uid
  if (options.tab === 'posts') {
    activeTab.value = 'posts'
  }

  // Block and following state are account-scoped. Resolve the persisted
  // session before deciding whether this seller is blocked or followed.
  await awaitAuthReady()
  await loadSellerWithModerationGate()
})

function goBack() { navigateBackOr(() => uni.switchTab({ url: '/pages/index/index' })) }
function goBrowse() { uni.switchTab({ url: '/pages/index/index' }) }
function goDetail(id: string) { uni.navigateTo({ url: `/pages/detail/index?id=${id}` }) }
</script>

<style lang="scss" scoped>
.page { min-height: 100vh; background: var(--bg-subtle); max-width: 480px; margin: 0 auto; }

.header {
  display: flex; align-items: center; gap: 12px; padding: 12px 16px;
  padding-top: calc(12px + var(--mp-status-bar, env(safe-area-inset-top, 0px)));
  background: var(--bg-elev-1); border-bottom: 0.5px solid var(--line-hair);
}
.back-btn { width: 32px; height: 32px; display: flex; align-items: center; justify-content: center; cursor: pointer; }
.header-title { flex: 1; min-width: 0; overflow-wrap: anywhere; font-size: 17px; font-weight: 600; color: var(--text-primary); }
/* #ifdef H5 */
.header .header-language { padding: 0; margin: -6px 0; }
@media (min-width: 768px) {
  .header .header-language { display: none; }
}
/* #endif */

.seller-section {
  background: var(--bg-elev-1); padding: 24px 16px; display: flex;
  flex-direction: column; align-items: center; gap: 6px;
}
.avatar { width: 64px; height: 64px; border-radius: 50%; background: var(--bg-subtle); }
.name-row { display: flex; align-items: center; gap: 8px; margin-top: 4px; }
.nickname { min-width: 0; overflow-wrap: anywhere; font-size: 18px; font-weight: 700; color: var(--text-primary); }
/* illini badge → components/UBadge.vue (variant illini). */
.bio { font-size: 13px; color: var(--text-muted); text-align: center; max-width: 280px; }
.user-status {
  display: inline-flex; align-items: center; gap: 4px;
  padding: 3px 10px; border-radius: 12px; background: var(--campus-blue-soft);
}
.us-emoji { font-size: 13px; line-height: 1; }
.us-text { font-size: 12px; color: var(--campus-blue-on-soft); line-height: 1.45; }
.loc-row { display: flex; align-items: center; gap: 4px; }
.loc-dot { width: 5px; height: 5px; border-radius: 50%; background: var(--accent-action); }
.loc-text { font-size: 12px; color: var(--text-subtle); }

.sk-avatar { width: 64px; height: 64px; border-radius: 50%; }
.sk-line { height: 12px; border-radius: 6px; }
.sk-trust { width: 100%; height: 58px; border-radius: 10px; margin-top: 14px; }

/* 商品/动态 segmented tabs — same visual language as plaza's .ft-chip. */
.seller-tabs {
  display: flex;
  gap: var(--space-2);
  padding: var(--space-2) var(--space-4);
  background: var(--bg-elev-1);
  border-bottom: 0.5px solid var(--line-hair);
}
.st-chip {
  flex: 1 1 auto;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 32px;
  padding: 0 var(--space-1);
  border-radius: var(--radius-pill);
  border: 0.5px solid var(--border);
  background: transparent;
  cursor: pointer;
  &.active {
    background: var(--ink);
    border-color: var(--ink);
  }
}
.st-label {
  color: var(--ink-quiet);
  line-height: 1;
  white-space: nowrap;
  .st-chip.active & { color: var(--ink-inverse); }
}

.posts-list { padding: 12px 16px; display: flex; flex-direction: column; gap: 10px; }
.sp-skel {
  background: var(--bg-elev-1); border-radius: var(--radius-lg);
  padding: 12px 14px; display: flex; flex-direction: column; gap: 8px;
}
.sp-card {
  background: var(--bg-elev-1);
  border-radius: var(--radius-lg);
  padding: 12px 14px;
  display: flex; flex-direction: column; gap: 8px;
  cursor: pointer;
}
.sp-content {
  font-size: 14px; color: var(--text-primary); line-height: 1.5;
  display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; overflow: hidden;
}
.sp-imgs { display: flex; gap: 6px; }
.sp-img {
  width: 86px; height: 86px; border-radius: 8px;
  background: var(--bg-subtle); flex-shrink: 0;
}
.sp-more { display: flex; align-items: center; justify-content: center; }
.sp-more-text { font-size: 14px; color: var(--text-muted); line-height: 1; }
.sp-meta {
  display: flex; align-items: center; gap: 5px;
  font-size: 11px; color: var(--text-subtle);
}
.sp-stat { display: inline-flex; align-items: center; gap: 2px; }

.seller-actions { display: flex; justify-content: center; gap: 8px; margin-top: 12px; width: 100%; }
.seller-more { display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; width: 40px; height: 40px; border: 1px solid var(--border-strong); border-radius: 50%; box-sizing: border-box; color: var(--text-primary); cursor: pointer; }
.message-btn { display: inline-flex; align-items: center; justify-content: center; gap: 6px; min-height: 40px; padding: 0 16px; border: 1px solid var(--border-strong); border-radius: 24px; color: var(--text-primary); font-size: 13px; font-weight: 600; cursor: pointer; box-sizing: border-box; white-space: nowrap; }
.message-btn.disabled { opacity: .5; pointer-events: none; }
.follow-btn {
  min-height: 40px; display: inline-flex; align-items: center; justify-content: center; box-sizing: border-box;
  padding: 8px 16px; border-radius: 20px; white-space: nowrap;
  background: var(--accent-primary); color: var(--ink-inverse);
  font-size: 13px; font-weight: 600;
  cursor: pointer;
  transition: all 0.12s;
  &:active { transform: scale(0.96); }
  &.following {
    background: var(--bg-elev-1); color: var(--text-primary);
    border: 1px solid var(--border-strong);
  }
}

.trust-row {
  display: flex; align-items: center; justify-content: space-around;
  gap: 10px;                  /* was 0 — stats were cramped together */
  margin-top: 14px;
  background: var(--bg-elev-2); border-radius: 10px;
  padding: 12px 20px;         /* was 10px 16px — more breathing room */
}
.trust-stat {
  display: flex; flex-direction: column; align-items: center;
  padding: 0 4px;             /* extra horizontal padding so numbers/labels don't touch the dividers */
  flex: 1; gap: 2px;
}
.trust-num { font-size: 15px; font-weight: 700; color: var(--text-primary); }
.trust-label { font-size: 11px; color: var(--text-muted); }
.trust-divider { width: 0.5px; height: 24px; background: var(--border-strong); }

.items-grid {
  display: grid; grid-template-columns: 1fr 1fr; gap: 1px;
  /* A divider-colored grid background painted an empty second-column tile
     whenever a seller had an odd number of listings, which looked like a
     broken/skeleton product card. Keep the narrow gap without inventing a
     phantom card in the unused grid cell. */
  background: transparent; margin-top: 7px;
}
.grid-item {
  background: var(--bg-elev-1); cursor: pointer;
  &:active { opacity: 0.8; }
}
.gi-skel {
  background: var(--bg-elev-1);
  .gi-info { display: flex; flex-direction: column; gap: 6px; }
}
.gi-skel-img { aspect-ratio: 1; }
/* A shop grid stays consistent without cropping a product's edges. Keep the
   complete first photo visible; typography and square frames align the shelf. */
.gi-img-wrap { position: relative; aspect-ratio: 1; overflow: hidden; background: var(--bg-subtle); }
.gi-img { width: 100%; height: 100%; }
.gi-info { padding: 8px 10px; }

/* Safe-zone verified pickup badge — same style as home feed cards. */
.badge-safe-corner {
  position: absolute; bottom: 7px; left: 7px;
  display: inline-flex; align-items: center; gap: 3px;
  padding: 2px 7px 2px 5px; border-radius: var(--radius-xs);
  background: var(--success);
}
.badge-safe-corner--shared { background: rgba(0, 0, 0, 0.55); padding-left: 7px; }
/* The shared variant sits on a black scrim, not on --success, so it keeps
   white rather than inverting with the theme. */
.badge-safe-corner--shared .bsc-label { color: #fff; }
.bsc-label { font-size: 10px; color: var(--ink-inverse); font-weight: 600; line-height: 1; }
.gi-title {
  font-size: 13px; color: var(--text-primary); line-height: 1.45; letter-spacing: 0.02em;
  display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
}
.gi-price-row { display: flex; align-items: center; gap: 5px; margin-top: 4px; }
.gi-price { font-size: 15px; font-weight: 600; color: var(--ink); font-variant-numeric: tabular-nums; display: block; }

.empty { padding: 60px 16px; text-align: center; color: var(--text-subtle); font-size: 14px; }

.load-error {
  display: flex; flex-direction: column; align-items: center;
  padding: 80px 40px 40px; gap: 14px; text-align: center;
}
.le-icon {
  width: 44px; height: 44px; border-radius: 50%;
  border: 2.5px solid var(--border-strong);
  position: relative;
  &::before, &::after {
    content: ''; position: absolute; left: 50%; top: 20%;
    width: 2.5px; height: 38%; background: var(--border-strong);
    transform: translateX(-50%);
  }
  &::after { top: auto; bottom: 18%; height: 2.5px; width: 2.5px; border-radius: 50%; }
}
.le-title { font-size: 14px; color: var(--text-muted); }
.le-retry, .blocked-unblock, .seller-browse {
  padding: 8px 24px; border-radius: 20px;
  background: var(--accent-action); cursor: pointer;
  transition: transform 0.12s;
  &:active { transform: scale(0.96); }
}
.blocked-unblock.disabled { opacity: .5; pointer-events: none; }
/* --ink-inverse flips with the theme; a hardcoded #fff was 2.88:1 on the
   dark-mode coral. Same pairing as plaza's .cta-btn, which passes both. */
.le-retry-label { font-size: 13px; font-weight: 600; color: var(--ink-inverse); }

.blocked-state {
  display: flex; flex-direction: column; align-items: center;
  padding: 80px 40px 40px; gap: 10px; text-align: center;
}
.blocked-icon {
  width: 48px; height: 48px; border: 2.5px solid var(--border-strong);
  border-radius: 50%; position: relative; margin-bottom: 6px;
  &::before {
    content: ''; position: absolute; top: 50%; left: 8px; right: 8px;
    height: 2.5px; background: var(--border-strong);
    transform: rotate(-45deg);
  }
}
.blocked-title { font-size: 15px; font-weight: 600; color: var(--text-primary); }
.blocked-sub { font-size: 13px; color: var(--text-muted); line-height: 1.5; max-width: 240px; }
.sp-board { display: block; color: var(--accent-action); font-size: 12px; margin-bottom: 4px; }
.sp-title { display: block; font-weight: 700; font-size: 18px; margin-bottom: 6px; overflow-wrap: anywhere; }
</style>
