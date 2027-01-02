<template>
  <view class="chat-thread" :class="{ embedded }">
    <!-- Header: who the other person is -->
    <view class="chat-header u-glass u-glass--hair-b">
      <view v-if="!embedded" class="ch-back" role="button" :aria-label="t('a11y.back')" @click="goBack">
        <view class="ch-arrow"></view>
      </view>
      <view :class="['ch-info', { 'ch-info--link': canOpenProfile }]" :role="canOpenProfile ? 'button' : undefined" @click="goToProfile">
        <view class="ch-name-row">
          <text class="ch-name">{{ otherUserName || t('nav.messages') }}</text>
          <UBadge v-if="otherProfile?.is_illini_verified" class="ch-badge" variant="illini" :title="t('profile.illiniVerified')" :aria-label="t('profile.illiniVerified')" :label="t('profile.verifiedShort')" />
          <UIcon v-if="canOpenProfile" class="ch-chevron" name="chevron-right" size="sm" color="text-faint" />
        </view>
        <text v-if="headerStatus" :class="['ch-status', { live: peerTyping || peerOnline, typing: peerTyping }]">{{ headerStatus }}</text>
      </view>
      <view v-if="conversationAccessReady && !conversationUnavailable" class="ch-more" role="button" :aria-label="t('a11y.conversationMore')" @click="onMoreActions">
        <view class="more-dot"></view><view class="more-dot"></view><view class="more-dot"></view>
      </view>
    </view>

    <view v-if="conversationUnavailable" class="chat-unavailable">
      <text class="cu-title">{{ blockedByCurrentUser ? t('seller.blockedTitle') : t('chat.unavailableTitle') }}</text>
      <text v-if="blockedByCurrentUser" class="cu-sub">{{ t('seller.blockedSub') }}</text>
      <text v-else-if="moderationAccessFailed" class="cu-sub" role="alert" aria-live="assertive" aria-atomic="true">{{ t('chat.accessCheckFailed') }}</text>
      <view class="cu-actions">
        <view
          v-if="moderationAccessFailed"
          class="cu-retry"
          role="button"
          :aria-label="t('home.retry')"
          @click="retryConversationAccess"
        >
          <text class="cu-action-label cu-retry-label">{{ t('home.retry') }}</text>
        </view>
        <view class="cu-back" role="button" :aria-label="t('a11y.back')" @click="goBack">
          <text class="cu-action-label cu-back-label">{{ t('a11y.back') }}</text>
        </view>
      </view>
    </view>

    <view v-else-if="!conversationAccessReady" class="chat-unavailable">
      <text class="cu-sub">{{ t('msg.loading') }}</text>
    </view>

    <template v-else>
    <!-- Item Context Card -->
    <view class="item-card" v-if="itemInfo" role="button" :aria-label="localize(itemInfo.title_i18n, itemInfo.title)" @click="goToItem">
      <image
        :src="itemInfo.images?.[0] || '/static/placeholder.svg'"
        :alt="localize(itemInfo.title_i18n, itemInfo.title)"
        class="ic-img"
        mode="aspectFill"
      />
      <view class="ic-info">
        <text class="ic-title">{{ localize(itemInfo.title_i18n, itemInfo.title) }}</text>
        <view class="ic-bottom">
          <text v-if="itemInfo.listing_type === 'wanted'" class="u-wanted-tag">{{ t('item.wanted') }}</text>
          <text class="ic-price">{{ listingPriceLabel(itemInfo, t) }}</text>
          <text v-if="itemInfo.status === 'sold'" class="ic-sold">{{ t('status.sold') }}</text>
          <text v-else-if="itemInfo.status === 'reserved'" class="ic-reserved">{{ t('status.reserved') }}</text>
        </view>
      </view>
      <view class="ic-arrow"></view>
    </view>

    <view
      v-if="itemInfo && (itemInfo.status === 'active' || itemInfo.status === 'reserved')"
      class="offer-bar"
    >
      <view
        v-if="itemInfo.status === 'active' && itemInfo.negotiable && currentUser?.id !== itemInfo.user_id"
        class="offer-btn"
        role="button"
        :aria-label="t('chat.makeOffer')"
        @click="openOfferSheet"
      >
        <text class="offer-btn-label">{{ t('chat.makeOffer') }}</text>
      </view>
      <view
        :class="['meetup-btn', { disabled: hasPendingMeetup || hasConfirmedMeetup }]"
        role="button"
        :aria-label="t('chat.proposeMeetup')"
      :aria-disabled="hasPendingMeetup || hasConfirmedMeetup"
      @click="openMeetupSheet"
    >
        <UIcon name="location-pin" size="xs" color="campus-blue" />
        <text class="meetup-btn-label">{{ t('chat.proposeMeetup') }}</text>
      </view>
    </view>

    <scroll-view
      v-if="messages.length === 0 && itemInfo && itemInfo.status === 'active' && currentUser?.id !== itemInfo.user_id"
      scroll-x
      class="quick-replies"
    >
      <view v-if="itemInfo.listing_type !== 'wanted'" class="qr-chip" role="button" :aria-label="t('chat.qrLowerPrice')" @click="sendQuickReply(t('chat.qrLowerPrice'))">{{ t('chat.qrLowerPrice') }}</view>
      <view class="qr-chip" role="button" :aria-label="t('chat.qrWhenMeet')" @click="sendQuickReply(t('chat.qrWhenMeet'))">{{ t('chat.qrWhenMeet') }}</view>
      <view class="qr-chip" role="button" :aria-label="t('chat.qrMoreDetails')" @click="sendQuickReply(t('chat.qrMoreDetails'))">{{ t('chat.qrMoreDetails') }}</view>
    </scroll-view>

    <!--
      role="log" is the transcript role: it announces additions only, which is
      what a chat needs. aria-live stays off until the history has painted.
      A live region announces its initial population too, so switching it on
      up front would read the entire back-catalogue aloud on open. Entries
      read from earlier pages stay quiet; new arrivals stay live.
    -->
    <scroll-view
      ref="messageListEl"
      class="message-list"
      scroll-y
      :show-scrollbar="false"
      :scroll-into-view="scrollTarget"
      :scroll-with-animation="!loadingEarlier"
      role="log"
      :aria-live="transcriptLive ? 'polite' : 'off'"
      aria-relevant="additions"
      :aria-label="t('a11y.transcript')"
      @click="onMessageAreaTap"
      @scrolltoupper="loadEarlierMessages"
    >
      <view
        v-if="hasEarlierMessages"
        :class="['earlier-row', { failed: earlierFailed }]"
        role="button"
        :aria-label="earlierRowLabel"
        :aria-busy="loadingEarlier"
        @click="loadEarlierMessages"
      >
        <text class="earlier-row-label">{{ earlierRowLabel }}</text>
      </view>
      <view v-for="(entry, idx) in shownTimeline" :key="entry.key" :aria-live="quietEarlierEntries.has(entry.key) ? 'off' : undefined">
        <view v-if="shouldShowTimeAt(idx)" class="time-divider">
          <text class="time-divider-label">{{ formatChatTime(entry.created_at) }}</text>
        </view>

        <!-- ===== Offer entry (structured negotiation, migration 051) ===== -->
        <template v-if="entry.kind === 'offer'">
          <view :id="entry.key" class="offer-entry" :class="{ mine: entry.offer.from_user === currentUser?.id }">
            <view class="offer-card" :class="'oc-st-' + entry.offer.status">
              <view class="oc-head">
                <text class="oc-eyebrow oc-eyebrow-label">{{ entry.offer.from_user === currentUser?.id ? t('chat.offerYou') : t('chat.offerThem') }}</text>
                <text class="oc-status">{{ offerStatusLabel(entry.offer) }}</text>
              </view>
              <text class="oc-price">{{ fmtOfferPrice(entry.offer.price) }}</text>
              <text v-if="entry.offer.note" class="oc-note">{{ entry.offer.note }}</text>
              <view v-if="entry.offer.status === 'pending' && offerIncoming(entry.offer) && !offerExpired(entry.offer) && itemAllowsTransaction" class="oc-actions">
                <view class="oc-btn oc-decline" role="button" :aria-label="t('chat.offerDecline')" @click="declineOffer(entry.offer)"><text class="oc-btn-label">{{ t('chat.offerDecline') }}</text></view>
                <view class="oc-btn oc-counter" role="button" :aria-label="t('chat.offerCounter')" @click="openCounter(entry.offer)"><text class="oc-btn-label">{{ t('chat.offerCounter') }}</text></view>
                <view class="oc-btn oc-accept" role="button" :aria-label="t('chat.offerAccept')" @click="acceptOffer(entry.offer)"><text class="oc-btn-label">{{ t('chat.offerAccept') }}</text></view>
              </view>
              <text v-else-if="entry.offer.status === 'pending' && !offerExpired(entry.offer) && !itemAllowsTransaction" class="oc-meta">{{ t('chat.itemClosed') }}</text>
              <text v-else-if="entry.offer.status === 'pending'" class="oc-meta">
                {{ offerExpired(entry.offer) ? t('chat.offerExpired') : t('chat.offerWaiting') }}
              </text>
              <text v-if="entry.offer.status === 'pending' && !offerExpired(entry.offer)" class="oc-expiry">{{ t('chat.offerExpiry') }}</text>
            </view>
          </view>
          <view v-if="entry.offer.status === 'accepted'" class="deal-line">
            <view class="deal-pill">
              <UIcon name="check" size="xs" color="success" />
              <text class="deal-pill-label">{{ t('chat.dealReached').replace('{price}', fmtOfferPrice(entry.offer.price)) }}</text>
            </view>
            <text
              v-if="itemInfo && currentUser?.id === itemInfo.user_id && (itemInfo.status === 'active' || itemInfo.status === 'reserved')"
              class="deal-confirm"
              role="button"
              :aria-label="t('chat.confirmSoldWithOffer')"
              @click="confirmAcceptedOfferSale(entry.offer)"
            >{{ t('chat.confirmSoldWithOffer') }}</text>
          </view>
          <text v-if="entry.offer.id === lastAcceptedOfferId && dealAdvice" class="deal-advice">{{ dealAdvice }}</text>
        </template>

        <!-- ===== Meetup entry (structured scheduling, migration 052) ===== -->
        <template v-else-if="entry.kind === 'meetup'">
          <view :id="entry.key" class="offer-entry" :class="{ mine: entry.meetup.from_user === currentUser?.id }">
            <view class="offer-card meetup-card" :class="'oc-st-' + entry.meetup.status">
              <view class="oc-head">
                <view class="oc-eyebrow">
                  <UIcon name="location-pin" size="xs" color="ink-quiet" />
                  <text class="oc-eyebrow-label">{{ entry.meetup.from_user === currentUser?.id ? t('chat.meetupYou') : t('chat.meetupThem') }}</text>
                </view>
                <text class="oc-status">{{ meetupStatusLabel(entry.meetup) }}</text>
              </view>
              <text class="mc-spot">{{ meetupSpotLabel(entry.meetup) }}</text>
              <text class="mc-when">{{ fmtMeetupWhen(entry.meetup.meet_at) }}</text>
              <text v-if="entry.meetup.note" class="oc-note">{{ entry.meetup.note }}</text>
              <view v-if="entry.meetup.status === 'pending' && meetupIncoming(entry.meetup) && !meetupExpired(entry.meetup) && itemAllowsTransaction" class="oc-actions">
                <view class="oc-btn oc-decline" role="button" :aria-label="t('chat.meetupDecline')" @click="declineMeetup(entry.meetup)"><text class="oc-btn-label">{{ t('chat.meetupDecline') }}</text></view>
                <view class="oc-btn oc-counter" role="button" :aria-label="t('chat.meetupReschedule')" @click="openReschedule(entry.meetup)"><text class="oc-btn-label">{{ t('chat.meetupReschedule') }}</text></view>
                <view v-if="!meetupTimePassed(entry.meetup)" class="oc-btn oc-accept" role="button" :aria-label="t('chat.meetupAccept')" @click="acceptMeetup(entry.meetup)"><text class="oc-btn-label">{{ t('chat.meetupAccept') }}</text></view>
              </view>
              <text v-else-if="entry.meetup.status === 'pending' && !meetupExpired(entry.meetup) && !itemAllowsTransaction" class="oc-meta">{{ t('chat.itemClosed') }}</text>
              <text v-else-if="entry.meetup.status === 'pending'" class="oc-meta">
                {{ meetupExpired(entry.meetup) ? t('chat.meetupExpired') : t('chat.meetupWaiting') }}
              </text>
              <text v-if="entry.meetup.status === 'pending' && meetupIncoming(entry.meetup) && !meetupExpired(entry.meetup) && itemAllowsTransaction && meetupTimePassed(entry.meetup)" class="oc-meta">{{ t('error.meetup_time_passed') }}</text>
              <text v-if="entry.meetup.status === 'pending' && !meetupExpired(entry.meetup)" class="oc-expiry">{{ t('chat.meetupExpiry') }}</text>
            </view>
          </view>
          <view v-if="entry.meetup.status === 'accepted'" class="deal-line">
            <view class="deal-pill">
              <UIcon name="check" size="xs" color="success" />
              <text class="deal-pill-label">{{ t('chat.meetupSet').replace('{spot}', meetupSpotLabel(entry.meetup)).replace('{when}', fmtMeetupWhen(entry.meetup.meet_at)) }}</text>
            </view>
            <text v-if="itemAllowsTransaction" class="deal-reschedule" role="button" :aria-label="t('chat.meetupReschedule')" @click="openRescheduleAccepted(entry.meetup)">{{ t('chat.meetupReschedule') }}</text>
          </view>
        </template>

        <!-- ===== Message entry ===== -->
        <template v-else>
          <view
            :id="entry.key"
            :class="['msg-row', { mine: entry.msg.sender_id === currentUser?.id }]"
            role="button"
            tabindex="0"
            aria-keyshortcuts="Shift+F10"
            ref="messageEls" :data-id="entry.msg.id"
          >
            <UAvatar
              v-if="entry.msg.sender_id !== currentUser?.id"
              :src="entry.msg.sender?.avatar_url"
              :owner="entry.msg.sender_id"
              :fallback="defaultAvatar"
              :alt="entry.msg.sender?.nickname || 'avatar'"
              class="msg-avatar"
              lazy
            />
            <!-- Sticker message: whole body is one [sticker:*] token — bare
                 artwork, no bubble chrome (WeChat sticker semantics). -->
            <view
              v-if="stickerOf(entry.msg)"
              class="msg-sticker"
              @touchstart="msgLongPress.onTouchstart(entry.msg)"
              @touchend="msgLongPress.onTouchend"
              @touchcancel="msgLongPress.onTouchcancel"
              @touchmove="msgLongPress.onTouchmove"
              @contextmenu.prevent="onMsgLongPress(entry.msg)"
            >
              <USticker :name="stickerOf(entry.msg)!" :size="84" />
            </view>
            <view
              class="msg-bubble"
              v-else-if="entry.msg.message_type !== 'image' && entry.msg.message_type !== 'video'"
              @touchstart="msgLongPress.onTouchstart(entry.msg)"
              @touchend="msgLongPress.onTouchend"
              @touchcancel="msgLongPress.onTouchcancel"
              @touchmove="msgLongPress.onTouchmove"
              @contextmenu.prevent="onMsgLongPress(entry.msg)"
            >
              <text>{{ entry.msg.content }}</text>
            </view>
            <ChatMedia v-else :message="entry.msg" />
            <UAvatar
              v-if="entry.msg.sender_id === currentUser?.id"
              :src="currentUser?.avatar_url"
              :owner="currentUser?.id"
              :fallback="defaultAvatar"
              :alt="currentUser?.nickname || 'avatar'"
              class="msg-avatar"
              lazy
            />
          </view>
          <view v-if="entry.msg.sender_id === currentUser?.id && entry.msg._pending" class="msg-status pending">
            <text class="msg-state-label">{{ t('chat.sending') }}</text>
          </view>
          <!-- A restriction refusal is terminal: no tap-to-retry (D-49). -->
          <view v-else-if="entry.msg.sender_id === currentUser?.id && entry.msg._refused" class="msg-status failed" aria-live="assertive" aria-atomic="true">
            <text class="msg-state-label">{{ t('suspended.badge') }}</text>
          </view>
          <view v-else-if="entry.msg.sender_id === currentUser?.id && entry.msg._failed" class="msg-status failed" role="button" aria-live="assertive" aria-atomic="true" :aria-label="t('chat.sendFailed')" @click="retrySend(entry.msg)">
            <text class="msg-state-label">{{ t('chat.sendFailed') }}</text>
          </view>
          <view v-else-if="entry.msg.sender_id === currentUser?.id" :class="['msg-receipt', { read: entry.msg.is_read }]">
            <text class="msg-state-label">{{ entry.msg.is_read ? t('chat.read') : t('chat.unread') }}</text>
          </view>
        </template>
      </view>

      <view v-if="timeline.length === 0" class="empty-chat">
        <view class="ec-icon">
          <view class="ec-wave"></view>
        </view>
        <text>{{ t('chat.empty') }}</text>
      </view>
    </scroll-view>

    <view v-if="replyToMsg" class="reply-ctx">
      <view class="rc-bar"></view>
      <view class="rc-body">
        <text class="rc-label">{{ t('chat.replyingTo') }}</text>
        <text class="rc-text">{{ replyPreview(replyToMsg).slice(0, 80) }}</text>
      </view>
      <view class="rc-x" role="button" :aria-label="t('a11y.close')" @click="replyToMsg = null">
        <UIcon name="close" size="xs" color="accent-action" />
      </view>
    </view>

    <!-- 键盘联想 (P3): typed keyword tail → emoji quick-insert chips.
         Appends to the input; never replaces typed text. -->
    <view v-if="emojiSuggestions.length" class="suggest-row" :style="kbLift">
      <view
        v-for="e in emojiSuggestions"
        :key="e"
        class="suggest-chip"
        role="button"
        :aria-label="e"
        @click="applySuggestion(e)"
      >
        <text class="suggest-emoji">{{ e }}</text>
      </view>
    </view>

    <view class="input-bar" :style="kbLift">
      <view :class="['emoji-btn', { active: emojiOpen }]" role="button" :aria-label="t('a11y.emojiToggle')" :aria-expanded="emojiOpen ? 'true' : 'false'" aria-controls="chat-emoji-panel" :title="t('a11y.emojiToggle')" @click="toggleEmoji">
        <UIcon name="more-horizontal" size="sm" :color="emojiOpen ? 'ink-inverse' : 'text-secondary'" />
      </view>
      <textarea
        ref="chatInputRef"
        v-model="composerText"
        :placeholder="replyToMsg ? t('chat.replyingHint') : t('chat.placeholder')"
        :aria-label="replyToMsg ? t('chat.replyingHint') : t('chat.placeholder')"
        :confirm-type="composerConfirmType"
        :confirm-hold="true"
        :show-confirm-bar="false"
        auto-height
        :maxlength="-1"
        :focus="inputFocused"
        :adjust-position="false"
        :cursor-spacing="8"
        @confirm="onSend"
        @focus="emojiOpen = false"
        @blur="inputFocused = false"
        class="msg-input"
      />
      <view :class="['send-btn', { disabled: !inputText.trim() || sending }]" role="button" :aria-label="t('a11y.sendMessage')" :title="t('a11y.sendMessage')" @click="onSend">
        <UIcon name="send" size="sm" color="ink-inverse" />
        <text class="send-label">{{ t('chat.send') }}</text>
      </view>
    </view>
    <!-- #ifdef H5 -->
    <view class="attachment-actions" :style="kbLift">
      <button class="attachment-action" :disabled="sending" @click="chooseChatMedia('image')"><UIcon name="image" size="sm" /><text>{{ t('chat.photo') }}</text></button>
      <button class="attachment-action" :disabled="sending" @click="chooseChatMedia('video')"><UIcon name="video" size="sm" /><text>{{ t('chat.video') }}</text></button>
      <text class="attachment-hint">{{ sending ? t('chat.sending') : t('chat.privateMediaHint') }}</text>
    </view>
    <!-- #endif -->
    <!-- #ifdef MP-WEIXIN -->
    <view v-if="miniChatPhotosEnabled || miniChatVideosEnabled" class="attachment-actions" :style="kbLift">
      <button v-if="miniChatPhotosEnabled" class="attachment-action" :disabled="sending" @click="chooseChatMedia('image')"><UIcon name="image" size="sm" /><text>{{ t('chat.photo') }}</text></button>
      <button v-if="miniChatVideosEnabled" class="attachment-action" :disabled="sending" @click="chooseChatMedia('video')"><UIcon name="video" size="sm" /><text>{{ t('chat.video') }}</text></button>
      <text class="attachment-hint">{{ sending ? t('chat.sending') : t(miniChatVideosEnabled ? 'chat.videoReviewPrivacy' : 'chat.wechatPhotoPrivacy') }}</text>
    </view>
    <!-- #endif -->
    <ChatEmojiPanel :open="emojiOpen" @pick="onPickEmoji" @pick-sticker="onPickSticker" />

    <!-- Offer composer (new offer + counter) -->
    <view v-if="offerSheet.open" class="offer-mask u-mask-in" @click="closeOfferSheet"></view>
    <view
      v-if="offerSheet.open"
      class="offer-sheet open"
      :style="sheetLift(true)"
      role="dialog"
      aria-modal="true"
      :aria-label="offerSheet.mode === 'counter' ? t('chat.offerCounterTitle') : t('chat.offerTitle')"
      ref="offerSheetEl"
    >
      <view class="os-handle"></view>
      <view class="os-title-row">
        <text class="os-title">{{ offerSheet.mode === 'counter' ? t('chat.offerCounterTitle') : t('chat.offerTitle') }}</text>
        <view class="os-close" role="button" tabindex="0" :aria-label="t('a11y.close')" @click="closeOfferSheet"><UIcon name="close" size="xs" color="text-secondary" /></view>
      </view>
      <text v-if="itemInfo" class="os-ref">{{ localize(itemInfo.title_i18n, itemInfo.title) }} · {{ t('chat.offerListPrice') }} {{ listingPriceLabel(itemInfo, t) }}</text>
      <view class="os-input-row">
        <text class="os-dollar">$</text>
        <input v-model="offerPriceInput" :disabled="offerSheetBusy" type="digit" class="os-input" :placeholder="t('chat.offerPricePh')" :aria-label="t('chat.offerPricePh')" />
      </view>
      <scroll-view v-if="quickAmounts.length" scroll-x class="os-quick">
        <view v-for="a in quickAmounts" :key="a" class="os-quick-chip" role="button" :aria-disabled="offerSheetBusy" :aria-label="'$' + a" :aria-pressed="offerPriceInput === String(a) ? 'true' : 'false'" @click="!offerSheetBusy && (offerPriceInput = String(a))">
          <text class="os-quick-chip-label">${{ a }}</text>
        </view>
      </scroll-view>
      <input v-model="offerNoteInput" :disabled="offerSheetBusy" class="os-note" :placeholder="t('chat.offerNotePh')" :aria-label="t('chat.offerNotePh')" maxlength="300" />
      <text v-if="offerSheet.error" class="os-error" role="alert">{{ offerSheet.error }}</text>
      <view
        :class="['os-submit', { disabled: !Number(offerPriceInput) || offerSubmitting }]"
        role="button"
        :aria-label="offerSheet.mode === 'counter' ? t('chat.offerSendCounter') : t('chat.offerSend')"
        :aria-disabled="!Number(offerPriceInput) || offerSubmitting"
        @click="submitOfferSheet"
      >
        <text class="os-submit-label">{{ offerSubmitting ? t('chat.sending') : offerSheet.mode === 'counter' ? t('chat.offerSendCounter') : t('chat.offerSend') }}</text>
      </view>
      <text class="os-expiry-hint">{{ t('chat.offerExpiry') }}</text>
    </view>

    <!-- Meetup composer (propose + reschedule) -->
    <view v-if="meetupSheet.open" class="offer-mask u-mask-in" @click="closeMeetupSheet"></view>
    <view
      v-if="meetupSheet.open"
      class="offer-sheet open"
      :style="sheetLift(true)"
      role="dialog"
      aria-modal="true"
      :aria-label="meetupSheet.mode !== 'new' ? t('chat.meetupRescheduleTitle') : t('chat.meetupTitle')"
      ref="meetupSheetEl"
    >
      <view class="os-handle"></view>
      <view class="os-title-row">
        <text class="os-title">{{ meetupSheet.mode !== 'new' ? t('chat.meetupRescheduleTitle') : t('chat.meetupTitle') }}</text>
        <view class="os-close" role="button" tabindex="0" :aria-label="t('a11y.close')" @click="closeMeetupSheet"><UIcon name="close" size="xs" color="text-secondary" /></view>
      </view>
      <text class="mt-label">{{ t('chat.meetupSpot') }}</text>
      <scroll-view scroll-x class="os-quick mt-spots">
        <view
          v-for="s in safeSpots"
          :key="s.id"
          :class="['os-quick-chip', { on: meetupSpotInput === (lang === 'zh' ? s.zh : s.en) }]"
          role="button"
          :aria-disabled="meetupSheetBusy"
          :aria-label="lang === 'zh' ? s.zh : s.en"
          :aria-pressed="meetupSpotInput === (lang === 'zh' ? s.zh : s.en) ? 'true' : 'false'"
          @click="!meetupSheetBusy && (meetupSpotInput = (lang === 'zh' ? s.zh : s.en))"
        >
          <text class="os-quick-chip-label">{{ lang === 'zh' ? s.zh : s.en }}</text>
        </view>
      </scroll-view>
      <!-- Free-text spot (#6d): chips are quick-fills; a custom value just
           leaves all chips unhighlighted. Kept ABOVE the date/time pickers so
           neither text field sits under uni's lingering picker overlay (#6b). -->
      <input v-model="meetupSpotInput" :disabled="meetupSheetBusy" class="os-note mt-spot-input" :placeholder="t('chat.meetupSpotPh')" :aria-label="t('chat.meetupSpotPh')" maxlength="60" :adjust-position="false" />
      <input v-model="meetupNoteInput" :disabled="meetupSheetBusy" class="os-note" :placeholder="t('chat.offerNotePh')" :aria-label="t('chat.offerNotePh')" maxlength="300" :adjust-position="false" />
      <view class="mt-row">
        <view class="mt-cell">
          <picker mode="date" :disabled="meetupSheetBusy" :value="meetupDateInput" :start="todayStr" :end="maxDateStr" @change="!meetupSheetBusy && (meetupDateInput = $event.detail.value)">
            <view class="mt-picker" role="button" :aria-disabled="meetupSheetBusy" :aria-label="t('chat.meetupPickDate')"><text class="mt-picker-label">{{ meetupDateInput || t('chat.meetupPickDate') }}</text></view>
          </picker>
        </view>
        <view class="mt-cell">
          <picker mode="time" :disabled="meetupSheetBusy" :value="meetupTimeInput" @change="!meetupSheetBusy && (meetupTimeInput = $event.detail.value)">
            <view class="mt-picker" role="button" :aria-disabled="meetupSheetBusy" :aria-label="t('chat.meetupPickTime')"><text class="mt-picker-label">{{ meetupTimeInput || t('chat.meetupPickTime') }}</text></view>
          </picker>
        </view>
      </view>
      <text class="mt-safe-hint">{{ t('chat.meetupSafeHint') }}</text>
      <view
        :class="['os-submit', { disabled: !meetupSpotInput || !meetupDateInput || !meetupTimeInput || meetupSubmitting }]"
        role="button"
        :aria-label="meetupSheet.mode !== 'new' ? t('chat.meetupSendReschedule') : t('chat.meetupSend')"
        :aria-disabled="!meetupSpotInput || !meetupDateInput || !meetupTimeInput || meetupSubmitting"
        @click="submitMeetupSheet"
      >
        <text class="os-submit-label">{{ meetupSubmitting ? t('chat.sending') : meetupSheet.mode !== 'new' ? t('chat.meetupSendReschedule') : t('chat.meetupSend') }}</text>
      </view>
      <text class="os-expiry-hint">{{ t('chat.meetupExpiry') }}</text>
    </view>
    </template>
  </view>
</template>

<script lang="ts">
/*
 * A chat page stays mounted under the pages opened from it, so two threads can
 * be alive at once, even on the same conversation. The thread on screen reports
 * its conversation to the inbox; a thread that closes clears that report only
 * while it is still the one that made it.
 */
let reportingThread: object | null = null
</script>

<script setup lang="ts">
import { ref, shallowRef, computed, onMounted, onUnmounted, nextTick, watch } from 'vue'
import { useAuth } from '../composables/useAuth'
import { onProposalSent, proposalSent, readChatDraft, readProposal, sameSentProposal, writeChatDraft, writeProposal, type ProposalFields } from '../composables/chatDrafts'
import { useTheme } from '../composables/useTheme'
import { createClientMessageId, compareMessagesChronologically, comparePostgresTimestamps, useMessages } from '../composables/useMessages'
import { useOffers } from '../composables/useOffers'
import { useMeetups } from '../composables/useMeetups'
import { CAMPUS_SPOTS, localizeLocation, matchSpot } from '../composables/useCampusSpots'
import { usePresence } from '../composables/usePresence'
import { useItems } from '../composables/useItems'
import { useUnread, setOpenConversation } from '../composables/useUnread'
import { useI18n } from '../composables/useI18n'
import { useModeration } from '../composables/useModeration'
import { askReportNote } from '../utils/reportNote'
import { useLongPress } from '../composables/useLongPress'
import { useKeyboardHeight } from '../composables/useKeyboardHeight'
import { useDomKeydown } from '../composables/useDomKeydown'
import { resolveHtmlElement } from '../utils/domElement'
import { createOwnedLoading } from '../composables/ownedLoading'
import { listingPriceLabel, formatPrice, formatJoinMonth, friendlyErrorMessage, navigateBackOr } from '../utils'
import { listingPaymentAdvice, seesPaymentAdvice } from '../utils/listingDetails'
import { campusDateStringNoIntl, campusPartsNoIntl, campusWallClockToInstant } from '../utils/campusTime'
import { DIALOG_DANGER } from '../utils/dialogColors'
import { captureException } from '../utils/sentry'
import { parseSuspensionRefusal } from '../utils/suspension'
import { stopIfRestricted } from '../composables/useRestriction'
import {
  mutationOutcomeError,
} from '../api/mutationCommit'
import {
  captureActiveAccountRequest,
  isAccountRequestCurrent,
  onAccountTransition,
  type AccountRequestToken,
} from '../composables/accountScope'
import type { Item, Offer, Meetup, Message } from '../types'
import ChatEmojiPanel from './ChatEmojiPanel.vue'
import ChatMedia from './ChatMedia.vue'
import { useChatMedia } from '../composables/useChatMedia'
import UAvatar from './UAvatar.vue'
import UBadge from './UBadge.vue'
import UIcon from './UIcon.vue'
import USticker from './USticker.vue'
import { parseStickerToken, stickerToken, type StickerName } from './stickers/registry'
import { suggestEmoji } from '../composables/useEmojiSuggest'

const props = defineProps<{ conversationId: string; prefill?: string; embedded?: boolean }>()

const { t, tc, lang, localize } = useI18n()

const { currentUser, requireAuth, awaitAuthReady } = useAuth()
const { messages, hasEarlierMessages, fetchMessages, fetchEarlierMessages, sendMessage, addPendingMessage, discardPendingMessage, resumeMessagesConversation, subscribeToMessages, markAsRead, fetchConversationDetail, setConversationPinned, setConversationMuted, rereadIfArchived } = useMessages()
const { offers, fetchOffers, resetOffers, makeOffer, respondToOffer, subscribeToOffers } = useOffers()
const { meetups, fetchMeetups, resetMeetups, proposeMeetup, respondToMeetup, rescheduleAccepted, subscribeToMeetups } = useMeetups()
const { subscribeConversationPresence } = usePresence()
const transcriptLive = ref(false)
const quietEarlierEntries = ref(new Set<string>())
// Set while an earlier page is being read and until it has been drawn.
const loadingEarlier = ref(false)
const earlierFailed = ref(false)
const messageListEl = ref<unknown>(null)
const { markItemSold } = useItems()
const { refreshUnreadCount } = useUnread()
const {
  reportTarget,
  blockUser,
  blockedIds,
  ensureLoaded: ensureBlocksLoaded,
  isBlocked,
} = useModeration()
const { isDark } = useTheme()

// Soft-keyboard avoidance (mirrors the plaza composer): lift the footer +
// the offer/meetup sheets above the keyboard so their inputs stay visible on
// iOS H5 (where a bottom-anchored flex child sits behind the keyboard) and
// mp-weixin. The composer textarea sets adjust-position=false so this transform
// is the single source of lift — no double-jump on mp.
const kb = useKeyboardHeight()
const kbLift = computed(() => (kb.height.value ? { transform: `translateY(-${kb.height.value}px)` } : undefined))
const sheetLift = (open: boolean) => (open && kb.height.value ? { transform: `translateY(-${kb.height.value}px)` } : undefined)

/*
 * Theme-aware avatar fallback (v3 P1, spec §1.4).
 *
 * Both the incoming-message avatar (sender) and outgoing-message
 * avatar (current user) fall back to default-avatar.svg when no
 * avatar_url is set. The light SVG glares on dark canvas — see
 * messages/index.vue for the full rationale.
 */
const defaultAvatar = computed(() =>
  isDark.value ? '/static/default-avatar-dark.svg' : '/static/default-avatar.svg'
)

const inputText = ref('')
let composerConfirmType = 'send'
// uni-h5's "send" mode intercepts every Enter on the inner textarea, even
// Shift+Enter and IME confirmation. Let the H5 keydown handler decide instead.
// #ifdef H5
composerConfirmType = 'return'
// #endif
let draftAccountToken: AccountRequestToken | null = null
const chatInputRef = ref<any>(null)
function onComposerModelUpdate(value: string) {
  // #ifdef H5
  // uni-h5 throttles model updates by 100 ms. A queued update must not put
  // already-sent text back into the composer or overwrite a newer keystroke.
  const native = chatInputRef.value?.$el?.querySelector('textarea') as HTMLTextAreaElement | null
  if (native) value = native.value
  // #endif
  inputText.value = value
}
const composerText = computed({ get: () => inputText.value, set: onComposerModelUpdate })
function setComposerText(value: string) {
  inputText.value = value
  // #ifdef H5
  const native = chatInputRef.value?.$el?.querySelector('textarea') as HTMLTextAreaElement | null
  if (native) {
    native.value = value
    chatInputRef.value?.$triggerInput?.({ value })
  }
  // #endif
}
// #ifdef H5
// uni-view/uni-textarea normalize keyboard events to just key/code, losing
// modifier and IME flags. Bind to the actual input so these guards can work.
watch(chatInputRef, (component, _previous, onCleanup) => {
  const native = component?.$el?.querySelector('textarea') as HTMLTextAreaElement | null
  if (!native) return
  const syncInput = () => { inputText.value = native.value }
  native.addEventListener('keydown', onComposerKeydown)
  native.addEventListener('input', syncInput)
  onCleanup(() => {
    native.removeEventListener('keydown', onComposerKeydown)
    native.removeEventListener('input', syncInput)
  })
}, { flush: 'post' })
// #endif
const emojiOpen = ref(false)
/*
 * inputFocused drives the uni-app `<input :focus>` binding so we can
 * programmatically refocus after onSend. The contract:
 *   · Default false on mount — chat shouldn't grab focus over scrollback
 *     the moment the user lands on the page
 *   · Toggle false → nextTick → true to re-trigger focus after a
 *     successful send (uni-app's :focus is edge-triggered on the
 *     false→true transition, not level-triggered on identity)
 *   · @blur resets to false so the next send-cycle's toggle is a real
 *     transition, not a no-op
 *   · toggleEmoji also clears it so opening the emoji panel doesn't
 *     race with the focus binding to keep the keyboard up
 *
 * The earlier H5-only native.focus() (commit a395107) didn't reliably
 * re-engage the keyboard on iOS Safari because focus() outside the
 * user-gesture stack is silently ignored. The :focus prop is the
 * canonical uni-app surface for this and works on both H5 and mp.
 */
const inputFocused = ref(false)
const replyToMsg = ref<any>(null)
const scrollTarget = ref('')
const conversationId = ref('')
const itemInfo = ref<Item | null>(null)
const conversationDetail = ref<any>(null)
// The other participant always comes from the conversation row itself.
const otherProfile = computed(() => {
  const detail = conversationDetail.value
  if (!detail || !currentUser.value) return null
  return detail.buyer_id === currentUser.value.id ? detail.seller : detail.buyer
})
const otherUserName = computed(() => conversationDetail.value ? otherProfile.value?.nickname || t('app.user') : '')
const otherUserId = computed<string>(() => otherProfile.value?.id || '')
const conversationUnavailable = ref(false)
const blockedByCurrentUser = ref(false)
const moderationAccessFailed = ref(false)
// Keep every composer/action path absent until both the server row and the
// local outgoing-block snapshot have been checked. This closes the small deep-
// link window where a fast tap could send before the asynchronous guard ended.
const conversationAccessReady = ref(false)
let conversationSetupStarted = false
// The server refused this conversation; a block lifted since then owes it another try.
let closedByServer = false
let reopenOwed = false
// Set while that retry runs: refused again, the conversation stays closed without a second notice.
let quietRefusal = false
const convPinned = ref(false)
const convMuted = ref(false)
let unsubscribe: (() => void) | null = null
let offersUnsub: (() => void) | null = null
let meetupsUnsub: (() => void) | null = null
let threadEpoch = 0
const reportLoading = createOwnedLoading()
// #ifdef H5
// Re-fetch when the tab is re-foregrounded. H5 Postgres Changes now hands a
// background-resumed socket to sticky direct polling, but that poll must first
// seed its server cursor. This immediate authoritative heal narrows that
// window; the fallback readiness reconciliation closes any remaining gap.
let onVisible: (() => void) | null = null
// #endif

// Presence + typing (v5 Phase 7, H5 best-effort).
const peerTyping = ref(false)
const peerOnline = ref(false)
let typingApi: { sendTyping: () => void; unsubscribe: () => void } | null = null
let typingClear: ReturnType<typeof setTimeout> | null = null
const headerStatus = computed(() => {
  if (peerTyping.value) return t('chat.typing')
  if (peerOnline.value) return t('chat.onlineReply')
  const peer = otherProfile.value
  const ratings = Number(peer?.rating_count) || 0
  if (ratings > 0) return `${Number(peer.avg_rating || 0).toFixed(1)}/5 \u00b7 ${ratings} ${tc('rating.count', ratings)}`
  const month = formatJoinMonth(peer?.created_at, lang.value)
  return month ? t('detail.sellerJoined', { month }) : ''
})
// Only a usable chat with a known person links to that person's profile.
const canOpenProfile = computed(() => conversationAccessReady.value && !conversationUnavailable.value && !!otherUserId.value)
watch(inputText, (v) => { if (v && typingApi) typingApi.sendTyping() })
watch([inputText, replyToMsg], () => {
  writeChatDraft(draftAccountToken, conversationId.value, {
    text: inputText.value,
    reply: replyToMsg.value ? {
      content: replyToMsg.value.content,
      message_type: replyToMsg.value.message_type,
    } : null,
  })
}, { flush: 'sync' })

// Guards the async onMounted: an unmount mid-await (desktop two-pane switching
// conversations before the first fetch resolves, or mobile open-then-back)
// tears down the early message subscription, then prevents the resumed body
// from wiring offers/presence/visibility listeners onto a dead instance.
let mounted = true

function teardownThreadSubscriptions() {
  if (unsubscribe) { unsubscribe(); unsubscribe = null }
  if (offersUnsub) { offersUnsub(); offersUnsub = null }
  if (meetupsUnsub) { meetupsUnsub(); meetupsUnsub = null }
  if (typingApi) { typingApi.unsubscribe(); typingApi = null }
  if (typingClear) { clearTimeout(typingClear); typingClear = null }
  // #ifdef H5
  if (onVisible && typeof document !== 'undefined') {
    document.removeEventListener('visibilitychange', onVisible)
    onVisible = null
  }
  // #endif
}

function resetThreadPrivateState() {
  // The render gate is first on purpose: no old item/message/peer frame may be
  // painted while the rest of the synchronous cleanup runs.
  conversationAccessReady.value = false
  draftAccountToken = null
  transcriptLive.value = false
  quietEarlierEntries.value.clear()
  loadingEarlier.value = false
  earlierFailed.value = false
  threadEpoch += 1
  receiptOwed = false
  reportLoading.cancel()
  conversationSetupStarted = false
  closedByServer = false
  reopenOwed = false
  quietRefusal = false
  teardownThreadSubscriptions()
  resetOffers()
  resetMeetups()
  messages.value = []
  conversationId.value = ''
  itemInfo.value = null
  conversationDetail.value = null
  conversationUnavailable.value = false
  blockedByCurrentUser.value = false
  moderationAccessFailed.value = false
  convPinned.value = false
  convMuted.value = false
  peerTyping.value = false
  peerOnline.value = false
  inputText.value = ''
  inputFocused.value = false
  replyToMsg.value = null
  scrollTarget.value = ''
  emojiOpen.value = false
  sending.value = false
  offerSheet.value = { open: false, mode: 'new', targetId: '' }
  offerPriceInput.value = ''
  offerNoteInput.value = ''
  offerSubmitting.value = false
  meetupSheet.value = { open: false, mode: 'new', targetId: '' }
  resetMeetupSheet()
  meetupSubmitting.value = false
  composerSheetReturnFocus = null
  try { uni.hideKeyboard?.() } catch {}
}

function showBlockedConversation() {
  blockedByCurrentUser.value = true
  conversationUnavailable.value = true
  conversationAccessReady.value = false
  teardownThreadSubscriptions()
  peerTyping.value = false
  peerOnline.value = false
}

/* A block lifted elsewhere reopens the conversation. Under another page that
   waits for onPageShow; a lift that lands while this page is in front (an
   unblock left behind still answering) reopens it here. */
function reopenIfUnblocked(): boolean {
  if (!blockedByCurrentUser.value || blockedIds.value.has(otherUserId.value)) return false
  blockedByCurrentUser.value = false
  conversationSetupStarted = false
  void retryConversationAccess()
  return true
}

watch(() => !!otherUserId.value && blockedIds.value.has(otherUserId.value), blocked => {
  if (blocked) showBlockedConversation()
  else if (threadPageInFront()) reopenIfUnblocked()
})

/* The server also refuses a conversation while a block of it still stands, so
   a conversation it closed is asked for again once a block is lifted: at once
   while this page is in front, else when it is shown (onPageShow). Refused
   again, it stays closed and says nothing more. */
function retryClosedByServer() {
  closedByServer = false
  reopenOwed = false
  conversationSetupStarted = false
  quietRefusal = true
  void retryConversationAccess().finally(() => { quietRefusal = false })
}

watch(() => blockedIds.value.size, (size, before) => {
  if (size >= before || !closedByServer) return
  reopenOwed = true
  if (threadPageInFront()) retryClosedByServer()
})

function isThreadEpochCurrent(expectedEpoch: number): boolean {
  return mounted
    && expectedEpoch === threadEpoch
    && conversationAccessReady.value
    && !conversationUnavailable.value
    && !!conversationId.value
    && !!currentUser.value
}

const stopAccountTransitionListener = onAccountTransition((transition) => {
  resetThreadPrivateState()
  if (!transition.userId) return
  const expectedEpoch = threadEpoch
  void Promise.resolve().then(async () => {
    await awaitAuthReady()
    if (!mounted || expectedEpoch !== threadEpoch || currentUser.value?.id !== transition.userId) return
    if (!requireAuth()) return
    await openConversationBehindModerationGate()
  }).catch((error) => reportBackgroundFailure('chat.accountTransitionReinitialize', error))
})

function reportBackgroundFailure(source: string, error: unknown) {
  captureException(error, { tags: { source }, level: 'warning' })
}

/* A receipt asserts the recipient looked at the message, so it may only be
   written while this thread is actually on screen. Non-H5 targets have no
   `document`; a mini-program page that is off screen has already torn the
   thread down, so an absent `document` counts as visible. */
function isThreadVisible(): boolean {
  return typeof document === 'undefined' || document.visibilityState === 'visible'
}

/* Read receipts and the badge are best-effort follow-up work. A transient
   UPDATE/count failure must never abort chat setup or produce an unhandled
   rejection that can terminate a uni-app event callback. Under another page
   no receipt is written; it is owed, and onPageShow writes it once this page
   is in front. A hidden tab owes nothing here: onVisible asks again. */
let receiptOwed = false
function refreshReadState(convId: string, userId: string) {
  const epoch = threadEpoch
  const stillVisible = () => {
    if (!mounted || epoch !== threadEpoch || conversationId.value !== convId || !isThreadVisible()) return false
    if (threadPageInFront()) return true
    receiptOwed = true
    return false
  }
  if (!stillVisible()) return
  receiptOwed = false
  void markAsRead(convId, userId, stillVisible)
    .catch((error) => {
      reportBackgroundFailure('chat.markAsRead', error)
    })
    // Count after the UPDATE settles so a fast count query cannot re-read the
    // just-opened conversation as unread. A failed receipt is still non-fatal.
    .then(() => refreshUnreadCount())
    .catch((error) => {
      reportBackgroundFailure('chat.refreshUnreadCount', error)
    })
}

/* A chat page stays mounted under the pages opened from it, and one of them
   can be another chat that holds the shared timeline. The page this thread
   mounted on is known from onMounted; until then it counts as in front. */
let threadPage: unknown = null
function threadPageInFront(): boolean {
  if (!threadPage) return true
  const pages = getCurrentPages()
  return pages[pages.length - 1] === threadPage
}

function createOptimisticMessage(
  convId: string,
  senderId: string,
  content: string,
  type: import('../types').MessageType = 'text',
  id = createClientMessageId(),
): string {
  // This is both the optimistic key and the eventual database primary key.
  // Reusing it across retries makes a response-lost send idempotent.
  const tempId = id
  // An upload can finish after this view leaves. The account-scoped outbox,
  // rather than the mounted view, owns the pending send and any later retry.
  addPendingMessage({
    id: tempId,
    conversation_id: convId,
    sender_id: senderId,
    content,
    message_type: type,
    is_read: false,
    created_at: new Date().toISOString(),
    _pending: true,
  })
  nextTick(() => {
    if (mounted && conversationId.value === convId) scrollToBottom()
  })
  return tempId
}

function reconcileSentMessage(sent: Message, tempId?: string) {
  const realIndex = messages.value.findIndex(
    m => m.id === sent.id && m.conversation_id === sent.conversation_id,
  )
  const tempIndex = tempId
    ? messages.value.findIndex(m => m.id === tempId && m.conversation_id === sent.conversation_id)
    : -1
  const canAppend = mounted && conversationId.value === sent.conversation_id && threadPageInFront()

  // A successful insert may resolve just after the thread unmounts. Replace a
  // surviving optimistic bubble even then; otherwise reopening the same
  // module-scoped timeline shows both the server row and an undeletable ghost.
  // Never append into an inactive/different conversation when no local row
  // remains — that would leak the old thread into the current singleton.
  // A thread under another page may lie under a chat that holds it now.
  if (realIndex < 0 && tempIndex < 0 && !canAppend) return

  if (realIndex >= 0 && tempIndex === realIndex) {
    // Client-allocated ids deliberately make the optimistic and authoritative
    // row the same identity. Replace once; do not remove the just-reconciled
    // row as a leftover temp bubble.
    messages.value.splice(realIndex, 1, { ...messages.value[realIndex], ...sent, _pending: false, _failed: false })
  } else if (realIndex >= 0) {
    messages.value.splice(realIndex, 1, { ...messages.value[realIndex], ...sent, _pending: false, _failed: false })
    const leftoverTemp = tempId ? messages.value.findIndex(m => m.id === tempId) : -1
    if (leftoverTemp >= 0) messages.value.splice(leftoverTemp, 1)
  } else if (tempIndex >= 0) {
    messages.value.splice(tempIndex, 1, sent)
  } else if (canAppend) {
    messages.value.push(sent)
  }

  messages.value.sort(compareMessagesChronologically)
}

function failOptimisticMessage(tempId: string, error: unknown, preserveRejected = false) {
  const idx = messages.value.findIndex(m => m.id === tempId)
  if (idx < 0) return
  if (!messages.value[idx]._pending && !messages.value[idx]._failed) return
  const reason = String((error as any)?.message || '')
  const refused = !!parseSuspensionRefusal(error)
  const permanent = refused || reason.startsWith('moderation_block') || reason === 'duplicate_message' || reason === 'message_too_long'
  if (permanent && !preserveRejected) {
    discardPendingMessage(tempId)
    messages.value.splice(idx, 1)
  } else {
    messages.value[idx]._pending = false
    messages.value[idx]._failed = true
    // Kept for copying/discarding only; never offered for retry.
    if (refused) messages.value[idx]._refused = true
  }
}

const messageEls = ref<unknown[]>([])
useDomKeydown(messageEls, event => {
  const row = messages.value.find(row => row.id === (event.currentTarget as HTMLElement).dataset.id)
  if (row) onMessageKeydown(event, row)
})

function onMessageKeydown(event: KeyboardEvent, msg: Message) {
  if (event.currentTarget !== event.target) return
  const openActions = event.key === 'Enter'
    || event.key === ' '
    || event.key === 'Spacebar'
    || event.key === 'ContextMenu'
    || (event.key === 'F10' && event.shiftKey)
  if (!openActions) return
  event.preventDefault()
  event.stopPropagation()
  onMsgLongPress(msg)
}

/* Shared local-echo path for quick replies and stickers.
   Every send paints before the database round-trip, then reconciles by the
   authoritative row id. A realtime echo racing the insert response is folded
   into the same row by reconcileSentMessage. */
async function sendWithLocalEcho(
  convId: string,
  senderId: string,
  content: string,
): Promise<Message> {
  const tempId = createOptimisticMessage(convId, senderId, content)
  let messageCommitted = false
  try {
    const sent = await sendMessage(convId, senderId, content, 'text', { messageId: tempId })
    messageCommitted = true
    if (currentUser.value?.id !== senderId) {
      throw mutationOutcomeError(new Error('Account changed after message send'), 'committed')
    }
    reconcileSentMessage(sent, tempId)
    refreshReadState(convId, senderId)
    nextTick(() => scrollToBottom())
    return sent
  } catch (error) {
    if (messageCommitted) {
      // UI reconciliation failed after the authoritative insert returned.
      throw mutationOutcomeError(error, 'committed')
    }
    failOptimisticMessage(tempId, error)
    throw error
  }
}

function applyIncomingMessage(expectedConversationId: string, newMsg: Message) {
  if (
    !mounted ||
    conversationId.value !== expectedConversationId ||
    newMsg.conversation_id !== expectedConversationId
  ) return

  // Idempotent under reconnect replay and insert-response/realtime races.
  const existingIndex = messages.value.findIndex(m => m.id === newMsg.id)
  if (existingIndex >= 0) {
    // Realtime may beat the insert response. When the ids match, promote the
    // optimistic/failed bubble to the authoritative row instead of ignoring
    // it and leaving a permanent "failed" state.
    if (messages.value[existingIndex]._pending || messages.value[existingIndex]._failed) {
      messages.value.splice(existingIndex, 1, newMsg)
    }
    return
  }

  // If the insert response was lost, heal its optimistic row using the
  // sender/content/time tuple instead of leaving a duplicate retry bubble.
  if (currentUser.value && newMsg.sender_id === currentUser.value.id) {
    const echoTs = new Date(newMsg.created_at as any).getTime()
    const tempIndex = messages.value.findIndex(m =>
      (m._pending || m._failed) && m.content === newMsg.content &&
      m.message_type === newMsg.message_type &&
      Math.abs(new Date(m.created_at as any).getTime() - echoTs) < 120000)
    if (tempIndex >= 0) {
      messages.value.splice(tempIndex, 1, newMsg)
      return
    }
  }

  // Realtime rows do not carry the sender join. Hydrate from the already
  // loaded counterpart when available; the history reconciliation below will
  // also replace the row with its joined version.
  if (currentUser.value && newMsg.sender_id !== currentUser.value.id && !newMsg.sender) {
    const detail = conversationDetail.value
    const peer = detail && (detail.buyer_id === currentUser.value.id ? detail.seller : detail.buyer)
    if (peer) (newMsg as any).sender = { id: peer.id, nickname: peer.nickname, avatar_url: peer.avatar_url }
  }

  messages.value.push(newMsg)
  nextTick(() => scrollToBottom())
  // Realtime keeps delivering into a backgrounded tab. Marking on arrival told
  // the sender "read" for a message nobody had looked at; the visibilitychange
  // handler below and onPageShow flush the receipt when the thread comes back
  // on screen.
  if (currentUser.value && newMsg.sender_id !== currentUser.value.id && isThreadVisible()) {
    refreshReadState(expectedConversationId, currentUser.value.id)
  }
}

function applyMessageUpdate(expectedConversationId: string, updated: Message) {
  if (
    !mounted ||
    conversationId.value !== expectedConversationId ||
    updated.conversation_id !== expectedConversationId
  ) return
  const idx = messages.value.findIndex(m => m.id === updated.id)
  if (idx >= 0 && messages.value[idx].is_read !== updated.is_read) {
    messages.value[idx].is_read = updated.is_read
  }
}

async function initializeConversationAfterGate() {
  const options = { id: props.conversationId, prefill: props.prefill }
  const setupAccountToken = captureActiveAccountRequest()
  const setupThreadEpoch = threadEpoch

  // The component can remain mounted while auth restoration/account switching
  // invalidates work already in flight. Every subscription-ready reconciliation
  // must still belong to this exact mount, thread and account before it can
  // touch the module-singleton timeline.
  if (!setupAccountToken) {
    conversationUnavailable.value = true
    return
  }
  const isCurrentThreadSetup = () => (
    mounted &&
    setupThreadEpoch === threadEpoch &&
    conversationId.value === options.id &&
    currentUser.value?.id === setupAccountToken.userId &&
    isAccountRequestCurrent(setupAccountToken) &&
    !blockedByCurrentUser.value
  )

  if (options?.id) {
    conversationId.value = options.id
    closedByServer = false

    // Resolve the peer before opening any realtime/presence channel. This is
    // intentionally client-side as well as DB-backed: until the new migration
    // is deployed, a deep link to a user *we* blocked is still readable under
    // the historical policies. The local block snapshot therefore closes the
    // composer immediately without relying on a new server column or response.
    try {
      const detail = await fetchConversationDetail(options.id)
      if (!isCurrentThreadSetup()) return
      if (!detail || !currentUser.value) {
        conversationUnavailable.value = true
        return
      }

      conversationDetail.value = detail
      if (detail.item) itemInfo.value = detail.item
      const isBuyer = detail.buyer_id === currentUser.value.id
      convPinned.value = isBuyer ? !!detail.is_pinned_buyer : !!detail.is_pinned_seller
      convMuted.value = isBuyer ? !!detail.is_muted_buyer : !!detail.is_muted_seller

      if (otherUserId.value && isBlocked(otherUserId.value)) {
        blockedByCurrentUser.value = true
        conversationUnavailable.value = true
        return
      }

      // Restore only after the authoritative conversation and block checks.
      const draft = readChatDraft(setupAccountToken, options.id)
      inputText.value = draft?.text || ''
      replyToMsg.value = draft?.reply || null
      draftAccountToken = setupAccountToken
      conversationAccessReady.value = true
    } catch (error: any) {
      if (!isCurrentThreadSetup()) return
      // After the DB migration this is also the safe result when the other
      // participant blocked us. Keep the reason generic so block direction is
      // not disclosed; in every case the composer and subscriptions stay off.
      conversationUnavailable.value = true
      const terminalAccessFailure = error?.code === 'PGRST116' || error?.code === '42501'
      if (!terminalAccessFailure) {
        // Transport/schema failures are retryable. Reset the setup latch so
        // the existing generic Retry control can run the complete block gate
        // and detail lookup again instead of permanently locking the deep link.
        moderationAccessFailed.value = true
        conversationSetupStarted = false
        reportBackgroundFailure('chat.fetchConversationDetail', error)
      } else {
        closedByServer = true
        if (quietRefusal) return
      }
      uni.showToast({ title: t('chat.unavailableTitle'), icon: 'none' })
      return
    }

    /* Subscribe before taking any snapshots. The message reconciliation
       callback is an authoritative barrier after H5 SUBSCRIBED or after the mp
       message cursor is seeded, and repeats while a direct-poll tier owns the
       degraded transport so UPDATE-only state and failed snapshots converge.
       Offer/meetup ready callbacks are H5-only; their mp tiers are
       recurring full snapshots installed before the initial full snapshot, so
       overlap converges on a later tick without pretending there is a cursor
       handshake. Request/epoch guards make concurrent snapshots latest-wins. */
    const reconcileMessagesFromSubscription = () => {
      if (!isCurrentThreadSetup()) return
      const previousLastId = messages.value[messages.value.length - 1]?.id
      return fetchMessages(options.id).then((reconciled) => {
        if (!reconciled && isCurrentThreadSetup()) {
          throw new Error('message_reconcile_failed')
        }
        if (!isCurrentThreadSetup()) return
        // Quiet reconciliation also runs while the socket looks healthy.
        // An unchanged snapshot/read receipt must not pull readers to the end.
        if (messages.value[messages.value.length - 1]?.id !== previousLastId) nextTick(() => scrollToBottom())
        if (isThreadVisible() && messages.value.some(message => (
          message.sender_id !== setupAccountToken.userId && !message.is_read
        ))) refreshReadState(options.id, setupAccountToken.userId)
      })
    }
    unsubscribe = subscribeToMessages(
      options.id,
      (newMsg) => applyIncomingMessage(options.id!, newMsg),
      (updated) => applyMessageUpdate(options.id!, updated),
      reconcileMessagesFromSubscription,
      reconcileMessagesFromSubscription,
    )

    const reconcileOffersFromSubscription = () => {
      if (!isCurrentThreadSetup()) return
      const before = JSON.stringify(offers.value)
      return fetchOffers(options.id).then(() => {
        if (!isCurrentThreadSetup()) return
        if (JSON.stringify(offers.value) !== before) nextTick(() => scrollToBottom())
      })
    }
    const refreshOffersFromChange = () => reconcileOffersFromSubscription()
    offersUnsub = subscribeToOffers(
      options.id,
      refreshOffersFromChange,
      reconcileOffersFromSubscription,
    )

    const reconcileMeetupsFromSubscription = () => {
      if (!isCurrentThreadSetup()) return
      const before = JSON.stringify(meetups.value)
      return fetchMeetups(options.id).then(() => {
        if (!isCurrentThreadSetup()) return
        if (JSON.stringify(meetups.value) !== before) nextTick(() => scrollToBottom())
      })
    }
    const refreshMeetupsFromChange = () => reconcileMeetupsFromSubscription()
    meetupsUnsub = subscribeToMeetups(
      options.id,
      refreshMeetupsFromChange,
      reconcileMeetupsFromSubscription,
    )

    // #ifdef H5
    // Install before awaited snapshots. The transcript can already be usable
    // while offers/meetups are pending; returning then must still reconcile.
    onVisible = () => {
      if (
        !isCurrentThreadSetup() ||
        typeof document === 'undefined' ||
        document.visibilityState !== 'visible' ||
        !options.id
      ) return
      // Under another page, the timeline is the front page's, and
      // refreshReadState waits until this page is in front again.
      if (threadPageInFront()) fetchMessages(options.id).then(() => {
        if (isCurrentThreadSetup()) nextTick(() => scrollToBottom())
      }).catch(() => {})
      fetchOffers(options.id).catch(() => {})
      fetchMeetups(options.id).catch(() => {})
      void refreshItemSnapshot(options.id)
      if (currentUser.value) refreshReadState(options.id, currentUser.value.id)
    }
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', onVisible)
    // #endif

    // A failed history fetch must not abort the rest of setup; the live feed
    // remains active and foreground reconciliation can retry later.
    try {
      await fetchMessages(options.id)
    } catch {
      if (isCurrentThreadSetup()) uni.showToast({ title: t('error.loadFailed'), icon: 'none' })
    }
    try { await fetchOffers(options.id) } catch { /* offers are additive — never block the chat */ }
    try { await fetchMeetups(options.id) } catch { /* meetups are additive — never block the chat */ }
    if (!isCurrentThreadSetup()) return
    scrollToBottom()
    // The back-catalogue has painted by now, so anything appended from here is
    // genuinely new and worth announcing.
    nextTick(() => { if (isCurrentThreadSetup()) transcriptLive.value = true })

    if (currentUser.value && isThreadVisible()) refreshReadState(options.id, currentUser.value.id)

    if (options.prefill && messages.value.length === 0 && !inputText.value && !replyToMsg.value) {
      try { inputText.value = decodeURIComponent(options.prefill as string) } catch { inputText.value = options.prefill as string }
    }

    // Torn down during the awaits above? The early subscription was already
    // removed by unmount or blocking; do not wire the remaining listeners.
    if (!isCurrentThreadSetup()) return

    // Presence + typing share one conversation-scoped private channel. Only
    // this resolved counterpart UUID is accepted from Presence/Broadcast.
    typingApi = subscribeConversationPresence(options.id, otherUserId.value, () => {
      if (!isCurrentThreadSetup()) return
      peerTyping.value = true
      if (typingClear) clearTimeout(typingClear)
      typingClear = setTimeout(() => {
        if (isCurrentThreadSetup()) peerTyping.value = false
      }, 3000)
    }, (online) => {
      if (isCurrentThreadSetup()) peerOnline.value = online
    })

  }
}

/*
 * The item is snapshotted once, when the thread opens (the detail fetch above).
 * Offers and meetups each have realtime plus a poll behind them; the item has
 * neither. So a listing sold or withdrawn from another screen left this thread
 * showing a live price, a Make-offer button and live meetup buttons for as long
 * as the thread stayed open — and every tap failed against the boundary trigger
 * that already knew. The template has the right closed state; it just never
 * learned. Refreshed on foreground, and immediately when a mutation is refused
 * for exactly this reason, so the buttons go away instead of failing twice.
 * An answer counts unless one asked for later is shown by now.
 */
let itemReads = 0
let itemReadShown = 0
async function refreshItemSnapshot(targetId: string): Promise<void> {
  const epoch = threadEpoch
  const read = ++itemReads
  try {
    const detail = await fetchConversationDetail(targetId)
    if (!isThreadEpochCurrent(epoch) || conversationId.value !== targetId || read < itemReadShown) return
    // No answer at all is not news; keep the card we already had.
    if (!detail) return
    itemReadShown = read
    // An answer carrying no item means the listing is gone. Since
    // 20260903013000 a seller can delete a listing that has conversations, and
    // conversations.item_id cascades to NULL — so this is the common shape now,
    // not an edge case. The old `if (detail.item)` skipped it and left the
    // pre-delete row in place, still saying 'active', with Make offer and
    // Propose meetup live over a listing that no longer exists.
    itemInfo.value = detail.item ?? null
  } catch {
    /* Best effort. A stale card is what we already had. */
  }
}

function itemClosedUnderneath(err: any): boolean {
  const message = String(err?.message || err || '')
  return message.includes('item_unavailable_for_offer')
    || message.includes('item_unavailable_for_meetup')
}

async function openConversationBehindModerationGate() {
  if (!mounted || conversationSetupStarted) return
  const gateEpoch = threadEpoch
  // Claim this epoch's setup before the first await. Cold-start auth recovery
  // can resume both onMounted and the account-transition reinitializer against
  // the same block-load flight; without this synchronous latch both continuations
  // install their own realtime owners and the later assignments orphan the first.
  conversationSetupStarted = true

  // A missing block snapshot is a security prerequisite failure, not an empty
  // block list. Hide every composer/action while the check is pending and keep
  // the generic unavailable state until an explicit retry succeeds.
  moderationAccessFailed.value = false
  conversationUnavailable.value = false
  conversationAccessReady.value = false
  let blockLoadResult
  try {
    blockLoadResult = await ensureBlocksLoaded()
  } catch (error) {
    if (!mounted || gateEpoch !== threadEpoch) return
    // The normal moderation path returns a typed failure, but an unexpected
    // synchronous/async exception must still reopen the explicit Retry path.
    // Otherwise this pre-await latch would leave the thread loading forever.
    conversationSetupStarted = false
    moderationAccessFailed.value = true
    conversationUnavailable.value = true
    reportBackgroundFailure('chat.loadBlockedIds', error)
    return
  }
  if (!mounted || gateEpoch !== threadEpoch) return

  if (!blockLoadResult.ok) {
    // Only the owner of the still-current epoch may reopen the explicit Retry
    // path. An older account's continuation must never unlock a newer setup.
    conversationSetupStarted = false
    moderationAccessFailed.value = true
    conversationUnavailable.value = true
    if (blockLoadResult.reason === 'load_failed' && blockLoadResult.error) {
      reportBackgroundFailure('chat.loadBlockedIds', blockLoadResult.error)
    }
    return
  }

  try {
    await initializeConversationAfterGate()
  } catch (error) {
    if (!mounted || gateEpoch !== threadEpoch) return
    teardownThreadSubscriptions()
    conversationSetupStarted = false
    moderationAccessFailed.value = true
    conversationUnavailable.value = true
    reportBackgroundFailure('chat.initializeConversation', error)
  }
}

async function retryConversationAccess() {
  // Preserve the deep-link auth contract on retry too: never turn a temporary
  // anonymous/auth-initializing state into an access error or an open composer.
  await awaitAuthReady()
  if (!mounted) return
  if (!requireAuth()) return
  await openConversationBehindModerationGate()
}

onMounted(async () => {
  const pages = getCurrentPages()
  threadPage = pages[pages.length - 1] ?? null
  // A deep link / hard refresh can mount the thread before App.onLaunch has
  // finished restoring the Supabase session. `requireAuth()` deliberately
  // does not redirect while auth is initializing, so wait for the
  // authoritative session state before attempting the block gate.
  await awaitAuthReady()
  if (!mounted) return
  if (!requireAuth()) return
  await openConversationBehindModerationGate()
})

/*
 * The inbox subscription is session-wide, so it cannot tell on its own whether
 * a message belongs to the thread being read. Report that here: this component
 * is what renders a thread on the phone page and in the desktop two-pane
 * layout, and conversationId is already cleared and reassigned as the pane
 * switches between conversations.
 */
const threadIdentity = {}
function reportOpenConversation(id: string | null) {
  reportingThread = threadIdentity
  setOpenConversation(id)
}
watch(conversationId, id => reportOpenConversation(id || null), { immediate: true })

/*
 * Opening another chat from a page on top of this one (the header's profile,
 * then Message) hands that chat the shared timeline and the open-conversation
 * report. Back on screen, this thread reports its conversation again, takes
 * the timeline back with the rows it showed and reads its history again. The
 * composer, the quote and the scroll position stay as they were; when the read
 * ends on another row than the last one shown, the list goes to the newest as
 * for an arriving message. When the page above was no chat, the timeline is
 * still this thread's and the live thread kept it current: the same steps run
 * at once, and what arrived meanwhile is read now. A chat closed because the
 * reader blocked the other person opens again once that block is lifted, and
 * so is one the server refused before a lifted block was stored. A hidden
 * browser tab hides and shows the page too: nothing is torn down for that.
 */
let shownBeforeHide: { rows: Message[]; scrollTop: number } | null = null

function onPageHide() {
  const id = conversationId.value
  if (!mounted || !id) return
  let scrollTop = 0
  // #ifdef H5
  scrollTop = resolveHtmlElement(messageListEl.value)
    ?.querySelector('.uni-scroll-view-content')?.parentElement?.scrollTop ?? 0
  // #endif
  shownBeforeHide = { rows: messages.value.filter(m => m.conversation_id === id), scrollTop }
}

function onPageShow() {
  const id = conversationId.value
  const shown = shownBeforeHide
  shownBeforeHide = null
  if (!mounted || !id) return
  reportOpenConversation(id)
  if (reopenIfUnblocked()) return
  if (reopenOwed) {
    retryClosedByServer()
    return
  }
  if (!conversationAccessReady.value || conversationUnavailable.value) return
  // The page on top may have been this listing's, where it was sold or its sale taken back.
  void refreshItemSnapshot(id)
  const epoch = threadEpoch
  const stillShown = () => isThreadEpochCurrent(epoch) && conversationId.value === id
  const lastShownId = shown?.rows[shown.rows.length - 1]?.id
  const catchUp = () => {
    const userId = currentUser.value?.id
    if (!stillShown() || !userId) return
    if (messages.value[messages.value.length - 1]?.id !== lastShownId) nextTick(() => scrollToBottom())
    if (isThreadVisible() && (receiptOwed || messages.value.some(m => m.sender_id !== userId && !m.is_read))) {
      refreshReadState(id, userId)
    }
  }
  if (!resumeMessagesConversation(id, shown?.rows ?? [])) {
    catchUp()
    return
  }
  // #ifdef H5
  // The page is put back into the document after this hook.
  if (shown) nextTick(() => {
    const scroller = resolveHtmlElement(messageListEl.value)
      ?.querySelector('.uni-scroll-view-content')?.parentElement
    if (scroller && stillShown()) scroller.scrollTop = shown.scrollTop
  })
  // #endif
  fetchMessages(id).then(catchUp).catch(() => {
    if (stillShown()) uni.showToast({ title: t('error.loadFailed'), icon: 'none' })
  })
}

defineExpose({ onPageShow, onPageHide })

// The open-conversation report is cleared inside, after `mounted = false`:
// clearing that flag first is the teardown invariant
// product-journey-state-boundary pins, and nothing here depends on the order.
onUnmounted(() => {
  mounted = false
  reportLoading.cancel()
  if (reportingThread === threadIdentity) {
    reportingThread = null
    setOpenConversation(null)
  }
  stopAccountTransitionListener()
  stopProposalSentListener()
  teardownThreadSubscriptions()
  resetOffers()
  resetMeetups()
})

function goBack() {
  navigateBackOr(() => uni.switchTab({ url: '/pages/messages/index' }))
}

function goToProfile() {
  if (canOpenProfile.value) uni.navigateTo({ url: `/pages/seller/index?id=${otherUserId.value}` })
}

function goToItem() {
  if (itemInfo.value) {
    uni.navigateTo({ url: `/pages/detail/index?id=${itemInfo.value.id}` })
  }
}

async function sendQuickReply(text: string) {
  if (!currentUser.value || !conversationId.value || stopIfRestricted()) return
  const actionEpoch = threadEpoch
  const convId = conversationId.value
  const senderId = currentUser.value.id
  try {
    await sendWithLocalEcho(convId, senderId, text)
  } catch (error: any) {
    if (!isThreadEpochCurrent(actionEpoch)) return
    uni.showToast({
      title: friendlyErrorMessage(error, lang.value as 'en' | 'zh'),
      icon: 'none',
      duration: 2500,
    })
  }
}

const sending = ref(false)

/*
 * Tapping the message area dismisses the emoji panel (N#5). A scroll
 * gesture fires touchmove, not click, so scrolling the history won't
 * close it; only a discrete tap does. The panel is a sibling of this
 * scroll-view, so picking emojis (which keeps the panel open by design)
 * does not bubble here. No-op when already closed.
 */
function onMessageAreaTap() {
  if (emojiOpen.value) emojiOpen.value = false
}

function toggleEmoji() {
  emojiOpen.value = !emojiOpen.value
  if (emojiOpen.value) {
    /* Releasing the focus binding before hiding the keyboard prevents
       the next render from re-engaging :focus="true" and bouncing the
       keyboard right back up. */
    inputFocused.value = false
    try { uni.hideKeyboard?.() } catch {}
  }
}

function onPickEmoji(emoji: string) {
  /*
   * Insert the emoji into the input value instead of sending it as its
   * own message. The previous behaviour was to fire sendMessage(emoji)
   * directly, which surprised users — they expected to compose a
   * sentence with emoji embedded, not blast a one-glyph message every
   * time they tapped the panel.
   *
   * We try cursor-aware insertion on H5 (where the underlying <input>
   * exposes selectionStart). If that's not available — mp targets, or
   * the input hasn't been focused yet — fall back to appending to the
   * end of inputText. The user can always backspace and reposition;
   * the contract is "emoji enters the field, never escapes as a
   * standalone message".
   *
   * Keep the panel open so the user can tap several in a row. Closing
   * it would force them to re-toggle for the second emoji.
   */
  // #ifdef H5
  try {
    const root = (chatInputRef.value as any)?.$el as HTMLElement | undefined
    const native = root?.querySelector?.('textarea, input') as HTMLTextAreaElement | HTMLInputElement | null
    if (native && typeof native.selectionStart === 'number') {
      const before = inputText.value.slice(0, native.selectionStart)
      const after = inputText.value.slice(native.selectionEnd ?? native.selectionStart)
      const next = `${before}${emoji}${after}`
      inputText.value = next
      nextTick(() => {
        try {
          native.focus()
          const pos = before.length + emoji.length
          native.setSelectionRange(pos, pos)
        } catch { /* fallback: cursor stays where it lands */ }
      })
      return
    }
  } catch { /* fall through to append */ }
  // #endif
  inputText.value = `${inputText.value}${emoji}`
}

function stickerOf(msg: any): StickerName | null {
  if (msg.message_type && msg.message_type !== 'text') return null
  return parseStickerToken(msg.content || '')
}

function replyPreview(msg: any): string {
  if (msg.message_type === 'image' || msg.message_type === 'video') {
    return `[${t(msg.message_type === 'image' ? 'chat.photo' : 'chat.video')}]`
  }
  if (stickerOf(msg)) return `[${t('chat.sticker')}]`
  return msg.content || ''
}

/* Stickers send immediately on tap (panel stays open) — unlike unicode
   emoji, which insert into the input via onPickEmoji above. */
async function onPickSticker(name: StickerName) {
  if (!currentUser.value || !conversationId.value || sending.value || stopIfRestricted()) return
  const actionEpoch = threadEpoch
  const convId = conversationId.value
  const senderId = currentUser.value.id
  sending.value = true
  try {
    await sendWithLocalEcho(convId, senderId, stickerToken(name))
  } catch (error: any) {
    if (!isThreadEpochCurrent(actionEpoch)) return
    uni.showToast({
      title: friendlyErrorMessage(error, lang.value as 'en' | 'zh'),
      icon: 'none',
      duration: 2500,
    })
  } finally {
    if (actionEpoch === threadEpoch) sending.value = false
  }
}

const emojiSuggestions = computed(() => suggestEmoji(inputText.value))

function applySuggestion(emoji: string) {
  inputText.value = `${inputText.value}${emoji}`
}

const { upload: uploadChatMedia } = useChatMedia()
// #ifdef MP-WEIXIN
const miniChatVideosEnabled = import.meta.env.VITE_WECHAT_CHAT_VIDEOS_ENABLED === 'true'
const miniChatPhotosEnabled = import.meta.env.VITE_WECHAT_CHAT_PHOTOS_ENABLED === 'true'
// #endif
async function chooseChatMedia(type: 'image'|'video') {
  if (sending.value || !conversationAccessReady.value || conversationUnavailable.value || stopIfRestricted()) return
  const token=captureActiveAccountRequest(), epoch=threadEpoch, convId=conversationId.value
  if (!token || !convId) return
  sending.value=true
  try {
    const file=await new Promise<string>((resolve,reject)=>{
      if(type==='image')uni.chooseImage({count:1,sourceType:['album','camera'],success:r=>resolve(r.tempFilePaths[0]),fail:reject})
      else uni.chooseVideo({sourceType:['album','camera'],compressed:true,maxDuration:60,success:r=>resolve(r.tempFilePath),fail:reject})
    })
    if(!isThreadEpochCurrent(epoch)||!isAccountRequestCurrent(token))return
    const id=createClientMessageId()
    const path=await uploadChatMedia(file,type,convId,id,token)
    if(!isAccountRequestCurrent(token))return
    createOptimisticMessage(convId,token.userId!,path,type,id)
    try {
      const sent=await sendMessage(convId,token.userId!,path,type,{messageId:id,accountToken:token})
      if(isThreadEpochCurrent(epoch)) {reconcileSentMessage(sent,id);nextTick(()=>scrollToBottom())}
    } catch(error) {
      // sendMessage retains a failed send in the session outbox even when
      // another view owns the shared timeline now.
      if(isThreadEpochCurrent(epoch)&&isAccountRequestCurrent(token))failOptimisticMessage(id,error)
      throw error
    }
  } catch(error:any) {
    if(!isThreadEpochCurrent(epoch)||!isAccountRequestCurrent(token))return
    if(String(error?.errMsg||'').includes('cancel'))return
    const reason = String(error?.message || '')
    const title = parseSuspensionRefusal(error) ? friendlyErrorMessage(error, lang.value as 'en' | 'zh')
      : reason.includes('too_large') ? t('chat.mediaTooLarge')
      : reason.includes('chat_video_review') ? t('chat.videoReviewUnavailable')
      : reason.includes('wechat_media') ? t('chat.mediaReviewUnavailable')
      : reason.includes('invalid_file') ? t('chat.mediaInvalidFile')
      : t('chat.mediaSendFailed')
    uni.showToast({title,icon:'none',duration:3000})
  } finally {if(epoch===threadEpoch)sending.value=false}
}

async function retrySend(msg: any) {
  if (!currentUser.value || !conversationId.value) return
  if (!['text','image','video'].includes(msg?.message_type)) return
  const actionEpoch = threadEpoch
  const convId = conversationId.value
  const senderId = currentUser.value.id
  const text = msg?.content
  if (!text) return
  const idx = messages.value.findIndex(m => m.id === msg.id)
  if (idx < 0 || messages.value[idx]._pending || !messages.value[idx]._failed || messages.value[idx]._refused) return
  if (stopIfRestricted()) {
    messages.value[idx]._refused = true
    return
  }
  // Flip the existing bubble back to _pending IN PLACE — never remove it before
  // the resend resolves, or a second failure would lose the message entirely
  // (no copy in the composer either, since the content carries the reply quote).
  messages.value[idx]._failed = false
  messages.value[idx]._pending = true
  try {
    const sent = await sendMessage(convId, senderId, text, msg.message_type, {
      messageId: msg.id,
      isRetry: true,
    })
    if (!isThreadEpochCurrent(actionEpoch)) return
    reconcileSentMessage(sent, msg.id)
    refreshReadState(convId, senderId)
    nextTick(() => scrollToBottom())
  } catch (err: any) {
    if (!isThreadEpochCurrent(actionEpoch)) return
    const i = messages.value.findIndex(m => m.id === msg.id)
    if (i >= 0 && (messages.value[i]._pending || messages.value[i]._failed)) {
      messages.value[i]._pending = false; messages.value[i]._failed = true
      if (parseSuspensionRefusal(err)) messages.value[i]._refused = true
    }
    uni.showToast({
      title: friendlyErrorMessage(err, lang.value as 'en' | 'zh'),
      icon: 'none',
      duration: 2500,
    })
  }
}

/*
 * H5 physical keyboards (including tablets): Enter sends; modified Enter
 * retains the browser's editing behaviour. This receives the native event
 * directly, preserving modifier and composition flags lost by uni wrappers.
 */
function onComposerKeydown(e: KeyboardEvent) {
  if (!e) return
  // Let the IME consume the Enter that confirms a candidate — Chinese/JP/KR
  // users press Enter to pick a pinyin candidate, and the browser fires
  // keydown with isComposing (legacy keyCode 229) before compositionend.
  // Without this guard we'd preventDefault + send a half-composed message.
  if (e.isComposing || (e as any).keyCode === 229) return
  if (e.key !== 'Enter') return
  if (e.shiftKey || e.ctrlKey || e.metaKey) return
  if (typeof e.preventDefault === 'function') e.preventDefault()
  void onSend().catch((error) => {
    reportBackgroundFailure('chat.onSend', error)
  })
}

async function onSend() {
  const text = inputText.value.trim()
  if (!text || !currentUser.value || !conversationId.value) return
  if (sending.value) return
  // Keep the draft and skip the optimistic bubble when the send is refused.
  if (stopIfRestricted()) return
  const actionEpoch = threadEpoch

  let finalText = text
  if (replyToMsg.value) {
    const quoted = replyPreview(replyToMsg.value).slice(0, 80)
    finalText = `> ${quoted}\n${text}`
  }

  const convId = conversationId.value
  const me = currentUser.value.id
  setComposerText('')
  const wasReplying = replyToMsg.value
  replyToMsg.value = null
  sending.value = true

  /*
   * Optimistic render — drop the message into the thread IMMEDIATELY as a
   * _pending bubble, before any await. Local + remote (OpenAI) moderation +
   * the insert round-trip can take ~1s, and waiting on all of it before
   * showing anything is exactly what made sending feel laggy. We reconcile
   * the temp row with the real one on success, flip it to _failed (tap to
   * retry) on a transient error, or drop it + hand the text back on a content
   * rejection. The realtime echo dedupes by real id, so no double render.
   */
  const tempId = createOptimisticMessage(convId, me, finalText)

  /*
   * SYNCHRONOUS H5 focus — must happen BEFORE `await sendMessage`,
   * still inside the click event's user-gesture stack. iOS Safari
   * silently ignores focus() called from a nextTick / setTimeout /
   * post-await microtask; once we yield the event loop, the gesture
   * is released and the keyboard dismisses for good.
   *
   * Two prior attempts at this issue both put the focus call inside
   * a nextTick AFTER the await — exactly the broken pattern:
   *   · a395107 — direct native.focus() inside post-await nextTick
   *   · 5c8623c — :focus binding toggled inside post-await nextTick
   * Both passed code review and desktop Chrome (looser gesture rules)
   * and both failed real-device acceptance on iOS Safari.
   *
   * The native.focus() call is now placed synchronously, before any
   * await, so it runs while the click handler is still on the user-
   * gesture stack. The :focus binding toggle stays after the await
   * for mp-weixin only, where the documented uni-app pattern works
   * because mp targets don't enforce iOS Safari's gesture model.
   */
  // #ifdef H5
  try {
    const root = (chatInputRef.value as any)?.$el as HTMLElement | undefined
    const native = root?.querySelector?.('textarea, input') as HTMLTextAreaElement | HTMLInputElement | null
    native?.focus()
  } catch { /* fall through — :focus toggle below is the mp backup */ }
  // #endif

  try {
    const sent = await sendMessage(convId, me, finalText, 'text', { messageId: tempId })
    if (!isThreadEpochCurrent(actionEpoch)) return
    reconcileSentMessage(sent, tempId)
    refreshReadState(convId, me)
    nextTick(() => {
      scrollToBottom()
      /*
       * mp-weixin re-focus path. H5 already engaged via the synchronous
       * native.focus() above; this toggle is for the platforms that
       * don't have iOS Safari's gesture-window restriction. uni-app's
       * `:focus` prop is edge-triggered (false → true triggers focus,
       * level-true is a no-op), so toggle false → nextTick → true to
       * force the transition even if the previous send left it true.
       */
      // #ifndef H5
      inputFocused.value = false
      nextTick(() => { inputFocused.value = true })
      // #endif
    })
  } catch (error: any) {
    if (!isThreadEpochCurrent(actionEpoch)) return
    const reason = String(error?.message || '')
    // A restriction refusal is handled like a content rejection: the text goes
    // back to the composer (or stays as a terminal bubble beside a newer draft).
    const contentRejected = reason.startsWith('moderation_block') || reason === 'duplicate_message' || reason === 'message_too_long'
      || !!parseSuspensionRefusal(error)
    uni.showToast({
      title: friendlyErrorMessage(error, lang.value as 'en' | 'zh'),
      icon: 'none',
      duration: 2500,
    })
    if (contentRejected) {
      // The user can type while moderation is pending. Never replace that new
      // draft; retain the failed bubble so its text can still be copied.
      const hasNextDraft = !!inputText.value || !!replyToMsg.value
      failOptimisticMessage(tempId, error, hasNextDraft)
      if (!hasNextDraft) {
        setComposerText(text)
        replyToMsg.value = wasReplying
      }
    } else {
      // Transient/network failure — keep the bubble, flip it to retryable.
      failOptimisticMessage(tempId, error)
    }
  } finally {
    if (actionEpoch === threadEpoch) sending.value = false
  }
}


function onMoreActions() {
  const actionEpoch = threadEpoch
  uni.showActionSheet({
    itemList: [
      convMuted.value ? t('chat.unmute') : t('chat.mute'),
      convPinned.value ? t('msg.unpin') : t('msg.pin'),
      t('chat.blockUser'),
      t('detail.report'),
    ],
    success: (res) => {
      if (!isThreadEpochCurrent(actionEpoch)) return
      if (res.tapIndex === 0) toggleMute()
      else if (res.tapIndex === 1) togglePin()
      else if (res.tapIndex === 2) doBlock()
      else if (res.tapIndex === 3) doReport()
    },
  })
}

async function togglePin() {
  if (!conversationDetail.value || !currentUser.value) return
  const actionEpoch = threadEpoch
  const detail = conversationDetail.value
  const userId = currentUser.value.id
  try {
    await setConversationPinned(detail, userId, !convPinned.value)
    if (!isThreadEpochCurrent(actionEpoch)) return
    convPinned.value = !convPinned.value
    uni.showToast({ title: convPinned.value ? t('msg.pinned') : t('msg.unpin'), icon: 'success' })
  } catch (err: any) {
    if (!isThreadEpochCurrent(actionEpoch)) return
    uni.showToast({ title: friendlyErrorMessage(err, lang.value as 'en' | 'zh') || t('msg.actionFailed'), icon: 'none' })
  }
}

async function toggleMute() {
  if (!conversationDetail.value || !currentUser.value) return
  const actionEpoch = threadEpoch
  const detail = conversationDetail.value
  const userId = currentUser.value.id
  try {
    await setConversationMuted(detail, userId, !convMuted.value)
    if (!isThreadEpochCurrent(actionEpoch)) return
    convMuted.value = !convMuted.value
    uni.showToast({ title: convMuted.value ? t('msg.muted') : t('chat.unmute'), icon: 'success' })
    void refreshUnreadCount().catch((error) => {
      reportBackgroundFailure('chat.refreshUnreadCount', error)
    })
  } catch (err: any) {
    if (!isThreadEpochCurrent(actionEpoch)) return
    uni.showToast({ title: friendlyErrorMessage(err, lang.value as 'en' | 'zh') || t('msg.actionFailed'), icon: 'none' })
  }
}

function doBlock() {
  if (!otherUserId.value) return
  const actionEpoch = threadEpoch
  const targetUserId = otherUserId.value
  uni.showModal({
    title: t('block.confirm'),
    content: t('block.hint'),
    confirmColor: DIALOG_DANGER,
    success: async (r) => {
      if (!r.confirm || !isThreadEpochCurrent(actionEpoch)) return
      try {
        await blockUser(targetUserId)
        if (!mounted || actionEpoch !== threadEpoch) return
        showBlockedConversation()
        uni.showToast({ title: t('block.success'), icon: 'success' })
        setTimeout(() => {
          if (mounted && actionEpoch === threadEpoch) goBack()
        }, 800)
      } catch (err: any) {
        if (!mounted || actionEpoch !== threadEpoch) return
        uni.showToast({ title: friendlyErrorMessage(err, lang.value as 'en' | 'zh') || t('block.failed'), icon: 'none' })
      }
    },
  })
}

function doReport(targetType: 'user' | 'message' = 'user', targetId?: string) {
  const resolvedTargetId = targetId || (targetType === 'user' ? otherUserId.value : '')
  if (!resolvedTargetId) return
  const actionEpoch = threadEpoch
  const accountToken = captureActiveAccountRequest()
  const reasons = [
    t('report.reasonSpam'),
    t('report.reasonAbuse'),
    t('report.reasonMisleading'),
    t('report.reasonOther'),
  ]
  uni.showActionSheet({
    itemList: reasons,
    success: async (res) => {
      if (!isThreadEpochCurrent(actionEpoch)) return
      const reason = reasons[res.tapIndex]
      const note = await askReportNote(t)
      if (!isAccountRequestCurrent(accountToken)) return
      const loadingOwner = reportLoading.show(t('report.submitting') || t('login.wait'))
      try {
        await reportTarget(targetType, resolvedTargetId, reason, note)
        reportLoading.hide(loadingOwner)
        if (!isThreadEpochCurrent(actionEpoch)) return
        uni.showToast({ title: t('report.thanks'), icon: 'none', duration: 2500 })
      } catch (err: any) {
        reportLoading.hide(loadingOwner)
        if (!isThreadEpochCurrent(actionEpoch)) return
        uni.showToast({ title: friendlyErrorMessage(err, lang.value as 'en' | 'zh') || t('report.failed'), icon: 'none' })
      }
    },
  })
}

/*
 * Unified chat timeline: messages + offers merged and sorted by created_at,
 * so structured offers (migration 051) interleave with text in the right
 * place. Each entry is tagged so the template renders a bubble or an offer
 * card. Time dividers run over this merged list.
 */
type TimelineEntry =
  | { kind: 'msg'; key: string; created_at: string; msg: any }
  | { kind: 'offer'; key: string; created_at: string; offer: Offer }
  | { kind: 'meetup'; key: string; created_at: string; meetup: Meetup }

const timeline = computed<TimelineEntry[]>(() => {
  const out: TimelineEntry[] = []
  for (const m of messages.value) out.push({ kind: 'msg', key: 'm-' + m.id, created_at: m.created_at, msg: m })
  for (const o of offers.value) out.push({ kind: 'offer', key: 'o-' + o.id, created_at: o.created_at, offer: o })
  for (const mt of meetups.value) out.push({ kind: 'meetup', key: 'mt-' + mt.id, created_at: mt.created_at, meetup: mt })
  out.sort((a, b) => comparePostgresTimestamps(a.created_at, b.created_at))
  return out
})

/*
 * Messages are read a page at a time; offers and meetups are read for the
 * whole conversation. A card made before the oldest message loaded has none
 * of its conversation around it yet, so it waits for its page. The exception
 * is a card that still has something to do on it, because accepting,
 * declining, rescheduling and confirming a sale all happen on the card: those
 * lead the list under their own time divider. Once nothing earlier is left,
 * every card is drawn where it happened.
 */
function offerStillOpen(o: Offer): boolean {
  if (o.status === 'pending') return !offerExpired(o)
  return o.status === 'accepted' && itemAllowsTransaction.value
}
function meetupStillOpen(m: Meetup): boolean {
  if (m.status === 'pending') return !meetupExpired(m)
  return m.status === 'accepted' && new Date(m.meet_at).getTime() > Date.now()
}
const shownTimeline = computed<TimelineEntry[]>(() => {
  const oldestMessage = timeline.value.find(entry => entry.kind === 'msg')
  if (!hasEarlierMessages.value || !oldestMessage) return timeline.value
  return timeline.value.filter(entry => (
    comparePostgresTimestamps(entry.created_at, oldestMessage.created_at) >= 0
    || (entry.kind === 'offer' && offerStillOpen(entry.offer))
    || (entry.kind === 'meetup' && meetupStillOpen(entry.meetup))
  ))
})

function shouldShowTimeAt(idx: number): boolean {
  if (idx === 0) return true
  const curr = new Date(shownTimeline.value[idx].created_at).getTime()
  const prev = new Date(shownTimeline.value[idx - 1].created_at).getTime()
  return curr - prev > 5 * 60 * 1000
}

const earlierRowLabel = computed(() => (
  loadingEarlier.value ? t('msg.loading')
    : earlierFailed.value ? t('chat.earlierMessagesFailed')
      : t('chat.earlierMessages')
))

function afterPaint(callback: () => void) {
  // #ifdef H5
  requestAnimationFrame(() => requestAnimationFrame(callback))
  // #endif
  // #ifndef H5
  nextTick(callback)
  // #endif
}

/* Reads the page before the oldest message loaded: asked for by the row at
   the top of the list and by scrolling up to it. loadingEarlier stays set
   until that page has been drawn. The list does not animate while it is set,
   so a scroll to the end asked for meanwhile is already over when the page
   goes in. */
async function loadEarlierMessages() {
  if (loadingEarlier.value || !hasEarlierMessages.value || !conversationId.value) return
  const actionEpoch = threadEpoch
  loadingEarlier.value = true
  earlierFailed.value = false
  try {
    await fetchEarlierMessages(conversationId.value, (page) => {
      const shown = new Set(shownTimeline.value.map(entry => entry.key))
      for (const message of page) {
        const key = 'm-' + message.id
        if (!shown.has(key)) quietEarlierEntries.value.add(key)
      }
      for (const entry of timeline.value) {
        if (entry.kind !== 'msg' && !shown.has(entry.key)) quietEarlierEntries.value.add(entry.key)
      }
    })
  } catch {
    if (isThreadEpochCurrent(actionEpoch)) earlierFailed.value = true
  } finally {
    afterPaint(() => { if (actionEpoch === threadEpoch) loadingEarlier.value = false })
  }
}

/* An earlier page goes in above the message being read; that message stays
   where it is. H5 moves the scroll offset by exactly the height added above
   it, measured here before the rows are drawn and applied right after.
   Elsewhere there is no layout to measure, so the row that led the list is
   brought back to its top edge in the same update. */
watch(() => messages.value.find(message => !message._pending && !message._failed), (oldest, previous) => {
  if (!loadingEarlier.value) return
  if (!oldest || !previous || oldest.conversation_id !== previous.conversation_id) return
  if (compareMessagesChronologically(oldest, previous) >= 0) return
  // #ifdef H5
  const scroller = resolveHtmlElement(messageListEl.value)
    ?.querySelector('.uni-scroll-view-content')?.parentElement
  if (scroller) {
    const top = scroller.scrollTop
    const height = scroller.scrollHeight
    nextTick(() => { scroller.scrollTop = top + scroller.scrollHeight - height })
  }
  // #endif
  // #ifndef H5
  scrollTarget.value = 'm-' + previous.id
  // #endif
}, { flush: 'pre' })

// ---- Offer helpers ----
/* The listing price directly above these cards renders through formatPrice, so
   an offer formatted any other way disagrees with it in the same view: a
   $1,500 desk drew a $1500 offer, and a $40.50 offer printed as $40.5 — a
   price a student never typed. Zero is a real zero-dollar offer here rather
   than a free listing, so it says $0 instead of "Free". */
function fmtOfferPrice(p: number): string {
  return formatPrice(p, '$0')
}
function offerIncoming(o: Offer): boolean {
  return o.to_user === currentUser.value?.id
}
function offerExpired(o: Offer): boolean {
  return new Date(o.expires_at).getTime() <= Date.now()
}
function offerStatusLabel(o: Offer): string {
  if (o.status === 'pending' && offerExpired(o)) return t('chat.offerStatus.expired')
  return t('chat.offerStatus.' + o.status)
}

function confirmAcceptedOfferSale(offer: Offer) {
  if (!itemInfo.value || !currentUser.value || offer.status !== 'accepted') return
  const accountToken = captureActiveAccountRequest()
  if (!accountToken || accountToken.userId !== itemInfo.value.user_id) return
  const actionEpoch = threadEpoch
  const itemId = itemInfo.value.id
  const isCurrent = () => (
    isThreadEpochCurrent(actionEpoch)
    && isAccountRequestCurrent(accountToken)
    && itemInfo.value?.id === itemId
  )
  uni.showModal({
    title: t('profile.markSoldTitle'),
    content: t('profile.confirmDealWith')
      .replace('{name}', otherUserName.value || t('app.user'))
      .replace('{price}', fmtOfferPrice(offer.price)),
    confirmText: t('profile.markSoldConfirm'),
    success: async (res) => {
      if (!res.confirm || !isCurrent()) return
      try {
        await markItemSold(itemId, offer.id, { accountToken })
        if (!isCurrent()) return
        // A read that is out may not know of this sale; a new one knows that, and what became of the listing since.
        itemReadShown = ++itemReads
        if (itemInfo.value) itemInfo.value.status = 'sold'
        uni.showToast({ title: t('profile.markedSold'), icon: 'success' })
        void refreshItemSnapshot(conversationId.value)
        await refreshSentProposal(() => fetchOffers(conversationId.value), actionEpoch, 'offer', 'chat.doneRefreshPending')
      } catch (error: any) {
        if (!isCurrent()) return
        captureException(error, { tags: { source: 'chat.mark_item_sold' } })
        uni.showToast({
          title: friendlyErrorMessage(error, lang.value as 'en' | 'zh'),
          icon: 'none',
          duration: 2500,
        })
      }
    },
  })
}

// ---- Offer composer (new offer + counter share one bottom sheet) ----
let composerSheetReturnFocus: HTMLElement | null = null

function rememberComposerSheetFocus() {
  if (typeof document !== 'undefined' && document.activeElement instanceof HTMLElement) {
    composerSheetReturnFocus = document.activeElement
  }
}

function focusComposerSheetClose() {
  nextTick(() => {
    if (typeof document === 'undefined') return
    document.querySelector<HTMLElement>('.offer-sheet .os-close')?.focus()
  })
}

function restoreComposerSheetFocus() {
  const target = composerSheetReturnFocus
  composerSheetReturnFocus = null
  nextTick(() => target?.focus())
}

function onComposerSheetKeydown(event: KeyboardEvent, kind: 'offer' | 'meetup') {
  if (event.key === 'Escape') {
    event.preventDefault()
    if (kind === 'offer') closeOfferSheet()
    else closeMeetupSheet()
    return
  }
  if (event.key !== 'Tab' || typeof document === 'undefined') return
  const dialog = event.currentTarget as HTMLElement | null
  if (!dialog) return
  const focusable = Array.from(dialog.querySelectorAll<HTMLElement>(
    'input, textarea, [role="button"]:not([aria-disabled="true"]), [tabindex]:not([tabindex="-1"])',
  )).filter(element => !element.hasAttribute('disabled'))
  if (focusable.length === 0) return
  const first = focusable[0]
  const last = focusable[focusable.length - 1]
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault()
    last.focus()
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault()
    first.focus()
  }
}

// `blank`: the fields of this opening when nothing was kept for it.
const offerSheet = ref<{ open: boolean; mode: 'new' | 'counter'; targetId: string; error?: string; blank?: ProposalFields }>({ open: false, mode: 'new', targetId: '' })
const offerSheetEl = ref<unknown>(null)
useDomKeydown(offerSheetEl, event => onComposerSheetKeydown(event, 'offer'))
const offerPriceInput = ref('')
const offerNoteInput = ref('')
const offerSubmitting = ref(false)
const offerPendingSheet = shallowRef<object | null>(null)
const offerSheetBusy = computed(() => offerSubmitting.value && offerPendingSheet.value === offerSheet.value)
const quickAmounts = computed<number[]>(() => {
  const p = itemInfo.value?.price || 0
  if (!p || p <= 0) return []
  // De-dupe: on cheap items (e.g. $1 → [1,1,1], $3 → [3,2,2]) the three
  // rounded values collide, producing duplicate :key + redundant chips.
  return [...new Set([0.9, 0.8, 0.7].map(r => Math.max(1, Math.round(p * r))))]
})

function openOfferSheet() {
  if (stopIfRestricted()) return
  rememberComposerSheetFocus()
  const sheet = { open: true, mode: 'new' as const, targetId: '', blank: { price: '', note: '' } }
  restoreOfferFields(sheet)
  offerSheet.value = sheet
  focusComposerSheetClose()
}
function openCounter(o: Offer) {
  if (stopIfRestricted()) return
  rememberComposerSheetFocus()
  const sheet = { open: true, mode: 'counter' as const, targetId: o.id, blank: { price: '', note: '' } }
  restoreOfferFields(sheet)
  offerSheet.value = sheet
  focusComposerSheetClose()
}
function restoreOfferFields(sheet: { mode: string; targetId: string }) {
  const kept = readProposal(draftAccountToken, proposalId('offer', sheet))
  offerPriceInput.value = kept?.price ?? ''
  offerNoteInput.value = kept?.note ?? ''
}
function closeOfferSheet() {
  offerSheet.value.open = false
  restoreComposerSheetFocus()
}
async function submitOfferSheet() {
  const price = Number(offerPriceInput.value)
  if (!conversationId.value || !price || price <= 0 || offerSubmitting.value) return
  const actionEpoch = threadEpoch
  const actionConversationId = conversationId.value
  const actionSheet = offerSheet.value
  const sent = sentProposal('offer', actionSheet)
  actionSheet.error = ''
  offerPendingSheet.value = actionSheet
  offerSubmitting.value = true
  try {
    if (offerSheet.value.mode === 'counter' && offerSheet.value.targetId) {
      await respondToOffer(offerSheet.value.targetId, 'counter', price, offerNoteInput.value)
    } else {
      await makeOffer(conversationId.value, price, offerNoteInput.value)
    }
    rereadIfArchived(actionConversationId)
    forgetSentProposal(sent)
    if (!isThreadEpochCurrent(actionEpoch)) return
    // A closed/reopened composer owns a new draft, even in the same thread,
    // unless it still holds what was just sent (closed by forgetSentProposal).
    if (offerSheet.value === actionSheet && actionSheet.open) {
      closeOfferSheet()
    }
    await refreshSentProposal(() => fetchOffers(actionConversationId), actionEpoch, 'offer', 'chat.sentRefreshPending')
    if (isThreadEpochCurrent(actionEpoch) && offerSheet.value === actionSheet && !offerSheet.value.open && !meetupSheet.value.open) {
      nextTick(() => scrollToBottom())
    }
  } catch (err: any) {
    if (!isThreadEpochCurrent(actionEpoch)) return
    const identifier = String(err?.message || '')
    if (!identifier.startsWith('moderation_block:')
      && identifier !== 'offer_pending_limit' && identifier !== 'rate_limit_offers_hour') {
      captureException(err, { tags: { source: 'chat.offer' } })
    }
    if (itemClosedUnderneath(err)) void refreshItemSnapshot(actionConversationId)
    const message = friendlyErrorMessage(err, lang.value as 'en' | 'zh')
    if (offerSheet.value === actionSheet && actionSheet.open) actionSheet.error = message
    uni.showToast({ title: message, icon: 'none', duration: 2500 })
  } finally {
    if (actionEpoch === threadEpoch) offerSubmitting.value = false
  }
}
// The write has already succeeded. A failed follow-up read must not turn it
// into a failure or leave the submitted form available for a duplicate; the
// notice says what was done (sent, or an answer or a sale done).
async function refreshSentProposal(
  refresh: () => Promise<unknown>,
  actionEpoch: number,
  kind: 'offer' | 'meetup',
  words: 'chat.sentRefreshPending' | 'chat.doneRefreshPending',
) {
  try {
    await refresh()
  } catch (error) {
    if (!isThreadEpochCurrent(actionEpoch)) return
    captureException(error, { tags: { source: `chat.${kind}.refresh_after_send` } })
    uni.showToast({ title: t(words), icon: 'none', duration: 3500 })
  }
}
async function acceptOffer(o: Offer) { await respondOffer(o, 'accept') }
async function declineOffer(o: Offer) { await respondOffer(o, 'decline') }
async function respondOffer(o: Offer, action: 'accept' | 'decline') {
  if (!conversationId.value) return
  const actionEpoch = threadEpoch
  const actionConversationId = conversationId.value
  try {
    await respondToOffer(o.id, action)
    rereadIfArchived(actionConversationId)
    if (!isThreadEpochCurrent(actionEpoch)) return
    // Stored: the card shows the answer before, and without, the read.
    const row = offers.value.find(offer => offer.id === o.id)
    if (row) row.status = action === 'accept' ? 'accepted' : 'declined'
    await refreshSentProposal(() => fetchOffers(actionConversationId), actionEpoch, 'offer', 'chat.doneRefreshPending')
    if (!isThreadEpochCurrent(actionEpoch)) return
    nextTick(() => scrollToBottom())
  } catch (err: any) {
    if (!isThreadEpochCurrent(actionEpoch)) return
    captureException(err, { tags: { source: 'chat.offer' } })
    if (itemClosedUnderneath(err)) void refreshItemSnapshot(actionConversationId)
    uni.showToast({ title: friendlyErrorMessage(err, lang.value as 'en' | 'zh'), icon: 'none', duration: 2500 })
  }
}

// ---- Meetup helpers (structured scheduling, migration 052) ----
function pad2(n: number): string { return n < 10 ? '0' + n : String(n) }
function meetupIncoming(m: Meetup): boolean { return m.to_user === currentUser.value?.id }
function meetupExpired(m: Meetup): boolean { return new Date(m.expires_at).getTime() <= Date.now() }
/* A proposal can be answered until it expires, whatever time it names, but
   respond_to_meetup refuses to accept one whose time is more than two hours
   past (meetup_time_passed). Declining and rescheduling stay open, so only
   the accept button goes. */
function meetupTimePassed(m: Meetup): boolean { return new Date(m.meet_at).getTime() < Date.now() - 2 * 60 * 60 * 1000 }
function meetupStatusLabel(m: Meetup): string {
  if (m.status === 'pending' && meetupExpired(m)) return t('chat.meetupStatus.expired')
  return t('chat.meetupStatus.' + m.status)
}
function meetupSpotLabel(m: Meetup): string { return localizeLocation(m.spot, lang.value as 'en' | 'zh') }
/* Central, not the device. A meetup happens at a UIUC campus spot, and
   api/meetup-notify.js has always formatted the mail in America/Chicago — so
   reading the instant back through getHours() told a student whose phone was
   still on Asia/Shanghai a different hour than the email did. The CT suffix
   is there because the number is now about Champaign rather than about them.
   pad2 rather than toLocaleTimeString for the reason campusTime.ts explains:
   WeChat mp on iOS runs JSC without full Intl. */
function fmtMeetupWhen(iso: string): string {
  const p = campusPartsNoIntl(new Date(iso))
  return `${p.month}/${p.day} ${pad2(p.hour)}:${pad2(p.minute)} ${t('chat.centralTime')}`
}

// ---- Meetup composer (propose + reschedule share one bottom sheet) ----
const safeSpots = computed(() => CAMPUS_SPOTS.filter(s => s.safe))
// Also Central: from Asia/Shanghai the device's "today" is already tomorrow
// in Champaign for half the day, which put the picker's floor a day ahead.
const todayStr = computed(() => campusDateStringNoIntl(new Date()))
const maxDateStr = computed(() => campusDateStringNoIntl(new Date(Date.now() + 89 * 86400000)))
const meetupSheet = ref<{ open: boolean; mode: 'new' | 'reschedule' | 'reschedule-accepted'; targetId: string; blank?: ProposalFields }>({ open: false, mode: 'new', targetId: '' })
const meetupSheetEl = ref<unknown>(null)
useDomKeydown(meetupSheetEl, event => onComposerSheetKeydown(event, 'meetup'))

// #6c — only one live pending proposal per conversation (DB enforces it too).
const hasPendingMeetup = computed(() =>
  meetups.value.some((m) => m.status === 'pending' && new Date(m.expires_at).getTime() > Date.now()),
)
// An upcoming CONFIRMED meetup blocks a fresh proposal (mirrors the m085
// server guard): the way to change it is the reschedule affordance on the
// deal line, not a second proposal — otherwise both could end up accepted.
const hasConfirmedMeetup = computed(() =>
  meetups.value.some((m) => m.status === 'accepted' && new Date(m.meet_at).getTime() > Date.now()),
)
const itemAllowsTransaction = computed(() =>
  itemInfo.value?.status === 'active' || itemInfo.value?.status === 'reserved',
)
// The advice stands once, under the latest accepted offer in the timeline.
const lastAcceptedOfferId = computed(() => {
  for (let i = timeline.value.length - 1; i >= 0; i--) {
    const entry = timeline.value[i]
    if (entry.kind === 'offer' && entry.offer.status === 'accepted') return entry.offer.id
  }
  return ''
})
// Sublet and ride advice is for the one who pays (seesPaymentAdvice).
const dealAdvice = computed(() => {
  const item = itemInfo.value
  if (!item || !itemAllowsTransaction.value || !seesPaymentAdvice(item, currentUser.value?.id)) return ''
  return listingPaymentAdvice(item.category, t)
})
const meetupSpotInput = ref('')
const meetupDateInput = ref('')
const meetupTimeInput = ref('')
const meetupNoteInput = ref('')
const meetupSubmitting = ref(false)
const meetupPendingSheet = shallowRef<object | null>(null)
const meetupSheetBusy = computed(() => meetupSubmitting.value && meetupPendingSheet.value === meetupSheet.value)

function resetMeetupSheet() {
  meetupSpotInput.value = ''
  meetupDateInput.value = ''
  meetupTimeInput.value = ''
  meetupNoteInput.value = ''
}

/* An offer or a meeting that was not sent stays in its sheet (chatDrafts), by
   the sheet's id. Written while a sheet is open; nothing is kept once the
   fields are those of an opening with nothing kept. */
type ProposalKind = 'offer' | 'meetup'
interface SentProposal { kind: ProposalKind; token: AccountRequestToken | null; id: string; fields: ProposalFields }
function proposalId(kind: ProposalKind, sheet: { mode: string; targetId: string }): string {
  return sheet.mode === 'new' ? `${conversationId.value}:${kind}` : `${conversationId.value}:${sheet.mode}:${sheet.targetId}`
}
function proposalFields(kind: ProposalKind): ProposalFields {
  return kind === 'offer'
    ? { price: offerPriceInput.value, note: offerNoteInput.value }
    : { spot: meetupSpotInput.value, date: meetupDateInput.value, time: meetupTimeInput.value, note: meetupNoteInput.value }
}
function sameProposal(fields: ProposalFields, other: ProposalFields): boolean {
  return Object.keys(fields).every(key => fields[key] === other[key])
}
watch([offerPriceInput, offerNoteInput, meetupSpotInput, meetupDateInput, meetupTimeInput, meetupNoteInput], () => {
  for (const kind of ['offer', 'meetup'] as const) {
    const sheet = kind === 'offer' ? offerSheet.value : meetupSheet.value
    if (!sheet.open || !sheet.blank) continue
    const fields = proposalFields(kind)
    writeProposal(draftAccountToken, proposalId(kind, sheet), sameProposal(fields, sheet.blank) ? null : fields)
  }
}, { flush: 'sync' })
function sentProposal(kind: ProposalKind, sheet: { mode: string; targetId: string }): SentProposal {
  return { kind, token: draftAccountToken, id: proposalId(kind, sheet), fields: proposalFields(kind) }
}
// uni's inputs on the web hand what is typed to the page at most every 100 ms: take what the open sheet's boxes hold now.
function takeSheetFields(kind: ProposalKind) {
  // #ifdef H5
  const sheet = resolveHtmlElement(kind === 'offer' ? offerSheetEl.value : meetupSheetEl.value)
  const take = (selector: string, field: typeof offerNoteInput) => {
    const native = sheet?.querySelector<HTMLInputElement>(`${selector} input`)
    if (native) field.value = native.value
  }
  if (kind === 'offer') {
    take('.os-input', offerPriceInput)
    take('.os-note', offerNoteInput)
  } else {
    take('.mt-spot-input', meetupSpotInput)
    take('.os-note:not(.mt-spot-input)', meetupNoteInput)
  }
  // #endif
}
// Stored: what was sent is no longer kept, unless a sheet, opened again meanwhile, holds other fields.
function forgetSentProposal(sent: SentProposal) {
  proposalSent(sent.token, sent.id, sent.fields)
}
// A sheet of that id open here closes while it still holds what was sent, also when this thread was mounted after the
// send; with other fields it stays and they are kept.
const stopProposalSentListener = onProposalSent((id, fields) => {
  for (const kind of ['offer', 'meetup'] as const) {
    const sheet = kind === 'offer' ? offerSheet.value : meetupSheet.value
    if (!sheet.open || proposalId(kind, sheet) !== id) continue
    takeSheetFields(kind)
    if (!sameSentProposal(proposalFields(kind), fields)) continue
    if (kind === 'offer') closeOfferSheet()
    else closeMeetupSheet()
  }
})
/* Opening a meeting sheet: the fields kept for it, else its blank ones. A kept
   day before today comes back empty; a kept campus spot in the label of the
   current language, as a new proposal prefills it. What is kept becomes what
   the sheet shows, so a send of it unchanged is no longer kept. */
function restoreMeetupFields(sheet: { mode: string; targetId: string; blank: ProposalFields }) {
  const id = proposalId('meetup', sheet)
  const kept = readProposal(draftAccountToken, id)
  const spot = kept && matchSpot(kept.spot)
  meetupSpotInput.value = !kept ? sheet.blank.spot : spot ? (lang.value === 'zh' ? spot.zh : spot.en) : kept.spot
  meetupDateInput.value = kept && kept.date >= todayStr.value ? kept.date : ''
  meetupTimeInput.value = kept?.time ?? ''
  meetupNoteInput.value = kept?.note ?? ''
  if (!kept) return
  const fields = proposalFields('meetup')
  writeProposal(draftAccountToken, id, sameProposal(fields, sheet.blank) ? null : fields)
}
function openMeetupSheet() {
  if (stopIfRestricted()) return
  if (hasPendingMeetup.value) {
    uni.showToast({ title: t('chat.meetupPendingExists'), icon: 'none' })
    return
  }
  if (hasConfirmedMeetup.value) {
    uni.showToast({ title: t('chat.meetupConfirmedExists'), icon: 'none' })
    return
  }
  rememberComposerSheetFocus()
  // Prefill from the item's pickup location only when it's a known safe spot,
  // using the localized chip label so the matching chip highlights (a raw
  // zh-stored value wouldn't match the en chips, and vice versa).
  const spot = matchSpot(itemInfo.value?.location)
  const blankSpot = spot && spot.safe ? (lang.value === 'zh' ? spot.zh : spot.en) : ''
  const sheet = { open: true, mode: 'new' as const, targetId: '', blank: { spot: blankSpot, date: '', time: '', note: '' } }
  restoreMeetupFields(sheet)
  meetupSheet.value = sheet
  focusComposerSheetClose()
}
function openReschedule(m: Meetup) {
  if (stopIfRestricted()) return
  rememberComposerSheetFocus()
  const sheet = { open: true, mode: 'reschedule' as const, targetId: m.id, blank: { spot: m.spot, date: '', time: '', note: '' } }
  restoreMeetupFields(sheet)
  meetupSheet.value = sheet
  focusComposerSheetClose()
}
// #6a — either party reschedules an already-accepted meetup (new RPC).
function openRescheduleAccepted(m: Meetup) {
  if (stopIfRestricted()) return
  // Mirror openMeetupSheet + the server-side guard (migration 063): a
  // reschedule re-enters pending, so block it when a live pending proposal
  // already exists rather than stacking two — give feedback before the RPC.
  if (hasPendingMeetup.value) {
    uni.showToast({ title: t('chat.meetupPendingExists'), icon: 'none' })
    return
  }
  rememberComposerSheetFocus()
  const sheet = { open: true, mode: 'reschedule-accepted' as const, targetId: m.id, blank: { spot: m.spot, date: '', time: '', note: '' } }
  restoreMeetupFields(sheet)
  meetupSheet.value = sheet
  focusComposerSheetClose()
}
function closeMeetupSheet() {
  meetupSheet.value.open = false
  restoreComposerSheetFocus()
}

function meetupAtIso(): string | null {
  /* A bare `new Date('2026-09-01T15:00:00')` carries no offset and is read in
     the device's zone, so a phone still set to Asia/Shanghai turned "15:00"
     into 02:00 in Champaign — which is the hour the other party's email named. */
  const dt = campusWallClockToInstant(meetupDateInput.value, meetupTimeInput.value)
  if (!dt || isNaN(dt.getTime())) return null
  return dt.toISOString()
}
async function submitMeetupSheet() {
  const iso = meetupAtIso()
  if (!conversationId.value || !meetupSpotInput.value || !iso || meetupSubmitting.value) return
  const actionEpoch = threadEpoch
  const actionConversationId = conversationId.value
  // The date picker has a today floor but the time picker has none, so today +
  // an already-past time slips through (the server only rejects > 2h stale).
  // Block a past meet time client-side with feedback instead of silently
  // proposing a meetup that renders in the past.
  if (new Date(iso).getTime() <= Date.now()) {
    uni.showToast({ title: t('chat.meetupPast'), icon: 'none' })
    return
  }
  const actionSheet = meetupSheet.value
  const sent = sentProposal('meetup', actionSheet)
  meetupPendingSheet.value = actionSheet
  meetupSubmitting.value = true
  try {
    if (meetupSheet.value.mode === 'reschedule' && meetupSheet.value.targetId) {
      await respondToMeetup(meetupSheet.value.targetId, 'reschedule', meetupSpotInput.value, iso, meetupNoteInput.value)
    } else if (meetupSheet.value.mode === 'reschedule-accepted' && meetupSheet.value.targetId) {
      await rescheduleAccepted(meetupSheet.value.targetId, meetupSpotInput.value, iso, meetupNoteInput.value)
    } else {
      await proposeMeetup(conversationId.value, meetupSpotInput.value, iso, meetupNoteInput.value)
    }
    rereadIfArchived(actionConversationId)
    forgetSentProposal(sent)
    if (!isThreadEpochCurrent(actionEpoch)) return
    if (meetupSheet.value === actionSheet && actionSheet.open) {
      closeMeetupSheet()
    }
    await refreshSentProposal(() => fetchMeetups(actionConversationId), actionEpoch, 'meetup', 'chat.sentRefreshPending')
    if (isThreadEpochCurrent(actionEpoch) && meetupSheet.value === actionSheet && !meetupSheet.value.open && !offerSheet.value.open) {
      nextTick(() => scrollToBottom())
    }
  } catch (err: any) {
    if (!isThreadEpochCurrent(actionEpoch)) return
    const identifier = String(err?.message || '')
    if (!identifier.startsWith('moderation_block:')
      && identifier !== 'offer_pending_limit' && identifier !== 'rate_limit_offers_hour') {
      captureException(err, { tags: { source: 'chat.meetup' } })
    }
    if (itemClosedUnderneath(err)) void refreshItemSnapshot(actionConversationId)
    uni.showToast({ title: friendlyErrorMessage(err, lang.value as 'en' | 'zh'), icon: 'none', duration: 2500 })
  } finally {
    if (actionEpoch === threadEpoch) meetupSubmitting.value = false
  }
}
async function acceptMeetup(m: Meetup) { await respondMeetup(m, 'accept') }
async function declineMeetup(m: Meetup) { await respondMeetup(m, 'decline') }
async function respondMeetup(m: Meetup, action: 'accept' | 'decline') {
  if (!conversationId.value) return
  const actionEpoch = threadEpoch
  const actionConversationId = conversationId.value
  try {
    await respondToMeetup(m.id, action)
    rereadIfArchived(actionConversationId)
    if (!isThreadEpochCurrent(actionEpoch)) return
    // Stored: the card shows the answer before, and without, the read.
    const row = meetups.value.find(meetup => meetup.id === m.id)
    if (row) row.status = action === 'accept' ? 'accepted' : 'declined'
    await refreshSentProposal(() => fetchMeetups(actionConversationId), actionEpoch, 'meetup', 'chat.doneRefreshPending')
    if (!isThreadEpochCurrent(actionEpoch)) return
    nextTick(() => scrollToBottom())
  } catch (err: any) {
    if (!isThreadEpochCurrent(actionEpoch)) return
    captureException(err, { tags: { source: 'chat.meetup' } })
    if (itemClosedUnderneath(err)) void refreshItemSnapshot(actionConversationId)
    uni.showToast({ title: friendlyErrorMessage(err, lang.value as 'en' | 'zh'), icon: 'none', duration: 2500 })
  }
}

function formatChatTime(dateStr: string): string {
  const d = new Date(dateStr)
  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  /* The calendar day before, not 24 hours before: the day clocks change is 23 or 25 hours long. */
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1)
  const msgDay = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  /* pad2 for the same Intl-less-JSC reason as fmtMeetupWhen. */
  const time = `${pad2(d.getHours())}:${pad2(d.getMinutes())}`

  if (msgDay.getTime() === today.getTime()) return time
  if (msgDay.getTime() === yesterday.getTime()) return `${t('chat.yesterday')} ${time}`
  return `${d.getMonth() + 1}/${d.getDate()} ${time}`
}

/* 1.5s + haptic recognizer to reduce mis-fires on the chat surface
   (a thumb resting on a bubble used to fire reply/copy/delete with
   a 350ms accident). Tuned 3s → 2s in batch #2, then 2s → 1.5s in
   batch #3a — 2s still tested as draggy in user acceptance; 1.5s
   keeps the deliberate-intent gate while feeling snappy enough that
   "yes I really wanted to long-press this" doesn't feel like waiting. */
const msgLongPress = useLongPress<[any]>((msg) => onMsgLongPress(msg), 1500)

function onMsgLongPress(msg: any) {
  const actionEpoch = threadEpoch
  if (!isThreadEpochCurrent(actionEpoch)) return
  const isMine = msg.sender_id === currentUser.value?.id
  const isText = msg.message_type === 'text'
  const isFailedTemp = msg._failed === true

  /*
   * Action ordering for non-mine messages: reply → copy (text only) → report.
   * Report goes LAST so a finger sliding through the sheet does not trigger it
   * accidentally. Committed messages are immutable moderation evidence; only
   * a definitely failed local optimistic bubble can be discarded.
   */
  const actions: string[] = []
  if (!isMine) actions.push(t('chat.reply'))
  if (isText) actions.push(t('chat.copy'))
  if (!isMine) actions.push(t('detail.report'))
  if (isMine && isFailedTemp) actions.push(t('chat.discardFailed'))
  if (actions.length === 0) return

  uni.showActionSheet({
    itemList: actions,
    success: (res) => {
      if (!isThreadEpochCurrent(actionEpoch)) return
      const action = actions[res.tapIndex]
      if (action === t('chat.reply')) {
        replyToMsg.value = msg
        nextTick(() => { /* keyboard opens via input focus naturally */ })
      } else if (action === t('chat.copy')) {
        uni.setClipboardData({ data: msg.content })
        uni.showToast({ title: t('chat.copied'), icon: 'success' })
      } else if (action === t('detail.report')) {
        // A bubble report must preserve the concrete message id so moderation
        // can review the reported content. The header action still reports the
        // account itself.
        doReport('message', msg.id)
      } else if (action === t('chat.discardFailed')) {
        /*
         * A failed optimistic row may represent a not-yet-committed send or an
         * unknown transport outcome. Discard only the local bubble; never
         * mutate durable history here. Re-check the live flags because realtime/retry
         * may have promoted the same client UUID while the sheet was open.
         */
        const index = messages.value.findIndex((candidate: any) => candidate.id === msg.id)
        const live = index >= 0 ? messages.value[index] : null
        if (live?._failed === true) {
          messages.value.splice(index, 1)
          uni.showToast({ title: t('chat.discarded'), icon: 'none' })
        }
      }
    },
  })
}

function scrollToBottom() {
  const tl = timeline.value
  if (tl.length === 0) return
  // #ifdef H5
  // Keep the destination in the scroller's own coordinates while independently
  // loaded messages and cards settle, including a scroll already in progress.
  nextTick(() => {
    const scroller = resolveHtmlElement(messageListEl.value)
      ?.querySelector('.uni-scroll-view-content')?.parentElement
    scroller?.scrollTo({
      top: scroller.scrollHeight,
      behavior: loadingEarlier.value ? 'auto' : 'smooth',
    })
  })
  // #endif
  // #ifndef H5
  // Target the true last TIMELINE entry (msg / offer / meetup), not just the
  // last message — a trailing offer/meetup card sits below the last bubble.
  // scroll-into-view is edge-triggered: an unchanged bound value is a no-op,
  // so when a new card arrives while the last message id is unchanged it would
  // never re-scroll. Toggle through '' to force the transition every call.
  const last = tl[tl.length - 1].key
  scrollTarget.value = ''
  nextTick(() => { scrollTarget.value = last })
  // #endif
}
</script>

<style lang="scss" scoped>
.chat-thread {
  height: 100%; min-height: 0;
  display: flex; flex-direction: column;
  background: var(--bg-subtle);
  overflow: hidden;
  position: relative;  /* anchor for the embedded offer sheet/mask */
}
/* When embedded in the desktop two-pane, confine the offer composer sheet
   + its backdrop to this pane instead of fixing them to the whole viewport
   (which would dim the sidebar + conversation list too). */
.chat-thread.embedded .offer-mask,
.chat-thread.embedded .offer-sheet { position: absolute; }
/* #ifdef H5 */
/* The full-page H5 shell also follows visualViewport. Fixed sheets would
   escape that keyboard-safe box and cover its input again on iPad/iPhone. */
.chat-thread .offer-mask,
.chat-thread .offer-sheet { position: absolute; }
/* #endif */

/* ========== Chat Header ========== */
.chat-header {
  display: flex; align-items: center; gap: 12px;
  padding: 12px 16px;
  padding-top: calc(12px + var(--mp-status-bar, env(safe-area-inset-top, 0px)));
  /* #ifdef MP-WEIXIN */
  /* keep the ⋯ conversation menu out from under the native capsule */
  padding-right: var(--mp-navbar-right-pad, 0px);
  /* #endif */
  /* fill + blur + bottom hairline come from .u-glass + .u-glass--hair-b */
  z-index: 10;
}
.ch-back {
  width: 32px; height: 32px; display: flex;
  align-items: center; justify-content: center;
  cursor: pointer; flex-shrink: 0;
  &:active { opacity: 0.5; }
}
.ch-arrow {
  width: 9px; height: 9px;
  border-left: 2px solid var(--accent-primary); border-bottom: 2px solid var(--accent-primary);
  transform: rotate(45deg); margin-left: 4px;
}
.ch-info {
  flex: 1; min-width: 0; min-height: 40px;
  display: flex; flex-direction: column; justify-content: center;
}
.ch-info--link { cursor: pointer; }
.ch-name-row { display: flex; align-items: center; gap: 6px; min-width: 0; }
.ch-name {
  font-size: 16px; font-weight: 600; color: var(--text-primary); display: block;
  min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
.ch-badge, .ch-chevron { flex-shrink: 0; }
/* Second line: ratings or join month in grey; sage when online, terracotta while typing. */
.ch-status {
  font-size: 12px; color: var(--text-secondary); margin-top: 1px; display: block;
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
.ch-status.live { color: var(--success); }
.ch-status.typing { color: var(--brand); }
.ch-more {
  display: flex; gap: 3px; padding: 8px; cursor: pointer; flex-shrink: 0;
  &:active { opacity: 0.5; }
}
.more-dot {
  width: 4px; height: 4px; border-radius: 50%; background: var(--text-muted);
}

.item-card {
  display: flex; align-items: center; gap: 10px;
  margin: 9px 12px 0; padding: 9px 12px;
  background: var(--surface);
  border: 0.5px solid var(--border);
  border-radius: var(--radius-md);
  cursor: pointer;
  &:active { background: var(--paper-2); }
}
.offer-bar {
  padding: 6px 12px 2px;
  display: flex; gap: 8px;
}
.offer-btn {
  flex: 1;
  display: flex; align-items: center; justify-content: center;
  background: var(--warning-soft); border: 0.5px solid var(--warning-text);
  border-radius: var(--radius-md); padding: 8px; cursor: pointer;
  .offer-btn-label {
    font-size: 13px; font-weight: 600;
    color: var(--warning-text);
    letter-spacing: 0.02em;
  }
  &:active { background: rgba(212, 146, 60, 0.2); }
}
/* Meetup CTA — campus-blue accent so it reads as a distinct action from
   the amber "make offer". Available to both parties on any active item. */
.meetup-btn {
  flex: 1;
  display: flex; align-items: center; justify-content: center; gap: 5px;
  background: var(--campus-blue-soft); border: 0.5px solid var(--campus-blue);
  border-radius: var(--radius-md); padding: 8px; cursor: pointer;
  .meetup-btn-label { font-size: 13px; font-weight: 600; color: var(--campus-blue-on-soft); letter-spacing: 0.02em; }
  &:active { background: rgba(42, 92, 170, 0.16); }
  &.disabled { opacity: 0.45; }
}
.quick-replies {
  white-space: nowrap; padding: 8px 12px 4px;
  box-sizing: border-box;
}
.qr-chip {
  display: inline-block; padding: 7px 14px; margin-right: 8px;
  background: var(--bg-elev-1); border: 1px solid var(--line-soft);
  border-radius: 16px; font-size: 13px; color: var(--text-primary);
  cursor: pointer;
  &:active { background: var(--bg-elev-2); }
}
.ic-img {
  width: 40px; height: 40px; border-radius: 6px;
  flex-shrink: 0; background: var(--bg-subtle);
}
.ic-info { flex: 1; min-width: 0; }
.ic-title {
  font-size: 13px; color: var(--text-primary); font-weight: 500;
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap; display: block;
}
.ic-bottom { display: flex; align-items: center; gap: 6px; margin-top: 2px; }
.ic-price { font-size: 14px; font-weight: 600; color: var(--ink); font-variant-numeric: tabular-nums; }
.ic-sold { font-size: 11px; color: var(--accent-danger); font-weight: 600; }
.ic-reserved { font-size: 11px; color: var(--warning-text); font-weight: 600; }
.ic-arrow {
  width: 7px; height: 7px;
  border-top: 1.5px solid var(--text-faint); border-right: 1.5px solid var(--text-faint);
  transform: rotate(45deg); flex-shrink: 0;
}

/* ========== Messages ========== */
.message-list {
  flex: 1; min-height: 0;
  padding: 12px 12px 12px 16px;
  scrollbar-width: none;
  -ms-overflow-style: none;
  box-sizing: border-box;
}
/* Guarantee the right-side (mine) avatar never clips against the scroll
   container edge. The row is flex-end, so a 4px right offset on the
   avatar itself gives reliable clearance even when uni-scroll-view adds
   its own padding/overlay scrollbar on H5 Chrome. */
.msg-row.mine .msg-avatar { margin-right: 4px; }
/* Belt-and-suspenders — on H5 Chrome the uni-scroll-view overlay
   scrollbar was clipping ~15px off the right-side avatar on "mine"
   messages. :show-scrollbar="false" is the primary fix; these
   selectors are fallbacks in case scoped styles don't reach through
   uni's inner render. */
.message-list::-webkit-scrollbar,
.message-list :deep(.uni-scroll-view)::-webkit-scrollbar {
  display: none;
  width: 0;
  height: 0;
}
.message-list :deep(.uni-scroll-view) {
  scrollbar-width: none;
  -ms-overflow-style: none;
}
/* ===== Structured offer cards (migration 051) ===== */
.offer-entry { display: flex; margin: 4px 0 9px; }
.offer-entry.mine { justify-content: flex-end; }
.offer-card {
  width: 72%; max-width: 270px;
  background: var(--surface);
  border: 0.5px solid var(--border);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-soft);
  padding: 12px 14px;
}
.offer-entry.mine .offer-card { background: var(--brand-ghost); border-color: var(--brand-soft); }
.oc-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 6px; }
.oc-eyebrow {
  display: inline-flex; align-items: center; gap: 3px;
  font-family: var(--font-mono); font-size: 10px; letter-spacing: 0.1em;
  text-transform: uppercase; color: var(--ink-quiet);
  .oc-eyebrow-label { font: inherit; letter-spacing: inherit; text-transform: inherit; color: inherit; }
}
.oc-status { font-size: 11px; font-weight: 600; color: var(--ink-quiet); }
.oc-st-accepted .oc-status { color: var(--success); }
.oc-st-declined .oc-status, .oc-st-expired .oc-status, .oc-st-cancelled .oc-status { color: var(--text-subtle); }
.oc-st-countered .oc-status { color: var(--warning-text); }
.oc-price { display: block; font-family: var(--font-serif); font-size: 26px; font-weight: 600; color: var(--ink); font-variant-numeric: tabular-nums; letter-spacing: -0.02em; line-height: 1.1; }
.oc-st-declined .oc-price, .oc-st-expired .oc-price, .oc-st-countered .oc-price, .oc-st-cancelled .oc-price { color: var(--ink-quiet); text-decoration: line-through; }
.oc-note { display: block; margin-top: 4px; font-size: 12px; color: var(--ink-soft); line-height: 1.5; }
.oc-meta { display: block; margin-top: 8px; font-size: 12px; color: var(--ink-quiet); }
.oc-expiry { display: block; margin-top: 6px; font-size: 10px; color: var(--text-subtle); }
.oc-actions { display: flex; gap: 6px; margin-top: 10px; }
.oc-btn {
  flex: 1; height: 32px; border-radius: var(--radius-pill);
  display: flex; align-items: center; justify-content: center; cursor: pointer;
  .oc-btn-label { font-size: 12px; font-weight: 600; }
  &:active { transform: scale(0.96); }
}
.oc-accept { background: var(--brand); .oc-btn-label { color: var(--ink-inverse); } }
.oc-decline { background: var(--surface-alt); .oc-btn-label { color: var(--ink-soft); } }
.oc-counter { background: var(--surface-alt); .oc-btn-label { color: var(--ink); } }

.deal-line {
  display: flex; align-items: center; justify-content: center; gap: 8px;
  text-align: center; margin: 2px 0 12px;
  .deal-pill {
    display: inline-flex; align-items: center; gap: 4px;
    color: var(--success); background: var(--success-soft);
    padding: 5px 12px; border-radius: var(--radius-pill);
    .deal-pill-label { font-size: 12px; font-weight: 600; color: inherit; }
  }
  .deal-reschedule {
    display: inline-block; color: var(--campus-blue-on-soft); background: var(--campus-blue-soft);
    padding: 5px 10px; border-radius: var(--radius-pill); cursor: pointer;
    font-size: 12px; font-weight: 600;
  }
  .deal-confirm {
    display: inline-block; color: var(--ink-inverse); background: var(--brand);
    padding: 5px 10px; border-radius: var(--radius-pill); cursor: pointer;
    font-size: 12px; font-weight: 600;
  }
  .deal-reschedule:active, .deal-confirm:active { opacity: 0.7; }
}
.deal-advice {
  display: block; box-sizing: border-box; max-width: 100%; margin: -4px 0 12px; padding: 0 16px;
  font-size: 12px; line-height: 1.5; color: var(--text-secondary); text-align: center; overflow-wrap: anywhere;
}

/* ===== Offer composer sheet ===== */
.offer-mask { position: fixed; inset: 0; background: rgba(0, 0, 0, 0.35); z-index: 1000; }
.offer-sheet {
  position: fixed; left: 0; right: 0; bottom: 0; z-index: 1001;
  background: var(--bg-elev-1);
  border-radius: var(--radius-xl) var(--radius-xl) 0 0;
  padding: 8px 20px calc(20px + env(safe-area-inset-bottom, 0px));
  transform: translateY(100%);
  transition: transform var(--dur-3) var(--ease-warm);
  max-width: 480px; margin: 0 auto;
  /* QA7-r2 #4: the meetup sheet (spot + note inputs, then date/time pickers)
     is tall. As a bottom-anchored fixed sheet with no height bound, tapping an
     input opened the keyboard, interactive-widget=resizes-content shrank the
     viewport, and the sheet's top (where the inputs sit) overflowed above the
     screen with no way to scroll to it — the field appeared unresponsive.
     max-height:100% resolves against the fixed ICB (which shrinks with the
     keyboard), so the sheet always fits above it and scrolls internally to
     keep the focused input in view. */
  max-height: 100%; overflow-y: auto; -webkit-overflow-scrolling: touch;
  /* QA7-r2 #4 (real cause): Eric confirmed tapping the meetup note / custom-spot
     inputs opens NO keyboard — the tap never reaches the input. On iOS Safari a
     position:fixed element that keeps a `transform` mis-hit-tests its descendant
     form controls: they paint where you see them but the tap lands at the
     untransformed position, so the input looks dead. translateY(0) still keeps a
     transform layer; settle the OPEN state to `transform: none` (visually
     identical) so the inputs become tappable. The slide-in still animates
     none ⇄ translateY(100%). (Desktop WebKit doesn't exhibit this, so it passed
     the headless probe — it's iOS-only.) */
  &.open { transform: none; }
}
.os-handle { width: 36px; height: 4px; border-radius: 2px; background: var(--border-strong); margin: 0 auto 14px; }
.os-title-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.os-title { display: block; font-family: var(--font-serif); font-size: 18px; font-weight: 600; color: var(--ink); }
.os-close {
  width: 36px; height: 36px; flex: 0 0 36px; border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
  background: var(--bg-subtle); cursor: pointer;
}
.os-ref { display: block; margin-top: 4px; font-size: 12px; color: var(--ink-quiet); }
.os-input-row { display: flex; align-items: center; gap: 6px; margin-top: 16px; padding: 12px 14px; background: var(--bg-subtle); border-radius: var(--radius-md); }
.os-dollar { font-family: var(--font-serif); font-size: 22px; font-weight: 600; color: var(--ink); }
.os-input { flex: 1; font-family: var(--font-serif); font-size: 22px; color: var(--ink); background: transparent; }
.os-quick { white-space: nowrap; margin-top: 10px; }
.os-quick-chip {
  display: inline-flex; align-items: center; height: 30px; padding: 0 14px; margin-right: 8px;
  border-radius: var(--radius-pill); background: var(--surface-alt);
  .os-quick-chip-label { font-family: var(--font-mono); font-size: 13px; color: var(--ink-soft); }
  &:active { background: var(--frame); }
  &.on {
    background: var(--brand-soft);
    .os-quick-chip-label { color: var(--brand-on-soft); }
  }
}
/* Meetup card body (reuses .offer-card / .oc-* shell) + composer pickers. */
.mc-spot { display: block; font-family: var(--font-serif); font-size: 19px; font-weight: 600; color: var(--campus-blue); letter-spacing: -0.01em; line-height: 1.2; }
.mc-when { display: block; margin-top: 2px; font-size: 14px; font-weight: 600; color: var(--ink); }
.mt-label { display: block; margin-top: 6px; margin-bottom: 8px; font-size: 12px; font-weight: 600; color: var(--ink-quiet); letter-spacing: 0.02em; }
.mt-spots { white-space: nowrap; }
.mt-spots .os-quick-chip-label { font-family: inherit; }
.mt-row { display: flex; gap: 8px; margin-top: 12px; }
/* Each <picker> (uni-picker is display:block) is the flex child; flex:1 must
   land on it, not the inner .mt-picker view, or the pickers collapse to text
   width and bunch up on the left. The cell carries the 50/50 split; the inner
   view fills it. */
.mt-cell { flex: 1; min-width: 0; }
.mt-picker {
  width: 100%; height: 44px; display: flex; align-items: center; justify-content: center;
  background: var(--bg-subtle); border-radius: var(--radius-md);
  .mt-picker-label { font-size: 14px; color: var(--ink); }
}
/* QA7-r3 #4: Eric reports tapping the meetup inputs opens no keyboard and the
   target feels small. Give them a big, unambiguous hit area — taller min-height,
   more padding, font-size 16px (also stops iOS zoom-on-focus), and a higher
   stacking than any sibling rail so nothing can shadow the tap. */
.os-note { position: relative; z-index: 3; margin-top: 12px; min-height: 52px; padding: 16px 14px; background: var(--bg-subtle); border-radius: var(--radius-md); font-size: 16px; color: var(--ink); width: 100%; box-sizing: border-box; }
.mt-spot-input { margin-top: 8px; }
.mt-safe-hint { display: block; margin-top: 10px; font-size: 11px; color: var(--text-subtle); line-height: 1.4; }
.os-submit {
  margin-top: 16px; height: 48px; border-radius: var(--radius-pill);
  background: var(--brand); display: flex; align-items: center; justify-content: center;
  box-shadow: var(--shadow-cta); cursor: pointer;
  .os-submit-label { font-size: 15px; font-weight: 600; color: var(--ink-inverse); }
  &:active { opacity: 0.85; }
  &.disabled { background: var(--ink-faint); box-shadow: none; pointer-events: none; }
}
.os-expiry-hint { display: block; text-align: center; margin-top: 10px; font-size: 11px; color: var(--text-subtle); }
.os-error { display: block; margin-top: 12px; font-size: 14px; line-height: 1.4; color: var(--ink); }

/* The way further back: one quiet line at the top of the list, tall enough to tap. */
.earlier-row {
  display: flex; align-items: center; justify-content: center;
  min-height: 44px; cursor: pointer;
  .earlier-row-label { font-size: 12px; color: var(--text-subtle); }
  &.failed .earlier-row-label { color: var(--accent-danger); }
  &:active { opacity: 0.5; }
}
.time-divider {
  text-align: center; padding: 12px 0 6px;
  .time-divider-label { font-size: 11px; color: var(--text-subtle); background: var(--bg-subtle); padding: 2px 10px; border-radius: 8px; }
}
.msg-row {
  display: flex; align-items: flex-end; margin-bottom: 9px; gap: 8px;
  width: 100%; box-sizing: border-box;
  &.mine {
    justify-content: flex-end;
    .msg-bubble {
      background: var(--accent-primary); color: var(--ink-inverse);
      border-radius: 18px 18px 4px 18px;
    }
  }
}
.msg-avatar {
  width: 32px; height: 32px; border-radius: 50%;
  flex-shrink: 0; background: var(--bg-inset);
  object-fit: cover;
}
/* Read receipt + send-status rows under own messages. Right edge lines up
   with the bubble: 8px gap + 32px avatar + its 4px margin on .msg-row.mine.
   Both use --text-muted (AA-legible at 11px; --text-faint was 2.0:1). */
.msg-receipt,
.msg-status {
  display: flex; justify-content: flex-end;
  padding-right: 44px; margin-top: 2px;
  .msg-state-label { font-size: 11px; color: var(--text-muted); }
}
.msg-status.failed .msg-state-label { color: var(--accent-danger); }
.msg-bubble {
  max-width: calc(100% - 48px); padding: 10px 14px;
  background: var(--bg-elev-1); border-radius: 4px 18px 18px 18px;
  font-size: 15px; line-height: 1.5;
  /* Wrap at word boundaries; only break inside a word when it alone
     exceeds the line (long URLs / unbroken strings). break-all split
     ordinary English words mid-word ("ca\nn", "fu\nture"). */
  word-break: normal; overflow-wrap: anywhere;
  box-sizing: border-box;
}
.msg-media-unavailable { color: var(--text-muted); font-style: italic; }
/* Sticker messages float bare — no bubble chrome. */
.msg-sticker {
  padding: 2px;
}
.emoji-btn {
  width: 44px; height: 44px; display: flex;
  align-items: center; justify-content: center; cursor: pointer; flex-shrink: 0;
  background: var(--bg-subtle); border-radius: 50%;
  &:active { background: var(--bg-inset); }
  &.active { background: var(--accent-primary); }
}

.empty-chat {
  display: flex; flex-direction: column; align-items: center;
  padding-top: 80px; gap: 10px; color: var(--text-subtle); font-size: 14px;
}
/* CSS Wave Icon */
.ec-icon { margin-bottom: 4px; }
.ec-wave {
  width: 32px; height: 24px; position: relative;
  &::before {
    content: ''; position: absolute; top: 2px; left: 0;
    width: 28px; height: 20px; border: 2px solid var(--border-strong);
    border-radius: 14px 14px 14px 4px;
  }
  &::after {
    content: ''; position: absolute; top: 9px; left: 7px;
    width: 12px; height: 3px; border-radius: 2px;
    background: var(--border-strong);
  }
}

/* ========== Input Bar ========== */
.reply-ctx {
  display: flex; align-items: center; gap: 10px;
  padding: 8px 14px;
  background: rgba(185,69,44,0.08);
  border-top: 0.5px solid rgba(185,69,44,0.15);
  max-width: 480px; margin: 0 auto;
  width: 100%; box-sizing: border-box;
}
.rc-bar { width: 3px; align-self: stretch; background: var(--accent-action); border-radius: 2px; }
.rc-body { flex: 1; min-width: 0; }
.rc-label { display: block; font-size: 11px; color: var(--accent-action); font-weight: 600; }
.rc-text {
  display: block; font-size: 13px; color: var(--text-secondary);
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  margin-top: 2px;
}
.rc-x {
  width: 22px; height: 22px; border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
  cursor: pointer; flex-shrink: 0;
  &:active { background: rgba(185,69,44,0.15); }
}

.suggest-row {
  display: flex; gap: 8px; padding: 6px 14px;
  background: var(--bg-elev-1); border-top: 0.5px solid var(--line-hair);
  max-width: 480px; margin: 0 auto; width: 100%; box-sizing: border-box;
  overflow-x: auto;
  transition: transform 0.22s ease-out; will-change: transform;
}
.suggest-chip {
  width: 34px; height: 34px; border-radius: 50%;
  background: var(--bg-subtle);
  display: flex; align-items: center; justify-content: center;
  cursor: pointer; flex-shrink: 0;
  &:active { background: var(--bg-inset); }
}
.suggest-emoji { font-size: 19px; line-height: 1; }

.input-bar {
  /* flex-end (not center): when the textarea grows to multiple lines the
     icons and send pill stay anchored to the bottom row, WeChat-style. */
  display: flex; align-items: flex-end; padding: 9px 14px;
  background: var(--bg-elev-1); border-top: 0.5px solid var(--line-hair); gap: 8px;
  padding-bottom: calc(9px + env(safe-area-inset-bottom));
  /* Lifted above the soft keyboard via :style translateY (useKeyboardHeight). */
  transition: transform 0.22s ease-out; will-change: transform;
}
.input-bar .img-btn,
.input-bar .emoji-btn { margin-bottom: 0; }
.msg-input {
  flex: 1; min-width: 0; min-height: 44px;
  /* Grow with auto-height up to 4 lines (22px × 4 + 18px padding), then
     scroll internally. overflow-y is the piece that was missing: auto-height
     sets height:fit-content!important (uni textarea.css), max-height clamps
     it, and without a scroll container the clipped text visually escaped
     the box on iOS. */
  max-height: 106px; overflow-y: auto;
  background: var(--bg-subtle);
  border-radius: 20px; box-sizing: border-box;
  padding: 11px 14px; line-height: 22px; font-size: 16px; color: var(--text-primary);
  /* uni-app ships `uni-textarea { word-break: break-all }` — that split
     English words mid-word while typing. Inner textarea uses word-break:
     inherit, so overriding on this class cascades in. */
  word-break: normal; overflow-wrap: break-word;
}
/* #ifdef H5 */
/* uni's wrapper inherits the outer 44px minimum, then adds 22px padding.
   Its content minimum must be one line, so an empty composer is exactly 44px. */
.msg-input :deep(.uni-textarea-wrapper) { min-height: 22px; max-height: 84px; overflow-y: auto; }
/* #endif */

.send-btn {
  height: 44px; padding: 0 14px; background: var(--accent-primary);
  border-radius: 20px;
  display: flex; align-items: center; justify-content: center; gap: 5px;
  cursor: pointer; flex-shrink: 0;
  &.disabled { opacity: 0.45; pointer-events: none; }
  &:active { opacity: 0.7; }
}
/* Labelled pill (QA6 #6): the bare paper-plane icon wasn't obvious as the
   send action; pairing it with a 发送/Send text makes the affordance clear.
   nowrap so the label never wraps on ultra-narrow viewports. */
.send-label { font-size: 14px; font-weight: 600; color: var(--ink-inverse); line-height: 1; white-space: nowrap; }

.chat-unavailable {
  flex: 1; min-height: 0; padding: 48px 28px;
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  text-align: center; background: var(--bg-page);
}
.cu-title { font-size: 17px; font-weight: 650; color: var(--text-primary); }
.cu-sub { max-width: 300px; margin-top: 8px; font-size: 13px; line-height: 1.55; color: var(--text-muted); }
.cu-actions { display: flex; align-items: center; gap: 10px; margin-top: 20px; }
.cu-retry, .cu-back {
  padding: 10px 18px; border-radius: 999px;
  background: var(--accent-primary); color: var(--ink-inverse); cursor: pointer;
}
.cu-back { background: var(--bg-subtle); }
.cu-retry-label { color: var(--ink-inverse); font-size: 14px; font-weight: 600; }
.cu-back-label { color: var(--text-secondary); font-size: 14px; font-weight: 600; }
</style>

<style scoped>
.attachment-actions{display:flex;align-items:center;gap:8px;padding:0 12px 8px;background:var(--bg-elev-1);flex-shrink:0}
.attachment-action{display:flex;align-items:center;gap:6px;margin:0;min-height:36px;padding:4px 10px;border-radius:10px;font-size:13px;line-height:1.4;background:var(--bg-elev-2);color:var(--text-secondary);border:0}
.attachment-action::after{border:0}.attachment-hint{margin-left:auto;font-size:11px;color:var(--text-muted)}
</style>
