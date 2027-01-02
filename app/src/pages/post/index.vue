<template>
  <view class="page secondary-page secondary-page--post has-sidebar" :class="mpThemeClass" :style="[mpChrome, viewportStyle]">
    <!-- #ifdef H5 -->
    <AppSidebar current="plaza" />
    <!-- #endif -->
    <view class="secondary-content">
    <!-- #ifndef H5 -->
    <AppToast />
    <!-- #endif -->
    <view class="header">
      <view class="back-btn" role="button" :aria-label="t('a11y.back')" @click="onBack"><UIcon name="chevron-left" size="xs" color="accent-primary" /></view>
      <text class="header-title" role="heading" aria-level="1">{{ t('plaza.title') }}</text>
      <view v-if="post && currentUser && !authorBlocked" ref="moreEl" class="more-btn" role="button" :aria-label="t('a11y.more')"
        :aria-disabled="editSaving ? 'true' : 'false'" @click="onMore">
        <view class="mb-dot"></view><view class="mb-dot"></view><view class="mb-dot"></view>
      </view>
      <view v-else style="min-width: 32px;">
        <!-- #ifdef H5 -->
        <!-- D-72 item 1 f: a signed-out reader changes the language here. From 768px the sidebar has the button. -->
        <LanguageToggle v-if="authState === 'anonymous'" class="header-language" />
        <!-- #endif -->
      </view>
    </view>

    <scroll-view v-if="post && !authorBlocked" class="body" scroll-y :scroll-into-view="anchorTarget">
      <view
        class="post-card"
        role="group"
        tabindex="0"
        :aria-label="post.title ? `${post.title}: ${displayContent}` : displayContent"
        aria-keyshortcuts="Shift+F10"
        ref="postCardEl"
        @touchstart="postLongPress.onTouchstart()"
        @touchend="postLongPress.onTouchend"
        @touchcancel="postLongPress.onTouchcancel"
        @touchmove="postLongPress.onTouchmove"
      >
        <view class="post-head">
          <UAvatar :src="post.profile?.avatar_url" :owner="post.user_id" :fallback="defaultAvatarSrc" :alt="post.profile?.nickname || 'avatar'" class="avatar" role="button" @click.stop="goSeller(post.user_id)" />
          <view class="head-info">
            <view class="head-name-row">
              <text class="head-name" role="button" @click.stop="goSeller(post.user_id)">{{ post.profile?.nickname || t('app.user') }}</text>
              <UBadge v-if="post.is_official" variant="official" :label="t('plaza.official')" />
              <UBadge v-else-if="post.profile?.is_illini_verified" variant="illini" :label="t('profile.illiniVerified')" />
              <view v-if="post.is_pinned" class="badge-pinned"><text class="badge-pinned-label">{{ t('plaza.pinned') }}</text></view>
            </view>
            <text class="head-time">{{ formatTime(post.created_at) }}{{ post.edited_at ? ` · ${t('plaza.edited')}` : '' }}</text>
          </view>
        </view>

        <text v-if="post.category && !edit" class="post-board" role="button" tabindex="0"
          @click.stop="openCommunityBoard(post.category)"
          @keydown.enter.prevent="openCommunityBoard(post.category)"
          @keydown.space.prevent="openCommunityBoard(post.category)">{{ t(`plaza.category.${post.category}`) }}</text>
        <text v-if="post.title" class="post-topic-title" role="heading" aria-level="2">{{ post.title }}</text>
        <!-- SPEC 6.4 row 6: this topic is an event's discussion. -->
        <view v-if="topicEvent" class="post-event" data-test="topic-event">
          <EventCard :event="topicEvent" :now="topicEventNow" compact @open="openTopicEvent" />
        </view>
        <view v-if="edit" class="topic-editor">
          <!-- The discussion of an event stays on its board. -->
          <view v-if="!topicEvent" class="editor-boards" role="group" :aria-label="t('plaza.chooseBoard')">
            <view v-for="category in POST_CATEGORIES" :key="category" class="editor-board"
              :class="{ active: edit.category === category }" role="button" tabindex="0"
              :aria-pressed="edit.category === category ? 'true' : 'false'" :aria-disabled="editSaving ? 'true' : 'false'"
              @click="chooseBoard(category)" @keydown.enter="chooseBoard(category)" @keydown.space.prevent="chooseBoard(category)">
              <text>{{ t(`plaza.category.${category}`) }}</text>
            </view>
          </view>
          <!-- uni shows a text set from here up to 100ms late. A box of its own for each stored version never holds an older one. -->
          <textarea
            :key="post.edited_at || ''"
            ref="editBoxEl"
            :value="edit.text"
            :aria-label="t('plaza.formatTopic')"
            class="editor-text"
            auto-height
            :focus="editFocus"
            :disabled="editSaving"
            maxlength="2000"
            @input="onEditInput"
          />
          <text class="editor-count">{{ 2000 - edit.text.length }} {{ tc('plaza.charsLeft', 2000 - edit.text.length) }}</text>
          <text v-if="editError" class="editor-error" role="alert">{{ editError }}</text>
          <view class="editor-actions">
            <view class="editor-btn" :class="{ disabled: editSaving }" role="button" :aria-disabled="editSaving ? 'true' : 'false'"
              @click="leaveEditor(focusMore)">
              <text>{{ t('plaza.cancel') }}</text>
            </view>
            <view class="editor-btn primary" :class="{ disabled: editSaving }" role="button" :aria-disabled="editSaving ? 'true' : 'false'"
              @click="saveEdit">
              <text>{{ t('publish.update') }}</text>
            </view>
          </view>
        </view>
        <view v-else class="content-wrap">
          <view v-if="post.is_official" class="content">
            <template v-for="(part, index) in officialContent" :key="index">
              <!-- #ifdef H5 -->
              <a v-if="part.href" class="official-link" :href="part.href" target="_blank" rel="noopener noreferrer" @click.stop>{{ part.text }}</a>
              <!-- #endif -->
              <!-- #ifdef MP-WEIXIN -->
              <text v-if="part.href" class="official-link" role="link" @click.stop="copyOfficialLink(part.href)">{{ part.text }}</text>
              <!-- #endif -->
              <text v-else>{{ part.text }}</text>
            </template>
          </view>
          <text v-else class="content">{{ displayContent }}</text>
          <text v-if="translationFailed" class="translate-failed" role="status">{{ t('detail.translationFailed') }}</text>
          <view
            v-if="post.content && post.content.trim().length > 0"
            :class="['translate-btn', { loading: translatePending }]"
            role="button"
            :aria-label="t('a11y.translate')"
            @click.stop="toggleTranslate"
          >
            <text v-if="!translatePending" class="translate-btn-label">{{ t(translationFailed ? 'home.retry' : displayContent !== post.content ? 'detail.showOriginal' : 'detail.showTranslation') }}</text>
            <text v-else class="translate-btn-label">{{ t('detail.translating') }}</text>
          </view>
        </view>

        <view v-if="post.images && post.images.length > 0" class="images">
          <!--
            Each image reserves its exact slot via DB-persisted dims
            (migration 014). widthFix is kept as a belt-and-braces
            fallback for pre-014 rows whose image_dimensions is null;
            object-fit: contain guarantees no stretching even when the
            clamp in dimsToAspectStyle kicks in on extreme uploads.
          -->
          <image
            v-for="(img, i) in post.images"
            :key="i"
            :src="img"
            :alt="'Post photo'"
            mode="widthFix"
            class="post-img"
            role="button"
            :aria-label="t('a11y.previewImage')"
            :style="dimsToAspectStyle(effectiveDims(), i)"
            @load="onImgLoad($event, i)"
            @click="previewImage(post.images, i)"
          />
        </view>

        <view v-if="attachBannerVisible" class="attach-pending" role="status">
          <text class="attach-pending-text">{{ attachBannerText }}</text>
          <text v-if="attachNotice" class="attach-pending-note">{{ attachNotice }}</text>
          <view class="attach-pending-actions">
            <view class="attach-pending-btn primary" :class="{ disabled: attachBusy }" role="button"
              :aria-disabled="attachBusy ? 'true' : 'false'" @click="onRetryAttach">
              <text>{{ attachBusy ? t('plaza.attaching') : t('plaza.attachRetry') }}</text>
            </view>
            <view class="attach-pending-btn" role="button" @click="onDismissAttach">
              <text>{{ t('plaza.attachDismiss') }}</text>
            </view>
          </view>
        </view>
        <text v-else-if="attachNotice" class="attach-pending-note standalone" role="status">{{ attachNotice }}</text>

        <view
          v-for="pi in (post.post_items || [])"
          :key="pi.item.id"
          class="attached-item-card"
          role="button"
          :aria-label="localize(pi.item.title_i18n, pi.item.title)"
          @click.stop="goToAttachedItem(pi.item.id)"
        >
          <image
            v-if="thumbUrl(pi.item.images?.[0], 'list')"
            :src="thumbUrl(pi.item.images?.[0], 'list')"
            class="aic-img"
            mode="aspectFill"
            lazy-load
            :alt="localize(pi.item.title_i18n, pi.item.title)"
          />
          <view v-else class="aic-img u-thumb-ph u-thumb-ph--fill"><text class="u-thumb-ph-seal sm">玉</text></view>
          <view class="aic-body">
            <text class="aic-title">{{ localize(pi.item.title_i18n, pi.item.title) }}</text>
            <!-- SPEC 6.6: the price, whether the item can still be had, and whether it is the reader's own. -->
            <view class="aic-meta">
              <text class="aic-price">{{ listingPriceLabel(pi.item, t) }}</text>
              <text :class="['aic-tag', `aic-tag-${pi.item.status}`]">{{ t(refStatusKey(pi.item.status)) }}</text>
              <text v-if="currentUser && pi.item.user_id === currentUser.id" class="aic-tag">{{ t('plaza.ref.mine') }}</text>
            </view>
          </view>
          <UIcon name="chevron-right" size="sm" color="text-faint" />
        </view>

        <!-- SPEC 6.4: watch (new replies are announced) and save (a private bookmark). -->
        <view class="topic-marks">
          <view :class="['mark-btn', { on: marks.watch }]" role="button" tabindex="0" data-test="topic-watch"
            :aria-pressed="markPressed('watch')" @click="onToggleMark('watch')"
            @keydown.enter.prevent="onToggleMark('watch')" @keydown.space.prevent="onToggleMark('watch')">
            <text class="mark-label">{{ t(marks.watch ? 'plaza.watching' : 'plaza.watch') }}</text>
            <text class="mark-hint">{{ t('plaza.watchHint') }}</text>
          </view>
          <view :class="['mark-btn', { on: marks.save }]" role="button" tabindex="0" data-test="topic-save"
            :aria-pressed="markPressed('save')" @click="onToggleMark('save')"
            @keydown.enter.prevent="onToggleMark('save')" @keydown.space.prevent="onToggleMark('save')">
            <text class="mark-label">{{ t(marks.save ? 'plaza.saved' : 'plaza.save') }}</text>
          </view>
        </view>

        <view class="stats-row">
          <view class="stat-btn" role="button" :aria-label="post.liked_by_me ? t('a11y.unlike') : t('a11y.like')" :aria-pressed="post.liked_by_me ? 'true' : 'false'" @click="onToggleLike">
            <image
              :src="post.liked_by_me ? '/static/heart-filled.svg' : '/static/heart.svg'"
              alt=""
              class="heart-img"
            />
            <text :class="['stat-num', { active: post.liked_by_me }]">{{ post.like_count }}</text>
          </view>
          <view class="stat-btn">
            <UIcon name="messages" size="sm" color="text-muted" />
            <text class="stat-num">{{ post.comment_count }}</text>
          </view>
          <view class="stat-btn" role="button" :aria-label="t('a11y.share')" @click="onShare">
            <UIcon name="share" size="sm" color="text-muted" />
          </view>
        </view>
      </view>

      <view class="comments-section" :style="moreGlyphStyle">
        <view class="cs-header">
          <text class="cs-title">{{ t('plaza.comments') }} ({{ post.comment_count || 0 }})</text>
        </view>
        <view v-if="commentsError" class="cs-empty cs-error" role="alert" aria-live="assertive">
          <text>{{ t('error.loadFailed') }}</text>
          <view class="cs-retry" role="button" tabindex="0" @click.stop="retryComments" @keydown.enter.prevent="retryComments" @keydown.space.prevent="retryComments">{{ t('home.retry') }}</view>
        </view>
        <view v-else-if="comments.length === 0 && !loadingComments" class="cs-empty">
          <text>{{ t('plaza.noComments') }}</text>
        </view>
        <!-- D-71 W1: replies are read a page at a time, newest first. This row reads the page before the
             oldest reply shown, and offers that read again when it could not be made. -->
        <view v-if="comments.length > 0 && earlierComments !== 'end'" class="cs-earlier" data-test="earlier-replies">
          <text v-if="earlierComments === 'loading'">{{ t('home.loading') }}</text>
          <template v-else>
            <text v-if="earlierComments === 'failed'" role="alert">{{ t('error.loadFailed') }}</text>
            <text class="cs-earlier-btn" role="button" @click.stop="loadEarlierReplies">{{ t(earlierComments === 'failed' ? 'home.retry' : 'plaza.earlierReplies') }}</text>
          </template>
        </view>
        <template v-for="thread in commentThreads" :key="thread.parent.id">
          <view v-if="blockedIds.has(thread.parent.user_id)" class="cs-item" :id="'reply-' + thread.parent.id" :class="{ 'cs-item--anchor': anchorId === thread.parent.id }">
            <text class="cs-folded">{{ t('plaza.blockedUser') }}</text>
          </view>
          <view
            v-else
            class="cs-item u-rise"
            :id="'reply-' + thread.parent.id"
            :class="{ 'cs-item--anchor': anchorId === thread.parent.id }"
            role="group"
            tabindex="0"
            :aria-label="localize(thread.parent.content_i18n, thread.parent.content)"
            aria-keyshortcuts="Shift+F10"
            ref="commentEls" :data-id="thread.parent.id"
            @touchstart="commentLongPress.onTouchstart(thread.parent)"
            @touchend="commentLongPress.onTouchend"
            @touchcancel="commentLongPress.onTouchcancel"
            @touchmove="commentLongPress.onTouchmove"
          >
            <UAvatar
              :src="thread.parent.profile?.avatar_url"
              :owner="thread.parent.user_id"
              :fallback="defaultAvatarSrc"
              :alt="thread.parent.profile?.nickname || 'avatar'"
              class="cs-avatar"
              lazy
            />
            <view class="cs-body">
              <view class="cs-top">
                <text class="cs-name">{{ thread.parent.profile?.nickname || t('app.user') }}</text>
                <text class="cs-time">{{ formatTime(thread.parent.created_at) }}</text>
              </view>
              <text class="cs-content">{{ localize(thread.parent.content_i18n, thread.parent.content) }}</text>
              <view class="cs-actions">
                <view class="cs-like-btn hit-target" role="button" :aria-label="thread.parent.liked_by_me ? t('a11y.unlike') : t('a11y.like')" :aria-pressed="thread.parent.liked_by_me ? 'true' : 'false'" @click.stop="onToggleCommentLike(thread.parent)">
                  <image :src="thread.parent.liked_by_me ? '/static/heart-filled.svg' : '/static/heart.svg'" alt="" class="cs-heart-img" />
                  <text v-if="(thread.parent.like_count ?? 0) > 0" :class="['cs-like-num', { active: thread.parent.liked_by_me }]">{{ thread.parent.like_count }}</text>
                </view>
                <text v-if="!post.locked_at && !edit" class="cs-reply-btn hit-target" role="button" @click.stop="onCommentTap(thread.parent)">{{ t('plaza.reply') }}</text>
                <view v-if="currentUser" class="cs-more hit-target" role="button" tabindex="0" :aria-label="t('a11y.more')" @click.stop="onCommentLongPress(thread.parent)" @touchstart.stop @touchend.stop></view>
              </view>
            </view>
          </view>

          <template v-if="thread.children.length > 0">
            <template v-for="child in (expandedReplies.has(thread.parent.id) ? thread.children : thread.children.slice(0, 3))" :key="child.id">
              <view v-if="blockedIds.has(child.user_id)" class="cs-item cs-item-child" :id="'reply-' + child.id" :class="{ 'cs-item--anchor': anchorId === child.id }">
                <text class="cs-folded">{{ t('plaza.blockedUser') }}</text>
              </view>
              <view
                v-else
                class="cs-item cs-item-child"
                :id="'reply-' + child.id"
                :class="{ 'cs-item--anchor': anchorId === child.id }"
                role="group"
                tabindex="0"
                :aria-label="localize(child.content_i18n, child.content)"
                aria-keyshortcuts="Shift+F10"
                ref="commentEls" :data-id="child.id"
                @touchstart="commentLongPress.onTouchstart(child)"
                @touchend="commentLongPress.onTouchend"
                @touchcancel="commentLongPress.onTouchcancel"
                @touchmove="commentLongPress.onTouchmove"
              >
                <UAvatar
                  :src="child.profile?.avatar_url"
                  :owner="child.user_id"
                  :fallback="defaultAvatarSrc"
                  :alt="child.profile?.nickname || 'avatar'"
                  class="cs-avatar"
                  lazy
                />
                <view class="cs-body">
                  <view class="cs-top">
                    <text class="cs-name">{{ child.profile?.nickname || t('app.user') }}</text>
                    <text class="cs-time">{{ formatTime(child.created_at) }}</text>
                  </view>
                  <text class="cs-content">{{ localize(child.content_i18n, child.content) }}</text>
                  <view class="cs-actions">
                    <view class="cs-like-btn hit-target" role="button" :aria-label="child.liked_by_me ? t('a11y.unlike') : t('a11y.like')" :aria-pressed="child.liked_by_me ? 'true' : 'false'" @click.stop="onToggleCommentLike(child)">
                      <image :src="child.liked_by_me ? '/static/heart-filled.svg' : '/static/heart.svg'" alt="" class="cs-heart-img" />
                      <text v-if="(child.like_count ?? 0) > 0" :class="['cs-like-num', { active: child.liked_by_me }]">{{ child.like_count }}</text>
                    </view>
                    <text v-if="!post.locked_at && !edit" class="cs-reply-btn hit-target" role="button" @click.stop="onCommentTap(child)">{{ t('plaza.reply') }}</text>
                    <view v-if="currentUser" class="cs-more hit-target" role="button" tabindex="0" :aria-label="t('a11y.more')" @click.stop="onCommentLongPress(child)" @touchstart.stop @touchend.stop></view>
                  </view>
                </view>
              </view>
            </template>

            <view
              v-if="thread.children.length > 3"
              class="cs-expand-link cs-item-child"
              role="button"
              @click="toggleReplies(thread.parent.id)"
            >
              <text class="cs-expand-text">
                {{ expandedReplies.has(thread.parent.id)
                    ? t('plaza.hideReplies')
                    : t('plaza.viewMoreReplies', { count: thread.children.length - 3 }) }}
              </text>
            </view>
          </template>
        </template>
      </view>
    </scroll-view>

    <!-- SPEC 6.4: a topic by someone the reader has blocked says so, with the way to undo it. -->
    <view v-else-if="post" class="not-found">
      <text>{{ t('plaza.blockedAuthor') }}</text>
      <view class="back-home" role="button" :aria-disabled="unblocking ? 'true' : 'false'" @click="onUnblockAuthor">{{ t('plaza.unblock') }}</view>
    </view>

    <view v-else-if="loading" class="loading">
      <text>{{ t('home.loading') }}</text>
    </view>

    <!--
      A failed fetch is not a missing post. Reporting "this post does not
      exist" after a dropped connection or a 500 tells the user their content
      is gone and leaves them no way back in; the only honest options are to
      name the failure and offer a retry. See pages/detail/index.vue for the
      same three-state split.
    -->
    <view v-else-if="loadError" class="not-found" role="alert" aria-live="assertive">
      <text>{{ t('error.loadFailed') }}</text>
      <view class="back-home" role="button" :aria-label="t('home.retry')" @click="loadPostForCurrentAccount">{{ t('home.retry') }}</view>
    </view>

    <!-- SPEC 6.10: a hidden topic. Its author reads their own text under one general sentence;
         everybody else learns only that it was hidden: no title, author or image.
         D-54 2e, 2j: no reason is shown, because what a moderator typed for a takedown is an internal
         note, and no appeal is offered, because a takedown has no appeal record to open yet. The
         author is told whom to write to, and nothing here opens a mail app or copies an address. -->
    <view v-else-if="goneState === 'hidden' && ownHidden" class="hidden-own" data-test="hidden-own">
      <view class="hidden-banner" role="status">
        <text class="hidden-banner-t">{{ t('plaza.hiddenOwner') }}</text>
        <text class="hidden-banner-t">{{ t('plaza.hiddenContact') }}</text>
      </view>
      <text v-if="ownHidden.title" class="post-topic-title hidden-text">{{ ownHidden.title }}</text>
      <text class="content hidden-text">{{ ownHidden.content }}</text>
      <view class="back-home" role="button" @click="goPlaza">{{ t('plaza.backToPlaza') }}</view>
    </view>

    <view v-else-if="goneState === 'hidden'" class="not-found" data-test="hidden-notice">
      <text>{{ t('plaza.hidden') }}</text>
      <view class="back-home" role="button" @click="goPlaza">{{ t('plaza.backToPlaza') }}</view>
    </view>

    <view v-else class="not-found">
      <text>{{ t('plaza.notFound') }}</text>
      <view class="back-home" role="button" @click="goPlaza">{{ t('plaza.backToPlaza') }}</view>
    </view>

    <view v-if="post && !authorBlocked && !edit" class="input-wrapper" :style="kbLift">
      <view v-if="replyTo && !replyRestricted && !post.locked_at" class="reply-bar">
        <text class="reply-label">{{ t('plaza.replyingTo') }} {{ blockedIds.has(replyTo.user_id) ? t('plaza.blockedUser') : '@' + (replyTo.profile?.nickname || t('app.user')) }}</text>
        <view class="reply-x" role="button" :aria-label="t('a11y.close')" @click="dropReplyTarget">
          <view class="rx-inner"></view>
        </view>
      </view>
      <view v-if="replyRestricted" class="input-bar reply-restricted" role="status">
        <text>{{ t('plaza.restrictedReply') }}</text>
      </view>
      <!-- P3.5: a moderator closed this topic to new replies; everybody gets the same notice. -->
      <view v-else-if="post.locked_at" class="input-bar reply-restricted" role="status" data-test="reply-locked">
        <text>{{ t('plaza.locked') }}</text>
      </view>
      <view v-else :class="['input-bar', { 'has-note': replyFailed || replyOver >= -100 }]">
        <textarea
          v-model="commentText"
          :placeholder="replyTo ? t('plaza.replyHint') : t('plaza.commentHint')"
          :aria-label="replyTo ? t('plaza.replyHint') : t('plaza.commentHint')"
          class="input"
          :confirm-type="commentConfirmType"
          :show-confirm-bar="false"
          auto-height
          :adjust-position="false"
          :cursor-spacing="8"
          @confirm="onSubmitComment()"
          ref="commentInputEl"
          maxlength="1000"
        />
        <view
          :class="['send-btn', { disabled: !hasVisibleText(commentText) || 0 < replyOver || submitting || replyTargetPending }]"
          role="button"
          :aria-label="replyTo ? t('plaza.reply') : t('plaza.comment')"
          :aria-disabled="!hasVisibleText(commentText) || 0 < replyOver || submitting || replyTargetPending ? 'true' : 'false'"
          @click="onSubmitComment()"
        >
          <text class="send-btn-label">{{ replyTo ? t('plaza.reply') : t('plaza.comment') }}</text>
        </view>
      </view>
      <!-- What is sent, the name of a reply to somebody included, has a limit: from 100 left the line says how much, then how much over. -->
      <view v-if="replyOver > 0 && !replyRestricted && !post.locked_at" :class="['reply-count', 'over', { 'has-note': replyFailed }]" role="alert">
        <text class="reply-count-t">{{ t('plaza.replyTooLong', { n: replyOver }) }}</text>
      </view>
      <view v-else-if="replyOver >= -100 && !replyRestricted && !post.locked_at" :class="['reply-count', { 'has-note': replyFailed }]">
        <text class="reply-count-t">{{ -replyOver }} {{ tc('plaza.charsLeft', -replyOver) }}</text>
      </view>
      <!-- SPEC 6.4: a reply that did not go out stays in the box, and this line sends it again.
           Not while the account is restricted: the notice above replaces the input, and a retry would only be refused. -->
      <view v-if="replyFailed && !replyRestricted && !post.locked_at" class="reply-failed" role="button" @click="retryReply">
        <text class="reply-failed-t">{{ t('plaza.replyFailed') }}</text>
      </view>
    </view>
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
import { ref, computed, nextTick, onMounted, onUnmounted, watch, type Ref } from 'vue'
import { onLoad, onShow, onUnload, onShareAppMessage, onShareTimeline } from '@dcloudio/uni-app'
import { useI18n } from '../../composables/useI18n'
import { authoredLang } from '../../composables/i18n/format'
import { useAuth } from '../../composables/useAuth'
import { useTheme } from '../../composables/useTheme'
import { usePlaza, editedTopic, applyTopicEdit, storesTopicEdit, groupCommentsByParent, findFailedReply, showNewestComments, commentLikesMark, removeShownComment, readPendingPostItems, rememberPendingPostItems, type EarlierComments, type FailedReply, type SentTopicEdit, type TopicEdit } from '../../composables/usePlaza'
import { useSupabase } from '../../composables/useSupabase'
import { useModeration } from '../../composables/useModeration'
import { askReportNote } from '../../utils/reportNote'
import { useHistory } from '../../composables/useHistory'
import { useTranslate } from '../../composables/useTranslate'
import { useLongPress } from '../../composables/useLongPress'
import { useKeyboardHeight } from '../../composables/useKeyboardHeight'
import { useVisualViewportBounds } from '../../composables/useVisualViewportInset'
import { createOwnedLoading } from '../../composables/ownedLoading'
import { openCommunityBoard } from '../../api/communityNavigation'
import { canonicalReturnRoute, consumeLoginReturnAction, parseReturnRoute } from '../../api/navigationIntent'
import {
  captureAccountIdentityGeneration,
  captureAccountRequest,
  getActiveAccountId,
  isAccountRequestCurrent,
  onAccountTransition,
  type AccountRequestToken,
} from '../../composables/accountScope'
import { leaveForm, readKept, takeLeftForm, writeKept } from '../../composables/keptInput'
import { stopIfRestricted } from '../../composables/useRestriction'
import { mutationCommitState } from '../../api/mutationCommit'
import { formatTime, friendlyErrorMessage, navigateBackOr, thumbUrl, listingPriceLabel, shareListing } from '../../utils'
import { DIALOG_DANGER, DIALOG_INK, DIALOG_WARN } from '../../utils/dialogColors'
import { createLeaveDialog } from '../../utils/leaveDialog'
import { isSuspensionActive } from '../../utils/suspension'
import { captureException } from '../../utils/sentry'
import { hiddenTopicShare, POST_CATEGORIES, type PostCategory } from '../../utils/communityPost'
import { splitOfficialTopicLinks } from '../../utils/eventLinks'
import { useTopicLists, type TopicListRow, type TopicMark } from '../../composables/useTopicLists'
import { useCommunityEvents } from '../../composables/useCommunityEvents'
import { hasVisibleText, type CommunityEvent } from '../../utils/communityEvents'
import { MAX_COMMENT } from '../../utils/contentSafety'
import { dimsToAspectStyle, readNaturalDims } from '../../utils/imgStyle'
import { resolveHtmlElement } from '../../utils/domElement'
import type { ImageDim, Post, PostComment } from '../../types'
import { BASE_URL } from '../../config/runtime'
import EventCard from '../../components/EventCard.vue'
import UBadge from '../../components/UBadge.vue'
import UAvatar from '../../components/UAvatar.vue'
import UIcon from '../../components/UIcon.vue'
import { ICONS } from '../../components/icons/registry'

const { t, tc, lang, localize } = useI18n()
const { isDark } = useTheme()
const defaultAvatarSrc = computed(() =>
  isDark.value ? '/static/default-avatar-dark.svg' : '/static/default-avatar.svg'
)
const { currentUser, authState, requireAuth, awaitAuthReady } = useAuth()
const replyRestricted = computed(() => isSuspensionActive(currentUser.value))
const { posts, fetchPost, editTopic, settleTopicEdit, deletePost, toggleLike, toggleCommentLike, fetchComments, loadEarlierComments, findComment, rereadCommentsUnder, createComment, deleteComment, retryAttachPostItems } = usePlaza()
const { supabase } = useSupabase()
// P4.9: the event this topic is the discussion of. Only 找搭子 topics can be one.
const { findTopicEvent } = useCommunityEvents()
const topicEvent = ref<CommunityEvent | null>(null)
const topicEventNow = ref(0)
function loadTopicEvent(p: Post) {
  topicEvent.value = null
  if (p.category !== 'events-social') return
  findTopicEvent(p.id, p.title ?? null).then((row) => {
    if (post.value?.id !== p.id) return
    topicEventNow.value = Date.now()
    topicEvent.value = row
  }).catch(() => { /* The card is an addition; the topic reads the same without it. */ })
}
function openTopicEvent(id: string) { uni.navigateTo({ url: `/pages/event/detail/index?id=${encodeURIComponent(id)}` }) }
const { reportTarget, blockedIds, ensureLoaded: ensureBlockedLoaded, unblockUser } = useModeration()
const { addPostToHistory } = useHistory()

// Mini programs lift the input from their native keyboard event. H5 resizes
// the whole flex layout so the scroll area and input share the visible bounds.
const kb = useKeyboardHeight()
const kbLift = computed(() => (kb.height.value ? { transform: `translateY(-${kb.height.value}px)` } : undefined))
const { bottomInset, visibleHeight } = useVisualViewportBounds()
const viewportStyle = computed(() => visibleHeight.value == null ? undefined : ({
  position: 'fixed' as const, left: '0', right: '0', top: 'auto',
  bottom: `${bottomInset.value}px`, height: `${visibleHeight.value}px`,
}))

const post = ref<Post | null>(null)
const { loadTopicMarks, setTopicMark, fetchGoneTopic } = useTopicLists()


// P3.2: the signed-in member's own marks on this topic.
const marks = ref<Record<TopicMark, boolean>>({ watch: false, save: false })
// The marks could not be read. "Not watching" would be a guess, so the buttons say neither and
// the next tap reads them again before anything is written.
const marksUnknown = ref(false)
const markPressed = (mark: TopicMark) => (marksUnknown.value ? 'mixed' : marks.value[mark] ? 'true' : 'false')
const markBusy: Record<TopicMark, boolean> = { watch: false, save: false }
async function loadMarks(target: Post) {
  const userId = currentUser.value?.id
  marks.value = { watch: false, save: false }
  marksUnknown.value = false
  if (!userId) return
  const current = () => post.value?.id === target.id && currentUser.value?.id === userId
  try {
    const loaded = await loadTopicMarks(userId, target.id)
    if (current()) marks.value = loaded
  } catch (err) {
    if (!current()) return
    marksUnknown.value = true
    captureException(err, { tags: { source: 'post.topic_marks' } })
    uni.showToast({ title: t('plaza.marksFailed'), icon: 'none', duration: 2500 })
  }
}
async function onToggleMark(mark: TopicMark) {
  await awaitAuthReady()
  if (!requireAuth() || !post.value || !currentUser.value || markBusy[mark]) return
  if (marksUnknown.value) {
    // Read first: what the button would do depends on a state this page has not seen yet.
    markBusy[mark] = true
    try { await loadMarks(post.value) } finally { markBusy[mark] = false }
    return
  }
  const userId = currentUser.value.id
  const target = post.value.id
  const next = !marks.value[mark]
  markBusy[mark] = true
  marks.value = { ...marks.value, [mark]: next }
  try {
    await setTopicMark(userId, target, mark, next)
  } catch (err: any) {
    if (post.value?.id === target && currentUser.value?.id === userId) marks.value = { ...marks.value, [mark]: !next }
    uni.showToast({ title: friendlyErrorMessage(err, lang.value as 'en' | 'zh') || t('error.actionFailed'), icon: 'none' })
  } finally {
    markBusy[mark] = false
  }
}

// P3.6: why the topic could not be loaded, and the author's own copy of a hidden one.
const goneState = ref<'hidden' | 'missing' | null>(null)
const ownHidden = ref<TopicListRow | null>(null)

// P3.3: a notification link names the reply it is about by its instant, or by its id.
const anchorQuery = { at: '', id: '' }
const anchorId = ref('')
const anchorTarget = ref('')
// Goes to that reply. One the page has not read back to is looked for further back (D-71 W1).
// Answers false while that is not known, and the link still names its reply.
async function applyReplyAnchor(): Promise<boolean> {
  if (!anchorQuery.at && !anchorQuery.id) return true
  if (authorBlocked.value) return false
  const instant = anchorQuery.at ? Date.parse(anchorQuery.at) : NaN
  const shown = repliesShown()
  const among = () => comments.value.find(c => c.id === anchorQuery.id || Date.parse(c.created_at) === instant)
  const sought = among() || earlierComments.value === 'end' || (!anchorQuery.id && Number.isNaN(instant)) ? null
    : await findEarlierReply({ id: anchorQuery.id || undefined, at: instant }, shown)
  if (sought === undefined || !shown()) return false
  const hit = among()
  // Read by its id and still not among the replies: it lies further back than that went.
  if (sought && !hit) return false
  anchorQuery.at = ''
  anchorQuery.id = ''
  if (!hit) {
    // Not there to read: say so instead of opening on nothing.
    uni.showToast({ title: t('plaza.replyNotFound'), icon: 'none', duration: 2500 })
    return true
  }
  // A reply folded behind "show more" has to be on screen before it can be scrolled to.
  if (hit.parent_comment_id) expandedReplies.value = new Set([...expandedReplies.value, hit.parent_comment_id])
  anchorId.value = hit.id
  void nextTick(() => { anchorTarget.value = `reply-${hit.id}` })
  setTimeout(() => { if (anchorId.value === hit.id) anchorId.value = '' }, 2000)
  return true
}
// SPEC 6.6: a linked item's card says whether it can still be had.
const refStatusKey = (status: string) => status === 'sold' ? 'plaza.ref.sold'
  : status === 'reserved' ? 'plaza.ref.reserved' : 'plaza.ref.available'
// SPEC 6.4: the reader blocked this author. The block list hides their posts from
// the lists; a direct link lands here, so the page says why it shows nothing.
const authorBlocked = computed(() => !!post.value && !!currentUser.value && blockedIds.value.has(post.value.user_id))
const unblocking = ref(false)
async function onUnblockAuthor() {
  const blocked = post.value
  if (!blocked || unblocking.value) return
  const shown = repliesShown()
  unblocking.value = true
  try {
    await unblockUser(blocked.user_id)
    // Resume the draft target and link for this page. An outstanding or failed first read
    // is resolved by its existing loader or retry.
    if (shown() && !loadingComments.value && !commentsError.value) await findNamedReplies()
  } catch (err: any) {
    uni.showToast({ title: friendlyErrorMessage(err, lang.value as 'en' | 'zh') || t('msg.actionFailed'), icon: 'none' })
  } finally {
    unblocking.value = false
  }
}
// They can be unblocked on another page too: in the list of blocked people, or on their profile. The
// same is then looked for once this page is on screen again, for only there can it scroll to a reply.
let unblockedElsewhere = false
watch(authorBlocked, blocked => { unblockedElsewhere = !blocked && !unblocking.value })
onShow(() => {
  if (!unblockedElsewhere) return
  unblockedElsewhere = false
  if (!loadingComments.value && !commentsError.value) void findNamedReplies()
})
// P2.7: items this author's just-published post could not link (author only).
const attachPendingIds = ref<string[]>([])
const attachItemNames = ref<Record<string, string>>({})
const attachBusy = ref(false)
const attachNotice = ref('')
const attachBannerVisible = computed(() => !!post.value && !!currentUser.value
  && currentUser.value.id === post.value.user_id && attachPendingIds.value.length > 0)
const attachBannerText = computed(() => {
  const ids = attachPendingIds.value
  const name = attachItemNames.value[ids[0]] || ''
  return ids.length > 1 ? t('plaza.attachPending', { name, n: ids.length }) : t('plaza.attachPendingOne', { name })
})

async function loadAttachPending(p: Post) {
  attachPendingIds.value = []
  attachNotice.value = ''
  const accountId = currentUser.value?.id
  if (!accountId || accountId !== p.user_id) return
  const ids = readPendingPostItems(accountId, p.id)
  if (ids.length === 0) return
  try {
    const { data } = await supabase.from('items').select('id, title, title_i18n').in('id', ids)
    const names: Record<string, string> = {}
    for (const row of (data || []) as Array<{ id: string; title: string; title_i18n: Record<string, string> | null }>) {
      names[row.id] = localize(row.title_i18n, row.title)
    }
    attachItemNames.value = names
  } catch { attachItemNames.value = {} }
  if ((currentUser.value?.id ?? null) === accountId && post.value?.id === p.id) attachPendingIds.value = ids
}

async function onRetryAttach() {
  const p = post.value
  if (!p || attachBusy.value || attachPendingIds.value.length === 0) return
  attachBusy.value = true
  attachNotice.value = ''
  try {
    const result = await retryAttachPostItems(p.id, attachPendingIds.value)
    if (post.value?.id !== p.id) return
    attachPendingIds.value = result.pending
    if (result.unavailable.length) attachNotice.value = t('plaza.attachUnavailable')
    else if (result.capped.length) attachNotice.value = t('plaza.attachCap')
    if (result.linked.length) {
      const refreshed = await fetchPost(p.id).catch(() => null)
      // Only the listings: a newer text taken here would go past an open editor and a translation on screen.
      if (refreshed && post.value?.id === p.id) post.value.post_items = refreshed.post_items
      if (!result.pending.length && !result.unavailable.length && !result.capped.length) {
        uni.showToast({ title: t('plaza.attachDone'), icon: 'success' })
      }
    }
  } finally {
    attachBusy.value = false
  }
}

function onDismissAttach() {
  const p = post.value
  const accountId = currentUser.value?.id
  if (p && accountId) rememberPendingPostItems(accountId, p.id, [])
  attachPendingIds.value = []
  attachNotice.value = ''
}

/*
 * The author changes the text and the board of a topic where they stand. What they did not touch follows the stored
 * topic each time it is read again; `unanswered` is what this editor sent without an answer (usePlaza, editTopic).
 */
interface TopicEditor {
  text: string
  category: PostCategory | null
  textTouched: boolean
  boardTouched: boolean
  unanswered: SentTopicEdit[]
}
type LeftTopicEditor = TopicEditor & { base: Pick<Post, 'content' | 'category' | 'edited_at'> }
const edit = ref<TopicEditor | null>(null)
const editSaving = ref(false)
const editError = ref('')
const editFocus = ref(false)
const editBoxEl = ref<unknown>(null)
const moreEl = ref<unknown>(null)
// A save made on another page of this topic while the editor was open: shown once the editor closes without one.
let editedMeanwhile: TopicEdit | null = null
const leaveDialog = createLeaveDialog(t)

// Where the database would refuse an edit, the menu does not offer one: a pinned topic of a member stays as it was
// pinned, and so does the discussion of an organization's event.
const topicEditable = computed(() => !!post.value?.title && !post.value.locked_at
  && (!post.value.is_pinned || !!post.value.is_official) && (topicEvent.value?.source_type ?? 'member') === 'member')

function openEditor() {
  if (!post.value || stopIfRestricted()) return
  edit.value = {
    text: post.value.content, category: post.value.category ?? null, textTouched: false, boardTouched: false, unanswered: [],
  }
  editFocus.value = true
}

function dropEditor() {
  leaveDialog.close()
  edit.value = null
  editedMeanwhile = null
  editSaving.value = false
  editError.value = ''
  editFocus.value = false
}

function closeUnsaved() {
  const meanwhile = editedMeanwhile
  dropEditor()
  if (meanwhile) takeTopicEdit(meanwhile)
}

function focusMore() { void nextTick(() => resolveHtmlElement(moreEl.value)?.focus()) }

// The topic as it is stored now, whoever saved it: this page, another page of it, or another device.
function takeTopicEdit(stored: TopicEdit) {
  const topic = post.value
  if (!topic) return
  const moved = topic.category !== stored.category
  if (topic.content !== stored.content) resetTranslation()
  applyTopicEdit(topic, stored)
  addPostToHistory(topic)
  if (moved) loadTopicEvent(topic)
}
watch(editedTopic, edited => {
  if (!edited || edited.id !== post.value?.id) return
  if (edit.value) editedMeanwhile = edited
  else takeTopicEdit(edited)
})

function typeText(text: string) {
  if (!edit.value || text === edit.value.text) return
  edit.value.text = text
  edit.value.textTouched = true
  editError.value = ''
}
function onEditInput(event: any) { typeText(event.detail.value) }
// The box hands its text on at most every 100ms: take what it holds now.
function takeTypedText() {
  const native = resolveHtmlElement(editBoxEl.value)?.querySelector<HTMLTextAreaElement>('textarea')
  if (native) typeText(native.value)
}
function chooseBoard(category: PostCategory) {
  if (!edit.value || editSaving.value || category === edit.value.category) return
  edit.value.category = category
  edit.value.boardTouched = true
  editError.value = ''
}
function editChanged(editor: TopicEditor) {
  return editor.text.trim() !== post.value?.content.trim()
    || (!topicEvent.value && editor.category !== (post.value.category ?? null))
}

// As in the composer: a text that reads as an advertisement is the author's call.
function confirmSuspectedAd(): Promise<boolean> {
  return new Promise<boolean>((resolve) => {
    uni.showModal({
      title: t('moderation.adTitle'),
      content: t('moderation.adBody'),
      confirmText: t('moderation.adConfirm'),
      cancelText: t('moderation.adCancel'),
      confirmColor: DIALOG_WARN,
      success: (r) => resolve(!!r.confirm),
      fail: () => resolve(true),
    })
  })
}

async function saveEdit() {
  const topic = post.value
  const editor = edit.value
  const accountToken = keepToken
  if (!topic || !editor || !accountToken || editSaving.value) return
  takeTypedText()
  if (!hasVisibleText(editor.text)) {
    editError.value = t('plaza.errBody')
    return
  }
  // With an answer missing, the stored topic may be another one than the page shows: what is here is sent all the same.
  if (!editChanged(editor) && !editor.unanswered.length) {
    closeUnsaved()
    focusMore()
    return
  }
  editSaving.value = true
  editFocus.value = false
  editError.value = ''
  try {
    const saved = await editTopic(topic, {
      content: editor.text,
      category: editor.boardTouched && !topicEvent.value ? editor.category : null,
    }, { source_lang: authoredLang(editor.text, lang.value), unanswered: editor.unanswered, accountToken, confirmSuspectedAd })
    if (edit.value !== editor) return
    dropEditor()
    takeTopicEdit(saved)
    focusMore()
    uni.showToast({ title: t('publish.updated'), icon: 'success' })
  } catch (err: any) {
    if (edit.value === editor && err?.message !== 'ad_declined') await explainRefusedEdit(err, topic, editor)
  } finally {
    if (edit.value === editor) editSaving.value = false
    // The editor was left while this was out.
    else if (editor.unanswered.length) void settleTopicEdit(topic, editor.unanswered, accountToken)
  }
}

// The stored topic was changed elsewhere, or its board is not the author's to choose: it is read again, and what is
// in the editor is sent on top of it with the next press.
async function explainRefusedEdit(err: any, topic: Post, editor: TopicEditor) {
  const boardFixed = err?.message === 'topic_board_fixed'
  let shown = err
  if (boardFixed) {
    editor.boardTouched = false
    editor.category = topic.category ?? null
  }
  if (boardFixed || err?.message === 'topic_edit_conflict') {
    try {
      const stored = await fetchPost(topic.id)
      if (edit.value !== editor) return
      if (stored) {
        editedMeanwhile = null
        takeTopicEdit(stored)
        if (!editor.textTouched) editor.text = stored.content
        if (!editor.boardTouched) editor.category = stored.category ?? null
      } else shown = { message: 'topic_not_editable' }
    } catch (failure) {
      if (edit.value !== editor) return
      // Without the stored topic the next press would be refused as this one was.
      if (!boardFixed) shown = failure
    }
  }
  editError.value = friendlyErrorMessage(shown, lang.value as 'en' | 'zh')
}

// Cancel and the page's back button. A save whose answer is missing is looked up once; the card then shows it.
function leaveEditor(then: () => void) {
  const editor = edit.value
  if (!editor) {
    then()
    return
  }
  if (editSaving.value) return
  takeTypedText()
  const leave = () => {
    const topic = post.value
    closeUnsaved()
    if (topic && keepToken && editor.unanswered.length) {
      void settleTopicEdit(topic, editor.unanswered, keepToken).then(saved => {
        if (saved && pageMounted && !edit.value) uni.showToast({ title: t('publish.updated'), icon: 'success' })
      })
    }
    then()
  }
  if (!editChanged(editor)) {
    leave()
    return
  }
  leaveDialog.ask(() => {
    if (edit.value === editor) leave()
  })
}

/* An editor left by the browser's back, a swipe or the sidebar, which cannot be stopped (keptInput). */
function keepEditor() {
  const topic = post.value
  const editor = edit.value
  if (!topic || !editor) return
  if (!editSaving.value) takeTypedText()
  if (editChanged(editor)) {
    leaveForm(keepToken, `topic:${topic.id}`, {
      ...editor, unanswered: [...editor.unanswered], base: { content: topic.content, category: topic.category, edited_at: topic.edited_at },
    })
  }
  if (!editSaving.value && keepToken && editor.unanswered.length) void settleTopicEdit(topic, editor.unanswered, keepToken)
  // A save that is still out finds the editor gone and looks its own answer up (saveEdit).
  dropEditor()
}
// It comes back only over the topic it was opened on, or over what it had sent itself.
function reopenEditor(topic: Post) {
  const left = takeLeftForm<LeftTopicEditor>(keepToken, `topic:${topic.id}`)
  if (!left || !topicEditable.value || replyRestricted.value) return
  const { base, ...editor } = left
  const asOpened = topic.content === base.content && topic.category === base.category && topic.edited_at === base.edited_at
  if (!asOpened && !editor.unanswered.some(sent => storesTopicEdit(topic, sent))) return
  if (!editor.textTouched) editor.text = topic.content
  if (!editor.boardTouched) editor.category = topic.category ?? null
  if (!editChanged(editor)) return
  edit.value = editor
  uni.showToast({ title: t('publish.draftRestored'), icon: 'none' })
}

const comments = ref<PostComment[]>([])
// D-71 W1: the replies are read a page at a time, newest first. This is how far back they go.
const earlierComments = ref<EarlierComments>('end')
const loading = ref(true)
const loadingComments = ref(false)
// Distinct from "post is null": a transport failure must not render as a
// missing post. Only the catch in loadPostForCurrentAccount sets this.
const loadError = ref(false)
// The same distinction for the comment list, which has its own request.
const commentsError = ref(false)
const commentText = ref('')
const replyTo = ref<PostComment | null>(null)
// A reply to somebody is sent with their name in front, and the two together have the limit of a reply.
const replyPrefix = computed(() => (replyTo.value ? `@${replyTo.value.profile?.nickname || t('app.user')} ` : ''))
// How far what would be sent is over that limit; below 0, how much is left.
const replyOver = computed(() => (replyPrefix.value + commentText.value).trim().length - MAX_COMMENT)
// D-70 V4: the reply a returning reader was answering when they went to sign in, by its id,
// until the replies have been read and it can be looked up in them, or until they send.
const returnedReplyToId = ref('')
// Send waits until that reply is found or known to be gone; a read of the replies that failed keeps
// the existing manual send.
const replyTargetPending = computed(() => !!returnedReplyToId.value
  && (loadingComments.value || !commentsError.value))
// D-71 W6 f: onLoad has put a returned draft's text in the box, or the page came back to a topic that is gone with a text
// in it (D-78 item 20 c). Where the page has no box (the
// topic is not there, takes no replies, is by someone the reader has blocked, or the account is
// restricted) the text is shown once with a way to copy it, as the list's reply sheet shows it.
let returnedDraftWaits = false
function offerReturnedDraft() {
  if (!returnedDraftWaits) return
  returnedDraftWaits = false
  const text = commentText.value
  if (!text || (post.value && !post.value.locked_at && !authorBlocked.value && !replyRestricted.value)) return
  uni.showModal({
    title: t('plaza.replyDraftUnsent'),
    content: text,
    confirmText: t('chat.copy'),
    cancelText: t('a11y.close'),
    success: result => { if (result.confirm) uni.setClipboardData({ data: text }) },
  })
}
const submitting = ref(false)
// SPEC 6.4: a reply whose send failed stays in the box, with a line under it to
// send it again. failedReply is what that send carried, so the retry can tell
// whether it was written after all.
const replyFailed = ref(false)
let failedReply: FailedReply | null = null
// The reply that failed send was kept as answering: that send may have gone to the topic itself
// while the reply was still to be looked up, and a retry is for the box as it was then.
let failedReplyTarget: string | null = null
watch(commentText, typed => {
  // The line belongs to the text that failed, not to whatever is typed next.
  if (replyFailed.value && typed !== failedReply?.typed) replyFailed.value = false
})
// Somebody the reader blocks is not answered any more: what is typed stays, as a reply to the topic.
// Not while a send is out or its outcome is unknown, since that send named the reply. And not while
// the topic's own author is blocked: there is no box then, and unblocking brings it back as it was.
watch(() => !submitting.value && !replyFailed.value && !authorBlocked.value
  && !!replyTo.value && blockedIds.value.has(replyTo.value.user_id), blocked => {
  if (blocked) replyTo.value = null
})
// D-75 item 2: what is typed here and not sent stays in this browser for the account, by topic.
// keepToken is taken when the page reads the topic; signed out nothing is kept.
let keepToken: AccountRequestToken | null = null
let sendingText: string | null = null
// The page empties the box itself once its send is answered or a retry finds it stored (D-78 item 30 e 3), and the x on
// the bar over the box is the reader letting the reply go (e 4). Set right before that change, and read once by the watch below.
let boxChangedBy: 'page' | 'reader' | null = null
function dropReplyTarget() {
  boxChangedBy = 'reader'
  replyTo.value = null
}
const keptReplyId = () => `reply:${postId.value}`
watch([commentText, () => replyTo.value?.id || returnedReplyToId.value], ([typed, replyToId], [typedBefore, answeredBefore]) => {
  const changedBy = boxChangedBy
  boxChangedBy = null
  // The text of a send that is out is not kept again: the topic opened meanwhile has an empty box.
  if (submitting.value && typed === sendingText) return
  // Locked, or a restricted account: the lookup of the reply answered is given up, and what is kept
  // for later stays as it is.
  if (replyRestricted.value || post.value?.locked_at) return
  const kept = readKept(keepToken, keptReplyId())
  // Emptied by the page: the same topic open on a page above may have kept another text since, and that stays.
  if (changedBy === 'page' && kept && kept.text !== typedBefore) return
  // Only the reply answered has changed. The same topic open on a page above may have kept something since: a text typed
  // later stays. And when the page let the reply go by itself (its person was blocked, or it is gone), only what this box
  // kept goes on without it: not a text sent from there, nor one that answers another reply by now. The x on the bar is the
  // reader's own.
  if (typed === typedBefore) {
    const letGo = changedBy !== 'reader' && !replyToId && !comments.value.some(comment => comment.id === answeredBefore && !blockedIds.value.has(comment.user_id))
    if (letGo ? kept?.text !== typed || kept.replyToId !== answeredBefore : !!kept && kept.text !== typed) return
  }
  writeKept(keepToken, keptReplyId(), typed ? { text: typed, replyToId: replyToId || null } : null)
})
let postLoadEpoch = 0
let commentsLoadEpoch = 0
// After a reply is removed the list and the count are read again. This moves when such a read
// starts and when a reply that was being sent is answered, so a read that was out while either
// happened is known to be older than what is shown.
let commentListEpoch = 0
const reportLoading = createOwnedLoading()
let pageMounted = true

function resetPostAccountState() {
  postLoadEpoch += 1
  commentsLoadEpoch += 1
  commentText.value = ''
  replyTo.value = null
  returnedReplyToId.value = ''
  submitting.value = false
  replyFailed.value = false
  failedReply = null
  translated.value = false
  originalShown.value = false
  translationFailed.value = false
  translationEpoch += 1
  translatedContent.value = ''
  dropEditor()
  if (post.value) post.value.liked_by_me = false
  marks.value = { watch: false, save: false }
  comments.value = comments.value.map(comment => ({ ...comment, liked_by_me: false }))
  reportLoading.cancel()
}

const stopAccountTransitionListener = onAccountTransition(({ userId, previousUserId }) => {
  resetPostAccountState()
  // "Nobody is signed in" is announced once at the start even though nobody was before. The watch
  // below sees no change in that, so a read the reset has just dropped is made again from here.
  if (userId === previousUserId && (loading.value || loadingComments.value)) void loadPostForCurrentAccount()
})
onUnmounted(() => {
  pageMounted = false
  postLoadEpoch += 1
  commentsLoadEpoch += 1
  reportLoading.cancel()
  stopAccountTransitionListener()
})

watch(() => currentUser.value?.id ?? null, (userId, previousUserId) => {
  if (userId === previousUserId) return
  // This route can survive an auth event long enough for the next profile to
  // render. Never expose the previous account's in-progress comment draft.
  commentText.value = ''
  replyTo.value = null
  returnedReplyToId.value = ''
  attachPendingIds.value = []
  attachNotice.value = ''
  if (postId.value) void loadPostForCurrentAccount()
})

// A read made for the replies now shown is used only while the page still shows them, to the same account.
function repliesShown() {
  const postEpoch = postLoadEpoch
  const commentsEpoch = commentsLoadEpoch
  const accountId = currentUser.value?.id ?? null
  return () => pageMounted && postEpoch === postLoadEpoch && commentsEpoch === commentsLoadEpoch
    && (currentUser.value?.id ?? null) === accountId
}

// Looks further back for a reply the page has not read. Not for a topic whose author the reader
// has blocked: the page shows none of it, and reads no more of it.
function findEarlierReply(named: { id?: string; at?: number }, shown: () => boolean) {
  return authorBlocked.value ? undefined : findComment({ comments, earlierComments }, postId.value, named, shown)
}

// The replies arrive after the page opens, and again from "retry". Whenever they do, the reply a
// returning reader was answering is looked up in them. One the page has not read back to is looked
// for further back (D-71 W1), and Send waits meanwhile. Answers false while that is not known, and
// the reply stays noted.
async function restoreReplyTarget(): Promise<boolean> {
  const returnedId = returnedReplyToId.value
  if (!returnedId) return true
  // Restricted, or closed meanwhile: the notice stands where the box would be. The reply stays noted,
  // as what is kept does, so a send once that is over still goes to it.
  if (replyRestricted.value || post.value?.locked_at) return true
  const shown = repliesShown()
  const answered = comments.value.find(comment => comment.id === returnedId)
    ?? (earlierComments.value === 'end' ? null : await findEarlierReply({ id: returnedId }, shown))
  // A topic whose author the reader has blocked shows no reply box: the reply stays noted meanwhile.
  if (answered === undefined || authorBlocked.value || !shown() || returnedReplyToId.value !== returnedId) return false
  const loaded = comments.value.find(comment => comment.id === returnedId)
  const blocked = !!answered && blockedIds.value.has(answered.user_id)
  // Read by its id but further back than the replies read so far. A list read back to the first
  // reply without it means it is gone.
  if (answered && !blocked && !loaded && earlierComments.value !== 'end') return false
  returnedReplyToId.value = ''
  if (blocked) {
    const title = t(hasVisibleText(commentText.value) ? 'plaza.replyTargetBlocked' : 'plaza.blockedAuthor')
    uni.showToast({ title, icon: 'none', duration: 3500 })
  } else if (loaded) replyTo.value = loaded
  // Not there to read any more. The text stays, as a reply to the topic.
  else uni.showToast({ title: t('plaza.replyTargetGone'), icon: 'none', duration: 3500 })
  return true
}

// What a returned draft and a link name is looked for in the replies read, and further back: one
// after the other, since each may read earlier replies, and the draft first, since Send waits for it.
async function findNamedReplies() {
  if (await restoreReplyTarget()) await applyReplyAnchor()
}

// A lookup given up while the account was restricted or the topic closed runs again once that is over:
// the reply stays noted meanwhile, and Send would stay held by it.
watch(() => replyRestricted.value || !!post.value?.locked_at, (held, wasHeld) => {
  if (wasHeld && !held && returnedReplyToId.value && !loadingComments.value && !commentsError.value) void findNamedReplies()
})

// "Show earlier replies", and the retry of a read of them that failed. Sending is not held for it.
async function loadEarlierReplies() {
  if (authorBlocked.value) return
  const shown = repliesShown()
  // What a returned draft or a link names may be among them now.
  if (await loadEarlierComments({ comments, earlierComments }, postId.value, shown) && shown()) await findNamedReplies()
}

// Per-thread expand state. Stores top-level comment ids whose >3 replies
// are unfolded. Replaced (not mutated) on toggle so Vue's Set reactivity
// reliably triggers re-render across both H5 and mp-weixin runtimes.
const expandedReplies = ref<Set<string>>(new Set())

function toggleReplies(parentId: string) {
  const next = new Set(expandedReplies.value)
  if (next.has(parentId)) next.delete(parentId)
  else next.add(parentId)
  expandedReplies.value = next
}

const commentThreads = computed(() => groupCommentsByParent(comments.value))

const postId = ref('')

/*
 * Render-side safety net for post.image_dimensions.
 *
 * See pages/index/index.vue for the contract. Single-post variant: the
 * cache is a plain array (no id keying needed) since this page renders
 * exactly one post. DB values always win; onImgLoad only patches the
 * idx when the DB slot is missing or 0×0.
 */
const measuredDims = ref<ImageDim[]>([])

function effectiveDims(): ImageDim[] | null {
  const fromDb = post.value?.image_dimensions
  if (Array.isArray(fromDb) && fromDb.length > 0 && fromDb.some((d) => d && d.w > 0 && d.h > 0)) {
    return fromDb
  }
  return measuredDims.value.length > 0 ? measuredDims.value : null
}

function onImgLoad(e: any, idx: number) {
  const fromDb = post.value?.image_dimensions
  if (Array.isArray(fromDb) && fromDb[idx] && fromDb[idx].w > 0 && fromDb[idx].h > 0) return
  const natural = readNaturalDims(e)
  if (!natural) return
  const next = measuredDims.value.slice()
  next[idx] = natural
  measuredDims.value = next
}

/* ---------- AI translation (post content)
   Mirrors the detail-page pattern: cache-first, one button between the translation
   and the original. A translation that could not finish leaves the author's words, with a line that says so
   (D-78 item 21). */
const { translateResult, getCached, pending: translatePending } = useTranslate()
const translated = ref(false)
const originalShown = ref(false)
const translationFailed = ref(false)
let translationEpoch = 0
const translatedContent = ref('')

/*
 * Same two-layer pattern as the item detail page:
 *   - default:  localize(post.content_i18n, post.content) picks the
 *               pre-translated entry from the jsonb map, falling back
 *               to the author's original on a missing/legacy row
 *   - A文 mode: the user explicitly asked for an AI re-translation
 */
const displayContent = computed(() => {
  if (!post.value) return ''
  if (originalShown.value) return post.value.content
  if (translated.value && translatedContent.value) return translatedContent.value
  return localize(post.value.content_i18n, post.value.content)
})
// The line and Retry stand only while the author's words show. A translation the page asked for by itself that arrives
// after the button's one failed, or before, is shown, and the failure is over.
watch(() => translationFailed.value && !!post.value && displayContent.value !== post.value.content, over => {
  if (over) translationFailed.value = false
})
const officialContent = computed(() => post.value?.is_official ? splitOfficialTopicLinks(displayContent.value) : [])

// #ifdef MP-WEIXIN
function copyOfficialLink(url: string) {
  uni.setClipboardData({
    data: url,
    success: () => uni.showToast({ title: t('events.linkCopied'), icon: 'none' }),
  })
}
// #endif

async function ensureTranslation() {
  const source = post.value
  if (!source?.content) return
  const target = lang.value as 'en' | 'zh'
  const epoch = translationEpoch
  const loadEpoch = postLoadEpoch
  translationFailed.value = false
  // An English translation of a topic may keep a Chinese name.
  const cached = getCached(source.content, target, true)
  if (cached) {
    translatedContent.value = cached
    return
  }
  const result = await translateResult(source.content, target, true)
  if (pageMounted && epoch === translationEpoch && loadEpoch === postLoadEpoch
    && lang.value === target && post.value?.id === source.id && post.value.content === source.content) {
    if (result.verified) translatedContent.value = result.text
    else {
      translated.value = false
      translationFailed.value = true
    }
  }
}

async function toggleTranslate() {
  if (!post.value) return
  if (displayContent.value !== post.value.content) {
    originalShown.value = true
    return
  }
  originalShown.value = false
  if (displayContent.value !== post.value.content) return
  const epoch = translationEpoch
  await awaitAuthReady()
  if (epoch !== translationEpoch || !requireAuth()) return
  translated.value = true
  await ensureTranslation()
}

function resetTranslation() {
  translationEpoch += 1
  originalShown.value = false
  translated.value = false
  translationFailed.value = false
  translatedContent.value = ''
}
watch(lang, resetTranslation)

onLoad((options) => {
  if (options?.id) {
    postId.value = options.id as string
  }
  try {
    anchorQuery.at = options?.reply_at ? decodeURIComponent(String(options.reply_at)) : ''
  } catch {
    anchorQuery.at = ''
  }
  anchorQuery.id = options?.comment ? String(options.comment) : ''
  // #ifdef H5
  // uni-h5 encodes an already-encoded notification query again. Keep the address a reader
  // copies usable on a first visit, without relaxing the return parser's encoding rules.
  if (anchorQuery.at && typeof window !== 'undefined' && window.location.hash.startsWith('#/pages/post/index?')) {
    const query = new URLSearchParams(window.location.hash.slice(window.location.hash.indexOf('?') + 1))
    // Do not turn repeated or otherwise invalid parameters into an accepted address.
    if (query.getAll('reply_at').length === 1) {
      query.set('reply_at', anchorQuery.at)
      const route = parseReturnRoute(`/pages/post/index?${query.toString()}`, 'welcome')
      const target = route?.params.id === postId.value.toLowerCase() ? canonicalReturnRoute(route) : null
      if (target && window.location.hash !== `#${target}`) {
        // The router rewrites the page it leaves from `current`, so that is replaced as well.
        window.history.replaceState({ ...window.history.state, current: target }, '', `#${target}`)
      }
    }
  }
  // #endif
  // D-70 V4: what a signed-out reader had in the box when they went to sign in is put back, for
  // the account that signed in and under the topic it was written for. Nothing is sent.
  const draft = consumeLoginReturnAction('/pages/post/index', {
    userId: getActiveAccountId(), identityGeneration: captureAccountIdentityGeneration(),
  })
  if (draft?.kind === 'reply' && draft.postId === postId.value) {
    commentText.value = draft.text
    returnedReplyToId.value = draft.replyToId ?? ''
    returnedDraftWaits = true
  }
})

onUnload(() => {
  expandedReplies.value = new Set()
  keepEditor()
})

onShareAppMessage(() => {
  const p = post.value
  // SPEC 6.10: a hidden topic is shared as a notice about itself, with none of its text or images.
  if (!p && goneState.value === 'hidden') {
    const { title, path, imageUrl } = hiddenTopicShare(postId.value, t)
    return { title, path, imageUrl }
  }
  if (!p) return { title: t('share.plaza'), path: '/pages/plaza/index' }
  const firstLine = Array.from((p.title || localize(p.content_i18n, p.content || '')).split('\n')[0]).slice(0, 50).join('').trim() || t('share.plaza')
  return {
    title: firstLine,
    path: `/pages/post/index?id=${p.id}`,
    imageUrl: p.images?.[0] || '',
  }
})

onShareTimeline(() => {
  const p = post.value
  if (!p && goneState.value === 'hidden') {
    const { title, query, imageUrl } = hiddenTopicShare(postId.value, t)
    return { title, query, imageUrl }
  }
  if (!p) return { title: t('share.plaza') }
  const firstLine = Array.from((p.title || localize(p.content_i18n, p.content || '')).split('\n')[0]).slice(0, 50).join('').trim() || t('share.plaza')
  return {
    title: firstLine,
    query: `id=${p.id}`,
    imageUrl: p.images?.[0] || '',
  }
})

onMounted(() => {
  void loadPostForCurrentAccount()
})

async function loadPostForCurrentAccount() {
  if (!postId.value) {
    loading.value = false
    return
  }
  const requestEpoch = ++postLoadEpoch
  const commentsRequestEpoch = ++commentsLoadEpoch
  loading.value = true
  loadingComments.value = true
  loadError.value = false
  commentsError.value = false
  goneState.value = null
  ownHidden.value = null
  try {
    // fetchPost/fetchComments annotate liked_by_me from currentUser. Wait for
    // session hydration so a cold deep link does not permanently render every
    // like as belonging to an anonymous viewer.
    await awaitAuthReady()
    if (!pageMounted || requestEpoch !== postLoadEpoch) return
    // The block list decides what this page shows, so it is read before the topic.
    // If it cannot be read the topic still opens: a block hides, it does not gate.
    if (currentUser.value) await ensureBlockedLoaded()
    if (!pageMounted || requestEpoch !== postLoadEpoch) return
    // D-75 item 2: a reply typed here before and not sent is put back before the replies are asked
    // for, so that the reply it answered is looked up in them. A draft back from a sign-in stays
    // instead, and is kept from now on.
    keepToken = currentUser.value ? captureAccountRequest(currentUser.value.id) : null
    const kept = commentText.value || returnedReplyToId.value ? null : readKept(keepToken, keptReplyId())
    if (kept) {
      commentText.value = kept.text
      returnedReplyToId.value = kept.replyToId ?? ''
    } else if (commentText.value) {
      writeKept(keepToken, keptReplyId(), { text: commentText.value, replyToId: replyTo.value?.id || returnedReplyToId.value || null })
    }
    // The replies are asked for along with the topic, not after it, so opening a topic does not
    // wait on two requests in a row. Their answer is read further down, under a topic that is
    // there to show them under. When the topic is missing or could not be read nothing reads it,
    // so a failure is marked as seen here and is never left unhandled.
    const repliesRead = fetchComments(postId.value)
    repliesRead.catch(() => {})
    const p = await fetchPost(postId.value)
    if (!pageMounted || requestEpoch !== postLoadEpoch) return
    if (p) {
      post.value = p
      addPostToHistory(p)
      void loadAttachPending(p)
      void loadMarks(p)
      loadTopicEvent(p)
      reopenEditor(p)
      try {
        const rows = await repliesRead
        if (!pageMounted || requestEpoch !== postLoadEpoch || commentsRequestEpoch !== commentsLoadEpoch) return
        showNewestComments({ comments, earlierComments }, rows)
        commentsError.value = false
        void findNamedReplies()
      } catch (err: any) {
        if (!pageMounted || requestEpoch !== postLoadEpoch || commentsRequestEpoch !== commentsLoadEpoch) return
        // Same discipline the outer catch applies to the post: a transport
        // failure must not read as "nobody has commented". Without this the
        // header still says (12) while the body says the thread is empty, and
        // the toast that explained it is gone in 2.5s.
        commentsError.value = true
        uni.showToast({ title: friendlyErrorMessage(err, lang.value as 'en' | 'zh'), icon: 'none', duration: 2500 })
      }
    } else {
      // Row security answers "no row" for a hidden topic and for a deleted one alike, so ask
      // which it is. If that cannot be read either, this is a failed load like any other: the
      // catch below names it and offers the retry. It is never shown as a deleted topic.
      post.value = null
      const gone = await fetchGoneTopic(postId.value, !!currentUser.value)
      if (!pageMounted || requestEpoch !== postLoadEpoch) return
      ownHidden.value = gone.own
      goneState.value = gone.state
    }
  } catch (err: any) {
    if (!pageMounted || requestEpoch !== postLoadEpoch) return
    // Only a transport/server failure lands here — fetchPost resolves to null
    // for a genuinely missing row. Keeping the two apart is what stops the
    // page from claiming the post was deleted when the network dropped.
    loadError.value = true
    uni.showToast({ title: friendlyErrorMessage(err, lang.value as 'en' | 'zh'), icon: 'none' })
  } finally {
    if (pageMounted && requestEpoch === postLoadEpoch) {
      loading.value = false
      if (commentsRequestEpoch === commentsLoadEpoch) loadingComments.value = false
      // The page knows now whether it has a reply box. A read that failed keeps the text for the retry.
      if (!loadError.value) offerReturnedDraft()
    }
  }
}

async function retryComments() {
  if (!postId.value || loadingComments.value) return
  const requestPostEpoch = postLoadEpoch
  const requestCommentsEpoch = ++commentsLoadEpoch
  const requestPostId = postId.value
  const requestAccountId = currentUser.value?.id ?? null
  const isCurrent = () => (
    pageMounted
    && requestPostEpoch === postLoadEpoch
    && requestCommentsEpoch === commentsLoadEpoch
    && postId.value === requestPostId
    && (currentUser.value?.id ?? null) === requestAccountId
  )
  loadingComments.value = true
  commentsError.value = false
  try {
    const rows = await fetchComments(requestPostId)
    if (!isCurrent()) return
    showNewestComments({ comments, earlierComments }, rows)
    // A notification link whose first read failed still names its reply, and a returned draft the one it answered.
    void findNamedReplies()
  } catch (err: any) {
    if (!isCurrent()) return
    commentsError.value = true
    uni.showToast({ title: friendlyErrorMessage(err, lang.value as 'en' | 'zh'), icon: 'none', duration: 2500 })
  } finally {
    if (isCurrent()) loadingComments.value = false
  }
}

/*
 * The replies and the topic read again, and what the server has is shown: after a reply is removed, and when the page is
 * back in front (D-78 item 20). The count is the one read, never the larger of it and the local one. Only what was read
 * again is replaced: the earlier replies the page has read back to stay, and so do the rows drawn, the box, the reply it
 * answers and the threads unfolded. The topic's text and board follow editedTopic. Answers the epoch of the read once the
 * list is replaced, 'gone' when the topic is not there any more and no reply is being sent, else null.
 */
async function rereadReplies(current: () => boolean): Promise<number | 'gone' | null> {
  const topicId = post.value?.id
  if (!topicId) return null
  const reread = ++commentListEpoch
  // A like given meanwhile stays as the reader left it.
  const likes = commentLikesMark()
  let rows: PostComment[]
  let fresh: Post | null
  try {
    [rows, fresh] = await Promise.all([fetchComments(topicId), fetchPost(topicId)])
  } catch {
    return null
  }
  // A reply still being sent may already be in the two reads, and its answer comes to the page as it is: nothing changes
  // while it is out, also when the topic is gone.
  if (!current() || submitting.value) return null
  if (!fresh) return 'gone'
  // The two reads are as old as their requests. A reply sent since then, or another one removed, is not in them: the list
  // is newer than they are, and stays as shown.
  if (reread !== commentListEpoch) return null
  showNewestComments({ comments, earlierComments }, rows, true, likes)
  commentsError.value = false
  // The community list keeps its own copy of this topic.
  for (const topic of [post.value, posts.value.find(p => p.id === topicId)]) {
    if (!topic) continue
    topic.comment_count = fresh.comment_count
    topic.locked_at = fresh.locked_at
  }
  // The reply a returned draft answers may be among the replies read again.
  if (returnedReplyToId.value) void findNamedReplies()
  return reread
}

// Back on the topic from another page, what was written and changed meanwhile is shown (D-78 item 20). Not the first time
// the page shows, when it reads the topic itself, nor while it loads, after a read that failed (that has its retry), for a
// topic whose author the reader has blocked (the page shows none of it), or while a reply is being sent or looked for.
let shownBefore = false
onShow(() => {
  if (!shownBefore) {
    shownBefore = true
    return
  }
  if (!post.value || loading.value || loadingComments.value || loadError.value || commentsError.value || authorBlocked.value
    || submitting.value) return
  const shown = repliesShown()
  void rereadReplies(shown).then(read => {
    if (read !== 'gone' || !shown()) return
    // Removed or hidden meanwhile: the page says which, as on opening. The box goes with the topic, so a text left in it
    // is offered once with a way to copy it, as a returned draft is.
    if (commentText.value) returnedDraftWaits = true
    void loadPostForCurrentAccount()
  })
})

function goBack() { navigateBackOr(goPlaza) }
function onBack() { leaveEditor(goBack) }
function goPlaza() { uni.switchTab({ url: '/pages/plaza/index' }) }
function goToAttachedItem(id: string) {
  uni.navigateTo({ url: `/pages/detail/index?id=${id}` })
}
/* Author avatar/name → seller page (default 商品 tab — meeting decision). */
function goSeller(userId: string) {
  uni.navigateTo({ url: `/pages/seller/index?id=${userId}` })
}

async function onToggleLike() {
  await awaitAuthReady()
  if (!requireAuth() || !post.value) return
  try {
    await toggleLike(post.value)
  } catch (err: any) {
    uni.showToast({ title: friendlyErrorMessage(err, lang.value as 'en' | 'zh'), icon: 'none' })
  }
}

function onShare() {
  if (!post.value) return
  /* Server-side OG meta renders at /share-post/:id. See api/share-post.js. */
  let origin = BASE_URL
  // #ifdef H5
  if (typeof window !== 'undefined' && window.location?.origin) origin = window.location.origin
  // #endif
  const url = `${origin}/share-post/${post.value.id}`
  // An update that is only photos or linked items has one space for its text, so there may be
  // nothing to quote: the line then falls back the way the share titles above do.
  const words = (post.value.title || post.value.content).trim()
  const preview = (words.slice(0, 60).replace(/\n/g, ' ') || t('share.plaza')) + (words.length > 60 ? '\u2026' : '')
  // The phone's share sheet where there is one, else the line and the link are copied. Nothing is
  // awaited first: the browser opens the sheet only straight from the tap.
  void shareListing({ title: preview, text: preview, url }, t, 'plaza.contentCopied')
}

function previewImage(urls: string[], idx: number) {
  uni.previewImage({ urls, current: urls[idx] })
}

function onMore() {
  if (!post.value || !currentUser.value || editSaving.value) return
  if (post.value.user_id !== currentUser.value.id) {
    void onPostLongPress()
    return
  }
  if (edit.value || !topicEditable.value) {
    onDelete()
    return
  }
  const postId = post.value.id
  const accountToken = captureAccountRequest(currentUser.value.id)
  const actionEpoch = postLoadEpoch
  uni.showActionSheet({
    itemList: [t('profile.edit'), t('plaza.delete')],
    itemColor: DIALOG_INK,
    success: (res) => {
      if (actionEpoch !== postLoadEpoch || !isAccountRequestCurrent(accountToken) || post.value?.id !== postId) return
      if (res.tapIndex === 0) openEditor()
      else if (res.tapIndex === 1) onDelete()
    },
  })
}

function onDelete() {
  if (!post.value || !currentUser.value) return
  const postId = post.value.id
  const actionEpoch = postLoadEpoch
  const accountToken = captureAccountRequest(currentUser.value.id)
  const actionIsCurrent = () => (
    actionEpoch === postLoadEpoch
    && isAccountRequestCurrent(accountToken)
    && post.value?.id === postId
  )
  uni.showModal({
    title: t('plaza.deleteConfirm'),
    confirmColor: DIALOG_DANGER,
    success: async (r) => {
      if (!r.confirm || !actionIsCurrent()) return
      try {
        await deletePost(postId)
        if (!actionIsCurrent()) return
        dropEditor()
        uni.showToast({ title: t('profile.deleted'), icon: 'success' })
        setTimeout(() => { if (actionIsCurrent()) goBack() }, 800)
      } catch (err: any) {
        if (!actionIsCurrent()) return
        uni.showToast({ title: friendlyErrorMessage(err, lang.value as 'en' | 'zh'), icon: 'none' })
      }
    },
  })
}

async function onCommentTap(c: PostComment) {
  await awaitAuthReady()
  // A signed-out reader signs in first. What is in the box, and the reply tapped, go with them (D-70 V4).
  if (!requireAuth(undefined, 'navigateTo', {
    kind: 'reply', postId: post.value?.id ?? '', text: commentText.value, replyToId: c.id,
  }) || !currentUser.value) return
  if (replyRestricted.value || post.value?.locked_at) return
  replyTo.value = c
  // A reply the reader picks replaces one still to be looked up.
  returnedReplyToId.value = ''
}

async function onToggleCommentLike(comment: PostComment) {
  await awaitAuthReady()
  if (!requireAuth()) return
  try {
    await toggleCommentLike(comment)
  } catch (err: any) {
    uni.showToast({ title: friendlyErrorMessage(err, lang.value as 'en' | 'zh') || t('msg.actionFailed'), icon: 'none' })
  }
}

/* 1.5s + haptic — same rationale as the home feed and plaza pages.
   Long-press here surfaces report / delete actions; we want
   deliberate intent before either fires. Tuned 3s → 2s in batch #2,
   then 2s → 1.5s in batch #3a — 2s still tested as draggy in user
   acceptance; 1.5s keeps the deliberate-intent gate without feeling
   like waiting. Both post and comment longpress move together so the
   feel of the post detail surface is consistent. */
const postLongPress = useLongPress<[]>(() => onPostLongPress(), 1500)
const commentLongPress = useLongPress<[PostComment]>((c) => onCommentLongPress(c), 1500)
// Every reply row has a more button, and a topic can show a thousand replies and more. The glyph
// is made into a mask image once, set on the reply list, and each button paints it with its text
// color (as UIcon does on the mini-program), so a row adds no component, no element and no SVG.
const moreGlyphStyle = `--cs-more-glyph:url("data:image/svg+xml,${encodeURIComponent(
  ICONS['more-horizontal-regular'].replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" '),
)}")`

const postCardEl = ref<unknown>(null)
useDomKeydown(postCardEl, onPostKeyboardMenu)

// The reply box takes several lines. In the mini-program its key says Send and sends; on the web
// Enter sends and Shift, Ctrl or Cmd with Enter starts a new line, as in the reply sheet.
const commentInputEl = ref<unknown>(null)
let commentConfirmType = 'send'
// #ifdef H5
commentConfirmType = 'return'
// uni writes the confirm type into enterkeyhint, and no browser knows `return`: the phone's key
// would not say Send.
watch(commentInputEl, reference => {
  resolveHtmlElement(reference)?.querySelector<HTMLTextAreaElement>('textarea')?.setAttribute('enterkeyhint', 'send')
}, { flush: 'post' })
// #endif
/*
 * uni's textarea on the web hands what is typed to the page at most every 100 ms. This keeps the
 * page's text and the box in step at once: each key reaches the text as it is typed, and text the
 * page changes, such as a box emptied after a send, is in the box at once, so a late hand-over of
 * keys typed before cannot bring the sent text back. Keys typed after the change stay.
 */
function keepTextareaInStep(box: Ref<unknown>, text: Ref<string>): void {
  // #ifdef H5
  const native = (reference: unknown) => resolveHtmlElement(reference)?.querySelector<HTMLTextAreaElement>('textarea') ?? null
  watch(box, (reference, _previous, onCleanup) => {
    const element = native(reference)
    if (!element) return
    const sync = () => { text.value = element.value }
    element.addEventListener('input', sync)
    onCleanup(() => element.removeEventListener('input', sync))
  }, { flush: 'post' })
  watch(text, value => {
    const element = native(box.value)
    if (!element || element.value === value) return
    element.value = value
    // uni's own input handler then hands this value over in place of any that waits.
    element.dispatchEvent(new Event('input'))
  }, { flush: 'sync' })
  // #endif
}
// A box emptied by a send stays empty when the last keys before it are handed over late.
keepTextareaInStep(commentInputEl, commentText)
useDomKeydown(commentInputEl, onCommentKeydown)

function onCommentKeydown(e: KeyboardEvent) {
  // An Enter that confirms an IME candidate is not a send (as ChatThread.onComposerKeydown).
  if (e.isComposing || e.keyCode === 229) return
  if (e.key !== 'Enter' || e.shiftKey || e.ctrlKey || e.metaKey) return
  e.preventDefault()
  // The box hands its text on at most every 100ms: send what it holds now.
  const native = resolveHtmlElement(commentInputEl.value)?.querySelector<HTMLTextAreaElement>('textarea')
  if (native) commentText.value = native.value
  onSubmitComment()
}

function onPostKeyboardMenu(event: KeyboardEvent) {
  if (event.key !== 'ContextMenu' && !(event.shiftKey && event.key === 'F10')) return
  // In the editor these keys open the menu of the text box.
  if (edit.value && (event.target as Element).closest('.topic-editor')) return
  event.preventDefault()
  event.stopPropagation()
  void onPostLongPress()
}

const commentEls = ref<unknown[]>([])
useDomKeydown(commentEls, event => {
  const comment = comments.value.find(row => row.id === (event.currentTarget as HTMLElement).dataset.id)
  if (comment) onCommentKeyboardMenu(event, comment)
})

function onCommentKeyboardMenu(event: KeyboardEvent, comment: PostComment) {
  if (event.key !== 'ContextMenu' && !(event.shiftKey && event.key === 'F10')) return
  event.preventDefault()
  event.stopPropagation()
  void onCommentLongPress(comment)
}

async function onCommentLongPress(c: PostComment) {
  await awaitAuthReady()
  if (!requireAuth() || !currentUser.value) return
  const isMine = c.user_id === currentUser.value.id
  const accountToken = captureAccountRequest(currentUser.value.id)
  const actionEpoch = postLoadEpoch
  const actionPostId = post.value?.id || ''
  const actionIsCurrent = () => (
    actionEpoch === postLoadEpoch
    && isAccountRequestCurrent(accountToken)
    && post.value?.id === actionPostId
  )
  const confirmDelete = () => uni.showModal({
    title: t('plaza.commentDeleteConfirm'),
    confirmColor: DIALOG_DANGER,
    success: async (r) => {
      if (!r.confirm || !actionIsCurrent()) return
      try {
        await deleteComment(c.id, actionPostId)
        if (!actionIsCurrent()) return
        removeShownComment({ comments, earlierComments }, c.id)
        // Mirror the add path (line ~597) — usePlaza.deleteComment only
        // decrements the feed-list copy, not this detail page's post ref,
        // so the header count would otherwise go stale.
        if (post.value) post.value.comment_count = Math.max(0, (post.value.comment_count || 0) - 1)
        // What else changed is the server's to say: the replies under this one are removed with
        // it, or kept as replies to the topic. If the list or the count cannot be read again, the
        // removal above stays as shown and nothing is reported.
        const reread = await rereadReplies(actionIsCurrent)
        if (typeof reread !== 'number') return
        // Replies under the removed one that lie further back than that read are asked for themselves.
        await rereadCommentsUnder({ comments, earlierComments }, actionPostId, c.id,
          () => actionIsCurrent() && reread === commentListEpoch && !submitting.value)
      } catch (err: any) {
        if (!actionIsCurrent()) return
        uni.showToast({ title: friendlyErrorMessage(err, lang.value as 'en' | 'zh'), icon: 'none' })
      }
    },
  })
  // A closed topic takes no replies, and while the topic is edited there is no box for one: the menu does not offer it.
  const actions: Array<{ label: string; run: () => void }> = isMine
    ? [{ label: t('plaza.delete'), run: confirmDelete }]
    : [
      ...(post.value?.locked_at || edit.value ? [] : [{ label: t('plaza.reply'), run: () => { if (!replyRestricted.value) { replyTo.value = c; returnedReplyToId.value = '' } } }]),
      { label: t('plaza.reportComment'), run: () => promptReport('comment', c.id) },
      { label: t('plaza.reportUser'), run: () => promptReportUser(c.user_id) },
    ]
  uni.showActionSheet({
    itemList: actions.map(action => action.label),
    itemColor: isMine ? DIALOG_DANGER : DIALOG_INK,
    success: (res) => {
      if (!actionIsCurrent()) return
      actions[res.tapIndex]?.run()
    },
  })
}

function promptReportUser(userId: string) {
  promptReport('user', userId)
}

async function onPostLongPress() {
  if (!post.value) return
  await awaitAuthReady()
  if (!requireAuth() || !currentUser.value) return
  if (post.value.user_id === currentUser.value.id) return
  const postId = post.value.id
  const userId = post.value.user_id
  const accountToken = captureAccountRequest(currentUser.value.id)
  const actionEpoch = postLoadEpoch
  uni.showActionSheet({
    itemList: [t('report.reportPost'), t('report.reportUser')],
    success: (res) => {
      if (actionEpoch !== postLoadEpoch || !isAccountRequestCurrent(accountToken) || post.value?.id !== postId) return
      if (res.tapIndex === 0) promptReport('post', postId)
      else if (res.tapIndex === 1) promptReport('user', userId)
    },
  })
}

function promptReport(targetType: 'post' | 'user' | 'item' | 'comment', targetId: string) {
  if (!currentUser.value) return
  const accountToken = captureAccountRequest(currentUser.value.id)
  const actionEpoch = postLoadEpoch
  const actionIsCurrent = () => actionEpoch === postLoadEpoch && isAccountRequestCurrent(accountToken)
  const reasons = targetType === 'user'
    ? [t('report.reasonSpam'), t('report.reasonAbuse'), t('report.reasonMisleading'), t('report.reasonOther')]
    : [t('report.reasonSpam'), t('report.reasonProhibited'), t('report.reasonMisleading'), t('report.reasonOther')]
  uni.showActionSheet({
    itemList: reasons,
    success: async (res) => {
      if (!actionIsCurrent()) return
      const reason = reasons[res.tapIndex]
      const note = await askReportNote(t)
      if (!isAccountRequestCurrent(accountToken)) return
      const loadingOwner = reportLoading.show(t('report.submitting') || t('login.wait'))
      try {
        await reportTarget(targetType, targetId, reason, note)
        reportLoading.hide(loadingOwner)
        if (!actionIsCurrent()) return
        // SPEC 6.10: a report on a topic or a reply says when it will be looked at.
        if (targetType === 'post' || targetType === 'comment') uni.showToast({ title: t('report.thanksCommunity'), icon: 'none', duration: 2500 })
        else uni.showToast({ title: t('report.thanks'), icon: 'none', duration: 2500 })
      } catch (err: any) {
        reportLoading.hide(loadingOwner)
        if (!actionIsCurrent()) return
        uni.showToast({ title: friendlyErrorMessage(err, lang.value as 'en' | 'zh') || t('report.failed'), icon: 'none' })
      }
    },
  })
}

async function onSubmitComment(_event?: unknown, retry?: FailedReply, pressed?: () => boolean) {
  // Send while "Didn't send" stands under this same text settles it as the line does: the thread says
  // whether that send was stored before anything goes out again.
  if (!retry && replyFailed.value && failedReply && commentText.value === failedReply.typed) return retryReply(true)
  await awaitAuthReady()
  // Send pressed while a reply waited to be retried goes on only with the box as it was at the press.
  if (pressed && !pressed()) return
  if (retry && (failedReply !== retry || !isAccountRequestCurrent(retry.token)
    || commentText.value !== retry.typed || (replyTo.value?.id || returnedReplyToId.value || null) !== failedReplyTarget)) return
  if (!requireAuth(undefined, 'navigateTo', {
    kind: 'reply', postId: post.value?.id ?? '', text: commentText.value, replyToId: replyTo.value?.id ?? null,
  }) || !currentUser.value) return
  if (replyRestricted.value || authorBlocked.value) return
  if (!hasVisibleText(commentText.value) || !post.value) return
  if (replyOver.value > 0) return
  if (submitting.value) return
  // D-70 V4: the box holds a reply that came back with a sign-in, and the reply it answered is
  // looked up once the replies have been read. They are still on their way: sent now, the text
  // would go to the topic itself. If they cannot be read, it is sent as it stands.
  if (replyTargetPending.value) return
  // The reply the text answers, also one still to be looked up: a send that fails keeps it.
  const keptReplyToId = replyTo.value?.id || returnedReplyToId.value || null
  // A send starts here. Whatever it carries, the returned draft no longer waits for that reply: a
  // later read of the replies must not hold the next send, nor put the reply on the next text.
  returnedReplyToId.value = ''
  const commentAccountToken = captureAccountRequest(currentUser.value.id)
  const submittedText = commentText.value
  const submittedReply = replyTo.value
  const text = replyPrefix.value + submittedText
  // D-75 item 2: what is sent is no longer kept; a send that fails writes it back below.
  sendingText = submittedText
  writeKept(commentAccountToken, keptReplyId(), null)
  const knownIds = comments.value.map(comment => comment.id)
  submitting.value = true
  replyFailed.value = false
  try {
    // 单层缩进语义：parent 永远指向顶层祖先。若 replyTo 是子评论，跳一级；
    // 否则就是它自己。groupCommentsByParent 渲染时也会做 walk-up 防御。
    const parentId = submittedReply
      ? (submittedReply.parent_comment_id ?? submittedReply.id)
      : undefined
    // SPEC 6.8: the reply that was answered is named too, so its author is the one told.
    const c = await createComment(post.value.id, text, parentId, submittedReply?.id)
    if (!isAccountRequestCurrent(commentAccountToken)) return
    // fetchComments hydrates reply_to_name from DB on next refresh; for the
    // optimistic push here we mirror the same logic by reading replyTo's nickname.
    c.reply_to_name = submittedReply
      ? (submittedReply.profile?.nickname ?? null)
      : null
    comments.value.push(c)
    // A slow submission must not erase a new draft or a newly selected reply.
    if (commentText.value === submittedText && replyTo.value === submittedReply) {
      boxChangedBy = 'page'
      commentText.value = ''
      replyTo.value = null
    }
    if (post.value) post.value.comment_count = (post.value.comment_count || 0) + 1
    uni.showToast({ title: t('plaza.commented'), icon: 'success' })
  } catch (err: any) {
    if (!isAccountRequestCurrent(commentAccountToken)) return
    // Also when the page was left meanwhile, unless something newer is kept for the topic by now.
    if (!readKept(commentAccountToken, keptReplyId())) {
      writeKept(commentAccountToken, keptReplyId(), { text: submittedText, replyToId: keptReplyToId })
    }
    // The reply still to be looked up comes back with the text, while the box holds that text.
    if (!submittedReply && keptReplyToId && !replyTo.value && !returnedReplyToId.value && commentText.value === submittedText) {
      returnedReplyToId.value = keptReplyToId
      // Replies that can be read by now are searched at once: Send would wait for the reply otherwise.
      if (!loadingComments.value && !commentsError.value) void restoreReplyTarget()
    }
    // The topic was closed after this page loaded: show the closed notice from now on.
    if (post.value && String(err?.message || '').includes('post_locked')) post.value.locked_at = new Date().toISOString()
    if (mutationCommitState(err) === 'unknown') {
      // The request went out and no answer says what became of it: a dropped
      // connection, a 5xx, a lost response. A refusal with a reason (a rule the
      // text broke, a rejected write) is not this, and keeps its own message.
      failedReply = {
        text: text.trim(), typed: submittedText, token: commentAccountToken,
        replyToId: submittedReply?.id ?? null,
        parentId: submittedReply ? (submittedReply.parent_comment_id ?? submittedReply.id) : null,
        knownIds,
      }
      failedReplyTarget = keptReplyToId
      replyFailed.value = true
    } else {
      uni.showToast({
        title: friendlyErrorMessage(err, lang.value as 'en' | 'zh'),
        icon: 'none',
        duration: 2500,
      })
    }
  } finally {
    commentListEpoch += 1
    if (isAccountRequestCurrent(commentAccountToken)) {
      submitting.value = false
      // What is typed or picked from now on is kept again, also while a retry reads the replies (D-78 item 30).
      sendingText = null
      // A reply picked or dropped while the send was out is kept now that it has ended, over nothing kept since but this
      // text.
      const answering = replyTo.value?.id || returnedReplyToId.value || null
      const kept = readKept(commentAccountToken, keptReplyId())
      if (commentText.value && answering !== keptReplyToId && (!kept || kept.text === commentText.value)
        && !replyRestricted.value && !post.value?.locked_at) {
        writeKept(commentAccountToken, keptReplyId(), { text: commentText.value, replyToId: answering })
      }
    }
  }
}

async function retryReply(sendChangedBox?: unknown) {
  // Send passes true. The account, this page, the text and the reply the box answered at that press are
  // what goes on: they are checked after each wait, and if any of them has changed nothing is sent and the
  // box stays as it is. The line's own tap passes its event.
  const sendBox = sendChangedBox === true
  if (replyRestricted.value) return
  const failed = failedReply
  const target = post.value
  if (!failed || !target || submitting.value || !isAccountRequestCurrent(failed.token)) return
  const pressed = { text: commentText.value, answering: replyTo.value?.id || returnedReplyToId.value || null }
  // Once the page is gone nothing goes on: what is kept for the topic stays as it is (D-78 item 30).
  const asPressed = () => pageMounted && isAccountRequestCurrent(failed.token) && post.value?.id === target.id
    && commentText.value === pressed.text && (replyTo.value?.id || returnedReplyToId.value || null) === pressed.answering
  const listEpoch = commentListEpoch
  submitting.value = true
  let stored = false
  try {
    // The failed send may have been written after all, its answer lost on the
    // way back. The thread says which: a reply that is there is shown, and only
    // one that is not is sent again.
    // Pressed with Send, the box is emptied below only as it was at the press; the shared check gets a
    // box of its own to leave alone.
    const found = await findFailedReply(failed, target, { comments, earlierComments, commentsError, commentText: sendBox ? ref('') : commentText, replyTo,
      ownChange: () => { boxChangedBy = 'page' } }, fetchComments,
      () => pageMounted && isAccountRequestCurrent(failed.token) && post.value?.id === target.id && listEpoch === commentListEpoch)
    if (found === null) return
    if (found) {
      failedReply = null
      replyFailed.value = false
      // That send was the reply. The box as the send left it (its text, answering the reply it was kept
      // for, or nothing, as that send went) is emptied, also when that reply has been found again since;
      // a box the reader has changed stays as it is.
      const answering = replyTo.value?.id || returnedReplyToId.value || null
      if ((!sendBox || asPressed()) && commentText.value === failed.typed && (answering === failedReplyTarget || answering === failed.replyToId)) {
        boxChangedBy = 'page'
        commentText.value = ''
        replyTo.value = null
      }
      // Nothing waits for the reply it answered any more.
      returnedReplyToId.value = ''
      uni.showToast({ title: t('plaza.commented'), icon: 'success' })
      stored = true
    }
  } catch {
    // The thread cannot be read either. The line stays, to be tapped again; a press of Send says so.
    if (sendBox && pageMounted && isAccountRequestCurrent(failed.token) && post.value?.id === target.id) uni.showToast({ title: t('error.loadFailed'), icon: 'none' })
    return
  } finally {
    if (isAccountRequestCurrent(failed.token)) submitting.value = false
  }
  if (stored) {
    // A box the reader had changed before pressing Send goes out on its own, as it was at the press.
    if (sendBox && commentText.value && asPressed()) await onSubmitComment(undefined, undefined, asPressed)
    return
  }
  // The topic's own author was blocked meanwhile: there is no box to send from, and unblocking brings it
  // back as it was, with its line.
  if (authorBlocked.value) return
  // Not written, and its person has been blocked since: it is not sent to them again.
  if (replyTo.value && blockedIds.value.has(replyTo.value.user_id)) {
    failedReply = null
    replyFailed.value = false
    const title = t(hasVisibleText(commentText.value) ? 'plaza.replyTargetBlocked' : 'plaza.blockedAuthor')
    uni.showToast({ title, icon: 'none', duration: 3500 })
    return
  }
  // The reply the text answers is looked up in the replies just read, so the send goes to it.
  await restoreReplyTarget()
  if (!pageMounted) return
  // Changed while the thread was read or the reply looked up: nothing is sent, the box stays as it is.
  if (sendBox && !asPressed()) return
  // Not known yet (a read of the replies still out, or an earlier page that could not be read): the
  // line stays, to be tapped again.
  if (replyTargetPending.value) {
    // Under a restriction, a closed topic or a blocked author the page says why; the line waits for that to end.
    if (!replyRestricted.value && !post.value?.locked_at && !authorBlocked.value) uni.showToast({ title: t('error.loadFailed'), icon: 'none' })
    return
  }
  // That send is known not to be there. A box that is no longer as it left it, answering another reply
  // or one that is gone (said so above), is not that send: the line closes, and the box stays for a
  // send of its own.
  if (commentText.value !== failed.typed || (replyTo.value?.id || returnedReplyToId.value || null) !== failedReplyTarget) {
    if (failedReply === failed) {
      failedReply = null
      replyFailed.value = false
    }
    // Send was pressed for that box: it goes out as it was at the press.
    if (sendBox) await onSubmitComment(undefined, undefined, asPressed)
    return
  }
  if (!pageMounted) return
  await onSubmitComment(undefined, failed)
}
</script>

<style lang="scss" scoped>
.secondary-content { display: flex; flex-direction: column; flex: 1; min-height: 0; }
.page {
  height: 100vh; height: 100dvh;
  background: var(--bg-subtle);
  max-width: 480px; margin: 0 auto;
  display: flex; flex-direction: column;
  overflow: hidden;
}

.header {
  display: flex; align-items: center; justify-content: space-between;
  padding: 11px 14px;
  padding-top: calc(11px + var(--mp-status-bar, env(safe-area-inset-top, 0px)));
  /* #ifdef MP-WEIXIN */
  /* keep the more button out from under the native capsule */
  padding-right: var(--mp-navbar-right-pad, 0px);
  /* #endif */
  background: var(--bg-elev-1);
  border-bottom: 0.5px solid var(--line-hair);
  flex-shrink: 0;
}
.back-btn {
  width: 32px; height: 32px;
  display: flex; align-items: center; justify-content: center; cursor: pointer;
}
.header-title { flex: 1; font-size: 16px; font-weight: 700; color: var(--text-primary); text-align: center; }
/* #ifdef H5 */
.header .header-language { padding: 0; }
@media (min-width: 768px) {
  .header .header-language { display: none; }
}
/* #endif */
.more-btn {
  width: 32px; height: 32px;
  display: flex; align-items: center; justify-content: center; gap: 3px;
  cursor: pointer;
}
.mb-dot { width: 3px; height: 3px; border-radius: 50%; background: var(--text-muted); }

.body { flex: 1; min-height: 0; }

.loading, .not-found {
  padding: 80px 16px; text-align: center; color: var(--text-subtle); font-size: 14px;
  display: flex; flex-direction: column; align-items: center; gap: 14px;
}
.back-home {
  padding: 10px 28px; background: var(--accent-primary); color: var(--ink-inverse);
  border-radius: 22px; font-size: 14px; font-weight: 600; cursor: pointer;
  &:active { opacity: 0.85; }
}

.post-card {
  background: var(--bg-elev-1); padding: 16px;
}
.post-head { display: flex; align-items: flex-start; gap: 10px; margin-bottom: 12px; }
.avatar { width: 42px; height: 42px; border-radius: 50%; background: var(--bg-subtle); flex-shrink: 0; }
.head-info { flex: 1; min-width: 0; }
.head-name-row { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.head-name { font-size: 15px; font-weight: 600; color: var(--text-primary); }
.head-time { font-size: 11px; color: var(--text-subtle); display: block; margin-top: 2px; }

/* official + illini badges → components/UBadge.vue (variants official/illini). */
.badge-pinned {
  background: var(--warning-soft); color: var(--warning-text);
  padding: 1px 6px; border-radius: 4px;
  .badge-pinned-label { font-size: 10px; font-weight: 600; color: var(--warning-text); letter-spacing: 0.02em; }
}

.content-wrap { display: flex; flex-direction: column; align-items: flex-start; }
.translate-failed { display: block; margin-top: 6px; font-size: 13px; line-height: 1.45; color: var(--text-secondary); }
.content {
  font-size: 15px; color: var(--text-primary); line-height: 1.55;
  white-space: pre-wrap; word-break: break-word; display: block;
}
.official-link { color: var(--brand); text-decoration: underline; cursor: pointer; }

/* The board chips and the text box as in the community's composer, in the place of the board link and the text. */
.topic-editor { display: flex; flex-direction: column; gap: var(--space-3); }
.editor-boards { display: flex; flex-wrap: wrap; gap: var(--space-2); }
.editor-board {
  display: flex; align-items: center; min-height: 44px; padding: 0 14px; border-radius: 22px; box-sizing: border-box;
  background: var(--bg-subtle); color: var(--text-muted); font-size: 13px; cursor: pointer;
}
.editor-board.active { color: var(--accent-action); background: var(--bg-elev-1); box-shadow: inset 0 0 0 1px var(--accent-action); }
.editor-text {
  width: 100%; min-height: 144px; padding: 12px; box-sizing: border-box;
  border: 1px solid var(--line-soft); border-radius: 12px; background: transparent;
  font-size: 16px; line-height: 1.5; color: var(--text-primary);
  /* As .input below: uni would split English words. */
  word-break: normal; overflow-wrap: break-word;
}
/* #ifdef H5 */
/* uni's auto-height box is one line high: all of the panel takes the tap. */
.editor-text :deep(.uni-textarea-wrapper) { min-height: 118px; }
/* #endif */
.editor-count { font-size: 12px; color: var(--text-muted); text-align: right; }
.editor-error { font-size: 13px; line-height: 1.5; color: var(--danger); }
.editor-actions { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: var(--space-2); }
.editor-btn {
  display: flex; align-items: center; justify-content: center; min-height: 44px; padding: 0 20px; box-sizing: border-box;
  border: 1px solid var(--line-soft); border-radius: 22px; font-size: 14px; font-weight: 600; color: var(--text-primary); cursor: pointer;
}
.editor-btn.primary { border-color: transparent; background: var(--accent-action); color: var(--ink-inverse); }
.editor-btn.disabled { opacity: 0.5; pointer-events: none; }
.translate-btn {
  min-width: 80px; min-height: 44px; border-radius: 12px;
  background: var(--bg-subtle); padding: 0 12px; margin-top: 8px;
  display: flex; align-items: center; justify-content: center;
  cursor: pointer; -webkit-tap-highlight-color: transparent;
  .translate-btn-label { font-size: 12px; color: var(--text-secondary); font-weight: 600; }
  &:active { background: var(--bg-inset); }
  &.loading { opacity: 0.7; pointer-events: none; padding: 0 12px; }
}

.images { display: flex; flex-direction: column; gap: 8px; margin-top: 12px; }
.post-img {
  /*
   * IMPORTANT: no max-height and no object-fit here. An earlier version
   * capped height at 480px which, combined with mode="widthFix", produced
   * a "stretched horizontally" effect on tall images (the element was
   * forced to 100% width but the browser clipped the computed height).
   * We now let the image's true aspect ratio dictate height — tall photos
   * just render tall. Very extreme cases (e.g. 1:5) still look reasonable
   * because the card itself is max 480px wide on mobile.
   */
  width: 100%;
  height: auto;
  display: block;
  border-radius: 10px;
  background: var(--bg-subtle);
  cursor: pointer;
}

/*
 * Attached-item chips (mig 041 post_items join table).
 * Plaza list at pages/plaza/index.vue:148-167 + :1498-1511 has the
 * source pattern. Copied verbatim here with margin adjusted: plaza's
 * "margin: 8px 14px 0 54px" left-insets to align under the avatar
 * column; detail page has no avatar inset, so margin is "12px 0 0 0"
 * (top spacing only). Sibling rule tightens subsequent chips to 8px
 * since the first chip's 12px gap from .images already reads as a
 * section break. P2b sprint may extract this into a shared component
 * (AttachedItemChip.vue); for now M0 keeps the two copies in sync
 * via grep for ".attached-item-card".
 */
.attached-item-card {
  margin: 12px 0 0 0;
  display: flex; align-items: center; gap: 10px;
  padding: 8px; border: 1px solid var(--border); border-radius: 10px;
  background: var(--bg-subtle);
  cursor: pointer;
  &:active { background: var(--bg-inset); }
}
.attached-item-card + .attached-item-card {
  margin-top: 8px;
}
.aic-img { width: 52px; height: 52px; border-radius: 8px; flex-shrink: 0; }
.aic-body { flex: 1; display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.aic-title { font-size: 13px; font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.aic-price { font-size: 14px; color: var(--ink); font-weight: 600; font-variant-numeric: tabular-nums; }
.aic-meta { display: flex; align-items: center; flex-wrap: wrap; gap: var(--space-1) var(--space-2); }
/* SPEC 6.6 status tags: neutral by default, the warning pair for a reserved item, quiet for a sold one. */
.aic-tag {
  flex: none; padding: 0 var(--space-2); border-radius: var(--radius-xs);
  font-size: var(--t-meta); line-height: var(--space-5); white-space: nowrap;
  color: var(--ink-soft); background: var(--surface); box-shadow: inset 0 0 0 1px var(--line-soft);
}
.aic-tag-reserved { color: var(--warning-text); background: var(--warning-soft); box-shadow: none; }
.aic-tag-sold { color: var(--ink-quiet); }

.stats-row {
  display: flex; gap: 28px; margin-top: 16px;
  padding-top: 14px; border-top: 0.5px solid var(--line-hair);
}
.stat-btn {
  display: flex; align-items: center; gap: 6px; cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  &:active { opacity: 0.6; }
}
.heart-img { width: 22px; height: 22px; }
.stat-num { font-size: 13px; color: var(--text-muted); font-weight: 500; &.active { color: var(--accent-danger); } }
.comments-section { background: var(--bg-elev-1); margin-top: 8px; }
.cs-header { padding: 14px 16px 8px; border-bottom: 0.5px solid var(--line-hair); }
.cs-title { font-size: 14px; font-weight: 700; color: var(--text-primary); }
.cs-empty { padding: 40px 16px; text-align: center; color: var(--text-subtle); font-size: 13px; }
/* Mirrors .ci-error / .ci-retry in the plaza comment sheet. */
.cs-error { display: flex; flex-direction: column; align-items: center; gap: 10px; }
.cs-retry {
  min-height: 44px; padding: 0 18px; border-radius: 8px;
  display: inline-flex; align-items: center; justify-content: center;
  background: var(--accent-action); color: var(--ink-inverse); font-weight: 650;
}
/* D-71 W1: the row above the oldest reply shown that reads the replies before it. */
.cs-earlier {
  display: flex; align-items: center; justify-content: center; gap: 10px;
  min-height: 44px; padding: 0 16px; border-bottom: 0.5px solid var(--line-hair);
  font-size: 13px; color: var(--text-subtle);
}
.cs-earlier-btn {
  min-height: 44px; display: inline-flex; align-items: center;
  color: var(--campus-blue); font-weight: 500; cursor: pointer;
}
.cs-item {
  display: flex; gap: 10px; padding: 12px 16px;
  border-bottom: 0.5px solid var(--line-hair);
}
.cs-avatar { width: 32px; height: 32px; border-radius: 50%; background: var(--bg-subtle); flex-shrink: 0; }
.cs-body { flex: 1; min-width: 0; }
.cs-top { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; }
.cs-name { font-size: 13px; font-weight: 600; color: var(--text-primary); }
.cs-time { font-size: 11px; color: var(--text-subtle); }
.cs-content {
  font-size: 14px; color: var(--text-primary); line-height: 1.5;
  margin-top: 2px; display: block; word-break: break-word;
}
.cs-folded { font-size: 13px; color: var(--text-subtle); }
.cs-actions {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 4px;
}
.cs-like-btn {
  display: flex;
  align-items: center;
  gap: 4px;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  padding: 2px 0;
  &:active { opacity: 0.6; }
}
.cs-more { display: inline-flex; align-items: center; justify-content: center; color: var(--text-subtle); cursor: pointer; }
.cs-more::before {
  content: '';
  width: 16px;
  height: 16px;
  flex-shrink: 0;
  background-color: currentColor;
  -webkit-mask-image: var(--cs-more-glyph);
  -webkit-mask-size: 100% 100%;
  -webkit-mask-repeat: no-repeat;
  mask-image: var(--cs-more-glyph);
  mask-size: 100% 100%;
  mask-repeat: no-repeat;
}
.cs-heart-img {
  width: 14px;
  height: 14px;
  transition: transform 0.15s;
  &:active { transform: scale(1.2); }
}
.cs-like-num {
  font-size: 11px;
  color: var(--text-subtle);
  font-weight: 500;
  font-variant-numeric: tabular-nums;
  &.active { color: var(--accent-danger); }
}
.cs-reply-btn {
  font-size: 12px;
  color: var(--text-subtle);
  font-weight: 500;
  cursor: pointer;
  padding: 2px 0;
  &:active { color: var(--text-secondary); }
}
.cs-item-child {
  padding-left: 48px;
}
.cs-expand-link {
  display: flex;
  align-items: center;
  padding: 6px 16px 6px 48px;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  &:active { opacity: 0.6; }
}
.cs-expand-text {
  font-size: 12px;
  color: var(--campus-blue);
  font-weight: 500;
}

.input-wrapper {
  flex-shrink: 0; background: var(--bg-elev-1);
  border-top: 0.5px solid var(--line-hair);
  /* Lifted above the soft keyboard via :style translateY (useKeyboardHeight). */
  transition: transform 0.22s ease-out; will-change: transform;
}
.reply-bar {
  display: flex; align-items: center; justify-content: space-between;
  padding: 7px 14px;
  background: rgba(185,69,44,0.08);
}
.reply-label { font-size: 12px; color: var(--accent-action); font-weight: 500; flex: 1; }
.reply-x {
  width: 22px; height: 22px; border-radius: 50%;
  display: flex; align-items: center; justify-content: center; cursor: pointer;
}
.rx-inner {
  width: 11px; height: 11px; position: relative;
  &::before, &::after {
    content: ''; position: absolute; top: 50%; left: 0;
    width: 11px; height: 1.5px; background: var(--accent-action);
  }
  &::before { transform: rotate(45deg); }
  &::after { transform: rotate(-45deg); }
}
.input-bar {
  /* flex-end: Send stays on the bottom row while the box grows. */
  display: flex; gap: 8px; align-items: flex-end; padding: 9px 12px;
  padding-bottom: calc(9px + env(safe-area-inset-bottom));
}
/* The line under the box takes over the bottom inset while it is shown. */
.input-bar.has-note { padding-bottom: var(--space-1); }
/* The count under the box; it gives the bottom inset to the line for a failed send when that follows. */
.reply-count { padding: 0 var(--space-4) calc(var(--space-2) + env(safe-area-inset-bottom)); }
.reply-count.has-note { padding-bottom: var(--space-1); }
.reply-count-t { font-size: var(--t-caption); line-height: var(--lh-caption); color: var(--text-muted); }
.reply-count.over .reply-count-t { color: var(--danger); }
.reply-failed { padding: 0 var(--space-4) calc(var(--space-2) + env(safe-area-inset-bottom)); cursor: pointer; }
.reply-failed-t { font-size: var(--t-caption); line-height: var(--lh-caption); color: var(--danger); }
.reply-restricted {
  min-height: 44px; box-sizing: border-box; align-items: center;
  font-size: 14px; line-height: 20px; color: var(--ink-soft);
}
.input {
  flex: 1; min-height: 40px;
  /* Grows up to 4 lines (20px x 4 + 20px padding), then scrolls inside, as the reply sheet's box.
     word-break: uni ships `uni-textarea { word-break: break-all }`, which splits English words. */
  max-height: 100px; overflow-y: auto;
  background: var(--bg-subtle); border-radius: 18px; box-sizing: border-box;
  padding: 10px 14px; line-height: 20px; font-size: 14px; color: var(--text-primary);
  word-break: normal; overflow-wrap: break-word;
}
.send-btn {
  padding: 0 18px; height: 40px; border-radius: 20px;
  background: var(--accent-primary); color: var(--ink-inverse);
  display: flex; align-items: center; cursor: pointer;
  .send-btn-label { font-size: 13px; color: var(--ink-inverse); font-weight: 600; }
  &.disabled { opacity: 0.3; pointer-events: none; }
}
.post-board { display: block; font-size: 12px; color: var(--accent-action); margin-bottom: 6px; }
.attach-pending { margin: 12px 0; padding: 12px 14px; border-radius: 12px; background: var(--bg-subtle); border: 1px solid var(--line-hair); }
.attach-pending-text { display: block; font-size: 14px; line-height: 1.5; color: var(--text-primary); }
.attach-pending-note { display: block; margin-top: 6px; font-size: 13px; color: var(--danger); }
.attach-pending-note.standalone { margin: 12px 0; }
.attach-pending-actions { display: flex; gap: 8px; margin-top: 10px; }
.attach-pending-btn { padding: 6px 14px; border-radius: 999px; font-size: 14px; color: var(--text-secondary); border: 1px solid var(--line-hair); }
.attach-pending-btn.primary { color: var(--brand); border-color: var(--brand); }
.attach-pending-btn.disabled { opacity: 0.5; pointer-events: none; }
.post-event { margin-bottom: 12px; padding: 0 12px; border-radius: 12px; box-shadow: inset 0 0 0 1px var(--line-soft); }
.post-topic-title { display: block; font-size: 22px; font-weight: 700; line-height: 1.4; margin-bottom: 12px; overflow-wrap: anywhere; }

/* P3.2: watch and save. */
.topic-marks { display: flex; gap: var(--space-2); margin-top: var(--space-3); }
.mark-btn {
  display: flex; flex-direction: column; justify-content: center;
  min-height: 44px; padding: 6px 14px; box-sizing: border-box;
  border: 1px solid var(--line-soft); border-radius: var(--radius-sm);
  background: var(--surface); cursor: pointer;
  &.on { background: var(--bg-subtle); }
  &.on .mark-label { font-weight: 600; }
}
.mark-label { font-size: 14px; line-height: 20px; color: var(--ink); }
.mark-hint { font-size: 12px; line-height: 16px; color: var(--ink-soft); }
/* P3.3: the reply a notification pointed at. */
.cs-item--anchor { background: var(--warning-soft); }
/* P3.6: the author's own view of a hidden topic. */
.hidden-own { padding: var(--space-4); }
.hidden-banner {
  display: flex; flex-direction: column; gap: var(--space-1);
  padding: var(--space-3); border-radius: var(--radius-sm); background: var(--warning-soft);
}
.hidden-banner-t { font-size: 14px; line-height: 20px; color: var(--ink); }
/* Greyed out by its colour, not by opacity: the quieter ink still reads at 4.5:1 on the page. */
.hidden-text { display: block; margin-top: var(--space-3); color: var(--ink-soft); }
</style>
