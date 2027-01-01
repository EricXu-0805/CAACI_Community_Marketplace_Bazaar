<template>
  <view class="page has-sidebar" :class="[mpThemeClass, { 'kb-up': viewportInset > 0 }]" :style="[mpChrome, { '--chat-bottom-inset': `${viewportInset}px` }]">
    <!-- #ifndef H5 -->
    <AppToast />
    <!-- #endif -->
    <!-- #ifdef H5 -->
    <AppSidebar current="messages" />
    <!-- #endif -->

    <!-- .page-header is display:none at >=768px, and display:none drops the
         node from the accessibility tree — so the heading has to live outside
         it or Mac/iPad get no heading at all. -->
    <text class="sr-only" role="heading" aria-level="1">{{ t('nav.messages') }}</text>

    <view class="page-header u-glass u-glass--hair-b">
      <text class="page-title">{{ t('nav.messages') }}</text>
    </view>

    <!-- Left column: filters + conversation list. Becomes a fixed-width
         rail in the desktop two-pane; full width on phones. -->
    <view class="msg-left">
    <!-- Filter chips (v5 kit: 全部 / 未读 / 商品 / 已归档) — client-side filter. -->
    <view v-if="isLoggedIn && hasConversations" class="msg-filters" role="tablist" :aria-label="t('nav.messages')">
      <view
        v-for="f in msgFilters"
        :key="f.key"
        :class="['mf-chip', { active: msgFilter === f.key }]"
        role="tab"
        :tabindex="msgFilter === f.key ? 0 : -1"
        :aria-selected="msgFilter === f.key ? 'true' : 'false'"
        aria-controls="msg-conv-panel"
        @click="msgFilter = f.key"
        ref="filterTabEls" :data-key="f.key"
      >
        <text class="mf-chip-label">{{ f.label }}</text>
      </view>
    </view>

    <view v-if="authState === 'unavailable'" class="empty" role="status" aria-live="polite">
      <UIcon name="shield" size="lg" color="text-faint" />
      <text class="empty-title">{{ t('auth.sessionUnavailableTitle') }}</text>
      <text class="empty-sub">{{ t('auth.sessionUnavailableBody') }}</text>
      <view
        class="empty-btn"
        role="button"
        tabindex="0"
        :aria-label="t('home.retry')"
        @click="retrySession"
        @keydown.enter.prevent="retrySession"
        @keydown.space.prevent="retrySession"
      >{{ t('home.retry') }}</view>
    </view>

    <view v-else-if="authState === 'anonymous'" class="login-prompt">
      <UEmptyArt name="messages" :size="104" />
      <text class="prompt-text">{{ t('msg.signIn') }}</text>
      <view
        class="login-btn"
        role="button"
        tabindex="0"
        :aria-label="t('profile.signIn')"
        @click="goLogin"
        @keydown="onPageActionKeydown($event, 'login')"
      >{{ t('profile.signIn') }}</view>
    </view>

    <view v-else-if="authState === 'initializing' || (loading && !hasConversations)" class="conv-list">
      <view v-for="n in 7" :key="'cs' + n" class="conv-skel">
        <view class="cs-avatar u-sk"></view>
        <view class="cs-info">
          <view class="cs-line u-sk" style="width: 38%"></view>
          <view class="cs-line u-sk" style="width: 72%"></view>
        </view>
      </view>
    </view>

    <view v-else-if="conversationsError && !loading" class="empty" role="alert" aria-live="assertive" aria-atomic="true">
      <UIcon name="shield" size="lg" color="text-faint" />
      <text class="empty-title">{{ t('error.loadFailed') }}</text>
      <view
        class="empty-btn"
        role="button"
        tabindex="0"
        :aria-label="t('home.retry')"
        @click="retryConversations"
        @keydown="onPageActionKeydown($event, 'retry')"
      >{{ t('home.retry') }}</view>
    </view>

    <view v-else-if="!hasConversations && !loading" class="empty">
      <UEmptyArt name="messages" />
      <text class="empty-title">{{ t('msg.empty') }}</text>
      <text class="empty-sub">{{ t('msg.emptySub') }}</text>
      <view
        class="empty-btn"
        role="button"
        tabindex="0"
        :aria-label="t('discovery.browse')"
        @click="goBrowse"
        @keydown="onPageActionKeydown($event, 'browse')"
      >{{ t('discovery.browse') }}</view>
    </view>

    <view v-else id="msg-conv-panel" role="tabpanel" class="conv-list u-stagger" :key="msgFilter">
      <!-- Switching a filter reshuffles this list with no other feedback, so
           the empty result has to announce itself. -->
      <view v-if="visibleConversations.length === 0" class="filtered-empty" role="status" aria-live="polite">
        <text class="filtered-empty-label">{{ t('msg.noFiltered') }}</text>
      </view>
      <view
        v-for="conv in visibleConversations"
        :key="conv.id"
        class="conv-row"
        :class="{ 'is-swiped': (swipeOffsets[conv.id] || 0) < -5 }"
        @touchstart="onTouchStart($event, conv.id)"
        @touchmove="onTouchMove($event, conv.id)"
        @touchend="onTouchEnd(conv.id)"
      >
        <view
          class="conv-item"
          :class="{ active: conv.id === selectedConvId }"
          :style="{ transform: `translateX(${swipeOffsets[conv.id] || 0}px)` }"
          role="button"
          tabindex="0"
          aria-keyshortcuts="Shift+F10"
          :aria-label="conversationAriaLabel(conv)"
          :aria-current="conv.id === selectedConvId ? 'true' : undefined"
          @focus="closeAllSwipes()"
          @click="onItemTap(conv)"
          @longpress="onMoreMenu(conv)"
          @contextmenu.prevent="onMoreMenu(conv)"
          ref="conversationEls" :data-id="conv.id"
        >
          <view class="conv-avatar-wrap">
            <UAvatar
              :src="getOtherUser(conv)?.avatar_url"
              :owner="getOtherUser(conv)?.id"
              :fallback="defaultAvatar"
              :alt="getOtherUser(conv)?.nickname || 'avatar'"
              class="conv-avatar"
              lazy
            />
          </view>
          <view class="conv-info">
            <view class="conv-top">
              <view class="conv-name-wrap">
                <view v-if="isPinned(conv)" class="pin-badge"></view>
                <text :class="['conv-name', { unread: showsUnread(conv) && !isMuted(conv) }]">{{ getOtherUser(conv)?.nickname || t('app.user') }}</text>
                <view v-if="isMuted(conv)" class="mute-badge"></view>
              </view>
              <text class="conv-time">{{ formatTime(conv.last_message_at) }}</text>
            </view>
            <text :class="['conv-preview', { unread: showsUnread(conv) && !isMuted(conv) }]">
              {{ convPreview(conv) }}
            </text>
          </view>
          <view v-if="showsUnread(conv) && !isMuted(conv)" class="unread-dot"></view>
          <view v-else-if="showsUnread(conv) && isMuted(conv)" class="muted-dot"></view>
          <view class="conv-thumb-wrap" v-if="conv.item?.images?.[0]">
            <image :src="thumbUrl(conv.item.images[0], 'list')" :alt="localize(conv.item.title_i18n, conv.item.title)" class="conv-thumb" mode="aspectFill" lazy-load />
            <text v-if="conv.item?.status === 'sold'" class="thumb-badge sold">{{ t('status.sold') }}</text>
            <text v-else-if="conv.item?.status === 'reserved'" class="thumb-badge reserved">{{ t('status.reserved') }}</text>
          </view>
        </view>

        <!-- Swipe-left reveals all actions on the right, in a single
             consistent direction. Pin sits first so it stays reachable
             even at a partial swipe; archive is farthest from the thumb
             so it is harder to trigger by accident. An archived row has
             the one action that brings it back. -->
        <view v-if="msgFilter === 'archived'" class="swipe-actions right">
          <view
            class="swipe-act act-read"
            role="button"
            tabindex="0"
            :aria-label="t('msg.unarchive')"
            @focus="openSwipeForKeyboard(conv.id)"
            @click="onUnarchive(conv)"
            @keydown="onSwipeActionKeydown($event, conv, 'unarchive')"
          >
            <text class="swipe-act-label">{{ t('msg.unarchive') }}</text>
          </view>
        </view>
        <view v-else class="swipe-actions right">
          <view
            class="swipe-act act-pin"
            role="button"
            tabindex="0"
            :aria-label="isPinned(conv) ? t('msg.unpin') : t('msg.pin')"
            @focus="openSwipeForKeyboard(conv.id)"
            @click="togglePin(conv)"
            @keydown="onSwipeActionKeydown($event, conv, 'pin')"
          >
            <text class="swipe-act-label">{{ isPinned(conv) ? t('msg.unpin') : t('msg.pin') }}</text>
          </view>
          <view
            class="swipe-act act-read"
            role="button"
            tabindex="0"
            :aria-label="unreadConvIds.has(conv.id) ? t('msg.markRead') : t('msg.markUnread')"
            @focus="openSwipeForKeyboard(conv.id)"
            @click="toggleRead(conv)"
            @keydown="onSwipeActionKeydown($event, conv, 'read')"
          >
            <text class="swipe-act-label">{{ unreadConvIds.has(conv.id) ? t('msg.markRead') : t('msg.markUnread') }}</text>
          </view>
          <view
            class="swipe-act act-archive"
            role="button"
            tabindex="0"
            :aria-label="t('msg.archiveConv')"
            @focus="openSwipeForKeyboard(conv.id)"
            @click="onArchive(conv)"
            @keydown="onSwipeActionKeydown($event, conv, 'archive')"
          >
            <text class="swipe-act-label">{{ t('msg.archive') }}</text>
          </view>
        </view>
      </view>
    </view>

    <view v-if="loading && hasConversations" class="loading-tip">
      <view class="loading-dot"></view>
      <text>{{ t('msg.loading') }}</text>
    </view>
    </view><!-- /.msg-left -->

    <!-- Wide H5 two-pane (≥1100px). Narrow windows and tablets open a
         full thread so the navigation rail cannot squeeze the composer. -->
    <view class="msg-thread-pane">
      <ChatThread
        v-if="authState === 'authenticated' && selectedConvId && pageInFront"
        :key="selectedConvId"
        :conversation-id="selectedConvId"
        embedded
      />
      <view v-else-if="authState === 'anonymous'" class="thread-empty">
        <UEmptyArt name="messages" :size="120" />
        <text class="te-text">{{ t('msg.signIn') }}</text>
      </view>
      <view v-else-if="authState === 'authenticated'" class="thread-empty">
        <UEmptyArt name="messages" :size="120" />
        <text class="te-text">{{ t('msg.selectHint') }}</text>
      </view>
    </view>
    <CustomTabBar current="messages" />
  </view>
</template>

<script setup lang="ts">
import { useDomKeydown } from '../../composables/useDomKeydown'
import { mpChromeVars, mpThemeClass } from '../../composables/useMpChrome'
const mpChrome = mpChromeVars()
// #ifndef H5
import AppToast from '../../components/AppToast.vue'
// #endif
import { ref, reactive, computed, nextTick, onActivated, onDeactivated, onMounted, onUnmounted, watch } from 'vue'
import { onShow, onPullDownRefresh, onUnload } from '@dcloudio/uni-app'
import { useAuth } from '../../composables/useAuth'
import { useI18n } from '../../composables/useI18n'
import { useMessages } from '../../composables/useMessages'
import { useUnread } from '../../composables/useUnread'
import { useTheme } from '../../composables/useTheme'
import { useVisualViewportInset } from '../../composables/useVisualViewportInset'

const viewportInset = useVisualViewportInset()
import {
  captureActiveAccountRequest,
  onAccountTransition,
  isAccountRequestCurrent,
  type AccountRequestToken,
} from '../../composables/accountScope'
import { formatTime, thumbUrl, friendlyErrorMessage } from '../../utils'
import { DIALOG_INK } from '../../utils/dialogColors'
import type { Conversation, Profile } from '../../types'
// #ifdef H5
import AppSidebar from '../../components/AppSidebar.vue'
// #endif
import ChatThread from '../../components/ChatThread.vue'
import CustomTabBar from '../../components/CustomTabBar.vue'
import UAvatar from '../../components/UAvatar.vue'
import UEmptyArt from '../../components/UEmptyArt.vue'
import UIcon from '../../components/UIcon.vue'
import { parseStickerToken } from '../../components/stickers/registry'

const { t, lang, localize } = useI18n()

const { currentUser, isLoggedIn, authState, awaitAuthReady, requireAuth, init } = useAuth()

function retrySession() {
  if (authState.value === 'unavailable') void init()
}
const {
  conversations,
  archivedConversations,
  loading,
  conversationsError,
  fetchConversations,
  archiveConversation,
  unarchiveConversation,
  setConversationPinned,
  setConversationMuted,
  markAsRead,
  markConversationUnread,
  clearMessages,
} = useMessages()
const { unreadConvIds, refreshUnreadCount } = useUnread()
const conversationActionBusy = reactive(new Set<string>())
const stopActionReset = onAccountTransition(() => conversationActionBusy.clear())
onUnmounted(stopActionReset)
const { isDark } = useTheme()

/*
 * Theme-aware avatar fallback (v3 P1, spec §1.4).
 *
 * The light default-avatar.svg is a flat white circle with a gray
 * figure — fine on cream canvas, but renders as a glaring near-white
 * disk on the deepened dark canvas (#15130F). Swap to the dark-paired
 * SVG (surface-alt background, ink-faint figure) when isDark resolves
 * true. Light-mode users see the original asset unchanged.
 */
const defaultAvatar = computed(() =>
  isDark.value ? '/static/default-avatar-dark.svg' : '/static/default-avatar.svg'
)

// Filter chips (v5 kit): 全部 / 未读 / 商品 / 已归档 — client-side over the loaded lists.
type MsgFilterKey = 'all' | 'unread' | 'items' | 'archived'
const msgFilter = ref<MsgFilterKey>('all')
const msgFilters = computed<{ key: MsgFilterKey; label: string }[]>(() => [
  { key: 'all', label: t('msg.filterAll') },
  { key: 'unread', label: t('msg.filterUnread') },
  { key: 'items', label: t('msg.filterItems') },
  { key: 'archived', label: t('msg.archived') },
])
// With everything archived the chips are the only way to it.
const hasConversations = computed(() => conversations.value.length > 0 || archivedConversations.value.length > 0)
const visibleConversations = computed(() => {
  if (msgFilter.value === 'unread') {
    return conversations.value.filter(c => unreadConvIds.value.has(c.id) && !isMuted(c))
  }
  if (msgFilter.value === 'items') return conversations.value.filter(c => !!c.item)
  if (msgFilter.value === 'archived') return archivedConversations.value
  return conversations.value
})

const filterTabEls = ref<unknown[]>([])
useDomKeydown(filterTabEls, event => onMessageFilterKeydown(event, (event.currentTarget as HTMLElement).dataset.key as MsgFilterKey))

function onMessageFilterKeydown(event: KeyboardEvent, current: MsgFilterKey) {
  const keys = msgFilters.value.map(filter => filter.key)
  const index = keys.indexOf(current)
  if (index < 0) return
  let nextIndex = index
  if (event.key === 'ArrowRight' || event.key === 'ArrowDown') nextIndex = (index + 1) % keys.length
  else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') nextIndex = (index - 1 + keys.length) % keys.length
  else if (event.key === 'Home') nextIndex = 0
  else if (event.key === 'End') nextIndex = keys.length - 1
  else if (event.key === 'Enter' || event.key === ' ' || event.key === 'Spacebar') {
    event.preventDefault()
    msgFilter.value = current
    return
  } else return

  event.preventDefault()
  msgFilter.value = keys[nextIndex]
  const tabList = (event.currentTarget as HTMLElement | null)?.parentElement
  nextTick(() => tabList?.querySelectorAll<HTMLElement>('[role="tab"]')[nextIndex]?.focus())
}

// Wide H5 two-pane (≥1100px): tapping a conversation opens it in the right
// pane (ChatThread embedded) instead of pushing the chat route. Narrow screens keep
// navigating. isWide flips on resize so dragging a desktop window across the
// breakpoint switches behaviour live.
const selectedConvId = ref('')
const isWide = ref(false)
/*
 * H5 keeps a tab page alive while another page is on screen, and everything in it
 * keeps running. The thread in the right pane then went on marking arriving messages
 * read with nobody looking at them, and still counted as "being read", so the reader
 * got no notice either. A page that is not in front does not mount the thread; the
 * selection stays, so coming back opens it again.
 *
 * These are the keep-alive hooks, not onShow/onHide: uni-h5 also calls onHide when the
 * browser tab is hidden and when the tab that is already open is chosen again (with no
 * onShow after it), and in neither case has this page left the screen.
 */
const pageInFront = ref(true)
onActivated(() => { pageInFront.value = true })
onDeactivated(() => { pageInFront.value = false })
function detectWide() {
  // #ifdef H5
  try { isWide.value = uni.getSystemInfoSync().windowWidth >= 1100 } catch {}
  // #endif
}
const handleWindowResize = (res: { size: { windowWidth: number } }) => {
  // #ifdef H5
  isWide.value = res.size.windowWidth >= 1100
  // #endif
}
let windowResizeRegistered = false
let messagesPageAlive = true
let messagesPageEpoch = 0
onMounted(() => {
  detectWide()
  try {
    const onResize = (uni as any).onWindowResize
    if (typeof onResize === 'function') {
      onResize(handleWindowResize)
      windowResizeRegistered = true
    }
  } catch {}
})

// Dropping below the two-pane breakpoint with a conversation open must clear
// the selection — otherwise the embedded ChatThread stays mounted (hidden)
// with live subscriptions, and the next tap navigates to /chat and mounts a
// SECOND thread that double-pushes into the shared messages ref.
watch(isWide, (wide) => {
  if (!wide) selectedConvId.value = ''
})

const SWIPE_OPEN = 210
// The strip of an archived row holds one action instead of three.
const swipeOpen = computed(() => msgFilter.value === 'archived' ? SWIPE_OPEN / 3 : SWIPE_OPEN)
const swipeOffsets = reactive<Record<string, number>>({})
const touchState = reactive({ startX: 0, startY: 0, id: '' as string, locked: false, dir: '' as 'x' | 'y' | '' })

function openSwipeForKeyboard(id: string) {
  closeAllSwipes(id)
  swipeOffsets[id] = -swipeOpen.value
}

// A strip left open would have the width of the other list's rows.
watch(msgFilter, () => closeAllSwipes())

function keyboardActivation(event: KeyboardEvent): boolean {
  if (event.key !== 'Enter' && event.key !== ' ' && event.key !== 'Spacebar') return false
  event.preventDefault()
  event.stopPropagation()
  return true
}

function goBrowse() { uni.switchTab({ url: '/pages/index/index' }) }

function onPageActionKeydown(event: KeyboardEvent, action: 'login' | 'retry' | 'browse') {
  if (!keyboardActivation(event)) return
  if (action === 'login') goLogin()
  else if (action === 'browse') goBrowse()
  else void retryConversations()
}

const conversationEls = ref<unknown[]>([])
useDomKeydown(conversationEls, event => {
  const row = visibleConversations.value.find(row => row.id === (event.currentTarget as HTMLElement).dataset.id)
  if (row) onConversationKeydown(event, row)
})

function onConversationKeydown(event: KeyboardEvent, conv: Conversation) {
  if (keyboardActivation(event)) {
    onItemTap(conv)
    return
  }
  if (event.key !== 'ContextMenu' && !(event.key === 'F10' && event.shiftKey)) return
  event.preventDefault()
  event.stopPropagation()
  onMoreMenu(conv)
}

function onSwipeActionKeydown(
  event: KeyboardEvent,
  conv: Conversation,
  action: 'pin' | 'read' | 'archive' | 'unarchive',
) {
  if (!keyboardActivation(event)) return
  if (action === 'pin') void togglePin(conv)
  else if (action === 'read') void toggleRead(conv)
  else if (action === 'unarchive') void onUnarchive(conv)
  else onArchive(conv)
}

onShow(async () => {
  const showEpoch = messagesPageEpoch
  detectWide()
  // onShow may run before App.onLaunch finishes hydrating the persisted
  // session. Wait instead of rendering the anonymous prompt and permanently
  // skipping the inbox fetch for an already signed-in user.
  await awaitAuthReady()
  if (!messagesPageAlive || showEpoch !== messagesPageEpoch) return
  if (currentUser.value) {
    fetchConversations(currentUser.value.id)
    refreshUnreadCount()
  }
})

// Re-run once auth lands, and synchronously tear down the desktop thread when
// the identity changes. useMessages clears its singleton at the same account
// transition; clearing the component-local selection here ensures A's
// ChatThread (detail, offers and subscriptions) is unmounted before B renders.
watch(() => currentUser.value?.id ?? null, (userId, previousUserId) => {
  if (userId === previousUserId) return
  selectedConvId.value = ''
  msgFilter.value = 'all'
  closeAllSwipes()
  if (userId) {
    fetchConversations(userId)
    refreshUnreadCount()
  }
})

async function retryConversations() {
  if (!currentUser.value) return
  await fetchConversations(currentUser.value.id, { force: true })
  await refreshUnreadCount()
}

onPullDownRefresh(async () => {
  try {
    if (currentUser.value) {
      // Explicit refresh bypasses the SWR TTL guard.
      await fetchConversations(currentUser.value.id, { force: true })
      await refreshUnreadCount()
    }
  } finally {
    uni.stopPullDownRefresh()
  }
})

// Release the module-scoped conversations/messages on page unload so the
// list doesn't outlive the page. (Tab pages rarely unload, so this is a
// safety net rather than a hot path.)
onUnload(() => {
  messagesPageAlive = false
  messagesPageEpoch += 1
  selectedConvId.value = ''
  closeAllSwipes()
  if (windowResizeRegistered) {
    const offResize = (uni as any).offWindowResize
    if (typeof offResize === 'function') offResize(handleWindowResize)
    windowResizeRegistered = false
  }
  clearMessages()
})

function convPreview(conv: Conversation): string {
  const type = (conv as any).last_message_type
  if (type === 'image') return `[${t('chat.photo')}]`
  if (type === 'video') return `[${t('chat.video')}]`
  const preview = (conv as any).last_message_preview
  if (preview && parseStickerToken(preview)) return `[${t('chat.sticker')}]`
  return preview || (conv.item ? localize(conv.item.title_i18n, conv.item.title) : conv.is_direct ? t('chat.directConversation') : '')
}

function getOtherUser(conv: Conversation): Profile | undefined {
  if (!currentUser.value) return undefined
  return conv.buyer_id === currentUser.value.id ? conv.seller : conv.buyer
}

/*
 * aria-label on the row overrides every descendant, so the name has to carry
 * everything the row shows. It previously carried only the nickname, which
 * dropped the preview, the timestamp, and the pinned/muted/unread markers —
 * all of which are text-free <view>s with no other accessible representation.
 */
function conversationAriaLabel(conv: Conversation): string {
  return [
    showsUnread(conv) && !isMuted(conv) ? t('a11y.unread') : '',
    getOtherUser(conv)?.nickname || t('app.user'),
    isPinned(conv) ? t('msg.pinned') : '',
    isMuted(conv) ? t('msg.muted') : '',
    convPreview(conv),
    formatTime(conv.last_message_at),
  ].filter(Boolean).join('. ')
}

// A row of the archived list never shows or says unread, also when the set could not be read anew after archiving. The
// set is left as it is: a conversation that is brought back has its mark again.
function showsUnread(conv: Conversation): boolean {
  return msgFilter.value !== 'archived' && unreadConvIds.value.has(conv.id)
}

function isPinned(conv: Conversation): boolean {
  if (!currentUser.value) return false
  return conv.buyer_id === currentUser.value.id ? !!conv.is_pinned_buyer : !!conv.is_pinned_seller
}

function isMuted(conv: Conversation): boolean {
  if (!currentUser.value) return false
  return conv.buyer_id === currentUser.value.id ? !!conv.is_muted_buyer : !!conv.is_muted_seller
}

function goChat(conversationId: string) {
  if (isWide.value) {
    // Two-pane: open in the right pane. The :key on ChatThread remounts it
    // per conversation, so it re-fetches + re-subscribes + marks read.
    selectedConvId.value = conversationId
    return
  }
  uni.navigateTo({ url: `/pages/chat/index?id=${conversationId}` })
}

function onItemTap(conv: Conversation) {
  const offset = swipeOffsets[conv.id] || 0
  if (Math.abs(offset) > 5) {
    closeSwipe(conv.id)
    return
  }
  goChat(conv.id)
}

function closeSwipe(id: string) {
  swipeOffsets[id] = 0
}

function closeAllSwipes(except?: string) {
  for (const id of Object.keys(swipeOffsets)) {
    if (id !== except) swipeOffsets[id] = 0
  }
}

function onTouchStart(e: any, id: string) {
  const touch = e.touches?.[0] || e.changedTouches?.[0]
  if (!touch) return
  touchState.startX = touch.clientX
  touchState.startY = touch.clientY
  touchState.id = id
  touchState.locked = false
  touchState.dir = ''
  closeAllSwipes(id)
}

function onTouchMove(e: any, id: string) {
  if (touchState.id !== id) return
  const touch = e.touches?.[0] || e.changedTouches?.[0]
  if (!touch) return
  const dx = touch.clientX - touchState.startX
  const dy = touch.clientY - touchState.startY

  if (!touchState.locked) {
    if (Math.abs(dx) > 10 || Math.abs(dy) > 10) {
      touchState.dir = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'
      touchState.locked = true
    }
  }

  if (touchState.dir === 'x') {
    const clamped = Math.max(-swipeOpen.value, Math.min(0, dx))
    swipeOffsets[id] = clamped
  }
}

function onTouchEnd(id: string) {
  if (touchState.id !== id) return
  const offset = swipeOffsets[id] || 0
  swipeOffsets[id] = offset < -swipeOpen.value / 3 ? -swipeOpen.value : 0
  touchState.id = ''
}

function conversationActionToken(conv: Conversation): AccountRequestToken | null {
  if (!messagesPageAlive) return null
  const token = captureActiveAccountRequest()
  if (!token || !isAccountRequestCurrent(token)) return null
  if (conv.buyer_id !== token.userId && conv.seller_id !== token.userId) return null
  return token
}

async function togglePin(
  conv: Conversation,
  accountToken = conversationActionToken(conv),
) {
  if (!accountToken || !isAccountRequestCurrent(accountToken) || conversationActionBusy.has(conv.id)) return
  closeSwipe(conv.id)
  conversationActionBusy.add(conv.id)
  try {
    const pinned = conv.buyer_id === accountToken.userId
      ? !!conv.is_pinned_buyer
      : !!conv.is_pinned_seller
    await setConversationPinned(conv, accountToken.userId, !pinned)
    if (!isAccountRequestCurrent(accountToken)) return
    await fetchConversations(accountToken.userId, { force: true })
    if (isAccountRequestCurrent(accountToken)) uni.showToast({ title: pinned ? t('msg.unpin') : t('msg.pinned'), icon: 'none' })
  } catch (err: any) {
    if (!isAccountRequestCurrent(accountToken)) return
    uni.showToast({ title: friendlyErrorMessage(err, lang.value as 'en' | 'zh') || t('msg.actionFailed'), icon: 'none' })
  } finally {
    if (isAccountRequestCurrent(accountToken)) conversationActionBusy.delete(conv.id)
  }
}

async function toggleMute(
  conv: Conversation,
  accountToken = conversationActionToken(conv),
) {
  if (!accountToken || !isAccountRequestCurrent(accountToken) || conversationActionBusy.has(conv.id)) return
  conversationActionBusy.add(conv.id)
  try {
    const muted = conv.buyer_id === accountToken.userId
      ? !!conv.is_muted_buyer
      : !!conv.is_muted_seller
    await setConversationMuted(conv, accountToken.userId, !muted)
    if (!isAccountRequestCurrent(accountToken)) return
    await refreshUnreadCount()
  } catch (err: any) {
    if (!isAccountRequestCurrent(accountToken)) return
    uni.showToast({ title: friendlyErrorMessage(err, lang.value as 'en' | 'zh') || t('msg.actionFailed'), icon: 'none' })
  } finally {
    if (isAccountRequestCurrent(accountToken)) conversationActionBusy.delete(conv.id)
  }
}

async function toggleRead(
  conv: Conversation,
  accountToken = conversationActionToken(conv),
) {
  if (!accountToken || !isAccountRequestCurrent(accountToken) || conversationActionBusy.has(conv.id)) return
  closeSwipe(conv.id)
  conversationActionBusy.add(conv.id)
  try {
    if (unreadConvIds.value.has(conv.id)) {
      await markAsRead(conv.id, accountToken.userId)
    } else {
      // Close the desktop thread before marking it unread; its read-on-visible
      // handler would otherwise immediately clear the reminder.
      if (selectedConvId.value === conv.id) selectedConvId.value = ''
      await nextTick()
      if (!isAccountRequestCurrent(accountToken)) return
      await markConversationUnread(conv.id, accountToken.userId)
    }
    if (!isAccountRequestCurrent(accountToken)) return
    await refreshUnreadCount()
  } catch (err: any) {
    if (!isAccountRequestCurrent(accountToken)) return
    uni.showToast({ title: friendlyErrorMessage(err, lang.value as 'en' | 'zh') || t('msg.actionFailed'), icon: 'none' })
  } finally {
    if (isAccountRequestCurrent(accountToken)) conversationActionBusy.delete(conv.id)
  }
}

function onArchive(
  conv: Conversation,
  accountToken = conversationActionToken(conv),
) {
  if (!accountToken || !isAccountRequestCurrent(accountToken)) return
  closeSwipe(conv.id)
  uni.showModal({
    title: t('msg.archiveTitle'),
    content: t('msg.archiveHint'),
    confirmColor: DIALOG_INK,
    success: async (r) => {
      if (!r.confirm || !isAccountRequestCurrent(accountToken) || conversationActionBusy.has(conv.id)) return
      conversationActionBusy.add(conv.id)
      try {
        await archiveConversation(conv.id)
        if (!isAccountRequestCurrent(accountToken)) return
        if (selectedConvId.value === conv.id) selectedConvId.value = ''
        await refreshUnreadCount()
        if (!isAccountRequestCurrent(accountToken)) return
        uni.showToast({ title: t('msg.archived'), icon: 'success' })
      } catch (err: any) {
        if (!isAccountRequestCurrent(accountToken)) return
        uni.showToast({
          title: friendlyErrorMessage(err, lang.value as 'en' | 'zh') || t('msg.archiveFailed'),
          icon: 'none',
          duration: 2500,
        })
      } finally {
        if (isAccountRequestCurrent(accountToken)) conversationActionBusy.delete(conv.id)
      }
    },
  })
}

// Nothing is lost by it and archiving undoes it, so it asks nothing first. Nobody is told, so an account that may not
// post can do it too.
async function onUnarchive(
  conv: Conversation,
  accountToken = conversationActionToken(conv),
) {
  if (!accountToken || !isAccountRequestCurrent(accountToken) || conversationActionBusy.has(conv.id)) return
  closeSwipe(conv.id)
  conversationActionBusy.add(conv.id)
  try {
    await unarchiveConversation(conv.id)
    if (!isAccountRequestCurrent(accountToken)) return
    await refreshUnreadCount()
    if (!isAccountRequestCurrent(accountToken)) return
    uni.showToast({ title: t('msg.unarchived'), icon: 'success' })
  } catch (err: any) {
    if (!isAccountRequestCurrent(accountToken)) return
    uni.showToast({
      title: friendlyErrorMessage(err, lang.value as 'en' | 'zh') || t('msg.unarchiveFailed'),
      icon: 'none',
      duration: 2500,
    })
  } finally {
    if (isAccountRequestCurrent(accountToken)) conversationActionBusy.delete(conv.id)
  }
}

function onMoreMenu(conv: Conversation) {
  const accountToken = conversationActionToken(conv)
  if (!accountToken) return
  if (msgFilter.value === 'archived') {
    uni.showActionSheet({
      itemList: [t('msg.unarchive')],
      success: () => {
        if (isAccountRequestCurrent(accountToken)) void onUnarchive(conv, accountToken)
      },
    })
    return
  }
  const items = [
    isPinned(conv) ? t('msg.unpin') : t('msg.pin'),
    isMuted(conv) ? t('msg.unmute') : t('msg.mute'),
    unreadConvIds.value.has(conv.id) ? t('msg.markRead') : t('msg.markUnread'),
    t('msg.archiveConv'),
  ]
  uni.showActionSheet({
    itemList: items,
    success: (res) => {
      if (!isAccountRequestCurrent(accountToken)) return
      if (res.tapIndex === 0) void togglePin(conv, accountToken)
      else if (res.tapIndex === 1) void toggleMute(conv, accountToken)
      else if (res.tapIndex === 2) void toggleRead(conv, accountToken)
      else if (res.tapIndex === 3) onArchive(conv, accountToken)
    },
  })
}

function goLogin() {
  requireAuth('/pages/messages/index')
}
</script>

<style lang="scss" scoped>
.page {
  min-height: 100vh;
  min-height: 100dvh;
  background: var(--bg-elev-1);
  max-width: 480px; margin: 0 auto; padding-bottom: calc(70px + env(safe-area-inset-bottom, 0px));
}

.page-header {
  padding: 11px 16px;
  padding-top: calc(11px + var(--mp-status-bar, env(safe-area-inset-top, 0px)));
  /* fill + blur + bottom hairline come from .u-glass + .u-glass--hair-b */
  position: sticky; top: 0; z-index: 50;
}
.page-title {
  font-size: 17px; font-weight: 700; color: var(--text-primary);
}

/* ===== Filter chips (v5): 全部 / 未读 / 商品 / 已归档 ===== */
.msg-filters {
  display: flex; gap: 8px;
  padding: 10px 16px;
  background: var(--bg-elev-1);
  border-bottom: 0.5px solid var(--line-hair);
}
.mf-chip {
  height: 30px; padding: 0 14px;
  display: inline-flex; align-items: center;
  border-radius: var(--radius-pill);
  background: var(--surface-alt);
  cursor: pointer;
  transition: background var(--dur-1) var(--ease-std), transform var(--dur-1) var(--ease-std);
  .mf-chip-label { font-size: 12.5px; font-weight: 500; color: var(--ink-quiet); line-height: 1; }
  &:active { transform: scale(0.94); }
  &.active {
    background: var(--ink);
    .mf-chip-label { color: var(--ink-inverse); font-weight: 600; }
  }
}
/* All four stand on one line at 320 px, in English too. */
@media (max-width: 374px) { .mf-chip { padding: 0 11px; } }
.filtered-empty {
  padding: 48px 16px; text-align: center;
  .filtered-empty-label { font-size: 13px; color: var(--text-muted); }
}

.login-prompt, .empty {
  display: flex; flex-direction: column; align-items: center;
  padding-top: 120px; gap: 10px;
}

.prompt-text { font-size: 14px; color: var(--text-subtle); }
.empty-title { font-size: 16px; color: var(--text-primary); font-weight: 600; }
.empty-sub { font-size: 13px; color: var(--text-subtle); }
.empty-btn {
  margin-top: 18px; padding: 11px 32px;
  background: var(--accent-primary); color: var(--ink-inverse); border-radius: 22px;
  font-size: 14px; font-weight: 600; cursor: pointer;
  &:active { opacity: 0.8; }
}
.login-btn {
  margin-top: 12px; padding: 10px 36px;
  background: var(--accent-primary); color: var(--ink-inverse); border-radius: 22px;
  font-size: 14px; font-weight: 600; cursor: pointer;
  &:active { opacity: 0.8; }
}

/*
 * Conversation row chrome (v3 P1 follow-up, dark-mode adaptations).
 *
 * Two fixes in here:
 *   1. Explicit background — without it the .conv-item transform creates
 *      sub-pixel render gaps at the edges, and the absolutely-positioned
 *      .swipe-actions (brand orange / amber / danger red) bleed through
 *      as thin colored lines along the row top/bottom. Pinning conv-row
 *      to --bg-elev-1 (the same color as the resting .conv-item bg)
 *      fills any gap with the matching tone.
 *   2. Divider visibility — --line-hair is rgba(240,232,214,0.06) in
 *      dark, which is essentially invisible on the warm-charcoal canvas.
 *      Switch to --border (0.10α) for a hairline that actually reads
 *      while staying subtle. Light mode also benefits — --border there
 *      is the same neutral beige, just at higher relative contrast.
 */
.conv-skel {
  display: flex; align-items: center; gap: 12px;
  padding: 14px 16px;
}
.cs-avatar { width: 50px; height: 50px; border-radius: 50%; flex-shrink: 0; }
.cs-info { flex: 1; display: flex; flex-direction: column; gap: 9px; }
.cs-line { height: 11px; }

.conv-row {
  position: relative; overflow: hidden;
  border-bottom: 0.5px solid var(--border);
}

.conv-item {
  display: flex; align-items: center; padding: 13px 16px;
  gap: 12px; cursor: pointer;
  background: var(--bg-elev-1);
  transition: transform 0.24s cubic-bezier(0.2, 0.8, 0.2, 1);
  position: relative; z-index: 2;
  &:active { background: var(--bg-elev-2); }
}
.conv-avatar {
  width: 48px; height: 48px; border-radius: 50%;
  background: var(--bg-subtle); flex-shrink: 0;
  /* Hairline keeps the avatar circle readable even when no fallback
   * image has loaded yet (the default-avatar SVG already has visual
   * contrast against this bg, but the brief pre-load moment was
   * showing as a flat patch in dark). */
  border: 0.5px solid var(--border);
}
.conv-avatar-wrap { position: relative; flex-shrink: 0; }
.conv-info { flex: 1; min-width: 0; }
.conv-top { display: flex; justify-content: space-between; align-items: center; }
.conv-name-wrap { display: flex; align-items: center; gap: 6px; min-width: 0; }
.conv-name {
  font-size: 15px; font-weight: 600; color: var(--text-primary);
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
  &.unread { font-weight: 700; }
}
.pin-badge {
  width: 10px; height: 10px; position: relative; flex-shrink: 0;
  &::before {
    content: ''; position: absolute; top: 0; left: 3px;
    width: 4px; height: 6px; background: var(--warning-text); border-radius: 1px;
  }
  &::after {
    content: ''; position: absolute; bottom: 0; left: 0;
    width: 10px; height: 2px; background: var(--warning-text); border-radius: 1px;
  }
}
.mute-badge {
  width: 13px; height: 11px; position: relative; flex-shrink: 0;
  &::before {
    content: ''; position: absolute; top: 1px; left: 0;
    width: 9px; height: 9px;
    border: 1.5px solid var(--ink-faint);
    border-radius: 50% 50% 0 0 / 60% 60% 0 0;
  }
  &::after {
    content: ''; position: absolute; top: 0; right: 0;
    width: 11px; height: 1.5px; background: var(--text-faint);
    transform: rotate(-35deg); transform-origin: center;
  }
}
.unread-dot {
  width: 9px; height: 9px; border-radius: 50%; background: var(--brand);
  flex-shrink: 0; margin-left: 4px;
}
.muted-dot {
  width: 7px; height: 7px; border-radius: 50%; background: var(--text-faint);
  flex-shrink: 0; margin-left: 4px;
}
.conv-time { font-size: 12px; color: var(--text-subtle); flex-shrink: 0; margin-left: 6px; }
.conv-preview {
  font-size: 13px; color: var(--text-subtle); margin-top: 4px;
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap; display: block;
  &.unread { color: var(--text-primary); font-weight: 600; }
}
.conv-thumb-wrap { position: relative; flex-shrink: 0; }
.conv-thumb {
  width: 42px; height: 42px; border-radius: 7px;
  background: var(--bg-subtle);
}
.thumb-badge {
  position: absolute; bottom: -2px; right: -2px;
  font-size: 8px; font-weight: 700; padding: 1px 4px;
  border-radius: 3px; color: #fff;
  &.sold { background: var(--accent-danger); }
  &.reserved { background: var(--warning-surface); }
}

/*
 * Swipe-action visibility — the real fix for the dark-mode color leak.
 *
 * Per CSS 2.1 Appendix E painting order: a containing block's background
 * paints in layer 0, while positioned descendants (.swipe-actions,
 * position:absolute) paint in layer 7. So adding a background to .conv-row
 * — the previous attempt — could never cover the actions. Only the
 * .conv-item layer (z:2) actually covers them, and any sub-pixel rendering
 * gap (border, anti-aliasing, transform rounding) leaks the brand-orange /
 * amber / danger-red action backgrounds along the row edges.
 *
 * Real fix: keep actions visibility:hidden by default, flip to visible only
 * when the user has actually swiped past a small threshold (-5px). The
 * is-swiped class is computed in the template from swipeOffsets[conv.id].
 * With the actions truly not painting in the resting state, sub-pixel gaps
 * become irrelevant — there's nothing behind .conv-item to leak.
 *
 * The -5px threshold tolerates touch-gesture jitter at swipe-start without
 * flickering the actions visible. No transition on visibility (CSS animates
 * it binarily, not over time) — acceptable because the swipe itself is the
 * perceived animation. z-index: 0 retained so even when visible, conv-item
 * still covers the left portion until the user keeps swiping.
 */
.swipe-actions {
  position: absolute; top: 0; bottom: 0;
  display: flex;
  z-index: 0;
  /* opacity, not visibility. A visibility:hidden element cannot receive
     focus, which made the keyboard path here circular: the buttons only
     become visible via @focus, and @focus can never fire while they are
     hidden. opacity:0 paints nothing either — so the colour leak this rule
     exists to prevent stays fixed — but keeps them focusable.
     pointer-events is off at rest so a tap near the row edge still lands on
     .conv-item; focus is unaffected by it. */
  opacity: 0;
  pointer-events: none;
}
.conv-row.is-swiped .swipe-actions {
  opacity: 1;
  pointer-events: auto;
}
.swipe-actions.right { right: 0; }
.swipe-actions.left { left: 0; }
.swipe-act {
  display: flex; align-items: center; justify-content: center;
  /* Four Chinese characters need 53 px and stand on one line. */
  width: 70px; padding: 0 8px; cursor: pointer;
  /* White is right for the two theme-independent fills below (--accent-ink
     14.3:1, --warning-surface 5.9:1). Only .act-read follows the theme. */
  .swipe-act-label { font-size: 13px; color: #fff; font-weight: 600; text-align: center; }
}
/* --brand is the light colour in dark mode, where white lands at 2.88:1. */
.act-read { background: var(--brand); .swipe-act-label { color: var(--ink-inverse); } }
.act-archive { background: var(--accent-ink); }
.act-pin { background: var(--warning-surface); }

.loading-tip {
  display: flex; align-items: center; justify-content: center;
  padding: 32px; gap: 8px; color: var(--text-subtle); font-size: 13px;
}
.loading-dot {
  width: 5px; height: 5px; border-radius: 50%;
  background: var(--text-faint); animation: pulse 1s ease-in-out infinite;
}
@keyframes pulse { 0%, 100% { opacity: 0.3; } 50% { opacity: 1; } }

/* Phones: the thread pane is for the desktop two-pane only. */
.msg-thread-pane { display: none; }

/* #ifdef H5 */
@media (min-width: 768px) {
  .page-header { display: none; }
  /* Two-pane shell: the sidebar rail (.has-sidebar padding-left) + a flex
     row of [conversation list | conversation thread]. Lifts the phone-only
     480px clamp (base .page is max-width:480; margin:0 auto). */
  /* QA6 #2 (round 2): pin the two-pane shell to the viewport so the outer
     uni-page-body can't scroll. .page-lock (App.vue) only locks this <768px;
     desktop had no lock, so wheeling over the right (non-scrollable) pane
     chained the scroll to the wrapper and dragged the whole view (top row
     clipped, filter chips scrolled off). Out-of-flow fixed page → the body
     has nothing to scroll; only .msg-left scrolls internally. Same proven
     pattern as .page-lock and the plaza desktop lock. */
  .page {
    position: fixed; inset: 0; left: var(--sidebar-w, 240px);
    bottom: var(--chat-bottom-inset, 0px); min-height: 0;
    padding: 0; margin: 0; max-width: none;
    display: flex; overflow: hidden;
  }
  .msg-left {
    width: 100%; flex: none; height: 100%; overflow-y: auto;
    border-right: 1px solid var(--border); box-sizing: border-box;
    /* Keep wheel scroll inside the rail — without this, hitting the top/bottom
       chains the scroll to the page and drags the whole two-pane view (QA6 #2). */
    overscroll-behavior: contain;
  }
  /* Pin the filter chips so only the conversation list scrolls beneath them
     (QA6 #2). .msg-filters already has an opaque background, so rows don't
     show through the pinned bar. */
  .msg-filters { position: sticky; top: 0; z-index: 5; }
  .conv-list { max-width: none; margin: 0; }
  .conv-item {
    border-radius: 8px; margin: 2px 8px;
    &:hover { background: var(--bg-elev-2); }
    &.active, &.active:hover { background: var(--brand-soft); }
  }
  /* Right pane — the embedded ChatThread, or an empty hint. overflow:hidden so
     the pane itself never scrolls (ChatThread owns its own message scroll-view);
     keeps the left rail and right thread scrolling independently (QA6 #2). */
  .msg-thread-pane { flex: 1; min-width: 0; height: 100%; overflow: hidden; }
  .page.kb-up :deep(.input-bar) { padding-bottom: 9px; }
  .thread-empty {
    height: 100%; display: flex; flex-direction: column;
    align-items: center; justify-content: center; gap: 12px;
    background: var(--canvas);
  }
  .te-text { font-size: 14px; color: var(--ink-quiet); }
}
@media (min-width: 1100px) {
  .msg-left { width: 340px; }
  .msg-thread-pane { display: block; }
}
/* #endif */
</style>
