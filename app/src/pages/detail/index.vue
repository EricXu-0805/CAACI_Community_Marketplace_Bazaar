<template>
  <!-- #ifdef H5 -->
  <AppSidebar current="" />
  <!-- #endif -->
    <!-- #ifndef H5 -->
    <AppToast />
    <!-- #endif -->
  <view class="page has-sidebar" v-if="item" :class="[mpThemeClass, { 'text-only': imgs.length === 0 }]" :style="mpChrome">
    <!-- Image Carousel -->
    <view :class="['img-area', { 'is-sold': item.status === 'sold' }]">
      <!--
        Swiper height is frozen on item.image_dimensions[0] so swipes
        between slides don't resize the viewport mid-gesture (xianyu
        contract). Capped at 70vh. aspectFit letterboxes non-hero
        slides inside the frame instead of cropping.
      -->
      <!--
        currentImg was only ever written by the swiper's own touch @change, so
        the gallery had no keyboard path at all — the dots are decorative and
        nothing handled arrow keys. Same carousel contract as
        pages/welcome/index.vue.
      -->
      <swiper
        class="img-swiper"
        :style="swiperStyle"
        :current="currentImg"
        :role="imgs.length ? 'region' : undefined"
        :aria-roledescription="imgs.length ? 'carousel' : undefined"
        :aria-label="imgs.length ? t('a11y.previewImage') : undefined"
        :aria-keyshortcuts="imgs.length ? 'ArrowLeft ArrowRight' : undefined"
        :tabindex="imgs.length ? 0 : -1"
        @change="onGalleryChange"
        @keydown="onGalleryKeydown"
        circular
      >
        <swiper-item
          v-for="(img, i) in imgs"
          :key="i"
          role="group"
          aria-roledescription="slide"
          :aria-label="t('welcome.slidePosition', { current: i + 1, total: imgs.length })"
          :aria-hidden="currentImg === i ? 'false' : 'true'"
        >
          <image
            v-if="galleryImageReady(i)"
            :src="thumbUrl(img, 'detail')"
            :alt="displayTitle"
            mode="aspectFit"
            class="swiper-img"
            role="button"
            :tabindex="currentImg === i ? 0 : -1"
            :aria-label="t('a11y.previewImage')"
            @load="onHeroImgLoad($event, i)"
            @click="previewImage(i)"
          />
          <view v-else class="swiper-img gallery-deferred" aria-hidden="true"></view>
        </swiper-item>
        <swiper-item v-if="imgs.length === 0">
          <view class="u-thumb-ph u-thumb-ph--fill det-noimg">
            <text class="u-thumb-ph-seal">玉</text>
            <text class="det-noimg-cap">{{ t('detail.noPhotos') }}</text>
          </view>
        </swiper-item>
      </swiper>
      <!-- #ifdef H5 -->
      <template v-if="imgs.length > 1">
        <view class="gallery-nav gallery-prev" role="button" tabindex="0" :aria-label="t('detail.previousImage')" @click.stop="stepGallery(-1)">
          <UIcon name="chevron-left" size="sm" color="#fff" />
        </view>
        <view class="gallery-nav gallery-next" role="button" tabindex="0" :aria-label="t('detail.nextImage')" @click.stop="stepGallery(1)">
          <UIcon name="chevron-right" size="sm" color="#fff" />
        </view>
      </template>
      <!-- #endif -->
      <view v-if="item.status === 'sold'" class="sold-overlay">
        <text class="sold-stamp">{{ t('status.sold') }}</text>
      </view>
      <!-- Overlay buttons -->
      <view class="img-back" role="button" :aria-label="t('a11y.back')" @click="goBack">
        <UIcon name="chevron-left" size="xs" color="#fff" />
      </view>
      <!-- #ifdef H5 -->
      <view class="img-share" role="button" :aria-label="t('a11y.share')" @click="onShare">
        <UIcon name="share" size="sm" color="#fff" />
      </view>
      <!-- #endif -->
      <!-- #ifndef H5 -->
      <!-- WeChat has no imperative API to open the forward sheet from a tap;
           only open-type="share" can trigger onShareAppMessage in-page. -->
      <button class="img-share img-share-btn" open-type="share" :aria-label="t('a11y.share')">
        <UIcon name="share" size="sm" color="#fff" />
      </button>
      <!-- #endif -->
      <view v-if="imgs.length > 1" class="img-counter">
        <text>{{ currentImg + 1 }}/{{ imgs.length }}</text>
      </view>
      <view v-if="imgs.length > 1" class="img-dots">
        <view
          v-for="(_, i) in imgs"
          :key="i"
          :class="['img-dot', { active: currentImg === i }]"
        ></view>
      </view>
    </view>

    <view class="info-card">
      <view class="info-top">
        <view class="info-main">
          <view class="price-row">
            <text v-if="item.listing_type === 'wanted'" class="price price-wanted">{{ listingPriceLabel(item, t) }}</text>
            <template v-else>
              <text :class="['price', { free: !item.price || item.price === 0 }]">{{ listingPriceLabel(item, t) }}</text>
              <text v-if="item.negotiable" class="obo">{{ t('publish.obo') }}</text>
            </template>
          </view>
          <text class="posted-at">{{ t('detail.postedAt', { time: formatTime(item.created_at) }) }}</text>
        </view>
        <!-- #ifdef H5 -->
        <!-- D-73 item 5: a signed-out reader changes the language here, not on the picture. From 768px the sidebar has the button. -->
        <LanguageToggle v-if="authState === 'anonymous'" class="info-language" />
        <!-- #endif -->
      </view>
      <view class="title-row">
        <text class="title" role="heading" aria-level="1">{{ displayTitle }}</text>
        <button v-if="translationRelevant" :class="['translate-btn', { disabled: translationBusy }]" :disabled="translationBusy" :aria-label="translationActionLabel" @click="toggleTranslate">
          <UIcon name="translate" size="sm" />
          <text class="translate-btn-label">{{ translationActionLabel }}</text>
        </button>
      </view>
      <text v-if="translationUnavailable && !originalShown" class="translation-notice" role="status">{{ t('detail.translationUnavailable') }}</text>
      <view class="tags">
        <text v-if="item.status === 'reserved'" class="tag tag-reserved">{{ t('status.reserved') }}</text>
        <text v-if="item.listing_type === 'wanted'" class="tag tag-wanted">{{ t('item.wanted') }}</text>
        <text class="tag">{{ t('cat.' + item.category) }}</text>
        <text v-if="item.listing_type !== 'wanted' && !hasCategoryDetails(item.category)" class="tag">{{ t('condition.' + item.condition) }}</text>
        <view :class="['tag', 'tag-loc', { 'tag-safe': pickupBadge?.spot }]">
          <view class="loc-dot"></view>
          <text>{{ displayLocation }}</text>
          <text v-if="pickupBadge" class="safe-badge" :class="{ 'safe-badge--shared': !pickupBadge.spot }">{{ pickupBadge.label }}</text>
        </view>
      </view>
    </view>

    <view v-if="item.location_verified && item.location_checked_at" class="section">
      <text class="translation-notice">{{ t('pickup.checkExplanation', { date: new Date(item.location_checked_at).toLocaleDateString(lang === 'zh' ? 'zh-CN' : 'en-US') }) }}</text>
    </view>
    <view v-if="item.listing_details" class="section"><ListingDetailsSummary :item="item" /></view>

    <view class="section" v-if="item.description">
      <text class="section-label">{{ t('detail.description') }}</text>
      <view class="desc-wrap">
        <text ref="descEl" :class="['desc-text', { clamped: !descExpanded }]">{{ displayDescription }}</text>
        <text
          v-if="descExpanded || descClipped"
          class="expand-btn"
          role="button"
          :aria-label="descExpanded ? t('detail.showLess') : t('detail.showMore')"
          :aria-expanded="descExpanded ? 'true' : 'false'"
          @click="descExpanded = !descExpanded"
        >
          {{ descExpanded ? t('detail.showLess') : t('detail.showMore') }}
        </text>
      </view>
    </view>

    <!-- Seller Card -->
    <view class="section seller-card" v-if="item.profile">
      <view class="seller-row" role="button" :aria-label="[item.profile.nickname, sellerJoined].filter(Boolean).join(' ')" @click="goSeller(item.user_id)">
        <UAvatar :src="item.profile.avatar_url" :owner="item.user_id" :fallback="defaultAvatarSrc" :alt="item.profile.nickname || 'avatar'" class="seller-avatar" />
        <view class="seller-info">
          <view class="seller-name-row">
            <text class="seller-name">{{ item.profile.nickname }}</text>
            <UBadge v-if="item.profile.is_illini_verified" variant="illini" :title="t('profile.illiniVerified')" :label="t('profile.illiniVerified')" />
          </view>
          <view v-if="soldCount > 0 || reviewCount > 0 || showReplyRate" class="seller-proof">
            <text v-if="soldCount > 0" class="sp-item"><text class="sp-strong">{{ soldCount }}</text> {{ t('detail.soldCount') }}</text>
            <text v-if="soldCount > 0 && (reviewCount > 0 || showReplyRate)" class="sp-dot">·</text>
            <text v-if="reviewCount > 0" class="sp-item"><text class="sp-strong">{{ avgRating }}/5</text> · {{ reviewCount }}</text>
            <text v-if="reviewCount > 0 && showReplyRate" class="sp-dot">·</text>
            <text v-if="showReplyRate" class="sp-item"><text class="sp-strong">{{ sellerResponse.rate }}%</text> {{ t('detail.replyRate') }}</text>
          </view>
          <text v-if="item.profile.status_text || item.profile.status_emoji" class="seller-status">
            <text v-if="item.profile.status_emoji" class="ss-emoji">{{ item.profile.status_emoji }}</text>
            <text v-if="item.profile.status_text" class="ss-text">{{ item.profile.status_text }}</text>
          </text>
          <text v-if="sellerJoined" class="seller-meta">{{ sellerJoined }}</text>
        </view>
        <view class="seller-arrow"></view>
      </view>
      <view class="stats-row">
        <view class="stat">
          <text class="stat-num">{{ item.view_count }}</text>
          <text class="stat-label">{{ tc('detail.views', item.view_count) }}</text>
        </view>
        <view class="stat">
          <text class="stat-num">{{ favCount }}</text>
          <text class="stat-label">{{ tc('detail.wants', favCount) }}</text>
        </view>
      </view>
    </view>

    <!-- Received reviews -->
    <view class="section reviews-section" v-if="sellerReviews.length > 0">
      <view class="reviews-head">
        <text class="section-label">{{ t('detail.sellerReviews') }}</text>
        <text class="reviews-meta">{{ avgRating }}/5 · {{ reviewCount }} {{ tc('detail.reviewsUnit', reviewCount) }}</text>
      </view>
      <view class="reviews-list u-stagger">
        <view v-for="r in displayedReviews" :key="r.id" class="review-card">
          <UAvatar :src="r.rater?.avatar_url" :owner="r.rater_id" :fallback="defaultAvatarSrc" :alt="r.rater?.nickname || 'avatar'" class="rv-avatar" lazy />
          <view class="rv-body">
            <view class="rv-head">
              <text class="rv-nick">{{ r.rater?.nickname || t('app.user') }}</text>
              <UBadge v-if="r.rater?.is_illini_verified" variant="illini" :title="t('profile.illiniVerified')" :aria-label="t('profile.illiniVerified')" :label="t('profile.verifiedShort')" />
              <text class="rv-stars">{{ r.stars }}/5</text>
              <text class="rv-time">· {{ formatTime(r.created_at) }}</text>
            </view>
            <text v-if="r.comment" class="rv-text">{{ r.comment }}</text>
          </view>
        </view>
      </view>
      <text v-if="reviewsError" class="reviews-error" role="alert">{{ t('error.loadFailed') }}</text>
      <view
        v-if="(!reviewsExpanded && sellerReviews.length > REVIEW_PREVIEW) || (reviewsExpanded && reviewsHasMore)"
        class="reviews-more"
        role="button"
        :tabindex="reviewsLoading ? -1 : 0"
        :aria-label="reviewsActionLabel"
        :aria-expanded="reviewsExpanded ? 'true' : 'false'"
        :aria-disabled="reviewsLoading ? 'true' : 'false'"
        @click="showMoreReviews"
      >
        <text>{{ reviewsActionLabel }}</text>
      </view>
    </view>

    <!-- Safety tip: sublet and ride advice only for the one who pays -->
    <view v-if="seesPaymentAdvice(item, currentUser?.id)" class="safety-tip">
      <UIcon name="shield" size="xs" color="text-muted" />
      <text class="st-text">{{ listingPaymentAdvice(item.category, t) }}</text>
    </view>

    <!-- More from seller -->
    <view class="section" v-if="sellerOtherItems.length > 0">
      <text class="section-label">{{ t('detail.moreFromSeller') }}</text>
      <scroll-view scroll-x class="more-scroll">
        <view class="more-list u-stagger">
          <view v-for="si in sellerOtherItems" :key="si.id" class="more-card" role="button" :aria-label="localize(si.title_i18n, si.title)" @click="goToOtherItem(si.id)">
            <image v-if="thumbUrl(si.images?.[0], 'list')" :src="thumbUrl(si.images?.[0], 'list')" :alt="localize(si.title_i18n, si.title)" class="mc-img" mode="aspectFill" lazy-load />
            <view v-else class="mc-img u-thumb-ph u-thumb-ph--fill"><text class="u-thumb-ph-seal sm">玉</text></view>
            <view class="mc-price-row">
              <text v-if="si.listing_type === 'wanted'" class="u-wanted-tag">{{ t('item.wanted') }}</text>
              <text :class="['mc-price', { free: si.listing_type !== 'wanted' && (!si.price || si.price === 0) }]">{{ listingPriceLabel(si, t) }}</text>
            </view>
            <text class="mc-title">{{ localize(si.title_i18n, si.title) }}</text>
            <ListingDetailsSummary :item="si" compact />
          </view>
        </view>
      </scroll-view>
    </view>

    <!-- Similar items -->
    <view class="section" v-if="similarItems.length > 0">
      <text class="section-label">{{ t('detail.similar') }}</text>
      <scroll-view scroll-x class="more-scroll">
        <view class="more-list u-stagger">
          <view v-for="si in similarItems" :key="si.id" class="more-card" role="button" :aria-label="localize(si.title_i18n, si.title)" @click="goToOtherItem(si.id)">
            <image v-if="thumbUrl(si.images?.[0], 'list')" :src="thumbUrl(si.images?.[0], 'list')" :alt="localize(si.title_i18n, si.title)" class="mc-img" mode="aspectFill" lazy-load />
            <view v-else class="mc-img u-thumb-ph u-thumb-ph--fill"><text class="u-thumb-ph-seal sm">玉</text></view>
            <view class="mc-price-row">
              <text v-if="si.listing_type === 'wanted'" class="u-wanted-tag">{{ t('item.wanted') }}</text>
              <text :class="['mc-price', { free: si.listing_type !== 'wanted' && (!si.price || si.price === 0) }]">{{ listingPriceLabel(si, t) }}</text>
            </view>
            <text class="mc-title">{{ localize(si.title_i18n, si.title) }}</text>
            <ListingDetailsSummary :item="si" compact />
          </view>
        </view>
      </scroll-view>
    </view>

    <!-- Action Bar: Buyer -->
    <view class="action-bar u-glass u-glass--hair-t" v-if="item.user_id !== currentUser?.id">
      <view class="fav-btn" role="button" :aria-label="isFav ? t('detail.saved') : t('detail.save')" @click="toggleFavorite">
        <image :src="isFav ? '/static/heart-filled.svg' : '/static/heart.svg'" alt="" class="icon-img" />
        <text class="fav-label">{{ isFav ? t('detail.saved') : t('detail.save') }}</text>
      </view>
      <view class="fav-btn" role="button" :aria-label="reported ? t('report.reported') : t('detail.report')" @click="onReport">
        <UIcon name="flag" :color="reported ? 'accent-good' : 'text-secondary'" />
        <text class="fav-label">{{ reported ? t('report.reported') : t('detail.report') }}</text>
      </view>
      <view v-if="item.status === 'sold' && canRate && !alreadyRated" class="chat-btn chat-btn-rate" role="button" :aria-label="t('rating.rateCounterparty')" @click="openRating">
        <text>{{ t('rating.rateCounterparty') }}</text>
      </view>
      <view v-else-if="item.status === 'sold' && alreadyRated" class="chat-btn chat-btn-disabled" aria-disabled="true">
        <text class="chat-btn-disabled-label">{{ t('rating.alreadyRated') }}</text>
      </view>
      <view v-else-if="item.status === 'sold'" class="chat-btn chat-btn-disabled" aria-disabled="true">
        <text class="chat-btn-disabled-label">{{ t('status.sold') }}</text>
      </view>
      <view v-else :class="['chat-btn', { disabled: contactingSeller }]" role="button" :aria-disabled="contactingSeller ? 'true' : 'false'" :aria-label="item.listing_type === 'wanted' ? t('detail.haveThis') : t('detail.chat')" @click="contactSeller">
        <text>{{ item.listing_type === 'wanted' ? t('detail.haveThis') : t('detail.chat') }}</text>
      </view>
    </view>
    <view class="action-bar u-glass u-glass--hair-t" v-else>
      <!-- #ifdef H5 -->
      <view v-if="item.status === 'active'" class="fav-btn" role="button" :aria-label="t('a11y.share')" @click="onShare">
        <UIcon name="share" color="text-secondary" />
        <text class="fav-label">{{ t('a11y.share') }}</text>
      </view>
      <template v-else>
      <!-- #endif -->
      <view class="fav-btn" role="button" :aria-label="isFav ? t('detail.saved') : t('detail.save')" @click="toggleFavorite">
        <image :src="isFav ? '/static/heart-filled.svg' : '/static/heart.svg'" alt="" class="icon-img" />
        <text class="fav-label">{{ isFav ? t('detail.saved') : t('detail.save') }}</text>
      </view>
      <!-- #ifdef H5 -->
      </template>
      <!-- #endif -->
      <view class="fav-btn" role="button" :aria-label="t('profile.edit')" @click="goEdit" v-if="item.status === 'active'">
        <UIcon name="edit" color="text-secondary" />
        <text class="fav-label">{{ t('profile.edit') }}</text>
      </view>
      <view class="fav-btn" role="button" :aria-label="t('detail.reserve')" @click="onMarkReserved" v-if="item.status === 'active'">
        <UIcon name="reserved" color="text-secondary" />
        <text class="fav-label">{{ t('detail.reserve') }}</text>
      </view>
      <view class="fav-btn" role="button" :aria-label="t('detail.unreserve')" @click="onUnreserve" v-if="item.status === 'reserved'">
        <UIcon name="reserved" color="accent-warn" />
        <text class="fav-label">{{ t('detail.unreserve') }}</text>
      </view>
      <view class="fav-btn" role="button" :aria-label="t('profile.undoSold')" @click="onUndoSold" v-if="item.status === 'sold' && undoableSale && !alreadyRated">
        <UIcon name="refresh" color="text-secondary" />
        <text class="fav-label">{{ t('profile.undoSold') }}</text>
      </view>
      <view v-if="item.status === 'sold' && canRate && !alreadyRated" class="chat-btn chat-btn-rate" role="button" :aria-label="t('rating.rateCounterparty')" @click="openRating">
        <text>{{ t('rating.rateCounterparty') }}</text>
      </view>
      <view v-else-if="item.status === 'sold' && alreadyRated" class="chat-btn chat-btn-disabled" aria-disabled="true">
        <text class="chat-btn-disabled-label">{{ t('rating.alreadyRated') }}</text>
      </view>
      <view v-else-if="item.status === 'sold'" class="chat-btn chat-btn-disabled" aria-disabled="true">
        <text class="chat-btn-disabled-label">{{ t('status.sold') }}</text>
      </view>
      <view v-else class="chat-btn chat-btn-confirm" role="button" :aria-label="t('profile.markSold')" @click="onMarkSold">
        <text>{{ t('profile.markSold') }}</text>
      </view>
    </view>
  </view>

  <view v-else-if="loadError" class="not-found-page has-sidebar" :class="mpThemeClass" :style="mpChrome" role="alert" aria-live="assertive">
    <view class="nf-back" role="button" :aria-label="t('a11y.back')" @click="goBack"><UIcon name="chevron-left" size="xs" color="accent-primary" /></view>
    <view class="nf-icon"></view>
    <text class="nf-title" role="heading" aria-level="1">{{ t('error.loadFailed') }}</text>
    <text class="nf-sub">{{ t('error.actionFailed') }}</text>
    <view class="nf-btn" role="button" :aria-label="t('home.retry')" @click="loadDetailForCurrentAccount">{{ t('home.retry') }}</view>
  </view>

  <view v-else-if="notFound" class="not-found-page has-sidebar" :class="mpThemeClass" :style="mpChrome">
    <view class="nf-back" role="button" :aria-label="t('a11y.back')" @click="goBack"><UIcon name="chevron-left" size="xs" color="accent-primary" /></view>
    <view class="nf-icon"></view>
    <text class="nf-title" role="heading" aria-level="1">{{ t('detail.notFoundTitle') }}</text>
    <text class="nf-sub">{{ t('detail.notFoundSub') }}</text>
    <view class="nf-btn" role="button" :aria-label="t('detail.backHome')" @click="goHome">{{ t('detail.backHome') }}</view>
  </view>

  <!-- Loading state -->
  <view v-else class="loading-page has-sidebar" :class="mpThemeClass" :style="mpChrome">
    <view class="loading-spinner"></view>
    <text class="loading-text" role="heading" aria-level="1">{{ t('home.loading') }}</text>
  </view>

  <!-- The rating sheet renders after the page-state roots on purpose. It
       used to sit between `v-if="item"` and `v-else-if="loadError"`, which
       silently re-pointed the whole else-chain at `item && showRating`: a
       fully loaded listing fell through to the `v-else` and painted a second
       screen of spinner below the content. Both sheet nodes are position:
       fixed with their own z-index, so their place in the DOM is free. -->
  <view v-if="showRating" class="sheet-mask u-mask-in" @click="closeRating"></view>
  <view
    v-if="item && showRating"
    class="rating-sheet open"
    role="dialog"
    aria-modal="true"
    :aria-label="t('rating.title')"
    ref="ratingDialogEl"
  >
    <view class="rs-header">
      <text class="rs-title">{{ t('rating.title') }}</text>
      <view class="rs-close" role="button" tabindex="0" :aria-label="t('a11y.close')" @click="closeRating"><UIcon name="close" size="xs" color="currentColor" aria-hidden="true" /></view>
    </view>
    <text class="rs-prompt">{{ t('rating.prompt').replace('{name}', ratingTargetName || t('app.user')) }}</text>
    <view class="rs-stars" role="radiogroup" :aria-label="t('rating.title')">
      <view
        v-for="n in 5"
        :key="n"
        :class="['rs-star', { on: ratingStars >= n }]"
        role="radio"
        :aria-checked="ratingStars === n ? 'true' : 'false'"
        :aria-label="t('rating.starAria', { n })"
        :tabindex="ratingStars === n || (ratingStars === 0 && n === 1) ? 0 : -1"
        @click="selectRatingStar(n)"
        @keydown="onRatingStarKeydown($event, n)"
      >{{ n }}</view>
    </view>
    <textarea
      v-model="ratingComment"
      :placeholder="t('rating.commentPh')"
      :aria-label="t('rating.commentPh')"
      maxlength="500"
      class="rs-textarea"
    />
    <view
      :class="['rs-submit', { disabled: ratingStars === 0 || ratingSubmitting }]"
      role="button"
      :aria-disabled="ratingStars === 0 || ratingSubmitting ? 'true' : 'false'"
      :aria-label="t('rating.submit')"
      @click="onSubmitRating"
    >
      <text>{{ t('rating.submit') }}</text>
    </view>
  </view>
</template>

<script setup lang="ts">
import ListingDetailsSummary from '../../components/ListingDetailsSummary.vue'
import { hasCategoryDetails, listingPastNote, listingPaymentAdvice, notOverConditions, seesPaymentAdvice, validListingDate } from '../../utils/listingDetails'
import { campusDateStringNoIntl } from '../../utils/campusTime'
// uni-app forwards the `?id=` route query as a component attribute on H5.
// This page intentionally has multiple root nodes (sidebar, toast, and the
// mutually exclusive content/error/loading roots), so Vue cannot inherit that
// attribute and otherwise emits a warning on every detail navigation.
defineOptions({ inheritAttrs: false })

import { mpChromeVars, mpThemeClass } from '../../composables/useMpChrome'
const mpChrome = mpChromeVars()
// #ifndef H5
import AppToast from '../../components/AppToast.vue'
// #endif
import { ref } from 'vue'
import { onLoad, onShareAppMessage, onShareTimeline, onShow } from '@dcloudio/uni-app'
import { useItems, savedListing } from '../../composables/useItems'
import { useHistory } from '../../composables/useHistory'
import { useSupabase } from '../../composables/useSupabase'
import { useAuth } from '../../composables/useAuth'
import { useMessages, openConversationPage } from '../../composables/useMessages'
import { useFavorites } from '../../composables/useFavorites'
import { useI18n } from '../../composables/useI18n'
import { stopIfRestricted } from '../../composables/useRestriction'
import { useModeration } from '../../composables/useModeration'
import { askReportNote } from '../../utils/reportNote'
import { useTheme } from '../../composables/useTheme'
import { useDomKeydown } from '../../composables/useDomKeydown'
import type { Item, Rating, TransactionRatingEligibility } from '../../types'

import { formatTime, formatJoinMonth, haptic, formatPrice, listingPriceLabel, shareListing, navigateBackOr, thumbUrl, friendlyErrorMessage } from '../../utils'
import { readNaturalDims } from '../../utils/imgStyle'
import type { ImageDim } from '../../types'
import { localizeLocation, pickupTier } from '../../composables/useCampusSpots'
import { useRatings } from './useRatings'
import { createOwnedLoading } from '../../composables/ownedLoading'
import { useTranslate } from '../../composables/useTranslate'
import { detectsAsForeign } from '../../composables/i18n/format'
import { computed, onUnmounted, watch, nextTick, getCurrentInstance } from 'vue'
import UBadge from '../../components/UBadge.vue'
import UAvatar from '../../components/UAvatar.vue'
import UIcon from '../../components/UIcon.vue'
// #ifdef H5
import AppSidebar from '../../components/AppSidebar.vue'
import LanguageToggle from '../../components/LanguageToggle.vue'
// #endif
import { captureException } from '../../utils/sentry'
import {
  captureAccountRequest,
  isAccountRequestCurrent,
  onAccountTransition,
  type AccountRequestToken,
} from '../../composables/accountScope'
import { readKept, writeKept } from '../../composables/keptInput'
import { resolveHtmlElement } from '../../utils/domElement'

const { t, tc, lang, localize } = useI18n()
const { isDark } = useTheme()
const defaultAvatarSrc = computed(() =>
  isDark.value ? '/static/default-avatar-dark.svg' : '/static/default-avatar.svg'
)
const {
  fetchItem,
  updateItemStatus,
  fetchItemSaleCandidates,
  markItemSold,
  markItemSoldWithoutBuyer,
  undoableItemSale,
  undoItemSale,
} = useItems()
const { addToHistory } = useHistory()
const { supabase } = useSupabase()
const { currentUser, authState, requireAuth, awaitAuthReady } = useAuth()
const { getOrCreateConversation } = useMessages()
const { isFavorited: checkFavorited, toggleFavorite: doToggleFavorite, loadMyFavorites } = useFavorites()
const { reportTarget, ensureLoaded: ensureBlockedLoaded, blockedIds } = useModeration()

const item = ref<Item | null>(null)
const sellerJoined = computed(() => {
  const month = formatJoinMonth(item.value?.profile?.created_at, lang.value)
  return month ? t('detail.sellerJoined', { month }) : ''
})
// images is a nullable TEXT[] column (DEFAULT '{}' only applies on omitted
// INSERT, not an explicit NULL), so guard it once — the carousel read
// item.images.length directly and would throw + white-screen on a null row.
const imgs = computed<string[]>(() => item.value?.images || [])
const sellerOtherItems = ref<Item[]>([])
const similarItems = ref<Item[]>([])
const isFav = ref(false)
const favCount = ref(0)
const currentImg = ref(0)
const galleryReadyIndexes = ref<number[]>([])
const descExpanded = ref(false)
const notFound = ref(false)
const loadError = ref(false)
const translated = ref(false)
const originalShown = ref(false)
const translationBusy = ref(false)
let translationEpoch = 0
const detailItemId = ref('')
let detailLoadEpoch = 0
const reportLoading = createOwnedLoading()
const contactingSeller = ref(false)
let contactSellerOperationEpoch = 0

function neighboringGalleryIndexes(index: number, length: number): number[] {
  if (length <= 0) return []
  if (length <= 3) return Array.from({ length }, (_, i) => i)
  return [
    (index - 1 + length) % length,
    index % length,
    (index + 1) % length,
  ]
}

function prepareGalleryNeighbors(index: number) {
  const length = imgs.value.length
  const next = new Set(galleryReadyIndexes.value)
  for (const candidate of neighboringGalleryIndexes(index, length)) next.add(candidate)
  galleryReadyIndexes.value = [...next].sort((a, b) => a - b)
}

function galleryImageReady(index: number): boolean {
  return galleryReadyIndexes.value.includes(index)
}

function stepGallery(direction: number) {
  const total = imgs.value.length
  if (total < 2) return
  currentImg.value = (currentImg.value + direction + total) % total
  prepareGalleryNeighbors(currentImg.value)
}

function onGalleryKeydown(event: KeyboardEvent) {
  const total = imgs.value.length
  if (total < 2) return
  let next = currentImg.value
  if (event.key === 'ArrowLeft') next -= 1
  else if (event.key === 'ArrowRight') next += 1
  else if (event.key === 'Home') next = 0
  else if (event.key === 'End') next = total - 1
  else return
  event.preventDefault()
  // circular, matching the swiper's own wrap-around
  currentImg.value = (next + total) % total
  prepareGalleryNeighbors(currentImg.value)
}

function onGalleryChange(event: any) {
  const next = Number(event?.detail?.current)
  if (!Number.isInteger(next) || next < 0 || next >= imgs.value.length) return
  currentImg.value = next
  prepareGalleryNeighbors(next)
}

// The same listing with more or fewer photos (a saved edit) stays on the photo shown, or on its new last one;
// another listing opens at its first photo.
watch([() => item.value?.id, () => imgs.value.length], ([id, length], before) => {
  currentImg.value = before && id === before[0] ? Math.min(currentImg.value, Math.max(0, length - 1)) : 0
  galleryReadyIndexes.value = neighboringGalleryIndexes(currentImg.value, length)
}, { immediate: true })

/*
 * Two layers of content localization are in play:
 *   1. Pre-translated i18n map (items.title_i18n / description_i18n) —
 *      populated at publish time (migration 015). This is what most
 *      users see once the async translator has run.
 *   2. On-demand "A文" toggle — still supported for legacy rows where
 *      the i18n map is missing, and as a "retry with AI" escape hatch.
 *
 * displayTitle / displayDescription collapse the two layers into one
 * template-readable string: if user hit A文 we show the live translation;
 * otherwise we show localize(i18n map, original) which cleanly falls
 * back to the author's original text when no translation exists.
 */
const displayTitle = computed(() => {
  if (!item.value) return ''
  if (originalShown.value) return item.value.title
  if (translated.value && translatedTitle.value) return translatedTitle.value
  return localize(item.value.title_i18n, item.value.title)
})
const displayDescription = computed(() => {
  if (!item.value) return ''
  if (originalShown.value) return item.value.description
  if (translated.value && translatedDesc.value) return translatedDesc.value
  return localize(item.value.description_i18n, item.value.description)
})

// Whether the clamp cuts the description as it is shown: in the page's width, in its language.
const descEl = ref<unknown>(null)
const descClipped = ref(false)
function measureDescription() {
  // Read to its end, the description keeps its button, and the button its focus.
  if (descExpanded.value) return
  // #ifdef H5
  const element = resolveHtmlElement(descEl.value)
  descClipped.value = !!element && element.scrollHeight > element.clientHeight + 1
  // #endif
  // #ifndef H5
  const text = displayDescription.value || ''
  descClipped.value = text.length > 45 || text.split('\n').length > 3
  // #endif
}
watch([displayDescription, descExpanded], () => { void nextTick(measureDescription) })
// Under another page, as under the editor whose edit it shows, the description has no size to measure.
onShow(() => { void nextTick(measureDescription) })
watch(lang, () => { descExpanded.value = false })

const displayLocation = computed(() =>
  localizeLocation(item.value?.location, lang.value as 'en' | 'zh')
)

const pickupBadge = computed(() => {
  const tier = pickupTier(item.value?.location, item.value?.location_verified)
  if (!tier) return null
  return { spot: tier === 'spot', label: t(tier === 'spot' ? 'pickup.safeSpot' : 'pickup.verifiedPickup') }
})

/*
 * Render-side safety net for the hero carousel.
 *
 * Same pattern as pages/index/index.vue + pages/post/index.vue: when
 * the DB-persisted image_dimensions are empty, we fall back to a
 * locally-measured cache that fills in via @load. Swiper height stays
 * frozen on slot 0 (xianyu contract, avoids mid-gesture viewport
 * jumps), so only measuredDims[0] actually drives sizing — but we
 * populate every slot we see decoded so the data is there if the
 * height-freeze rule ever relaxes.
 */
const measuredDims = ref<ImageDim[]>([])

function effectiveDims(): ImageDim[] | null {
  const fromDb = item.value?.image_dimensions
  if (Array.isArray(fromDb) && fromDb.length > 0 && fromDb.some((d) => d && d.w > 0 && d.h > 0)) {
    return fromDb
  }
  return measuredDims.value.length > 0 ? measuredDims.value : null
}

function onHeroImgLoad(e: any, i: number) {
  const fromDb = item.value?.image_dimensions
  if (Array.isArray(fromDb) && fromDb[i] && fromDb[i].w > 0 && fromDb[i].h > 0) return
  const natural = readNaturalDims(e)
  if (!natural) return
  const next = measuredDims.value.slice()
  next[i] = natural
  measuredDims.value = next
}

/*
 * Hero-carousel height.
 *
 * uni-app <swiper> needs a concrete height. We size it from the FIRST
 * image's dims (DB-persisted from migration 014, with @load fallback
 * for empty-DB rows) — not the currently visible slide — so swiping
 * from a 4:5 portrait to a 3:4 landscape doesn't shrink the swiper
 * mid-gesture. Xianyu / Taobao both freeze the carousel height on
 * image[0]; subsequent slides letterbox via aspectFit.
 *
 * Fallback: no dims anywhere → 4/5 (the most common vertical-phone
 * aspect). Safety net: max-height 70vh so a 9:16 portrait can't eat
 * the whole viewport and push the price/title below the fold.
 */
// Freeze to the cover image. A wide screenshot later in the gallery must not
// squeeze the main product photo into a shallow strip on a phone.
function bestAspect(dims: ImageDim[] | null): number | null {
  const first = dims?.[0]
  if (!first?.w || !first?.h) return null
  return Math.max(0.6, Math.min(first.w / first.h, 1.8))
}

/*
 * Concrete px height, not CSS negotiation. The old aspect-ratio +
 * max-height:70vh combo hit a WebKit quirk on tall images: the box gets
 * clamped to 70vh, but uni-swiper's internal height:100% chain resolves
 * against the UNCLAMPED aspect height — the extra image height painted
 * out the bottom (overflow:visible) and bled below the info card
 * (Eric device report 07-13). Measuring the container and doing the
 * min() in JS gives every engine (and the mp swiper, which prefers
 * concrete heights anyway) the same number.
 */
const heroBoxW = ref(0)
const winH = ref(0)
const instance = getCurrentInstance()

function measureHero() {
  try { winH.value = uni.getSystemInfoSync().windowHeight } catch { /* keep 0 */ }
  uni.createSelectorQuery().in(instance?.proxy)
    .select('.img-area')
    .boundingClientRect((rect) => {
      const r = rect as UniApp.NodeInfo | null
      if (r && r.width) heroBoxW.value = r.width
    })
    .exec()
}

const swiperStyle = computed(() => {
  // Text-only and wanted listings have no photo to justify a full-height hero.
  if (imgs.value.length === 0) return { height: '128px' }
  const ratio = bestAspect(effectiveDims()) ?? (4 / 5)
  if (!heroBoxW.value || !winH.value) {
    return { aspectRatio: String(ratio), maxHeight: '70vh', height: 'auto' }
  }
  return { height: `${Math.round(Math.min(heroBoxW.value / ratio, winH.value * 0.7))}px` }
})

const { submitRating, getEligibility, fetchForUser } = useRatings()
const showRating = ref(false)
const ratingDialogEl = ref<unknown>(null)
useDomKeydown(ratingDialogEl, onRatingDialogKeydown)
const ratingStars = ref(0)
const ratingComment = ref('')
const ratingSubmitting = ref(false)
const alreadyRated = ref(false)
const ratingTargetId = ref('')
const ratingTargetName = ref('')
let ratingReturnFocus: HTMLElement | null = null
// D-75 item 27: a rating half written stays in this browser for the account, by listing, until it
// is stored. Closing the sheet keeps it as it is. It names whom it was written for, because a sale
// can be taken back and the listing sold to somebody else.
let ratingKeepToken: AccountRequestToken | null = null
watch([ratingStars, ratingComment], ([stars, text]) => {
  if (!showRating.value || !item.value) return
  writeKept(ratingKeepToken, `rating:${item.value.id}`, stars || text ? { text, stars, rateeId: ratingTargetId.value } : null)
})
// The server returns a counterparty only to the two parties in the exact deal
// selected by the item owner. Merely having another conversation is not enough.
const canRate = ref(false)
const reported = ref(false)
// The sale of this listing its owner can still take back, as the server named it, or ''.
const undoableSale = ref('')
// Which sale the page's questions to the server are about. The status cannot tell them apart: sold,
// taken back and sold again is sold before and after.
let saleEpoch = 0

/* Who may rate whom is read from the server and only ever painted here. */
function applyRatingEligibility(ratingEligibility: TransactionRatingEligibility) {
  alreadyRated.value = ratingEligibility.already_rated
  canRate.value = ratingEligibility.eligible && !!ratingEligibility.ratee_id
  ratingTargetId.value = ratingEligibility.ratee_id || ''
  ratingTargetName.value = ratingEligibility.ratee_nickname || ''
}

// The listing is read anew, sold, taken back, or was sold again elsewhere: what the page knew about
// its sale is over, and an answer asked for before now no longer counts. A rating sheet still open is
// about that sale's buyer: it closes, and nothing written in it stays for the next one.
function forgetSale() {
  saleEpoch += 1
  undoableSale.value = ''
  if (showRating.value && item.value) {
    writeKept(ratingKeepToken, `rating:${item.value.id}`, null)
    closeRating()
    ratingStars.value = 0
    ratingComment.value = ''
  }
  applyRatingEligibility({ eligible: false, ratee_id: null, ratee_nickname: null, already_rated: false })
}

/*
 * Seller social proof (v5 detail). Reviews + sold-count are read straight
 * from public data (ratings are public; sold items are listed), so they're
 * RLS-safe to fetch for any seller. Review summaries use the profile's
 * aggregates, matching the seller page. Received reviews expand in place.
 *
 * Seller reply-rate (the kit's "95% 回复") IS shown now: computing it needs
 * another user's conversation/message rows (RLS blocks that client-side), so
 * migration 053 denormalizes it onto profiles via trigger and exposes it
 * through the public profiles SELECT grant. See sellerResponse below.
 */
const REVIEW_FETCH = 50
const REVIEW_PREVIEW = 6
const sellerReviews = ref<Rating[]>([])
const reviewsExpanded = ref(false)
const reviewsLoading = ref(false)
const reviewsError = ref(false)
const reviewsHasMore = ref(false)
const soldCount = ref(0)
// Seller reply-rate — denormalized onto profiles by migration 053 (RLS blocks
// reading others' messages client-side). Hidden below a small sample so a
// "100% off 1 chat" can't masquerade as a strong signal.
const sellerResponse = ref<{ rate: number; sample: number }>({ rate: 0, sample: 0 })
const showReplyRate = computed(() => sellerResponse.value.sample >= 5)
const reviewCount = computed(() => item.value?.profile?.rating_count ?? 0)
const avgRating = computed(() => (item.value?.profile?.avg_rating ?? 0).toFixed(1))
const displayedReviews = computed(() => reviewsExpanded.value
  ? sellerReviews.value
  : sellerReviews.value.slice(0, REVIEW_PREVIEW))
const reviewsActionLabel = computed(() => reviewsLoading.value
  ? t('home.loading')
  : reviewsError.value ? t('home.retry')
    : reviewsExpanded.value ? t('detail.moreReviews')
      : t('detail.seeAllReviews').replace('{n}', String(reviewCount.value)))

async function showMoreReviews() {
  if (!item.value || reviewsLoading.value) return
  if (!reviewsExpanded.value) {
    reviewsExpanded.value = true
    return
  }
  if (!reviewsHasMore.value) return
  const requestEpoch = detailLoadEpoch
  const accountToken = currentUser.value ? captureAccountRequest(currentUser.value.id) : null
  const sellerId = item.value.user_id
  const before = sellerReviews.value[sellerReviews.value.length - 1]
  reviewsLoading.value = true
  reviewsError.value = false
  try {
    const rows = await fetchForUser(sellerId, REVIEW_FETCH, before)
    if (!detailRequestIsCurrent(accountToken, requestEpoch)) return
    const loadedIds = new Set(sellerReviews.value.map(review => review.id))
    sellerReviews.value = [...sellerReviews.value, ...rows.filter(review => !loadedIds.has(review.id))]
    reviewsHasMore.value = rows.length === REVIEW_FETCH
  } catch (readError) {
    if (!detailRequestIsCurrent(accountToken, requestEpoch)) return
    reviewsError.value = true
    reportSellerProofFailure('detail.seller_reviews', readError)
  } finally {
    if (detailRequestIsCurrent(accountToken, requestEpoch)) reviewsLoading.value = false
  }
}

async function openRating() {
  await awaitAuthReady()
  if (!requireAuth() || stopIfRestricted()) return
  if (!item.value || !currentUser.value || !canRate.value || !ratingTargetId.value) return
  if (typeof document !== 'undefined' && document.activeElement instanceof HTMLElement) {
    ratingReturnFocus = document.activeElement
  }
  showRating.value = true
  ratingKeepToken = captureAccountRequest(currentUser.value.id)
  const kept = readKept(ratingKeepToken, `rating:${item.value.id}`)
  const forThisPerson = kept?.rateeId === ratingTargetId.value
  ratingStars.value = forThisPerson ? kept?.stars ?? 0 : 0
  ratingComment.value = forThisPerson ? kept?.text ?? '' : ''
  nextTick(() => {
    if (typeof document === 'undefined') return
    document.querySelector<HTMLElement>('.rating-sheet .rs-close')?.focus()
  })
}

function closeRating() {
  showRating.value = false
  const target = ratingReturnFocus
  ratingReturnFocus = null
  nextTick(() => target?.focus())
}

function selectRatingStar(stars: number, moveFocus = false) {
  ratingStars.value = stars
  if (!moveFocus) return
  nextTick(() => {
    if (typeof document === 'undefined') return
    document.querySelectorAll<HTMLElement>('.rating-sheet [role="radio"]')[stars - 1]?.focus()
  })
}

function onRatingStarKeydown(event: KeyboardEvent, current: number) {
  let next = current
  if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = current === 5 ? 1 : current + 1
  else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = current === 1 ? 5 : current - 1
  else if (event.key === 'Home') next = 1
  else if (event.key === 'End') next = 5
  else if (event.key !== 'Enter' && event.key !== ' ' && event.key !== 'Spacebar') return
  event.preventDefault()
  selectRatingStar(next, true)
}

function onRatingDialogKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    event.preventDefault()
    closeRating()
    return
  }
  if (event.key !== 'Tab' || typeof document === 'undefined') return
  const dialog = event.currentTarget as HTMLElement | null
  if (!dialog) return
  const focusable = Array.from(dialog.querySelectorAll<HTMLElement>(
    'textarea, [role="button"]:not([aria-disabled="true"]), [role="radio"]:not([tabindex="-1"]), [tabindex]:not([tabindex="-1"])',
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

async function onSubmitRating() {
  if (!item.value || !currentUser.value || !ratingTargetId.value || ratingStars.value === 0 || ratingSubmitting.value) return
  const accountToken = captureAccountRequest(currentUser.value.id)
  const actionEpoch = detailLoadEpoch
  const itemId = item.value.id
  ratingSubmitting.value = true
  try {
    await submitRating({
      rateeId: ratingTargetId.value,
      itemId: item.value.id,
      stars: ratingStars.value,
      comment: ratingComment.value,
      accountToken,
    })
    if (!isAccountRequestCurrent(accountToken)) return
    // Stored: nothing is kept for that listing any more, also when the page shows something else by now.
    writeKept(accountToken, `rating:${itemId}`, null)
    if (actionEpoch !== detailLoadEpoch || item.value?.id !== itemId) return
    alreadyRated.value = true
    closeRating()
    uni.showToast({ title: t('rating.submitted'), icon: 'success' })
  } catch (err: any) {
    if (actionEpoch !== detailLoadEpoch || !isAccountRequestCurrent(accountToken)) return
    uni.showToast({
      title: friendlyErrorMessage(err, lang.value as 'en' | 'zh'),
      icon: 'none',
      duration: 2500,
    })
  } finally {
    if (actionEpoch === detailLoadEpoch && isAccountRequestCurrent(accountToken)) ratingSubmitting.value = false
  }
}

const { translateResult } = useTranslate()
const translatedTitle = ref('')
const translatedDesc = ref('')
const translationRelevant = computed(() => !!item.value && (
  detectsAsForeign(item.value.title, lang.value) || detectsAsForeign(item.value.description || '', lang.value)
))
const translationUnavailable = computed(() => !!item.value && (
  detectsAsForeign(displayTitle.value, lang.value) || detectsAsForeign(displayDescription.value || '', lang.value)
))
const translationActionLabel = computed(() => translationBusy.value ? t('detail.translating')
  : originalShown.value ? t('detail.showTranslation')
  : !translationUnavailable.value ? t('detail.showOriginal') : t('a11y.translate'))

async function toggleTranslate() {
  if (translationBusy.value || !item.value) return
  if (originalShown.value) { originalShown.value = false; return }
  if (!translationUnavailable.value) { originalShown.value = true; return }
  const entryItem = item.value
  const entryEpoch = detailLoadEpoch
  await awaitAuthReady()
  if (!alive || entryEpoch !== detailLoadEpoch || item.value !== entryItem || !requireAuth()) return
  const accountToken = captureAccountRequest(currentUser.value!.id)
  const target = lang.value === 'en' ? 'en' : 'zh'
  const requestEpoch = ++translationEpoch
  translationBusy.value = true
  const current = () => alive && requestEpoch === translationEpoch && entryEpoch === detailLoadEpoch
    && item.value === entryItem && lang.value === target && isAccountRequestCurrent(accountToken)
  try {
    const translateField = (text: string, existing: string) => !detectsAsForeign(existing, target)
      ? Promise.resolve({ text: existing, verified: true }) : translateResult(text, target)
    const [title, desc] = await Promise.all([
      translateField(entryItem.title, displayTitle.value),
      translateField(entryItem.description || '', displayDescription.value || ''),
    ])
    if (!current()) return
    if (title.verified) translatedTitle.value = title.text
    if (desc.verified) translatedDesc.value = desc.text
    translated.value = title.verified || desc.verified
    if (!title.verified || !desc.verified) uni.showToast({ title: t('detail.translationFailed'), icon: 'none' })
  } finally {
    if (current()) translationBusy.value = false
  }
}

function resetDetailTranslation() {
  translationEpoch++
  translationBusy.value = false
  originalShown.value = false
  translated.value = false
  translatedTitle.value = ''
  translatedDesc.value = ''
}
watch(lang, resetDetailTranslation)

// An edit of this listing that was stored shows here at once, without reading the listing again.
// Only what an edit can change is taken from it: an edit never changes the status, so the status and
// the sale or reservation stay as this page has them, also one confirmed here while the edit's answer
// was still out. The answer of the edit carries no profile of the seller.
watch(savedListing, (saved) => {
  const shown = item.value
  if (!saved || !shown || saved.id !== shown.id) return
  const photosChanged = (saved.images || []).join('\n') !== (shown.images || []).join('\n')
  item.value = {
    ...shown,
    title: saved.title,
    description: saved.description,
    price: saved.price,
    category: saved.category,
    condition: saved.condition,
    location: saved.location,
    location_verified: saved.location_verified,
    location_checked_at: saved.location_checked_at,
    images: saved.images,
    image_dimensions: saved.image_dimensions,
    negotiable: saved.negotiable,
    listing_details: saved.listing_details,
    title_i18n: saved.title_i18n,
    description_i18n: saved.description_i18n,
    source_lang: saved.source_lang,
    updated_at: saved.updated_at,
  }
  resetDetailTranslation()
  if (photosChanged || saved.description !== shown.description) descExpanded.value = false
  if (!photosChanged) return
  measuredDims.value = []
  void nextTick(() => measureHero())
})

let alive = true
function detailRequestIsCurrent(accountToken: AccountRequestToken | null, requestEpoch: number): boolean {
  return alive
    && requestEpoch === detailLoadEpoch
    && (!accountToken || isAccountRequestCurrent(accountToken))
}

function resetDetailAccountState() {
  detailLoadEpoch += 1
  contactSellerOperationEpoch += 1
  contactingSeller.value = false
  item.value = null
  sellerOtherItems.value = []
  similarItems.value = []
  sellerReviews.value = []
  isFav.value = false
  favCount.value = 0
  alreadyRated.value = false
  canRate.value = false
  undoableSale.value = ''
  ratingTargetId.value = ''
  ratingTargetName.value = ''
  showRating.value = false
  ratingStars.value = 0
  ratingComment.value = ''
  ratingSubmitting.value = false
  reported.value = false
  notFound.value = false
  loadError.value = false
  resetDetailTranslation()
  measuredDims.value = []
  reportLoading.cancel()
}

const stopAccountTransitionListener = onAccountTransition(() => {
  resetDetailAccountState()
  void Promise.resolve().then(() => loadDetailForCurrentAccount())
})

onUnmounted(() => {
  alive = false
  detailLoadEpoch += 1
  reportLoading.cancel()
  stopAccountTransitionListener()
})

// #ifdef H5
/* Desktop window resize / rotation changes the hero column width. */
const onHeroResize = () => {
  measureHero()
  void nextTick(measureDescription)
}
if (typeof window !== 'undefined') window.addEventListener('resize', onHeroResize)
onUnmounted(() => { if (typeof window !== 'undefined') window.removeEventListener('resize', onHeroResize) })
// #endif

/*
 * The seller's history — sales, rating, reply rate — is read alongside the item,
 * and every one of those reads may fail quietly, because a listing is still
 * worth showing without them. That is right for one buyer and wrong for us: a
 * broken grant on `ratings` would strip every seller's history at once, each
 * element is gated on `> 0` so nothing would look amiss, and this page reported
 * nothing anywhere. The message is constant so Sentry groups by it and the
 * repeat count is the signal.
 */
function reportSellerProofFailure(source: string, readError: unknown): void {
  // #ifdef H5
  captureException(new Error('detail: a seller-proof read failed and rendered as no history'), {
    tags: { source, error_name: (readError as any)?.code || (readError as any)?.name || '' },
    level: 'warning',
  })
  // #endif
}

async function loadDetailForCurrentAccount() {
  const id = detailItemId.value
  if (!id) {
    loadError.value = false
    notFound.value = true
    return
  }
  const requestEpoch = ++detailLoadEpoch
  forgetSale()
  item.value = null
  sellerReviews.value = []
  reviewsExpanded.value = false
  reviewsLoading.value = false
  reviewsError.value = false
  reviewsHasMore.value = false
  notFound.value = false
  loadError.value = false
  try {
    // Favorite/rating membership is account-scoped. A hard-refresh deep link
    // used to run these conditionals against the pre-hydration null profile
    // and never repair the missing private state for the rest of the visit.
    await awaitAuthReady()
    if (!alive || requestEpoch !== detailLoadEpoch) return
    const accountToken = currentUser.value
      ? captureAccountRequest(currentUser.value.id)
      : null
    if (accountToken && !isAccountRequestCurrent(accountToken)) return
    const [, itemData, moderationGate] = await Promise.all([
      accountToken ? loadMyFavorites(accountToken.userId) : Promise.resolve(),
      fetchItem(id),
      accountToken ? ensureBlockedLoaded() : Promise.resolve(null),
    ])
    if (!detailRequestIsCurrent(accountToken, requestEpoch)) return
    if (moderationGate && !moderationGate.ok) throw new Error('moderation_gate_unavailable')
    if (blockedIds.value.has(itemData.user_id)) {
      notFound.value = true
      return
    }
    item.value = itemData
    /* .img-area only exists once item renders; measure right after. */
    nextTick(() => measureHero())
    addToHistory(itemData)
    isFav.value = checkFavorited(id)
    // favorites SELECT is own-row RLS, so a direct COUNT would report only
    // this viewer's 0/1 membership. The listing counter is the public,
    // trigger-maintained aggregate intended for display.
    favCount.value = Math.max(0, itemData.favorite_count || 0)

    const needsRatingEligibility = itemData.status === 'sold' && !!accountToken
    const askedAbout = saleEpoch
    if (needsRatingEligibility && itemData.user_id === accountToken!.userId) {
      void loadUndoEntry(itemData.id, accountToken!, () => detailRequestIsCurrent(accountToken, requestEpoch))
    }
    // Neither row offers a listing that is over: the table leaves out what ended before today,
    // and listingPastNote below what is over by now.
    const [rides, rentals] = notOverConditions(campusDateStringNoIntl(new Date()))

    const [ratingEligibility, otherItemsRes, simItemsRes, reviewsRes, soldCountRes, respRes] = await Promise.all([
      needsRatingEligibility
        ? getEligibility(itemData.id, accountToken!).catch(() => ({
            eligible: false,
            ratee_id: null,
            ratee_nickname: null,
            already_rated: false,
          }))
        : Promise.resolve({ eligible: false, ratee_id: null, ratee_nickname: null, already_rated: false }),
      supabase
        .from('items').select('id, title, title_i18n, price, category, listing_details, images, image_dimensions, listing_type')
        .eq('user_id', itemData.user_id).eq('status', 'active')
        .neq('id', itemData.id).or(rides).or(rentals)
        .order('created_at', { ascending: false }).limit(12),
      supabase
        .from('items').select('id, title, title_i18n, price, category, listing_details, images, image_dimensions, user_id, listing_type')
        .eq('category', itemData.category).eq('status', 'active')
        .neq('id', itemData.id).neq('user_id', itemData.user_id).or(rides).or(rentals)
        .order('created_at', { ascending: false }).limit(12),
      fetchForUser(itemData.user_id, REVIEW_FETCH).catch((readError) => {
        reportSellerProofFailure('detail.seller_reviews', readError)
        return [] as Rating[]
      }),
      supabase
        .from('items').select('id', { count: 'exact', head: true })
        .eq('user_id', itemData.user_id).eq('status', 'sold'),
      supabase
        .from('profiles').select('response_rate, response_sample')
        .eq('id', itemData.user_id).single(),
    ])

    if (!detailRequestIsCurrent(accountToken, requestEpoch)) return
    if (askedAbout === saleEpoch) applyRatingEligibility(ratingEligibility)
    sellerReviews.value = reviewsRes || []
    reviewsHasMore.value = sellerReviews.value.length === REVIEW_FETCH
    soldCount.value = soldCountRes?.count || 0
    if (soldCountRes?.error) reportSellerProofFailure('detail.seller_sold_count', soldCountRes.error)
    if (respRes.error) reportSellerProofFailure('detail.seller_response_rate', respRes.error)
    if (respRes.data) sellerResponse.value = { rate: respRes.data.response_rate || 0, sample: respRes.data.response_sample || 0 }
    if (otherItemsRes.data) {
      sellerOtherItems.value = (otherItemsRes.data as Item[])
        .filter(i => !listingPastNote(i))
        .slice(0, 6)
    }
    if (simItemsRes.data) {
      similarItems.value = (simItemsRes.data as Item[])
        .filter(i => !blockedIds.value.has(i.user_id))
        .filter(i => !listingPastNote(i))
        .slice(0, 6)
    }
  } catch (error: any) {
    const accountToken = currentUser.value
      ? captureAccountRequest(currentUser.value.id)
      : null
    if (!detailRequestIsCurrent(accountToken, requestEpoch)) return
    console.error('[detail] load failed')
    if (!alive) return
    if (error?.code === 'PGRST116') notFound.value = true
    else loadError.value = true
  }
}

onLoad((options) => {
  if (!options?.id) {
    notFound.value = true
    return
  }
  detailItemId.value = options.id
  void loadDetailForCurrentAccount()
})

/*
 * WeChat mp share card. H5 never fires these hooks (no-op on web) —
 * the existing navigator.share / setClipboardData path in onShare()
 * handles H5 sharing. On mp, tapping the top-right "···" → "转发" uses
 * onShareAppMessage; "分享到朋友圈" uses onShareTimeline. Both return
 * a snapshot of the item; if item hasn't loaded yet we return a
 * generic app-level card so the share never appears empty.
 */
onShareAppMessage(() => {
  const it = item.value
  if (!it) return { title: t('share.marketplace'), path: '/pages/index/index' }
  const priceLabel = listingPriceLabel(it, t)
  return {
    title: `${priceLabel} · ${localize(it.title_i18n, it.title)}`,
    path: `/pages/detail/index?id=${it.id}`,
    imageUrl: it.images?.[0] ? thumbUrl(it.images[0], 'card') : '',
  }
})

onShareTimeline(() => {
  const it = item.value
  if (!it) return { title: t('share.marketplace') }
  const priceLabel = listingPriceLabel(it, t)
  return {
    title: `${priceLabel} · ${localize(it.title_i18n, it.title)}`,
    query: `id=${it.id}`,
    imageUrl: it.images?.[0] ? thumbUrl(it.images[0], 'card') : '',
  }
})

function goBack() { navigateBackOr(() => uni.switchTab({ url: '/pages/index/index' })) }
function goHome() { uni.switchTab({ url: '/pages/index/index' }) }

function goToOtherItem(id: string) {
  uni.navigateTo({ url: `/pages/detail/index?id=${id}` })
}

function goSeller(uid: string) {
  uni.navigateTo({ url: `/pages/seller/index?id=${uid}` })
}

function onShare() {
  if (!item.value) return
  // #ifdef H5
  const shareUrl = `${window.location.origin}/share/${item.value.id}${lang.value === 'zh' ? '?lang=zh' : ''}`
  void shareListing({
    title: `${displayTitle.value} \u00b7 ${t('app.name')}`,
    text: `${listingPriceLabel(item.value, t)} \u00b7 ${displayTitle.value}`,
    url: shareUrl,
  }, t)
  // #endif
  /* mp: the share circle is a <button open-type="share"> — no JS path. */
}

async function onReport() {
  if (!item.value || reported.value) return
  await awaitAuthReady()
  if (!requireAuth() || !currentUser.value) return
  const targetId = item.value.id
  const accountToken = captureAccountRequest(currentUser.value.id)
  const actionEpoch = detailLoadEpoch
  const actionIsCurrent = () => (
    actionEpoch === detailLoadEpoch
    && isAccountRequestCurrent(accountToken)
    && item.value?.id === targetId
  )
  const reasons = [
    t('report.reasonSpam'),
    t('report.reasonProhibited'),
    t('report.reasonMisleading'),
    t('report.reasonOther'),
  ]
  uni.showActionSheet({
    itemList: reasons,
    success: async (res) => {
      if (!actionIsCurrent()) return
      const reason = reasons[res.tapIndex]
      const note = await askReportNote(t)
      if (!isAccountRequestCurrent(accountToken)) return
      const loadingOwner = reportLoading.show(t('report.submitting') || t('login.wait'))
      try {
        await reportTarget('item', targetId, reason, note)
        reportLoading.hide(loadingOwner)
        if (!actionIsCurrent()) return
        reported.value = true
        uni.showToast({ title: t('report.thanks'), icon: 'none', duration: 2500 })
      } catch (err: any) {
        reportLoading.hide(loadingOwner)
        if (!actionIsCurrent()) return
        uni.showToast({ title: friendlyErrorMessage(err, lang.value as 'en' | 'zh') || t('report.failed'), icon: 'none' })
      }
    },
  })
}

function goEdit() {
  if (!item.value || stopIfRestricted()) return
  uni.navigateTo({ url: `/pages/publish/edit?id=${item.value.id}` })
}

async function updateOwnedItemStatus(nextStatus: 'reserved' | 'active', successKey: string) {
  await awaitAuthReady()
  if (!item.value || !currentUser.value || item.value.user_id !== currentUser.value.id) return
  const itemId = item.value.id
  const accountToken = captureAccountRequest(currentUser.value.id)
  const actionEpoch = detailLoadEpoch
  const actionIsCurrent = () => (
    actionEpoch === detailLoadEpoch
    && isAccountRequestCurrent(accountToken)
    && item.value?.id === itemId
  )
  try {
    await updateItemStatus(itemId, nextStatus)
    if (!actionIsCurrent()) return
    if (item.value) item.value.status = nextStatus
    uni.showToast({ title: t(successKey), icon: 'success' })
  } catch (error: any) {
    if (!actionIsCurrent()) return
    reportActionFailure(`detail.set_status_${nextStatus}`, error)
    uni.showToast({
      title: friendlyErrorMessage(error, lang.value as 'en' | 'zh') || t('profile.markFail'),
      icon: 'none',
      duration: 2500,
    })
  }
}

function onMarkReserved() {
  return updateOwnedItemStatus('reserved', 'detail.reserved')
}

function onUnreserve() {
  return updateOwnedItemStatus('active', 'detail.unreserved')
}

// Keep owner-action failures visible to both the seller and diagnostics.
function reportActionFailure(source: string, error: unknown): void {
  // #ifdef H5
  captureException(error, { tags: { source }, level: 'warning' })
  // #endif
}

async function onMarkSold() {
  if (!item.value || !currentUser.value) return
  const id = item.value.id
  const accountToken = captureAccountRequest(currentUser.value.id)
  const actionEpoch = detailLoadEpoch
  const actionIsCurrent = () => (
    actionEpoch === detailLoadEpoch
    && isAccountRequestCurrent(accountToken)
    && item.value?.id === id
  )
  // Pressed twice, the other press can have brought the sale to the page already. What became of it since, a rating begun
  // or the sale taken back, is newer than this press: none of its answers counts, and it puts no sale to the seller.
  const askedAbout = saleEpoch
  const answerCounts = () => actionIsCurrent() && askedAbout === saleEpoch
  try {
    const candidates = await fetchItemSaleCandidates(id, { accountToken })
    if (!answerCounts()) return
    if (candidates.length === 0) {
      // A lost response can hide a committed sale. Re-read the authoritative
      // row before offering another sale confirmation.
      if (await showSaleOnRecord()) {
        uni.showToast({ title: t('profile.markedSold'), icon: 'success' })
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
        success: (res) => { if (res.confirm && actionIsCurrent()) uni.switchTab({ url: '/pages/messages/index' }) },
      })
      return
    }
    async function showSaleOnRecord(): Promise<boolean> {
      const refreshed = await fetchItem(id, { incrementView: false })
      if (!answerCounts() || refreshed.status !== 'sold') return false
      item.value = refreshed
      forgetSale()
      void loadRatingEntry(id, accountToken, actionIsCurrent)
      void loadUndoEntry(id, accountToken, actionIsCurrent)
      return true
    }
    function confirmSale(candidate: typeof candidates[number] | null) {
      if (!answerCounts()) return
      uni.showModal({
        title: t('profile.markSoldTitle'),
        content: candidate
          ? t('profile.confirmDealWith')
            .replace('{name}', candidate.counterparty_name || t('app.user'))
            .replace('{price}', formatPrice(candidate.agreed_price, t('home.free')))
          : t('profile.markSoldWithoutBuyerHint'),
        confirmText: t('profile.markSoldConfirm'),
        success: async (res) => {
          if (!res.confirm || !answerCounts()) return
          try {
            if (candidate) await markItemSold(id, candidate.offer_id, { accountToken })
            else await markItemSoldWithoutBuyer(id, { accountToken })
            if (!answerCounts()) return
            if (item.value) item.value.status = 'sold'
            forgetSale()
            uni.showToast({ title: t('profile.markedSold'), icon: 'success' })
            void loadRatingEntry(id, accountToken, actionIsCurrent)
            void loadUndoEntry(id, accountToken, actionIsCurrent)
          } catch (error: any) {
            // Of an answer that no longer counts, one is still news: the sale on record is not to the buyer chosen here.
            if (!actionIsCurrent() || (!answerCounts() && error?.message !== 'sale_already_attributed')) return
            if (!candidate && error?.code === 'PGRST202') {
              uni.showModal({ title: t('profile.saleOfferRequiredTitle'), content: t('profile.saleOfferRequired'), showCancel: false })
              return
            }
            if (!candidate && error?.message === 'accepted_offer_exists') {
              await onMarkSold()
              return
            }
            reportActionFailure('detail.mark_item_sold', error)
            uni.showToast({
              title: friendlyErrorMessage(error, lang.value as 'en' | 'zh') || t('profile.markFail'),
              icon: 'none',
              duration: 2500,
            })
            // Sold already, which this page did not know: the answer to that sale was lost, or it was made elsewhere.
            if (error?.message === 'sale_already_attributed') void showSaleOnRecord().catch(() => {})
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
    if (!answerCounts()) return
    reportActionFailure('detail.sale_candidates', error)
    uni.showToast({
      title: friendlyErrorMessage(error, lang.value as 'en' | 'zh') || t('profile.markFail'),
      icon: 'none',
      duration: 2500,
    })
  }
}

// The page was read while the listing was still for sale, when there was
// nobody to rate. Once this page has turned it sold the server is asked
// again, so the seller can rate the buyer without reopening the listing.
// By then the sale is recorded and shown: a read that fails leaves the plain
// sold state for the next visit to correct. It is not a failed sale.
async function loadRatingEntry(id: string, accountToken: AccountRequestToken, actionIsCurrent: () => boolean) {
  const askedAbout = saleEpoch
  try {
    const ratingEligibility = await getEligibility(id, accountToken)
    if (actionIsCurrent() && askedAbout === saleEpoch) applyRatingEligibility(ratingEligibility)
  } catch {}
}

// Whether the sale can still be taken back is the server's to say. A read that fails leaves the button out.
async function loadUndoEntry(id: string, accountToken: AccountRequestToken, actionIsCurrent: () => boolean) {
  const askedAbout = saleEpoch
  try {
    const sale = await undoableItemSale(id, { accountToken })
    if (actionIsCurrent() && askedAbout === saleEpoch) undoableSale.value = sale
  } catch {}
}

// Until an undo is answered the listing still shows as sold. No other is sent meanwhile: its answer could come when the
// listing has been sold again.
let undoing = false

async function onUndoSold() {
  if (undoing || stopIfRestricted()) return
  await awaitAuthReady()
  if (!item.value || !currentUser.value || item.value.user_id !== currentUser.value.id || !undoableSale.value) return
  const itemId = item.value.id
  // The dialog is about this sale. If the listing is sold again before it is confirmed, that sale stands.
  const confirmedAt = undoableSale.value
  const accountToken = captureAccountRequest(currentUser.value.id)
  const actionEpoch = detailLoadEpoch
  const actionIsCurrent = () => (
    actionEpoch === detailLoadEpoch
    && isAccountRequestCurrent(accountToken)
    && item.value?.id === itemId
  )
  // The answer is about this sale too. Once the page holds another one, or none, it changes nothing.
  const answerCounts = () => actionIsCurrent() && undoableSale.value === confirmedAt
  uni.showModal({
    title: t('profile.undoSoldTitle'),
    content: t('profile.undoSoldHint'),
    confirmText: t('profile.undoSoldConfirm'),
    success: async (res) => {
      if (!res.confirm || undoing || !actionIsCurrent()) return
      undoing = true
      try {
        const listing = await undoItemSale(itemId, confirmedAt, { accountToken })
        if (!answerCounts()) return
        // A rating half written was about the sale that is gone.
        writeKept(accountToken, `rating:${itemId}`, null)
        if (item.value) item.value.status = listing.status
        forgetSale()
        uni.showToast({ title: t('profile.soldUndone'), icon: 'success' })
      } catch (error: any) {
        if (!answerCounts()) return
        reportActionFailure('detail.undo_item_sale', error)
        uni.showToast({
          title: friendlyErrorMessage(error, lang.value as 'en' | 'zh') || t('profile.markFail'),
          icon: 'none',
          duration: 2500,
        })
        if (error?.message === 'sale_undo_expired' || error?.message === 'sale_undo_rated') undoableSale.value = ''
        else if (error?.message === 'sale_undo_changed') {
          forgetSale()
          void loadUndoEntry(itemId, accountToken, actionIsCurrent)
          void loadRatingEntry(itemId, accountToken, actionIsCurrent)
        }
      } finally {
        undoing = false
      }
    },
  })
}

function previewImage(index: number) {
  if (!item.value) return
  uni.previewImage({ urls: imgs.value, current: index })
}

async function toggleFavorite() {
  await awaitAuthReady()
  if (!requireAuth()) return
  if (!item.value || !currentUser.value) return

  haptic('light')
  const result = await doToggleFavorite(currentUser.value.id, item.value.id)
  if (!result.ok) return
  isFav.value = result.favorited
  favCount.value = Math.max(0, favCount.value + (result.favorited ? 1 : -1))
  uni.showToast({ title: result.favorited ? t('detail.saved') : t('detail.unsaved'), icon: 'none' })
}

async function contactSeller() {
  if (contactingSeller.value) return
  const operationEpoch = ++contactSellerOperationEpoch
  const entryDetailEpoch = detailLoadEpoch
  const operationIsCurrent = () => (
    operationEpoch === contactSellerOperationEpoch
    && entryDetailEpoch === detailLoadEpoch
    && alive
  )
  let actionIsCurrent = operationIsCurrent
  contactingSeller.value = true
  try {
    await awaitAuthReady()
    if (!operationIsCurrent() || !requireAuth()) return
    if (!item.value || !currentUser.value) return

    const itemId = item.value.id
    const sellerId = item.value.user_id
    const buyerId = currentUser.value.id
    const listingType = item.value.listing_type
    const itemTitle = item.value.title
    const accountToken = captureAccountRequest(buyerId)
    actionIsCurrent = () => (
      operationIsCurrent()
      && isAccountRequestCurrent(accountToken)
      && item.value?.id === itemId
    )

    if (sellerId === buyerId) {
      uni.showToast({ title: t('detail.ownItem'), icon: 'none' })
      return
    }

    const conversation = await getOrCreateConversation(itemId, buyerId, sellerId)
    if (!actionIsCurrent()) return
    const prefillKey = listingType === 'wanted' ? 'chat.prefillHave' : 'chat.prefillInterest'
    openConversationPage(conversation.id, t(prefillKey, { title: itemTitle }))
  } catch (error) {
    if (!actionIsCurrent()) return
    reportActionFailure('detail.contact_seller', error)
    uni.showToast({
      title: friendlyErrorMessage(error, lang.value as 'en' | 'zh') || t('detail.chatFail'),
      icon: 'none',
      duration: 2500,
    })
  } finally {
    if (operationEpoch === contactSellerOperationEpoch) contactingSeller.value = false
  }
}

</script>

<style lang="scss" scoped>
.page {
  min-height: 100vh;
  background: var(--bg-subtle);
  padding-bottom: calc(80px + env(safe-area-inset-bottom, 0px));
}

/* ========== Image Area ========== */
.img-area {
  position: relative;
  width: 100%;
  background: var(--bg-inset);
}
/* #ifdef H5 */
.gallery-nav { display: none; }
@media (min-width: 768px) {
  .gallery-nav {
    display: flex; align-items: center; justify-content: center;
    position: absolute; top: 50%; transform: translateY(-50%); z-index: 2;
    width: 40px; height: 40px; border-radius: 50%; cursor: pointer;
    background: rgba(0, 0, 0, 0.55);
    &:hover { background: rgba(0, 0, 0, 0.75); }
  }
  .gallery-prev { left: 12px; }
  .gallery-next { right: 12px; }
}
/* #endif */
/*
 * Sold-state hero (gate §4 refine): desaturate the photo and stamp a
 * rotated serif "SOLD" over it — the kit's product_card_v2 pattern
 * (overlay rgba(31,29,27,.5) + ink-inverse stamp). Overlay is inert so
 * the back/share buttons above it stay tappable.
 */
.img-area.is-sold .swiper-img {
  filter: grayscale(1) brightness(0.92);
}
.sold-overlay {
  position: absolute; inset: 0; z-index: 6;
  display: flex; align-items: center; justify-content: center;
  background: rgba(31,29,27,0.5);
  pointer-events: none;
}
.sold-stamp {
  font-family: var(--font-serif);
  font-size: 24px; font-weight: 600;
  /* Photo overlays stay dark in both themes; --ink-inverse flips to dark ink. */
  color: #F5F0E6;
  background: rgba(31,29,27,0.8);
  border: 2px solid currentColor;
  padding: 6px 14px;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  transform: rotate(-6deg);
}
/*
 * Height is injected via :style="swiperStyle" (aspect-ratio + max-height).
 * Keep `background` so tall portraits letterbox into a neutral surface
 * instead of showing whatever is behind during the initial @load settle.
 * Never re-introduce a hard `height: Xpx` here — it would fight the
 * aspect-ratio style and we'd be back to the squashed look.
 *
 * display: block + vertical-align: top defend against the classic
 * inline-baseline ghost-gap that browsers paint below replaced
 * elements. Without these, tall portrait images on mobile leave a
 * 4-6px sliver of bg-subtle between the swiper and the info-card,
 * which users see as "weird exposure below the image".
 */
.img-swiper {
  display: block;
  width: 100%;
  background: var(--bg-subtle);
  vertical-align: top;
  /* backstop: while the pre-measure aspect-ratio fallback is up, WebKit
     resolves the inner height:100% chain against the unclamped aspect
     height — clip it instead of letting it bleed below the info card */
  overflow: hidden;
}
/* #ifdef H5 */
/* Swiper moves slides with transforms. A focused slide during that animation
   must not scroll an overflow:hidden wrapper independently of currentImg. */
.img-swiper,
.img-swiper :deep(.uni-swiper-wrapper) {
  overflow: clip;
}
/* #endif */
.swiper-img {
  display: block;
  width: 100%;
  height: 100%;
  background: var(--bg-subtle);
  vertical-align: top;
}
/* Branded gallery placeholder (global .u-thumb-ph) + a small caption so
   a photoless hero reads as intentional, not still-loading. */
.det-noimg { flex-direction: column; gap: 10px; }
.det-noimg .u-thumb-ph-seal { font-size: 32px; }
.det-noimg-cap { font-size: 12px; color: var(--text-subtle); letter-spacing: 0.04em; }

.img-back, .img-share {
  position: absolute; top: calc(12px + var(--mp-status-bar, env(safe-area-inset-top, 0px))); z-index: 10;
  width: 36px; height: 36px; border-radius: 50%;
  /* 0.3 left the white glyph at 2.12:1 over a bright listing photo, under the
     3:1 that 1.4.11 asks of a graphical control. 0.5 gives 3.95:1. */
  background: rgba(0,0,0,0.5); backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  display: flex; align-items: center; justify-content: center;
  cursor: pointer;
  &:active { background: rgba(0,0,0,0.65); }
}
.img-back { left: 12px; }
.img-share { right: 12px; }
/* #ifdef MP-WEIXIN */
/* the capsule owns the top-right band (status bar → +44px); drop the
   share circle below it so it stays tappable */
.img-share { top: calc(var(--mp-status-bar, 25px) + 48px); }
/* native <button> reset so the share circle keeps the overlay look */
.img-share-btn {
  padding: 0;
  margin: 0;
  line-height: normal;
  border: none;
}
/* #endif */

.img-counter {
  /* The info card overlaps the hero by 14px. Keep gallery chrome above that
     seam so the badge never appears to sit on the card's rounded corner. */
  position: absolute; bottom: 24px; right: 12px; z-index: 10;
  padding: 3px 10px; border-radius: 10px;
  background: rgba(0,0,0,0.60); backdrop-filter: blur(4px);
  -webkit-backdrop-filter: blur(4px);
  color: #fff; font-size: 12px; font-weight: 500;
}
.img-dots {
  position: absolute; bottom: 24px; left: 0; right: 0;
  display: flex; justify-content: center; gap: 5px; z-index: 10;
}
.img-dot {
  width: 6px; height: 6px; border-radius: 50%;
  background: rgba(255,255,255,0.45);
  transition: all 0.2s;
  &.active { background: var(--bg-elev-1); width: 16px; border-radius: 3px; }
}

/* ========== Info Card ========== */
.info-card {
  background: var(--bg-elev-1); padding: 18px 16px 16px;
  margin-top: -14px; border-radius: 14px 14px 0 0;
  position: relative; z-index: 5;
}
.info-top { display: flex; align-items: flex-start; gap: 12px; }
.info-main { flex: 1; min-width: 0; }
/* #ifdef H5 */
.info-card .info-language { padding: 0; margin: -4px 0; }
@media (min-width: 768px) {
  .info-card .info-language { display: none; }
}
/* #endif */
/* Beside the language button the mark may need a row of its own; the price then keeps its line. */
.price-row { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 7px; }
.posted-at { display: block; margin-top: 6px; font-size: 12px; color: var(--text-subtle); }
/*
 * Price — the star of the detail page.
 *
 * 米白书院 calls for a serif at ~28px with tabular numerals, in ink
 * since SPEC 9.5 (the brand colour is no longer a price colour).
 * The previous 800-weight sans "marketplace" style was too loud next
 * to the warm canvas; Fraunces 600 at 28px reads bookshop-confident.
 * Free items drop to sage (--success) to differentiate.
 */
.price {
  font-family: var(--font-serif);
  font-size: 28px;
  font-weight: 600;
  color: var(--ink);
  letter-spacing: -0.02em;
  line-height: 1;
  font-feature-settings: 'tnum';
}
.price.free { color: var(--success); }
.price-wanted { color: var(--campus-blue); font-size: 22px; }
/*
 * OBO — "or best offer", ivory_academy puts this in amber (warning
 * tone) because it's a price-open affordance, not a CTA. Small pill,
 * mono-ish caps, fits next to the price without fighting
 * for attention.
 */
.obo {
  font-size: 10px; font-weight: 600;
  color: var(--warning-text);
  border: 0.5px solid var(--warning);
  padding: 2px 5px;
  border-radius: var(--radius-xs);
  letter-spacing: 0.08em;
  text-transform: uppercase;
  line-height: 1.3;
  white-space: nowrap;
  background: var(--warning-soft);
}
.title-row {
  display: flex; align-items: flex-start; gap: 10px; margin-top: 9px;
}
.title {
  flex: 1; display: block; font-size: 17px; color: var(--ink); font-weight: 600;
  line-height: 1.45;
}
.translate-btn {
  flex-shrink: 0; padding: 0 10px; margin: 0; min-height: 44px;
  display: inline-flex; align-items: center; gap: 6px; line-height: 1.3;
  color: var(--text-secondary); background: var(--bg-subtle); border: 0; border-radius: 10px; cursor: pointer;
  &::after { border: 0; }
  .translate-btn-label { font-size: 12px; font-weight: 500; }
  &.disabled { opacity: 0.6; }
  &:active { background: var(--bg-inset); }
}
.translation-notice { display: block; font-size: 12px; line-height: 1.6; margin-top: 8px; color: var(--text-muted); }
.tags { display: flex; gap: 6px; margin-top: 11px; flex-wrap: wrap; }
.tag {
  font-size: 12px; padding: 4px 10px;
  background: var(--bg-subtle); color: var(--text-secondary); border-radius: 6px;
}
.tag-wanted { background: var(--campus-blue); color: #fff; font-weight: 700; }
.tag-reserved { background: var(--warning-soft); color: var(--warning-text); }
.tag-loc {
  display: inline-flex; align-items: center; gap: 4px; padding-left: 8px;
}
.tag-safe {
  background: var(--success-soft); color: var(--success);
}
.tag-safe .loc-dot { background: var(--accent-good); }
.safe-badge {
  font-size: 10px; font-weight: 600;
  margin-left: 6px; padding: 2px 6px;
  background: var(--accent-good); color: var(--ink-inverse);
  border-radius: 4px;
}
/* tier-2: GPS shared but no recognized safe spot — muted, not endorsed-green */
.safe-badge--shared { background: var(--text-secondary); }
.loc-dot {
  width: 5px; height: 5px; border-radius: 50%;
  background: var(--accent-action); flex-shrink: 0;
}

/* ========== Sections ========== */
.section {
  background: var(--bg-elev-1); padding: 16px; margin-top: 7px;
}
.section-label {
  font-size: 14px; font-weight: 600; color: var(--ink);
  margin-bottom: 10px; display: block;
}
.desc-text {
  font-size: 14px; color: var(--text-secondary); line-height: 1.7;
  &.clamped {
    display: -webkit-box; -webkit-line-clamp: 3;
    -webkit-box-orient: vertical; overflow: hidden;
  }
}
.expand-btn {
  display: block; margin-top: 6px;
  font-size: 13px; color: var(--text-primary); cursor: pointer;
  font-weight: 500; text-decoration: underline;
  text-underline-offset: 3px;
}

/* ========== Seller Card ========== */
.seller-card { display: flex; flex-direction: column; gap: 14px; }
.seller-row { display: flex; align-items: center; gap: 12px; cursor: pointer; }
.seller-arrow {
  width: 7px; height: 7px; flex-shrink: 0;
  border-top: 1.5px solid var(--text-faint); border-right: 1.5px solid var(--text-faint);
  transform: rotate(45deg);
}
.seller-avatar {
  width: 44px; height: 44px; border-radius: 50%;
  background: var(--bg-subtle); flex-shrink: 0;
}
.seller-info { flex: 1; }
.seller-name-row { display: flex; align-items: center; gap: 6px; }
.seller-name { font-size: 15px; font-weight: 600; color: var(--ink); }
/* illini badge → components/UBadge.vue (variant illini). */
.seller-meta { font-size: 12px; color: var(--text-subtle); margin-top: 3px; }
.seller-status {
  display: inline-flex; align-items: center; gap: 4px;
  margin-top: 3px;
  padding: 2px 8px; border-radius: 10px;
  background: var(--campus-blue-soft);
  align-self: flex-start;
}
.ss-emoji { font-size: 12px; line-height: 1; }
.ss-text { font-size: 12px; color: var(--campus-blue); line-height: 1.45; }
.stats-row {
  display: flex; gap: 28px;
  padding-top: 13px; border-top: 1px solid var(--line-hair);
}
.stat { display: flex; align-items: baseline; gap: 4px; }
.stat-num { font-size: 16px; font-weight: 700; color: var(--ink); }
.stat-label { font-size: 12px; color: var(--text-subtle); }

/* Seller social proof — sold count + avg rating, inline under the name. */
.seller-proof {
  display: flex; align-items: center; gap: 6px;
  margin-top: 4px;
  font-size: 12px; color: var(--ink-quiet);
}
.sp-item { display: inline-flex; align-items: center; gap: 3px; }
.sp-strong { font-family: var(--font-serif); font-weight: 600; color: var(--ink); }
.sp-dot { color: var(--text-subtle); }

/* ========== Seller reviews ========== */
.reviews-head { display: flex; align-items: baseline; justify-content: space-between; margin-bottom: 12px; }
.reviews-head .section-label { margin-bottom: 0; }
.reviews-meta {
  font-family: var(--font-serif); font-size: 13px; font-weight: 600;
  color: var(--brand); letter-spacing: -0.01em;
}
.reviews-list { display: flex; flex-direction: column; gap: 14px; }
.review-card { display: flex; gap: 10px; }
.rv-avatar { width: 32px; height: 32px; border-radius: 50%; background: var(--bg-subtle); flex-shrink: 0; }
.rv-body { flex: 1; min-width: 0; }
.rv-head { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.rv-nick { font-size: 13px; font-weight: 600; color: var(--ink); }
.rv-stars { font-size: 11px; color: var(--warning-text); font-weight: 700; }
.rv-time { font-size: 11px; color: var(--text-subtle); }
.rv-text { display: block; margin-top: 4px; font-size: 13px; color: var(--text-secondary); line-height: 1.6; }
.reviews-more {
  margin-top: 14px; text-align: center;
  font-size: 13px; color: var(--brand); font-weight: 500; cursor: pointer;
  &:active { opacity: 0.7; }
}
.reviews-error { display: block; margin-top: 14px; color: var(--text-secondary); font-size: 13px; }

/* ========== Bottom Action Bar ========== */
.action-bar {
  position: fixed; bottom: 0; left: 0; right: 0;
  display: flex; align-items: center; gap: 16px;
  padding: 12px 16px;
  padding-bottom: calc(14px + env(safe-area-inset-bottom, 0px));
  /* fill + blur + top hairline now come from .u-glass + .u-glass--hair-t
     (was rgba(...,0.95) — too opaque to show the photo through) */
  z-index: 100;
  max-width: 640px;
  margin: 0 auto;
}
.fav-btn {
  display: flex; flex-direction: column; align-items: center;
  justify-content: center;
  min-width: 48px; height: 44px;
  gap: 3px; padding: 0 6px; cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  &:active { transform: scale(0.92); }
}

.icon-img { width: 22px; height: 22px; flex-shrink: 0; display: block; }

.fav-label { font-size: 10px; color: var(--text-muted); line-height: 1; }
.safety-tip {
  display: flex; align-items: center; gap: 8px;
  padding: 10px 16px; background: var(--bg-elev-2); margin-top: 7px;
}
.st-text { font-size: 12px; color: var(--text-muted); line-height: 1.4; }

.more-scroll { white-space: nowrap; }
.more-list { display: inline-flex; gap: 8px; padding: 0 0 4px; }
.more-card {
  width: 132px; flex-shrink: 0; cursor: pointer; white-space: normal;
  &:active { opacity: 0.8; }
}
.mc-img { width: 132px; height: 100px; border-radius: 8px; background: var(--bg-subtle); }
.mc-price-row { display: flex; align-items: center; gap: 4px; margin-top: 4px; flex-wrap: wrap; }
/* Clamped as .tr-title in plaza. */
.mc-title {
  display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2;
  overflow: hidden; overflow-wrap: anywhere;
  margin-top: 4px; font-size: 13px; line-height: 18px; color: var(--ink);
}
.mc-price {
  font-family: var(--font-serif);
  font-size: 15px; font-weight: 600;
  color: var(--ink);
  letter-spacing: -0.01em;
  display: block;
  line-height: 1;
  font-feature-settings: 'tnum';
}
.mc-price.free { color: var(--success); }

/*
 * Primary CTA at the bottom of the detail page.
 *
 * Ivory_academy CTA ladder puts the "talk to seller" action on the
 * brand (terracotta). No gradient — flat brand + subtle CTA shadow.
 * Semantic variants:
 *   · confirm (确认交易) → sage success
 *   · rate (去评价)     → amber warning (encourages action without
 *     overpromising a "celebration" state)
 */
.chat-btn {
  flex: 1; height: 44px;
  background: var(--brand);
  color: var(--ink-inverse);
  border-radius: var(--radius-pill);
  font-size: 15px; font-weight: 600;
  letter-spacing: 0.02em;
  display: flex; align-items: center; justify-content: center;
  cursor: pointer;
  box-shadow: var(--shadow-cta);
  border: 0;
  transition: background 0.15s ease, transform 0.08s ease;
  &:active { background: var(--brand-deep); transform: translateY(1px); }
}
.chat-btn-confirm {
  background: var(--success); color: var(--ink-inverse);
  box-shadow: 0 6px 14px rgba(93, 124, 74, 0.28);
}
.chat-btn-rate {
  background: var(--warning-surface); color: #fff;
  box-shadow: 0 6px 14px rgba(212, 146, 60, 0.28);
}

.sheet-mask {
  position: fixed; inset: 0; background: rgba(0,0,0,0.4); z-index: 1000;
}
.rating-sheet {
  position: fixed; left: 0; right: 0; bottom: 0; z-index: 1001;
  background: var(--bg-elev-1); border-radius: 18px 18px 0 0;
  padding: 18px 18px calc(24px + env(safe-area-inset-bottom));
  transform: translateY(100%); transition: transform var(--dur-3) var(--ease-warm);
  &.open { transform: translateY(0); }
}
.rs-header { display: flex; align-items: center; justify-content: space-between; }
.rs-title { font-size: 17px; font-weight: 700; }
.rs-close {
  width: 28px; height: 28px; border-radius: 50%; background: var(--bg-subtle);
  display: flex; align-items: center; justify-content: center; position: relative;
}
.cs-x {
  width: 12px; height: 12px; position: relative;
  &::before, &::after {
    content: ''; position: absolute; top: 50%; left: 0; right: 0;
    height: 1.5px; background: var(--text-secondary); border-radius: 1px;
  }
  &::before { transform: rotate(45deg); }
  &::after { transform: rotate(-45deg); }
}
.rs-prompt { display: block; margin: 14px 0 8px; font-size: 14px; color: var(--text-secondary); }
.rs-stars {
  display: flex; justify-content: center; gap: 8px; padding: 14px 0;
}
.rs-star {
  width: 44px; height: 44px; border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
  font-size: 17px; line-height: 1; color: var(--text-secondary);
  background: var(--paper-2); border: 1px solid var(--border);
  cursor: pointer;
  &.on { color: #fff; background: var(--warning-surface); border-color: var(--warning-surface); }
  &:active { transform: scale(0.9); }
}
.rs-textarea {
  width: 100%; min-height: 80px;
  background: var(--paper-2); border-radius: var(--radius-md);
  padding: 10px 12px; font-size: 14px; color: var(--text-primary);
  margin-top: 4px; box-sizing: border-box;
  border: 0.5px solid var(--border);
}
.rs-submit {
  margin-top: 14px; padding: 13px; border-radius: 12px;
  background: var(--accent-primary); color: var(--ink-inverse);
  text-align: center; font-size: 15px; font-weight: 600;
  cursor: pointer;
  &.disabled { background: var(--text-faint); pointer-events: none; }
  &:active { transform: scale(0.98); }
}
/*
 * Sold-state CTA — visually inert (v3 P1, spec §1.3).
 *
 * Applied alongside .chat-btn for both buyer view ("已评价 / Already
 * rated") and seller view ("已售出 / Sold"). Without this override the
 * disabled view inherits --shadow-cta (terracotta glow) from the base
 * .chat-btn rule and reads as "alive / actionable", contradicting the
 * sold semantics. Source order beats specificity here (this rule is
 * later in the stylesheet than .chat-btn), so no !important needed.
 *
 * Changes vs. previous:
 *   · box-shadow: --shadow-cta → --shadow-soft  (drop brand glow)
 *   · opacity: 1 → 0.55                          (canonical disabled)
 *   · cursor: default → not-allowed              (a11y affordance)
 *   · pointer-events: none                       (prevent accidental tap)
 *   · text color: --text-muted → --ink-soft      (legible under 0.55 opacity)
 * The &:active rule is dropped — pointer-events: none makes it unreachable.
 */
.chat-btn-disabled {
  background: var(--bg-inset);
  box-shadow: var(--shadow-soft);
  opacity: 0.55;
  cursor: not-allowed;
  pointer-events: none;
  .chat-btn-disabled-label { color: var(--ink-soft); }
}

/* ========== Loading ========== */
.loading-page {
  display: flex; flex-direction: column;
  align-items: center; justify-content: center;
  height: 100vh; gap: 12px;
}
.loading-spinner {
  width: 24px; height: 24px;
  border: 2.5px solid var(--bg-inset); border-top-color: var(--text-primary);
  border-radius: 50%; animation: spin 0.7s linear infinite;
}
@keyframes spin { to { transform: rotate(360deg); } }
.loading-text { font-size: 13px; color: var(--text-subtle); }

.not-found-page {
  display: flex; flex-direction: column;
  align-items: center; justify-content: center;
  height: 100vh; gap: 10px; padding: 0 40px; text-align: center;
  background: var(--bg-elev-1);
}
.nf-back {
  position: absolute; top: calc(14px + var(--mp-status-bar, env(safe-area-inset-top, 0px))); left: 14px;
  width: 36px; height: 36px; border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
  background: var(--bg-subtle); cursor: pointer;
}
.nf-icon {
  width: 60px; height: 60px; border: 3px solid var(--border-strong);
  border-radius: 50%; position: relative; margin-bottom: 8px;
  &::before {
    content: ''; position: absolute; top: 50%; left: 14px; right: 14px; height: 3px;
    background: var(--border-strong);
    transform: translateY(-50%);
  }
}
.nf-title { font-size: 17px; font-weight: 700; color: var(--text-primary); }
.nf-sub { font-size: 14px; color: var(--text-muted); line-height: 1.5; max-width: 280px; }
.nf-btn {
  margin-top: 20px; padding: 12px 28px; background: var(--accent-primary);
  color: var(--ink-inverse); border-radius: 22px; font-size: 14px; font-weight: 600;
  cursor: pointer;
  &:active { opacity: 0.8; }
}

/* ========== Desktop ========== */
/* #ifdef H5 */
@media (min-width: 768px) {
  /* The rail is position:fixed at the viewport edge, so centering a box that
     *includes* the rail reservation parked 240px of dead space between the
     rail and the content and pushed the column off-centre. Fill the remaining
     canvas; the wide-screen grid below supplies symmetric inner gutters. */
  .page { max-width: none; margin: 0; }
  /*
   * Don't hard-set height here either. The inline :style aspect-ratio
   * handles it, and the 70vh cap keeps the hero from eating the whole
   * above-the-fold on big screens.
   */
  .info-card { border-radius: 0; }
  /* Fixed bars span the post-rail band and center within it at 640 —
     the same pattern as publish's submit bar. */
  .action-bar {
    left: var(--sidebar-w, 240px); right: 0; transform: none;
    width: auto; max-width: 640px; margin-left: auto; margin-right: auto;
  }
  .rating-sheet {
    left: var(--sidebar-w, 240px); right: 0; width: auto; max-width: 640px;
    margin-left: auto; margin-right: auto; transform: translateY(100%);
  }
  .rating-sheet.open { transform: translateY(0); }
}
/* #endif */

/*
 * Wide desktop: stop rendering a phone column on a 1440 screen. The gallery
 * takes the freed width and stays put while the buyer reads, and everything
 * they decide with — price, condition, seller, reviews, safety note — sits in
 * one right-hand column beside it rather than below the fold.
 *
 * The split is CSS-only: every child is assigned to column 2 and the gallery
 * is pulled into column 1, so a section that renders conditionally (no
 * description, no reviews, no related items) cannot shift the layout.
 */
/* #ifdef H5 */
@media (min-width: 1100px) {
  .page {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 400px;
    column-gap: 24px;
    align-items: start;
    /* Cap the whole thing: an uncapped 1fr made the gallery 1232px on a 1920
       screen, which just letterboxes a phone photo across half a monitor. */
    --detail-content: 1360px;
    --detail-gutter: max(24px, calc((100vw - var(--sidebar-w, 240px) - var(--detail-content)) / 2));
    max-width: none;
    padding-left: calc(var(--sidebar-w, 240px) + var(--detail-gutter));
    padding-right: var(--detail-gutter);
    padding-top: 24px;
    /* Keep the base 80px + safe-area clearance for the fixed CTA. With no
       related cards, 32px left the final safety note hidden even at the end. */
  }
  /* Column 2 is the decision column and must pack tight. Grid rows are shared
     across columns, so any second item placed in column 1 pairs with a
     column-2 row and stretches it — moving the description here opened a
     ~500px hole under the price card. Letting the gallery span every row
     instead means each row is sized by its column-2 item alone. */
  .page > * { grid-column: 2; min-width: 0; }
  .img-area {
    grid-column: 1;
    grid-row: 1 / span 99;
    position: sticky;
    top: 0;
    align-self: start;
    border-radius: 14px;
    overflow: hidden;
  }
  .info-card { border-radius: 14px; }
  .page.text-only {
    grid-template-columns: minmax(0, 720px);
    /* Keep spare viewport height below the content, not between its rows. */
    align-content: start;
    justify-content: center; max-width: none; padding-right: 24px;
    padding-left: calc(var(--sidebar-w, 240px) + 24px);
  }
  .page.text-only > * { grid-column: 1; }
  .page.text-only .img-area { grid-row: auto; position: relative; }
  .page.text-only .action-bar, .page.text-only .rating-sheet {
    left: var(--sidebar-w, 240px); right: 0; width: auto;
    max-width: 720px; margin-left: auto; margin-right: auto;
  }


  /* The CTA is out of flow, so it cannot inherit column 2's position. Track
     the same capped shell the grid uses, otherwise it drifts to the viewport
     edge on any screen wider than the cap. */
  .action-bar,
  .rating-sheet {
    left: auto;
    right: var(--detail-gutter);
    width: 400px; max-width: none;
    margin: 0;
  }
  .action-bar { border-radius: 14px 14px 0 0; }
}
/* #endif */
</style>
