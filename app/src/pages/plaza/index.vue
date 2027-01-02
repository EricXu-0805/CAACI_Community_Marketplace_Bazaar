<template>
  <view class="page page-lock has-sidebar" :class="mpThemeClass" :style="mpChrome">
    <!-- #ifndef H5 -->
    <AppToast />
    <!-- #endif -->
    <!-- #ifdef H5 -->
    <AppSidebar current="plaza" />
    <!-- #endif -->

    <!-- The header below names no heading, and a board page's head is its own
         (SPEC 6.1), so the other two views get theirs here. -->
    <text v-if="view !== 'board'" class="sr-only" role="heading" aria-level="1">{{ pageHeading }}</text>

    <CommunityHeader
      v-model:search="searchText"
      :view="view"
      :board="view === 'board' ? selectedCategory : null"
      :desktop="isDesktop"
      :is-logged-in="isLoggedIn"
      @home="showHome"
      @all="showAll"
      @board="showBoard"
      @compose="openComposer"
      @login="goToLogin"
      @search-input="onSearchInput"
      @search-submit="onSearchSubmit"
      @search-open="openSearch"
    />

    <view v-if="view === 'all'" class="search-wrap">
      <view class="search-bar">
        <view class="sb-icon"></view>
        <input
          v-model="searchText"
          :placeholder="t('plaza.searchPlaceholder')"
          :aria-label="t('plaza.searchPlaceholder')"
          class="sb-input"
          confirm-type="search"
          :focus="searchFocused"
          @input="onSearchInput"
          @confirm="onSearchSubmit"
          @blur="searchFocused = false"
        />
        <view v-if="searchText" class="sb-clear" role="button" :aria-label="t('a11y.searchClear')" @click="clearSearch"></view>
      </view>
    </view>

    <!-- SPEC 6.1: a board page opens with its name, what belongs there, and a way
         to start a topic there; the sort tabs come under it. -->
    <view v-if="view === 'board' && selectedCategory" class="board-head">
      <view class="bh-text">
        <text class="bh-name" role="heading" aria-level="1">{{ t(`plaza.category.${selectedCategory}`) }}</text>
        <text class="bh-scope">{{ t(`plaza.boardScope.${selectedCategory}`) }}</text>
        <!-- SPEC 6.7.2: the events list is one tap from the board members' events are discussed on. -->
        <text v-if="selectedCategory === 'events-social'" class="bh-events" role="button" tabindex="0" data-test="board-events"
          @click="openEvents" @keydown.enter.prevent="openEvents">{{ t('events.calendarLink') }}</text>
      </view>
      <view class="bh-side">
        <text class="bh-compose" role="button" @click="openComposer">{{ t('plaza.write') }}</text>
        <!-- #ifdef H5 -->
        <!-- D-73 item 5: a signed-out reader changes the language here; the top bar has no room for it. Below 768px only, as on the topic page. -->
        <LanguageToggle v-if="authState === 'anonymous'" class="bh-language" />
        <!-- #endif -->
      </view>
    </view>

    <!-- Feed tabs live OUTSIDE the scroll area (directly under search) so
         they stay put while the feed scrolls — 闲鱼/xhs pattern. -->
    <scroll-view v-if="view !== 'home'" class="feed-tabs" scroll-x :show-scrollbar="false">
      <view class="ft-row" role="tablist" :aria-label="t('plaza.title')">
        <view
          v-for="tab in feedTabs"
          :key="tab.key"
          :class="['ft-chip', { active: activeTab === tab.key }]"
          role="tab"
          :tabindex="activeTab === tab.key ? 0 : -1"
          :aria-selected="activeTab === tab.key ? 'true' : 'false'"
          aria-controls="plaza-feed-panel"
          @click="activeTab = tab.key"
          ref="feedTabEls" :data-key="tab.key"
        >
          <text class="ft-label">{{ tab.label }}</text>
        </view>
      </view>
    </scroll-view>

    <scroll-view v-if="view === 'all' && !followingSignedOut" class="board-filters" scroll-x :show-scrollbar="false">
      <view class="board-row" :aria-label="t('plaza.board')">
        <view v-for="category in [null, ...POST_CATEGORIES]" :key="category || 'all'"
          class="board-chip" :class="{ active: selectedCategory === category }" role="button" tabindex="0"
          :aria-pressed="selectedCategory === category ? 'true' : 'false'"
          @click="selectCategory(category)" @keydown.enter="selectCategory(category)" @keydown.space.prevent="selectCategory(category)">
          <text>{{ category ? t(`plaza.category.${category}`) : t('plaza.allBoards') }}</text>
        </view>
      </view>
    </scroll-view>

    <scroll-view
      v-if="view !== 'home'"
      id="plaza-feed-panel"
      class="feed"
      role="tabpanel"
      scroll-y
      refresher-enabled
      :refresher-triggered="refreshing"
      @refresherrefresh="onRefresh"
      @scrolltolower="loadMore"
      @scroll="onFeedScroll"
    >
      <view class="feed-cols">
      <view class="feed-main">
      <!-- SPEC 6.2: the banners stay with all discussions; the home and the board pages have none. -->
      <PlazaBannerCarousel v-if="view === 'all'" />

      <!-- SPEC 6.2: 关注的人 is the same list, narrowed to what the people the reader
           follows have posted. Without an account it can only ask to sign in. -->
      <view v-if="followingSignedOut" class="empty">
        <UEmptyArt name="following" />
        <text class="empty-text">{{ t('plaza.signInFollowing') }}</text>
        <view class="state-btn" role="button" @click="goToLogin">{{ t('login.signIn') }}</view>
      </view>

      <view v-else-if="(loading || feedSettling) && posts.length === 0" class="post-skel-list">
        <view v-for="n in 3" :key="'ps' + n" class="post-skel">
          <view class="ps-head">
            <view class="ps-avatar u-sk"></view>
            <view class="ps-meta">
              <view class="ps-line u-sk" style="width: 38%"></view>
              <view class="ps-line u-sk" style="width: 22%; height: 9px"></view>
            </view>
          </view>
          <view class="ps-line u-sk" style="width: 94%"></view>
          <view class="ps-line u-sk" style="width: 68%"></view>
          <view class="ps-img u-sk"></view>
        </view>
      </view>

      <view v-else class="posts u-stagger" :key="activeTab"><!-- #ifdef H5 --><SearchMeant v-if="meant.length && visiblePosts.length && searchText.trim()" :pairs="meant" /><!-- #endif -->
        <template v-for="post in visiblePosts" :key="post.id">
        <!--
          A topic (a post with a title) lists as one row (SPEC 6.3.2). The whole
          row opens the topic; like, share, translate and report are on that
          page. An update has no title and keeps the card below.
        -->
        <view
          v-if="post.title"
          :class="['topic-row', 'u-rise', { 'has-thumb': post.images && post.images.length > 0 }]"
          role="button"
          :aria-label="topicRowLabel(post)"
          @click="goPostDetail(post)"
        >
          <view class="tr-text">
            <text class="tr-title" role="heading" aria-level="2">{{ post.title }}</text>
            <text v-if="post.content" class="tr-excerpt">{{ topicExcerpt(post) }}</text>
          </view>
          <view v-if="post.images && post.images.length > 0" class="tr-thumb" aria-hidden="true">
            <image class="tr-thumb-img" :src="thumbUrl(post.images[0], 'list')" mode="aspectFill" />
            <text v-if="post.images.length > 1" class="tr-thumb-more">+{{ post.images.length - 1 }}</text>
          </view>
          <text v-if="post.post_items && post.post_items.length > 0" class="tr-linked">{{ topicLinkedLine(post) }}</text>
          <view class="tr-meta">
            <template v-if="post.is_pinned">
              <text class="tr-meta-item">{{ t('plaza.pinned') }}</text>
              <text class="tr-meta-item">·</text>
            </template>
            <template v-if="post.category && !selectedCategory">
              <text class="tr-meta-item">{{ t(`plaza.category.${post.category}`) }}</text>
              <text class="tr-meta-item">·</text>
            </template>
            <text class="tr-meta-item tr-author">{{ post.profile?.nickname || t('app.user') }}</text>
            <text v-if="post.is_official" class="tr-tag">{{ t('plaza.official') }}</text>
            <text class="tr-meta-item">·</text>
            <text class="tr-meta-item">{{ formatTime(post.created_at) }}</text>
          </view>
          <text v-if="post.comment_count > 0" class="tr-replies tr-count">{{ post.comment_count }}</text>
          <text v-else-if="topicIsUnanswered(post)" class="tr-replies tr-tag tr-tag-ask">{{ t('plaza.unansweredTag') }}</text>
        </view>
        <view v-else class="post-card u-rise">
          <!--
            Pinned-collapsed surface: when a pinned announcement is in
            its compact state, render a single-line summary that the
            user can tap to expand. Avoids the long-pinned-post-eats-
            the-fold problem (P2-1) while preserving the announcement's
            visibility. Tapping the chevron expands the card in place.
          -->
          <view
            v-if="post.is_pinned && !pinnedExpanded.has(post.id)"
            class="pinned-collapsed"
            role="button"
            :aria-label="t('plaza.tapToExpand')"
            @click="pinnedExpanded.add(post.id)"
          >
            <UIcon name="bookmark" size="sm" color="campus-blue" />
            <view class="pc-body">
              <text class="pc-title">{{ post.profile?.nickname || t('plaza.pinned') }}</text>
              <text class="pc-meta">{{ formatTime(post.created_at) }} · {{ t('plaza.tapToExpand') }}</text>
            </view>
            <UIcon name="chevron-right" size="sm" color="text-faint" />
          </view>
          <view
            v-else
            :class="['post-tappable', { 'pinned-expanded': post.is_pinned && pinnedExpanded.has(post.id) }]"
            :role="post.is_pinned && pinnedExpanded.has(post.id) ? 'group' : 'button'"
            :tabindex="post.is_pinned && pinnedExpanded.has(post.id) ? -1 : undefined"
            :aria-label="postCardLabel(post)"
            :aria-keyshortcuts="post.is_pinned && pinnedExpanded.has(post.id) ? undefined : 'Shift+F10'"
            @click="goPostDetail(post)"
            ref="postCardEls" :data-id="post.id"
            @touchstart="postLongPress.onTouchstart(post)"
            @touchend="postLongPress.onTouchend"
            @touchcancel="postLongPress.onTouchcancel"
            @touchmove="postLongPress.onTouchmove"
          >
            <!--
              Collapse affordance for an EXPANDED pinned announcement.
              Sits above the card content (top-right) so a user who
              opened the announcement can put it back. @click.stop is
              load-bearing — the parent .post-tappable@click would
              otherwise navigate-to-detail, and the user would never
              see the collapse fire.
            -->
            <view
              v-if="post.is_pinned && pinnedExpanded.has(post.id)"
              class="pinned-collapse-btn"
              role="button"
              :aria-label="t('plaza.collapse')"
              @click.stop="pinnedExpanded.delete(post.id)"
            >
              <view class="pcb-chev"></view>
            </view>
            <view class="post-header">
              <UAvatar :src="post.profile?.avatar_url" :owner="post.user_id" :fallback="defaultAvatarSrc" :alt="post.profile?.nickname || 'avatar'" class="pa-avatar" role="button" lazy @click.stop="goSeller(post.user_id)" />
              <view class="pa-info">
                <view class="pa-name-row">
                  <text class="pa-name" role="button" @click.stop="goSeller(post.user_id)">{{ post.profile?.nickname || t('app.user') }}</text>
                  <UBadge v-if="post.is_official" variant="official" :label="t('plaza.official')" />
                  <UBadge v-else-if="post.profile?.is_illini_verified" variant="illini" :label="t('profile.illiniVerified')" />
                  <view v-if="post.is_pinned" class="badge-pinned"><text class="badge-pinned-label">{{ t('plaza.pinned') }}</text></view>
                </view>
                <text class="pa-time">{{ formatTime(post.created_at) }}</text>
              </view>
              <view v-if="post.user_id === currentUser?.id" class="post-more hit-target" role="button" :aria-label="t('a11y.more')" @click.stop="onDeletePost(post)">
                <view class="pm-dot"></view><view class="pm-dot"></view><view class="pm-dot"></view>
              </view>
            </view>

            <view class="post-content-wrap">
              <text class="post-content">{{ displayPostContent(post) }}</text>
              <text v-if="failedTranslations.has(post.id)" class="pc-translate-failed" role="status">{{ t('detail.translationFailed') }}</text>
              <view
                v-if="post.content && post.content.trim().length > 0"
                :class="['pc-translate', 'hit-target', { loading: translatingId === post.id }]"
                role="button"
                :aria-label="t('a11y.translate')"
                @click.stop="togglePostTranslate(post)"
              >
                <text v-if="translatingId !== post.id" class="pc-translate-label">{{ t(failedTranslations.has(post.id) ? 'home.retry' : displayPostContent(post) !== post.content ? 'detail.showOriginal' : 'detail.showTranslation') }}</text>
                <text v-else class="pc-translate-label">{{ t('detail.translating') }}</text>
              </view>
            </view>

            <view
              v-if="post.images && post.images.length > 0"
              :class="['post-images', `pi-n${Math.min(post.images.length, 4)}`]"
            >
              <!--
                A single-image post reserves its exact aspect ratio from the
                DB-persisted post.image_dimensions (migration 014). Unknown
                slots fall back to 4/5 via dimsToAspectStyle's default; clamp
                [0.4, 2.5] stops freak panoramas from stretching the cell.
                Multi-image posts take the uniform grid slot instead — see
                postTileStyle() and the .pi-n2/3/4 rules.
              -->
              <img
                v-for="(img, i) in post.images"
                :key="i"
                :src="thumbUrl(img, 'card')"
                :alt="t('a11y.previewImage')"
                class="post-image"
                role="button"
                :style="postTileStyle(post, i)"
                loading="lazy"
                lazy-load
                :mode="post.images.length > 1 ? 'aspectFill' : 'aspectFit'"
                @load="onImgLoad($event, post, i)"
                @click.stop="previewImage(post.images, i)"
              />
            </view>
          </view>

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
              <text class="aic-price">{{ listingPriceLabel(pi.item, t) }}</text>
              <text v-if="pi.item.status === 'sold'" class="aic-sold">{{ t('status.sold') }}</text>
            </view>
            <UIcon name="chevron-right" size="sm" color="text-faint" />
          </view>

          <view class="post-actions">
            <view class="pa-btn" role="button" :aria-label="post.liked_by_me ? t('a11y.unlike') : t('a11y.like')" :aria-pressed="post.liked_by_me ? 'true' : 'false'" @click.stop="onToggleLike(post)">
              <image
                :src="post.liked_by_me ? '/static/heart-filled.svg' : '/static/heart.svg'"
                alt=""
                class="heart-img"
              />
              <text :class="['pa-num', { active: post.liked_by_me }]">{{ post.like_count }}</text>
            </view>
            <view class="pa-btn" role="button" :aria-label="t('a11y.comment')" @click.stop="openComments(post)">
              <UIcon name="messages" size="sm" color="text-muted" />
              <text class="pa-num">{{ post.comment_count }}</text>
            </view>
            <view class="pa-btn" role="button" :aria-label="t('a11y.share')" @click.stop="onSharePost(post)">
              <UIcon name="share" size="sm" color="text-muted" />
            </view>
          </view>

        </view>
        </template>
      </view>

      <!--
        Sits after the feed, never in front of it: a failed second page must
        leave the posts the reader already has on screen and offer the retry
        underneath them. With nothing loaded yet this same block is the whole
        screen, which is what an initial failure should look like.
      -->
      <template v-if="!followingSignedOut">
        <view v-if="fetchError && !loading" class="empty" role="alert" aria-live="assertive" aria-atomic="true" :class="{ 'empty-more': posts.length > 0 }">
          <!-- SPEC 7: a later page that failed keeps the rows and offers one line under them. -->
          <view v-if="posts.length > 0" class="more-retry" role="button" @click="loadMore(true)">
            <text class="more-retry-t">{{ t('plaza.loadMoreFailed') }}</text>
          </view>
          <template v-else>
            <text class="empty-text">{{ t('plaza.loadFailed') }}</text>
            <view class="state-btn" role="button" @click="onRefresh()">{{ t('plaza.retry') }}</view>
          </template>
        </view>

        <view v-else-if="!loading && !feedSettling && visiblePosts.length === 0" class="empty">
          <UEmptyArt :name="activeTab === 'following' ? 'following' : 'posts'" />
          <text class="empty-text">{{ emptyText }}</text>
          <view v-if="view === 'board' && !searchText.trim()" class="board-fill" role="button" @click="openComposer">
            <text class="board-fill-t">{{ boardFillText }}</text>
          </view>
          <!-- SPEC 6.2: when nobody the reader follows has posted, the sentence stands alone. -->
          <view v-if="activeTab !== 'following'" class="state-btn" role="button" @click="composeFromEmpty">{{ t('plaza.write') }}</view>
        </view>
        <!-- SPEC 6.1: a board with fewer than three topics says what to ask there. -->
        <view v-else-if="view === 'board' && !loading && !hasMore && visiblePosts.length < 3" class="board-fill" role="button" @click="openComposer">
          <text class="board-fill-t">{{ boardFillText }}</text>
        </view>
      </template>

      <view v-if="!followingSignedOut && !hasMore && visiblePosts.length > 0" class="end-tip">
        <text>{{ t('home.endOf') }}</text>
      </view>
      </view>
      <!-- #ifdef H5 -->
      <!-- SPEC 6.1: on desktop the lists keep the home's sidebar. Until P3.5 and P4.8 give it more, that is the about block. -->
      <CommunityAbout v-if="isDesktop" class="feed-side" />
      <!-- #endif -->
      </view>
    </scroll-view>

    <scroll-view v-if="view === 'home'" class="home-scroll" scroll-y refresher-enabled
      :refresher-triggered="refreshing" @refresherrefresh="onRefresh">
      <CommunityHome
        :sections="homeSections"
        :ready="!!homeData"
        :failed="homeFailed"
        :desktop="isDesktop"
        :is-logged-in="isLoggedIn"
        :latest-sort="homeLatestSort"
        :now="homeData?.now ?? 0"
        @latest-sort="homeLatestSort = $event"
        @events="openEvents"
        @board="showBoard"
        @all="showAll"
        @compose="openComposer"
        @retry="loadHome"
        @login="goToLogin"
      />
    </scroll-view>
    <!-- SPEC 5.3 ⑩: below 1024px the way to start a topic floats above the tab bar. -->
    <view v-if="!isDesktop && !showComposer" class="community-fab" role="button" :aria-label="t('plaza.write')" @click="openComposer">
      <UIcon name="plus" size="md" color="ink-inverse" />
    </view>

    <!-- Comment sheet (QA6 #7, r3). HOISTED to the page root (single instance,
         driven by commentingPost) so its position:fixed anchors to the VIEWPORT.
         It used to live inside the v-for .post-card.u-rise; a transformed/animated
         ancestor makes a fixed descendant anchor to IT, not the viewport (iOS
         Safari) — which oversized the sheet (X clipped above, input below). -->
    <view v-if="commentingPost" class="comment-mask u-mask-in" @click.stop="closeComments"></view>
    <view
      v-if="commentingPost"
      ref="commentSheetEl"
      class="comment-sheet"
      role="dialog"
      aria-modal="true"
      aria-labelledby="plaza-comments-title"
      tabindex="-1"
      @click.stop
      :style="[kbLift, viewportSheetStyle]"
    >
      <view class="cmt-header">
        <text id="plaza-comments-title" class="cmt-htitle">{{ t('plaza.commentCount', { count: Math.max(commentingPost.comment_count || 0, comments.length) }) }}</text>
        <view class="as-close" role="button" tabindex="0" :aria-label="t('a11y.close')" @click.stop="closeComments"><view class="cs-x"></view></view>
      </view>
      <scroll-view class="cmt-scroll" scroll-y>
      <view v-if="loadingComments && comments.length === 0" class="ci-loading">
        <text>{{ t('home.loading') }}</text>
      </view>
      <view v-else-if="commentsError" class="ci-empty ci-error" role="alert" aria-live="assertive">
        <text>{{ t('error.loadFailed') }}</text>
        <view class="ci-retry" role="button" tabindex="0" @click.stop="retryComments">{{ t('home.retry') }}</view>
      </view>
      <view v-else-if="comments.length === 0" class="ci-empty">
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
        <view v-if="blockedIds.has(thread.parent.user_id)" class="cs-item">
          <text class="cs-folded">{{ t('plaza.blockedUser') }}</text>
        </view>
        <view
          v-else
          class="cs-item u-rise"
          role="group"
          tabindex="0"
          :aria-label="localize(thread.parent.content_i18n, thread.parent.content)"
          aria-keyshortcuts="Shift+F10"
          ref="commentEls" :data-id="thread.parent.id"
          @touchstart="!isPendingComment(thread.parent) && commentLongPress.onTouchstart(thread.parent)"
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
              <view v-if="!isPendingComment(thread.parent)" class="cs-like-btn hit-target" role="button" :aria-label="thread.parent.liked_by_me ? t('a11y.unlike') : t('a11y.like')" :aria-pressed="thread.parent.liked_by_me ? 'true' : 'false'" @click.stop="onToggleCommentLike(thread.parent)">
                <image :src="thread.parent.liked_by_me ? '/static/heart-filled.svg' : '/static/heart.svg'" alt="" class="cs-heart-img" />
                <text v-if="(thread.parent.like_count ?? 0) > 0" :class="['cs-like-num', { active: thread.parent.liked_by_me }]">{{ thread.parent.like_count }}</text>
              </view>
              <text v-if="!commentingPost.locked_at && !isPendingComment(thread.parent)" class="cs-reply-btn hit-target" role="button" @click.stop="onCommentTap(thread.parent)">{{ t('plaza.reply') }}</text>
            </view>
          </view>
        </view>

        <template v-if="thread.children.length > 0">
          <template v-for="child in (expandedReplies.has(thread.parent.id) ? thread.children : thread.children.slice(0, 3))" :key="child.id">
            <view v-if="blockedIds.has(child.user_id)" class="cs-item cs-item-child">
              <text class="cs-folded">{{ t('plaza.blockedUser') }}</text>
            </view>
            <view
              v-else
              class="cs-item cs-item-child"
              role="group"
              tabindex="0"
              :aria-label="localize(child.content_i18n, child.content)"
              aria-keyshortcuts="Shift+F10"
              ref="commentEls" :data-id="child.id"
              @touchstart="!isPendingComment(child) && commentLongPress.onTouchstart(child)"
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
                  <view v-if="!isPendingComment(child)" class="cs-like-btn hit-target" role="button" :aria-label="child.liked_by_me ? t('a11y.unlike') : t('a11y.like')" :aria-pressed="child.liked_by_me ? 'true' : 'false'" @click.stop="onToggleCommentLike(child)">
                    <image :src="child.liked_by_me ? '/static/heart-filled.svg' : '/static/heart.svg'" alt="" class="cs-heart-img" />
                    <text v-if="(child.like_count ?? 0) > 0" :class="['cs-like-num', { active: child.liked_by_me }]">{{ child.like_count }}</text>
                  </view>
                  <text v-if="!commentingPost.locked_at && !isPendingComment(child)" class="cs-reply-btn hit-target" role="button" @click.stop="onCommentTap(child)">{{ t('plaza.reply') }}</text>
                </view>
              </view>
            </view>
          </template>

          <view
            v-if="thread.children.length > 3"
            class="cs-expand-link cs-item-child"
            role="button"
            @click.stop="toggleReplies(thread.parent.id)"
          >
            <text class="cs-expand-text">
              {{ expandedReplies.has(thread.parent.id)
                  ? t('plaza.hideReplies')
                  : t('plaza.viewMoreReplies', { count: thread.children.length - 3 }) }}
            </text>
          </view>
        </template>
      </template>
      <view v-if="!loadingComments && comments.length > 0 && earlierComments === 'end'" class="cmt-end"><text>{{ t('plaza.noMoreComments') }}</text></view>
      </scroll-view>

      <view v-if="replyTo && !replyRestricted && !commentingPost.locked_at" class="ci-reply-bar">
        <text class="ci-reply-label">{{ t('plaza.replyingTo') }} {{ blockedIds.has(replyTo.user_id) ? t('plaza.blockedUser') : '@' + (replyTo.profile?.nickname || t('app.user')) }}</text>
        <view class="ci-reply-x" role="button" :aria-label="t('a11y.close')" @click.stop="dropReplyTarget"><view class="ci-rx"></view></view>
      </view>

      <view v-if="replyRestricted" class="ci-input-bar reply-restricted" role="status">
        <text>{{ t('plaza.restrictedReply') }}</text>
      </view>
      <!-- P3.5: closed to new replies. The notice stands where the box would be, so nobody types a reply that cannot be sent. -->
      <view v-else-if="commentingPost.locked_at" class="ci-input-bar reply-restricted" role="status" data-test="reply-locked">
        <text>{{ t('plaza.locked') }}</text>
      </view>
      <view v-else class="ci-input-bar">
        <textarea
          v-model="commentModel"
          class="ci-input"
          :placeholder="replyTo ? t('plaza.replyHint') : t('plaza.commentHint')"
          :aria-label="replyTo ? t('plaza.replyHint') : t('plaza.commentHint')"
          :confirm-type="commentConfirmType"
          :show-confirm-bar="false"
          auto-height
          :focus="inputFocused"
          :cursor-spacing="0"
          :adjust-position="false"
          @focus="inputFocused = true"
          @blur="inputFocused = false"
          @confirm="onSubmitComment()"
          ref="commentInputEl"
          maxlength="1000"
        />
        <view
          :class="['ci-send', { disabled: !hasVisibleText(commentText) || 0 < replyOver || commentSubmitting || replyTargetPending }]"
          role="button"
          :aria-label="t('a11y.sendMessage')"
          :aria-disabled="!hasVisibleText(commentText) || 0 < replyOver || commentSubmitting || replyTargetPending ? 'true' : 'false'"
          @click.stop="onSubmitComment()"
        >
          <text class="ci-send-label">{{ replyTo ? t('plaza.reply') : t('plaza.comment') }}</text>
        </view>
      </view>
      <!-- As on the topic page: from 100 left the line says how much, then how much over. -->
      <view v-if="replyOver > 0 && !replyRestricted && !commentingPost.locked_at" :class="['reply-count', 'over', { 'has-note': replyFailed }]" role="alert">
        <text class="reply-count-t">{{ t('plaza.replyTooLong', { n: replyOver }) }}</text>
      </view>
      <view v-else-if="replyOver >= -100 && !replyRestricted && !commentingPost.locked_at" :class="['reply-count', { 'has-note': replyFailed }]">
        <text class="reply-count-t">{{ -replyOver }} {{ tc('plaza.charsLeft', -replyOver) }}</text>
      </view>
      <!-- SPEC 6.4, as on the topic page: a reply whose send got no answer is back in the box, and this line tries again.
           Not while the account is restricted or the update is closed: the notice above replaces the box. -->
      <view v-if="replyFailed && !replyRestricted && !commentingPost.locked_at" class="reply-failed" role="button" @click.stop="retryReply">
        <text class="reply-failed-t">{{ t('plaza.replyFailed') }}</text>
      </view>
    </view>

    <view v-if="showComposer" class="composer-backdrop" role="presentation" aria-hidden="true" @click="onComposerCancel"></view>
    <view
      v-if="showComposer"
      ref="composerDialogEl"
      class="composer-fullpage"
      :style="viewportComposerStyle"
      role="dialog"
      aria-modal="true"
      aria-labelledby="plaza-composer-title"
      tabindex="-1"
    >
      <view class="comp-header">
        <text class="comp-cancel" role="button" @click="onComposerCancel">{{ t('plaza.cancel') }}</text>
        <text id="plaza-composer-title" class="comp-title">{{ t('plaza.write') }}</text>
        <text
          :class="['comp-submit', { disabled: submitDisabled }]"
          role="button"
          :aria-disabled="submitDisabled ? 'true' : 'false'"
          @click="onSubmitPost"
        >
          {{ submitting
            ? composerUploadProgress ? t('plaza.uploadingImages', composerUploadProgress) : t('plaza.publishing')
            : t(outcomeUncertain ? 'plaza.checkPublished' : 'plaza.submit') }}
        </text>
      </view>
      <view class="comp-body">
        <view v-if="draftRestored" class="composer-notice">
          <text>{{ t('plaza.draftRestored') }}</text>
          <text class="composer-clear" role="button" @click="clearComposerDraft">{{ t('plaza.draftClear') }}</text>
        </view>
        <text v-if="outcomeUncertain || publicationMissing" class="composer-notice" role="status">
          {{ t(outcomeUncertain ? 'plaza.publishUnknown' : 'plaza.publishNotFound') }}
        </text>
        <view class="composer-mode" role="group" :aria-label="t('plaza.write')">
          <view v-for="mode in (['topic', 'update'] as const)" :key="mode" class="board-chip"
            :class="{ active: composerMode === mode }" role="button" tabindex="0"
            :aria-pressed="composerMode === mode ? 'true' : 'false'"
            @click="composerMode = mode" @keydown.enter="composerMode = mode" @keydown.space.prevent="composerMode = mode">
            <text>{{ t(mode === 'topic' ? 'plaza.formatTopic' : 'plaza.formatUpdate') }}</text>
          </view>
        </view>
        <view v-if="composerMode === 'topic'" class="composer-topic">
          <text class="topic-board-label">{{ t('plaza.chooseBoard') }}</text>
          <view class="topic-board-options" role="group" :aria-label="t('plaza.chooseBoard')">
            <view v-for="category in POST_CATEGORIES" :key="category" class="board-chip"
              :class="{ active: composerCategory === category }" role="button" tabindex="0"
              :aria-pressed="composerCategory === category ? 'true' : 'false'"
              @click="composerCategory = category" @keydown.enter="composerCategory = category" @keydown.space.prevent="composerCategory = category">
              <text>{{ t(`plaza.category.${category}`) }}</text>
            </view>
          </view>
          <text v-if="composerErrors.board" class="field-error" role="alert">{{ t('plaza.errBoard') }}</text>
          <input v-model="composerTitle" class="topic-title-input" :maxlength="POST_TITLE_MAX" :focus="composerTitleFocused"
            :placeholder="composerCategory ? t(`plaza.titleHint.${composerCategory}`) : t('plaza.titleHintDefault')"
            :aria-label="t('plaza.topicTitle')" @blur="composerTitleFocused = false" />
          <text v-if="composerTitleLeft <= 20" class="title-left">{{ t('plaza.titleLeft', { n: composerTitleLeft }) }}</text>
          <text v-if="composerErrors.title" class="field-error" role="alert">{{ t('plaza.errTitle') }}</text>
        </view>
        <textarea
          v-model="composerText"
          :placeholder="composerBodyHint"
          :aria-label="composerMode === 'topic' ? t('plaza.formatTopic') : t('plaza.postHint')"
          class="comp-textarea"
          :adjust-position="false"
          :auto-height="true"
          :focus="composerFocused"
          maxlength="2000"
        />
        <text v-if="composerMode === 'topic' && composerErrors.body" class="field-error comp-body-error" role="alert">{{ t('plaza.errBody') }}</text>
        <view v-if="composerImages.length > 0" class="comp-images">
          <view v-for="(img, i) in composerImages" :key="i" class="ci-wrap">
            <image :src="img" alt="Photo" class="ci-img" mode="aspectFill" />
            <view class="ci-remove" role="button" :aria-label="t('a11y.delete')" @click="removeComposerImage(i)">
              <view class="ci-x"></view>
            </view>
          </view>
        </view>
      </view>
      <view class="comp-bottom-stack" :style="kbLift">
      <view v-if="composerAttachedItems.length > 0" class="comp-dock">
        <view
          v-for="it in composerAttachedItems"
          :key="it.id"
          class="comp-attached"
        >
          <image
            v-if="thumbUrl(it.images?.[0], 'list')"
            :src="thumbUrl(it.images?.[0], 'list')"
            :alt="localize(it.title_i18n, it.title)"
            class="ca-img"
            mode="aspectFill"
          />
          <view v-else class="ca-img u-thumb-ph u-thumb-ph--fill"><text class="u-thumb-ph-seal sm">玉</text></view>
          <view class="ca-body">
            <text class="ca-title">{{ localize(it.title_i18n, it.title) }}</text>
            <text class="ca-price">{{ listingPriceLabel(it, t) }}</text>
          </view>
          <view
            class="ca-remove"
            role="button"
            :aria-label="t('a11y.removeChip')"
            @click.stop="removeChip(it.id)"
          >
            <view class="ci-x"></view>
          </view>
        </view>
      </view>
      <view class="comp-footer">
        <view class="comp-tools">
          <view v-if="composerImages.length < 4" class="comp-add-img" role="button" :aria-label="t('plaza.addPhotos')" @click="onComposerPickImage">
            <UIcon name="image" size="xs" color="text-secondary" />
            <text class="cab-label">{{ t('plaza.addPhotos') }}</text>
          </view>
          <view
            class="comp-attach-btn"
            :class="{ disabled: chipCapReached }"
            role="button"
            :aria-disabled="chipCapReached ? 'true' : 'false'"
            @click="onAttachBtnClick"
          >
            <UIcon name="tag" size="xs" color="brand" />
            <text class="cab-label">{{ t('plaza.attachItem') }}</text>
          </view>
        </view>
        <text class="comp-count">{{ 2000 - composerText.length }} {{ tc('plaza.charsLeft', 2000 - composerText.length) }}</text>
      </view>
      </view>
    </view>

    <view v-if="showAttachSheet" class="sheet-mask-over-composer u-mask-in" @click="showAttachSheet = false"></view>
    <view
      v-if="showAttachSheet"
      ref="attachDialogEl"
      class="attach-sheet open"
      :style="viewportSheetStyle"
      role="dialog"
      aria-modal="true"
      aria-labelledby="plaza-attach-title"
      tabindex="-1"
    >
      <view class="as-header">
        <text id="plaza-attach-title" class="as-title">{{ t('plaza.pickItem') }}</text>
        <view class="as-close" role="button" tabindex="0" :aria-label="t('a11y.close')" @click="showAttachSheet = false"><view class="cs-x"></view></view>
      </view>
      <scroll-view class="as-list" scroll-y>
        <view class="as-list-body">
          <view v-if="availableActiveItems.length === 0" class="as-empty">
            <text>{{ t('plaza.noMyItems') }}</text>
          </view>
          <view
            v-for="it in availableActiveItems"
            :key="it.id"
            class="as-item"
            role="button"
            :aria-label="localize(it.title_i18n, it.title)"
            @click="onPickAttachedItem(it)"
          >
            <image
              v-if="thumbUrl(it.images?.[0], 'list')"
              :src="thumbUrl(it.images?.[0], 'list')"
              :alt="localize(it.title_i18n, it.title)"
              class="as-img"
              mode="aspectFill"
              lazy-load
            />
            <view v-else class="as-img u-thumb-ph u-thumb-ph--fill"><text class="u-thumb-ph-seal sm">玉</text></view>
            <view class="as-body">
              <text class="as-title-text">{{ localize(it.title_i18n, it.title) }}</text>
              <text class="as-price">{{ listingPriceLabel(it, t) }}</text>
            </view>
          </view>
        </view>
      </scroll-view>
    </view>

    <CustomTabBar v-if="!showComposer" current="plaza" />
  </view>
</template>

<script setup lang="ts">
import { useDomKeydown } from '../../composables/useDomKeydown'
import { resolveHtmlElement } from '../../utils/domElement'
import { photoPickerErrorKey } from '../../utils/photoPicker'
import { hasVisibleText } from '../../utils/communityEvents'
import { MAX_COMMENT } from '../../utils/contentSafety'
import { mpChromeVars, mpThemeClass } from '../../composables/useMpChrome'
const mpChrome = mpChromeVars()
// #ifndef H5
import AppToast from '../../components/AppToast.vue'
// #endif
import { ref, reactive, computed, getCurrentInstance, onMounted, onUnmounted, watch, nextTick } from 'vue'
import { onLoad, onShow, onShareAppMessage, onShareTimeline, onUnload } from '@dcloudio/uni-app'

import { useI18n } from '../../composables/useI18n'
import { authoredLang } from '../../composables/i18n/format'
import { useAuth } from '../../composables/useAuth'
import { useTheme } from '../../composables/useTheme'
import { usePlaza, editedTopic, groupCommentsByParent, findFailedReply, showNewestComments, removeShownComment, type CreatePostResult, type EarlierComments, type FailedReply, type PlazaSort } from '../../composables/usePlaza'
import { useFollow } from '../../composables/useFollow'
import { useModeration } from '../../composables/useModeration'
import { askReportNote } from '../../utils/reportNote'
import { useItems, type UploadAccountToken, type UploadBatchResult } from '../../composables/useItems'
import { useHistory } from '../../composables/useHistory'
import { useTranslate } from '../../composables/useTranslate'
import { useLongPress } from '../../composables/useLongPress'
import { useKeyboardHeight } from '../../composables/useKeyboardHeight'
import { useVisualViewportBounds } from '../../composables/useVisualViewportInset'
import { createOwnedLoading } from '../../composables/ownedLoading'
import { createClientMessageId } from '../../api/clientMessageId'
import { communityNavigation } from '../../api/communityNavigation'
import { consumeLoginReturnAction, type LoginReturnAction } from '../../api/navigationIntent'
import { readAccountPrivateStorage, writeAccountPrivateStorage, removeAccountPrivateStorage } from '../../api/accountLocalPrivacy'
import type { Post, PostComment, Item } from '../../types'
import { POST_CATEGORIES, POST_TITLE_MAX, normalizePostTopic, type PostCategory } from '../../utils/communityPost'
import { safeItemMediaUrls } from '../../utils/publicResource'
import { debounce, formatTime, formatPrice, compressImage, friendlyErrorMessage, thumbUrl, listingPriceLabel, shareListing } from '../../utils'
import { DIALOG_DANGER, DIALOG_WARN } from '../../utils/dialogColors'
import { isSuspensionActive } from '../../utils/suspension'
import { dimsToAspectStyle, readNaturalDims } from '../../utils/imgStyle'
import type { ImageDim } from '../../types'
// #ifdef H5
import AppSidebar from '../../components/AppSidebar.vue'
import LanguageToggle from '../../components/LanguageToggle.vue'
// #endif
import { BASE_URL } from '../../config/runtime'
import CustomTabBar from '../../components/CustomTabBar.vue'
import PlazaBannerCarousel from '../../components/PlazaBannerCarousel.vue'
// #ifdef H5
import CommunityAbout from '../../components/CommunityAbout.vue'; import SearchMeant from '../../components/SearchMeant.vue'
// #endif
import CommunityHeader from '../../components/CommunityHeader.vue'
import CommunityHome from '../../components/CommunityHome.vue'
import { useCommunityHome } from '../../composables/useCommunityHome'
import { boardFiller, buildHomeSections, type HomeLatestSort, type HomePostData } from '../../utils/communityHome'
import UAvatar from '../../components/UAvatar.vue'
import UBadge from '../../components/UBadge.vue'
import UEmptyArt from '../../components/UEmptyArt.vue'
import UIcon from '../../components/UIcon.vue'
import { captureException } from '../../utils/sentry'
import {
  mutationCommitState,
  mutationOutcomeError,
  shouldCompensateMutationFailure,
} from '../../api/mutationCommit'
import {
  captureAccountIdentityGeneration,
  captureAccountRequest,
  getActiveAccountId,
  isAccountRequestCurrent,
  onAccountTransition,
  type AccountRequestToken,
} from '../../composables/accountScope'
import { readKept, writeKept } from '../../composables/keptInput'

const { t, tc, lang, localize } = useI18n()
const { isDark } = useTheme()
const defaultAvatarSrc = computed(() =>
  isDark.value ? '/static/default-avatar-dark.svg' : '/static/default-avatar.svg'
)
const { currentUser, isLoggedIn, authState, requireAuth: requireSignIn, awaitAuthReady } = useAuth()
const replyRestricted = computed(() => isSuspensionActive(currentUser.value))
const { posts, loading, hasMore, fetchError, fetchPosts, invalidatePosts, fetchPost, createPost, recoverCreatedPost, deletePost, toggleLike, toggleCommentLike, fetchComments, loadEarlierComments, findComment, rereadCommentsUnder, createComment, deleteComment, fetchMyActiveItems, clearPosts/* #ifdef H5 */, meant/* #endif */ } = usePlaza()
const { following, followingLoaded, loadMyFollowing } = useFollow()
const { blockedIds, ensureLoaded: ensureBlockedLoaded, reportTarget } = useModeration()

const kb = useKeyboardHeight()
/*
 * kb.height is a nested Ref in a plain object — Vue templates only unwrap
 * top-level refs, so `${kb.height}` inside an inline template literal
 * stringified the RefImpl to "[object Object]" and the lift style was
 * silently dropped (mp keyboard covered the comment box / composer tools).
 * post/index.vue:268 already used the computed form; mirror it.
 */
const kbLift = computed(() => (kb.height.value ? { transform: `translateY(-${kb.height.value}px)` } : undefined))
const { bottomInset, visibleHeight } = useVisualViewportBounds()
const viewportSheetStyle = computed(() => visibleHeight.value == null ? undefined : ({
  bottom: `${bottomInset.value}px`,
  '--sheet-visible-height': `${visibleHeight.value}px`,
}))
const viewportComposerStyle = computed(() => visibleHeight.value == null ? undefined : ({
  top: 'auto', bottom: `${bottomInset.value}px`, height: `${visibleHeight.value}px`,
  '--composer-visible-height': `${visibleHeight.value}px`,
  '--composer-bottom-inset': `${bottomInset.value}px`,
}))

onShareAppMessage(() => ({
  title: t('share.plaza'),
  path: '/pages/plaza/index',
}))

onShareTimeline(() => ({
  title: t('share.plaza'),
}))

// Release the module-scoped feed on page unload so posts (with images +
// comments) don't outlive the page. Tab pages rarely unload, so this is a
// safety net rather than a hot path.
onUnload(() => {
  clearPosts()
})

const refreshing = ref(false)
const pageIdx = ref(0)
let plazaAccountEpoch = 0
const reportLoading = createOwnedLoading()

/*
 * Feed sub-tabs (SPEC 6.1, 6.2, from P3.4: 最新回复 / 新发布 / 待回答 / 热门 /
 * 关注的人, opening on 最新回复). The first four show everyone's posts and differ
 * in what the server is asked for, so switching between them re-fetches.
 * 关注的人 is the 新发布 list narrowed to posts written by the people the reader
 * follows; the people themselves are listed on pages/following. CAACI 官方
 * posts surface inline (pinned-first + OFFICIAL badge) rather than via a
 * dedicated tab.
 */
type FeedTabKey = PlazaSort | 'following'
const activeTab = ref<FeedTabKey>('active')
// A board page has no 关注的人.
const feedTabs = computed<{ key: FeedTabKey; label: string }[]>(() => [
  { key: 'active' as const, label: t('plaza.tab.active') },
  { key: 'recent' as const, label: t('plaza.tab.recent') },
  { key: 'unanswered' as const, label: t('plaza.tab.unanswered') },
  { key: 'hot' as const, label: t('plaza.tab.hot') },
  { key: 'following' as const, label: t('plaza.tab.following') },
].filter(tab => view.value !== 'board' || tab.key !== 'following'))
const feedSort = computed<PlazaSort>(() => (activeTab.value === 'following' ? 'recent' : activeTab.value))
const selectedCategory = ref<PostCategory | null>(null)
const visiblePosts = computed(() => selectedCategory.value
  ? posts.value.filter(post => post.category === selectedCategory.value) : posts.value)
// 关注的人 without an account: there is nobody to follow, so the tab asks to sign in.
const followingSignedOut = computed(() => activeTab.value === 'following' && !isLoggedIn.value)

// Pages read without a scroll in between, the first page of the list counted. Ten in a row is where it stops: a list
// that never grows, all of it by people the reader has blocked, must not read on for ever.
let pagesWithoutScroll = 0
// Every read of the list goes through here, so the tab, the board filter and the search stay in step.
async function loadFeed(page = 0) {
  // A new list (refresh, another board, tab or search) may read on by itself again.
  if (page === 0) pagesWithoutScroll = 0
  let authors: string[] | undefined
  if (activeTab.value === 'following') {
    if (!currentUser.value) {
      posts.value = []
      return false
    }
    const epoch = plazaAccountEpoch
    loading.value = true
    if (!followingLoaded.value) await loadMyFollowing()
    if (epoch !== plazaAccountEpoch || activeTab.value !== 'following') return false
    if (!followingLoaded.value) {
      // Who the reader follows could not be read. That is a failed load, not an empty list.
      invalidatePosts()
      fetchError.value = t('plaza.loadFailed')
      return false
    }
    authors = [...following.value]
  }
  const loaded = await fetchPosts({
    page, reset: page === 0, sort: feedSort.value, search: searchText.value,
    category: selectedCategory.value ?? undefined, authors,
  })
  // A first page that does not fill the window gets no scroll, so nothing else would ask for the next one.
  if (page === 0 && loaded) {
    pagesWithoutScroll += 1
    loadAtEnd()
  }
  return loaded
}
function selectCategory(category: PostCategory | null) {
  selectedCategory.value = category
  pageIdx.value = 0
  void loadFeed()
}

/*
 * The views of this page (SPEC 4.4): the forum home, one board, or all
 * discussions, which is the flat list this page used to open on. On H5 each has
 * an address that opens it directly. The mini program has no address, so there
 * a view is plain state (SPEC 8).
 */
type CommunityView = 'home' | 'board' | 'all'
const view = ref<CommunityView>('home')
const pageHeading = computed(() => {
  if (view.value === 'all') return t('plaza.allDiscussions')
  if (view.value === 'board' && selectedCategory.value) return t(`plaza.category.${selectedCategory.value}`)
  return t('plaza.title')
})

// The home lays out differently from 1024px (SPEC 5.2, 5.3), and holds more rows there.
// The mini program has the phone layout only (SPEC 8), so there this stays false.
const isDesktop = ref(false)
// #ifdef H5
const desktopMedia = typeof window !== 'undefined' && typeof window.matchMedia === 'function'
  ? window.matchMedia('(min-width: 1024px)') : null
isDesktop.value = !!desktopMedia?.matches
const onDesktopChange = (event: MediaQueryListEvent) => { isDesktop.value = event.matches }
if (typeof desktopMedia?.addEventListener === 'function') {
  desktopMedia.addEventListener('change', onDesktopChange)
  onUnmounted(() => desktopMedia.removeEventListener('change', onDesktopChange))
}
// #endif

const { homeData, homeFailed, loadHome, clearHome } = useCommunityHome()
const EMPTY_HOME: HomePostData = { candidates: [], weeklyCategories: [], totalDiscussionCount: 0 }
// SPEC 5.2 ④: the order of the home's latest list, chosen by its tabs.
const homeLatestSort = ref<HomeLatestSort>('active')
const homeSections = computed(() => buildHomeSections(
  homeData.value?.posts ?? EMPTY_HOME, homeData.value?.items ?? [], homeData.value?.events ?? [], homeData.value?.now ?? 0,
  isDesktop.value ? 'desktop' : 'phone', homeLatestSort.value,
))

function openEvents() { uni.navigateTo({ url: '/pages/events/index' }) }

// An unknown board or view opens the home (SPEC 4.4).
function routeOf(query: { board?: unknown; view?: unknown }): { view: CommunityView; board: PostCategory | null } {
  const board = POST_CATEGORIES.find(category => category === query.board)
  if (board) return { view: 'board', board }
  return { view: query.view === 'all' ? 'all' : 'home', board: null }
}
// A query names the view: the address on H5, and in the mini program a path that carries one.
onLoad((query) => {
  const route = routeOf(query || {})
  view.value = route.view
  selectedCategory.value = route.board
})

// The address of the view being shown (SPEC 4.4).
function viewAddress() {
  const query = view.value === 'board' ? `?board=${selectedCategory.value}` : view.value === 'all' ? '?view=all' : ''
  return `/pages/plaza/index${query}`
}
// Keeps the address on the view being shown, so a reload or a shared link opens the same one.
function syncAddress() {
  // #ifdef H5
  if (typeof window === 'undefined' || !window.location.hash.startsWith('#/pages/plaza/index')) return
  const hash = `#${viewAddress()}`
  if (window.location.hash !== hash) window.history.replaceState(window.history.state, '', hash)
  // #endif
}
/*
 * This tab is kept alive and rewrites its own address, so the page the router remembers is the
 * view it was first opened on, and the mini program has no address at all. A sign-in that starts
 * here names the view being shown, and comes back to it (D-70 V3). What the reader was doing goes
 * with it, and is handed back when they return (D-70 V4). `mode` is handed on for the login
 * page's tab.
 */
function requireAuth(action?: LoginReturnAction, mode?: unknown) {
  return requireSignIn(viewAddress(), 'navigateTo', action, mode)
}
/*
 * This tab page is kept alive, so an address that names a view can arrive
 * without a load: from another page, or typed over this one. The address wins
 * then. A bare address is what the tab bar opens, and keeps the view as it was.
 */
function followAddress() {
  // #ifdef H5
  if (typeof window === 'undefined') return
  const [path, search] = window.location.hash.split('?')
  if (path !== '#/pages/plaza/index' || !search) return
  const params = new URLSearchParams(search)
  const route = routeOf({ board: params.get('board'), view: params.get('view') })
  if (route.view === view.value && route.board === (view.value === 'board' ? selectedCategory.value : null)) return
  if (route.board) showBoard(route.board)
  else if (route.view === 'all') showAll()
  else showHome()
  // #endif
}
// #ifdef H5
if (typeof window !== 'undefined') {
  window.addEventListener('hashchange', followAddress)
  onUnmounted(() => window.removeEventListener('hashchange', followAddress))
}
// #endif

// A topic published from here belongs on the home, so the snapshot is read again once the home is back.
let homeStale = false
function refreshStaleHome() {
  if (view.value !== 'home' || (homeData.value && !homeStale)) return
  homeStale = false
  void loadHome()
}
// The home keeps its own copies of the topics. Whether an edit was stored can also be known only once the home is back.
watch(editedTopic, () => {
  homeStale = true
  refreshStaleHome()
})
onShow(() => {
  // A board link on another page stages its target before switchTab, which carries no query (P2.10).
  const { pendingBoard, pendingView, pendingSearch } = communityNavigation
  communityNavigation.pendingBoard = null
  communityNavigation.pendingView = null
  communityNavigation.pendingSearch = null
  if (pendingBoard !== null || pendingView !== null) {
    const route = routeOf({ board: pendingBoard, view: pendingView })
    if (route.board) showBoard(route.board)
    else if (route.view === 'all') showAll()
    else showHome()
  } else {
    followAddress()
  }
  syncAddress()
  // A search handed on from another page looks in all boards and the default tab, not in what was left here.
  if (pendingSearch) { selectedCategory.value = null; activeTab.value = 'active'; searchText.value = pendingSearch; onSearchSubmit() }
  if (homeStale) refreshStaleHome()
})

function showHome() {
  view.value = 'home'
  selectedCategory.value = null
  searchText.value = ''
  syncAddress()
  refreshStaleHome()
}
function showBoard(category: PostCategory) {
  view.value = 'board'
  searchText.value = ''
  if (activeTab.value === 'following') activeTab.value = 'active'
  selectCategory(category)
  syncAddress()
}
const boardFillText = computed(() => {
  if (!selectedCategory.value) return ''
  return boardFiller(selectedCategory.value, t, lang.value)
})
// "查看更多" under the home's latest list names the order that list was in (SPEC 5.2 ④).
function showAll(sort?: PlazaSort) {
  if (typeof sort === 'string') activeTab.value = sort
  if (view.value === 'all') return
  view.value = 'all'
  selectCategory(null)
  syncAddress()
}
// The phone top bar has a search icon, not a field: the field is in all discussions.
function openSearch() {
  showAll()
  searchFocused.value = false
  nextTick(() => { searchFocused.value = true })
}

const feedTabEls = ref<unknown[]>([])
useDomKeydown(feedTabEls, event => onFeedTabKeydown(event, (event.currentTarget as HTMLElement).dataset.key as FeedTabKey))

function onFeedTabKeydown(event: KeyboardEvent, current: FeedTabKey) {
  const order = feedTabs.value.map(tab => tab.key)
  let nextIndex = order.indexOf(current)
  if (event.key === 'ArrowRight' || event.key === 'ArrowDown') nextIndex = (nextIndex + 1) % order.length
  else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') nextIndex = (nextIndex - 1 + order.length) % order.length
  else if (event.key === 'Home') nextIndex = 0
  else if (event.key === 'End') nextIndex = order.length - 1
  else return
  event.preventDefault()
  const tabList = (event.currentTarget as HTMLElement | null)?.parentElement
  activeTab.value = order[nextIndex]
  nextTick(() => tabList?.querySelectorAll<HTMLElement>('[role="tab"]')[nextIndex]?.focus())
}

// The three tabs differ by server sort or by whose posts are asked for, so a switch reads again.
watch(activeTab, tab => {
  invalidatePosts()
  // A search runs over everyone's posts (see runSearch), so opening 关注的人 ends it.
  if (tab === 'following') searchText.value = ''
  pageIdx.value = 0
  void loadFeed()
})

// What the list holds is account-scoped (likes, blocks, who is followed). If
// auth hydrates after the page opened, or the account changes without
// destroying this tab, reload in place.
watch(currentUser, (u, prev) => {
  if (u?.id === prev?.id) return
  // A tab page can survive account switches. Never carry A's in-progress
  // composer or comment draft into B's session.
  if (showComposer.value) resetComposer()
  if (commentingPost.value || commentText.value) closeComments()
  void reloadPlazaAndSettle()
})

/*
 * Render-side safety net for post.image_dimensions.
 *
 * Same contract as the home feed (see pages/index/index.vue): DB wins,
 * but when image_dimensions is empty ([]) we measure on @load and patch
 * a local map keyed by post.id so subsequent re-renders reserve the
 * right slot. See _ai_notes/IMAGE_PIPELINE_*.md for why.
 */
const measuredDims = ref<Record<string, ImageDim[]>>({})

function effectiveDims(post: Post): ImageDim[] | null {
  const fromDb = post?.image_dimensions
  if (Array.isArray(fromDb) && fromDb.length > 0 && fromDb.some((d) => d && d.w > 0 && d.h > 0)) {
    return fromDb
  }
  return measuredDims.value[post.id] || null
}

/*
 * A multi-image post renders into a fixed grid, and a grid row is as tall as
 * its tallest cell. Giving each tile its own aspect ratio therefore leaves a
 * dead band under every shorter tile in the row — the ragged look reported on
 * 2026-08-06. Multi-image posts drop the per-image ratio and take the uniform
 * square slot from CSS; single-image posts keep their true shape.
 */
function postTileStyle(post: Post, idx: number): Record<string, string> {
  if ((post?.images?.length || 0) > 1) return {}
  return dimsToAspectStyle(effectiveDims(post), idx)
}

function onImgLoad(e: any, post: Post, idx: number) {
  const fromDb = post?.image_dimensions
  if (Array.isArray(fromDb) && fromDb[idx] && fromDb[idx].w > 0 && fromDb[idx].h > 0) return
  const natural = readNaturalDims(e)
  if (!natural) return
  const prev = measuredDims.value[post.id] ? measuredDims.value[post.id].slice() : []
  prev[idx] = natural
  measuredDims.value = { ...measuredDims.value, [post.id]: prev }
}

const searchText = ref('')
const searchFocused = ref(false)
let searchDebounce: ReturnType<typeof setTimeout> | null = null
function runSearch() {
  // The header field is on every view; a search lists across boards, in all discussions.
  if (view.value !== 'all') {
    if (!searchText.value.trim()) return
    view.value = 'all'
    selectedCategory.value = null
    syncAddress()
  }
  // The search RPC cannot narrow by author, so a search runs over everyone's posts.
  if (activeTab.value === 'following' && searchText.value.trim()) {
    activeTab.value = 'active'
    return
  }
  pageIdx.value = 0
  void loadFeed()
}
function onSearchInput() {
  if (searchDebounce) clearTimeout(searchDebounce)
  searchDebounce = setTimeout(runSearch, 300)
}
function onSearchSubmit() {
  if (searchDebounce) clearTimeout(searchDebounce)
  runSearch()
}
// SPEC 7: what an empty list says depends on why it is empty.
const emptyText = computed(() => {
  const query = searchText.value.trim()
  if (query) return t('plaza.searchEmpty', { q: query })
  if (activeTab.value === 'following') return t('plaza.emptyFollowing')
  if (activeTab.value === 'unanswered') return t('plaza.emptyUnanswered')
  return selectedCategory.value ? t('plaza.emptyBoard') : t('plaza.empty')
})
// SPEC 6.2: a search that found nothing becomes the title of the topic that asks it.
function composeFromEmpty() {
  return composeTitled(undefined, searchText.value.trim())
}
// Opens the editor on `board` with `question` as its title. The title is set once the editor is
// open, over whatever a saved draft restored. A signed-out reader takes it along to the sign-in.
async function composeTitled(board: unknown, question: string) {
  const title = Array.from(question).slice(0, POST_TITLE_MAX).join('')
  await openComposer(board, title)
  if (title && showComposer.value) composerTitle.value = title
}
function clearSearch() {
  searchText.value = ''
  pageIdx.value = 0
  void loadFeed()
}

const showComposer = ref(false)
const composerDialogEl = ref<unknown>(null)
useDomKeydown(composerDialogEl, onComposerDialogKeydown)
const composerMode = ref<'update' | 'topic'>('topic')
const COMPOSER_DRAFT_KEY = 'plaza_composer_draft_v1'
const composerPostId = ref('')
const outcomeUncertain = ref(false)
const publicationMissing = ref(false)
const draftRestored = ref(false)
// True once this id has been sent: a retry then reads it back by the id alone. A restored draft
// is not sent by being restored; it carries this mark in `submitted`.
let composerRetryCreate = false
// The stored draft as this editor last read or wrote it, serialized; null when there was none
// or this editor removed it. A different stored draft was kept by another tab since.
let composerStoredDraft: string | null = null
type ComposerDraft = {
  postId: string
  mode: 'update' | 'topic'
  title: string
  category: PostCategory | null
  text: string
  itemIds: string[]
  images: string[]
  outcomeUncertain: boolean
  submitted: boolean
}
const composerTitle = ref('')
const composerCategory = ref<PostCategory | null>(null)
const composerTitleFocused = ref(false)
// P2.4 (SPEC 6.5.3): required-field errors sit under their field; no toast.
const composerErrors = ref<{ board?: boolean; title?: boolean; body?: boolean }>({})
const composerTitleLeft = computed(() => POST_TITLE_MAX - Array.from(composerTitle.value).length)
const composerBodyHint = computed(() => composerMode.value !== 'topic'
  ? t('plaza.postHint')
  : composerCategory.value ? t(`plaza.bodyHint.${composerCategory.value}`) : t('plaza.bodyHintDefault'))
const submitDisabled = computed(() => submitting.value || (!outcomeUncertain.value && composerMode.value !== 'topic'
  && !hasVisibleText(composerText.value) && composerImages.value.length === 0 && composerAttachedItems.value.length === 0))

function focusComposerField(field: 'board' | 'title' | 'body') {
  if (field === 'title') {
    composerTitleFocused.value = false
    nextTick(() => { composerTitleFocused.value = true })
  } else if (field === 'body') {
    composerFocused.value = false
    nextTick(() => { composerFocused.value = true })
  } else {
    // #ifdef H5
    ;(document.querySelector('.topic-board-options .board-chip') as HTMLElement | null)?.focus()
    // #endif
  }
}
const composerText = ref('')
watch(composerCategory, value => { if (value) composerErrors.value.board = false })
watch(composerTitle, value => { if (hasVisibleText(value)) composerErrors.value.title = false })
watch(composerText, value => { if (hasVisibleText(value)) composerErrors.value.body = false })
watch(composerMode, () => { composerErrors.value = {} })
const composerImages = ref<string[]>([])
const composerFocused = ref(false)
const submitting = ref(false)
const composerUploadProgress = ref<{ done: number; total: number } | null>(null)
let composerAccountToken: AccountRequestToken | null = null
let composerSessionId = 0

type AttachableItem = NonNullable<Post['post_items']>[number]['item']
const MAX_CHIPS = 3
const composerAttachedItems = ref<AttachableItem[]>([])
const chipCapReached = computed(() => composerAttachedItems.value.length >= MAX_CHIPS)
const showAttachSheet = ref(false)
const attachDialogEl = ref<unknown>(null)
useDomKeydown(attachDialogEl, onAttachDialogKeydown)
const myActiveItems = ref<AttachableItem[]>([])
/* Picker hides items already attached to this composer session, so the
   user can't pick the same item twice (matches the (post_id, item_id)
   composite PK in mig 041's post_items — duplicate would 23505 server-side). */
const availableActiveItems = computed(() =>
  myActiveItems.value.filter(
    it => !composerAttachedItems.value.some(c => c.id === it.id),
  ),
)

let composerDialogOpener: HTMLElement | null = null
let attachDialogOpener: HTMLElement | null = null
let commentDialogOpener: HTMLElement | null = null

function activeElement(): HTMLElement | null {
  if (typeof document === 'undefined') return null
  return document.activeElement instanceof HTMLElement ? document.activeElement : null
}

function focusDialog(reference: unknown, preferredSelector?: string) {
  const dialog = resolveHtmlElement(reference)
  if (!dialog || typeof dialog.querySelector !== 'function') return
  const preferred = preferredSelector
    ? dialog.querySelector<HTMLElement>(preferredSelector)
    : null
  const fallback = dialog.querySelector<HTMLElement>(
    '[role="button"]:not([aria-disabled="true"]), input:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
  )
  ;(preferred || fallback || dialog).focus()
}

function restoreDialogFocus(opener: HTMLElement | null) {
  if (!opener || typeof opener.focus !== 'function') return
  nextTick(() => opener.focus())
}

function handleDialogKeydown(event: KeyboardEvent, close: () => void) {
  if (event.key === 'Escape') {
    event.preventDefault()
    event.stopPropagation()
    close()
    return
  }
  if (event.key !== 'Tab') return
  const dialog = event.currentTarget as HTMLElement | null
  if (!dialog || typeof dialog.querySelectorAll !== 'function') return
  const focusable = Array.from(dialog.querySelectorAll<HTMLElement>(
    '[role="button"]:not([aria-disabled="true"]), input:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
  )).filter(el => el.getAttribute('aria-hidden') !== 'true')
  if (focusable.length === 0) {
    event.preventDefault()
    dialog.focus()
    return
  }
  const current = activeElement()
  const index = current ? focusable.indexOf(current) : -1
  if (event.shiftKey && (index <= 0)) {
    event.preventDefault()
    focusable[focusable.length - 1].focus()
  } else if (!event.shiftKey && (index === -1 || index === focusable.length - 1)) {
    event.preventDefault()
    focusable[0].focus()
  }
}

function onCommentDialogKeydown(event: KeyboardEvent) {
  handleDialogKeydown(event, closeComments)
}

function onComposerDialogKeydown(event: KeyboardEvent) {
  handleDialogKeydown(event, onComposerCancel)
}

function onAttachDialogKeydown(event: KeyboardEvent) {
  handleDialogKeydown(event, () => { showAttachSheet.value = false })
}

watch(showComposer, (open) => {
  if (open) nextTick(() => focusDialog(composerDialogEl.value, 'textarea'))
  else restoreDialogFocus(composerDialogOpener)
})

watch(showAttachSheet, (open) => {
  if (open) nextTick(() => focusDialog(attachDialogEl.value))
  else if (showComposer.value) restoreDialogFocus(attachDialogOpener)
})

async function onOpenAttachSheet() {
  await awaitAuthReady()
  if (!requireAuth() || !currentUser.value) return
  const pickerAccountToken = composerAccountToken
    || captureAccountRequest(currentUser.value.id)
  const pickerEpoch = plazaAccountEpoch
  const pickerSessionId = composerSessionId
  const pickerIsCurrent = () => (
    pickerEpoch === plazaAccountEpoch
    && pickerSessionId === composerSessionId
    && showComposer.value
    && isAccountRequestCurrent(pickerAccountToken)
  )
  if (!pickerIsCurrent()) return
  attachDialogOpener = activeElement()
  showAttachSheet.value = true
  if (myActiveItems.value.length === 0) {
    const rows = await fetchMyActiveItems() as AttachableItem[]
    if (!pickerIsCurrent()) return
    myActiveItems.value = rows
  }
}

function onAttachBtnClick() {
  if (chipCapReached.value) return
  onOpenAttachSheet()
}

function onPickAttachedItem(it: AttachableItem) {
  // N14 layer 2 — defense vs orphan picker: if composer is already
  // closed (e.g. user tapped composer cancel while picker stayed open
  // and then tapped through to a row), drop the pick and close the sheet.
  // Without this, the chip would land on composerAttachedItems and
  // bleed into the next openComposer session as a phantom selection.
  if (!showComposer.value) {
    showAttachSheet.value = false
    return
  }
  if (chipCapReached.value) {
    showAttachSheet.value = false
    return
  }
  if (composerAttachedItems.value.some(c => c.id === it.id)) {
    showAttachSheet.value = false
    return
  }
  composerAttachedItems.value.push(it)
  showAttachSheet.value = false
}

function removeChip(itemId: string) {
  composerAttachedItems.value = composerAttachedItems.value.filter(c => c.id !== itemId)
}

function goToAttachedItem(id: string) {
  uni.navigateTo({ url: `/pages/detail/index?id=${id}` })
}

// Join hands 'signup' on, for the sign-up tab. Sign in hands nothing and a click hands its event:
// both open the sign-in tab.
function goToLogin(mode?: unknown) {
  requireAuth(undefined, mode)
}

/* Post author avatar/name → seller page. Always lands on the default
   商品 tab regardless of entry point (2026-06 meeting decision); the
   ?tab=posts deep-link exists but is intentionally not used here. */
function goSeller(userId: string) {
  uni.navigateTo({ url: `/pages/seller/index?id=${userId}` })
}
const { uploadImagesWithDims, removeOwnedItemImages } = useItems()
const { addPostToHistory } = useHistory()

async function openComposer(board?: unknown, title = '') {
  await awaitAuthReady()
  // Opened from a board (a home card's filler, or the board filter is set): that
  // board is preselected. A click passes its event here, which names no board.
  const preselected = POST_CATEGORIES.find(category => category === board) ?? selectedCategory.value
  // D-70 V5: a signed-out reader signs in first, and the editor opens when they are back.
  if (!requireAuth({ kind: 'compose', board: preselected, title }) || !currentUser.value) return
  if (isSuspensionActive(currentUser.value)) {
    if (currentUser.value.suspension_level === 5) {
      uni.reLaunch({ url: '/pages/suspended/index' })
    } else {
      const date = new Date(currentUser.value.suspended_until!).toLocaleDateString(lang.value === 'zh' ? 'zh-CN' : 'en-US')
      uni.showToast({ title: t('plaza.restrictedPost', { date }), icon: 'none', duration: 3500 })
    }
    return
  }
  composerDialogOpener = activeElement()
  composerSessionId += 1
  composerAccountToken = captureAccountRequest(currentUser.value.id)
  const openedSessionId = composerSessionId
  const openedAccountToken = composerAccountToken
  composerPostId.value = createClientMessageId()
  outcomeUncertain.value = false
  publicationMissing.value = false
  composerRetryCreate = false
  draftRestored.value = false
  composerMode.value = 'topic'
  composerTitle.value = ''
  composerCategory.value = preselected
  composerErrors.value = {}
  composerText.value = ''
  composerImages.value = []
  composerAttachedItems.value = []
  showAttachSheet.value = false
  composerFocused.value = false
  showComposer.value = true
  nextTick(() => {
    if (showComposer.value && openedSessionId === composerSessionId && isAccountRequestCurrent(openedAccountToken)) {
      composerFocused.value = true
    }
  })
  const draft = readAccountPrivateStorage<ComposerDraft | null>(COMPOSER_DRAFT_KEY, null).value
  composerStoredDraft = draft === null ? null : JSON.stringify(draft)
  if (draft && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(draft.postId)
    && (draft.mode === 'topic' || draft.mode === 'update')
    && typeof draft.title === 'string' && typeof draft.text === 'string'
    && (draft.category === null || POST_CATEGORIES.includes(draft.category))
    && Array.isArray(draft.itemIds) && draft.itemIds.length <= 3 && draft.itemIds.every(id => typeof id === 'string')
    && Array.isArray(draft.images) && draft.images.length <= 4 && draft.images.every(image => typeof image === 'string' && !image.startsWith('blob:'))) {
    composerPostId.value = draft.postId
    composerMode.value = draft.mode
    composerTitle.value = draft.title
    composerCategory.value = draft.category
    composerText.value = draft.text
    composerImages.value = draft.images
    composerAttachedItems.value = draft.itemIds.map(id => ({
      id, title: t('plaza.attachItem'), title_i18n: null, images: [], image_dimensions: [],
      price: 0, status: 'active', listing_type: 'sell',
    }))
    outcomeUncertain.value = draft.outcomeUncertain === true
    // A draft stored before this mark existed counts as sent.
    composerRetryCreate = draft.submitted !== false
    draftRestored.value = true
    const token = composerAccountToken
    const sessionId = composerSessionId
    if (outcomeUncertain.value) await checkComposerPublication()
    if (!showComposer.value || sessionId !== composerSessionId || !isAccountRequestCurrent(token)) return
    if (draft.itemIds.length) {
      try {
        const items = await fetchMyActiveItems() as AttachableItem[]
        if (sessionId !== composerSessionId || !isAccountRequestCurrent(token)) return
        myActiveItems.value = items
        composerAttachedItems.value = composerAttachedItems.value.map(item => items.find(row => row.id === item.id) || item)
      } catch { /* keep the saved ids available for a later link attempt */ }
    }
  }
}

const commentingPost = ref<Post | null>(null)
const commentSheetEl = ref<HTMLElement | null>(null)
useDomKeydown(commentSheetEl, onCommentDialogKeydown)
const comments = ref<PostComment[]>([])
// D-71 W1: the replies are read a page at a time, newest first. This is how far back they go.
const earlierComments = ref<EarlierComments>('end')
const loadingComments = ref(false)
const commentsError = ref(false)
const commentText = ref('')
const commentInputEl = ref<unknown>(null)
const replyTo = ref<PostComment | null>(null)
// As on the topic page: a reply to somebody is sent with their name in front, and the two together
// have the limit of a reply. replyOver is how far what would be sent is over it; below 0, how much is left.
const replyPrefix = computed(() => (replyTo.value ? `@${replyTo.value.profile?.nickname || t('app.user')} ` : ''))
const replyOver = computed(() => (replyPrefix.value + commentText.value).trim().length - MAX_COMMENT)
const commentSubmitting = ref(false)
// SPEC 6.4, as on the topic page: a reply whose send got no answer goes back into the box, with a
// line under it to try again. failedReply is what that send carried, so the retry can tell whether
// it was written after all.
const replyFailed = ref(false)
let failedReply: FailedReply | null = null
// The reply that failed send was kept as answering: that send may have gone to the update itself
// while the reply was still to be looked up, and a retry is for the box as it was then.
let failedReplyTarget: string | null = null
watch(commentText, typed => {
  // The line belongs to the text that failed, not to whatever is typed next.
  if (replyFailed.value && typed !== failedReply?.typed) replyFailed.value = false
})
// Somebody the reader blocks is not answered any more: what is typed stays, as a reply to the update.
// Not while a send is out or its outcome is unknown, since that send named the reply.
watch(() => !commentSubmitting.value && !replyFailed.value
  && !!replyTo.value && blockedIds.value.has(replyTo.value.user_id), blocked => {
  if (blocked) replyTo.value = null
})
let commentSheetEpoch = 0
// After a reply is removed the list and the count are read again. This moves when such a read
// starts and when a reply that was being sent is answered, so a read that was out while either
// happened is known to be older than what is shown.
let commentListEpoch = 0
// A reply is in the list from the moment it is sent, under an id made up here ('temp-…'), until
// the server's row replaces it. That id names nothing the server knows, so nothing that would send
// it is offered yet: no reply or like button and no menu, and a reply tap that still arrives is
// ignored.
const isPendingComment = (c: PostComment) => c.id.startsWith('temp-')
// Sheet 打开时 input 不应自动 focus（避免键盘挡评论列表）。
// inputFocused 由用户显式动作驱动：tap 输入框 / tap 评论 / tap "回复" / tap 长按菜单"回复"。
// 关闭 sheet / 切评论 reset 回 false，保证下次打开时键盘不会自动起。
const inputFocused = ref(false)

watch(commentingPost, (openPost) => {
  if (openPost) nextTick(() => focusDialog(commentSheetEl.value))
  else restoreDialogFocus(commentDialogOpener)
})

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

/* ---------- Per-card translation (plaza list)
   translations[post.id] holds the translated content; presence of a
   non-empty string means 'translated', absence means 'show original'.
   Toggle is per-card, so a user can translate one noisy post without
   redrawing the whole feed. Uses the same /api/translate pipeline as the
   detail page, keyed to the current app lang. */
const translations = reactive<Record<string, string>>({})
// Updates whose last translation could not finish: their author's words stay, with a line that says so (D-78 item 21).
const failedTranslations = reactive(new Set<string>())
const originalPosts = reactive(new Set<string>())
let translationEpoch = 0
function displayPostContent(post: Post) {
  return originalPosts.has(post.id) ? post.content : translations[post.id] || localize(post.content_i18n, post.content)
}
// An update's line and Retry stand only while its author's words show. A translation the page asked for by itself that
// arrives after the button's one failed, or before, is shown, and the failure is over.
watch(() => [...failedTranslations].filter(id => {
  const post = posts.value.find(shown => shown.id === id)
  return !!post && displayPostContent(post) !== post.content
}), over => {
  for (const id of over) failedTranslations.delete(id)
})
watch(lang, () => {
  translationEpoch += 1
  originalPosts.clear()
  failedTranslations.clear()
  translatingId.value = ''
  for (const id of Object.keys(translations)) delete translations[id]
})
const translatingId = ref('')

/*
 * Set of pinned-post IDs the user has chosen to expand. Pinned posts
 * default to compact (single-line summary) so a long announcement
 * doesn't eat the fold. Reactive so adding an ID triggers a re-render
 * of the relevant card. Reset when posts are re-fetched is not
 * needed — IDs are stable, and a re-pinned-from-collapsed transition
 * is fine (user explicitly chose to expand it before).
 */
const pinnedExpanded = reactive(new Set<string>())
const { translateResult, getCached } = useTranslate()

function resetPlazaAccountState() {
  translationEpoch += 1
  originalPosts.clear()
  plazaAccountEpoch += 1
  resetComposer()
  closeComments()
  myActiveItems.value = []
  searchText.value = ''
  if (searchDebounce) clearTimeout(searchDebounce)
  searchDebounce = null
  refreshing.value = false
  submitting.value = false
  commentSubmitting.value = false
  translatingId.value = ''
  for (const id of Object.keys(translations)) delete translations[id]
  failedTranslations.clear()
  reportLoading.cancel()
  pageIdx.value = 0
  clearPosts()
  clearHome()
}

const stopAccountTransitionListener = onAccountTransition(({ userId, previousUserId }) => {
  resetPlazaAccountState()
  // "Nobody is signed in" is announced once at the start even though nobody was before. The watch on
  // the account sees no change in that, so what the reset has emptied is read again from here.
  if (userId === previousUserId) void reloadPlazaAndSettle()
})
onUnmounted(() => {
  reportLoading.cancel()
  stopAccountTransitionListener()
})

async function reloadPlazaForCurrentAccount() {
  const requestEpoch = plazaAccountEpoch
  await awaitAuthReady()
  if (requestEpoch !== plazaAccountEpoch) return

  const userId = currentUser.value?.id
  const accountToken = userId ? captureAccountRequest(userId) : null
  if (accountToken && !isAccountRequestCurrent(accountToken)) return
  // The home read waits on the same block list itself.
  if (view.value === 'home') {
    await loadHome()
    return
  }
  if (accountToken) {
    const moderationGate = await ensureBlockedLoaded()
    if (
      requestEpoch !== plazaAccountEpoch
      || !isAccountRequestCurrent(accountToken)
    ) return
    if (!moderationGate.ok) {
      clearPosts()
      fetchError.value = friendlyErrorMessage(
        new Error('moderation_gate_unavailable'),
        lang.value as 'en' | 'zh',
      )
      return
    }
  }
  await loadFeed()
}

// SPEC 7: a list that is still loading shows the three-row skeleton. Opening the page or
// changing account starts a read that may wait (auth, and the block list when signed in)
// before loadFeed raises `loading`; until that read settles the list keeps the skeleton.
const feedSettling = ref(true)
let feedSettlingRun = 0
async function reloadPlazaAndSettle() {
  const run = ++feedSettlingRun
  feedSettling.value = view.value !== 'home'
  try {
    await reloadPlazaForCurrentAccount()
  } finally {
    if (run === feedSettlingRun) feedSettling.value = false
  }
}
// A sign-in empties the list before the profile read sets currentUser and the watch
// starts the next read. Keep the skeleton for that window; drop it if auth settles
// without that account, so no read follows and the page ends where it does today.
function holdFeedForAccountTransition(transition: { userId: string | null }) {
  if (transition.userId === null) return
  const run = ++feedSettlingRun
  feedSettling.value = view.value !== 'home'
  void awaitAuthReady().then(() => {
    if (run === feedSettlingRun && currentUser.value?.id !== transition.userId) feedSettling.value = false
  })
}
const stopFeedSettlingListener = onAccountTransition(holdFeedForAccountTransition)
onUnmounted(stopFeedSettlingListener)

async function togglePostTranslate(post: Post) {
  if (!post.content) return
  if (displayPostContent(post) !== post.content) {
    originalPosts.add(post.id)
    return
  }
  originalPosts.delete(post.id)
  if (displayPostContent(post) !== post.content) return
  const target = lang.value as 'en' | 'zh'
  const epoch = translationEpoch
  const accountEpoch = plazaAccountEpoch
  failedTranslations.delete(post.id)
  // An English translation of an update may keep a Chinese name.
  const cached = getCached(post.content, target, true)
  if (cached) { translations[post.id] = cached; return }
  await awaitAuthReady()
  if (epoch !== translationEpoch || accountEpoch !== plazaAccountEpoch || !requireAuth()) return
  translatingId.value = post.id
  try {
    const live = await translateResult(post.content, target, true)
    if (epoch === translationEpoch && accountEpoch === plazaAccountEpoch && lang.value === target) {
      if (live.verified) translations[post.id] = live.text
      else failedTranslations.add(post.id)
    }
  } finally {
    if (epoch === translationEpoch && translatingId.value === post.id) translatingId.value = ''
  }
}

onMounted(() => {
  // What a signed-out reader was doing here when they went to sign in. It is collected as the
  // page opens, whether or not it can be picked up again, so that nothing waits for a later visit.
  const returned = consumeLoginReturnAction('/pages/plaza/index', {
    userId: getActiveAccountId(), identityGeneration: captureAccountIdentityGeneration(),
  })
  const firstRead = reloadPlazaAndSettle()
  if (returned?.kind === 'reply') {
    // The sheet's update is looked for in the list this read brings, so the sheet waits for it.
    void firstRead.then(() => reopenReplySheet(returned), () => reopenReplySheet(returned))
  } else if (returned?.kind === 'compose') {
    // D-70 V5: "New topic" was what sent them to sign in. The editor opens as it does for a
    // member: the same restriction checks, the same saved draft.
    void composeTitled(returned.board, returned.title)
  }
})

async function onRefresh() {
  if (refreshing.value) return
  // D8: collapse any inline-expanded comments before refreshing posts —
  // the expanded post may not survive the reset (deleted / RLS-hidden / out of new window).
  closeComments()
  refreshing.value = true
  pageIdx.value = 0
  const failsafe = setTimeout(() => { refreshing.value = false }, 10000)
  try {
    if (view.value === 'home') {
      await loadHome()
      // The last snapshot stays on screen, so a refresh that failed has to say so.
      if (homeFailed.value && homeData.value) uni.showToast({ title: t('plaza.loadFailed'), icon: 'none', duration: 3000 })
      return
    }
    await loadFeed()
  } finally {
    clearTimeout(failsafe)
    refreshing.value = false
  }
}

async function loadMore(retry = false) {
  if (followingSignedOut.value || loading.value || !hasMore.value || (fetchError.value && retry !== true)) return
  const nextPage = pageIdx.value + 1
  const loaded = await loadFeed(nextPage)
  if (!loaded) return
  pageIdx.value = nextPage
  // A page of people the reader has blocked adds no row, and then no scroll follows: look again.
  loadAtEnd()
}

// uni drops a "reached the end" that comes within 200 ms of the last one, and a list that rests at
// its end sends no other. So look once more when the scrolling has stopped. A page no longer shown
// measures zero.
const instance = getCurrentInstance()
const loadAtEnd = debounce(() => {
  if (loading.value || !hasMore.value || fetchError.value || pagesWithoutScroll >= 10) return
  const query = uni.createSelectorQuery().in(instance?.proxy)
  query.select('.feed').boundingClientRect()
  query.select('.feed .posts').boundingClientRect()
  query.exec(([viewport, content]: Array<UniApp.NodeInfo | null>) => {
    if (viewport?.height && content && content.bottom! <= viewport.bottom! + 50) {
      pagesWithoutScroll += 1
      void loadMore()
    }
  })
}, 250)
function onFeedScroll() {
  pagesWithoutScroll = 0
  loadAtEnd()
}

async function onToggleLike(post: Post) {
  await awaitAuthReady()
  if (!requireAuth()) return
  addPostToHistory(post)
  try {
    await toggleLike(post)
  } catch (err: any) {
    uni.showToast({ title: friendlyErrorMessage(err, lang.value as 'en' | 'zh') || t('msg.actionFailed'), icon: 'none' })
  }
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

function saveComposerDraft(images = composerImages.value, uncertain = outcomeUncertain.value): boolean {
  const draft = {
    postId: composerPostId.value,
    mode: composerMode.value,
    title: composerTitle.value,
    category: composerCategory.value,
    text: composerText.value,
    itemIds: composerAttachedItems.value.map(item => item.id),
    images: images.filter(image => !image.startsWith('blob:')),
    outcomeUncertain: uncertain,
    // A checkpoint taken during a publish counts as sent.
    submitted: composerRetryCreate || uncertain,
  } satisfies ComposerDraft
  if (!writeAccountPrivateStorage(COMPOSER_DRAFT_KEY, draft)) return false
  composerStoredDraft = JSON.stringify(draft)
  return true
}

function removeComposerDraft() {
  removeAccountPrivateStorage(COMPOSER_DRAFT_KEY)
  composerStoredDraft = null
}

// Another tab kept a draft since this editor last read or wrote one: that draft stays.
function composerDraftStoredElsewhere(): boolean {
  const stored = readAccountPrivateStorage<ComposerDraft | null>(COMPOSER_DRAFT_KEY, null).value
  return stored !== null && JSON.stringify(stored) !== composerStoredDraft
}

// #ifdef H5
// A reload or a closed tab keeps the open editor's draft, unless another tab kept a draft
// since. A publish still in flight is stored with an unknown result, so the editor checks it on return.
function checkpointComposerDraft() {
  const token = composerAccountToken
  if (!showComposer.value || !token || !isAccountRequestCurrent(token)) return
  if (composerDraftStoredElsewhere()) return
  const uncertain = outcomeUncertain.value || submitting.value
  // Empty is judged by what would be stored: blob: photos are not, and the second write keeps none.
  const keptWithoutPhotos = uncertain || !!composerTitle.value.trim() || !!composerText.value.trim()
    || composerAttachedItems.value.length > 0
  if (keptWithoutPhotos || composerImages.value.some(image => !image.startsWith('blob:'))) {
    if (saveComposerDraft(composerImages.value, uncertain)) return
    if (keptWithoutPhotos) {
      saveComposerDraft([], uncertain)
      return
    }
  }
  removeComposerDraft()
}
function checkpointHiddenComposerDraft() {
  if (document.visibilityState === 'hidden') checkpointComposerDraft()
}
window.addEventListener('pagehide', checkpointComposerDraft)
document.addEventListener('visibilitychange', checkpointHiddenComposerDraft)
// A checkpoint taken during a publish stored an unknown result; once the publish
// settles, store what is known.
watch(submitting, (busy, wasBusy) => { if (wasBusy && !busy) checkpointComposerDraft() })
onUnmounted(() => {
  window.removeEventListener('pagehide', checkpointComposerDraft)
  document.removeEventListener('visibilitychange', checkpointHiddenComposerDraft)
})
// #endif

function clearComposerDraft() {
  if (submitting.value) return
  removeComposerDraft()
  resetComposer()
  void openComposer()
}

function onComposerCancel() {
  if (submitting.value) return
  if (!composerTitle.value.trim() && !composerText.value.trim()
    && !composerImages.value.length && !composerAttachedItems.value.length && !outcomeUncertain.value) {
    if (!composerDraftStoredElsewhere()) removeComposerDraft()
    resetComposer()
    return
  }
  const token = composerAccountToken
  const sessionId = composerSessionId
  const closeDraft = (keep: boolean) => {
    if (!token || !isAccountRequestCurrent(token) || sessionId !== composerSessionId || submitting.value) return
    if (keep) {
      if (!saveComposerDraft()) {
        uni.showToast({ title: t('publish.draftSaveFailed'), icon: 'none' })
        return
      }
    } else removeComposerDraft()
    resetComposer()
  }
  // #ifdef MP-WEIXIN
  // MP base libraries 3.15.0–3.15.2 allow 8 weighted units per modal button
  // (Latin-1 counts 1, other UTF-16 units 2). "Keep draft" needs 10.
  uni.showActionSheet({
    title: t('plaza.draftCloseTitle'),
    itemList: [t('plaza.draftKeep'), t('plaza.draftDiscard')],
    success: result => closeDraft(result.tapIndex === 0),
  })
  // #endif
  // #ifndef MP-WEIXIN
  uni.showModal({
    title: t('plaza.draftCloseTitle'),
    confirmText: t('plaza.draftKeep'),
    cancelText: t('plaza.draftDiscard'),
    success: result => closeDraft(result.confirm),
  })
  // #endif
}

function resetComposer() {
  composerUploadProgress.value = null
  composerSessionId += 1
  composerFocused.value = false
  showComposer.value = false
  composerMode.value = 'topic'
  composerTitle.value = ''
  composerCategory.value = null
  composerErrors.value = {}
  composerText.value = ''
  composerImages.value = []
  composerAttachedItems.value = []
  composerPostId.value = ''
  outcomeUncertain.value = false
  publicationMissing.value = false
  draftRestored.value = false
  composerRetryCreate = false
  composerAccountToken = null
  // N14 layer 1 — close any orphan picker sheet so a sheet that was
  // mounted on top of the composer doesn't survive cancel and accept
  // a row tap that would silently mutate the next composer session.
  showAttachSheet.value = false
}

function onComposerPickImage() {
  const pickerSessionId = composerSessionId
  const pickerAccountToken = composerAccountToken
  const pickerIsCurrent = () => !!(
    showComposer.value
    && pickerAccountToken
    && composerAccountToken
    && pickerSessionId === composerSessionId
    && pickerAccountToken.userId === composerAccountToken.userId
    && pickerAccountToken.generation === composerAccountToken.generation
    && isAccountRequestCurrent(pickerAccountToken)
  )
  if (!pickerIsCurrent()) return

  uni.chooseImage({
    count: 4 - composerImages.value.length,
    sizeType: ['original'],
    sourceType: ['album', 'camera'],
    success: async (res: any) => {
      if (!pickerIsCurrent()) return
      const paths: string[] = Array.isArray(res.tempFilePaths)
        ? res.tempFilePaths
        : res.tempFilePaths ? [res.tempFilePaths] : []
      for (const p of paths) {
        if (!pickerIsCurrent() || composerImages.value.length >= 4) return
        try {
          const c = await compressImage(p, { entryPoint: 'plaza' })
          if (!pickerIsCurrent() || composerImages.value.length >= 4) return
          composerImages.value.push(c)
        } catch (err: any) {
          if (!pickerIsCurrent() || composerImages.value.length >= 4) return
          if (err?.heic === true) {
            uni.showToast({ title: t('heic.unsupported'), icon: 'none', duration: 3500 })
            continue
          }
          composerImages.value.push(p)
        }
      }
    },
    fail: (error) => {
      if (!pickerIsCurrent()) return
      const key = photoPickerErrorKey(error)
      if (key) uni.showToast({ title: t(key), icon: 'none', duration: 3500 })
    },
  })
}

function removeComposerImage(idx: number) {
  composerImages.value.splice(idx, 1)
}

/*
 * Solicitation soft gate. /api/moderate can read the copy as an ad for
 * off-platform services (代写, 代购, 办证 …); that is a model's opinion about
 * text the server was willing to accept, so it asks instead of refusing
 * (#290). Sharing contact details is allowed here and never lands a listing
 * in this dialog — a WeChat id is how the meetup gets arranged. A dialog that
 * cannot open resolves true for the same reason: nothing about this screen
 * may cost a member their listing.
 */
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

function finishComposerPublication(result: CreatePostResult, partialUpload?: { done: number; total: number } | null) {
  const isTopic = composerMode.value === 'topic'
  removeComposerDraft()
  resetComposer()
  if (result.partial === 'items_failed') {
    uni.showToast({ title: t(isTopic ? 'plaza.partialPublish' : 'plaza.partialPublishUpdate'), icon: 'none', duration: 4000 })
  } else if (partialUpload) {
    uni.showToast({ title: t('plaza.postedPartial', partialUpload), icon: 'none', duration: 4000 })
  } else {
    uni.showToast({ title: t('plaza.posted'), icon: 'success' })
  }
  homeStale = true
  uni.navigateTo({ url: `/pages/post/index?id=${result.id}${result.partial === 'items_failed' ? '&attach=pending' : ''}` })
}

async function checkComposerPublication() {
  const token = composerAccountToken
  if (submitting.value || !token || !isAccountRequestCurrent(token)) return
  submitting.value = true
  try {
    const result = await recoverCreatedPost(composerPostId.value, composerAttachedItems.value.map(item => item.id), token)
    if (!isAccountRequestCurrent(token)) return
    if (result) finishComposerPublication(result)
    else {
      outcomeUncertain.value = false
      publicationMissing.value = true
      composerRetryCreate = true
      saveComposerDraft()
    }
  } catch {
    if (!isAccountRequestCurrent(token)) return
    outcomeUncertain.value = true
    saveComposerDraft()
  } finally {
    if (isAccountRequestCurrent(token)) submitting.value = false
  }
}

async function onSubmitPost() {
  await awaitAuthReady()
  if (!requireAuth()) return
  if (outcomeUncertain.value) {
    await checkComposerPublication()
    return
  }
  if (composerMode.value === 'topic') {
    const errors = {
      board: !composerCategory.value,
      title: !hasVisibleText(composerTitle.value),
      body: !hasVisibleText(composerText.value),
    }
    composerErrors.value = errors
    const first = (['board', 'title', 'body'] as const).find(field => errors[field])
    if (first) {
      focusComposerField(first)
      return
    }
  } else if (
    !hasVisibleText(composerText.value)
    && composerImages.value.length === 0
    && composerAttachedItems.value.length === 0
  ) {
    uni.showToast({ title: t('plaza.needContent'), icon: 'none' })
    return
  }
  if (submitting.value) return
  if (!composerAccountToken || !isAccountRequestCurrent(composerAccountToken)) {
    uni.showToast({ title: t('msg.actionFailed'), icon: 'none' })
    return
  }
  try {
    if (composerMode.value === 'topic') {
      if (!composerTitle.value.trim() || !composerCategory.value) throw new Error('post_topic_required')
      normalizePostTopic(composerTitle.value, composerCategory.value)
    }
  } catch (error) {
    uni.showToast({ title: friendlyErrorMessage(error), icon: 'none' })
    return
  }
  const submitTopic = composerMode.value === 'topic'
    ? normalizePostTopic(composerTitle.value, composerCategory.value) : { title: null, category: null }
  const submitAccountToken = composerAccountToken
  submitting.value = true
  let imageUrls: string[] = []
  let newlyUploadedUrls: string[] = []
  let uploadAccountToken: UploadAccountToken | null = null
  let partialUpload: { done: number; total: number } | null = null
  try {
    let imageDims: Array<{ w: number; h: number }> = []
    const existingImages = safeItemMediaUrls(composerImages.value, submitAccountToken.userId)
    const uploadedImages = new Set(existingImages)
    const localImages = composerImages.value.filter(image => !uploadedImages.has(image))
    imageUrls = [...existingImages]
    const expectedImages = localImages.length
    if (expectedImages > 0) {
      let up: UploadBatchResult
      try {
        up = await uploadImagesWithDims(localImages, {
          entryPoint: 'plaza',
          accountToken: submitAccountToken,
          onProgress: (done, total) => {
            if (isAccountRequestCurrent(submitAccountToken)) composerUploadProgress.value = { done, total }
          },
        })
      } catch (upErr: any) {
        if (upErr?.heic === true) throw new Error(t('heic.unsupported'))
        throw upErr
      } finally {
        if (isAccountRequestCurrent(submitAccountToken)) composerUploadProgress.value = null
      }
      newlyUploadedUrls = up.urls
      let localIndex = 0
      imageUrls = composerImages.value.flatMap(image => {
        if (uploadedImages.has(image)) return [image]
        const index = up.sourceIndices.indexOf(localIndex++)
        return index < 0 ? [] : [up.urls[index]]
      })
      imageDims = existingImages.length ? [] : up.dims
      uploadAccountToken = up.accountToken
      if (
        up.accountToken.userId !== submitAccountToken.userId
        || up.accountToken.generation !== submitAccountToken.generation
        || !isAccountRequestCurrent(submitAccountToken)
      ) {
        throw mutationOutcomeError(new Error('Account changed during post upload'), 'not_committed')
      }
      if (imageUrls.length === 0) {
        throw new Error(t('plaza.uploadFailed'))
      }
      if (imageUrls.length < expectedImages) {
        // Carried to the terminal message — a warning fired here is replaced
        // by the "posted" toast seconds later. See pages/publish/index.vue.
        partialUpload = { done: imageUrls.length, total: expectedImages }
      }
    }

    const bodyText = hasVisibleText(composerText.value) ? composerText.value : ''
    const trimmed = bodyText.trim()
    const sourceLang = authoredLang(trimmed, lang.value)

    const result = await createPost(
      bodyText,
      imageUrls,
      composerAttachedItems.value.map(c => c.id),
      {
        ...submitTopic,
        postId: composerPostId.value,
        retryCreate: composerRetryCreate,
        image_dimensions: imageDims,
        content_i18n: trimmed ? { [sourceLang]: trimmed } : null,
        source_lang: sourceLang,
        accountToken: submitAccountToken,
        confirmSuspectedAd,
      },
    )

    finishComposerPublication(result, partialUpload)
  } catch (err: any) {
    if (newlyUploadedUrls.length > 0 && uploadAccountToken) {
      if (shouldCompensateMutationFailure(err)) {
        try {
          await removeOwnedItemImages(newlyUploadedUrls, {
            ownerUserId: uploadAccountToken.userId,
            telemetrySource: 'plaza.create_compensation',
          })
        } catch (cleanupError) {
          captureException(cleanupError, {
            tags: { source: 'plaza.create_compensation', orphan_risk: 'true' },
            level: 'warning',
          })
        }
      } else if (mutationCommitState(err) === 'unknown') {
        // The post may already reference these URLs. Keep them and make the
        // orphan-vs-committed ambiguity observable rather than breaking media.
        captureException(err, {
          tags: { source: 'plaza.create_commit_unknown', orphan_risk: 'true' },
          extra: { objectCount: imageUrls.length },
          level: 'warning',
        })
      }
    }
    if (!isAccountRequestCurrent(submitAccountToken)) return
    // The member pressed Edit on the solicitation confirm. The composer is
    // still open with their text and photos in it.
    if (err?.message === 'ad_declined') return
    if (mutationCommitState(err) === 'unknown') {
      outcomeUncertain.value = true
      composerRetryCreate = true
      // Reuse the uploaded objects: an earlier request may already reference them.
      composerImages.value = imageUrls
      saveComposerDraft()
      return
    }
    composerPostId.value = createClientMessageId()
    composerRetryCreate = false
    // Another topic of this account holds the id (two tabs kept one draft). This text did not
    // post: it stays under a new id, and the next press sends it.
    if (err?.message === 'post_id_taken') {
      publicationMissing.value = true
      saveComposerDraft()
      return
    }
    const restrictedUntil = /^suspension_active:[^:]+:(.+)$/.exec(err?.message || '')?.[1]
    const restrictionDate = restrictedUntil ? new Date(restrictedUntil) : null
    uni.showToast({
      title: restrictionDate && !Number.isNaN(restrictionDate.getTime())
        ? t('plaza.restrictedPost', { date: restrictionDate.toLocaleDateString(lang.value === 'zh' ? 'zh-CN' : 'en-US') })
        : friendlyErrorMessage(err, lang.value as 'en' | 'zh'),
      icon: 'none',
      duration: 2500,
    })
  } finally {
    if (isAccountRequestCurrent(submitAccountToken)) submitting.value = false
  }
}

function onDeletePost(post: Post) {
  if (!currentUser.value) return
  const accountToken = captureAccountRequest(currentUser.value.id)
  const actionEpoch = plazaAccountEpoch
  const actionIsCurrent = () => (
    actionEpoch === plazaAccountEpoch
    && isAccountRequestCurrent(accountToken)
  )
  uni.showActionSheet({
    itemList: [t('plaza.delete')],
    itemColor: DIALOG_DANGER,
    success: (res) => {
      if (res.tapIndex !== 0 || !actionIsCurrent()) return
      uni.showModal({
        title: t('plaza.deleteConfirm'),
        confirmColor: DIALOG_DANGER,
        success: async (r) => {
          if (!r.confirm || !actionIsCurrent()) return
          try {
            await deletePost(post.id)
            if (!actionIsCurrent()) return
            uni.showToast({ title: t('profile.deleted'), icon: 'success' })
          } catch (err: any) {
            if (!actionIsCurrent()) return
            uni.showToast({ title: friendlyErrorMessage(err, lang.value as 'en' | 'zh') || t('profile.markFail'), icon: 'none' })
          }
        },
      })
    },
  })
}

function previewImage(urls: string[], idx: number) {
  uni.previewImage({ urls, current: urls[idx] })
}

function postCardLabel(post: Post) {
  // Keep the navigation stop brief; the full post remains readable in the
  // card and detail view. Long announcements must not become minute-long
  // button names (or disappear from bounded accessibility snapshots).
  const author = Array.from((post.profile?.nickname || t('app.user')).replace(/\s+/g, ' ').trim()).slice(0, 40).join('')
  const text = (displayPostContent(post) || '').replace(/\s+/g, ' ').trim()
  const characters = Array.from(text)
  const excerpt = characters.slice(0, 100).join('') + (characters.length > 100 ? '…' : '')
  const action = t('plaza.openPostBy', { name: author })
  return excerpt ? `${action}: ${excerpt}` : action
}

/* ---------- Topic rows (SPEC 6.3.2) ---------- */
const TOPIC_EXCERPT_CHARS = 160
const UNANSWERED_WINDOW_MS = 30 * 24 * 60 * 60 * 1000

function topicExcerpt(post: Post) {
  // The row clamps this to two lines; the rest of a 2,000-character body would
  // only be weight in the list.
  const text = localize(post.content_i18n, post.content).replace(/\s+/g, ' ').trim()
  return Array.from(text).slice(0, TOPIC_EXCERPT_CHARS).join('')
}

// SPEC 5.5, from P3.4: nobody but its author has replied, and it was posted within the last 30 days.
function topicIsUnanswered(post: Post) {
  return !post.answered_at
    && Date.now() - new Date(post.created_at).getTime() <= UNANSWERED_WINDOW_MS
}

// Names the first linked item only; the topic page shows all of them (SPEC 6.6).
function topicLinkedLine(post: Post) {
  const linked = post.post_items || []
  const first = linked[0]?.item
  if (!first) return ''
  if (first.status === 'deleted') return t('plaza.ref.rowRemoved')
  const status = first.status === 'sold' ? t('plaza.ref.sold')
    : first.status === 'reserved' ? t('plaza.ref.reserved')
    : t('plaza.ref.available')
  const line = t('plaza.ref.row', {
    name: localize(first.title_i18n, first.title),
    // The message carries the "$" itself, so it takes the bare amount.
    price: formatPrice(first.price, '$0').replace(/^\$/, ''),
    status,
  })
  // SPEC 11 words the two languages differently: 「等 3 件」 counts every linked
  // item, "+2 more" counts those after the one named.
  return linked.length > 1
    ? `${line} · ${t('plaza.ref.more', { n: lang.value === 'zh' ? linked.length : linked.length - 1 })}`
    : line
}

// The row is one button, so its name carries what the row shows, minus the excerpt.
function topicRowLabel(post: Post) {
  const author = post.profile?.nickname || t('app.user')
  const parts = post.is_pinned ? [t('plaza.pinned'), post.title || ''] : [post.title || '']
  if (post.category && !selectedCategory.value) parts.push(t(`plaza.category.${post.category}`))
  parts.push(post.is_official ? `${author} ${t('plaza.official')}` : author, formatTime(post.created_at))
  if (post.comment_count > 0) parts.push(t('plaza.commentCount', { count: post.comment_count }))
  else if (topicIsUnanswered(post)) parts.push(t('plaza.unansweredTag'))
  if (post.post_items?.length) parts.push(topicLinkedLine(post))
  return parts.join(' · ')
}

function goPostDetail(post: Post) {
  /*
   * An EXPANDED pinned post should not navigate on body tap — the user
   * just expanded it to read in place; surprise-navigating into the
   * detail page would be hostile. The dedicated chevron button (top-
   * right of the expanded card) is the only way to dismiss back to
   * compact. Non-pinned posts behave as before.
   */
  if (post.is_pinned && pinnedExpanded.has(post.id)) return
  addPostToHistory(post)
  uni.navigateTo({ url: `/pages/post/index?id=${post.id}` })
}

function onSharePost(post: Post) {
  /* Server-side OG meta renders at /share-post/:id so shared links unfurl
     into a rich card with the post title + excerpt + image in WeChat /
     Twitter / Slack / etc. See api/share-post.js. */
  let origin = BASE_URL
  // #ifdef H5
  if (typeof window !== 'undefined' && window.location?.origin) origin = window.location.origin
  // #endif
  const url = `${origin}/share-post/${post.id}`
  // An update that is only photos or linked items has one space for its text, so there may be
  // nothing to quote: the line then names the community, as the topic page's does.
  const words = (post.title || post.content).trim()
  const preview = (words.slice(0, 60).replace(/\n/g, ' ') || t('share.plaza')) + (words.length > 60 ? '\u2026' : '')
  // As on the topic page: the share sheet, else a copy; nothing awaited before it.
  void shareListing({ title: preview, text: preview, url }, t, 'plaza.contentCopied')
}

// D-70 V4: the reply a returning reader was answering, from the opening of their sheet until its
// replies have been read and the reply can be looked up in them, or until they send.
// `sheet` is the opening of the sheet it belongs to: closing the sheet, opening another one or
// changing the account moves on from it, and nothing has to reset this.
const returnedReplyTo = ref<{ id: string; sheet: number } | null>(null)
// Send waits until that reply is found or known to be gone; a read of the replies that failed keeps
// the existing manual send. Opening or closing the sheet updates its reactive post or returned
// target along with the plain sheet epoch.
const replyTargetPending = computed(() => !!commentingPost.value
  && returnedReplyTo.value?.sheet === commentSheetEpoch
  && (loadingComments.value || !commentsError.value))

// D-75 item 2: what is typed in the sheet and not sent stays in this browser for the account, by
// update, as on its topic page. keepToken is taken when the sheet opens; signed out nothing is kept.
// Closing the sheet empties the box only once no sheet is open, so what was typed stays kept.
let keepToken: AccountRequestToken | null = null
// The sheet fills its box again itself after a send that failed, and empties it once a retry finds it stored (D-78 item
// 30 e 3); the x on the bar over the box is the reader letting the reply go (e 4). Set right before that change, and read once by the watch below.
let boxChangedBy: 'page' | 'reader' | null = null
function dropReplyTarget() {
  boxChangedBy = 'reader'
  replyTo.value = null
}
watch([commentText, () => replyTo.value?.id || returnedReplyTo.value?.id || null], ([typed, replyToId], [typedBefore, answeredBefore]) => {
  const changedBy = boxChangedBy
  boxChangedBy = null
  const post = commentingPost.value
  // Locked, or a restricted account: the lookup of the reply answered is given up, and what is kept
  // for later stays as it is.
  if (!post || post.locked_at || replyRestricted.value) return
  const kept = readKept(keepToken, `reply:${post.id}`)
  // Filled again by the sheet: the topic page open above may have kept another text since, and that stays.
  if (changedBy === 'page' && kept && kept.text !== typedBefore) return
  // Only the reply answered has changed. The topic page open above may have kept something since: a text typed later
  // stays. And when the sheet let the reply go by itself (its person was blocked, or it is gone), only what this box kept
  // goes on without it: not a text sent from there, nor one that answers another reply by now. The x on the bar is the
  // reader's own.
  if (typed === typedBefore) {
    const letGo = changedBy !== 'reader' && !replyToId && !comments.value.some(comment => comment.id === answeredBefore && !blockedIds.value.has(comment.user_id))
    if (letGo ? kept?.text !== typed || kept.replyToId !== answeredBefore : !!kept && kept.text !== typed) return
  }
  writeKept(keepToken, `reply:${post.id}`, typed ? { text: typed, replyToId } : null)
})

// `draft` is text to open the box with: a reply that came back with a sign-in (D-70 V4). It is
// in the box before the replies are asked for, so nothing typed while they load is replaced.
// `replyToId` is the reply that draft answered. It is noted for this opening of the sheet before
// the replies are asked for, so that Send does not go out without it while they load.
// Answers with the opening of the sheet it made, or with nothing when it closed one instead.
async function openComments(post: Post, draft = '', replyToId: string | null = null) {
  // D1+D4 accordion: same-post tap toggles close; different-post tap auto-collapses
  // current then opens new (closeComments resets all state, including expandedReplies).
  if (commentingPost.value?.id === post.id) {
    closeComments()
    return
  }
  await awaitAuthReady()
  // D-75 item 2: without a draft handed in, the box opens with what was typed here and not sent.
  keepToken = currentUser.value ? captureAccountRequest(currentUser.value.id) : null
  const kept = draft || replyToId ? null : readKept(keepToken, `reply:${post.id}`)
  if (kept) {
    draft = kept.text
    replyToId = kept.replyToId ?? null
  }
  const sheet = ++commentSheetEpoch
  commentText.value = draft
  replyTo.value = null
  returnedReplyTo.value = replyToId ? { id: replyToId, sheet } : null
  replyFailed.value = false
  failedReply = null
  commentSubmitting.value = false
  expandedReplies.value = new Set()
  commentDialogOpener = activeElement()
  commentingPost.value = post
  inputFocused.value = false
  addPostToHistory(post)
  comments.value = []
  earlierComments.value = 'end'
  commentsError.value = false
  await loadCommentSheet(post)
  return sheet
}

async function loadCommentSheet(post: Post) {
  const requestEpoch = plazaAccountEpoch
  const sheetEpoch = commentSheetEpoch
  const accountToken = currentUser.value
    ? captureAccountRequest(currentUser.value.id)
    : null
  loadingComments.value = true
  commentsError.value = false
  try {
    const rows = await fetchComments(post.id)
    if (
      requestEpoch !== plazaAccountEpoch
      || sheetEpoch !== commentSheetEpoch
      || commentingPost.value?.id !== post.id
      || (accountToken && !isAccountRequestCurrent(accountToken))
    ) return
    showNewestComments({ comments, earlierComments }, rows)
    commentsError.value = false
  } catch {
    if (
      requestEpoch === plazaAccountEpoch
      && sheetEpoch === commentSheetEpoch
      && commentingPost.value?.id === post.id
      && (!accountToken || isAccountRequestCurrent(accountToken))
    ) {
      comments.value = []
      commentsError.value = true
    }
  } finally {
    if (
      requestEpoch === plazaAccountEpoch
      && sheetEpoch === commentSheetEpoch
      && commentingPost.value?.id === post.id
      && (!accountToken || isAccountRequestCurrent(accountToken))
    ) {
      loadingComments.value = false
      // The read has settled for the sheet that is open, whoever opened it: the reply a returned
      // draft answered is looked up in what it brought. After a failed read it stays noted.
      void restoreReplyTarget()
    }
  }
}

function retryComments() {
  const post = commentingPost.value
  if (!post || loadingComments.value) return
  void loadCommentSheet(post)
}

// A read made for the sheet that is open is used only while that sheet is still open on that
// update, for the same account.
function commentSheetShown(post: Post) {
  const accountEpoch = plazaAccountEpoch
  const sheetEpoch = commentSheetEpoch
  const accountToken = currentUser.value ? captureAccountRequest(currentUser.value.id) : null
  return () => accountEpoch === plazaAccountEpoch && sheetEpoch === commentSheetEpoch
    && commentingPost.value?.id === post.id && (!accountToken || isAccountRequestCurrent(accountToken))
}

// "Show earlier replies", and the retry of a read of them that failed. Sending is not held for it.
async function loadEarlierReplies() {
  const post = commentingPost.value
  // Nothing more is read for an update whose author the reader has blocked.
  if (!post || blockedIds.value.has(post.user_id)) return
  // The reply a returned draft answered may be among them now.
  if (await loadEarlierComments({ comments, earlierComments }, post.id, commentSheetShown(post))) await restoreReplyTarget()
}

// The sheet's replies have been read: the reply a returned draft answered is looked up in them. One
// the sheet has not read back to is looked for further back (D-71 W1), and Send waits meanwhile.
// While that is not known, the reply stays noted.
async function restoreReplyTarget() {
  const returned = returnedReplyTo.value
  if (!returned || loadingComments.value || commentsError.value) return
  const post = commentingPost.value
  if (returned.sheet !== commentSheetEpoch || !post) {
    returnedReplyTo.value = null
    return
  }
  // Restricted, or closed meanwhile: the notice stands where the box would be. The reply stays noted,
  // as what is kept does, so a send once that is over still goes to it.
  if (replyRestricted.value || post.locked_at) return
  let answered: PostComment | null | undefined = comments.value.find(comment => comment.id === returned.id) ?? null
  if (!answered && earlierComments.value !== 'end') {
    // Nothing more is read for an update whose author the reader has blocked.
    if (blockedIds.value.has(post.user_id)) return
    const shown = commentSheetShown(post)
    answered = await findComment({ comments, earlierComments }, post.id, { id: returned.id }, shown)
    if (answered === undefined || !shown() || returnedReplyTo.value !== returned) return
  }
  const loaded = comments.value.find(comment => comment.id === returned.id)
  const blocked = !!answered && blockedIds.value.has(answered.user_id)
  // Read by its id but further back than the replies read so far. A list read back to the first
  // reply without it means it is gone.
  if (answered && !blocked && !loaded && earlierComments.value !== 'end') return
  returnedReplyTo.value = null
  if (blocked) {
    const title = t(hasVisibleText(commentText.value) ? 'plaza.replyTargetBlocked' : 'plaza.blockedAuthor')
    uni.showToast({ title, icon: 'none', duration: 3500 })
  } else if (loaded) replyTo.value = loaded
  // Not there to read any more. The text stays, as a reply to the update.
  else uni.showToast({ title: t('plaza.replyTargetGone'), icon: 'none', duration: 3500 })
}

// A lookup given up while the account was restricted, the update closed or its author blocked runs again once that is
// over: the reply stays noted meanwhile, and Send would stay held by it.
watch(() => replyRestricted.value || !!commentingPost.value?.locked_at
  || (!!commentingPost.value && blockedIds.value.has(commentingPost.value.user_id)), (held, wasHeld) => {
  if (wasHeld && !held && returnedReplyTo.value) void restoreReplyTarget()
})

/*
 * D-70 V4: a signed-out reader's reply, back with the account that signed in. The sheet it was
 * typed in belongs to one update. That update is looked for in the list that was just read and,
 * when it is not there, read once by its id. Nothing is sent: the box is filled and waits.
 */
async function reopenReplySheet(draft: Extract<LoginReturnAction, { kind: 'reply' }>) {
  const accountEpoch = plazaAccountEpoch
  const accountToken = currentUser.value ? captureAccountRequest(currentUser.value.id) : null
  if (!accountToken || !isAccountRequestCurrent(accountToken)) return
  // The by-id read is public; unlike the feed it does not filter this account's blocked authors.
  const moderationGate = await ensureBlockedLoaded()
  if (accountEpoch !== plazaAccountEpoch || !isAccountRequestCurrent(accountToken)) return
  let update = moderationGate.ok ? posts.value.find(post => post.id === draft.postId) ?? null : null
  let unread = !moderationGate.ok
  if (moderationGate.ok && !update) {
    try { update = await fetchPost(draft.postId) } catch { unread = true }
    if (accountEpoch !== plazaAccountEpoch || !isAccountRequestCurrent(accountToken)) return
  }
  if (!update || blockedIds.value.has(update.user_id)) {
    // Hidden or deleted since, or not readable just now. The sheet cannot open, so the reader is
    // told why and is shown what they wrote, with a way to take it along.
    const title = t(unread ? 'error.loadFailed' : 'plaza.replyDraftPostGone')
    if (!draft.text) {
      uni.showToast({ title, icon: 'none', duration: 3000 })
      return
    }
    uni.showModal({
      title,
      content: draft.text,
      confirmText: t('chat.copy'),
      cancelText: t('a11y.close'),
      success: result => { if (result.confirm) uni.setClipboardData({ data: draft.text }) },
    })
    return
  }
  // openComments closes a sheet that is already open on the same update, so that one is filled as
  // it stands. Otherwise the sheet opens with the text in its box and the reply that was being
  // answered noted for it: only that reply waits for the replies to be read.
  let sheet: number | undefined = commentSheetEpoch
  if (commentingPost.value?.id === update.id) {
    commentText.value = draft.text
    returnedReplyTo.value = draft.replyToId ? { id: draft.replyToId, sheet } : null
  } else sheet = await openComments(update, draft.text, draft.replyToId)
  // Closed, opened again or on another account meanwhile: that sheet is not this draft's.
  if (
    sheet !== commentSheetEpoch
    || accountEpoch !== plazaAccountEpoch
    || !isAccountRequestCurrent(accountToken)
    || commentingPost.value?.id !== update.id
  ) return
  // A sheet that was already open may have its replies already: they are looked through now. If
  // they are still on their way, the read looks through them when it settles (loadCommentSheet).
  void restoreReplyTarget()
}

function closeComments() {
  commentSheetEpoch += 1
  commentSubmitting.value = false
  commentingPost.value = null
  comments.value = []
  earlierComments.value = 'end'
  loadingComments.value = false
  commentsError.value = false
  commentText.value = ''
  replyTo.value = null
  replyFailed.value = false
  failedReply = null
  inputFocused.value = false
  expandedReplies.value = new Set()
}

let commentConfirmType = 'send'
// #ifdef H5
commentConfirmType = 'return'
// #endif
const commentModel = computed({
  get: () => commentText.value,
  set: (value: string) => {
    // #ifdef H5
    const native = resolveHtmlElement(commentInputEl.value)?.querySelector<HTMLTextAreaElement>('textarea')
    if (native) value = native.value
    // #endif
    commentText.value = value
  },
})
// #ifdef H5
watch(commentInputEl, (reference, _previous, onCleanup) => {
  const native = resolveHtmlElement(reference)?.querySelector<HTMLTextAreaElement>('textarea')
  if (!native) return
  // uni writes the confirm type into enterkeyhint, and no browser knows `return`: the phone's key
  // would not say Send.
  native.setAttribute('enterkeyhint', 'send')
  const syncInput = () => { commentText.value = native.value }
  native.addEventListener('input', syncInput)
  onCleanup(() => native.removeEventListener('input', syncInput))
}, { flush: 'post' })
watch(commentText, value => {
  const native = resolveHtmlElement(commentInputEl.value)?.querySelector<HTMLTextAreaElement>('textarea')
  if (!native || native.value === value) return
  native.value = value
  ;(commentInputEl.value as { $triggerInput: (detail: { value: string }) => void }).$triggerInput({ value })
}, { flush: 'sync' })
// #endif
useDomKeydown(commentInputEl, onCommentKeydown)

function onCommentKeydown(e: KeyboardEvent) {
  if (!e) return
  // Same IME guard as ChatThread.onComposerKeydown: Enter that confirms a
  // pinyin candidate fires keydown with isComposing (legacy keyCode 229) —
  // sending there would post a half-composed comment.
  if (e.isComposing || (e as any).keyCode === 229) return
  if (e.key !== 'Enter') return
  if (e.shiftKey || e.ctrlKey || e.metaKey) return
  if (typeof e.preventDefault === 'function') e.preventDefault()
  onSubmitComment()
}

async function onSubmitComment(_event?: unknown, retry?: FailedReply, pressed?: () => boolean) {
  // Send while "Didn't send" stands under this same text settles it as the line does: the thread says
  // whether that send was stored before anything goes out again.
  if (!retry && replyFailed.value && failedReply && commentText.value === failedReply.typed) return retryReply(true)
  await awaitAuthReady()
  // Send pressed while a reply waited to be retried goes on only with the box as it was at the press.
  if (pressed && !pressed()) return
  if (retry && (failedReply !== retry || !isAccountRequestCurrent(retry.token)
    || commentText.value !== retry.typed || (replyTo.value?.id || returnedReplyTo.value?.id || null) !== failedReplyTarget)) return
  if (!requireAuth({
    kind: 'reply', postId: commentingPost.value?.id ?? '', text: commentText.value, replyToId: replyTo.value?.id ?? null,
  }) || !currentUser.value) return
  if (replyRestricted.value) return
  if (!hasVisibleText(commentText.value) || !commentingPost.value) return
  if (replyOver.value > 0) return
  if (commentSubmitting.value) return
  // The sheet stays open over a profile, and the update's author can be blocked there. As on the topic page nothing goes to
  // them any more. What is typed stays, for when they are unblocked.
  if (blockedIds.value.has(commentingPost.value.user_id)) {
    uni.showToast({ title: t('plaza.blockedAuthor'), icon: 'none' })
    return
  }
  // D-70 V4: the box holds a reply that came back with a sign-in, and the reply it answered is
  // looked up once this sheet's replies have been read. They are still on their way: sent now, the
  // text would go to the update itself. If they cannot be read, it is sent as it stands.
  if (replyTargetPending.value) return
  // The reply the text answers, also one still to be looked up: a send that fails keeps it.
  const keptReplyToId = replyTo.value?.id || returnedReplyTo.value?.id || null
  // A send starts here. Whatever it carries, the returned draft no longer waits for that reply: a
  // later read of the replies must not hold the next send, nor put the reply on the next text.
  returnedReplyTo.value = null
  commentSubmitting.value = true
  replyFailed.value = false

  const me = currentUser.value
  const commentAccountToken = captureAccountRequest(me.id)
  const postId = commentingPost.value.id
  // D-75 item 2: what is sent is no longer kept; a send that fails writes it back below.
  writeKept(commentAccountToken, `reply:${postId}`, null)
  const sheetEpoch = commentSheetEpoch
  const reply = replyTo.value
  const knownIds = comments.value.map(comment => comment.id)
  const rawText = commentText.value
  const text = replyPrefix.value + rawText
  // 单层缩进语义：parent 永远指向顶层祖先。若 replyTo 是子评论，跳一级；
  // 否则就是它自己。groupCommentsByParent 渲染时也会做 walk-up 防御。
  const parentId = reply
    ? (reply.parent_comment_id ?? reply.id)
    : undefined
  const replyName = reply ? (reply.profile?.nickname ?? null) : null
  // SPEC 6.8: the reply that was answered is named too, so its author is the one told.
  const replyToId = reply?.id

  // QA7-r2 #2: optimistic — show the comment instantly. createComment awaits
  // local + AI (OpenAI) moderation + the insert (~1s), which felt as laggy as
  // chat did before its optimistic-send fix. Push a temp row now, reconcile to
  // the real row on success, or remove it + restore the draft on failure. No
  // realtime echo for comments (the list is fetched on open + pushed here), so
  // unlike chat there's no echo to dedupe.
  const tempId = `temp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
  comments.value.push({
    id: tempId,
    post_id: postId,
    user_id: me?.id ?? '',
    content: text,
    parent_comment_id: parentId ?? null,
    like_count: 0,
    created_at: new Date().toISOString(),
    profile: me ?? undefined,
    reply_to_name: replyName,
    liked_by_me: false,
  })
  commentText.value = ''
  replyTo.value = null

  try {
    const c = await createComment(postId, text, parentId, replyToId)
    if (!isAccountRequestCurrent(commentAccountToken)) return
    if (sheetEpoch !== commentSheetEpoch) return
    // fetchComments hydrates reply_to_name from DB on next refresh; mirror it
    // here from the replyTo we captured before clearing.
    c.reply_to_name = replyName
    const i = comments.value.findIndex(x => x.id === tempId)
    if (i !== -1) comments.value.splice(i, 1, c)
    else comments.value.push(c)
    uni.showToast({ title: t('plaza.commented'), icon: 'success' })
  } catch (err: any) {
    if (!isAccountRequestCurrent(commentAccountToken)) return
    // Also when the sheet was closed meanwhile, unless something newer is kept for the update by now.
    if (!readKept(commentAccountToken, `reply:${postId}`)) {
      writeKept(commentAccountToken, `reply:${postId}`, { text: rawText, replyToId: keptReplyToId })
    }
    if (sheetEpoch !== commentSheetEpoch) return
    const i = comments.value.findIndex(x => x.id === tempId)
    if (i !== -1) comments.value.splice(i, 1)
    // Closed after this sheet was opened: show the closed notice from now on.
    if (commentingPost.value?.id === postId && String(err?.message || '').includes('post_locked')) {
      commentingPost.value.locked_at = new Date().toISOString()
    }
    // Restore only an untouched composer. A newer draft/reply belongs to the
    // user and must never be replaced by a failed earlier submission.
    const restored = !commentText.value && !replyTo.value
    if (restored) {
      boxChangedBy = 'page'
      commentText.value = rawText
      replyTo.value = reply
      // The reply still to be looked up comes back with the text, and is searched at once in
      // replies that can be read by now: Send would wait for it otherwise.
      if (!reply && keptReplyToId) {
        returnedReplyTo.value = { id: keptReplyToId, sheet: sheetEpoch }
        void restoreReplyTarget()
      }
    }
    if (restored && mutationCommitState(err) === 'unknown') {
      // The request went out and no answer says what became of it: a dropped
      // connection, a 5xx, a lost response. The reply is back in the box with
      // the line that tries again. A refusal with a reason is not this, and
      // keeps its own message; so does a reply whose place a newer draft took.
      failedReply = {
        text: text.trim(), typed: rawText, token: commentAccountToken,
        replyToId: replyToId ?? null, parentId: parentId ?? null, knownIds,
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
    if (isAccountRequestCurrent(commentAccountToken) && sheetEpoch === commentSheetEpoch) commentSubmitting.value = false
  }
}

async function retryReply(sendChangedBox?: unknown) {
  // Send passes true. The account, this page, the text and the reply the box answered at that press are
  // what goes on: they are checked after each wait, and if any of them has changed nothing is sent and the
  // box stays as it is. The line's own tap passes its event.
  const sendBox = sendChangedBox === true
  if (replyRestricted.value) return
  const failed = failedReply
  const target = commentingPost.value
  if (!failed || !target || commentSubmitting.value || !isAccountRequestCurrent(failed.token)) return
  const sheetEpoch = commentSheetEpoch
  const shown = () => isAccountRequestCurrent(failed.token) && sheetEpoch === commentSheetEpoch
  const pressed = { text: commentText.value, answering: replyTo.value?.id || returnedReplyTo.value?.id || null }
  const asPressed = () => shown()
    && commentText.value === pressed.text && (replyTo.value?.id || returnedReplyTo.value?.id || null) === pressed.answering
  const listEpoch = commentListEpoch
  commentSubmitting.value = true
  let stored = false
  try {
    // The failed send may have been written after all, its answer lost on the
    // way back. The thread says which: a reply that is there is shown, and only
    // one that is not is sent again.
    // Pressed with Send, the box is emptied below only as it was at the press; the shared check gets a
    // box of its own to leave alone.
    const found = await findFailedReply(failed, target, { comments, earlierComments, commentsError, commentText: sendBox ? ref('') : commentText, replyTo,
      ownChange: () => { boxChangedBy = 'page' } }, fetchComments,
      () => shown() && listEpoch === commentListEpoch)
    if (found === null) return
    if (found) {
      failedReply = null
      replyFailed.value = false
      // That send was the reply. The box as the send left it (its text, answering the reply it was kept
      // for, or nothing, as that send went) is emptied, also when that reply has been found again since;
      // a box the reader has changed stays as it is.
      const answering = replyTo.value?.id || returnedReplyTo.value?.id || null
      if ((!sendBox || asPressed()) && commentText.value === failed.typed && (answering === failedReplyTarget || answering === failed.replyToId)) {
        boxChangedBy = 'page'
        commentText.value = ''
        replyTo.value = null
      }
      // Nothing waits for the reply it answered any more.
      returnedReplyTo.value = null
      uni.showToast({ title: t('plaza.commented'), icon: 'success' })
      stored = true
    }
  } catch {
    // The thread cannot be read either. The line stays, to be tapped again; a press of Send says so.
    if (sendBox && shown()) uni.showToast({ title: t('error.loadFailed'), icon: 'none' })
    return
  } finally {
    if (shown()) commentSubmitting.value = false
  }
  if (stored) {
    // A box the reader had changed before pressing Send goes out on its own, as it was at the press.
    if (sendBox && commentText.value && asPressed()) await onSubmitComment(undefined, undefined, asPressed)
    return
  }
  // Not written: nothing is sent again to an author who has been blocked since. The line stays, as the text does.
  if (blockedIds.value.has(target.user_id)) {
    uni.showToast({ title: t('plaza.blockedAuthor'), icon: 'none' })
    return
  }
  // Its person has been blocked since: it is not sent to them again.
  if (replyTo.value && blockedIds.value.has(replyTo.value.user_id)) {
    failedReply = null
    replyFailed.value = false
    const title = t(hasVisibleText(commentText.value) ? 'plaza.replyTargetBlocked' : 'plaza.blockedAuthor')
    uni.showToast({ title, icon: 'none', duration: 3500 })
    return
  }
  // The reply the text answers is looked up in the replies just read, so the send goes to it.
  await restoreReplyTarget()
  // Changed while the thread was read or the reply looked up: nothing is sent, the box stays as it is.
  if (sendBox && !asPressed()) return
  // Not known yet (a read of the replies still out, or an earlier page that could not be read): the
  // line stays, to be tapped again.
  if (replyTargetPending.value) {
    // Under a restriction or a closed update the notice says why; the line waits for that to end.
    if (!replyRestricted.value && !commentingPost.value?.locked_at) uni.showToast({ title: t('error.loadFailed'), icon: 'none' })
    return
  }
  // That send is known not to be there. A box that is no longer as it left it, answering another reply
  // or one that is gone (said so above), is not that send: the line closes, and the box stays for a
  // send of its own.
  if (commentText.value !== failed.typed || (replyTo.value?.id || returnedReplyTo.value?.id || null) !== failedReplyTarget) {
    if (failedReply === failed) {
      failedReply = null
      replyFailed.value = false
    }
    // Send was pressed for that box: it goes out as it was at the press.
    if (sendBox) await onSubmitComment(undefined, undefined, asPressed)
    return
  }
  await onSubmitComment(undefined, failed)
}

// Reply is an explicit action instead of overloading the avatar/body click.
// This keeps comment reading and keyboard action semantics unambiguous.
async function onCommentTap(c: PostComment) {
  await awaitAuthReady()
  // A signed-out reader signs in first. What is in the box, and the reply tapped, go with them (D-70 V4).
  if (!requireAuth({
    kind: 'reply', postId: commentingPost.value?.id ?? '', text: commentText.value, replyToId: c.id,
  }) || !currentUser.value) return
  if (replyRestricted.value || commentingPost.value?.locked_at || isPendingComment(c)) return
  replyTo.value = c
  // A reply the reader picks replaces one still to be looked up.
  returnedReplyTo.value = null
  inputFocused.value = true
}

/* 1.5s + haptic — long-press surfaces report/delete actions on plaza
   posts and comments. Same UX rationale as home/post pages: thumb
   resting during scroll used to trigger at 350ms. Tuned 3s → 2s in
   batch #2, then 2s → 1.5s in batch #3a — 2s still tested as draggy
   in user acceptance; 1.5s preserves the deliberate-intent gate while
   feeling responsive. Comment longpress moves in lockstep with post
   longpress so the feel of the plaza surface is consistent across
   whichever element a thumb lands on. */
const postLongPress = useLongPress<[any]>((post) => onPostLongPress(post), 1500)
const commentLongPress = useLongPress<[PostComment]>((c) => onCommentLongPress(c), 1500)

const postCardEls = ref<unknown[]>([])
useDomKeydown(postCardEls, event => {
  const row = visiblePosts.value.find(row => row.id === (event.currentTarget as HTMLElement).dataset.id)
  if (row) onPostCardKeydown(event, row)
})

function onPostCardKeydown(event: KeyboardEvent, post: Post) {
  if (event.currentTarget !== event.target) return
  if (event.key !== 'ContextMenu' && !(event.shiftKey && event.key === 'F10')) return
  event.preventDefault()
  event.stopPropagation()
  void onPostLongPress(post)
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
  const actionEpoch = plazaAccountEpoch
  const actionPostId = commentingPost.value?.id || ''
  const accountIsCurrent = () => actionEpoch === plazaAccountEpoch && isAccountRequestCurrent(accountToken)
  const actionIsCurrent = () => accountIsCurrent() && commentingPost.value?.id === actionPostId
  // Owner: 回复 / 删除（删除带二次确认 modal）
  // Non-owner: 回复 / 举报评论 / 举报用户 — 三选一拆开是因为举报评论内容
  // 和举报用户是不同的 moderation queue case (评论可能炒人 vs 用户多次违规)。
  // ReportTarget type 已含 'comment'（useModeration.ts:4），schema ready 不需要 migration。
  const reply = () => {
    if (replyRestricted.value) return
    replyTo.value = c
    returnedReplyTo.value = null
    inputFocused.value = true
  }
  const confirmDelete = () => uni.showModal({
    title: t('plaza.commentDeleteConfirm'),
    confirmColor: DIALOG_DANGER,
    success: async (r) => {
      if (!r.confirm || !actionIsCurrent()) return
      try {
        await deleteComment(c.id, actionPostId)
        if (!actionIsCurrent()) return
        removeShownComment({ comments, earlierComments }, c.id)
        // What else changed is the server's to say: the replies under this one are removed with
        // it, or kept as replies to the update. Read the list and the count again and show what
        // the server has. If either cannot be read, the removal above stays as shown and nothing
        // is reported.
        const reread = ++commentListEpoch
        const [rows, fresh] = await Promise.all([fetchComments(actionPostId), fetchPost(actionPostId)])
          .catch(() => [null, null] as const)
        if (!rows || !fresh || !accountIsCurrent()) return
        // The two reads are as old as their requests. A reply sent since then, or another one
        // removed, is not in them, and a reply still being sent may already be: the list is newer
        // than they are, and the removal above stays as shown.
        if (reread !== commentListEpoch || commentSubmitting.value) return
        // deleteComment took one off the list's copy of this update. The count read replaces
        // that; it is never the larger of the two. The update stays on the list when its replies
        // are closed, so its count does not wait for them to be open.
        const listed = posts.value.find(p => p.id === actionPostId)
        if (listed) listed.comment_count = fresh.comment_count
        if (!actionIsCurrent()) return
        // Only what was read again is replaced: the earlier replies the sheet has read back to stay.
        showNewestComments({ comments, earlierComments }, rows, true)
        commentsError.value = false
        // The reply a returned draft answers may be among the replies read again.
        if (returnedReplyTo.value) void restoreReplyTarget()
        // Replies under the removed one that lie further back than that read are asked for themselves.
        await rereadCommentsUnder({ comments, earlierComments }, actionPostId, c.id,
          () => actionIsCurrent() && reread === commentListEpoch && !commentSubmitting.value)
      } catch (err: any) {
        if (!actionIsCurrent()) return
        uni.showToast({ title: friendlyErrorMessage(err, lang.value as 'en' | 'zh') || t('msg.actionFailed'), icon: 'none' })
      }
    },
  })
  // A closed update takes no replies. A reply still being sent has no saved row to answer or to
  // remove, so its menu offers neither; it is always its sender's own, which leaves that menu
  // empty, and an empty menu is not opened.
  const pending = isPendingComment(c)
  const actions: Array<{ label: string; run: () => void }> = [
    ...(commentingPost.value?.locked_at || pending ? [] : [{ label: t('plaza.reply'), run: reply }]),
    ...(isMine
      ? (pending ? [] : [{ label: t('plaza.delete'), run: confirmDelete }])
      : [
        { label: t('plaza.reportComment'), run: () => promptReport('comment', c.id) },
        { label: t('plaza.reportUser'), run: () => promptReportUser(c.user_id) },
      ]),
  ]
  if (!actions.length) return
  uni.showActionSheet({
    itemList: actions.map(action => action.label),
    success: (res) => {
      if (!actionIsCurrent()) return
      actions[res.tapIndex]?.run()
    },
  })
}

function promptReportUser(userId: string) {
  promptReport('user', userId)
}

async function onPostLongPress(post: any) {
  await awaitAuthReady()
  if (!requireAuth() || !currentUser.value) return
  if (post.user_id === currentUser.value.id) return
  const accountToken = captureAccountRequest(currentUser.value.id)
  const actionEpoch = plazaAccountEpoch
  uni.showActionSheet({
    itemList: [t('report.reportPost'), t('report.reportUser')],
    success: (res) => {
      if (actionEpoch !== plazaAccountEpoch || !isAccountRequestCurrent(accountToken)) return
      if (res.tapIndex === 0) promptReport('post', post.id)
      else if (res.tapIndex === 1) promptReport('user', post.user_id)
    },
  })
}

function promptReport(targetType: 'post' | 'user' | 'item' | 'comment', targetId: string) {
  if (!currentUser.value) return
  const accountToken = captureAccountRequest(currentUser.value.id)
  const actionEpoch = plazaAccountEpoch
  const actionIsCurrent = () => actionEpoch === plazaAccountEpoch && isAccountRequestCurrent(accountToken)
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
        // SPEC 6.10: a report on a topic, an update or a reply says when it will be looked at.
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
</script>

<style lang="scss" scoped>
.page {
  height: 100vh;
  height: 100dvh;
  background: var(--canvas);
  max-width: 480px;
  margin: 0 auto;
  display: flex; flex-direction: column;
  overflow: hidden;
}

/*
 * Plaza search — refinement pattern: white input on canvas, UIUC
 * navy alpha border. Was previously parchment-on-white which blended
 * into the header chrome.
 */
.search-wrap {
  padding: 8px 16px;
  background: var(--canvas);
  border-bottom: 0.5px solid var(--border);
}
.search-bar {
  display: flex; align-items: center; gap: 8px;
  background: var(--surface-alt);
  border: 0.5px solid var(--border-hair);
  border-radius: var(--radius-md);
  padding: 9px 13px;
}
.sb-icon {
  width: 14px; height: 14px; flex-shrink: 0;
  border: 1.6px solid var(--ink-faint); border-radius: 50%;
  position: relative;
  &::after {
    content: ''; position: absolute; right: -3px; bottom: -3px;
    width: 6px; height: 1.6px; background: var(--ink-faint);
    transform: rotate(45deg); transform-origin: left center;
  }
}
.sb-input {
  flex: 1; background: transparent; border: none; outline: none;
  font-size: 13px;
  color: var(--ink);
  letter-spacing: 0.02em;
}
.sb-clear {
  width: 16px; height: 16px; flex-shrink: 0; cursor: pointer;
  background: var(--ink-faint); border-radius: 50%; position: relative;
  &::before, &::after {
    content: ''; position: absolute; inset: 0;
    margin: auto; width: 8px; height: 1.5px; background: var(--ink-inverse);
  }
  &::before { transform: rotate(45deg); }
  &::after { transform: rotate(-45deg); }
}

/*
 * Sort tabs (SPEC 6.1, 6.2): 14px text, the current one underlined in the brand
 * colour, the way direction A marks every current tab. They sit outside the
 * scroll area, so they stay put while the list scrolls.
 */
.feed-tabs {
  width: 100%;
  white-space: nowrap;
  background: var(--canvas);
  border-bottom: 1px solid var(--line-hair);
}
.ft-row {
  display: flex;
  align-items: center;
  gap: var(--space-5);
  box-sizing: border-box;
  padding: 0 var(--space-4);
}
.ft-chip {
  flex: none;
  display: inline-flex;
  align-items: center;
  height: 44px;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  &.active { box-shadow: inset 0 -2px 0 var(--brand); }
}
.ft-label {
  font-size: 14px;
  color: var(--ink-soft);
  white-space: nowrap;
  .ft-chip.active & { color: var(--ink); font-weight: 600; }
}

.feed {
  flex: 1;
  min-height: 0;
  padding-bottom: calc(70px + env(safe-area-inset-bottom, 0px));
}

.loading, .empty {
  display: flex; flex-direction: column; align-items: center;
  padding: 80px 16px; gap: 12px; color: var(--text-subtle); font-size: 14px;
}
.empty-text { font-size: 14px; color: var(--text-muted); text-align: center; }
/* SPEC 7 states. One solid button a screen is the way to start a topic, so these are outlined. */
.state-btn {
  display: inline-flex; align-items: center; min-height: 44px; padding: 0 var(--space-5);
  border-radius: var(--radius-sm); box-shadow: inset 0 0 0 1px var(--line-bold);
  font-size: 14px; color: var(--ink); background: var(--surface); cursor: pointer;
  &:active { background: var(--surface-alt); }
}
.empty.empty-more { padding: var(--space-2) var(--space-4) var(--space-5); }
.more-retry { display: flex; align-items: center; justify-content: center; min-height: 44px; padding: 0 var(--space-4); cursor: pointer; }
.more-retry-t { font-size: 14px; color: var(--ink-soft); }
.posts { padding: 8px 0 20px; }
.post-skel {
  background: var(--bg-elev-1); padding: 14px 16px;
  border-bottom: 0.5px solid var(--line-hair);
  display: flex; flex-direction: column; gap: 10px;
}
.ps-head { display: flex; align-items: center; gap: 10px; }
.ps-avatar { width: 40px; height: 40px; border-radius: 50%; flex-shrink: 0; }
.ps-meta { flex: 1; display: flex; flex-direction: column; gap: 7px; }
.ps-line { height: 11px; }
.ps-img { height: 168px; border-radius: 12px; margin-top: 2px; }

/*
 * Topic row (SPEC 6.3.2): a forum row, not a card. On phones the title and
 * excerpt sit beside the first image, and the linked item and the meta line run
 * full width below it, so reply counts line up at the right edge of every row.
 * From 1024px (H5 block below) the excerpt and the meta line share one line.
 * The whole row is the only tap target.
 */
.topic-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: var(--space-1) var(--space-3);
  padding: var(--space-3) var(--space-4);
  background: var(--surface);
  border-bottom: 1px solid var(--line-hair);
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  &:active { background: var(--surface-alt); }
}
.tr-text {
  grid-column: 1 / -1;
  min-width: 0;
  display: flex; flex-direction: column; gap: var(--space-1);
}
.has-thumb .tr-text { grid-column: 1; align-self: start; }
.tr-title, .tr-excerpt {
  display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2;
  overflow: hidden; overflow-wrap: anywhere;
}
.tr-title { font-size: var(--t-h3); line-height: var(--lh-h3); font-weight: 600; color: var(--ink); }
.tr-excerpt { font-size: 14px; line-height: var(--lh-caption); color: var(--ink-soft); }
.tr-thumb {
  grid-column: 2; grid-row: 1; align-self: start;
  position: relative; width: 72px; height: 72px;
  border-radius: var(--radius-sm); overflow: hidden; background: var(--surface-alt);
}
.tr-thumb-img { display: block; width: 100%; height: 100%; }
.tr-linked {
  grid-column: 1 / -1;
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
.tr-linked, .tr-meta-item { font-size: var(--t-caption); line-height: var(--lh-caption); color: var(--ink-quiet); }
.tr-meta {
  grid-column: 1;
  min-width: 0; min-height: var(--space-5);
  display: flex; align-items: center; gap: var(--space-1);
}
/* On the item itself: uni-h5's own text rule would beat an inherited nowrap. */
.tr-meta-item { flex: none; white-space: nowrap; }
/* A long nickname gives way first, so the time stays readable. */
.tr-author { flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.tr-tag {
  flex: none; padding: 0 var(--space-2); border-radius: var(--radius-xs);
  font-size: var(--t-meta); line-height: var(--space-5); font-weight: 500; white-space: nowrap;
  color: var(--ink); background: var(--surface-alt); box-shadow: inset 0 0 0 1px var(--line-bold);
}
.tr-tag-ask { color: var(--warning-text); background: var(--warning-soft); box-shadow: none; }
.tr-replies { grid-column: 2; justify-self: end; }
.tr-count {
  font-size: var(--t-body); line-height: var(--space-5); font-weight: 500;
  color: var(--ink-soft); font-variant-numeric: tabular-nums;
}
.tr-thumb-more {
  position: absolute; right: var(--space-1); bottom: var(--space-1);
  padding: 0 var(--space-1); border-radius: var(--radius-xs);
  font-size: var(--t-meta); line-height: var(--lh-meta); font-weight: 500;
  color: var(--ink-soft); background: var(--surface); font-variant-numeric: tabular-nums;
}

.post-card {
  background: var(--bg-elev-1); padding: 14px 16px;
  border-bottom: 0.5px solid var(--line-hair);
}
.post-tappable {
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  position: relative;          /* anchors .pinned-collapse-btn */
  &:active { opacity: 0.7; }
}

/* Expanded-pinned variant: body is read-only — no nav, no press feedback,
   so users don't get a "tap landed somewhere" cue when nothing should
   happen. Only the dedicated collapse chevron triggers an action. */
.post-tappable.pinned-expanded {
  cursor: default;
  &:active { opacity: 1; }
}

/* Collapse affordance, top-right of the expanded pinned card.
   38px tap target is comfortable for thumb-reach without overlapping
   the post-header avatar (which sits on the left). The chevron is
   built from CSS borders to match every other arrow icon in this
   file (no font-icon dependency). */
.pinned-collapse-btn {
  position: absolute;
  top: -2px;
  right: -2px;
  width: 38px;
  height: 38px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  z-index: 2;
  -webkit-tap-highlight-color: transparent;
  &:active { background: var(--bg-subtle); opacity: 1; }
}
.pcb-chev {
  width: 9px; height: 9px;
  border-top: 1.8px solid var(--text-secondary);
  border-left: 1.8px solid var(--text-secondary);
  transform: rotate(45deg);
  /* Optical centering — the rotated square sits visually low without
     this nudge. 2px down + 0px right brings the chevron to center. */
  margin-top: 4px;
}

/* Pinned-collapsed compact surface — single-line summary that expands
   on tap. Sized to ~88rpx so it doesn't eat scroll real-estate the way
   a fully-rendered pinned post used to. */
.pinned-collapsed {
  display: flex; align-items: center; gap: 12px;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  padding: 4px 0;
  &:active { opacity: 0.7; }
}
.pc-body {
  flex: 1 1 auto; min-width: 0;
  display: flex; flex-direction: column; gap: 2px;
}
.pc-title {
  font-size: 14px; font-weight: 600;
  color: var(--text-primary);
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
.pc-meta {
  font-size: 12px; color: var(--text-muted);
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
.post-header { display: flex; align-items: flex-start; gap: 10px; margin-bottom: 10px; }
.pa-avatar {
  width: 36px; height: 36px; border-radius: 50%;
  background: var(--bg-subtle); flex-shrink: 0;
}
.pa-info { flex: 1; min-width: 0; }
.pa-name-row { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.pa-name { font-size: 14px; font-weight: 600; color: var(--text-primary); }
.pa-time { font-size: 11px; color: var(--text-subtle); margin-top: 2px; display: block; }
.post-more {
  display: flex; gap: 3px; padding: 6px; cursor: pointer;
  &:active { opacity: 0.5; }
}
.pm-dot { width: 3px; height: 3px; border-radius: 50%; background: var(--text-faint); }

/* official + illini badges → components/UBadge.vue (variants official/illini). */
/* Pinned uses amber warning per design spec — differentiates from
 * official (brand terracotta) and verified (campus blue). Three
 * semantic badge colors, three distinct roles, so users can scan
 * a feed of mixed posts and know "what kind of thing" each is at
 * a glance. */
.badge-pinned {
  background: var(--warning-soft); color: var(--warning-text);
  padding: 1px 6px; border-radius: 4px;
  .badge-pinned-label { font-size: 10px; font-weight: 600; color: var(--warning-text); letter-spacing: 0.02em; }
}

.post-content-wrap { display: flex; flex-direction: column; align-items: flex-start; }
.pc-translate-failed { display: block; margin-top: 6px; font-size: 13px; line-height: 1.45; color: var(--text-secondary); }
.post-content {
  font-size: 15px; color: var(--text-primary); line-height: 1.5;
  white-space: pre-wrap; word-break: break-word; display: block;
}
.pc-translate {
  min-width: 80px; min-height: 44px; border-radius: 12px;
  background: var(--bg-subtle); padding: 0 12px; margin-top: 8px;
  display: flex; align-items: center; justify-content: center;
  cursor: pointer; -webkit-tap-highlight-color: transparent;
  .pc-translate-label { font-size: 12px; color: var(--text-secondary); font-weight: 600; }
  &:active { background: var(--bg-inset); }
  &.loading { opacity: 0.7; pointer-events: none; }
}

.post-images {
  display: grid; gap: 4px; margin-top: 10px;
}
.post-images.pi-n1 {
  display: block;
  .post-image {
    width: auto;
    height: auto;
    max-width: 100%;
    max-height: 520px;
    aspect-ratio: auto;
    object-fit: contain;
    border-radius: 10px;
    background: var(--bg-subtle);
  }
}
.post-images.pi-n2 { grid-template-columns: 1fr 1fr; }
.post-images.pi-n3 { grid-template-columns: 1fr 1fr 1fr; }
.post-images.pi-n4 { grid-template-columns: 1fr 1fr; }
/*
 * Uniform tile for every multi-image grid. `cover` is correct HERE and only
 * here: the tile is one cell of a fixed grid, so `contain` cannot avoid
 * cropping — it just moves the loss from the photo to a dead letterbox band,
 * and the band is what made rows look broken. Tapping opens the full-size
 * preview, so nothing is unreachable. The single-image branch (.pi-n1) still
 * uses `contain` with the real aspect ratio.
 */
.post-images.pi-n2 .post-image,
.post-images.pi-n3 .post-image,
.post-images.pi-n4 .post-image {
  aspect-ratio: 1 / 1;
  object-fit: cover;
}
/*
 * Default grid tile: aspect-ratio and object-fit are overridden by the
 * per-image inline style produced by postImgStyleFor() once the first
 * image in the post reports its natural dimensions. 4/5 portrait is the
 * visual fallback (most phone photos) — critically we use `contain`, not
 * `cover`, so side pixels are never discarded. A soft background fills
 * any letterbox bands so the grid still reads as solid.
 */
.post-image {
  width: 100%;
  aspect-ratio: 4 / 5;
  border-radius: 8px;
  background: var(--bg-subtle);
  object-fit: contain;
  cursor: pointer;
  display: block;
}

.post-actions {
  display: flex; gap: 24px; margin-top: 12px;
  padding-top: 10px; border-top: 0.5px solid var(--line-hair);
}
.pa-btn {
  display: flex; align-items: center; gap: 6px; cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  &:active { opacity: 0.6; }
}
.heart-img {
  width: 20px; height: 20px; transition: transform 0.15s;
  &:active { transform: scale(1.2); }
}
.pa-num { font-size: 12px; color: var(--text-muted); font-weight: 500; &.active { color: var(--accent-danger); } }

.end-tip { text-align: center; padding: 24px; font-size: 12px; color: var(--text-subtle); }

.composer-fullpage {
  position: fixed; inset: 0; z-index: 1100;
  background: var(--bg-elev-1);
  display: flex; flex-direction: column;
  max-width: 480px; margin: 0 auto;
  padding-top: env(safe-area-inset-top, 0);
  padding-bottom: env(safe-area-inset-bottom, 0);
  box-sizing: border-box;
  animation: composer-enter 160ms ease-out;
}
@keyframes composer-enter {
  from { opacity: 0; transform: translateY(8px); }
  to { opacity: 1; transform: translateY(0); }
}
.comp-body {
  flex: 1; min-height: 0; overflow-y: auto;
}
.composer-notice {
  display: flex; gap: 12px; padding: 12px 16px;
  font-size: 13px; line-height: 1.5; color: var(--text-secondary);
}
.composer-clear { flex-shrink: 0; color: var(--accent-action); cursor: pointer; }
.comp-header {
  flex-shrink: 0;
  display: flex; align-items: center; justify-content: space-between;
  padding: 14px 16px; border-bottom: 0.5px solid var(--line-hair);
}
.comp-cancel { font-size: 15px; color: var(--text-muted); cursor: pointer; }
.comp-title { font-size: 16px; font-weight: 700; color: var(--text-primary); }
.comp-submit {
  font-size: 15px; font-weight: 600; color: var(--accent-action); cursor: pointer;
  &.disabled { opacity: 0.3; pointer-events: none; }
}
.comp-textarea {
  width: 100%; padding: 16px; min-height: 200px;
  font-size: 16px; color: var(--text-primary); line-height: 1.5;
  box-sizing: border-box; background: transparent; border: none;
  /* Override uni's default `uni-textarea { word-break: break-all }`. */
  word-break: normal; overflow-wrap: break-word;
}
.comp-images {
  display: flex; gap: 8px; padding: 4px 16px 8px;
  flex-wrap: wrap;
}
.ci-wrap {
  position: relative; width: 72px; height: 72px;
  border-radius: 8px; overflow: hidden;
}
.ci-img { width: 100%; height: 100%; background: var(--bg-subtle); }
.ci-remove {
  position: absolute; top: 3px; right: 3px;
  width: 20px; height: 20px; border-radius: 50%;
  background: rgba(31,29,27,0.6);
  display: flex; align-items: center; justify-content: center; cursor: pointer;
  &:active { opacity: 0.7; }
}
.ci-x {
  width: 10px; height: 10px; position: relative;
  &::before, &::after {
    content: ''; position: absolute; top: 50%; left: 0;
    width: 10px; height: 1.5px; background: var(--bg-elev-1);
  }
  &::before { transform: rotate(45deg); }
  &::after { transform: rotate(-45deg); }
}
.comp-footer {
  display: flex; align-items: center; justify-content: space-between;
  padding: 8px 16px;
  border-top: 0.5px solid var(--line-hair);
}
.comp-tools { display: flex; gap: 8px; flex-wrap: wrap; }
.comp-footer { gap: 8px; flex-wrap: wrap; }
.comp-count { margin-left: auto; }
.composer-backdrop { position: fixed; inset: 0; background: rgba(0,0,0,.38); z-index: 1099; }
.comp-add-img {
  min-height: 36px; padding: 0 10px; gap: 6px; border-radius: 8px;
  background: var(--bg-subtle); display: flex; align-items: center; justify-content: center;
  cursor: pointer;
  &:active { background: var(--bg-inset); }
}
.cai-ico {
  width: 18px; height: 14px; border: 1.8px solid var(--text-secondary);
  border-radius: 2px; position: relative;
  &::before {
    content: ''; position: absolute; top: 2px; left: 3px;
    width: 4px; height: 4px; border-radius: 50%; border: 1.4px solid var(--text-secondary);
  }
}
.comp-count { font-size: 12px; color: var(--text-subtle); }

.comp-attach-btn {
  min-height: 36px; box-sizing: border-box;
  display: flex; align-items: center; gap: 6px;
  padding: 6px 10px; border-radius: 8px;
  background: var(--bg-subtle); cursor: pointer;
  &:active { background: var(--bg-inset); }
  &.disabled {
    opacity: 0.4;
    cursor: not-allowed;
    &:active { background: var(--bg-subtle); }
  }
}
.cab-label { font-size: 12px; color: var(--text-secondary); font-weight: 500; }

.comp-dock {
  display: flex; flex-direction: column; gap: 8px;
  padding: 0 16px 8px;
}
.comp-attached {
  display: flex; align-items: center; gap: 10px;
  padding: 8px; border: 1px solid var(--border); border-radius: 10px;
  background: var(--bg-subtle);
}
.ca-img { width: 48px; height: 48px; border-radius: 8px; flex-shrink: 0; }
.ca-body { flex: 1; display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.ca-title { font-size: 13px; font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ca-price { font-size: 13px; color: var(--ink); font-weight: 600; font-variant-numeric: tabular-nums; }
.ca-remove {
  width: 22px; height: 22px; border-radius: 50%;
  background: var(--ink-soft); display: flex; align-items: center; justify-content: center;
  flex-shrink: 0;
  cursor: pointer;
  &:active { opacity: 0.7; }
}

/*
 * Aligns with the post body, not the avatar. The old `0 14px 0 54px` indented
 * this card past the avatar column, but the text and the image grid above it
 * are NOT indented — they start at the card's own 16px padding — so the item
 * card sat alone, pushed 54px in on the left and 14px short on the right.
 * Zero side margin puts it in the same column as everything above it, which
 * is what the post-detail copy at pages/post/index.vue already does.
 */
.attached-item-card {
  margin: 10px 0 0 0;
  display: flex; align-items: center; gap: 10px;
  padding: 8px; border: 1px solid var(--border); border-radius: 10px;
  background: var(--bg-subtle);
  cursor: pointer;
  &:active { background: var(--bg-inset); }
}
.aic-img { width: 52px; height: 52px; border-radius: 8px; flex-shrink: 0; }
.aic-body { flex: 1; display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.aic-title { font-size: 13px; font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.aic-price { font-size: 14px; color: var(--ink); font-weight: 600; font-variant-numeric: tabular-nums; }
.aic-sold { font-size: 11px; color: var(--text-muted); }

/* Attach-item picker opens ON TOP of the compose-fullpage (z-index 1100).
   Its mask + sheet must sit above 1100 so users see it without closing
   the composer first. Bumped to 1200 range.

   The mask used to carry `.sheet-mask` as well, but that class is declared only
   inside detail/ and saved-searches/ <style scoped>, so here it resolved to
   nothing: the element was position:static (which makes a z-index inert),
   transparent, and 390x0. Measured with the picker open — elementFromPoint at
   the top of the screen returned the composer's textarea, and tapping outside
   the sheet did not close it, because the mask's @click never got the tap. The
   sheet is aria-modal="true", so assistive tech was told the page behind it was
   inert while it was fully reachable. The borrowed class name is gone and the
   properties live here, the way every other page owns its own mask. */
.sheet-mask-over-composer {
  position: fixed; inset: 0; background: rgba(0, 0, 0, 0.4); z-index: 1200;
}
.attach-sheet {
  position: fixed; left: 0; right: 0; bottom: 0; z-index: 1201;
  max-height: 70vh; background: var(--bg-elev-1); border-radius: 20px 20px 0 0;
  max-height: min(70vh, max(0px, calc(var(--sheet-visible-height, 100vh) - 16px)));
  transform: translateY(100%); transition: transform var(--dur-3) var(--ease-warm);
  display: flex; flex-direction: column;
  padding-bottom: env(safe-area-inset-bottom);
  &.open { transform: none; }
}
.as-header {
  display: flex; align-items: center; justify-content: space-between;
  padding: 14px 16px; border-bottom: 0.5px solid var(--line-hair);
}
.as-title { font-size: 15px; font-weight: 600; }
/* N13 — Picker close button visibility in light mode.
   Was background: var(--bg-subtle) which sits ~same lightness as
   .as-header (sheet's own bg-elev-1 paper), so the round button
   silhouette dissolved into the header. Switching to var(--ink-soft)
   gives the round container a clear walnut/dark-warm fill that reads
   unambiguously as "tap target" against the cream sheet header.
   Size (28×28) and flex layout untouched — matches detail/index.vue's
   .rs-close pattern (Eric's reference). */
.as-close {
  width: 28px; height: 28px; border-radius: 50%; background: var(--ink-soft);
  display: flex; align-items: center; justify-content: center;
}
/* uni-scroll-view is width: 100%; its side padding must stay inside that width. The sheet grows with
   its rows; at its upper limit (the sheet's, less the 56.5px title bar and the safe area) the list
   scrolls: uni's inner scroller inherits this max-height. The space above and below the rows is on
   .as-list-body, so that scroller does not reach past the list. */
.as-list {
  flex: 1; padding: 0 16px; box-sizing: border-box;
  max-height: calc(min(70vh, max(0px, calc(var(--sheet-visible-height, 100vh) - 16px))) - 56.5px - env(safe-area-inset-bottom));
}
.as-list-body { padding: 8px 0 16px; }
.as-empty { text-align: center; color: var(--text-muted); padding: 32px 0; font-size: 13px; }
.as-item {
  display: flex; align-items: center; gap: 12px;
  padding: 10px 0; border-bottom: 0.5px solid var(--line-hair);
  cursor: pointer;
  &:active { background: var(--bg-subtle); }
}
.as-img { width: 56px; height: 56px; border-radius: 8px; flex-shrink: 0; }
.as-body { flex: 1; display: flex; flex-direction: column; gap: 4px; min-width: 0; }
.as-title-text { font-size: 14px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.as-price { font-size: 13px; color: var(--ink); font-weight: 600; font-variant-numeric: tabular-nums; }

.cs-item {
  display: flex; gap: 10px; padding: 12px 16px;
  border-bottom: 0.5px solid var(--line-hair);
}
.cs-avatar { width: 32px; height: 32px; border-radius: 50%; background: var(--bg-subtle); flex-shrink: 0; }
.cs-body { flex: 1; min-width: 0; }
.cs-top { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; }
.cs-name { font-size: 13px; font-weight: 600; color: var(--text-primary); }
.cs-time { font-size: 11px; color: var(--text-subtle); }
.cs-content { font-size: 14px; color: var(--text-primary); line-height: 1.45; margin-top: 2px; display: block; word-break: break-word; }
.cs-folded { font-size: 13px; color: var(--text-subtle); }
.cs-actions {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 4px;
  min-height: var(--space-6);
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

/* A bounded scroll list between the pinned header and reply controls.
   H5 uses VisualViewport bounds; mini programs retain their native lift. */
.comment-mask {
  position: fixed; inset: 0; background: rgba(0, 0, 0, 0.4); z-index: 1100;
}
.comment-sheet {
  position: fixed; left: 0; right: 0; bottom: 0; z-index: 1101;
  max-width: 560px; margin: 0 auto;
  /* DEFINITE height (not just max-height): the uni <scroll-view> below carries
     height:100% (uni's own rule), which only resolves against a parent with a
     definite height. With max-height alone the list couldn't bound itself, so
     it grew to full content height and the reply composer overlapped the last
     comment (and ate its taps). The visible-height bound also handles a
     keyboard which only resizes the visual viewport. Mirrors the reconsent
     page, whose scroll-view scrolls correctly under a definite-height ancestor.
     overflow:hidden clips to the rounded top + backstops the flex bound. */
  height: 75vh; height: 75dvh; box-sizing: border-box; background: var(--bg-elev-1);
  height: min(75dvh, max(0px, calc(var(--sheet-visible-height, 100dvh) - 16px)));
  border-radius: 20px 20px 0 0;
  display: flex; flex-direction: column;
  transition: transform 0.25s ease-out; will-change: transform;
  padding-bottom: env(safe-area-inset-bottom);
  box-shadow: 0 -4px 24px rgba(0, 0, 0, 0.12);
  overflow: hidden;
}
.cmt-header {
  display: flex; align-items: center; justify-content: space-between;
  padding: 14px 16px; border-bottom: 0.5px solid var(--line-hair);
  flex-shrink: 0;
}
.cmt-htitle { font-size: 15px; font-weight: 600; color: var(--text-primary); }
.cmt-scroll { flex: 1; min-height: 0; }
.cmt-end { text-align: center; color: var(--text-subtle); font-size: 12px; padding: 16px 0 18px; }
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
.ci-loading,
.ci-empty {
  padding: 24px 16px;
  text-align: center;
  color: var(--text-subtle);
  font-size: 13px;
}
.ci-error { display: flex; flex-direction: column; align-items: center; gap: 10px; }
.ci-retry {
  min-height: 44px; padding: 0 18px; border-radius: 8px;
  display: inline-flex; align-items: center; justify-content: center;
  background: var(--accent-action); color: var(--ink-inverse); font-weight: 650;
}

.ci-reply-bar {
  display: flex; align-items: center; justify-content: space-between;
  padding: 6px 16px;
  background: var(--bg-subtle);
  border-top: 0.5px solid var(--line-hair);
}
.ci-reply-label { font-size: 12px; color: var(--accent-action); font-weight: 500; flex: 1; }
.ci-reply-x {
  width: 20px; height: 20px; border-radius: 50%;
  display: flex; align-items: center; justify-content: center; cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  &:active { background: var(--brand-ghost); }
}
.ci-rx {
  width: 10px; height: 10px; position: relative;
  &::before, &::after {
    content: ''; position: absolute; top: 50%; left: 0;
    width: 10px; height: 1.5px; background: var(--accent-action);
  }
  &::before { transform: rotate(45deg); }
  &::after { transform: rotate(-45deg); }
}

.ci-input-bar {
  /* flex-end: send button stays anchored to the bottom row while the
     textarea grows (WeChat-style). */
  display: flex; gap: 8px; align-items: flex-end;
  padding: 8px 16px;
  background: var(--bg-elev-1);
  border-top: 0.5px solid var(--line-hair);
}
.reply-restricted {
  min-height: 44px; box-sizing: border-box; align-items: center;
  font-size: 14px; line-height: 20px; color: var(--ink-soft);
}
/* The count under the box; with the line for a failed send under it, that line keeps the bottom padding. */
.reply-count { padding: 0 16px 8px; background: var(--bg-elev-1); }
.reply-count.has-note { padding-bottom: 4px; }
.reply-count-t { font-size: var(--t-caption); line-height: var(--lh-caption); color: var(--text-muted); }
.reply-count.over .reply-count-t { color: var(--danger); }
/* The line under the box for a reply that did not go out; the sheet keeps the bottom inset. */
.reply-failed { padding: 0 16px 8px; background: var(--bg-elev-1); cursor: pointer; }
.reply-failed-t { font-size: var(--t-caption); line-height: var(--lh-caption); color: var(--danger); }
.ci-input {
  flex: 1; min-height: 36px;
  /* Grow up to 4 lines (20px × 4 + 16px padding) then scroll internally.
     word-break override: uni ships `uni-textarea { word-break: break-all }`
     which splits English words mid-word; inner textarea inherits. */
  max-height: 96px; overflow-y: auto;
  background: var(--bg-subtle); border-radius: 18px; box-sizing: border-box;
  padding: 8px 14px; line-height: 20px; font-size: 14px; color: var(--text-primary);
  word-break: normal; overflow-wrap: break-word;
}
.ci-send {
  padding: 0 14px; height: 36px; border-radius: 18px;
  background: var(--accent-primary); color: var(--ink-inverse);
  display: flex; align-items: center;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  .ci-send-label { font-size: 13px; color: var(--ink-inverse); font-weight: 600; }
  &.disabled { opacity: 0.3; pointer-events: none; }
  &:active { opacity: 0.8; }
}


/* N13 — X stroke for the picker close button.
   Mirrored from pages/detail/index.vue (.cs-x at L1134-1142) so the
   <view class="cs-x"/> inside .as-close has a definition under plaza's
   scoped <style>. Without this, the X stays unstyled (0×0 inline) and
   only the round container is visible — which was half of the N13 bug
   (the other half being the container's own bg blending with header).

   ONE deliberate deviation from verbatim mirror: stroke color is
   var(--ink-inverse) here, NOT var(--text-secondary) like detail.
   Reason: detail's .rs-close uses bg=--bg-subtle (light) + stroke=
   --text-secondary (dark) — high contrast pair. Plaza's new .as-close
   uses bg=--ink-soft (#57524B in :root, rgba(240,232,214,0.72) in
   data-theme="dark") which collides exactly with --text-secondary
   (same hex/alias in both themes — verified against App.vue token map).
   --ink-inverse inverts cleanly: cream stroke on dark button (light
   mode) or dark stroke on cream button (dark mode), giving a visible
   X regardless of theme. Eric's "verbatim mirror" instruction in the
   N13 spec assumed token values that don't actually hold under the
   spec's own bg=--ink-soft change; this 1-property deviation preserves
   the N13 fix goal (X visibility) while keeping the laps-rotation
   structure verbatim. */
.cs-x {
  width: 12px; height: 12px; position: relative;
  &::before, &::after {
    content: ''; position: absolute; top: 50%; left: 0; right: 0;
    height: 1.5px; background: var(--ink-inverse); border-radius: 1px;
  }
  &::before { transform: rotate(45deg); }
  &::after { transform: rotate(-45deg); }
}

/* H5 keeps this dock inside the resized composer; mini programs lift it
   using their native keyboard event. Keep its flex slot and fill opaque. */
.comp-bottom-stack {
  flex-shrink: 0;
  background: var(--bg-elev-1);
  transition: transform 0.25s ease-out;
  will-change: transform;
}

/* #ifdef H5 */
/* uni's auto-height wrapper otherwise exposes only a 24px editing target
   inside a large empty panel. Keep a real clickable writing area while still
   allowing long drafts to grow and scroll with their attached images. */
.comp-textarea { min-height: 232px; }
.comp-textarea :deep(.uni-textarea-wrapper) { min-height: 200px; }
@media (min-width: 768px) {
  /* Drop the base 480px centering — the sidebar rail (.has-sidebar in
     App.vue) already reserves the left column via padding-left, so
     centering the whole .page fights the rail. */
  /* Keep the page viewport-locked on desktop so only the .feed scroll-view
     scrolls — chrome (toolbar + tabs) stays pinned, matching the home feed.
     (#8: this block used to opt out with height:auto/overflow:visible, which
     let the whole document scroll.) */
  .page { padding-bottom: 0; height: 100dvh; overflow: hidden; max-width: none; margin: 0; }
  /* Center the whole single column — search, tabs and feed share one
     640px reading width so the toolbar aligns with the posts. */
  .search-wrap, .feed-tabs, .board-filters, .feed { max-width: 640px; margin-left: auto; margin-right: auto; }
  .feed { padding-bottom: 0; }
  /* SPEC 6.3.2: on desktop the list sits in one surface container. */
  .posts {
    margin: var(--space-2) 0 var(--space-5); padding: 0;
    border: 1px solid var(--line-soft); border-radius: var(--radius-sm);
    background: var(--surface); overflow: hidden;
  }
  .topic-row:last-child, .post-card:last-child { border-bottom: 0; }
}
@media (min-width: 1024px) {
  /* SPEC 6.3.2 desktop: a one-line title; the excerpt, the meta line (240px)
     and the reply count share the second line; the first image is centred at
     the right. display: contents lets the title and excerpt join this grid. */
  /* The meta column is 240px so rows line up; a longer line (pinned, official)
     widens its own row's column, up to 60%, before the author is cut. */
  .topic-row { grid-template-columns: minmax(0, 1fr) fit-content(60%) auto; align-content: center; row-gap: 0; }
  .tr-meta { min-width: 240px; }
  .tr-text { display: contents; }
  .tr-title, .tr-excerpt { -webkit-line-clamp: 1; }
  .tr-title { grid-column: 1 / -1; grid-row: 1; }
  .tr-excerpt { grid-column: 1; grid-row: 2; }
  .tr-meta { grid-column: 2; grid-row: 2; }
  .tr-replies { grid-column: 3; grid-row: 2; }
  .tr-linked { grid-column: 1 / -1; grid-row: 3; }
  .topic-row.has-thumb {
    position: relative;
    min-height: calc(72px + 2 * var(--space-3));
    padding-right: calc(var(--space-4) + 72px + var(--space-3));
  }
  .has-thumb .tr-thumb {
    position: absolute; grid-column: auto; grid-row: auto;
    top: 50%; right: var(--space-4); transform: translateY(-50%);
  }
}
/* The row is full-bleed, so draw the focus ring inside it. */
.topic-row:focus-visible { outline-offset: -2px; }
/* #endif */
/* #ifdef H5 */
@media (min-width: 768px) {
  .composer-fullpage {
    top: auto !important; left: 24px; right: 24px;
    bottom: calc(var(--composer-bottom-inset, 0px) + max(24px, (var(--composer-visible-height, 100dvh) - 680px) / 2)) !important;
    width: calc(100% - 48px); max-width: 800px;
    height: min(680px, calc(var(--composer-visible-height, 100dvh) - 48px)) !important;
    margin: 0 auto; border-radius: 20px; overflow: hidden;
    box-shadow: 0 24px 80px rgba(0,0,0,.25);
  }
  .comp-header { padding: 18px 24px; }
  .comp-textarea { padding: 24px; min-height: 248px; }
  .comp-images { padding-left: 24px; padding-right: 24px; }
  .comp-footer { padding: 14px 24px; }
}
/* #endif */
.board-filters { flex-shrink: 0; width: 100%; height: 52px; }
.board-row { display: flex; gap: 8px; padding: 8px 16px; width: max-content; }
.board-chip { flex-shrink: 0; padding: 8px 12px; border-radius: 16px; background: var(--bg-subtle); color: var(--text-muted); font-size: 13px; cursor: pointer; }
.board-chip.active { color: var(--accent-action); background: var(--bg-elev-1); box-shadow: inset 0 0 0 1px var(--accent-action); }
.board-chip:focus-visible { outline: 2px solid var(--accent-action); outline-offset: 2px; }
.composer-mode { display: flex; gap: 8px; padding: 12px 16px 4px; }
.composer-topic { padding: 12px 16px 0; }
.topic-title-input { width: 100%; height: 44px; font-size: 18px; font-weight: 600; color: var(--text-primary); border-bottom: 1px solid var(--line-hair); }
.topic-board-label { display: block; color: var(--text-muted); font-size: 12px; margin: 12px 0 8px; }
.topic-board-options { display: flex; gap: 8px; flex-wrap: wrap; }
.composer-topic .topic-title-input { margin-top: 12px; }
.field-error { display: block; margin-top: 6px; font-size: 13px; color: var(--danger); }
.comp-body-error { padding: 0 16px; }
.title-left { display: block; margin-top: 6px; font-size: 12px; color: var(--text-secondary); }

.home-scroll { flex: 1; min-height: 0; }
/* Board page head (SPEC 6.1): the page name, what belongs here, and a way to start a topic here. */
.board-head {
  flex: none; display: flex; align-items: flex-start; gap: var(--space-3); box-sizing: border-box; width: 100%;
  padding: var(--space-4) var(--space-4) var(--space-3); background: var(--surface);
}
.bh-text { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: var(--space-1); }
.bh-name { font-family: var(--font-serif); font-size: var(--t-h2); line-height: var(--lh-h2); font-weight: 600; color: var(--ink); }
.bh-scope { font-size: var(--t-caption); line-height: var(--lh-caption); color: var(--ink-soft); }
.bh-events { align-self: flex-start; min-height: var(--space-7); font-size: var(--t-caption); line-height: var(--space-7); color: var(--ink-soft); cursor: pointer; }
.bh-side { flex: none; display: flex; flex-direction: column; align-items: flex-end; gap: var(--space-1); }
/* #ifdef H5 */
.board-head .bh-language { padding: 0; }
.bh-language :deep(.u-btn) { padding: 0 var(--space-3); background: transparent; }
@media (min-width: 768px) {
  .board-head .bh-language { display: none; }
}
/* #endif */
.bh-compose {
  flex: none; padding: 0 var(--space-3); border-radius: var(--radius-sm);
  font-size: 14px; line-height: var(--space-7); color: var(--ink); white-space: nowrap;
  box-shadow: inset 0 0 0 1px var(--line-bold); cursor: pointer;
}
.board-fill { padding: var(--space-3) var(--space-4); background: var(--surface); cursor: pointer; }
.board-fill-t { font-size: var(--t-caption); line-height: var(--lh-caption); color: var(--ink-quiet); }
.empty .board-fill { padding: 0; background: transparent; text-align: center; }
/* 52px round, 16px above the 62px tab bar (SPEC 5.3 ⑩). */
.community-fab {
  position: fixed; right: var(--space-4); z-index: 30;
  bottom: calc(62px + var(--space-4) + env(safe-area-inset-bottom, 0px));
  width: 52px; height: 52px; border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
  background: var(--brand); box-shadow: var(--shadow-pop); cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  &:active { background: var(--brand-deep); }
}
/* #ifdef H5 */
@media (min-width: 768px) {
  /* No tab bar from here up. */
  .community-fab { right: var(--space-6); bottom: var(--space-6); }
  /* The same 640px column as the tabs and the list. */
  .board-head { max-width: 640px; margin-left: auto; margin-right: auto; }
}
@media (min-width: 1024px) {
  /* SPEC 4.3: the community page has its own 56px header and no left rail;
     that header holds the search field. */
  .page.has-sidebar { padding-left: 0; }
  .page :deep(.app-sidebar) { display: none; }
  .search-wrap { display: none; }
  /* SPEC 6.1: board pages and all discussions keep the home's columns, 876px of list beside the 300px sidebar. */
  .feed-tabs, .board-filters, .board-head {
    box-sizing: border-box; width: min(1200px, calc(100% - var(--space-8))); max-width: none;
    margin-left: auto; margin-right: auto;
  }
  .feed-tabs, .board-filters { padding-right: calc(300px + var(--space-6)); }
  /* The head is a card as wide as the list under it. */
  .board-head {
    margin-top: var(--space-4); border: 1px solid var(--line-soft); border-radius: var(--radius-sm);
    width: calc(min(1200px, 100% - var(--space-8)) - 300px - var(--space-6));
    margin-right: calc((100% - min(1200px, 100% - var(--space-8))) / 2 + 300px + var(--space-6));
  }
  .feed { max-width: none; }
  .feed-cols {
    display: grid; grid-template-columns: minmax(0, 1fr) 300px; column-gap: var(--space-6); align-items: start;
    width: min(1200px, calc(100% - var(--space-8))); margin: 0 auto;
  }
  .feed-side { margin-top: var(--space-2); }
}
/* #endif */
</style>
