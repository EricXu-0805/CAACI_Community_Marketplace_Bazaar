<template>
  <view class="admin" :class="mpThemeClass" :style="mpChrome" @keydown="onAdminKeyboardAction">
    <view class="admin-header">
      <text class="admin-title" role="heading" aria-level="1">{{ t('admin.title') }}</text>
      <view v-if="unlocked && currentAdmin" class="admin-whoami">
        <text class="admin-whoami-label">{{ currentAdmin.label }}</text>
        <text v-if="currentAdmin.detail" class="admin-whoami-detail">{{ currentAdmin.detail }}</text>
      </view>
      <view v-if="unlocked" class="admin-refresh" role="button" :tabindex="loading ? -1 : 0" :aria-disabled="loading ? 'true' : 'false'" :aria-label="t('admin.refresh')" :class="{ spinning: loading }" @click="refreshAll">
        <view class="admin-refresh-icon" aria-hidden="true"><UIcon name="refresh" size="xs" color="currentColor" /></view>
      </view>
      <view class="admin-lang" role="button" tabindex="0" :aria-label="t('a11y.langToggle')" @click="toggleLang">
        <text>{{ lang === 'zh' ? 'EN' : '中' }}</text>
      </view>
      <view v-if="unlocked" class="admin-logout" role="button" tabindex="0" @click="onLogout()">{{ t('admin.signOut') }}</view>
    </view>

    <view v-if="!unlocked" class="gate">
      <text class="gate-label">{{ t('admin.gateLabel') }}</text>
      <input
        v-model="keyInput"
        type="password"
        :password="true"
        :placeholder="'iam_admin_…'"
        :aria-label="t('admin.gateLabel')"
        class="gate-input"
        autocomplete="off"
        autocapitalize="none"
        autocorrect="off"
        spellcheck="false"
        confirm-type="done"
        @confirm="onUnlock"
        @keyup.enter.stop.prevent="onUnlock"
      />
      <view :class="['gate-btn', { disabled: !adminTokenFormatValid || checking }]" role="button" :tabindex="!adminTokenFormatValid || checking ? -1 : 0" :aria-disabled="!adminTokenFormatValid || checking ? 'true' : 'false'" @click="onUnlock">
        <text class="gate-btn-label">{{ checking ? t('admin.checking') : t('admin.unlock') }}</text>
      </view>
      <text v-if="gateError" class="gate-error" role="alert">{{ gateError }}</text>
      <text class="gate-hint">{{ t('admin.gateHint') }}</text>
    </view>

    <view v-else class="dash">
      <view
        v-if="adminRecoveryVisible"
        class="admin-recovery-barrier"
        role="alert"
        aria-live="assertive"
      >
        <text class="admin-recovery-title">{{ t('admin.outcomeRecoveryTitle') }}</text>
        <text v-if="adminRecoveryUnknownCount > 0">
          {{ t('admin.outcomeRecoveryUnknown', { n: adminRecoveryUnknownCount }) }}
        </text>
        <text v-if="adminRecoveryResolvedCount > 0">
          {{ t('admin.outcomeRecoveryResolved', { n: adminRecoveryResolvedCount }) }}
        </text>
        <text v-if="adminRecoveryRequiresOwner">{{ t('admin.outcomeRecoveryOwnerRequired') }}</text>
        <text v-if="adminRecoveryError" class="admin-recovery-error">{{ t('admin.outcomeRecoveryFailed') }}</text>
        <view class="admin-recovery-actions">
          <view
            v-if="(adminRecoveryUnknownCount > 0 || adminRecoveryError) && !adminRecoveryRequiresOwner"
            :class="['mini-btn', 'primary', { disabled: adminRecoveryBusy }]"
            role="button"
            :tabindex="adminRecoveryBusy ? -1 : 0"
            :aria-disabled="adminRecoveryBusy ? 'true' : 'false'"
            @click="retryAdminOutcomeRecovery"
          >
            {{ adminRecoveryBusy ? t('admin.outcomeRecoveryWorking') : t('admin.outcomeRecoveryRetry') }}
          </view>
          <view
            v-if="adminRecoveryUnknownCount === 0 && adminRecoveryResolvedCount > 0 && !adminRecoveryRequiresOwner"
            :class="['mini-btn', 'primary', { disabled: adminRecoveryBusy }]"
            role="button"
            :tabindex="adminRecoveryBusy ? -1 : 0"
            :aria-disabled="adminRecoveryBusy ? 'true' : 'false'"
            @click="acknowledgeAdminOutcomes"
          >
            {{ adminRecoveryBusy ? t('admin.outcomeRecoveryWorking') : t('admin.outcomeRecoveryAcknowledge') }}
          </view>
        </view>
      </view>

      <view
        v-if="ownerRecovery && ownerRecovery.status !== 'healthy'"
        :class="['owner-recovery', 'owner-recovery-compact', 'owner-recovery-' + ownerRecovery.status]"
        :role="ownerRecovery.status === 'critical' ? 'alert' : 'status'"
        aria-live="polite"
      >
        <text class="owner-recovery-title">{{ t('admin.ownerRecoveryTitle') }}</text>
        <text>{{ t('admin.ownerRecoveryCount', { n: ownerRecovery.active_owner_tokens }) }}</text>
        <text v-if="ownerRecovery.unverified_owner_tokens > 0">
          {{ t('admin.ownerRecoveryUnverified', { n: ownerRecovery.unverified_owner_tokens }) }}
        </text>
        <text v-if="ownerRecovery.expiring_owner_tokens > 0">
          {{ t('admin.ownerRecoveryExpiring', { n: ownerRecovery.expiring_owner_tokens }) }}
        </text>
        <text>{{ t('admin.ownerRecovery.' + ownerRecovery.status) }}</text>
      </view>

      <view
        v-if="canReadTokens && tokenInventoryUnavailable"
        class="owner-recovery owner-recovery-compact owner-recovery-critical"
        role="alert"
        aria-live="assertive"
      >
        <text class="owner-recovery-title">{{ t('admin.ownerRecoveryUnavailableTitle') }}</text>
        <text>{{ t('admin.ownerRecoveryUnavailableBody') }}</text>
      </view>

      <!-- #ifdef H5 -->
      <AdminSupportReply
        v-if="whoami?.role === 'owner'"
        ref="supportReply"
        :key="whoami.token_id"
        :actor-id="whoami.admin_id"
        :transport="supportReplyTransport"
      />
      <!-- #endif -->

      <view v-if="canReadModeration" class="stats-row">
        <view class="stat">
          <text class="stat-n">{{ stats?.active_suspensions ?? '—' }}</text>
          <text class="stat-l">{{ t('admin.statActiveBans') }}</text>
        </view>
        <view class="stat">
          <text class="stat-n">{{ stats?.pending_reports ?? '—' }}</text>
          <text class="stat-l">{{ t('admin.statPendingReports') }}</text>
        </view>
        <view class="stat">
          <text class="stat-n">{{ stats?.pending_appeals ?? '—' }}</text>
          <text class="stat-l">{{ t('admin.statOpenAppeals') }}</text>
        </view>
        <view class="stat">
          <text class="stat-n">{{ stats?.shadow_banned ?? '—' }}</text>
          <text class="stat-l">{{ t('admin.statShadowBanned') }}</text>
        </view>
        <view class="stat">
          <text :class="['stat-n', { 'stat-warn': (stats?.oldest_pending_hours ?? 0) >= 48 }]">{{ stats?.oldest_pending_hours != null ? stats.oldest_pending_hours + 'h' : '—' }}</text>
          <text class="stat-l">{{ t('admin.statOldestPending') }}</text>
        </view>
      </view>
      <view
        v-if="canReadModeration && (statsReadState.phase === 'error' || statsReadState.stale)"
        :class="['admin-read-state', statsReadState.stale ? 'admin-read-stale' : 'admin-read-error']"
        role="alert"
        aria-live="assertive"
      >
        <view class="admin-read-copy">
          <text class="admin-read-title">{{ t('admin.statsUnavailableTitle') }}</text>
          <text>{{ statsReadState.stale ? t('admin.readStaleBody') : t('admin.readFailedBody') }}</text>
        </view>
        <view class="mini-btn primary" role="button" tabindex="0" @click="loadStats()">{{ t('home.retry') }}</view>
      </view>

      <view class="tabs" role="tablist" :aria-label="t('admin.title')">
        <view
          v-for="tab in tabList"
          :key="tab.id"
          :id="`admin-tab-${tab.id}`"
          :class="['tab', { active: activeTab === tab.id }]"
          role="tab"
          :tabindex="activeTab === tab.id ? 0 : -1"
          :aria-selected="activeTab === tab.id ? 'true' : 'false'"
          aria-controls="admin-tab-panel"
          @click="setTab(tab.id)"
          @keydown="onAdminTabKeydown($event, tab.id)"
        >
          <text class="tab-label">{{ t(tab.labelKey) }}</text>
        </view>
      </view>

      <view v-if="loading" class="dash-loading" role="status" aria-live="polite">
        <text>{{ t('admin.loading') }}</text>
      </view>

      <template v-else>
      <view
        v-if="activeReadState.phase === 'error' || activeReadState.stale"
        :class="['admin-read-state', activeReadState.stale ? 'admin-read-stale' : 'admin-read-error']"
        role="alert"
        aria-live="assertive"
      >
        <view class="admin-read-copy">
          <text class="admin-read-title">{{ activeReadState.stale ? t('admin.readStaleTitle') : t('admin.readFailedTitle') }}</text>
          <text>{{ activeReadState.stale ? t('admin.readStaleBody') : t('admin.readFailedBody') }}</text>
          <text v-if="activeReadState.updatedAt" class="admin-read-time">{{ t('admin.readLastUpdated', { time: fmtTime(activeReadState.updatedAt) }) }}</text>
        </view>
        <view class="mini-btn primary" role="button" tabindex="0" @click="retryActiveRead">{{ t('home.retry') }}</view>
      </view>
      <view v-else-if="activeReadState.loading" class="admin-read-state admin-read-refreshing" role="status" aria-live="polite">
        <text>{{ t('admin.refreshing') }}</text>
      </view>

      <view v-if="activeTab === 'reports'" id="admin-tab-panel" class="list u-stagger" role="tabpanel">
        <view class="filter-row" role="group" :aria-label="t('admin.reportFilterPending')">
          <view :class="['chip', { active: reportPendingOnly }]" role="button" tabindex="0" :aria-pressed="reportPendingOnly ? 'true' : 'false'" @click="setReportFilter(true)">{{ t('admin.reportFilterPending') }}</view>
          <view :class="['chip', { active: !reportPendingOnly }]" role="button" tabindex="0" :aria-pressed="!reportPendingOnly ? 'true' : 'false'" @click="setReportFilter(false)">{{ t('admin.reportFilterAll') }}</view>
        </view>
        <view v-if="activeReadState.phase === 'ready' && reportGroups.length === 0" class="empty"><text>{{ t('admin.emptyReports') }}</text></view>
        <template v-else>
          <view class="bulk-bar">
            <view class="mini-btn" role="button" tabindex="0" @click="toggleSelectMode">{{ selectMode ? t('admin.bulkCancel') : t('admin.bulkSelect') }}</view>
            <template v-if="selectMode && selectedKeys.length">
              <text class="bulk-count">{{ t('admin.bulkSelected', { n: selectedKeys.length }) }}</text>
              <view :class="['mini-btn', 'primary', { disabled: bulkResolving }]" role="button" :tabindex="bulkResolving ? -1 : 0" :aria-disabled="bulkResolving ? 'true' : 'false'" @click="bulkResolve('resolved')">{{ t('admin.resolveSelected') }}</view>
              <view :class="['mini-btn', 'danger', { disabled: bulkResolving }]" role="button" :tabindex="bulkResolving ? -1 : 0" :aria-disabled="bulkResolving ? 'true' : 'false'" @click="bulkResolve('dismissed')">{{ t('admin.dismissSelected') }}</view>
            </template>
          </view>
          <view
            v-for="g in reportGroups"
            :key="g.target_type + ':' + g.target_id"
            :class="['card', { 'card-selected': isSelected(g) }, reportWait(g) ? 'wait-' + reportWait(g) : '']"
            :role="selectMode && g.pending_count > 0 ? 'button' : undefined"
            :tabindex="selectMode && g.pending_count > 0 ? 0 : undefined"
            :aria-pressed="selectMode && g.pending_count > 0 ? (isSelected(g) ? 'true' : 'false') : undefined"
            @click="selectMode && toggleSelect(g)"
          >
            <view class="card-head">
              <view v-if="selectMode" :class="['select-box', { checked: isSelected(g), disabled: g.pending_count <= 0 }]">
                <UIcon v-if="isSelected(g)" name="check" size="xs" color="#fff" />
              </view>
              <text class="card-title">{{ reportKindWords(g.target_type) }} &middot; {{ g.last_reason }}</text>
              <text v-if="reportWait(g)" class="pill pill-wait">{{ t(reportWait(g) === 48 ? 'admin.waitOver48' : 'admin.waitOver24') }}</text>
              <text class="pill pill-count">{{ t('admin.reportGroupCount', { reports: g.report_count, people: g.reporter_count }) }}</text>
            </view>
            <text class="card-meta">{{ g.pending_count > 0
              ? t('admin.reportGroupMeta', { pending: g.pending_count, name: g.last_reporter_nickname || '\u2014' })
              : t('admin.closedMeta', { status: reportStateWords(g.last_status), name: g.last_reporter_nickname || '\u2014' }) }}</text>
            <text v-if="g.last_note" class="card-note">“{{ g.last_note }}”</text>
            <text class="card-time">{{ t('admin.reportGroupAge', { time: fmtTime(g.first_created_at) }) }}</text>
            <view v-if="!selectMode" class="card-actions">
              <view class="mini-btn" role="button" tabindex="0" @click="openReportById(g.last_report_id)">{{ t('admin.open') }}</view>
              <view v-if="g.pending_count > 0" :class="['mini-btn', 'primary', { disabled: reportMutationBusy(g) }]" role="button" :tabindex="reportMutationBusy(g) ? -1 : 0" :aria-disabled="reportMutationBusy(g) ? 'true' : 'false'" @click="resolveTargetReports(g, 'resolved')">{{ t('admin.resolveAll') }}</view>
              <view v-if="g.pending_count > 0" :class="['mini-btn', 'danger', { disabled: reportMutationBusy(g) }]" role="button" :tabindex="reportMutationBusy(g) ? -1 : 0" :aria-disabled="reportMutationBusy(g) ? 'true' : 'false'" @click="resolveTargetReports(g, 'dismissed')">{{ t('admin.dismissAll') }}</view>
            </view>
          </view>
          <view v-if="reportHasMore" class="load-more" role="button" :tabindex="reportLoadingMore ? -1 : 0" :aria-disabled="reportLoadingMore ? 'true' : 'false'" @click="loadMoreReports">
            <text>{{ reportLoadingMore ? t('admin.checking') : t('admin.loadMore') }}</text>
          </view>
        </template>
      </view>

      <!-- P3.5: topics, visible or hidden, with the governance actions. -->
      <view v-else-if="activeTab === 'community_posts'" id="admin-tab-panel" class="list u-stagger" role="tabpanel">
        <view class="filter-row" role="group" :aria-label="t('admin.tabTopics')">
          <view :class="['chip', { active: topicStatus === 'active' }]" role="button" tabindex="0" :aria-pressed="topicStatus === 'active' ? 'true' : 'false'" @click="setTopicStatus('active')">{{ t('admin.topicsVisible') }}</view>
          <view :class="['chip', { active: topicStatus === 'hidden' }]" role="button" tabindex="0" :aria-pressed="topicStatus === 'hidden' ? 'true' : 'false'" @click="setTopicStatus('hidden')">{{ t('admin.topicsHidden') }}</view>
        </view>
        <view v-if="activeReadState.phase === 'ready' && communityPosts.length === 0" class="empty"><text>{{ t('admin.emptyTopics') }}</text></view>
        <view v-for="p in communityPosts" :key="p.id" class="card" :data-topic-id="p.id">
          <view class="card-head">
            <text class="card-title">{{ topicLine(p) }}</text>
            <text v-if="p.is_official" class="pill pill-count">{{ t('plaza.official') }}</text>
            <text v-if="p.is_featured" class="pill pill-count">{{ t('home.startHere') }}</text>
            <text v-if="p.locked_at" class="pill pill-pending">{{ t('admin.repliesClosed') }}</text>
          </view>
          <text class="card-meta">{{ p.category ? t(`plaza.category.${p.category}`) : t('admin.topicUpdate') }} · {{ p.author_nickname }} · {{ fmtTime(p.created_at) }}</text>
          <view v-if="p.thumbnail || topicExcerpt(p)" class="topic-body">
            <image v-if="p.thumbnail" :src="p.thumbnail" :alt="t('a11y.previewImage')" class="banner-thumb" mode="aspectFill" lazy-load />
            <text v-if="topicExcerpt(p)" class="card-meta topic-excerpt">{{ topicExcerpt(p) }}</text>
          </view>
          <view class="card-actions">
            <view v-if="p.status === 'hidden'" :class="['mini-btn', 'primary', { disabled: topicBusy(p) }]" role="button" :tabindex="topicBusy(p) ? -1 : 0" :aria-disabled="topicBusy(p) ? 'true' : 'false'" @click="onRestoreTopic(p)">{{ t('admin.restoreContent') }}</view>
            <template v-else>
              <view :class="['mini-btn', { disabled: topicBusy(p) }]" role="button" :tabindex="topicBusy(p) ? -1 : 0" :aria-disabled="topicBusy(p) ? 'true' : 'false'" @click="onLockTopic(p)">{{ t(p.locked_at ? 'admin.unlockReplies' : 'admin.lockReplies') }}</view>
              <view v-if="p.title" :class="['mini-btn', { disabled: topicBusy(p) }]" role="button" :tabindex="topicBusy(p) ? -1 : 0" :aria-disabled="topicBusy(p) ? 'true' : 'false'" @click="onMoveTopic(p)">{{ t('admin.changeBoard') }}</view>
              <template v-if="canMarkOfficial">
                <view :class="['mini-btn', { disabled: topicBusy(p) }]" role="button" :tabindex="topicBusy(p) ? -1 : 0" :aria-disabled="topicBusy(p) ? 'true' : 'false'" @click="onOfficialTopic(p)">{{ t(p.is_official ? 'admin.unsetOfficial' : 'admin.setOfficial') }}</view>
                <view :class="['mini-btn', { disabled: topicBusy(p) || !p.is_official }]" role="button" :tabindex="topicBusy(p) || !p.is_official ? -1 : 0" :aria-disabled="topicBusy(p) || !p.is_official ? 'true' : 'false'" @click="onFeatureTopic(p)">{{ t(p.is_featured ? 'admin.unfeature' : 'admin.feature') }}</view>
              </template>
              <view :class="['mini-btn', 'danger', { disabled: topicBusy(p) }]" role="button" :tabindex="topicBusy(p) ? -1 : 0" :aria-disabled="topicBusy(p) ? 'true' : 'false'" @click="onTakedownContent({ target_type: 'post', target_id: p.id, title: topicLine(p) })">{{ t('admin.takedownContent') }}</view>
              <view v-if="!p.is_official" :class="['mini-btn', 'danger', { disabled: banMutationBusy(p.author_id) }]" role="button" :tabindex="banMutationBusy(p.author_id) ? -1 : 0" :aria-disabled="banMutationBusy(p.author_id) ? 'true' : 'false'" @click="onBanPrompt(p.author_id, p.author_nickname)">{{ t('admin.banAuthor') }}</view>
            </template>
          </view>
          <text v-if="canMarkOfficial && p.status === 'active' && !p.is_official" class="card-meta">{{ t('admin.featureOfficialOnly') }}</text>
        </view>
        <view v-if="listHasMore.community_posts" class="load-more" role="button" :tabindex="listLoadingMore ? -1 : 0" :aria-disabled="listLoadingMore ? 'true' : 'false'" @click="loadMoreAdminList('community_posts')">
          <text>{{ listLoadingMore ? t('admin.checking') : t('admin.loadMore') }}</text>
        </view>
      </view>

      <!-- P4.9: every event, hidden ones included. One discussion topic per organization's event; takedown and its undo. -->
      <view v-else-if="activeTab === 'community_events'" id="admin-tab-panel" class="list u-stagger" role="tabpanel">
        <!-- D-62: a campus event is brought in by hand. Its link is previewed (one request to the school), and only a
             usable preview is imported; the import itself asks the school nothing. -->
        <view class="card campus-import" data-test="campus-import">
          <text class="card-title">{{ t('admin.campusImportTitle') }}</text>
          <input v-model="campusLink" class="bf-input" maxlength="500" :placeholder="t('admin.campusLinkPh')" :aria-label="t('admin.campusLinkPh')" data-test="campus-link" />
          <view class="card-actions">
            <view :class="['mini-btn', { disabled: campusLinkBusy }]" role="button" :tabindex="campusLinkBusy ? -1 : 0" :aria-disabled="campusLinkBusy ? 'true' : 'false'" data-action="preview_campus_event" @click="onCampusPreview">{{ t('admin.campusPreview') }}</view>
          </view>
          <view v-if="campusPreview && campusPreview.row" class="campus-preview" data-test="campus-preview">
            <text class="card-title">{{ campusPreview.row.title_en }}</text>
            <text class="card-meta">{{ campusPreviewWhen(campusPreview.row) }}</text>
            <text class="card-meta">{{ String(campusPreview.row.location ?? '') }}</text>
            <text class="card-meta">{{ t('admin.campusPreviewMeta', { count: campusPreview.row.occurrence_count, calendar: campusPreview.calendar }) }}</text>
            <text v-if="campusPreview.skipped > 0" class="card-meta" data-test="campus-skipped">{{ t('admin.campusSkipped', { count: campusPreview.skipped }) }}</text>
            <a v-if="campusPreview.pageLink" :href="campusPreview.pageLink" target="_blank" rel="noopener" class="campus-link">{{ campusPreview.pageLink }}</a>
            <view class="card-actions">
              <view :class="['mini-btn', 'primary', { disabled: campusLinkBusy }]" role="button" :tabindex="campusLinkBusy ? -1 : 0" :aria-disabled="campusLinkBusy ? 'true' : 'false'" data-action="import_campus_event" @click="onCampusImport">{{ t('admin.campusImport') }}</view>
            </view>
          </view>
          <text v-else-if="campusPreview" class="card-meta" data-test="campus-preview-note">{{ campusPreviewNote(campusPreview) }}</text>
        </view>
        <view v-if="activeReadState.phase === 'ready' && communityEvents.length === 0" class="empty"><text>{{ t('admin.emptyEvents') }}</text></view>
        <view v-for="e in communityEvents" :key="e.id" class="card" :data-event-id="e.id">
          <view class="card-head">
            <text class="card-title">{{ eventLine(e) }}</text>
            <text v-if="e.availability === 'hidden'" class="pill pill-pending">{{ t(e.hidden_reason === 'admin' ? 'admin.eventHidden' : 'admin.eventTopicGone') }}</text>
            <text v-else-if="e.availability === 'unavailable'" class="pill pill-pending">{{ t('admin.eventUnavailable') }}</text>
            <text v-if="e.duplicate_of" class="pill pill-count">{{ t('admin.eventDuplicate') }}</text>
            <text v-if="e.discussion_post_id" class="pill pill-count">{{ t('admin.eventHasDiscussion') }}</text>
          </view>
          <text class="card-meta">{{ eventConsoleMeta(e, lang === 'zh' ? 'zh' : 'en', t(`events.filter.${e.source_type}`)) }}</text>
          <!-- D-62: a campus row says when it was last checked against its page and what that found; nothing here
               hides it or changes its buttons. The link is the page the moderator checks it on. -->
          <view v-if="e.source_type === 'campus'" class="campus-status" data-test="campus-status">
            <text v-if="e.last_checked_at">{{ t('admin.campusLastChecked', { when: campusWhen(e.last_checked_at) }) }}</text>
            <text v-if="e.missing_since" class="pill pill-pending" data-test="campus-missing">{{ t('admin.campusNotFound', { when: campusWhen(e.missing_since) }) }}</text>
            <text v-if="eventConsoleCampusStale(e)" class="pill pill-pending" data-test="campus-stale">{{ t('admin.campusStale', { when: campusWhen(e.last_seen_at) }) }}</text>
            <a v-if="eventConsoleCampusLink(e)" :href="eventConsoleCampusLink(e) ?? undefined" target="_blank" rel="noopener" class="campus-link" data-test="campus-source-link">{{ e.source_key }}</a>
          </view>
          <!-- A button is offered only where the database would accept its action (utils/eventConsole). -->
          <view v-if="eventActions(e).length" class="card-actions">
            <view v-if="eventActions(e).includes('create_event_discussion')" :class="['mini-btn', 'primary', { disabled: eventBusy(e) }]" role="button" :tabindex="eventBusy(e) ? -1 : 0" :aria-disabled="eventBusy(e) ? 'true' : 'false'" data-action="create_event_discussion" @click="onEventDiscussion(e)">{{ t('admin.openDiscussion') }}</view>
            <view v-if="eventActions(e).includes('unhide_event')" :class="['mini-btn', { disabled: eventBusy(e) }]" role="button" :tabindex="eventBusy(e) ? -1 : 0" :aria-disabled="eventBusy(e) ? 'true' : 'false'" data-action="unhide_event" @click="onUnhideEvent(e)">{{ t('admin.unhideEvent') }}</view>
            <view v-if="eventActions(e).includes('hide_event')" :class="['mini-btn', { disabled: eventBusy(e) }]" role="button" :tabindex="eventBusy(e) ? -1 : 0" :aria-disabled="eventBusy(e) ? 'true' : 'false'" data-action="hide_event" @click="onHideEvent(e)">{{ t('admin.hideEvent') }}</view>
            <view v-if="eventConsoleCanRefresh(e, Date.now())" :class="['mini-btn', { disabled: eventBusy(e) }]" role="button" :tabindex="eventBusy(e) ? -1 : 0" :aria-disabled="eventBusy(e) ? 'true' : 'false'" data-action="refresh_campus_event" @click="onCampusRefresh(e)">{{ t('admin.campusRefresh') }}</view>
          </view>
        </view>
        <view v-if="listHasMore.community_events" class="load-more" role="button" :tabindex="listLoadingMore ? -1 : 0" :aria-disabled="listLoadingMore ? 'true' : 'false'" @click="loadMoreAdminList('community_events')">
          <text>{{ listLoadingMore ? t('admin.checking') : t('admin.loadMore') }}</text>
        </view>
      </view>

      <view v-else-if="activeTab === 'users'" id="admin-tab-panel" class="list" role="tabpanel">
        <view class="search-row">
          <input
            v-model="userQuery"
            class="search-input"
            :placeholder="t('admin.userSearchPh')"
            :aria-label="t('admin.userSearchPh')"
            :aria-invalid="userQueryTooShort ? 'true' : 'false'"
            :aria-describedby="userQueryTooShort ? 'admin-user-search-validation' : undefined"
            confirm-type="search"
            @input="onUserQueryInput"
            @confirm="searchUsers"
          />
          <view :class="['mini-btn', 'primary', { disabled: !userQueryValid || userSearching }]" role="button" :tabindex="!userQueryValid || userSearching ? -1 : 0" :aria-disabled="!userQueryValid || userSearching ? 'true' : 'false'" @click="searchUsers">
            {{ userSearching ? t('admin.checking') : t('admin.search') }}
          </view>
        </view>
        <text
          v-if="userQueryTooShort"
          id="admin-user-search-validation"
          class="search-validation"
          role="alert"
        >
          {{ t('admin.userSearchTooShort') }}
        </text>
        <view v-if="userSearchError" class="admin-read-state admin-read-error" role="alert" aria-live="assertive">
          <view class="admin-read-copy">
            <text class="admin-read-title">{{ t('admin.userSearchFailedTitle') }}</text>
            <text>{{ t('admin.userSearchFailedBody') }}</text>
          </view>
          <view class="mini-btn primary" role="button" tabindex="0" @click="searchUsers">{{ t('home.retry') }}</view>
        </view>
        <view v-else-if="!userSearched" class="empty"><text>{{ t('admin.userSearchHint') }}</text></view>
        <view v-else-if="userResults.length === 0" class="empty"><text>{{ t('admin.userNoResults') }}</text></view>
        <template v-else>
        <view
          v-if="userResults.length >= USER_SEARCH_LIMIT"
          class="admin-search-limit"
          role="status"
          aria-live="polite"
        >
          <text>{{ t('admin.userSearchLimit', { n: USER_SEARCH_LIMIT }) }}</text>
        </view>
        <view v-for="u in userResults" :key="u.id" class="card u-rise">
          <view class="card-head">
            <UAvatar :src="u.avatar_url" :owner="u.id" :fallback="defaultAvatarSrc" :alt="u.nickname || 'avatar'" class="mini-avatar" lazy />
            <text class="card-title">{{ u.nickname || u.id }}</text>
            <text v-if="u.suspension_level > 0" :class="['pill', 'level-' + u.suspension_level]">L{{ u.suspension_level }}</text>
            <text v-if="u.shadow_banned" class="pill pill-shadow">{{ t('admin.pillShadow') }}</text>
          </view>
          <text class="card-meta">{{ u.email || '—' }}</text>
          <text class="card-time">{{ t('admin.userTrustLine', { trust: u.trust_score, warns: u.warning_count }) }}</text>
          <view class="card-actions">
            <view class="mini-btn" role="button" tabindex="0" @click="openUser(u.id)">{{ t('admin.openProfile') }}</view>
            <view class="mini-btn" role="button" tabindex="0" @click="loadLinked(u.id)">{{ linkedFor === u.id ? t('admin.linkedHide') : t('admin.linkedShow') }}</view>
            <view :class="['mini-btn', 'danger', { disabled: banMutationBusy(u.id) }]" role="button" :tabindex="banMutationBusy(u.id) ? -1 : 0" :aria-disabled="banMutationBusy(u.id) ? 'true' : 'false'" @click="onBanPrompt(u.id, u.nickname)">{{ t('admin.banUser') }}</view>
          </view>
          <view v-if="linkedFor === u.id" class="linked-box">
            <text v-if="linkedLoading" class="linked-empty" role="status" aria-live="polite">{{ t('admin.loading') }}</text>
            <text v-else-if="linkedAccounts.length === 0" class="linked-empty">{{ t('admin.linkedNone') }}</text>
            <view v-else v-for="la in linkedAccounts" :key="la.id" class="linked-row">
              <text class="linked-name">{{ la.nickname || la.id }}</text>
              <text v-if="la.suspension_level > 0" :class="['pill', 'level-' + la.suspension_level]">L{{ la.suspension_level }}</text>
              <text v-if="la.shadow_banned" class="pill pill-shadow">{{ t('admin.pillShadow') }}</text>
              <text class="linked-meta">{{ t('admin.linkedMeta', { devices: la.shared_devices, time: fmtTime(la.last_seen) }) }}</text>
              <view :class="['mini-btn', 'danger', { disabled: banMutationBusy(la.id) }]" role="button" :tabindex="banMutationBusy(la.id) ? -1 : 0" :aria-disabled="banMutationBusy(la.id) ? 'true' : 'false'" @click="onBanPrompt(la.id, la.nickname)">{{ t('admin.banUser') }}</view>
            </view>
          </view>
        </view>
        </template>
      </view>

      <view v-else-if="activeTab === 'plaza'" id="admin-tab-panel" class="list" role="tabpanel">
        <!-- Banner manager -->
        <text class="plaza-sec-title">{{ t('admin.plazaBanners') }}</text>
        <view v-for="b in banners" :key="b.id" class="card">
          <view class="card-head">
            <image :src="b.image_url" :alt="b.title_zh || b.title_en || b.title || 'banner'" class="banner-thumb" mode="aspectFill" lazy-load />
            <view class="banner-head-info">
              <text class="card-title">{{ b.title_zh || b.title_en || b.title || '—' }}</text>
              <text class="card-meta">P{{ b.priority }}<template v-if="b.start_at || b.end_at"> · {{ fmtTime(b.start_at) }} → {{ b.end_at ? fmtTime(b.end_at) : '∞' }}</template></text>
            </view>
            <view class="banner-pills">
              <text v-if="b.is_default" class="pill pill-default">{{ t('admin.bannerDefaultBadge') }}</text>
              <text :class="['pill', b.active ? 'pill-on' : 'pill-expired']">{{ b.active ? t('admin.bannerOn') : t('admin.bannerOff') }}</text>
            </view>
          </view>
          <view class="card-actions">
            <view :class="['mini-btn', { disabled: plazaWriteBusy }]" role="button" :tabindex="plazaWriteBusy ? -1 : 0" :aria-disabled="plazaWriteBusy ? 'true' : 'false'" @click="toggleBannerActive(b)">{{ b.active ? t('admin.bannerDisable') : t('admin.bannerEnable') }}</view>
            <view :class="['mini-btn', { disabled: plazaWriteBusy }]" role="button" :tabindex="plazaWriteBusy ? -1 : 0" :aria-disabled="plazaWriteBusy ? 'true' : 'false'" @click="editBanner(b)">{{ t('admin.bannerEdit') }}</view>
            <view :class="['mini-btn', 'danger', { disabled: plazaWriteBusy }]" role="button" :tabindex="plazaWriteBusy ? -1 : 0" :aria-disabled="plazaWriteBusy ? 'true' : 'false'" @click="deleteBanner(b)">{{ t('admin.bannerDelete') }}</view>
          </view>
        </view>
        <view v-if="bannerHasMore" class="load-more" role="button" :tabindex="plazaLoadingMore ? -1 : 0" :aria-disabled="plazaLoadingMore ? 'true' : 'false'" @click="loadMorePlaza('banners')">
          <text>{{ plazaLoadingMore ? t('admin.checking') : t('admin.loadMore') }}</text>
        </view>

        <!-- Banner create / edit form -->
        <view ref="bannerFormEl" class="card banner-form" tabindex="-1" aria-labelledby="admin-banner-form-title">
          <text id="admin-banner-form-title" class="card-title">{{ bannerForm.id ? t('admin.bannerEditTitle') : t('admin.bannerNewTitle') }}</text>
          <view class="bf-img-row">
            <image v-if="bannerForm.image_url" :src="bannerForm.image_url" :alt="t('a11y.previewImage')" class="bf-preview" mode="aspectFill" />
            <view :class="['mini-btn', 'primary', { disabled: plazaWriteBusy }]" role="button" :tabindex="plazaWriteBusy ? -1 : 0" :aria-disabled="plazaWriteBusy ? 'true' : 'false'" @click="onPickBannerImage">
              {{ bannerUploading ? t('admin.checking') : t('admin.bannerPickImage') }}
            </view>
          </view>
          <input v-model="bannerForm.title_zh" class="bf-input" :placeholder="t('admin.bannerTitleZhPh')" :aria-label="t('admin.bannerTitleZhPh')" />
          <input v-model="bannerForm.title_en" class="bf-input" :placeholder="t('admin.bannerTitleEnPh')" :aria-label="t('admin.bannerTitleEnPh')" />
          <input v-model="bannerForm.target_url" class="bf-input" :placeholder="t('admin.bannerTargetPh')" :aria-label="t('admin.bannerTargetPh')" />
          <input v-model="bannerForm.priority" type="number" class="bf-input" :placeholder="t('admin.bannerPriorityPh')" :aria-label="t('admin.bannerPriorityPh')" />
          <view class="bf-sched">
            <view class="bf-sched-cell">
              <text class="bf-label">{{ t('admin.bannerStartLabel') }}</text>
              <view class="bf-sched-pick">
                <picker
                  class="bf-picker"
                  mode="date"
                  role="button"
                  tabindex="0"
                  :aria-label="t('admin.bannerStartLabel')"
                  :value="bannerForm.start_at"
                  @change="bannerForm.start_at = $event.detail.value"
                  ref="bannerStartPickerEl"
                >
                  <view class="bf-input bf-pick"><text>{{ bannerForm.start_at || t('admin.bannerPickDate') }}</text></view>
                </picker>
                <text v-if="bannerForm.start_at" class="bf-clear" role="button" tabindex="0" @click="bannerForm.start_at = ''">{{ t('admin.bannerClear') }}</text>
              </view>
            </view>
            <view class="bf-sched-cell">
              <text class="bf-label">{{ t('admin.bannerEndLabel') }}</text>
              <view class="bf-sched-pick">
                <picker
                  class="bf-picker"
                  mode="date"
                  role="button"
                  tabindex="0"
                  :aria-label="t('admin.bannerEndLabel')"
                  :value="bannerForm.end_at"
                  @change="bannerForm.end_at = $event.detail.value"
                  ref="bannerEndPickerEl"
                >
                  <view class="bf-input bf-pick"><text>{{ bannerForm.end_at || t('admin.bannerPickDate') }}</text></view>
                </picker>
                <text v-if="bannerForm.end_at" class="bf-clear" role="button" tabindex="0" @click="bannerForm.end_at = ''">{{ t('admin.bannerClear') }}</text>
              </view>
            </view>
          </view>
          <view
            class="bf-default-row"
            role="checkbox"
            tabindex="0"
            :aria-checked="bannerForm.is_default ? 'true' : 'false'"
            @click="bannerForm.is_default = !bannerForm.is_default"
            @keydown.enter.prevent="bannerForm.is_default = !bannerForm.is_default"
            @keydown.space.prevent="bannerForm.is_default = !bannerForm.is_default"
          >
            <view :class="['bf-check', { on: bannerForm.is_default }]" aria-hidden="true">
              <UIcon v-if="bannerForm.is_default" name="check" size="xs" color="#FFFFFF" />
            </view>
            <view class="bf-default-txt">
              <text class="bf-default-label">{{ t('admin.bannerDefault') }}</text>
              <text class="bf-default-hint">{{ t('admin.bannerDefaultHint') }}</text>
            </view>
          </view>
          <view class="card-actions">
            <view :class="['mini-btn', 'primary', { disabled: plazaWriteBusy || !bannerForm.image_url }]" role="button" :tabindex="plazaWriteBusy || !bannerForm.image_url ? -1 : 0" :aria-disabled="plazaWriteBusy || !bannerForm.image_url ? 'true' : 'false'" @click="saveBanner">
              {{ bannerSaving ? t('admin.checking') : t('admin.bannerSave') }}
            </view>
            <view v-if="bannerForm.id" :class="['mini-btn', { disabled: plazaWriteBusy }]" role="button" :tabindex="plazaWriteBusy ? -1 : 0" :aria-disabled="plazaWriteBusy ? 'true' : 'false'" @click="cancelBannerEdit">{{ t('admin.bulkCancel') }}</view>
          </view>
        </view>

        <!-- Pin manager -->
        <text class="plaza-sec-title">{{ t('admin.plazaPins') }}</text>
        <view v-if="activeReadState.phase === 'ready' && plazaPosts.length === 0" class="empty"><text>{{ t('admin.plazaNoPosts') }}</text></view>
        <view v-for="p in plazaPosts" :key="p.id" class="card">
          <view class="card-head">
            <image v-if="p.thumbnail" :src="p.thumbnail" :alt="t('a11y.previewImage')" class="banner-thumb" mode="aspectFill" lazy-load />
            <view class="banner-head-info">
              <text class="card-title">{{ p.author_nickname || p.author_id }}</text>
              <text class="card-meta">{{ p.content }}</text>
            </view>
            <text v-if="p.is_pinned" class="pill pill-pinned">{{ t('admin.pillPinned') }}</text>
          </view>
          <view class="card-time card-stats">
            <text>{{ fmtTime(p.created_at) }}</text>
            <text>·</text>
            <view class="card-stat"><UIcon name="heart" size="xs" color="text-muted" /><text>{{ p.like_count }}</text></view>
            <view class="card-stat"><UIcon name="chat-bubble" size="xs" color="text-muted" /><text>{{ p.comment_count }}</text></view>
          </view>
          <view class="card-actions">
            <view :class="['mini-btn', p.is_pinned ? 'danger' : 'primary', { disabled: plazaWriteBusy }]" role="button" :tabindex="plazaWriteBusy ? -1 : 0" :aria-disabled="plazaWriteBusy ? 'true' : 'false'" @click="togglePin(p)">
              {{ p.is_pinned ? t('admin.unpinPost') : t('admin.pinPost') }}
            </view>
          </view>
        </view>
        <view v-if="plazaPostsHasMore" class="load-more" role="button" :tabindex="plazaLoadingMore ? -1 : 0" :aria-disabled="plazaLoadingMore ? 'true' : 'false'" @click="loadMorePlaza('posts')">
          <text>{{ plazaLoadingMore ? t('admin.checking') : t('admin.loadMore') }}</text>
        </view>
      </view>

      <view v-else-if="activeTab === 'suspensions'" id="admin-tab-panel" class="list" role="tabpanel">
        <view class="search-row">
          <input
            v-model="suspensionQuery"
            class="search-input"
            :placeholder="t('admin.suspFilterPh')"
            :aria-label="t('admin.suspFilterPh')"
          />
          <text v-if="suspensionQuery" class="search-clear" role="button" tabindex="0" @click="suspensionQuery = ''">{{ t('admin.clear') }}</text>
        </view>
        <view v-if="activeReadState.phase === 'ready' && filteredSuspensions.length === 0" class="empty">
          <text>{{ suspensionQuery ? t('admin.noMatches') : t('admin.emptySuspensions') }}</text>
        </view>
        <view v-for="s in filteredSuspensions" :key="s.id" class="card u-rise">
          <view class="card-head">
            <UAvatar :src="s.profile_avatar_url" :owner="s.profile_id" :fallback="defaultAvatarSrc" :alt="s.profile_nickname || 'avatar'" class="mini-avatar" lazy />
            <text class="card-title">{{ s.profile_nickname || s.profile_id }}</text>
            <text :class="['pill', 'level-' + s.level]">L{{ s.level }}</text>
            <text v-if="s.lifted_at" class="pill pill-lifted">{{ t('admin.pillLifted') }}</text>
            <text v-else-if="isExpired(s.ends_at)" class="pill pill-expired">{{ t('admin.pillExpired') }}</text>
            <text v-else class="pill pill-active">{{ t('admin.pillActive') }}</text>
          </view>
          <text class="card-meta">{{ s.reason }}</text>
          <text class="card-time">
            {{ t('admin.startedEnds', { start: fmtTime(s.started_at), end: fmtSuspensionEnd(s.ends_at) }) }}
          </text>
          <text class="card-audit">
            {{ t('admin.issuedByName', { name: s.issued_by_nickname || t('admin.system') }) }}<text v-if="s.lifted_by_nickname"> · {{ t('admin.liftedByInline', { name: s.lifted_by_nickname }) }}</text>
          </text>
          <text v-if="s.has_appeal" class="card-appeal-flag">{{ t('admin.appealFiled') }}</text>
          <view class="card-actions">
            <view class="mini-btn" role="button" tabindex="0" @click="openSuspension(s)">{{ t('admin.open') }}</view>
            <view class="mini-btn" role="button" tabindex="0" @click="openUser(s.profile_id)">{{ t('admin.openProfile') }}</view>
            <view v-if="!s.lifted_at && !isExpired(s.ends_at)" :class="['mini-btn', 'primary', { disabled: liftMutationBusy(s) }]" role="button" :tabindex="liftMutationBusy(s) ? -1 : 0" :aria-disabled="liftMutationBusy(s) ? 'true' : 'false'" @click="onLiftSuspension(s)">{{ t('admin.lift') }}</view>
          </view>
        </view>
        <view v-if="listHasMore.suspensions" class="load-more" role="button" :tabindex="listLoadingMore ? -1 : 0" :aria-disabled="listLoadingMore ? 'true' : 'false'" @click="loadMoreAdminList('suspensions')">
          <text>{{ listLoadingMore ? t('admin.checking') : t('admin.loadMore') }}</text>
        </view>
      </view>

      <view v-else-if="activeTab === 'appeals'" id="admin-tab-panel" class="list u-stagger" role="tabpanel">
        <view v-if="activeReadState.phase === 'ready' && appeals.length === 0" class="empty"><text>{{ t('admin.emptyAppeals') }}</text></view>
        <view v-for="a in appeals" :key="a.id" class="card">
          <view class="card-head">
            <UAvatar :src="a.profile_avatar_url" :owner="a.profile_id" :fallback="defaultAvatarSrc" :alt="a.profile_nickname || 'avatar'" class="mini-avatar" lazy />
            <text class="card-title">{{ a.profile_nickname || a.profile_id }}</text>
            <text :class="['pill', 'level-' + a.level]">L{{ a.level }}</text>
            <text v-if="a.lifted_at" class="pill pill-lifted">{{ t('admin.pillLifted') }}</text>
            <text v-else-if="isExpired(a.ends_at)" class="pill pill-expired">{{ t('admin.pillExpired') }}</text>
            <text v-else class="pill pill-active">{{ t('admin.pillActive') }}</text>
          </view>
          <text class="card-meta">{{ t('admin.appealOriginal', { reason: a.reason }) }}</text>
          <text class="card-appeal">“{{ a.appeal_note }}”</text>
          <view v-if="appealMoreInfoRequestedAt(a)" class="card-more-info" role="status">
            <text class="card-more-info-title">
              {{ t('admin.appealMoreInfoPending', { time: fmtTime(appealMoreInfoRequestedAt(a)) }) }}
            </text>
            <text>{{ t('admin.appealManualContact') }}</text>
          </view>
          <text class="card-time">
            {{ t('admin.filedEnds', { filed: a.appeal_submitted_at ? fmtTime(a.appeal_submitted_at) : t('admin.appealFiledTimeUnknown'), end: fmtSuspensionEnd(a.ends_at) }) }}
          </text>
          <view class="card-actions">
            <view
              :class="['mini-btn', 'primary', { disabled: appealDecisionIds.includes(a.id) }]"
              role="button"
              :tabindex="appealDecisionIds.includes(a.id) ? -1 : 0"
              :aria-disabled="appealDecisionIds.includes(a.id) ? 'true' : 'false'"
              @click="onDecideAppeal(a, 'accepted')"
            >
              {{ appealCanLift(a) ? t('admin.appealAccept') : t('admin.appealAcceptInactive') }}
            </view>
            <view
              :class="['mini-btn', 'danger', { disabled: appealDecisionIds.includes(a.id) }]"
              role="button"
              :tabindex="appealDecisionIds.includes(a.id) ? -1 : 0"
              :aria-disabled="appealDecisionIds.includes(a.id) ? 'true' : 'false'"
              @click="onDecideAppeal(a, 'denied')"
            >
              {{ t('admin.appealDeny') }}
            </view>
            <view
              :class="['mini-btn', { disabled: appealDecisionIds.includes(a.id) }]"
              role="button"
              :tabindex="appealDecisionIds.includes(a.id) ? -1 : 0"
              :aria-disabled="appealDecisionIds.includes(a.id) ? 'true' : 'false'"
              @click="onDecideAppeal(a, 'more_information_required')"
            >
              {{ t('admin.appealMoreInfo') }}
            </view>
            <view class="mini-btn" role="button" tabindex="0" @click="openSuspension(a)">{{ t('admin.details') }}</view>
          </view>
        </view>
        <view v-if="listHasMore.appeals" class="load-more" role="button" :tabindex="listLoadingMore ? -1 : 0" :aria-disabled="listLoadingMore ? 'true' : 'false'" @click="loadMoreAdminList('appeals')">
          <text>{{ listLoadingMore ? t('admin.checking') : t('admin.loadMore') }}</text>
        </view>
      </view>

      <view v-else-if="activeTab === 'warnings'" id="admin-tab-panel" class="list u-stagger" role="tabpanel">
        <view v-if="activeReadState.phase === 'ready' && warnings.length === 0" class="empty"><text>{{ t('admin.emptyWarnings') }}</text></view>
        <view v-for="w in warnings" :key="w.profile_id" class="card">
          <view class="card-head">
            <UAvatar :src="w.avatar_url" :owner="w.profile_id" :fallback="defaultAvatarSrc" :alt="w.nickname || 'avatar'" class="mini-avatar" lazy />
            <text class="card-title">{{ w.nickname || w.profile_id }}</text>
            <text class="pill pill-trust">{{ t('admin.trust', { score: w.trust_score }) }}</text>
            <text v-if="w.shadow_banned" class="pill pill-shadow">{{ t('admin.pillShadow') }}</text>
            <text v-if="w.suspension_level > 0" :class="['pill', 'level-' + w.suspension_level]">L{{ w.suspension_level }}</text>
          </view>
          <text class="card-meta">{{ t('admin.warningsCount', { n: w.warning_count }) }}</text>
          <view class="card-actions">
            <view class="mini-btn" role="button" tabindex="0" @click="openUser(w.profile_id)">{{ t('admin.openProfile') }}</view>
            <view :class="['mini-btn', { disabled: banMutationBusy(w.profile_id) }]" role="button" :tabindex="banMutationBusy(w.profile_id) ? -1 : 0" :aria-disabled="banMutationBusy(w.profile_id) ? 'true' : 'false'" @click="onBanPrompt(w.profile_id, w.nickname)">{{ t('admin.applyBan') }}</view>
          </view>
        </view>
        <view v-if="listHasMore.warnings" class="load-more" role="button" :tabindex="listLoadingMore ? -1 : 0" :aria-disabled="listLoadingMore ? 'true' : 'false'" @click="loadMoreAdminList('warnings')">
          <text>{{ listLoadingMore ? t('admin.checking') : t('admin.loadMore') }}</text>
        </view>
      </view>

      <view v-else-if="activeTab === 'audit'" id="admin-tab-panel" class="list u-stagger" role="tabpanel">
        <view v-if="activeReadState.phase === 'ready' && auditLog.length === 0" class="empty"><text>{{ t('admin.emptyAudit') }}</text></view>
        <view v-for="r in auditLog" :key="r.id" class="audit-row">
          <text :class="['audit-kind', 'kind-' + r.event_kind]">{{ r.event_kind }}</text>
          <text class="audit-msg">{{ fmtAuditEvent(r) }}</text>
          <text class="audit-time">{{ fmtTime(r.created_at) }}</text>
        </view>
        <view v-if="listHasMore.audit" class="load-more" role="button" :tabindex="listLoadingMore ? -1 : 0" :aria-disabled="listLoadingMore ? 'true' : 'false'" @click="loadMoreAdminList('audit')">
          <text>{{ listLoadingMore ? t('admin.checking') : t('admin.loadMore') }}</text>
        </view>
      </view>

      <view v-else-if="activeTab === 'tokens'" id="admin-tab-panel" class="list u-stagger" role="tabpanel">
        <view
          v-if="ownerRecovery"
          :class="['owner-recovery', 'owner-recovery-' + ownerRecovery.status]"
          :role="ownerRecovery.status === 'critical' ? 'alert' : 'status'"
          aria-live="polite"
        >
          <text class="owner-recovery-title">{{ t('admin.ownerRecoveryTitle') }}</text>
          <text>{{ t('admin.ownerRecoveryCount', { n: ownerRecovery.active_owner_tokens }) }}</text>
          <text v-if="ownerRecovery.unverified_owner_tokens > 0">
            {{ t('admin.ownerRecoveryUnverified', { n: ownerRecovery.unverified_owner_tokens }) }}
          </text>
          <text v-if="ownerRecovery.expiring_owner_tokens > 0">
            {{ t('admin.ownerRecoveryExpiring', { n: ownerRecovery.expiring_owner_tokens }) }}
          </text>
          <text>
            {{ ownerRecovery.nearest_owner_expiry
              ? t('admin.ownerNearestExpiry', { time: fmtTime(ownerRecovery.nearest_owner_expiry) })
              : t('admin.ownerNoFiniteExpiry') }}
          </text>
          <text>{{ t('admin.ownerRecovery.' + ownerRecovery.status) }}</text>
        </view>
        <view v-if="activeReadState.phase === 'ready' && adminTokens.length === 0" class="empty"><text>{{ t('admin.emptyTokens') }}</text></view>
        <view v-for="token in adminTokens" :id="`admin-token-card-${token.id}`" :key="token.id" class="card">
          <view class="card-head">
            <text class="card-title">{{ token.admin_name || token.admin_id }}</text>
            <text :class="['pill', 'token-role-' + token.role]">{{ roleLabel(token.role) }}</text>
            <text :class="['pill', tokenStatus(token) === 'active' ? 'pill-active' : 'pill-expired']">
              {{ t('admin.tokenStatus.' + tokenStatus(token)) }}
            </text>
            <text v-if="isCurrentAdminToken(token)" class="pill pill-active">
              {{ t('admin.currentToken') }}
            </text>
            <text
              v-if="token.role === 'owner' && tokenStatus(token) === 'active' && !token.last_used_at"
              class="pill pill-expired"
            >
              {{ t('admin.tokenStatus.unverified') }}
            </text>
          </view>
          <text class="card-meta">{{ token.admin_email || '—' }}</text>
          <view class="token-identifiers">
            <text class="token-identifier">
              <text class="token-identifier-label">{{ t('admin.tokenId') }}</text>
              <text class="token-identifier-value" selectable>{{ token.id }}</text>
            </text>
            <text class="token-identifier">
              <text class="token-identifier-label">{{ t('admin.tokenAdminId') }}</text>
              <text class="token-identifier-value" selectable>
                {{ token.admin_id || t('admin.tokenAdminDetached') }}
              </text>
            </text>
          </view>
          <text class="card-time">{{ t('admin.tokenCreated', { time: fmtTime(token.created_at) }) }}</text>
          <text class="card-time">{{ t('admin.tokenLastUsed', { time: token.last_used_at ? fmtTime(token.last_used_at) : '—' }) }}</text>
          <text class="card-time">{{ t('admin.tokenExpires', { time: token.expires_at ? fmtTime(token.expires_at) : t('admin.permanent') }) }}</text>
          <view v-if="tokenStatus(token) !== 'revoked'" class="card-actions">
            <view
              :id="`admin-token-revoke-${token.id}`"
              :class="['mini-btn', 'danger', { disabled: isCurrentAdminToken(token) || tokenMutationIds.includes(token.id) || !tokenActionsReady }]"
              role="button"
              :tabindex="isCurrentAdminToken(token) || tokenMutationIds.includes(token.id) || !tokenActionsReady ? -1 : 0"
              :aria-disabled="isCurrentAdminToken(token) || tokenMutationIds.includes(token.id) || !tokenActionsReady ? 'true' : 'false'"
              :aria-expanded="tokenRevokeTarget?.id === token.id ? 'true' : 'false'"
              :aria-controls="`admin-token-revoke-panel-${token.id}`"
              @click="openTokenRevoke(token, $event)"
            >
              {{ isCurrentAdminToken(token) ? t('admin.currentTokenProtected') : t('admin.revokeToken') }}
            </view>
          </view>
          <view
            v-if="tokenRevokeTarget?.id === token.id"
            :id="`admin-token-revoke-panel-${token.id}`"
            class="token-revoke-evidence"
            role="region"
            :aria-label="t('admin.revokeEvidenceTitle')"
            @keydown.esc.stop.prevent="cancelTokenRevoke()"
          >
            <text class="token-revoke-title">{{ t('admin.revokeEvidenceTitle') }}</text>
            <view class="token-revoke-target" :aria-label="t('admin.revokeTargetTitle')">
              <text class="token-revoke-target-title">{{ t('admin.revokeTargetTitle') }}</text>
              <text class="token-identifier">
                <text class="token-identifier-label">{{ t('admin.tokenId') }}</text>
                <text class="token-identifier-value" selectable>{{ token.id }}</text>
              </text>
              <text class="token-identifier">
                <text class="token-identifier-label">{{ t('admin.tokenAdminId') }}</text>
                <text class="token-identifier-value" selectable>
                  {{ token.admin_id || t('admin.tokenAdminDetached') }}
                </text>
              </text>
            </view>
            <text class="token-revoke-hint">
              {{ t('admin.revokeTokenBody', { target: adminTokenTarget(token) }) }}
            </text>
            <text class="token-revoke-hint">{{ t('admin.revokeEvidenceHint') }}</text>
            <label class="token-revoke-field">
              <text class="bf-label">{{ t('admin.revokeCaseLabel') }}</text>
              <input
                id="admin-token-revoke-case"
                v-model="tokenRevokeCaseId"
                class="bf-input"
                maxlength="200"
                autocomplete="off"
                autocapitalize="none"
                autocorrect="off"
                spellcheck="false"
                :placeholder="t('admin.revokeCasePh')"
                :aria-label="t('admin.revokeCaseLabel')"
                :aria-invalid="tokenRevokeErrorVisible && !isSafeAuditEvidence(tokenRevokeCaseId) ? 'true' : 'false'"
                :aria-describedby="tokenRevokeErrorVisible ? 'admin-token-revoke-error' : undefined"
                :focus="tokenRevokeFocusField === 'case'"
                @focus="tokenRevokeFocusField = null"
                @input="tokenRevokeErrorVisible = false; tokenRevokeFocusField = null"
              />
            </label>
            <label class="token-revoke-field">
              <text class="bf-label">{{ t('admin.revokeApprovalLabel') }}</text>
              <input
                id="admin-token-revoke-approval"
                v-model="tokenRevokeApprovalRef"
                class="bf-input"
                maxlength="200"
                autocomplete="off"
                autocapitalize="none"
                autocorrect="off"
                spellcheck="false"
                :placeholder="t('admin.revokeApprovalPh')"
                :aria-label="t('admin.revokeApprovalLabel')"
                :aria-invalid="tokenRevokeErrorVisible && !isSafeAuditEvidence(tokenRevokeApprovalRef) ? 'true' : 'false'"
                :aria-describedby="tokenRevokeErrorVisible ? 'admin-token-revoke-error' : undefined"
                :focus="tokenRevokeFocusField === 'approval'"
                @focus="tokenRevokeFocusField = null"
                @input="tokenRevokeErrorVisible = false; tokenRevokeFocusField = null"
              />
            </label>
            <text
              v-if="tokenRevokeErrorVisible"
              id="admin-token-revoke-error"
              class="token-revoke-error"
              role="alert"
            >
              {{ t('admin.revokeEvidenceRequired') }}
            </text>
            <view class="card-actions">
              <view
                :class="['mini-btn', 'danger', { disabled: tokenRevokeBusy }]"
                role="button"
                :tabindex="tokenRevokeBusy ? -1 : 0"
                :aria-disabled="tokenRevokeBusy ? 'true' : 'false'"
                @click="confirmTokenRevoke"
              >
                {{ t('admin.confirmRevokeToken') }}
              </view>
              <view
                :class="['mini-btn', { disabled: tokenRevokeBusy }]"
                role="button"
                :tabindex="tokenRevokeBusy ? -1 : 0"
                :aria-disabled="tokenRevokeBusy ? 'true' : 'false'"
                @click="cancelTokenRevoke()"
              >
                {{ t('admin.bulkCancel') }}
              </view>
            </view>
          </view>
        </view>
      </view>
      </template>
    </view>

    <view v-if="reasonPrompt" id="admin-reason-mask" class="reason-mask" @click="onReasonMaskTap">
      <view ref="reasonDialogEl" class="reason-dialog" role="dialog" aria-modal="true" aria-labelledby="admin-reason-title" aria-describedby="admin-reason-impact" tabindex="-1">
        <text id="admin-reason-title" class="reason-title">{{ reasonPrompt.title }}</text>
        <text id="admin-reason-impact" class="reason-impact">{{ reasonPrompt.content }}</text>
        <label for="admin-reason-input" class="reason-label">{{ reasonPrompt.placeholderText }}</label>
        <textarea id="admin-reason-input" v-model="reasonText" class="reason-input" :aria-label="reasonPrompt.placeholderText" :maxlength="1000" :auto-height="false" :disabled="reasonSending" />
        <view class="reason-actions">
          <button :class="['reason-cancel', { disabled: reasonSending }]" :disabled="reasonSending" :aria-disabled="reasonSending ? 'true' : 'false'" @click="reasonSending || closeReasonPrompt()">{{ t('filter.cancel') }}</button>
          <button :class="['reason-confirm', { disabled: reasonSending }]" :disabled="reasonSending" :aria-disabled="reasonSending ? 'true' : 'false'" @click="confirmReasonPrompt">{{ reasonSending ? t('suspended.submitting') : (reasonPrompt.confirmText || t('admin.confirmAction')) }}</button>
        </view>
      </view>
    </view>

    <view v-if="detailOpen" class="detail-mask" @click="closeDetail()"></view>
    <view
      v-if="detailOpen"
      ref="detailDialogEl"
      class="detail-sheet open"
      :class="{ 'detail-sheet-reports': detailReports.length > 1 || detailSnapshotFields.length > 0 || (detailSanctions && detailSanctions.length > 0) }"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-detail-title"
      tabindex="-1"
    >
      <view class="detail-head">
        <text id="admin-detail-title" class="detail-title">{{ detailTitle }}</text>
          <view class="detail-close" role="button" tabindex="0" :aria-label="t('a11y.close')" @click="closeDetail()"><UIcon name="close" size="xs" color="currentColor" /></view>
      </view>
      <scroll-view class="detail-body" scroll-y>
        <view v-if="detailLoading" class="empty"><text>{{ t('admin.loading') }}</text></view>
        <view v-else-if="detailError" class="detail-error" role="alert" aria-live="assertive">
          <text class="admin-read-title">{{ t('admin.detailLoadFailedTitle') }}</text>
          <text>{{ t('admin.detailLoadFailedBody') }}</text>
          <view class="mini-btn primary" role="button" tabindex="0" @click="retryDetail">{{ t('home.retry') }}</view>
        </view>
        <view v-else-if="detailKind === 'report' && detailRow">
          <text class="d-row"><text class="d-key">{{ t('admin.dReporter') }}</text>{{ detailRow.reporter_nickname }} ({{ detailRow.reporter_email || '—' }})</text>
          <text class="d-row"><text class="d-key">{{ t('admin.dTarget') }}</text>{{ reportKindWords(detailRow.target_type) }} {{ detailRow.target_id }}</text>
          <text class="d-row"><text class="d-key">{{ t('admin.dAuthor') }}</text>{{ detailRow.target_user_nickname || detailRow.target_user_id || '—' }}</text>
          <view v-if="detailRow.target_user_id" class="past-sanctions">
            <text class="d-row d-key">{{ t('admin.pastSanctions') }}</text>
            <text v-if="detailSanctionsError" class="d-row" role="status">{{ t('admin.sanctionsFailed') }}</text>
            <text v-else-if="!detailSanctions" class="d-row" role="status">{{ t('admin.loading') }}</text>
            <text v-else-if="!detailSanctions.length" class="d-row">{{ t('admin.noSanctions') }}</text>
            <template v-else>
              <view v-for="s in shownSanctions" :key="s.id" class="d-row past-sanction" :data-sanction-id="s.id">
                <text>{{ sanctionLine(s) }}</text>
                <text v-if="s.lifted_at" class="pill pill-lifted">{{ t('admin.pillLifted') }} {{ fmtTime(s.lifted_at) }}</text>
                <text v-else-if="s.level === 1" class="pill pill-expired">{{ t('suspended.l1Name') }}</text>
                <text v-else-if="isExpired(s.ends_at)" class="pill pill-expired">{{ t('admin.pillExpired') }}</text>
                <text v-else class="pill pill-active">{{ t('admin.pillActive') }}</text>
              </view>
              <view v-if="!detailSanctionsExpanded && detailSanctions.length > 5" class="mini-btn" role="button" tabindex="0" @click="detailSanctionsExpanded = true">{{ t('detail.showMore') }}</view>
            </template>
          </view>
          <view v-if="detailSnapshotFields.length" class="report-snapshot">
            <text class="d-row d-key">{{ t('admin.reportSnapshot') }}</text>
            <view v-for="field in detailSnapshotFields" :key="field.name" :data-snapshot-field="field.name" class="d-row">
              <text class="d-key">{{ t(field.label) }}</text>
              <text class="snapshot-original">{{ field.original }}</text>
              <text v-for="translation in field.translations" :key="translation.language" class="snapshot-translation" :data-language="translation.language">{{ translation.language }}: {{ translation.text }}</text>
            </view>
            <view v-if="detailSnapshotImages.length" class="snapshot-images">
              <image v-for="(url, index) in detailSnapshotImages" :key="index" :src="url" :alt="snapshotImageLabel(index)" :aria-label="snapshotImageLabel(index)" class="d-thumb" mode="aspectFill" role="button" tabindex="0" @click="previewThumb(url, detailSnapshotImages)" />
            </view>
          </view>
          <text v-if="detailRow.target_preview && !detailSnapshotMedia && !detailPreviewMedia" class="d-row d-preview">&ldquo;{{ detailRow.target_preview }}&rdquo;</text>
          <!-- uni compiles <image> to a custom element, so alt is not an
               accessible name; role="button" then has nothing to fall back to.
               Mirrored into aria-label exactly as UAvatar does. -->
          <image v-if="detailRow.target_image && !detailSnapshotImages.includes(detailRow.target_image)" :src="detailRow.target_image" :alt="t('a11y.previewImage')" :aria-label="t('a11y.previewImage')" class="d-thumb" mode="aspectFill" role="button" tabindex="0" @click="previewThumb(detailRow.target_image)" />
          <text class="d-row"><text class="d-key">{{ t('admin.dReason') }}</text>{{ detailRow.reason }}</text>
          <text v-if="detailRow.note" class="d-row"><text class="d-key">{{ t('admin.dNote') }}</text>{{ detailRow.note }}</text>
          <text v-if="detailReportsError" class="d-row report-list-error" role="status">{{ t('admin.reportListFailed') }}</text>
          <view v-else-if="detailReports.length > 1" class="target-reports">
            <text class="d-row">
              <text class="d-key">{{ t(detailReportsTotal > detailReports.length ? 'admin.reportShownReasons' : 'admin.reportReasons') }}</text>
              <text v-for="(entry, index) in detailReportReasons" :key="entry.reason" class="report-reason-count" :data-count="entry.count">{{ index ? '; ' : '' }}{{ entry.reason }}: {{ entry.count }}</text>
            </text>
            <text v-if="detailReportsTotal > detailReports.length" class="d-row report-list-capped" :data-shown="detailReports.length" :data-total="detailReportsTotal">{{ t('admin.reportListCapped', { n: detailReports.length, total: detailReportsTotal }) }}</text>
            <view v-for="report in detailReports" :key="report.id" class="target-report" :data-report-id="report.id">
              <text class="d-row target-report-reporter"><text class="d-key">{{ t('admin.dReporter') }}</text>{{ report.reporter_nickname }}</text>
              <text class="d-row target-report-reason"><text class="d-key">{{ t('admin.dReason') }}</text>{{ report.reason }}</text>
              <text v-if="report.note" class="d-row target-report-note"><text class="d-key">{{ t('admin.dNote') }}</text>{{ report.note }}</text>
              <text class="d-row target-report-status"><text class="d-key">{{ t('admin.dStatus') }}</text>{{ reportStateWords(report.status) }}</text>
              <text class="d-row target-report-time"><text class="d-key">{{ t('admin.dFiled') }}</text>{{ fmtTime(report.created_at) }}</text>
            </view>
          </view>
          <text class="d-row"><text class="d-key">{{ t('admin.dStatus') }}</text>{{ reportStateWords(detailRow.status) }}</text>
          <text class="d-row"><text class="d-key">{{ t('admin.dFiled') }}</text>{{ fmtTime(detailRow.created_at) }}</text>
          <view v-if="detailRemoved" ref="detailRemovedLineEl" class="d-removed" role="status" tabindex="-1"><text>{{ t(detailGroup.pending_count > 0 ? 'admin.removedNext' : 'admin.toastTakedownDone') }}</text></view>
          <view class="d-actions">
            <view v-if="detailGroup.pending_count > 0" :class="['mini-btn', 'primary', { disabled: reportMutationBusy(detailGroup) }]" role="button" :tabindex="reportMutationBusy(detailGroup) ? -1 : 0" :aria-disabled="reportMutationBusy(detailGroup) ? 'true' : 'false'" @click="resolveTargetReports(detailGroup, 'resolved')">{{ t('admin.resolveAll') }}</view>
            <view v-if="detailGroup.pending_count > 0" :class="['mini-btn', 'danger', { disabled: reportMutationBusy(detailGroup) }]" role="button" :tabindex="reportMutationBusy(detailGroup) ? -1 : 0" :aria-disabled="reportMutationBusy(detailGroup) ? 'true' : 'false'" @click="resolveTargetReports(detailGroup, 'dismissed')">{{ t('admin.dismissAll') }}</view>
            <view v-if="detailRow.target_type === 'comment' && detailRow.target_reply?.status === 'hidden'" :class="['mini-btn', 'primary', { disabled: takedownMutationBusy(detailRow) }]" role="button" :tabindex="takedownMutationBusy(detailRow) ? -1 : 0" :aria-disabled="takedownMutationBusy(detailRow) ? 'true' : 'false'" @click="onRestoreReply(detailRow)">{{ t('admin.restoreContent') }}</view>
            <view v-else-if="canTakedown(detailRow) && !detailRemoved" :class="['mini-btn', 'danger', { disabled: takedownMutationBusy(detailRow) }]" role="button" :tabindex="takedownMutationBusy(detailRow) ? -1 : 0" :aria-disabled="takedownMutationBusy(detailRow) ? 'true' : 'false'" @click="onTakedownContent(detailRow)">{{ t('admin.takedownContent') }}</view>
            <view v-if="detailRow.target_user_id" :class="['mini-btn', 'danger', { disabled: banMutationBusy(detailRow.target_user_id) }]" role="button" :tabindex="banMutationBusy(detailRow.target_user_id) ? -1 : 0" :aria-disabled="banMutationBusy(detailRow.target_user_id) ? 'true' : 'false'" @click="onBanPrompt(detailRow.target_user_id, detailRow.target_user_nickname)">{{ t('admin.banAuthor') }}</view>
          </view>
          <template v-if="canOpenTarget(detailRow) || detailRow.target_user_id">
            <text class="card-meta">{{ t('admin.leaveLocks') }}</text>
            <view class="d-actions">
              <view v-if="canOpenTarget(detailRow)" class="mini-btn" role="button" tabindex="0" @click="openTarget(detailRow)">{{ t('admin.openTarget') }}</view>
              <view v-if="detailRow.target_user_id" class="mini-btn" role="button" tabindex="0" @click="openUser(detailRow.target_user_id)">{{ t('admin.openAuthorProfile') }}</view>
            </view>
          </template>
        </view>
        <view v-else-if="detailKind === 'suspension' && detailRow">
          <text class="d-row"><text class="d-key">{{ t('admin.dUser') }}</text>{{ detailRow.profile_nickname }} ({{ detailRow.profile_email || '—' }})</text>
          <text class="d-row"><text class="d-key">{{ t('admin.dLevel') }}</text>L{{ detailRow.level }}</text>
          <text class="d-row"><text class="d-key">{{ t('admin.dCategory') }}</text>{{ detailRow.category }}</text>
          <text class="d-row"><text class="d-key">{{ t('admin.dReason') }}</text>{{ detailRow.reason }}</text>
          <text class="d-row"><text class="d-key">{{ t('admin.dIssuedBy') }}</text>{{ detailRow.issued_by_nickname || t('admin.system') }}</text>
          <text class="d-row"><text class="d-key">{{ t('admin.dStarted') }}</text>{{ fmtTime(detailRow.started_at) }}</text>
          <text class="d-row"><text class="d-key">{{ t('admin.dEnds') }}</text>{{ fmtSuspensionEnd(detailRow.ends_at) }}</text>
          <text class="d-row"><text class="d-key">{{ t('admin.dTrust') }}</text>{{ detailRow.profile_trust_score }}</text>
          <text class="d-row"><text class="d-key">{{ t('admin.dWarnings') }}</text>{{ detailRow.profile_warning_count }}</text>
          <text v-if="detailRow.appeal_note" class="d-row d-appeal">{{ t('admin.dAppeal') }}“{{ detailRow.appeal_note }}”</text>
          <text v-if="detailRow.lifted_at" class="d-row">
            <text class="d-key">{{ t('admin.dLifted') }}</text>{{ fmtTime(detailRow.lifted_at) }} {{ t('admin.byName', { name: detailRow.lifted_by_nickname || t('admin.system') }) }} ({{ detailRow.lift_reason || '—' }})
          </text>
          <view class="d-actions">
            <view v-if="!detailRow.lifted_at && !isExpired(detailRow.ends_at)" :class="['mini-btn', 'primary', { disabled: liftMutationBusy(detailRow) }]" role="button" :tabindex="liftMutationBusy(detailRow) ? -1 : 0" :aria-disabled="liftMutationBusy(detailRow) ? 'true' : 'false'" @click="onLiftSuspension(detailRow)">{{ t('admin.lift') }}</view>
          </view>
          <text class="card-meta">{{ t('admin.leaveLocks') }}</text>
          <view class="d-actions">
            <view class="mini-btn" role="button" tabindex="0" @click="openUser(detailRow.profile_id)">{{ t('admin.openProfile') }}</view>
          </view>
        </view>
      </scroll-view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { useDomKeydown } from '../../composables/useDomKeydown'
import { resolveHtmlElement } from '../../utils/domElement'
import { mpChromeVars, mpThemeClass } from '../../composables/useMpChrome'
const mpChrome = mpChromeVars()
import { ref, computed, nextTick, onMounted, onUnmounted, watch } from 'vue'
import { POST_CATEGORIES } from '../../utils/communityPost'
import {
  eventConsoleActions, eventConsoleCampusLink, eventConsoleCampusStale, eventConsoleCanRefresh, eventConsoleMeta, eventConsoleTime,
  eventConsoleTitle,
} from '../../utils/eventConsole'
import { reportWaitLevel } from '../../utils/reportWait'
import { validChatMediaPath } from '../../utils/chatMedia'
import { onHide, onUnload } from '@dcloudio/uni-app'
import { platformFetch } from '../../composables/useSupabase'
import { readBoundedJson } from '../../api/responseBody'
import {
  clearResolvedAdminIdempotencyEntries,
  consumeResolvedAdminIdempotencyKey,
  discardUndispatchedAdminIdempotencyEntries,
  hasOtherAdminIdempotencyUnacknowledgedOutcome,
  inspectAdminIdempotencyRecovery,
  isAdminIdempotencyResolvedOrSuperseded,
  markAdminIdempotencyDispatchStarted,
  releaseAdminIdempotencyKey,
  reserveAdminIdempotencyKey,
  withAdminIdempotencyRequestLock,
} from '../../api/adminIdempotencyJournal'
import { BASE_URL } from '../../config/runtime'
import { useTheme } from '../../composables/useTheme'
import { useI18n } from '../../composables/useI18n'
import { createOwnedLoading } from '../../composables/ownedLoading'
import UAvatar from '../../components/UAvatar.vue'
import UIcon from '../../components/UIcon.vue'
// #ifdef H5
import AdminSupportReply from '../../components/AdminSupportReply.vue'
import { decodeSupportReplySendResponse, type SupportReplyPayload, type SupportReplyTransport } from '../../api/adminSupportReply'
// #endif
import { campusDateBounds, campusDateFromIso } from '../../utils/campusTime'

const { t, lang, toggleLang } = useI18n()

const MAX_ADMIN_RESPONSE_BYTES = 2 * 1024 * 1024
const USER_SEARCH_LIMIT = 50
const MAX_ADMIN_REASON_CHARS = 1000
const MAX_AUDIT_FIELD_CHARS = 160
const ADMIN_CONTROL_OR_BIDI_PATTERN = /[\u0000-\u001F\u007F-\u009F\u061C\u200E\u200F\u202A-\u202E\u2066-\u2069]/u
// Browsers clamp or overflow longer timer delays. A token may be valid for
// months, so wake at the platform-safe ceiling and calculate the remainder
// again instead of treating a truncated timer as the real expiry.
const MAX_ADMIN_TIMER_DELAY_MS = 2_147_000_000
const ADMIN_TOKEN_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const ADMIN_UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const ADMIN_ISO_TIMESTAMP_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/

type AdminRole = 'operator' | 'security_admin' | 'owner'
type TabId = 'reports' | 'community_posts' | 'community_events' | 'users' | 'plaza' | 'suspensions' | 'appeals' | 'warnings' | 'audit' | 'tokens'
type PagedAdminTab = 'suspensions' | 'appeals' | 'warnings' | 'audit' | 'community_posts' | 'community_events'
type AppealDecision = 'accepted' | 'denied' | 'more_information_required'
type AppealReviewStatus = 'pending' | 'more_information_required'
type AdminReadPhase = 'idle' | 'ready' | 'error'

interface AdminReadState {
  phase: AdminReadPhase
  loading: boolean
  stale: boolean
  updatedAt: string | null
}

function newAdminReadState(): AdminReadState {
  return { phase: 'idle', loading: false, stale: false, updatedAt: null }
}

interface ReportRow {
  id: string; reporter_id: string; reporter_nickname: string
  target_type: string; target_id: string
  reason: string; note: string; status: string; created_at: string
}
interface TargetReportRow {
  id: string; reporter_nickname: string; reason: string; note: string | null
  status: string; created_at: string; total_count: number
}
interface ReportGroup {
  target_type: string; target_id: string
  report_count: number; pending_count: number; reporter_count: number
  last_reason: string; last_note: string | null; last_reporter_nickname: string; last_status: string
  first_created_at: string; last_created_at: string; last_report_id: string
  /** P3.6: when the oldest report still pending was filed. Only the pending queue carries it. */
  oldest_pending_at?: string
}
/** P4.9: a row of the events list, with what the three event buttons need. */
interface CommunityEventRow {
  id: string; source_type: 'caaci' | 'partner' | 'campus' | 'member'
  title: string | null; title_en: string | null; organizer_name: string | null
  starts_at: string; ends_at: string | null; location: string | null
  availability: 'visible' | 'unavailable' | 'hidden'; hidden_reason: 'admin' | 'post_removed' | null
  cancelled_at: string | null; duplicate_of: string | null; discussion_post_id: string | null
  partner: { name_zh: string; name_en: string; status: string } | null
  topic: { title: string | null; status: string } | null
  source_key: string; last_checked_at: string | null; last_seen_at: string | null; missing_since: string | null
}
/** P3.5: a row of the topic list, with what the five governance buttons need. */
interface CommunityPostRow {
  id: string; title: string | null; category: string | null; content: string
  author_nickname: string; author_id: string; status: 'active' | 'hidden'
  is_pinned: boolean; is_official: boolean; is_featured: boolean; locked_at: string | null
  like_count: number; comment_count: number; thumbnail: string | null
  created_at: string; last_activity_at: string
}
interface SuspensionRow {
  id: string; profile_id: string; profile_nickname: string; profile_avatar_url: string | null
  level: number; reason: string; category: string
  started_at: string; ends_at: string | null; lifted_at: string | null
  has_appeal: boolean; appeal_note: string | null; created_at: string
  issued_by: string | null; issued_by_nickname: string | null
  lifted_by: string | null; lifted_by_nickname: string | null
}
// One earlier sanction of a person, as resource profile_suspensions answers it.
interface SanctionRow {
  id: string; level: number; reason: string; category: string
  started_at: string; ends_at: string | null; lifted_at: string | null
  appeal_note: string | null; created_at: string
}
interface AppealRow {
  id: string; profile_id: string; profile_nickname: string; profile_avatar_url: string | null
  level: number; reason: string; ends_at: string | null; appeal_note: string
  created_at: string; issued_by: string | null; issued_by_nickname: string | null
  lifted_at: string | null; lifted_by: string | null; lifted_by_nickname: string | null
  appeal_submitted_at: string | null
  review_status: AppealReviewStatus
  reviewed_at: string | null
}
interface WarningRow {
  profile_id: string; nickname: string; avatar_url: string | null
  trust_score: number; warning_count: number; shadow_banned: boolean
  suspension_level: number; suspended_until: string | null
}
interface StatsRow {
  active_suspensions: number; pending_reports: number
  pending_appeals: number; shadow_banned: number
  oldest_pending_hours: number | null
}

const { isDark } = useTheme()
const defaultAvatarSrc = computed(() =>
  isDark.value ? '/static/default-avatar-dark.svg' : '/static/default-avatar.svg'
)

const adminKey = ref('')
const keyInput = ref('')
const unlocked = ref(false)
const checking = ref(false)
const gateError = ref('')
// #ifdef H5
const supportReply = ref<InstanceType<typeof AdminSupportReply> | null>(null)
const supportReplyTransport: SupportReplyTransport = {
  status: () => supportEmailGet({ resource: 'support_email_status' }),
  receipt: requestId => supportEmailGet({ resource: 'support_email_receipt', request_id: requestId }),
  send: payload => sendSupportEmail(payload),
}
// #endif
const ADMIN_TOKEN_PATTERN = /^iam_admin_[A-Za-z0-9_-]{43}$/
const adminTokenFormatValid = computed(() => ADMIN_TOKEN_PATTERN.test(keyInput.value.trim()))
let adminSessionEpoch = 0
let adminUnlockAttemptEpoch = 0

// Gate errors are transient UI state. Keeping a translated sentence here after
// the locale changes leaves the dashboard half translated, so dismiss it and
// let the next validation attempt render in the active language.
watch(lang, () => {
  gateError.value = ''
})

interface AdminSessionOwner {
  readonly epoch: number
  readonly key: string
}

type AdminRequestScope = 'tab-load' | 'stats' | 'reports' | 'plaza' | 'tokens' | 'search-users' | 'linked-accounts' | 'detail' | 'banner-upload' | 'sanctions'

interface AdminRequestOwner extends AdminSessionOwner {
  readonly requestScope: AdminRequestScope
  readonly requestEpoch: number
}

let adminRequestEpoch = 0
const latestAdminRequest = new Map<AdminRequestScope, number>()

class AdminSessionChangedError extends Error {
  constructor() {
    super('admin_session_changed')
    this.name = 'AdminSessionChangedError'
  }
}

function captureAdminSessionOwner(requireUnlocked = true): AdminSessionOwner | null {
  const key = adminKey.value
  if (!key || (requireUnlocked && !unlocked.value)) return null
  return { epoch: adminSessionEpoch, key }
}

function isAdminSessionOwnerCurrent(
  owner: AdminSessionOwner | null,
  requireUnlocked = true,
): owner is AdminSessionOwner {
  return !!owner
    && owner.epoch === adminSessionEpoch
    && owner.key === adminKey.value
    && (!requireUnlocked || unlocked.value)
}

function requireAdminSessionOwner(requireUnlocked = false): AdminSessionOwner {
  const owner = captureAdminSessionOwner(requireUnlocked)
  if (!owner) throw new AdminSessionChangedError()
  return owner
}

function isAdminSessionChangedError(err: unknown): boolean {
  return err instanceof AdminSessionChangedError
    || (err instanceof Error && err.message === 'admin_session_changed')
}

function beginAdminRequest(
  scope: AdminRequestScope,
  owner = captureAdminSessionOwner(),
): AdminRequestOwner | null {
  if (!isAdminSessionOwnerCurrent(owner)) return null
  const requestEpoch = ++adminRequestEpoch
  latestAdminRequest.set(scope, requestEpoch)
  return { ...owner, requestScope: scope, requestEpoch }
}

function isAdminRequestCurrent(request: AdminRequestOwner | null): request is AdminRequestOwner {
  return !!request
    && isAdminSessionOwnerCurrent(request)
    && latestAdminRequest.get(request.requestScope) === request.requestEpoch
}

function isAdminReadOwnerCurrent(owner: AdminSessionOwner | null): boolean {
  if (!owner) return false
  const candidate = owner as Partial<AdminRequestOwner>
  return typeof candidate.requestScope === 'string' && typeof candidate.requestEpoch === 'number'
    ? isAdminRequestCurrent(owner as AdminRequestOwner)
    : isAdminSessionOwnerCurrent(owner, false)
}

function invalidateAdminRequest(scope: AdminRequestScope) {
  latestAdminRequest.set(scope, ++adminRequestEpoch)
}

function invalidateAllAdminRequests() {
  adminRequestEpoch += 1
  latestAdminRequest.clear()
}

function showAdminRequestError(err: unknown, fallback: string) {
  if (isAdminSessionChangedError(err) || (err instanceof Error && err.message === 'unauthorized')) return
  const message = err instanceof Error ? err.message : ''
  const localized = message === 'admin_previous_outcome_reconciled' ? t('admin.toastPreviousOutcomeReconciled')
    : message === 'admin_outcome_unknown' ? t('admin.toastOutcomeUnknown')
      : message === 'admin_idempotency_unavailable' ? t('admin.toastOutcomeUnknown')
        : message === 'admin_reconciliation_required' ? t('admin.outcomeRecoveryBlocked')
          : message === 'admin_read_stale' ? t('admin.readWriteBlocked')
            : message === 'admin_capability_denied' ? t('admin.errCapabilityDenied')
              : message === 'appeal_already_decided' ? t('admin.appealAlreadyDecided')
                : message === 'self_appeal_decision_forbidden' ? t('admin.appealSelfDecisionForbidden')
                  : message === 'admin_mutation_conflict' ? t('admin.toastMutationConflict')
                    : message === 'official_profile_not_configured' ? t('admin.errOfficialNotConfigured')
                    : message === 'event_discussion_closed' ? t('events.err.discussionClosed')
                      : message === 'post_not_official_account' ? t('admin.errNotOfficialAccount')
                        : message === 'post_not_official' ? t('admin.featureOfficialOnly')
                          : message === 'post_not_topic' ? t('admin.errNotTopic')
                            : isCampusRefusal(message) ? campusErrorText(message)
                              : fallback
  uni.showToast({
    title: localized,
    icon: 'none',
  })
}

function lockAdminAfterReplayedOutcome(owner: AdminSessionOwner): never {
  // A queued/restarted request has just learned the definitive result of an
  // earlier same-intent operation. Never let its caller apply that old result
  // to current UI state. Locking clears every privileged snapshot; unlock then
  // performs fresh authoritative reads before another write is possible.
  if (onLogout(owner)) {
    uni.showToast({
      title: t('admin.toastPreviousOutcomeReconciled'),
      icon: 'none',
      duration: 4000,
    })
  }
  throw new AdminSessionChangedError()
}

function lockAdminAfterUnknownOutcome(owner: AdminSessionOwner): never {
  // A later rejection cannot disprove that an earlier timed-out dispatch
  // committed. Preserve the pending journal key, clear privileged snapshots,
  // and require authoritative re-authentication before any other write.
  if (onLogout(owner)) {
    uni.showToast({
      title: t('admin.toastOutcomeUnknown'),
      icon: 'none',
      duration: 4000,
    })
  }
  throw new AdminSessionChangedError()
}

function lockAdminAfterAuthorizationLoss(owner: AdminSessionOwner): never {
  // A 401 received after a session was already unlocked means the credential
  // was revoked, expired, or otherwise became invalid. Clear every privileged
  // snapshot and explain the lock instead of silently returning to the gate.
  if (onLogout(owner)) {
    uni.showToast({
      title: t('admin.sessionInvalidated'),
      icon: 'none',
      duration: 4000,
    })
  }
  throw new AdminSessionChangedError()
}

async function runAdminJournalStep<T>(
  owner: AdminSessionOwner,
  operation: () => Promise<T>,
): Promise<T> {
  try {
    return await operation()
  } catch (err) {
    if (err instanceof Error && err.message === 'admin_idempotency_unavailable') {
      return lockAdminAfterUnknownOutcome(owner)
    }
    throw err
  }
}

function canonicalAdminMutation(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value) ?? 'null'
  if (Array.isArray(value)) return `[${value.map(canonicalAdminMutation).join(',')}]`
  const record = value as Record<string, unknown>
  return `{${Object.keys(record).sort().map(key =>
    `${JSON.stringify(key)}:${canonicalAdminMutation(record[key])}`,
  ).join(',')}}`
}

/*
 * Logged-in-admin display in the dashboard header.
 *
 * Source: GET /api/admin?resource=whoami after successful unlock.
 * Token identities are mandatory and the exact whoami response is validated
 * before any privileged dashboard state is displayed. Display rules retain
 * defensive fallbacks for an already-rendered snapshot:
 *   1. profiles.nickname (passed as admin_name) — preferred
 *   2. email prefix (before the @) — fallback
 *   3. literal '管理员' / 'Admin' — final defensive label
 */
interface WhoAmI {
  admin_id: string
  admin_name: string
  admin_email: string
  role: AdminRole
  capabilities: string[]
  source: 'token'
  token_id: string
  expires_at: string | null
  server_now: string
}
const whoami = ref<WhoAmI | null>(null)
let adminTokenExpiryTimer: ReturnType<typeof setTimeout> | null = null
let adminServerClockBaseMs: number | null = null
let adminWallClockBaseMs: number | null = null
let adminMonotonicClockBaseMs: number | null = null
let adminServerClockSource: 'none' | 'http' | 'database' = 'none'

function readAdminMonotonicClock(): number | null {
  if (typeof performance === 'undefined' || typeof performance.now !== 'function') return null
  const value = performance.now()
  return Number.isFinite(value) ? value : null
}

function seedAdminServerClock(serverNow: number, source: 'http' | 'database') {
  adminServerClockBaseMs = serverNow
  adminWallClockBaseMs = Date.now()
  adminMonotonicClockBaseMs = readAdminMonotonicClock()
  adminServerClockSource = source
}

function updateAdminServerClock(response: Response) {
  if (adminServerClockSource === 'database') return
  const header = response.headers?.get?.('date') || ''
  const serverNow = Date.parse(header)
  if (Number.isFinite(serverNow)) {
    seedAdminServerClock(serverNow, 'http')
  }
}

function useAuthoritativeAdminClock(serverNow: string) {
  seedAdminServerClock(Date.parse(serverNow), 'database')
}

function isAdminIsoTimestamp(value: unknown): value is string {
  return typeof value === 'string'
    && value.length <= 64
    && ADMIN_ISO_TIMESTAMP_PATTERN.test(value)
    && Number.isFinite(Date.parse(value))
}

function adminClockNow(): number {
  if (adminServerClockBaseMs === null || adminWallClockBaseMs === null) return Date.now()
  const wallElapsed = Math.max(0, Date.now() - adminWallClockBaseMs)
  const monotonicNow = readAdminMonotonicClock()
  const monotonicElapsed = monotonicNow !== null && adminMonotonicClockBaseMs !== null
    ? Math.max(0, monotonicNow - adminMonotonicClockBaseMs)
    : 0
  return adminServerClockBaseMs + Math.max(wallElapsed, monotonicElapsed)
}

function clearAdminTokenExpiryTimer() {
  if (adminTokenExpiryTimer !== null) clearTimeout(adminTokenExpiryTimer)
  adminTokenExpiryTimer = null
}

function scheduleAdminTokenExpiry(
  owner: AdminSessionOwner,
  tokenId: string,
  expiresAt: string | null,
) {
  clearAdminTokenExpiryTimer()
  if (!expiresAt) return
  const deadline = Date.parse(expiresAt)
  if (!Number.isFinite(deadline)) {
    if (isAdminSessionOwnerCurrent(owner, false)) onLogout(owner)
    return
  }

  const armNextExpiryCheck = () => {
    if (!isAdminSessionOwnerCurrent(owner) || whoami.value?.token_id !== tokenId) {
      clearAdminTokenExpiryTimer()
      return
    }
    const remaining = deadline - adminClockNow()
    if (remaining <= 0) {
      if (onLogout(owner)) {
        uni.showToast({ title: t('admin.sessionExpired'), icon: 'none', duration: 4000 })
      }
      return
    }
    adminTokenExpiryTimer = setTimeout(
      armNextExpiryCheck,
      Math.min(remaining, MAX_ADMIN_TIMER_DELAY_MS),
    )
  }

  armNextExpiryCheck()
}

function isStrictWhoAmI(value: unknown): value is WhoAmI {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const row = value as Record<string, unknown>
  const expected = [
    'admin_email', 'admin_id', 'admin_name', 'capabilities', 'expires_at',
    'role', 'server_now', 'source', 'token_id',
  ]
  const actual = Object.keys(row).sort()
  if (actual.length !== expected.length || actual.some((key, index) => key !== expected[index])) return false
  if (!isAdminRole(row.role) || !Array.isArray(row.capabilities) || row.capabilities.some(v => typeof v !== 'string')) return false
  if (new Set(row.capabilities).size !== row.capabilities.length) return false
  if (typeof row.token_id !== 'string' || !ADMIN_TOKEN_ID_PATTERN.test(row.token_id)) return false
  if (typeof row.admin_id !== 'string' || !ADMIN_TOKEN_ID_PATTERN.test(row.admin_id)) return false
  if (!isBoundedAdminIdentity(row.admin_name, 100)) return false
  if (!isBoundedAdminIdentity(row.admin_email, 200, true)) return false
  if (row.source !== 'token' || !isAdminIsoTimestamp(row.server_now)) return false
  const serverNow = Date.parse(row.server_now)
  if (row.expires_at === null) return true
  if (!isAdminIsoTimestamp(row.expires_at)) return false
  const expiresAt = Date.parse(row.expires_at)
  return Number.isFinite(expiresAt) && expiresAt > serverNow
}

function isAdminRole(value: unknown): value is AdminRole {
  return value === 'operator' || value === 'security_admin' || value === 'owner'
}

function roleLabel(role: AdminRole | string | null): string {
  if (!isAdminRole(role)) return t('admin.role.unknown')
  return t(`admin.role.${role}`)
}

const canReadModeration = computed(() => whoami.value?.role === 'operator' || whoami.value?.role === 'owner')
const canReadPlaza = computed(() => whoami.value?.role === 'owner')
const canReadTokens = computed(() => whoami.value?.role === 'security_admin' || whoami.value?.role === 'owner')
const currentAdmin = computed(() => {
  if (!whoami.value) return null
  const name = whoami.value.admin_name?.trim() || ''
  const email = whoami.value.admin_email?.trim() || ''
  const detail = [email, roleLabel(whoami.value.role)].filter(Boolean).join(' · ')
  if (name) {
    return { label: name, detail: detail || null }
  }
  if (email) {
    const prefix = email.split('@')[0]
    return { label: prefix, detail }
  }
  return { label: t('admin.legacyAdmin'), detail: roleLabel(whoami.value.role) }
})

const allTabs: Array<{ id: TabId; labelKey: string; domain: 'moderation' | 'plaza' | 'tokens' }> = [
  { id: 'reports',     labelKey: 'admin.tabReports', domain: 'moderation' },
  { id: 'community_posts', labelKey: 'admin.tabTopics', domain: 'moderation' },
  { id: 'community_events', labelKey: 'admin.tabEvents', domain: 'moderation' },
  { id: 'users',       labelKey: 'admin.tabUsers', domain: 'moderation' },
  { id: 'plaza',       labelKey: 'admin.tabPlaza', domain: 'plaza' },
  { id: 'suspensions', labelKey: 'admin.tabSuspensions', domain: 'moderation' },
  { id: 'appeals',     labelKey: 'admin.tabAppeals', domain: 'moderation' },
  { id: 'warnings',    labelKey: 'admin.tabWarnings', domain: 'moderation' },
  { id: 'audit',       labelKey: 'admin.tabAudit', domain: 'moderation' },
  { id: 'tokens',      labelKey: 'admin.tabTokens', domain: 'tokens' },
]
const tabList = computed(() => allTabs.filter((tab) => (
  tab.domain === 'moderation' ? canReadModeration.value
    : tab.domain === 'plaza' ? canReadPlaza.value
      : canReadTokens.value
)))
const activeTab = ref<TabId>('reports')
const tabReadStates = ref<Record<TabId, AdminReadState>>({
  reports: newAdminReadState(),
  community_posts: newAdminReadState(),
  community_events: newAdminReadState(),
  users: newAdminReadState(),
  plaza: newAdminReadState(),
  suspensions: newAdminReadState(),
  appeals: newAdminReadState(),
  warnings: newAdminReadState(),
  audit: newAdminReadState(),
  tokens: newAdminReadState(),
})
const statsReadState = ref<AdminReadState>(newAdminReadState())
const activeReadState = computed(() => tabReadStates.value[activeTab.value])
const tokenInventoryUnavailable = computed(() => {
  const state = tabReadStates.value.tokens
  return state.phase === 'error' || state.stale
})
const tokenActionsReady = computed(() => {
  const state = tabReadStates.value.tokens
  return state.phase === 'ready' && !state.stale && !state.loading
})

function updateTabReadState(tab: TabId, patch: Partial<AdminReadState>) {
  tabReadStates.value = {
    ...tabReadStates.value,
    [tab]: { ...tabReadStates.value[tab], ...patch },
  }
}

function beginTabRead(tab: TabId) {
  updateTabReadState(tab, { loading: true })
}

function completeTabRead(tab: TabId) {
  updateTabReadState(tab, {
    phase: 'ready',
    loading: false,
    stale: false,
    updatedAt: new Date().toISOString(),
  })
}

function failTabRead(tab: TabId) {
  const previous = tabReadStates.value[tab]
  updateTabReadState(tab, {
    phase: previous.phase === 'ready' ? 'ready' : 'error',
    loading: false,
    stale: previous.phase === 'ready',
  })
}

function tabReadIsAuthoritative(tab: TabId): boolean {
  const state = tabReadStates.value[tab]
  return state.phase === 'ready' && !state.stale && !state.loading
}

function retryActiveRead() {
  void refreshAll()
}

function onAdminTabKeydown(event: KeyboardEvent, current: TabId) {
  const order = tabList.value.map(tab => tab.id)
  if (!order.length) return
  if ((event.key === 'Enter' || event.key === ' ') && !event.repeat) {
    event.preventDefault()
    event.stopPropagation()
    void setTab(current)
    return
  }
  let nextIndex = order.indexOf(current)
  if (event.key === 'ArrowRight' || event.key === 'ArrowDown') nextIndex = (nextIndex + 1) % order.length
  else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') nextIndex = (nextIndex - 1 + order.length) % order.length
  else if (event.key === 'Home') nextIndex = 0
  else if (event.key === 'End') nextIndex = order.length - 1
  else return
  event.preventDefault()
  const tabListEl = (event.currentTarget as HTMLElement | null)?.parentElement
  void setTab(order[nextIndex])
  // uni-app updates the custom <uni-view> tab attributes after the Vue DOM
  // flush. Focusing in that same microtask can be overwritten by the custom
  // element upgrade/render pass, leaving selection on the next tab while the
  // visible keyboard focus ring stays on the previous one. Use the next task
  // rather than requestAnimationFrame: background/admin QA tabs may throttle
  // animation frames indefinitely, but keyboard focus must still move.
  nextTick(() => {
    setTimeout(() => {
      const targetId = `admin-tab-${order[nextIndex]}`
      const target = (
        typeof document !== 'undefined'
          ? document.getElementById(targetId)
          : null
      ) || tabListEl?.querySelectorAll<HTMLElement>('[role="tab"]')[nextIndex]
      if (typeof target?.focus === 'function') target.focus()
    }, 0)
  })
}

/*
 * All admin actions are custom uni-app views rather than native buttons.
 * One delegated H5 handler gives every role=button the native Enter/Space
 * contract without duplicating side effects. Disabled actions are removed
 * from the tab order and remain inert even if an event is dispatched at them.
 */
function onAdminKeyboardAction(event: KeyboardEvent) {
  if (event.defaultPrevented || event.repeat || (event.key !== 'Enter' && event.key !== ' ')) return
  const origin = event.target as HTMLElement | null
  const root = event.currentTarget as HTMLElement | null
  const button = origin?.closest?.<HTMLElement>('[role="button"]') || null
  if (!button || !root?.contains(button)) return
  if (button.getAttribute('aria-disabled') === 'true' || button.getAttribute('tabindex') === '-1') return
  event.preventDefault()
  event.stopPropagation()
  button.click()
}

interface AuditRow {
  id: number
  event_kind: string
  actor_id: string | null
  actor_nickname: string | null
  target_id: string | null
  target_nickname: string | null
  details: Record<string, any>
  created_at: string
}

interface AdminTokenRow {
  id: string
  admin_id: string | null
  admin_name: string
  admin_email: string
  role: AdminRole
  created_at: string
  last_used_at: string | null
  expires_at: string | null
  revoked_at: string | null
}

interface OwnerRecoveryHealth {
  active_owner_tokens: number
  unverified_owner_tokens: number
  expiring_owner_tokens: number
  non_expiring_owner_tokens: number
  nearest_owner_expiry: string | null
  status: 'healthy' | 'warning' | 'critical'
}

interface AdminTokenInventory {
  tokens: AdminTokenRow[]
  owner_recovery: OwnerRecoveryHealth
}

function hasExactAdminKeys(value: unknown, expected: readonly string[]): value is Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const actual = Object.keys(value).sort()
  const sortedExpected = [...expected].sort()
  return actual.length === sortedExpected.length
    && actual.every((key, index) => key === sortedExpected[index])
}

function isBoundedAdminIdentity(
  value: unknown,
  maxLength: number,
  requireEmailShape = false,
): value is string {
  if (typeof value !== 'string') return false
  const length = Array.from(value).length
  return length >= 1
    && length <= maxLength
    && !ADMIN_CONTROL_OR_BIDI_PATTERN.test(value)
    && (!requireEmailShape || (length >= 3 && value.includes('@')))
}

function isNullableAdminTimestamp(value: unknown): value is string | null {
  return value === null || isAdminIsoTimestamp(value)
}

// A permanent (L5) suspension ends at PostgreSQL's `infinity`, matched as
// utils/suspension.ts matches it. Only a suspension's end may carry it: every
// other timestamp is an instant, and one that is not still rejects its payload.
function isPermanentSuspensionEnd(value: unknown): boolean {
  return typeof value === 'string' && /^infinity$/i.test(value)
}

function isAdminSuspensionEnd(value: unknown): value is string | null {
  return isNullableAdminTimestamp(value) || isPermanentSuspensionEnd(value)
}

function isStrictAdminTokenRow(value: unknown): value is AdminTokenRow {
  if (!hasExactAdminKeys(value, [
    'id', 'admin_id', 'admin_name', 'admin_email', 'role',
    'created_at', 'last_used_at', 'expires_at', 'revoked_at',
  ])) return false
  return typeof value.id === 'string'
    && ADMIN_TOKEN_ID_PATTERN.test(value.id)
    && (
      (typeof value.admin_id === 'string' && ADMIN_TOKEN_ID_PATTERN.test(value.admin_id))
      || (value.admin_id === null && value.revoked_at !== null)
    )
    && isBoundedAdminIdentity(value.admin_name, 100)
    && isBoundedAdminIdentity(value.admin_email, 200, true)
    && isAdminRole(value.role)
    && isAdminIsoTimestamp(value.created_at)
    && isNullableAdminTimestamp(value.last_used_at)
    && isNullableAdminTimestamp(value.expires_at)
    && isNullableAdminTimestamp(value.revoked_at)
}

function isStrictOwnerRecoveryHealth(value: unknown): value is OwnerRecoveryHealth {
  if (!hasExactAdminKeys(value, [
    'active_owner_tokens', 'unverified_owner_tokens', 'expiring_owner_tokens',
    'non_expiring_owner_tokens', 'nearest_owner_expiry', 'status',
  ])) return false
  for (const key of [
    'active_owner_tokens', 'unverified_owner_tokens', 'expiring_owner_tokens',
    'non_expiring_owner_tokens',
  ] as const) {
    if (!Number.isSafeInteger(value[key]) || (value[key] as number) < 0) return false
  }
  return (value.nearest_owner_expiry === null || isAdminIsoTimestamp(value.nearest_owner_expiry))
    && (value.status === 'healthy' || value.status === 'warning' || value.status === 'critical')
    && (value.non_expiring_owner_tokens as number) <= (value.active_owner_tokens as number)
}

function isStrictAdminTokenInventory(value: unknown): value is AdminTokenInventory {
  if (!hasExactAdminKeys(value, ['tokens', 'owner_recovery'])) return false
  return Array.isArray(value.tokens)
    && value.tokens.every(isStrictAdminTokenRow)
    && isStrictOwnerRecoveryHealth(value.owner_recovery)
}

function isAdminUuid(value: unknown): value is string {
  return typeof value === 'string' && ADMIN_UUID_PATTERN.test(value)
}

function isNullableAdminUuid(value: unknown): value is string | null {
  return value === null || isAdminUuid(value)
}

function isNullableAdminString(value: unknown): value is string | null {
  return value === null || typeof value === 'string'
}

function isAdminSafeInteger(value: unknown, min = 0, max = Number.MAX_SAFE_INTEGER): value is number {
  return Number.isSafeInteger(value) && (value as number) >= min && (value as number) <= max
}

function isAdminPlainObject(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

function isStrictAdminRows<T>(value: unknown, guard: (row: unknown) => row is T): value is T[] {
  return Array.isArray(value) && value.every(guard)
}

function isStrictTargetReportRow(value: unknown): value is TargetReportRow {
  if (!hasExactAdminKeys(value, [
    'id', 'reporter_nickname', 'reason', 'note', 'status', 'created_at', 'total_count',
  ])) return false
  return isAdminUuid(value.id)
    && typeof value.reporter_nickname === 'string'
    && typeof value.reason === 'string'
    && isNullableAdminString(value.note)
    && ['pending', 'reviewed', 'resolved', 'dismissed'].includes(String(value.status))
    && isAdminIsoTimestamp(value.created_at)
    && isAdminSafeInteger(value.total_count, 1)
}

function isStrictReportGroup(value: unknown): value is ReportGroup {
  if (!hasExactAdminKeys(value, [
    'target_type', 'target_id', 'report_count', 'pending_count', 'reporter_count',
    'last_reason', 'last_note', 'last_reporter_nickname', 'last_status',
    'first_created_at', 'last_created_at', 'last_report_id',
  ])) return false
  return ['item', 'user', 'message', 'post', 'comment'].includes(String(value.target_type))
    && isAdminUuid(value.target_id)
    && isAdminSafeInteger(value.report_count, 1)
    && isAdminSafeInteger(value.pending_count, 0, value.report_count as number)
    && isAdminSafeInteger(value.reporter_count, 1, value.report_count as number)
    && typeof value.last_reason === 'string'
    && isNullableAdminString(value.last_note)
    && typeof value.last_reporter_nickname === 'string'
    && ['pending', 'reviewed', 'resolved', 'dismissed'].includes(String(value.last_status))
    && isAdminIsoTimestamp(value.first_created_at)
    && isAdminIsoTimestamp(value.last_created_at)
    && isAdminUuid(value.last_report_id)
}

// P3.6: a row of the pending queue is a report group plus when its oldest pending report was filed.
function isStrictReportQueueRow(value: unknown): value is ReportGroup {
  if (!hasExactAdminKeys(value, [
    'target_type', 'target_id', 'report_count', 'pending_count', 'reporter_count',
    'last_reason', 'last_note', 'last_reporter_nickname', 'last_status',
    'first_created_at', 'last_created_at', 'last_report_id', 'oldest_pending_at',
  ])) return false
  const { oldest_pending_at: oldest, ...group } = value
  return isAdminIsoTimestamp(oldest) && isStrictReportGroup(group)
}

function isStrictCommunityPostRow(value: unknown): value is CommunityPostRow {
  if (!hasExactAdminKeys(value, [
    'id', 'title', 'category', 'content', 'author_nickname', 'author_id', 'status',
    'is_pinned', 'is_official', 'is_featured', 'locked_at', 'like_count', 'comment_count',
    'thumbnail', 'created_at', 'last_activity_at',
  ])) return false
  return isAdminUuid(value.id)
    && isNullableAdminString(value.title)
    && isNullableAdminString(value.category)
    && typeof value.content === 'string'
    && typeof value.author_nickname === 'string'
    && isAdminUuid(value.author_id)
    && (value.status === 'active' || value.status === 'hidden')
    && typeof value.is_pinned === 'boolean'
    && typeof value.is_official === 'boolean'
    && typeof value.is_featured === 'boolean'
    && (value.locked_at === null || isAdminIsoTimestamp(value.locked_at))
    && isAdminSafeInteger(value.like_count)
    && isAdminSafeInteger(value.comment_count)
    && isNullableAdminString(value.thumbnail)
    && isAdminIsoTimestamp(value.created_at)
    && isAdminIsoTimestamp(value.last_activity_at)
}

function isStrictSuspensionRow(value: unknown): value is SuspensionRow {
  if (!hasExactAdminKeys(value, [
    'id', 'profile_id', 'profile_nickname', 'profile_avatar_url', 'level', 'reason',
    'category', 'started_at', 'ends_at', 'lifted_at', 'appeal_note', 'has_appeal',
    'created_at', 'issued_by', 'issued_by_nickname', 'lifted_by', 'lifted_by_nickname',
  ])) return false
  return isAdminUuid(value.id)
    && isAdminUuid(value.profile_id)
    && typeof value.profile_nickname === 'string'
    && isNullableAdminString(value.profile_avatar_url)
    && isAdminSafeInteger(value.level, 1, 5)
    && typeof value.reason === 'string'
    && typeof value.category === 'string'
    && isAdminIsoTimestamp(value.started_at)
    && isAdminSuspensionEnd(value.ends_at)
    && isNullableAdminTimestamp(value.lifted_at)
    && isNullableAdminString(value.appeal_note)
    && typeof value.has_appeal === 'boolean'
    && value.has_appeal === (value.appeal_note !== null)
    && isAdminIsoTimestamp(value.created_at)
    && isNullableAdminUuid(value.issued_by)
    && isNullableAdminString(value.issued_by_nickname)
    && isNullableAdminUuid(value.lifted_by)
    && isNullableAdminString(value.lifted_by_nickname)
}

function isStrictSanctionRow(value: unknown): value is SanctionRow {
  if (!hasExactAdminKeys(value, [
    'id', 'level', 'reason', 'category', 'started_at', 'ends_at', 'lifted_at', 'appeal_note', 'created_at',
  ])) return false
  return isAdminUuid(value.id)
    && isAdminSafeInteger(value.level, 1, 5)
    && typeof value.reason === 'string'
    && typeof value.category === 'string'
    && isAdminIsoTimestamp(value.started_at)
    && isAdminSuspensionEnd(value.ends_at)
    && isNullableAdminTimestamp(value.lifted_at)
    && isNullableAdminString(value.appeal_note)
    && isAdminIsoTimestamp(value.created_at)
}

function isStrictAppealRow(value: unknown): value is AppealRow {
  if (!hasExactAdminKeys(value, [
    'id', 'profile_id', 'profile_nickname', 'profile_avatar_url', 'level', 'reason',
    'ends_at', 'appeal_note', 'appeal_submitted_at', 'created_at', 'issued_by',
    'issued_by_nickname', 'lifted_at', 'lifted_by', 'lifted_by_nickname',
    'review_status', 'reviewed_at',
  ])) return false
  const reviewTimestampValid = value.review_status === 'pending'
    ? value.reviewed_at === null
    : value.review_status === 'more_information_required'
      && isAdminIsoTimestamp(value.reviewed_at)
  return isAdminUuid(value.id)
    && isAdminUuid(value.profile_id)
    && typeof value.profile_nickname === 'string'
    && isNullableAdminString(value.profile_avatar_url)
    && isAdminSafeInteger(value.level, 1, 5)
    && typeof value.reason === 'string'
    && isAdminSuspensionEnd(value.ends_at)
    && typeof value.appeal_note === 'string'
    && isNullableAdminTimestamp(value.appeal_submitted_at)
    && isAdminIsoTimestamp(value.created_at)
    && isNullableAdminUuid(value.issued_by)
    && isNullableAdminString(value.issued_by_nickname)
    && isNullableAdminTimestamp(value.lifted_at)
    && isNullableAdminUuid(value.lifted_by)
    && isNullableAdminString(value.lifted_by_nickname)
    && reviewTimestampValid
}

function isStrictWarningRow(value: unknown): value is WarningRow {
  if (!hasExactAdminKeys(value, [
    'profile_id', 'nickname', 'avatar_url', 'trust_score', 'warning_count',
    'shadow_banned', 'suspension_level', 'suspended_until',
  ])) return false
  return isAdminUuid(value.profile_id)
    && typeof value.nickname === 'string'
    && isNullableAdminString(value.avatar_url)
    && isAdminSafeInteger(value.trust_score, 0, 100)
    && isAdminSafeInteger(value.warning_count)
    && typeof value.shadow_banned === 'boolean'
    && isAdminSafeInteger(value.suspension_level, 0, 5)
    && isAdminSuspensionEnd(value.suspended_until)
}

function isStrictAuditRow(value: unknown): value is AuditRow {
  if (!hasExactAdminKeys(value, [
    'id', 'event_kind', 'actor_id', 'actor_nickname', 'target_id',
    'target_nickname', 'details', 'created_at',
  ])) return false
  return isAdminSafeInteger(value.id, 1)
    && typeof value.event_kind === 'string'
    && isNullableAdminUuid(value.actor_id)
    && isNullableAdminString(value.actor_nickname)
    && isNullableAdminUuid(value.target_id)
    && isNullableAdminString(value.target_nickname)
    && isAdminPlainObject(value.details)
    && isAdminIsoTimestamp(value.created_at)
}

function isStrictPlazaPostRow(value: unknown): value is PlazaPostRow {
  if (!hasExactAdminKeys(value, [
    'id', 'content', 'author_nickname', 'author_id', 'is_pinned', 'is_official',
    'like_count', 'comment_count', 'thumbnail', 'created_at',
  ])) return false
  return isAdminUuid(value.id)
    && typeof value.content === 'string'
    && typeof value.author_nickname === 'string'
    && isAdminUuid(value.author_id)
    && typeof value.is_pinned === 'boolean'
    && typeof value.is_official === 'boolean'
    && isAdminSafeInteger(value.like_count)
    && isAdminSafeInteger(value.comment_count)
    && isNullableAdminString(value.thumbnail)
    && isAdminIsoTimestamp(value.created_at)
}

function isStrictBannerRow(value: unknown): value is BannerRow {
  if (!hasExactAdminKeys(value, [
    'id', 'image_url', 'target_url', 'title', 'title_en', 'title_zh', 'priority',
    'active', 'is_default', 'start_at', 'end_at', 'created_at',
  ])) return false
  return isAdminUuid(value.id)
    && typeof value.image_url === 'string'
    && isNullableAdminString(value.target_url)
    && isNullableAdminString(value.title)
    && isNullableAdminString(value.title_en)
    && isNullableAdminString(value.title_zh)
    && isAdminSafeInteger(value.priority, -10_000, 10_000)
    && typeof value.active === 'boolean'
    && typeof value.is_default === 'boolean'
    && isNullableAdminTimestamp(value.start_at)
    && isNullableAdminTimestamp(value.end_at)
    && isAdminIsoTimestamp(value.created_at)
}

function isStrictUserRow(value: unknown): value is UserRow {
  if (!hasExactAdminKeys(value, [
    'id', 'nickname', 'email', 'avatar_url', 'trust_score', 'warning_count',
    'suspension_level', 'suspended_until', 'shadow_banned', 'created_at',
  ])) return false
  return isAdminUuid(value.id)
    && typeof value.nickname === 'string'
    && isNullableAdminString(value.email)
    && isNullableAdminString(value.avatar_url)
    && isAdminSafeInteger(value.trust_score, 0, 100)
    && isAdminSafeInteger(value.warning_count)
    && isAdminSafeInteger(value.suspension_level, 0, 5)
    && isAdminSuspensionEnd(value.suspended_until)
    && typeof value.shadow_banned === 'boolean'
    && isAdminIsoTimestamp(value.created_at)
}

function isStrictLinkedRow(value: unknown): value is LinkedRow {
  if (!hasExactAdminKeys(value, [
    'id', 'nickname', 'email', 'avatar_url', 'suspension_level', 'shadow_banned',
    'shared_devices', 'last_seen',
  ])) return false
  return isAdminUuid(value.id)
    && typeof value.nickname === 'string'
    && isNullableAdminString(value.email)
    && isNullableAdminString(value.avatar_url)
    && isAdminSafeInteger(value.suspension_level, 0, 5)
    && typeof value.shadow_banned === 'boolean'
    && isAdminSafeInteger(value.shared_devices, 1)
    && isAdminIsoTimestamp(value.last_seen)
}

function isStrictCommunityEventRow(value: unknown): value is CommunityEventRow {
  if (!hasExactAdminKeys(value, [
    'id', 'source_type', 'title', 'title_en', 'organizer_name', 'starts_at', 'ends_at', 'location',
    'availability', 'hidden_reason', 'cancelled_at', 'duplicate_of', 'discussion_post_id', 'partner', 'topic', 'source_key', 'last_checked_at', 'last_seen_at', 'missing_since',
  ])) return false
  return isAdminUuid(value.id)
    && ['caaci', 'partner', 'campus', 'member'].includes(value.source_type as string)
    && isNullableAdminString(value.title)
    && isNullableAdminString(value.title_en)
    && isNullableAdminString(value.organizer_name)
    && isAdminIsoTimestamp(value.starts_at)
    && (value.ends_at === null || isAdminIsoTimestamp(value.ends_at))
    && isNullableAdminString(value.location)
    && ['visible', 'unavailable', 'hidden'].includes(value.availability as string)
    && (value.hidden_reason === null || value.hidden_reason === 'admin' || value.hidden_reason === 'post_removed')
    && (value.cancelled_at === null || isAdminIsoTimestamp(value.cancelled_at))
    && (value.duplicate_of === null || isAdminUuid(value.duplicate_of))
    && (value.discussion_post_id === null || isAdminUuid(value.discussion_post_id))
    && typeof value.source_key === 'string' && (value.source_type !== 'campus' || /^\d{1,6}\/\d{1,12}$/.test(value.source_key))
    && (value.last_checked_at === null || isAdminIsoTimestamp(value.last_checked_at))
    && (value.last_seen_at === null || isAdminIsoTimestamp(value.last_seen_at))
    && (value.missing_since === null || isAdminIsoTimestamp(value.missing_since))
    && (value.partner === null || (hasExactAdminKeys(value.partner, ['name_zh', 'name_en', 'status'])
      && typeof value.partner.name_zh === 'string' && typeof value.partner.name_en === 'string' && typeof value.partner.status === 'string'))
    && (value.topic === null || (hasExactAdminKeys(value.topic, ['title', 'status'])
      && isNullableAdminString(value.topic.title) && typeof value.topic.status === 'string'))
}

function isStrictPagedAdminRows(tab: PagedAdminTab, value: unknown): value is any[] {
  if (tab === 'suspensions') return isStrictAdminRows(value, isStrictSuspensionRow)
  if (tab === 'appeals') return isStrictAdminRows(value, isStrictAppealRow)
  if (tab === 'warnings') return isStrictAdminRows(value, isStrictWarningRow)
  if (tab === 'community_posts') return isStrictAdminRows(value, isStrictCommunityPostRow)
  if (tab === 'community_events') return isStrictAdminRows(value, isStrictCommunityEventRow)
  return isStrictAdminRows(value, isStrictAuditRow)
}

function isStrictAdminStats(value: unknown): value is StatsRow {
  if (!hasExactAdminKeys(value, [
    'active_suspensions', 'pending_reports', 'pending_appeals', 'shadow_banned',
    'oldest_pending_hours',
  ])) return false
  for (const key of [
    'active_suspensions', 'pending_reports', 'pending_appeals', 'shadow_banned',
  ] as const) {
    if (!isAdminSafeInteger(value[key])) return false
  }
  return value.oldest_pending_hours === null
    || isAdminSafeInteger(value.oldest_pending_hours)
}

type AdminTokenStatus = 'active' | 'expired' | 'revoked'

function tokenStatus(token: AdminTokenRow): AdminTokenStatus {
  if (token.revoked_at) return 'revoked'
  if (token.expires_at && Date.parse(token.expires_at) <= adminClockNow()) return 'expired'
  return 'active'
}

function isCurrentAdminToken(token: AdminTokenRow): boolean {
  return whoami.value?.token_id === token.id
}

const stats = ref<StatsRow | null>(null)
const loading = ref(false)
const reports = ref<ReportRow[]>([])
const reportGroups = ref<ReportGroup[]>([])
const reportPendingOnly = ref(true)
const reportHasMore = ref(false)
const reportLoadingMore = ref(false)
const suspensions = ref<SuspensionRow[]>([])
const auditLog = ref<AuditRow[]>([])
const adminTokens = ref<AdminTokenRow[]>([])
const ownerRecovery = ref<OwnerRecoveryHealth | null>(null)
const adminWritesReady = ref(false)
const adminRecoveryResolvedCount = ref(0)
const adminRecoveryUnknownCount = ref(0)
const adminRecoveryBusy = ref(false)
const adminRecoveryError = ref(false)
const adminRecoveryVisible = computed(() => (
  adminRecoveryResolvedCount.value > 0
  || adminRecoveryUnknownCount.value > 0
  || adminRecoveryError.value
))
const adminRecoveryRequiresOwner = computed(() => (
  (adminRecoveryResolvedCount.value > 0 || adminRecoveryUnknownCount.value > 0)
  && whoami.value?.role !== 'owner'
))
const tokenMutationIds = ref<string[]>([])
const tokenRevokeTarget = ref<AdminTokenRow | null>(null)
const tokenRevokeCaseId = ref('')
const tokenRevokeApprovalRef = ref('')
const tokenRevokeErrorVisible = ref(false)
const tokenRevokeFocusField = ref<'case' | 'approval' | null>(null)
let tokenRevokeOwner: AdminSessionOwner | null = null
let tokenRevokeOpener: HTMLElement | null = null
const tokenRevokeBusy = computed(() => (
  !!tokenRevokeTarget.value && tokenMutationIds.value.includes(tokenRevokeTarget.value.id)
))
const suspensionQuery = ref('')
const filteredSuspensions = computed(() => {
  const q = suspensionQuery.value.trim().toLowerCase()
  if (!q) return suspensions.value
  return suspensions.value.filter((s) => {
    const nick = (s.profile_nickname || '').toLowerCase()
    const reason = (s.reason || '').toLowerCase()
    return nick.includes(q) || reason.includes(q) || s.profile_id.toLowerCase().startsWith(q)
  })
})
const appeals = ref<AppealRow[]>([])
const appealDecisionIds = ref<string[]>([])
const moderationMutationKeys = ref<string[]>([])

function moderationMutationKey(action: string, ...targetParts: Array<string | null | undefined>): string {
  return JSON.stringify([action, ...targetParts.map(part => part || '')])
}

function reportMutationKey(g: Pick<ReportGroup, 'target_type' | 'target_id'>): string {
  return moderationMutationKey('resolve_target_reports', g.target_type, g.target_id)
}

function takedownMutationKey(row: any): string {
  return moderationMutationKey('takedown_content', row?.target_type, row?.target_id)
}

function liftMutationKey(s: { id: string }): string {
  return moderationMutationKey('lift_suspension', s.id)
}

function banMutationKey(targetId: string): string {
  return moderationMutationKey('apply_ban', targetId)
}

function moderationMutationBusy(key: string): boolean {
  return moderationMutationKeys.value.includes(key)
}

function beginModerationMutation(key: string): boolean {
  if (moderationMutationBusy(key)) return false
  moderationMutationKeys.value = [...moderationMutationKeys.value, key]
  return true
}

function endModerationMutation(key: string) {
  moderationMutationKeys.value = moderationMutationKeys.value.filter(value => value !== key)
}

function reportMutationBusy(g: Pick<ReportGroup, 'target_type' | 'target_id'>): boolean {
  return moderationMutationBusy(reportMutationKey(g))
}

function takedownMutationBusy(row: any): boolean {
  return moderationMutationBusy(takedownMutationKey(row))
}

function liftMutationBusy(s: { id: string }): boolean {
  return moderationMutationBusy(liftMutationKey(s))
}

function banMutationBusy(targetId: string): boolean {
  return moderationMutationBusy(banMutationKey(targetId))
}

const warnings = ref<WarningRow[]>([])
// P3.5: the topic list, visible topics or hidden ones.
const communityPosts = ref<CommunityPostRow[]>([])
const topicStatus = ref<'active' | 'hidden'>('active')
// P4.9: every event, newest start first.
const communityEvents = ref<CommunityEventRow[]>([])
const listHasMore = ref<Record<PagedAdminTab, boolean>>({
  suspensions: false,
  appeals: false,
  warnings: false,
  audit: false,
  community_posts: false,
  community_events: false,
})
const listLoadingMore = ref(false)
let listLoadingMoreEpoch = 0
const listOffsets = ref<Record<PagedAdminTab, number>>({
  suspensions: 0,
  appeals: 0,
  warnings: 0,
  audit: 0,
  community_posts: 0,
  community_events: 0,
})

interface UserRow {
  id: string; nickname: string; email: string | null; avatar_url: string | null
  trust_score: number; warning_count: number
  suspension_level: number; suspended_until: string | null; shadow_banned: boolean
  created_at: string
}
const userQuery = ref('')
const userResults = ref<UserRow[]>([])
const userSearched = ref(false)
const userSearching = ref(false)
const userSearchError = ref(false)
const appliedUserQuery = ref('')
const userQueryValid = computed(() => {
  const query = userQuery.value.trim()
  return ADMIN_TOKEN_ID_PATTERN.test(query) || Array.from(query).length >= 2
})
const userQueryTooShort = computed(() => !!userQuery.value.trim() && !userQueryValid.value)

function onUserQueryInput() {
  invalidateAdminRequest('search-users')
  invalidateAdminRequest('linked-accounts')
  // Superseding the request means its guarded finally block can no longer
  // clear this shared flag. Clear it with the invalidation so a changed query
  // never leaves the search button permanently busy.
  userSearching.value = false
  userResults.value = []
  userSearched.value = false
  userSearchError.value = false
  appliedUserQuery.value = ''
  linkedFor.value = null
  linkedAccounts.value = []
  linkedLoading.value = false
}

async function searchUsers() {
  const q = userQuery.value.trim()
  if (!userQueryValid.value) return
  const request = beginAdminRequest('search-users')
  if (!request) return
  // Editing the query while a request is in flight makes that response stale,
  // but it must not leave the shared spinner locked forever. Request ownership
  // controls lifecycle cleanup; query equality only controls result rendering.
  const requestIsLatest = () => isAdminRequestCurrent(request)
  const requestCanApply = () => requestIsLatest() && userQuery.value.trim() === q
  userSearching.value = true
  userResults.value = []
  userSearched.value = false
  userSearchError.value = false
  appliedUserQuery.value = q
  try {
    const rows = await apiGet<UserRow[]>({ resource: 'search_users', q, limit: '50' }, request)
    if (!isStrictAdminRows(rows, isStrictUserRow)) throw new Error('admin_response_invalid')
    if (requestCanApply()) {
      userResults.value = rows.slice(0, USER_SEARCH_LIMIT) as UserRow[]
      userSearched.value = true
      userSearchError.value = false
    }
  } catch (err: any) {
    if (requestCanApply()) {
      userResults.value = []
      userSearched.value = false
      userSearchError.value = true
      showAdminRequestError(err, t('admin.toastLoadFailed'))
    }
  } finally {
    if (requestIsLatest()) userSearching.value = false
  }
}

interface LinkedRow {
  id: string; nickname: string; email: string | null; avatar_url: string | null
  suspension_level: number; shadow_banned: boolean
  shared_devices: number; last_seen: string
}
const linkedFor = ref<string | null>(null)
const linkedAccounts = ref<LinkedRow[]>([])
const linkedLoading = ref(false)

/* ---------- plaza tab (QA8 #7 admin half): pins + banners ---------- */
interface PlazaPostRow {
  id: string; content: string; author_nickname: string; author_id: string
  is_pinned: boolean; is_official: boolean
  like_count: number; comment_count: number
  thumbnail: string | null; created_at: string
}
interface BannerRow {
  id: string; image_url: string; target_url: string | null
  title: string | null; title_en: string | null; title_zh: string | null
  priority: number; active: boolean; is_default: boolean
  start_at: string | null; end_at: string | null; created_at: string
}
const plazaPosts = ref<PlazaPostRow[]>([])
const banners = ref<BannerRow[]>([])
const plazaPostsHasMore = ref(false)
const bannerHasMore = ref(false)
const plazaLoadingMore = ref(false)
let plazaLoadingMoreEpoch = 0
const plazaOffsets = ref({ posts: 0, banners: 0 })
const bannerFormEl = ref<HTMLElement | null>(null)
const bannerSaving = ref(false)
const bannerUploading = ref(false)
const pinMutationIds = ref<string[]>([])
const bannerMutationIds = ref<string[]>([])
const plazaWriteBusy = computed(() => (
  bannerSaving.value
  || bannerUploading.value
  || pinMutationIds.value.length > 0
  || bannerMutationIds.value.length > 0
))
const emptyBannerForm = () => ({ id: '', image_url: '', original_image_url: '', title_zh: '', title_en: '', target_url: '', priority: '0', start_at: '', end_at: '', is_default: false })
const bannerForm = ref(emptyBannerForm())

const bannerStartPickerEl = ref<unknown>(null)
const bannerEndPickerEl = ref<unknown>(null)
useDomKeydown(bannerStartPickerEl, onBannerPickerKeydown)
useDomKeydown(bannerEndPickerEl, onBannerPickerKeydown)

function onBannerPickerKeydown(event: KeyboardEvent) {
  if (event.repeat || (event.key !== 'Enter' && event.key !== ' ')) return
  const picker = event.currentTarget as HTMLElement
  // Native date inputs use the shared application keyboard activation.
  if (picker.querySelector('input[type="date"]')) return
  event.preventDefault()
  picker.click()
}

async function uploadBannerFile(
  file: File,
  request: AdminRequestOwner,
  applyDefinitiveUrl: (url: string) => void | Promise<void>,
): Promise<string> {
  // Reserve before taking the origin-wide transport lock. Concurrent tabs and
  // queued clicks therefore share one durable key before either can dispatch.
  if (file.size <= 0 || file.size > 2 * 1024 * 1024) throw new Error('admin_mutation_invalid')
  if (!adminWritesReady.value) throw new Error('admin_reconciliation_required')
  if (!tabReadIsAuthoritative('plaza')) throw new Error('admin_read_stale')
  if (!isAdminRequestCurrent(request)) throw new AdminSessionChangedError()
  const journalHandle = await runAdminJournalStep(request, async () => (
    reserveAdminIdempotencyKey(
      'banner-upload',
      request.key,
      await file.arrayBuffer(),
    )
  ))
  if (!isAdminRequestCurrent(request)) throw new AdminSessionChangedError()
  return withAdminIdempotencyRequestLock(
    async () => uploadBannerFileLocked(file, request, journalHandle, applyDefinitiveUrl),
  )
}

async function uploadBannerFileLocked(
  file: File,
  request: AdminRequestOwner,
  journalHandle: Awaited<ReturnType<typeof reserveAdminIdempotencyKey>>,
  applyDefinitiveUrl: (url: string) => void | Promise<void>,
): Promise<string> {
  if (!isAdminRequestCurrent(request)) throw new AdminSessionChangedError()
  if (await runAdminJournalStep(request, () => isAdminIdempotencyResolvedOrSuperseded(journalHandle))) {
    lockAdminAfterReplayedOutcome(request)
  }
  if (await runAdminJournalStep(request, () => hasOtherAdminIdempotencyUnacknowledgedOutcome(journalHandle))) {
    lockAdminAfterUnknownOutcome(request)
  }
  if (!isAdminRequestCurrent(request)) throw new AdminSessionChangedError()
  const replayingUnknown = await runAdminJournalStep(
    request,
    () => markAdminIdempotencyDispatchStarted(journalHandle),
  )
  if (!isAdminRequestCurrent(request)) throw new AdminSessionChangedError()
  const idempotencyKey = journalHandle.idempotencyKey
  // The journal atomically reports whether this exact key crossed its durable
  // pre-dispatch marker before. Treat that state as sticky-unknown; merely
  // reusing an earlier reservation is not enough, because it may never have
  // reached transport.
  let sawOutcomeUnknown = replayingUnknown

  for (let attempt = 0; attempt < 2; attempt += 1) {
    const fd = new FormData()
    fd.append('file', file)
    let response: Response
    try {
      response = await platformFetch(apiBase(), {
        method: 'POST',
        headers: {
          'Idempotency-Key': idempotencyKey,
          Authorization: `Bearer ${request.key}`,
        },
        body: fd,
      })
    } catch {
      if (!isAdminRequestCurrent(request)) throw new AdminSessionChangedError()
      sawOutcomeUnknown = true
      if (attempt === 0) continue
      return lockAdminAfterUnknownOutcome(request)
    }
    if (!isAdminRequestCurrent(request)) throw new AdminSessionChangedError()
    if (response.status === 401) {
      if (sawOutcomeUnknown) return lockAdminAfterUnknownOutcome(request)
      await runAdminJournalStep(request, () => releaseAdminIdempotencyKey(journalHandle))
      await runAdminJournalStep(request, () => consumeResolvedAdminIdempotencyKey(journalHandle))
      return lockAdminAfterAuthorizationLoss(request)
    }

    let payload: any
    try {
      payload = await readAdminJson<any>(response)
    } catch {
      if (!isAdminRequestCurrent(request)) throw new AdminSessionChangedError()
      sawOutcomeUnknown = true
      if (attempt === 0) continue
      return lockAdminAfterUnknownOutcome(request)
    }
    if (!isAdminRequestCurrent(request)) throw new AdminSessionChangedError()
    if (response.ok && typeof payload?.data?.url === 'string' && payload.data.url) {
      await runAdminJournalStep(request, () => releaseAdminIdempotencyKey(journalHandle))
      if (replayingUnknown) {
        lockAdminAfterReplayedOutcome(request)
      }
      try {
        if (!isAdminRequestCurrent(request)) throw new AdminSessionChangedError()
        await applyDefinitiveUrl(payload.data.url)
        if (!isAdminRequestCurrent(request)) throw new AdminSessionChangedError()
      } catch (err) {
        // The response is definitive but the privileged result was not safely
        // applied to the current UI. Keep its tombstone for Owner recovery.
        if (isAdminSessionOwnerCurrent(request, false)) lockAdminAfterReplayedOutcome(request)
        throw err
      }
      const acknowledged = await runAdminJournalStep(
        request,
        () => consumeResolvedAdminIdempotencyKey(journalHandle),
      )
      if (!acknowledged) lockAdminAfterUnknownOutcome(request)
      return payload.data.url
    }

    const errorCode = typeof payload?.error === 'string'
      ? payload.error
      : `http_${response.status}`
    if (response.status >= 500) {
      sawOutcomeUnknown = true
      if (attempt === 0) continue
      return lockAdminAfterUnknownOutcome(request)
    }
    if (sawOutcomeUnknown) return lockAdminAfterUnknownOutcome(request)
    if (!DEFINITIVE_ADMIN_NO_COMMIT_ERRORS.has(errorCode)) {
      return lockAdminAfterUnknownOutcome(request)
    }
    await runAdminJournalStep(request, () => releaseAdminIdempotencyKey(journalHandle))
    const acknowledged = await runAdminJournalStep(
      request,
      () => consumeResolvedAdminIdempotencyKey(journalHandle),
    )
    if (!acknowledged) lockAdminAfterUnknownOutcome(request)
    throw new Error(errorCode)
  }
  return lockAdminAfterUnknownOutcome(request)
}

const PLAZA_PAGE = 20

function appendUniqueBy<T>(current: T[], incoming: T[], keyOf: (row: T) => string): T[] {
  const seen = new Set(current.map(keyOf))
  const next = current.slice()
  for (const row of incoming) {
    const key = keyOf(row)
    if (!key || seen.has(key)) continue
    seen.add(key)
    next.push(row)
  }
  return next
}

function resetPlazaLoadingMore() {
  plazaLoadingMoreEpoch += 1
  plazaLoadingMore.value = false
}

function applyPlazaFirstPages(posts: PlazaPostRow[], bs: BannerRow[]) {
  plazaPosts.value = posts.slice(0, PLAZA_PAGE)
  banners.value = bs.slice(0, PLAZA_PAGE)
  plazaOffsets.value = {
    posts: Math.min(posts.length, PLAZA_PAGE),
    banners: Math.min(bs.length, PLAZA_PAGE),
  }
  plazaPostsHasMore.value = posts.length > PLAZA_PAGE
  bannerHasMore.value = bs.length > PLAZA_PAGE
}

async function loadPlaza(owner = captureAdminSessionOwner()) {
  if (!owner) return
  const request = beginAdminRequest('plaza', owner)
  if (!request) return
  resetPlazaLoadingMore()
  beginTabRead('plaza')
  try {
    const [posts, bs] = await Promise.all([
      apiGet<PlazaPostRow[]>({ resource: 'plaza_posts', limit: String(PLAZA_PAGE + 1), offset: '0' }, request),
      apiGet<BannerRow[]>({ resource: 'banners', limit: String(PLAZA_PAGE + 1), offset: '0' }, request),
    ])
    if (!isAdminRequestCurrent(request)) return
    if (
      !isStrictAdminRows(posts, isStrictPlazaPostRow)
      || !isStrictAdminRows(bs, isStrictBannerRow)
    ) throw new Error('admin_response_invalid')
    applyPlazaFirstPages(posts, bs)
    completeTabRead('plaza')
  } catch (err) {
    if (isAdminRequestCurrent(request)) failTabRead('plaza')
    throw err
  }
}

async function loadMorePlaza(kind: 'posts' | 'banners') {
  const hasMore = kind === 'posts' ? plazaPostsHasMore.value : bannerHasMore.value
  if (!hasMore || plazaLoadingMore.value) return
  const owner = captureAdminSessionOwner()
  if (!owner) return
  const request = beginAdminRequest('plaza', owner)
  if (!request) return
  const busyEpoch = ++plazaLoadingMoreEpoch
  plazaLoadingMore.value = true
  beginTabRead('plaza')
  try {
    if (kind === 'posts') {
      const rows = await apiGet<PlazaPostRow[]>({
        resource: 'plaza_posts',
        limit: String(PLAZA_PAGE + 1),
        offset: String(plazaOffsets.value.posts),
      }, request)
      if (!isAdminRequestCurrent(request)) return
      if (!isStrictAdminRows(rows, isStrictPlazaPostRow)) throw new Error('admin_response_invalid')
      const visible = rows.slice(0, PLAZA_PAGE)
      plazaOffsets.value = { ...plazaOffsets.value, posts: plazaOffsets.value.posts + visible.length }
      plazaPosts.value = appendUniqueBy(plazaPosts.value, visible, row => row.id)
      plazaPostsHasMore.value = rows.length > PLAZA_PAGE
    } else {
      const rows = await apiGet<BannerRow[]>({
        resource: 'banners',
        limit: String(PLAZA_PAGE + 1),
        offset: String(plazaOffsets.value.banners),
      }, request)
      if (!isAdminRequestCurrent(request)) return
      if (!isStrictAdminRows(rows, isStrictBannerRow)) throw new Error('admin_response_invalid')
      const visible = rows.slice(0, PLAZA_PAGE)
      plazaOffsets.value = { ...plazaOffsets.value, banners: plazaOffsets.value.banners + visible.length }
      banners.value = appendUniqueBy(banners.value, visible, row => row.id)
      bannerHasMore.value = rows.length > PLAZA_PAGE
    }
    completeTabRead('plaza')
  } catch (err) {
    if (isAdminRequestCurrent(request)) {
      failTabRead('plaza')
      showAdminRequestError(err, t('admin.toastLoadFailed'))
    }
  } finally {
    if (plazaLoadingMoreEpoch === busyEpoch) plazaLoadingMore.value = false
  }
}

async function loadTokens(owner = captureAdminSessionOwner()) {
  if (!owner || !canReadTokens.value) return
  const request = beginAdminRequest('tokens', owner)
  if (!request) return
  beginTabRead('tokens')
  try {
    const inventory = await apiGet<AdminTokenInventory>({ resource: 'tokens' }, request)
    if (!isStrictAdminTokenInventory(inventory)) throw new Error('admin_response_invalid')
    if (isAdminRequestCurrent(request)) {
      adminTokens.value = inventory.tokens
      ownerRecovery.value = inventory.owner_recovery
      completeTabRead('tokens')
    }
  } catch (err) {
    if (isAdminRequestCurrent(request)) failTabRead('tokens')
    throw err
  }
}

function isSafeAuditEvidence(value: string): boolean {
  return value.trim().length > 0
    && value.length <= 200
    && !ADMIN_CONTROL_OR_BIDI_PATTERN.test(value)
}

function restoreTokenRevokeFocus(opener: HTMLElement | null) {
  nextTick(() => {
    if (typeof document === 'undefined') return
    const target = opener && document.contains(opener)
      ? opener
      : document.getElementById('admin-tab-tokens')
    if (typeof target?.focus === 'function') target.focus()
  })
}

function cancelTokenRevoke(restoreFocus = true) {
  if (tokenRevokeBusy.value) return
  const opener = tokenRevokeOpener
  tokenRevokeTarget.value = null
  tokenRevokeCaseId.value = ''
  tokenRevokeApprovalRef.value = ''
  tokenRevokeErrorVisible.value = false
  tokenRevokeFocusField.value = null
  tokenRevokeOwner = null
  tokenRevokeOpener = null
  if (restoreFocus) restoreTokenRevokeFocus(opener)
}

function openTokenRevoke(token: AdminTokenRow, event?: Event) {
  const owner = captureAdminSessionOwner()
  if (!owner || !canReadTokens.value || !tokenActionsReady.value || isCurrentAdminToken(token) || tokenStatus(token) === 'revoked') return
  const eventTarget = event?.currentTarget as HTMLElement | null | undefined
  tokenRevokeOpener = typeof eventTarget?.focus === 'function'
    ? eventTarget
    : (typeof document !== 'undefined'
        ? document.getElementById(`admin-token-revoke-${token.id}`)
        : null) || activeAdminElement()
  tokenRevokeOwner = owner
  tokenRevokeTarget.value = token
  tokenRevokeCaseId.value = ''
  tokenRevokeApprovalRef.value = ''
  tokenRevokeErrorVisible.value = false
  tokenRevokeFocusField.value = null
  focusInvalidTokenRevokeEvidence('case')
}

function focusInvalidTokenRevokeEvidence(field: 'case' | 'approval') {
  tokenRevokeFocusField.value = null
  nextTick(() => {
    tokenRevokeFocusField.value = field
    // uni-app's H5 renderer may put the id on a wrapper rather than its native
    // input. The platform `focus` prop handles mini programs; this fallback
    // makes the same validation recovery deterministic for keyboard users.
    setTimeout(() => {
      if (typeof document === 'undefined') return
      const root = document.getElementById(`admin-token-revoke-${field}`)
      const target = root?.matches('input')
        ? root
        : root?.querySelector<HTMLInputElement>('input')
      target?.focus()
    }, 0)
  })
}

async function confirmTokenRevoke() {
  const token = tokenRevokeTarget.value
  const owner = tokenRevokeOwner
  if (!token || !owner || !isAdminSessionOwnerCurrent(owner) || isCurrentAdminToken(token) || tokenStatus(token) === 'revoked') {
    cancelTokenRevoke()
    return
  }
  const caseId = tokenRevokeCaseId.value.trim()
  const approvalRef = tokenRevokeApprovalRef.value.trim()
  if (!isSafeAuditEvidence(caseId) || !isSafeAuditEvidence(approvalRef)) {
    tokenRevokeErrorVisible.value = true
    focusInvalidTokenRevokeEvidence(isSafeAuditEvidence(caseId) ? 'approval' : 'case')
    return
  }
  if (tokenMutationIds.value.includes(token.id)) return
  tokenMutationIds.value = [...tokenMutationIds.value, token.id]
  try {
    await apiPost({
      action: 'revoke_token',
      token_id: token.id,
      case_id: caseId,
      approval_ref: approvalRef,
    }, owner, async () => {
      if (!isAdminSessionOwnerCurrent(owner)) throw new AdminSessionChangedError()
      await loadTokens(owner)
      if (!isAdminSessionOwnerCurrent(owner)) throw new AdminSessionChangedError()
      tokenMutationIds.value = tokenMutationIds.value.filter(id => id !== token.id)
      cancelTokenRevoke()
    })
    if (isAdminSessionOwnerCurrent(owner)) {
      uni.showToast({ title: t('admin.tokenRevoked'), icon: 'success' })
    }
  } catch (err) {
    showAdminRequestError(err, t('admin.toastUpdateFailed'))
  } finally {
    if (isAdminSessionOwnerCurrent(owner)) {
      tokenMutationIds.value = tokenMutationIds.value.filter(id => id !== token.id)
    }
  }
}

async function togglePin(p: PlazaPostRow) {
  const owner = captureAdminSessionOwner()
  if (!owner || plazaWriteBusy.value) return
  const desiredPinned = !p.is_pinned
  const postId = p.id
  const target = adminPostTarget(p)
  uni.showModal({
    title: desiredPinned ? t('admin.pinPostConfirmTitle') : t('admin.unpinPostConfirmTitle'),
    content: t('admin.plazaChangeConfirmBody', {
      target,
      impact: desiredPinned ? t('admin.pinPostImpact') : t('admin.unpinPostImpact'),
    }),
    confirmText: desiredPinned ? t('admin.pinPost') : t('admin.unpinPost'),
    confirmColor: desiredPinned ? '#527A45' : '#c0392b',
    success: async (res) => {
      if (!res.confirm || !isAdminSessionOwnerCurrent(owner) || plazaWriteBusy.value) return
      pinMutationIds.value = [...pinMutationIds.value, postId]
      try {
        await apiPost(
          { action: 'set_post_pinned', post_id: postId, pinned: desiredPinned },
          owner,
          async () => {
            if (!isAdminSessionOwnerCurrent(owner)) throw new AdminSessionChangedError()
            await loadPlaza(owner)
            if (!isAdminSessionOwnerCurrent(owner)) throw new AdminSessionChangedError()
          },
        )
      } catch (err: any) {
        // Only a refusal made before anything was written reaches the fallback: an unknown
        // outcome, and a reload that fails after the write, lock the console with their own
        // sentence. So the pin did not change, and that is what it says, not that a list
        // failed to load.
        showAdminRequestError(err, t('admin.toastUpdateFailed'))
        if (isAdminSessionOwnerCurrent(owner)) {
          try { await loadPlaza(owner) } catch {}
        }
      } finally {
        if (isAdminSessionOwnerCurrent(owner)) {
          pinMutationIds.value = pinMutationIds.value.filter(id => id !== postId)
        }
      }
    },
  })
}

function adminPrefersReducedMotion(): boolean {
  // #ifdef H5
  return typeof window !== 'undefined'
    && typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  // #endif
  return false
}

function editBanner(b: BannerRow) {
  if (plazaWriteBusy.value) return
  invalidateAdminRequest('banner-upload')
  bannerUploading.value = false
  bannerForm.value = {
    id: b.id, image_url: b.image_url, original_image_url: b.image_url,
    title_zh: b.title_zh || '', title_en: b.title_en || '',
    target_url: b.target_url || '', priority: String(b.priority),
    // timestamptz → date-only for the <picker mode="date"> value; round-trips
    // back through saveBanner's start/end-of-day expansion.
    start_at: campusDateFromIso(b.start_at),
    end_at: campusDateFromIso(b.end_at),
    is_default: !!b.is_default,
  }
  nextTick(() => {
    const reduceMotion = adminPrefersReducedMotion()
    try { uni.pageScrollTo({ selector: '.banner-form', duration: reduceMotion ? 0 : 250 }) } catch {}
    setTimeout(() => {
      const form = bannerFormEl.value
      form?.scrollIntoView?.({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' })
      const first = form?.querySelector<HTMLInputElement>('input')
      ;(first || form)?.focus?.()
    }, 0)
  })
}

function resetBannerForm() {
  invalidateAdminRequest('banner-upload')
  bannerUploading.value = false
  bannerForm.value = emptyBannerForm()
}

function cancelBannerEdit() {
  if (plazaWriteBusy.value) return
  resetBannerForm()
}

function onPickBannerImage() {
  const owner = captureAdminSessionOwner()
  if (!owner || plazaWriteBusy.value) return
  // #ifdef H5
  uni.chooseImage({
    count: 1,
    success: async (res) => {
      const file = (res.tempFiles as File[] | undefined)?.[0]
      if (!file || !isAdminSessionOwnerCurrent(owner)) return
      const request = beginAdminRequest('banner-upload', owner)
      if (!request) return
      bannerUploading.value = true
      try {
        await uploadBannerFile(file, request, (uploadedUrl) => {
          // Applying the URL is part of the durable acknowledgement. If this
          // request lost ownership after the response, leave the resolved
          // tombstone for Owner recovery instead of painting another session.
          if (!isAdminRequestCurrent(request)) throw new AdminSessionChangedError()
          bannerForm.value.image_url = uploadedUrl
        })
      } catch (err: any) {
        if (isAdminRequestCurrent(request)) {
          showAdminRequestError(err, t('admin.toastUpdateFailed'))
        }
      } finally {
        if (isAdminRequestCurrent(request)) bannerUploading.value = false
      }
    },
  })
  // #endif
  // #ifndef H5
  uni.showToast({ title: t('admin.bannerUploadH5Only'), icon: 'none' })
  // #endif
}

async function saveBanner() {
  if (plazaWriteBusy.value || !bannerForm.value.image_url) return
  const owner = captureAdminSessionOwner()
  if (!owner) return
  bannerSaving.value = true
  try {
    const f = bannerForm.value
    await apiPost({
      action: 'upsert_banner',
      ...(f.id ? { id: f.id } : {}),
      ...(!f.id || f.image_url !== f.original_image_url
        ? { image_url: f.image_url }
        : {}),
      title_zh: f.title_zh || null,
      title_en: f.title_en || null,
      target_url: f.target_url || null,
      priority: parseInt(f.priority, 10) || 0,
      // Date pickers represent UIUC campus days, not UTC days. Resolve both
      // boundaries in America/Chicago so evening banners survive until local
      // midnight across CST, CDT and their transition dates.
      start_at: f.start_at ? campusDateBounds(f.start_at).startIso : null,
      end_at: f.end_at ? campusDateBounds(f.end_at).endIso : null,
      is_default: f.is_default,
      ...(f.id ? {} : { active: true }),
    }, owner, async () => {
      if (!isAdminSessionOwnerCurrent(owner)) throw new AdminSessionChangedError()
      await loadPlaza(owner)
      if (!isAdminSessionOwnerCurrent(owner)) throw new AdminSessionChangedError()
      resetBannerForm()
    })
    uni.showToast({ title: t('admin.bannerSaved'), icon: 'success' })
  } catch (err: any) {
    showAdminRequestError(err, t('admin.toastUpdateFailed'))
  } finally {
    if (isAdminSessionOwnerCurrent(owner)) bannerSaving.value = false
  }
}

async function toggleBannerActive(b: BannerRow) {
  const owner = captureAdminSessionOwner()
  if (!owner || plazaWriteBusy.value) return
  const desiredActive = !b.active
  const bannerId = b.id
  const target = adminBannerTarget(b)
  uni.showModal({
    title: desiredActive ? t('admin.bannerEnableConfirmTitle') : t('admin.bannerDisableConfirmTitle'),
    content: t('admin.plazaChangeConfirmBody', {
      target,
      impact: desiredActive ? t('admin.bannerEnableImpact') : t('admin.bannerDisableImpact'),
    }),
    confirmText: desiredActive ? t('admin.bannerEnable') : t('admin.bannerDisable'),
    confirmColor: desiredActive ? '#527A45' : '#c0392b',
    success: async (res) => {
      if (!res.confirm || !isAdminSessionOwnerCurrent(owner) || plazaWriteBusy.value) return
      bannerMutationIds.value = [...bannerMutationIds.value, bannerId]
      try {
        await apiPost(
          { action: 'upsert_banner', id: bannerId, active: desiredActive },
          owner,
          async () => {
            if (!isAdminSessionOwnerCurrent(owner)) throw new AdminSessionChangedError()
            await loadPlaza(owner)
            if (!isAdminSessionOwnerCurrent(owner)) throw new AdminSessionChangedError()
          },
        )
      } catch (err: any) {
        showAdminRequestError(err, t('admin.toastUpdateFailed'))
        if (isAdminSessionOwnerCurrent(owner)) {
          try { await loadPlaza(owner) } catch {}
        }
      } finally {
        if (isAdminSessionOwnerCurrent(owner)) {
          bannerMutationIds.value = bannerMutationIds.value.filter(id => id !== bannerId)
        }
      }
    },
  })
}

function deleteBanner(b: BannerRow) {
  const owner = captureAdminSessionOwner()
  if (!owner || plazaWriteBusy.value) return
  const bannerId = b.id
  const target = adminBannerTarget(b)
  uni.showModal({
    title: t('admin.bannerDelete'),
    content: t('admin.bannerDeleteBody', { target }),
    confirmText: t('admin.bannerDelete'),
    confirmColor: '#c0392b',
    success: async (res) => {
      if (!res.confirm || !isAdminSessionOwnerCurrent(owner) || plazaWriteBusy.value) return
      bannerMutationIds.value = [...bannerMutationIds.value, bannerId]
      try {
        await apiPost(
          { action: 'delete_banner', id: bannerId },
          owner,
          async () => {
            if (!isAdminSessionOwnerCurrent(owner)) throw new AdminSessionChangedError()
            await loadPlaza(owner)
            if (!isAdminSessionOwnerCurrent(owner)) throw new AdminSessionChangedError()
          },
        )
      } catch (err: any) {
        showAdminRequestError(err, t('admin.toastUpdateFailed'))
      } finally {
        if (isAdminSessionOwnerCurrent(owner)) {
          bannerMutationIds.value = bannerMutationIds.value.filter(id => id !== bannerId)
        }
      }
    },
  })
}

async function loadLinked(userId: string) {
  if (linkedFor.value === userId) {
    invalidateAdminRequest('linked-accounts')
    linkedFor.value = null
    linkedAccounts.value = []
    linkedLoading.value = false
    return
  }
  const request = beginAdminRequest('linked-accounts')
  if (!request) return
  const requestIsCurrent = () => isAdminRequestCurrent(request) && linkedFor.value === userId
  linkedFor.value = userId
  linkedLoading.value = true
  linkedAccounts.value = []
  try {
    const rows = await apiGet<LinkedRow[]>({ resource: 'linked_accounts', profile_id: userId }, request)
    if (!isStrictAdminRows(rows, isStrictLinkedRow)) throw new Error('admin_response_invalid')
    if (requestIsCurrent()) linkedAccounts.value = rows
  } catch (err: any) {
    if (requestIsCurrent()) {
      linkedLoading.value = false
      linkedAccounts.value = []
      linkedFor.value = null
      showAdminRequestError(err, t('admin.toastLoadFailed'))
    }
  } finally {
    if (requestIsCurrent()) linkedLoading.value = false
  }
}

async function reloadAppliedUserReviewState(owner: AdminSessionOwner) {
  const query = appliedUserQuery.value.trim()
  if (!query) return

  const linkedTarget = linkedFor.value
  const searchRequest = beginAdminRequest('search-users', owner)
  if (!searchRequest) throw new AdminSessionChangedError()
  const linkedRequest = linkedTarget
    ? beginAdminRequest('linked-accounts', owner)
    : null
  if (linkedTarget && !linkedRequest) throw new AdminSessionChangedError()

  const searchIsCurrent = () => isAdminRequestCurrent(searchRequest)
    && appliedUserQuery.value.trim() === query
  const linkedIsCurrent = () => !!linkedRequest
    && isAdminRequestCurrent(linkedRequest)
    && linkedFor.value === linkedTarget

  userSearching.value = true
  userSearchError.value = false
  if (linkedRequest) linkedLoading.value = true

  try {
    const [rows, linkedRows] = await Promise.all([
      apiGet<UserRow[]>({ resource: 'search_users', q: query, limit: '50' }, searchRequest),
      linkedRequest && linkedTarget
        ? apiGet<LinkedRow[]>({ resource: 'linked_accounts', profile_id: linkedTarget }, linkedRequest)
        : Promise.resolve<LinkedRow[] | null>(null),
    ])
    if (!searchIsCurrent()) throw new AdminSessionChangedError()
    if (!isStrictAdminRows(rows, isStrictUserRow)) throw new Error('admin_response_invalid')
    if (linkedRequest) {
      if (!linkedIsCurrent()) throw new AdminSessionChangedError()
      if (!isStrictAdminRows(linkedRows, isStrictLinkedRow)) throw new Error('admin_response_invalid')
    }

    userResults.value = rows.slice(0, USER_SEARCH_LIMIT) as UserRow[]
    userSearched.value = true
    userSearchError.value = false
    if (linkedRequest) linkedAccounts.value = linkedRows as LinkedRow[]
  } catch (err) {
    if (searchIsCurrent()) userSearchError.value = true
    throw err
  } finally {
    if (searchIsCurrent()) userSearching.value = false
    if (linkedIsCurrent()) linkedLoading.value = false
  }
}

const detailOpen = ref(false)
const detailDialogEl = ref<unknown>(null)
useDomKeydown(detailDialogEl, onDetailDialogKeydown)
const detailLoading = ref(false)
const detailKind = ref<'report' | 'suspension' | ''>('')
const detailRow = ref<any>(null)
const detailError = ref(false)
const detailReports = ref<TargetReportRow[]>([])
const detailReportsError = ref(false)
// The author's earlier sanctions: null until their read answers.
const detailSanctions = ref<SanctionRow[] | null>(null)
const detailSanctionsError = ref(false)
const detailSanctionsExpanded = ref(false)
const shownSanctions = computed(() => (detailSanctions.value || []).slice(0, detailSanctionsExpanded.value ? undefined : 5))
// The panel keeps a report whose content it removed: the report itself is still open.
const detailRemoved = ref(false)
const detailRemovedLineEl = ref<unknown>(null)
// The content stored with a report, as far as the API passes it on for its kind.
const detailSnapshot = computed(() => {
  const snapshot = detailRow.value?.target_snapshot
  return snapshot && typeof snapshot === 'object' ? snapshot : null
})
// A photo or video message stores the path of its file, which is never printed.
const detailSnapshotMedia = computed(() =>
  detailRow.value?.target_type === 'message' && ['image', 'video'].includes(detailSnapshot.value?.message_type))
// Nor is it where nothing was stored with the report. The kind of the message is not known then, and the
// preview has only the first 120 characters: one less than the path of a .webp or .webm file.
const detailPreviewMedia = computed(() => {
  const preview = detailRow.value?.target_preview
  return detailRow.value?.target_type === 'message' && !detailSnapshot.value
    && [[preview, 'image'], [preview, 'video'], [`${preview}p`, 'image'], [`${preview}m`, 'video']]
      .some(([path, kind]) => validChatMediaPath(path, kind))
})
const SNAPSHOT_FIELD_LABELS: Record<string, string> = {
  title: 'publish.titleLabel', description: 'publish.descriptionLabel', content: 'admin.snapshotContent',
}
const detailSnapshotFields = computed(() => {
  const snapshot = detailSnapshot.value
  const kind = detailRow.value?.target_type
  if (!snapshot) return []
  const names = kind === 'item' ? ['title', 'description']
    : kind === 'post' ? (snapshot.title ? ['title', 'content'] : ['content'])
    : kind === 'comment' || kind === 'message' ? ['content'] : []
  return names.map(name => {
    const original = name === 'content' && detailSnapshotMedia.value
      ? t(snapshot.message_type === 'image' ? 'chat.photo' : 'chat.video')
      : typeof snapshot[name] === 'string' ? snapshot[name] : ''
    return {
      name,
      label: SNAPSHOT_FIELD_LABELS[name],
      original,
      translations: Object.entries(snapshot[`${name}_i18n`] || {}).flatMap(([language, value]) =>
        typeof value === 'string' && value !== original ? [{ language, text: value }] : []),
    }
  })
})
const detailSnapshotImages = computed<string[]>(() => {
  const images = detailSnapshot.value?.images
  return Array.isArray(images) ? images.filter((url): url is string => typeof url === 'string' && url !== '') : []
})
function snapshotImageLabel(index: number): string {
  const count = detailSnapshotImages.value.length
  return count > 1 ? `${t('a11y.previewImage')} ${index + 1}/${count}` : t('a11y.previewImage')
}
const detailReportsTotal = computed(() => detailReports.value[0]?.total_count || 0)
const detailReportReasons = computed(() => {
  const counts = new Map<string, number>()
  for (const report of detailReports.value) counts.set(report.reason, (counts.get(report.reason) || 0) + 1)
  return Array.from(counts, ([reason, count]) => ({ reason, count }))
})
// What the panel's resolve buttons close: the queue's group of this target, else the pending reports the panel read.
const detailGroup = computed<Pick<ReportGroup, 'target_type' | 'target_id' | 'pending_count'>>(() => {
  const row = detailKind.value === 'report' ? detailRow.value : null
  if (!row) return { target_type: '', target_id: '', pending_count: 0 }
  const group = reportGroups.value.find(g => g.target_type === row.target_type && g.target_id === row.target_id)
  if (group) return group
  const pending = detailReports.value.filter(report => report.status === 'pending').length
  return { target_type: row.target_type, target_id: row.target_id, pending_count: Math.max(pending, row.status === 'pending' ? 1 : 0) }
})
const detailTargetId = ref('')
let detailDialogOpener: HTMLElement | null = null
const detailTitle = computed(() =>
  detailKind.value === 'report' ? t('admin.reportDetail') :
  detailKind.value === 'suspension' ? t('admin.suspensionDetail') : '')

function activeAdminElement(): HTMLElement | null {
  if (typeof document === 'undefined') return null
  return document.activeElement instanceof HTMLElement ? document.activeElement : null
}

function focusDetailDialog() {
  const dialog = resolveHtmlElement(detailDialogEl.value)
  if (!dialog || typeof dialog.querySelector !== 'function') return
  const first = dialog.querySelector<HTMLElement>('.detail-close')
  ;(first || dialog).focus()
}

function closeDetail(restoreFocus = true) {
  if (!detailOpen.value) return
  const opener = detailDialogOpener
  invalidateAdminRequest('detail')
  detailOpen.value = false
  detailLoading.value = false
  detailError.value = false
  detailReports.value = []
  detailReportsError.value = false
  detailSanctions.value = null
  detailSanctionsError.value = false
  detailSanctionsExpanded.value = false
  detailRemoved.value = false
  detailTargetId.value = ''
  detailDialogOpener = null
  if (!restoreFocus || !opener || typeof opener.focus !== 'function') return
  const giveBack = () => {
    if (typeof document === 'undefined' || document.contains(opener)) opener.focus()
  }
  // A reason dialog still in front keeps the focus until it closes, and then hands it on here.
  if (reasonPrompt.value) reasonFocusHandOff = giveBack
  else nextTick(giveBack)
}

// Which panel is open, '' when none: an answer that arrives with nothing in front of the page closes only the
// panel that was open when its action was confirmed.
function shownPanel(): string {
  return detailOpen.value ? `${detailKind.value}:${detailTargetId.value}` : ''
}
function closeDetailIfStill(panel: string) {
  if (shownPanel() === panel) closeDetail()
}

function onDetailDialogKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    event.preventDefault()
    event.stopPropagation()
    closeDetail()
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
  const current = activeAdminElement()
  const index = current ? focusable.indexOf(current) : -1
  if (event.shiftKey && index <= 0) {
    event.preventDefault()
    focusable[focusable.length - 1].focus()
  } else if (!event.shiftKey && (index === -1 || index === focusable.length - 1)) {
    event.preventDefault()
    focusable[0].focus()
  }
}

watch(detailOpen, (open) => {
  if (open) nextTick(focusDetailDialog)
})

function apiBase(): string {
  // #ifdef H5
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin + '/api/admin'
  }
  // #endif
  return `${BASE_URL}/api/admin`
}

async function readAdminJson<T = any>(response: Response): Promise<T> {
  try {
    return await readBoundedJson<T>(response, {
      maxBytes: MAX_ADMIN_RESPONSE_BYTES,
      timeoutMs: 10_000,
    })
  } catch {
    // Preserve the status-only error for an invalid non-2xx body, but never
    // accept an invalid/oversized success payload as real admin data.
    if (!response.ok) return {} as T
    throw new Error('admin_response_invalid')
  }
}

function isStrictAdminDataEnvelope(value: unknown): value is { data: unknown } {
  return hasExactAdminKeys(value, ['data'])
    && value.data !== null
    && value.data !== undefined
}

async function apiGet<T>(
  params: Record<string, string>,
  owner: AdminSessionOwner = requireAdminSessionOwner(false),
): Promise<T> {
  if (!isAdminReadOwnerCurrent(owner)) throw new AdminSessionChangedError()
  const qs = Object.entries(params)
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join('&')
  let r: Response
  try {
    r = await platformFetch(`${apiBase()}?${qs}`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${owner.key}` },
    })
  } catch (err) {
    if (!isAdminReadOwnerCurrent(owner)) throw new AdminSessionChangedError()
    throw err
  }
  if (!isAdminReadOwnerCurrent(owner)) throw new AdminSessionChangedError()
  updateAdminServerClock(r)
  if (r.status === 401) {
    if (unlocked.value) return lockAdminAfterAuthorizationLoss(owner)
    throw new Error('unauthorized')
  }
  let json: any
  try {
    json = await readAdminJson<any>(r)
  } catch (err) {
    if (!isAdminReadOwnerCurrent(owner)) throw new AdminSessionChangedError()
    throw err
  }
  if (!isAdminReadOwnerCurrent(owner)) throw new AdminSessionChangedError()
  if (!r.ok) throw new Error(json?.error || `http_${r.status}`)
  if (!isStrictAdminDataEnvelope(json)) throw new Error('admin_response_invalid')
  return json.data as T
}

// #ifdef H5
function requireSupportEmailOwner(): AdminSessionOwner {
  const owner = requireAdminSessionOwner(true)
  if (whoami.value?.role !== 'owner') throw new Error('admin_capability_denied')
  return owner
}

async function supportEmailGet(params: Record<string, string>): Promise<unknown> {
  const owner = requireSupportEmailOwner()
  try {
    return await apiGet(params, owner)
  } catch (error) {
    if (isAdminSessionOwnerCurrent(owner) && error instanceof Error && error.message === 'admin_capability_denied') {
      return lockAdminAfterAuthorizationLoss(owner)
    }
    throw error
  }
}

async function sendSupportEmail(payload: SupportReplyPayload): Promise<unknown> {
  const owner = requireSupportEmailOwner()
  // Support email has its own once-only ledger. Never use the mutation journal,
  // generic apiPost retry, or a fresh request ID to recover an uncertain send.
  const response = await platformFetch(apiBase(), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Idempotency-Key': payload.request_id,
      Authorization: `Bearer ${owner.key}`,
    },
    body: JSON.stringify(payload),
  })
  if (!isAdminSessionOwnerCurrent(owner)) throw new AdminSessionChangedError()
  updateAdminServerClock(response)
  if (response.status === 401 || response.status === 403) return lockAdminAfterAuthorizationLoss(owner)
  const json = await readAdminJson<unknown>(response)
  if (!isAdminSessionOwnerCurrent(owner)) throw new AdminSessionChangedError()
  return decodeSupportReplySendResponse(response.status, json, payload.request_id)
}
// #endif

type AdminMutationJournalHandle = Awaited<ReturnType<typeof reserveAdminIdempotencyKey>>

interface AdminMutationReceipt<T> {
  result: T
  journalHandle: AdminMutationJournalHandle
}

// These responses are generated before a business mutation can commit, or by
// a transaction that rolled back atomically. Anything outside this exact list
// is outcome-unknown even if a provider happens to use a 4xx status.
const DEFINITIVE_ADMIN_NO_COMMIT_ERRORS = new Set([
  'admin_capability_denied',
  'admin_mutation_conflict',
  'admin_mutation_invalid',
  'admin_mutation_not_found',
  // P3.5: the API names these before anything is written.
  'official_profile_not_configured',
  'post_not_official_account',
  'post_not_official',
  'post_not_topic',
  // P4.9: refused before the topic is written.
  'event_discussion_closed',
  'bad_json',
  'bad_multipart',
  'body_too_large',
  'content_length_required',
  'invalid_active',
  'invalid_args',
  'invalid_approval_ref',
  'invalid_case_id',
  'invalid_category',
  'invalid_content_length',
  'invalid_default',
  'invalid_decision',
  'invalid_expiry',
  'invalid_hours',
  'invalid_id',
  'invalid_idempotency_key',
  'invalid_image',
  'invalid_image_dimensions',
  'invalid_image_url',
  'invalid_level',
  'invalid_priority',
  'invalid_reason',
  'invalid_role',
  'invalid_schedule',
  'invalid_status',
  'invalid_target_type',
  'invalid_target_url',
  'invalid_title',
  'invalid_token_hash',
  'missing_action',
  'missing_args',
  'missing_file',
  'missing_image_url',
  'rate_limited',
  'request_timeout',
  'appeal_already_decided',
  'self_appeal_decision_forbidden',
  'too_large',
  'unknown_action',
  'unsupported_type',
])

async function acknowledgeAdminMutationReceipts<T>(
  owner: AdminSessionOwner,
  receipts: AdminMutationReceipt<T>[],
  applyDefinitiveResults: (results: T[]) => void | Promise<void>,
): Promise<void> {
  try {
    if (!isAdminSessionOwnerCurrent(owner, false)) throw new AdminSessionChangedError()
    await applyDefinitiveResults(receipts.map(receipt => receipt.result))
    if (!isAdminSessionOwnerCurrent(owner, false)) throw new AdminSessionChangedError()
  } catch (err) {
    // A definitive response is not enough to erase crash-recovery evidence:
    // the caller must first apply or authoritatively reload the affected UI.
    if (isAdminSessionOwnerCurrent(owner, false)) lockAdminAfterReplayedOutcome(owner)
    throw err
  }

  for (const receipt of receipts) {
    const acknowledged = await runAdminJournalStep(
      owner,
      () => consumeResolvedAdminIdempotencyKey(receipt.journalHandle),
    )
    if (!acknowledged) lockAdminAfterUnknownOutcome(owner)
  }
}

async function apiPost<T>(
  body: Record<string, any>,
  owner: AdminSessionOwner,
  applyDefinitiveResult: (result: T) => void | Promise<void>,
): Promise<T> {
  if (!adminWritesReady.value) throw new Error('admin_reconciliation_required')
  if (!tabReadIsAuthoritative(activeTab.value)) throw new Error('admin_read_stale')
  if (!isAdminSessionOwnerCurrent(owner, false)) throw new AdminSessionChangedError()
  const journalHandle = await runAdminJournalStep(owner, () => reserveAdminIdempotencyKey(
    'mutation', owner.key, canonicalAdminMutation(body),
  ))
  if (!isAdminSessionOwnerCurrent(owner, false)) throw new AdminSessionChangedError()
  return withAdminIdempotencyRequestLock(async () => {
    const receipt = await apiPostLocked<T>(body, owner, journalHandle)
    await acknowledgeAdminMutationReceipts(owner, [receipt], async ([result]) => {
      await applyDefinitiveResult(result)
    })
    return receipt.result
  })
}

async function apiPostBatch<T>(
  bodies: Record<string, any>[],
  owner: AdminSessionOwner,
  applyDefinitiveResults: (outcomes: PromiseSettledResult<T>[]) => void | Promise<void>,
): Promise<PromiseSettledResult<T>[]> {
  if (!adminWritesReady.value) throw new Error('admin_reconciliation_required')
  if (!tabReadIsAuthoritative(activeTab.value)) throw new Error('admin_read_stale')
  if (!isAdminSessionOwnerCurrent(owner, false)) throw new AdminSessionChangedError()

  const entries: Array<{ body: Record<string, any>; journalHandle: AdminMutationJournalHandle }> = []
  for (const body of bodies) {
    if (!isAdminSessionOwnerCurrent(owner, false)) throw new AdminSessionChangedError()
    const journalHandle = await runAdminJournalStep(owner, () => reserveAdminIdempotencyKey(
      'mutation', owner.key, canonicalAdminMutation(body),
    ))
    entries.push({ body, journalHandle })
  }

  return withAdminIdempotencyRequestLock(async () => {
    const outcomes: PromiseSettledResult<T>[] = []
    const receipts: AdminMutationReceipt<T>[] = []
    for (const entry of entries) {
      try {
        const receipt = await apiPostLocked<T>(
          entry.body,
          owner,
          entry.journalHandle,
          receipts.map(previous => previous.journalHandle),
        )
        receipts.push(receipt)
        outcomes.push({ status: 'fulfilled', value: receipt.result })
      } catch (reason) {
        // Unknown outcomes and journal failures lock the session. Stop instead
        // of dispatching the rest of a destructive batch under stale state.
        if (!isAdminSessionOwnerCurrent(owner, false)) throw reason
        outcomes.push({ status: 'rejected', reason })
      }
    }
    await acknowledgeAdminMutationReceipts(owner, receipts, async () => {
      await applyDefinitiveResults(outcomes)
    })
    return outcomes
  })
}

async function apiPostLocked<T>(
  body: Record<string, any>,
  owner: AdminSessionOwner,
  journalHandle: AdminMutationJournalHandle,
  allowedBatchReceipts: readonly AdminMutationJournalHandle[] = [],
): Promise<AdminMutationReceipt<T>> {
  if (!isAdminSessionOwnerCurrent(owner, false)) throw new AdminSessionChangedError()
  if (await runAdminJournalStep(owner, () => isAdminIdempotencyResolvedOrSuperseded(journalHandle))) {
    lockAdminAfterReplayedOutcome(owner)
  }
  if (await runAdminJournalStep(owner, () => (
    hasOtherAdminIdempotencyUnacknowledgedOutcome(journalHandle, allowedBatchReceipts)
  ))) {
    lockAdminAfterUnknownOutcome(owner)
  }
  if (!isAdminSessionOwnerCurrent(owner, false)) throw new AdminSessionChangedError()
  const replayingUnknown = await runAdminJournalStep(
    owner,
    () => markAdminIdempotencyDispatchStarted(journalHandle),
  )
  if (!isAdminSessionOwnerCurrent(owner, false)) throw new AdminSessionChangedError()
  const idempotencyKey = journalHandle.idempotencyKey
  let sawOutcomeUnknown = replayingUnknown

  // Retry once with the SAME key. A timeout after PostgreSQL committed is not
  // evidence of failure; the atomic RPC will replay the stored result rather
  // than applying a ban, report change, or banner write twice.
  for (let attempt = 0; attempt < 2; attempt += 1) {
    let r: Response
    try {
      r = await platformFetch(apiBase(), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idempotencyKey,
          Authorization: `Bearer ${owner.key}`,
        },
        body: JSON.stringify(body),
      })
    } catch {
      if (!isAdminSessionOwnerCurrent(owner, false)) throw new AdminSessionChangedError()
      sawOutcomeUnknown = true
      if (attempt === 0) continue
      return lockAdminAfterUnknownOutcome(owner)
    }
    if (!isAdminSessionOwnerCurrent(owner, false)) throw new AdminSessionChangedError()
    if (r.status === 401) {
      if (sawOutcomeUnknown) return lockAdminAfterUnknownOutcome(owner)
      await runAdminJournalStep(owner, () => releaseAdminIdempotencyKey(journalHandle))
      await runAdminJournalStep(owner, () => consumeResolvedAdminIdempotencyKey(journalHandle))
      return lockAdminAfterAuthorizationLoss(owner)
    }

    let json: any
    try {
      json = await readAdminJson<any>(r)
    } catch {
      if (!isAdminSessionOwnerCurrent(owner, false)) throw new AdminSessionChangedError()
      sawOutcomeUnknown = true
      if (attempt === 0) continue
      return lockAdminAfterUnknownOutcome(owner)
    }
    if (!isAdminSessionOwnerCurrent(owner, false)) throw new AdminSessionChangedError()
    if (r.ok) {
      await runAdminJournalStep(owner, () => releaseAdminIdempotencyKey(journalHandle))
      if (replayingUnknown) {
        lockAdminAfterReplayedOutcome(owner)
      }
      return { result: json as T, journalHandle }
    }

    const errorCode = typeof json?.error === 'string' ? json.error : `http_${r.status}`
    if (r.status >= 500) {
      sawOutcomeUnknown = true
      if (attempt === 0) continue
      // Keep the durable key so a later unlock/manual retry of the same
      // logical action can reconcile the unknown result.
      return lockAdminAfterUnknownOutcome(owner)
    }
    if (sawOutcomeUnknown) return lockAdminAfterUnknownOutcome(owner)
    if (!DEFINITIVE_ADMIN_NO_COMMIT_ERRORS.has(errorCode)) {
      return lockAdminAfterUnknownOutcome(owner)
    }
    await runAdminJournalStep(owner, () => releaseAdminIdempotencyKey(journalHandle))
    const acknowledged = await runAdminJournalStep(
      owner,
      () => consumeResolvedAdminIdempotencyKey(journalHandle),
    )
    if (!acknowledged) lockAdminAfterUnknownOutcome(owner)
    throw new Error(errorCode)
  }
  return lockAdminAfterUnknownOutcome(owner)
}

// D-62: the campus import panel's three requests go straight to the API, never through apiPost: they are not
// admin mutations admin_mutation_requests can reconcile, so a journal key would lock the console after a single
// timeout. Importing is idempotent by source key and a refresh is throttled for a minute, so trying again is
// safe and an unknown outcome is only told.
async function postCampus(body: Record<string, unknown>, owner: AdminSessionOwner): Promise<unknown> {
  if (!adminWritesReady.value) throw new Error('admin_reconciliation_required')
  if (!isAdminSessionOwnerCurrent(owner, false)) throw new AdminSessionChangedError()
  let response: Response
  try {
    response = await platformFetch(apiBase(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${owner.key}` },
      body: JSON.stringify(body),
    })
  } catch {
    if (!isAdminSessionOwnerCurrent(owner, false)) throw new AdminSessionChangedError()
    throw new Error('campus_outcome_unknown')
  }
  if (!isAdminSessionOwnerCurrent(owner, false)) throw new AdminSessionChangedError()
  updateAdminServerClock(response)
  if (response.status === 401) return lockAdminAfterAuthorizationLoss(owner)
  let json: any
  try {
    json = await readAdminJson<any>(response)
  } catch {
    throw new Error('campus_outcome_unknown')
  }
  if (!isAdminSessionOwnerCurrent(owner, false)) throw new AdminSessionChangedError()
  if (response.ok) return json
  const code = typeof json?.error === 'string' ? json.error : 'campus_outcome_unknown'
  if (code === 'admin_capability_denied') return lockAdminAfterAuthorizationLoss(owner)
  throw new Error(code)
}

type AdminIdempotencyOutcomeStatus = 'completed' | 'running' | 'not_dispatched'

function applyAdminRecoverySnapshot(
  snapshot: Awaited<ReturnType<typeof inspectAdminIdempotencyRecovery>>,
) {
  adminRecoveryResolvedCount.value = snapshot.resolvedCount
  adminRecoveryUnknownCount.value = snapshot.unknown.length
}

async function reconcileAdminOutcomeJournal(owner: AdminSessionOwner) {
  await withAdminIdempotencyRequestLock(async () => {
    if (!isAdminSessionOwnerCurrent(owner)) throw new AdminSessionChangedError()
    await runAdminJournalStep(owner, () => discardUndispatchedAdminIdempotencyEntries())
    let snapshot = await runAdminJournalStep(owner, () => inspectAdminIdempotencyRecovery())
    if (isAdminSessionOwnerCurrent(owner)) applyAdminRecoverySnapshot(snapshot)

    if (snapshot.unknown.length > 0 && whoami.value?.role === 'owner') {
      for (const entry of snapshot.unknown) {
        if (!isAdminSessionOwnerCurrent(owner)) throw new AdminSessionChangedError()
        const outcome = await apiGet<{ status: AdminIdempotencyOutcomeStatus }>({
          resource: 'idempotency_reconciliation',
          idempotency_key: entry.idempotencyKey,
        }, owner)
        if (
          !outcome
          || !['completed', 'running', 'not_dispatched'].includes(outcome.status)
        ) throw new Error('admin_response_invalid')
        // `not_dispatched` is authoritative only because the database RPC
        // installs a durable fence that rejects any late ledger insert using
        // this UUID. A plain absence result must never reach this branch.
        if (outcome.status === 'completed' || outcome.status === 'not_dispatched') {
          await runAdminJournalStep(owner, () => releaseAdminIdempotencyKey(entry))
        }
      }
      snapshot = await runAdminJournalStep(owner, () => inspectAdminIdempotencyRecovery())
      if (isAdminSessionOwnerCurrent(owner)) applyAdminRecoverySnapshot(snapshot)
    }
  })
}

async function strictReloadAdminState(owner: AdminSessionOwner) {
  if (whoami.value?.role === 'owner') {
    const pendingOnly = reportPendingOnly.value
    const refreshUserReview = !!appliedUserQuery.value.trim()
    const pagedTabs: PagedAdminTab[] = ['suspensions', 'appeals', 'warnings', 'audit', 'community_posts', 'community_events']
    const topicsStatus = topicStatus.value
    const refreshedTabs: TabId[] = [
      'reports', 'plaza', ...pagedTabs, 'tokens',
      ...(refreshUserReview ? ['users' as const] : []),
    ]
    for (const scope of [
      'reports', 'tab-load', 'plaza', 'stats', 'tokens',
      ...(refreshUserReview ? ['search-users', 'linked-accounts'] as const : []),
    ] as AdminRequestScope[]) {
      invalidateAdminRequest(scope)
    }
    loading.value = false
    reportLoadingMore.value = false
    resetListLoadingMore()
    resetPlazaLoadingMore()
    for (const tab of refreshedTabs) beginTabRead(tab)
    statsReadState.value = { ...statsReadState.value, loading: true }
    const failStrictRead = () => {
      if (!isAdminSessionOwnerCurrent(owner)) return
      for (const tab of refreshedTabs) failTabRead(tab)
      const previous = statsReadState.value
      statsReadState.value = {
        ...previous,
        phase: previous.phase === 'ready' ? 'ready' : 'error',
        loading: false,
        stale: previous.phase === 'ready',
      }
    }
    if (refreshUserReview) {
      try {
        await reloadAppliedUserReviewState(owner)
      } catch (err) {
        failStrictRead()
        throw err
      }
    }
    const [
      nextStats,
      nextReports,
      nextSuspensions,
      nextAppeals,
      nextWarnings,
      nextAudit,
      nextPosts,
      nextBanners,
      nextInventory,
      nextTopics,
      nextEvents,
    ] = await Promise.all([
      apiGet<StatsRow>({ resource: 'stats' }, owner),
      // P3.6: the pending view is the queue by longest wait; "all" keeps the grouped list.
      apiGet<ReportGroup[]>(pendingOnly
        ? { resource: 'report_queue', limit: String(REPORTS_PAGE + 1), offset: '0' }
        : { resource: 'reports_grouped', limit: String(REPORTS_PAGE + 1), offset: '0', pending: '0' }, owner),
      apiGet<SuspensionRow[]>({ resource: 'suspensions', limit: String(ADMIN_LIST_PAGE + 1), offset: '0' }, owner),
      apiGet<AppealRow[]>({ resource: 'appeals', limit: String(ADMIN_LIST_PAGE + 1), offset: '0' }, owner),
      apiGet<WarningRow[]>({ resource: 'warnings', limit: String(ADMIN_LIST_PAGE + 1), offset: '0' }, owner),
      apiGet<AuditRow[]>({ resource: 'audit', limit: String(ADMIN_LIST_PAGE + 1), offset: '0' }, owner),
      apiGet<PlazaPostRow[]>({ resource: 'plaza_posts', limit: String(PLAZA_PAGE + 1), offset: '0' }, owner),
      apiGet<BannerRow[]>({ resource: 'banners', limit: String(PLAZA_PAGE + 1), offset: '0' }, owner),
      apiGet<AdminTokenInventory>({ resource: 'tokens' }, owner),
      apiGet<CommunityPostRow[]>({
        resource: 'community_posts', limit: String(ADMIN_LIST_PAGE + 1), offset: '0', status: topicsStatus,
      }, owner),
      apiGet<CommunityEventRow[]>({ resource: 'community_events', limit: String(ADMIN_LIST_PAGE + 1), offset: '0' }, owner),
    ]).catch((err) => {
      failStrictRead()
      throw err
    })
    if (!isAdminSessionOwnerCurrent(owner)) throw new AdminSessionChangedError()
    if (reportPendingOnly.value !== pendingOnly || topicStatus.value !== topicsStatus) {
      failStrictRead()
      throw new Error('admin_read_stale')
    }
    if (
      !isStrictAdminStats(nextStats)
      || !(pendingOnly
        ? isStrictAdminRows(nextReports, isStrictReportQueueRow)
        : isStrictAdminRows(nextReports, isStrictReportGroup))
      || !isStrictAdminRows(nextTopics, isStrictCommunityPostRow)
      || !isStrictAdminRows(nextEvents, isStrictCommunityEventRow)
      || !isStrictAdminRows(nextSuspensions, isStrictSuspensionRow)
      || !isStrictAdminRows(nextAppeals, isStrictAppealRow)
      || !isStrictAdminRows(nextWarnings, isStrictWarningRow)
      || !isStrictAdminRows(nextAudit, isStrictAuditRow)
      || !isStrictAdminRows(nextPosts, isStrictPlazaPostRow)
      || !isStrictAdminRows(nextBanners, isStrictBannerRow)
      || !isStrictAdminTokenInventory(nextInventory)
    ) {
      failStrictRead()
      throw new Error('admin_response_invalid')
    }
    stats.value = nextStats
    statsReadState.value = {
      phase: 'ready', loading: false, stale: false, updatedAt: new Date().toISOString(),
    }
    applyReportsFirstPage(nextReports)
    applyAdminListFirstPage('suspensions', nextSuspensions)
    applyAdminListFirstPage('appeals', nextAppeals)
    applyAdminListFirstPage('warnings', nextWarnings)
    applyAdminListFirstPage('audit', nextAudit)
    applyAdminListFirstPage('community_posts', nextTopics)
    applyAdminListFirstPage('community_events', nextEvents)
    applyPlazaFirstPages(nextPosts, nextBanners)
    adminTokens.value = nextInventory.tokens
    ownerRecovery.value = nextInventory.owner_recovery
    for (const tab of refreshedTabs) completeTabRead(tab)
    return
  }
  await Promise.all([
    loadTab(activeTab.value, owner, true),
    ...(canReadModeration.value ? [loadStats(owner, true)] : []),
    ...(canReadTokens.value && activeTab.value !== 'tokens' ? [loadTokens(owner)] : []),
  ])
  if (!isAdminSessionOwnerCurrent(owner)) throw new AdminSessionChangedError()
}

async function finishAdminRecovery(owner: AdminSessionOwner, acknowledgeResolved: boolean) {
  await withAdminIdempotencyRequestLock(async () => {
    if (!isAdminSessionOwnerCurrent(owner)) throw new AdminSessionChangedError()
    const before = await runAdminJournalStep(owner, () => inspectAdminIdempotencyRecovery())
    if (before.unknown.length > 0) throw new Error('admin_reconciliation_required')
    if (before.resolvedCount > 0 && !acknowledgeResolved) {
      throw new Error('admin_reconciliation_required')
    }

    // Keep writes disabled while an authoritative read is made. Only the
    // explicit acknowledgement path may remove definitive tombstones, and it
    // does so after the read succeeds—not merely because credentials passed.
    await strictReloadAdminState(owner)
    if (acknowledgeResolved) {
      await runAdminJournalStep(owner, () => clearResolvedAdminIdempotencyEntries())
    }
    await runAdminJournalStep(owner, () => discardUndispatchedAdminIdempotencyEntries())
    const after = await runAdminJournalStep(owner, () => inspectAdminIdempotencyRecovery())
    if (after.resolvedCount > 0 || after.unknown.length > 0) {
      applyAdminRecoverySnapshot(after)
      throw new Error('admin_reconciliation_required')
    }
    applyAdminRecoverySnapshot(after)
  })
  if (!isAdminSessionOwnerCurrent(owner)) throw new AdminSessionChangedError()
  adminRecoveryError.value = false
  adminWritesReady.value = true
}

async function retryAdminOutcomeRecovery() {
  if (adminRecoveryBusy.value) return
  const owner = captureAdminSessionOwner()
  if (!owner) return
  adminRecoveryBusy.value = true
  adminRecoveryError.value = false
  try {
    await reconcileAdminOutcomeJournal(owner)
    if (
      isAdminSessionOwnerCurrent(owner)
      && adminRecoveryUnknownCount.value === 0
      && adminRecoveryResolvedCount.value === 0
    ) await finishAdminRecovery(owner, false)
  } catch (err) {
    if (isAdminSessionOwnerCurrent(owner)) {
      adminRecoveryError.value = true
      showAdminRequestError(err, t('admin.outcomeRecoveryFailed'))
    }
  } finally {
    if (isAdminSessionOwnerCurrent(owner)) adminRecoveryBusy.value = false
  }
}

async function acknowledgeAdminOutcomes() {
  if (
    adminRecoveryBusy.value
    || adminRecoveryUnknownCount.value > 0
    || whoami.value?.role !== 'owner'
  ) return
  const owner = captureAdminSessionOwner()
  if (!owner) return
  adminRecoveryBusy.value = true
  adminRecoveryError.value = false
  try {
    await finishAdminRecovery(owner, true)
    if (isAdminSessionOwnerCurrent(owner)) {
      uni.showToast({ title: t('admin.outcomeRecoveryReady'), icon: 'success' })
    }
  } catch (err) {
    if (isAdminSessionOwnerCurrent(owner)) {
      adminRecoveryError.value = true
      showAdminRequestError(err, t('admin.outcomeRecoveryFailed'))
    }
  } finally {
    if (isAdminSessionOwnerCurrent(owner)) adminRecoveryBusy.value = false
  }
}

async function onUnlock() {
  if (checking.value) return
  const candidate = keyInput.value.trim()
  if (!ADMIN_TOKEN_PATTERN.test(candidate)) {
    gateError.value = t('admin.errWrongKey')
    return
  }
  checking.value = true
  const unlockAttempt = ++adminUnlockAttemptEpoch
  gateError.value = ''
  adminSessionEpoch += 1
  adminKey.value = candidate
  // Once submitted, keep the token only in the short-lived session owner.
  // Leaving it in the password input exposes the full value to DOM/accessibility
  // inspection after an unsuccessful unlock.
  keyInput.value = ''
  unlocked.value = false
  resetAdminPrivateState()
  const owner = requireAdminSessionOwner(false)
  try {
    const identity = await apiGet<WhoAmI>({ resource: 'whoami' }, owner)
    if (!isAdminSessionOwnerCurrent(owner, false)) return
    if (!isStrictWhoAmI(identity)) {
      throw new Error('invalid_admin_authorization')
    }
    useAuthoritativeAdminClock(identity.server_now)
    if (identity.expires_at) {
      const expiry = Date.parse(identity.expires_at)
      if (!Number.isFinite(expiry) || expiry <= adminClockNow()) throw new Error('admin_token_expired')
    }
    whoami.value = identity
    const firstAllowedTab = tabList.value[0]?.id
    if (!firstAllowedTab) throw new Error('admin_capability_denied')
    if (!tabList.value.some(tab => tab.id === activeTab.value)) activeTab.value = firstAllowedTab
    unlocked.value = true
    scheduleAdminTokenExpiry(owner, identity.token_id, identity.expires_at)
    adminWritesReady.value = false
    adminRecoveryError.value = false
    try {
      await reconcileAdminOutcomeJournal(owner)
    } catch (recoveryError) {
      if (!isAdminSessionOwnerCurrent(owner)) return
      adminRecoveryError.value = true
      showAdminRequestError(recoveryError, t('admin.outcomeRecoveryFailed'))
    }
    if (!isAdminSessionOwnerCurrent(owner)) return
    await Promise.all([
      loadTab(activeTab.value, owner),
      ...(canReadModeration.value ? [loadStats(owner)] : []),
      ...(canReadTokens.value && activeTab.value !== 'tokens'
        ? [loadTokens(owner).catch(err => showAdminRequestError(err, t('admin.toastLoadFailed')))]
        : []),
    ])
    if (!isAdminSessionOwnerCurrent(owner)) return
    if (!adminRecoveryVisible.value) adminWritesReady.value = true
  } catch (err: any) {
    if (!isAdminSessionOwnerCurrent(owner, false)) return
    gateError.value = err?.message === 'unauthorized'
      ? t('admin.errWrongKey')
      : err?.message === 'admin_token_expired'
        ? t('admin.errTokenExpired')
        : t('admin.errUnlockFailed')
    adminSessionEpoch += 1
    adminKey.value = ''
    unlocked.value = false
    resetAdminPrivateState()
  } finally {
    if (unlockAttempt === adminUnlockAttemptEpoch) checking.value = false
  }
}

function resetAdminPrivateState() {
  invalidateAllAdminRequests()
  // #ifdef H5
  supportReply.value?.clearPrivateState()
  // #endif
  closeReasonPrompt(false)
  clearAdminTokenExpiryTimer()
  adminServerClockBaseMs = null
  adminWallClockBaseMs = null
  adminMonotonicClockBaseMs = null
  adminServerClockSource = 'none'
  adminWritesReady.value = false
  adminRecoveryResolvedCount.value = 0
  adminRecoveryUnknownCount.value = 0
  adminRecoveryBusy.value = false
  adminRecoveryError.value = false
  whoami.value = null
  tabReadStates.value = {
    reports: newAdminReadState(),
    community_posts: newAdminReadState(),
    community_events: newAdminReadState(),
    users: newAdminReadState(),
    plaza: newAdminReadState(),
    suspensions: newAdminReadState(),
    appeals: newAdminReadState(),
    warnings: newAdminReadState(),
    audit: newAdminReadState(),
    tokens: newAdminReadState(),
  }
  statsReadState.value = newAdminReadState()
  stats.value = null
  reports.value = []
  reportGroups.value = []
  reportOffset.value = 0
  reportHasMore.value = false
  reportLoadingMore.value = false
  selectMode.value = false
  selectedKeys.value = []
  bulkResolving.value = false
  suspensions.value = []
  appeals.value = []
  appealDecisionIds.value = []
  moderationMutationKeys.value = []
  warnings.value = []
  auditLog.value = []
  communityPosts.value = []
  communityEvents.value = []
  topicStatus.value = 'active'
  listOffsets.value = { suspensions: 0, appeals: 0, warnings: 0, audit: 0, community_posts: 0, community_events: 0 }
  listHasMore.value = { suspensions: false, appeals: false, warnings: false, audit: false, community_posts: false, community_events: false }
  resetListLoadingMore()
  adminTokens.value = []
  ownerRecovery.value = null
  tokenMutationIds.value = []
  tokenRevokeTarget.value = null
  tokenRevokeCaseId.value = ''
  tokenRevokeApprovalRef.value = ''
  tokenRevokeErrorVisible.value = false
  tokenRevokeFocusField.value = null
  tokenRevokeOwner = null
  tokenRevokeOpener = null
  suspensionQuery.value = ''
  userResults.value = []
  userQuery.value = ''
  userSearched.value = false
  userSearching.value = false
  userSearchError.value = false
  appliedUserQuery.value = ''
  linkedFor.value = null
  linkedAccounts.value = []
  linkedLoading.value = false
  plazaPosts.value = []
  banners.value = []
  plazaOffsets.value = { posts: 0, banners: 0 }
  plazaPostsHasMore.value = false
  bannerHasMore.value = false
  resetPlazaLoadingMore()
  bannerSaving.value = false
  bannerUploading.value = false
  pinMutationIds.value = []
  bannerMutationIds.value = []
  detailOpen.value = false
  detailLoading.value = false
  detailKind.value = ''
  detailRow.value = null
  detailError.value = false
  detailReports.value = []
  detailReportsError.value = false
  detailSanctions.value = null
  detailSanctionsError.value = false
  detailSanctionsExpanded.value = false
  detailRemoved.value = false
  detailTargetId.value = ''
  detailDialogOpener = null
  loading.value = false
  resetBannerForm()
}

// The page's own loading mask (bulk resolving, the read of earlier sanctions): a lock hides it, and only it.
const adminLoading = createOwnedLoading()

function onLogout(expectedOwner?: AdminSessionOwner): boolean {
  if (expectedOwner && !isAdminSessionOwnerCurrent(expectedOwner, false)) return false
  adminSessionEpoch += 1
  adminUnlockAttemptEpoch += 1
  adminKey.value = ''
  keyInput.value = ''
  unlocked.value = false
  checking.value = false
  adminLoading.cancel()
  resetAdminPrivateState()
  return true
}

function lockAdminSessionOnLeave() {
  // Clear a token even if it was only pasted into the gate and never
  // submitted. That value otherwise survives H5 background/foreground cycles.
  keyInput.value = ''
  if (unlocked.value || adminKey.value) onLogout()
}

function onAdminVisibilityChange() {
  // H5 can remain mounted while the browser tab/app is backgrounded. Treat
  // that as leaving the privileged surface so a shared device always requires
  // the token again on return.
  if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
    lockAdminSessionOnLeave()
  }
}

onHide(lockAdminSessionOnLeave)
onUnload(lockAdminSessionOnLeave)
onMounted(() => {
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', onAdminVisibilityChange)
  }
})
onUnmounted(() => {
  if (typeof document !== 'undefined') {
    document.removeEventListener('visibilitychange', onAdminVisibilityChange)
  }
  lockAdminSessionOnLeave()
})

async function loadStats(
  owner = captureAdminSessionOwner(),
  throwOnError = false,
) {
  if (!owner || !canReadModeration.value) return
  const request = beginAdminRequest('stats', owner)
  if (!request) return
  statsReadState.value = { ...statsReadState.value, loading: true }
  try {
    const nextStats = await apiGet<StatsRow>({ resource: 'stats' }, request)
    if (!isStrictAdminStats(nextStats)) throw new Error('admin_response_invalid')
    if (isAdminRequestCurrent(request)) {
      stats.value = nextStats
      statsReadState.value = {
        phase: 'ready', loading: false, stale: false, updatedAt: new Date().toISOString(),
      }
    }
  } catch (err: any) {
    if (isAdminRequestCurrent(request)) {
      const previous = statsReadState.value
      statsReadState.value = {
        ...previous,
        phase: previous.phase === 'ready' ? 'ready' : 'error',
        loading: false,
        stale: previous.phase === 'ready',
      }
      showAdminRequestError(err, t('admin.toastLoadFailed'))
    }
    if (throwOnError) throw err
  }
}

const REPORTS_PAGE = 50
const reportOffset = ref(0)

function applyReportsFirstPage(page: ReportGroup[]) {
  const visible = page.slice(0, REPORTS_PAGE)
  reportGroups.value = visible
  reportOffset.value = visible.length
  reportHasMore.value = page.length > REPORTS_PAGE
}

async function loadReports(
  reset = true,
  request = beginAdminRequest('reports'),
) {
  if (!request) return
  const pendingOnly = reportPendingOnly.value
  beginTabRead('reports')
  if (reset) reportLoadingMore.value = false
  const offset = reset ? 0 : reportOffset.value
  try {
    // P3.6: the pending view is the queue by longest wait; "all" keeps the grouped list.
    const page = (await apiGet<ReportGroup[]>(pendingOnly
      ? { resource: 'report_queue', limit: String(REPORTS_PAGE + 1), offset: String(offset) }
      : { resource: 'reports_grouped', limit: String(REPORTS_PAGE + 1), offset: String(offset), pending: '0' }, request)) || []
    if (!isAdminRequestCurrent(request) || reportPendingOnly.value !== pendingOnly) return
    if (!isStrictAdminRows(page, pendingOnly ? isStrictReportQueueRow : isStrictReportGroup)) throw new Error('admin_response_invalid')
    const visible = page.slice(0, REPORTS_PAGE)
    if (reset) {
      applyReportsFirstPage(page)
    } else {
      reportGroups.value = appendUniqueBy(reportGroups.value, visible, row => `${row.target_type}:${row.target_id}`)
      reportOffset.value = offset + visible.length
      reportHasMore.value = page.length > REPORTS_PAGE
    }
    completeTabRead('reports')
  } catch (err) {
    if (isAdminRequestCurrent(request) && reportPendingOnly.value === pendingOnly) failTabRead('reports')
    throw err
  }
}

async function loadMoreReports() {
  if (reportLoadingMore.value || !reportHasMore.value) return
  const owner = captureAdminSessionOwner()
  if (!owner) return
  const request = beginAdminRequest('reports', owner)
  if (!request) return
  reportLoadingMore.value = true
  try {
    await loadReports(false, request)
  } catch (err: any) {
    if (isAdminRequestCurrent(request)) showAdminRequestError(err, t('admin.toastLoadFailed'))
  } finally {
    if (isAdminRequestCurrent(request)) reportLoadingMore.value = false
  }
}

async function setReportFilter(pendingOnly: boolean) {
  if (reportPendingOnly.value === pendingOnly) return
  const owner = captureAdminSessionOwner()
  if (!owner) return
  reportPendingOnly.value = pendingOnly
  reportGroups.value = []
  reportHasMore.value = false
  updateTabReadState('reports', newAdminReadState())
  const request = beginAdminRequest('reports', owner)
  if (!request) return
  selectMode.value = false
  selectedKeys.value = []
  loading.value = true
  try {
    await loadReports(true, request)
  } catch (err: any) {
    if (isAdminRequestCurrent(request)) showAdminRequestError(err, t('admin.toastLoadFailed'))
  } finally {
    if (isAdminRequestCurrent(request)) loading.value = false
  }
}

const ADMIN_LIST_PAGE = 50

function adminListRows(tab: PagedAdminTab): any[] {
  if (tab === 'suspensions') return suspensions.value
  if (tab === 'appeals') return appeals.value
  if (tab === 'warnings') return warnings.value
  if (tab === 'community_posts') return communityPosts.value
  if (tab === 'community_events') return communityEvents.value
  return auditLog.value
}

function applyAdminListRows(tab: PagedAdminTab, rows: any[]) {
  if (tab === 'suspensions') suspensions.value = rows as SuspensionRow[]
  else if (tab === 'appeals') appeals.value = rows as AppealRow[]
  else if (tab === 'warnings') warnings.value = rows as WarningRow[]
  else if (tab === 'community_posts') communityPosts.value = rows as CommunityPostRow[]
  else if (tab === 'community_events') communityEvents.value = rows as CommunityEventRow[]
  else auditLog.value = rows as AuditRow[]
}

function adminListKey(tab: PagedAdminTab, row: any): string {
  if (tab === 'warnings') return String(row?.profile_id || '')
  return String(row?.id ?? '')
}

function resetListLoadingMore() {
  listLoadingMoreEpoch += 1
  listLoadingMore.value = false
}

function applyAdminListFirstPage(tab: PagedAdminTab, page: any[]) {
  const visible = page.slice(0, ADMIN_LIST_PAGE)
  applyAdminListRows(tab, visible)
  listOffsets.value = { ...listOffsets.value, [tab]: visible.length }
  listHasMore.value = { ...listHasMore.value, [tab]: page.length > ADMIN_LIST_PAGE }
}

async function loadPagedAdminTab(
  tab: PagedAdminTab,
  reset: boolean,
  request: AdminRequestOwner,
) {
  if (reset) resetListLoadingMore()
  beginTabRead(tab)
  const current = adminListRows(tab)
  // The topic list is one of two lists; an answer for the other one is not applied.
  const status = topicStatus.value
  try {
    const page = await apiGet<any[]>({
      resource: tab,
      limit: String(ADMIN_LIST_PAGE + 1),
      offset: String(reset ? 0 : listOffsets.value[tab]),
      ...(tab === 'community_posts' ? { status } : {}),
    }, request)
    if (!isAdminRequestCurrent(request)) return
    if (tab === 'community_posts' && topicStatus.value !== status) return
    if (!isStrictPagedAdminRows(tab, page)) throw new Error('admin_response_invalid')
    const visible = page.slice(0, ADMIN_LIST_PAGE)
    if (reset) {
      applyAdminListFirstPage(tab, page)
    } else {
      applyAdminListRows(tab, appendUniqueBy(current, visible, row => adminListKey(tab, row)))
      listOffsets.value = {
        ...listOffsets.value,
        [tab]: listOffsets.value[tab] + visible.length,
      }
      listHasMore.value = { ...listHasMore.value, [tab]: page.length > ADMIN_LIST_PAGE }
    }
    completeTabRead(tab)
  } catch (err) {
    if (isAdminRequestCurrent(request)) failTabRead(tab)
    throw err
  }
}

async function loadMoreAdminList(tab: PagedAdminTab) {
  if (listLoadingMore.value || !listHasMore.value[tab] || activeTab.value !== tab) return
  const owner = captureAdminSessionOwner()
  if (!owner) return
  const request = beginAdminRequest('tab-load', owner)
  if (!request) return
  const busyEpoch = ++listLoadingMoreEpoch
  listLoadingMore.value = true
  try {
    await loadPagedAdminTab(tab, false, request)
  } catch (err) {
    if (isAdminRequestCurrent(request)) showAdminRequestError(err, t('admin.toastLoadFailed'))
  } finally {
    if (listLoadingMoreEpoch === busyEpoch) listLoadingMore.value = false
  }
}

async function loadTab(
  tab: TabId,
  owner = captureAdminSessionOwner(),
  throwOnError = false,
) {
  if (!owner || !tabList.value.some(candidate => candidate.id === tab)) return
  const tabRequest = beginAdminRequest('tab-load', owner)
  if (!tabRequest) return
  const reportsRequest = tab === 'reports' ? beginAdminRequest('reports', tabRequest) : null
  if (tab === 'reports' && !reportsRequest) return
  const prior = tabReadStates.value[tab]
  loading.value = prior.phase === 'idle'
  if (tab === 'users') beginTabRead('users')
  try {
    if (tab === 'reports') {
      await loadReports(true, reportsRequest)
    } else if (tab === 'plaza') {
      await loadPlaza(tabRequest)
    } else if (tab === 'suspensions' || tab === 'appeals' || tab === 'warnings' || tab === 'audit' || tab === 'community_posts' || tab === 'community_events') {
      await loadPagedAdminTab(tab, true, tabRequest)
    } else if (tab === 'tokens') {
      await loadTokens(tabRequest)
    } else if (tab === 'users') {
      await reloadAppliedUserReviewState(tabRequest)
      if (isAdminRequestCurrent(tabRequest)) completeTabRead('users')
    }
  } catch (err: any) {
    if (isAdminRequestCurrent(tabRequest) && tabReadStates.value[tab].loading) failTabRead(tab)
    if (throwOnError) throw err
    if (isAdminRequestCurrent(tabRequest) && (tab !== 'reports' || isAdminRequestCurrent(reportsRequest))) {
      showAdminRequestError(err, t('admin.toastLoadFailed'))
    }
  } finally {
    if (isAdminRequestCurrent(tabRequest)) loading.value = false
  }
}

type SafeAuditField = 'token_id' | 'admin_token_id' | 'case_id' | 'approval_ref' | 'op' | 'decision' | 'reason'

const auditFieldLabels: Record<SafeAuditField, string> = {
  token_id: 'admin.auditFieldTokenId',
  admin_token_id: 'admin.auditFieldTokenId',
  case_id: 'admin.auditFieldCaseId',
  approval_ref: 'admin.auditFieldApprovalRef',
  op: 'admin.auditFieldOperation',
  decision: 'admin.auditFieldDecision',
  reason: 'admin.auditFieldReason',
}

function boundedAuditField(value: unknown): string | null {
  let raw = ''
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    raw = String(value)
  } else if (Array.isArray(value)) {
    raw = value
      .slice(0, 3)
      .filter(part => typeof part === 'string' || typeof part === 'number' || typeof part === 'boolean')
      .map(String)
      .join(', ')
  } else {
    return null
  }
  const normalized = raw
    .replace(/[\u0000-\u001F\u007F-\u009F\u061C\u200E\u200F\u202A-\u202E\u2066-\u2069]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  if (!normalized) return null
  const characters = Array.from(normalized)
  return characters.length > MAX_AUDIT_FIELD_CHARS
    ? `${characters.slice(0, MAX_AUDIT_FIELD_CHARS).join('')}…`
    : normalized
}

function moderationReasonOrNotify(value: unknown): string | null {
  const reason = typeof value === 'string' ? value.trim() : ''
  if (!reason) {
    uni.showToast({ title: t('admin.reasonRequired'), icon: 'none' })
    return null
  }
  if (reason.length > MAX_ADMIN_REASON_CHARS) {
    uni.showToast({ title: t('admin.reasonTooLong', { n: MAX_ADMIN_REASON_CHARS }), icon: 'none' })
    return null
  }
  if (ADMIN_CONTROL_OR_BIDI_PATTERN.test(reason)) {
    uni.showToast({ title: t('admin.reasonUnsafeCharacters'), icon: 'none', duration: 4000 })
    return null
  }
  return reason
}

function auditDetails(r: AuditRow): Record<string, unknown> {
  return r.details && typeof r.details === 'object' && !Array.isArray(r.details)
    ? r.details
    : {}
}

function auditEvidence(
  details: Record<string, unknown>,
  fields: SafeAuditField[],
): string {
  return fields.flatMap((field) => {
    if (!Object.prototype.hasOwnProperty.call(details, field)) return []
    const value = boundedAuditField(details[field])
    return value ? [`${t(auditFieldLabels[field])}: ${value}`] : []
  }).join(' · ')
}

function withAuditEvidence(summary: string, evidence: string): string {
  return evidence ? `${summary} · ${evidence}` : summary
}

// Kinds and states of reports are shown in words; a value the page does not know keeps its bounded code.
const REPORT_TARGET_KINDS: readonly string[] = ['item', 'user', 'message', 'post', 'comment']
const REPORT_STATES: readonly string[] = ['pending', 'reviewed', 'resolved', 'dismissed']

function reportKindWords(value: unknown): string {
  const kind = boundedAuditField(value)
  return kind && REPORT_TARGET_KINDS.includes(kind) ? t(`admin.kind.${kind}`) : kind || '\u2014'
}

function reportStateWords(value: unknown): string {
  const state = boundedAuditField(value)
  return state && REPORT_STATES.includes(state) ? t(`admin.state.${state}`) : state || '\u2014'
}

// The short id of an audit entry: the first of the ids it names.
function auditShortId(...values: unknown[]): string {
  for (const value of values) {
    const id = boundedAuditField(value)
    if (id) return id.slice(0, 8)
  }
  return '\u2014'
}

function auditBoardWords(value: unknown): string {
  const board = boundedAuditField(value)
  return board && (POST_CATEGORIES as readonly string[]).includes(board) ? t(`plaza.category.${board}`) : board || '\u2014'
}

function fmtAuditEvent(r: AuditRow): string {
  const actor = boundedAuditField(r.actor_nickname)
    || boundedAuditField(r.actor_id)?.slice(0, 8)
    || t('admin.system')
  const target = boundedAuditField(r.target_nickname)
    || boundedAuditField(r.target_id)?.slice(0, 8)
    || '—'
  const details = auditDetails(r)
  const reason = auditEvidence(details, ['reason'])
  switch (r.event_kind) {
    case 'ban_applied':
      if (boundedAuditField(details.level) === '1') {
        return t('admin.audit.warned', { actor, target, reason: boundedAuditField(details.reason) || '\u2014' })
      }
      return t('admin.auditBanApplied', {
        actor,
        target,
        level: boundedAuditField(details.level) || '—',
        reason: boundedAuditField(details.reason) || '—',
      })
    case 'suspension_lifted':
      return t('admin.auditLifted', { actor, target, reason: boundedAuditField(details.reason) || '—' })
    case 'report_status_changed':
      // Closing a whole group records no earlier state.
      if (!boundedAuditField(details.from)) {
        return t('admin.audit.reportsClosed', { actor, id: auditShortId(r.target_id), to: reportStateWords(details.to) })
      }
      return t('admin.auditReportStatus', {
        actor,
        id: boundedAuditField(r.target_id)?.slice(0, 8) || '—',
        from: reportStateWords(details.from),
        to: reportStateWords(details.to),
      })
    case 'content_takedown':
      return withAuditEvidence(t('admin.auditTakedown', {
        actor,
        type: reportKindWords(details.target_type),
        target: boundedAuditField(r.target_id)?.slice(0, 8) || '—',
      }), reason)
    case 'content_restored':
      return withAuditEvidence(t('admin.audit.content_restored', {
        actor,
        type: reportKindWords(details.target_type),
        id: auditShortId(details.post_id, details.event_id, r.target_id),
      }), reason)
    case 'post_lock_changed':
    case 'post_official_changed':
    case 'post_featured_changed': {
      const on = r.event_kind === 'post_lock_changed' ? details.locked
        : r.event_kind === 'post_official_changed' ? details.official
          : details.featured
      // Details that do not say which way it went get the general line.
      if (typeof on !== 'boolean') break
      return withAuditEvidence(t(`admin.audit.${r.event_kind}${on ? '' : '.off'}`, {
        actor,
        id: auditShortId(details.post_id, details.event_id, r.target_id),
      }), reason)
    }
    case 'post_category_changed':
      return withAuditEvidence(t('admin.audit.post_category_changed', {
        actor,
        id: auditShortId(details.post_id, details.event_id, r.target_id),
        from: auditBoardWords(details.from),
        to: auditBoardWords(details.to),
      }), reason)
    // A discussion also names its topic; the sentence is about the event.
    case 'event_hidden':
    case 'event_unhidden':
    case 'event_discussion_created':
      return withAuditEvidence(t(`admin.audit.${r.event_kind}`, {
        actor,
        id: auditShortId(details.event_id, r.target_id),
      }), reason)
    case 'actor_blocked':
      return t('admin.auditActorBlocked', {
        actor,
        table: boundedAuditField(details.table) || '—',
        level: boundedAuditField(details.level) || '—',
      })
    case 'token_issued':
      return withAuditEvidence(
        t('admin.auditTokenIssued', { actor, target }),
        auditEvidence(details, ['token_id', 'case_id', 'approval_ref']),
      )
    case 'token_revoked': {
      const tokenDetails = Object.prototype.hasOwnProperty.call(details, 'token_id')
        ? details
        : { ...details, token_id: details.token_ids }
      return withAuditEvidence(
        t('admin.auditTokenRevoked', { actor, target }),
        auditEvidence(tokenDetails, ['token_id', 'case_id', 'approval_ref']),
      )
    }
    case 'post_pin_changed': {
      const operationDetails = Object.prototype.hasOwnProperty.call(details, 'op')
        ? details
        : {
            ...details,
            op: details.pinned === true
              ? t('admin.auditOperationPinned')
              : details.pinned === false
                ? t('admin.auditOperationUnpinned')
                : undefined,
          }
      return withAuditEvidence(
        t('admin.auditPostPinChanged', {
          actor,
          target: boundedAuditField(details.post_id) || target,
        }),
        auditEvidence(operationDetails, ['op']),
      )
    }
    case 'banner_changed':
      return withAuditEvidence(
        t('admin.auditBannerChanged', {
          actor,
          target: boundedAuditField(details.banner_id) || target,
        }),
        auditEvidence(details, ['op']),
      )
    case 'appeal_decided':
      return withAuditEvidence(
        t('admin.auditAppealDecided', { actor, target }),
        auditEvidence(details, ['decision', 'reason', 'case_id', 'approval_ref']),
      )
    case 'appeal_more_information_requested':
      return withAuditEvidence(
        t('admin.auditAppealMoreInformationRequested', { actor, target }),
        auditEvidence(details, ['reason', 'case_id', 'approval_ref']),
      )
    case 'admin_login':
      return withAuditEvidence(
        t('admin.auditLogin'),
        auditEvidence(details, ['admin_token_id']),
      )
    case 'admin_unauthorized':
      return t('admin.auditUnauthorized')
  }
  return t('admin.auditDefault', { kind: boundedAuditField(r.event_kind) || '\u2014', actor })
}

async function setTab(id: TabId) {
  const owner = captureAdminSessionOwner()
  if (!owner || !tabList.value.some(tab => tab.id === id)) return
  if (id !== 'reports') {
    invalidateAdminRequest('reports')
    reportLoadingMore.value = false
  }
  resetListLoadingMore()
  resetPlazaLoadingMore()
  activeTab.value = id
  await loadTab(id, owner)
}

async function refreshAll() {
  if (loading.value) return
  const owner = captureAdminSessionOwner()
  if (!owner) return
  await Promise.all([
    loadTab(activeTab.value, owner),
    ...(canReadModeration.value ? [loadStats(owner)] : []),
    ...(canReadTokens.value && activeTab.value !== 'tokens'
      ? [loadTokens(owner).catch(err => showAdminRequestError(err, t('admin.toastLoadFailed')))]
      : []),
  ])
}

async function readSanctions(profileId: string, request: AdminRequestOwner): Promise<SanctionRow[]> {
  const rows = await apiGet<unknown>({ resource: 'profile_suspensions', profile_id: profileId }, request)
  if (!isStrictAdminRows(rows, isStrictSanctionRow)) throw new Error('admin_response_invalid')
  return rows
}

function sanctionLine(s: SanctionRow): string {
  const span = s.level === 1 ? fmtTime(s.started_at) : `${fmtTime(s.started_at)} \u2013 ${fmtSuspensionEnd(s.ends_at)}`
  return `L${s.level} \u00b7 ${s.reason} \u00b7 ${span}`
}

async function loadAdminDetail(
  kind: 'report' | 'suspension',
  id: string,
  captureOpener = true,
) {
  const request = beginAdminRequest('detail')
  if (!request) return
  const requestIsCurrent = () => isAdminRequestCurrent(request)
    && detailOpen.value
    && detailKind.value === kind
    && detailTargetId.value === id
  if (captureOpener) detailDialogOpener = activeAdminElement()
  if (detailKind.value !== kind || detailTargetId.value !== id) detailRemoved.value = false
  detailKind.value = kind
  detailTargetId.value = id
  detailRow.value = null
  detailError.value = false
  detailReports.value = []
  detailReportsError.value = false
  detailSanctions.value = null
  detailSanctionsError.value = false
  detailSanctionsExpanded.value = false
  detailLoading.value = true
  detailOpen.value = true
  try {
    const row = await apiGet<any>({ resource: kind, id }, request)
    if (!row || typeof row !== 'object') throw new Error('admin_detail_not_found')
    if (requestIsCurrent()) detailRow.value = row
  } catch (err: any) {
    if (requestIsCurrent()) {
      detailError.value = true
      showAdminRequestError(err, t('admin.toastLoadFailed'))
    }
  } finally {
    if (requestIsCurrent()) detailLoading.value = false
  }
  if (kind !== 'report' || !requestIsCurrent() || !detailRow.value) return
  const row = detailRow.value
  // Beside the report list, not after it.
  const sanctionsRead = row.target_user_id
    ? readSanctions(row.target_user_id, request).then(
      rows => { if (requestIsCurrent()) detailSanctions.value = rows },
      () => { if (requestIsCurrent()) detailSanctionsError.value = true },
    )
    : undefined
  try {
    const rows = await apiGet<unknown>({
      resource: 'target_reports', target_type: row.target_type, target_id: row.target_id, limit: '100',
    }, request)
    if (!isStrictAdminRows(rows, isStrictTargetReportRow)) throw new Error('admin_response_invalid')
    if (requestIsCurrent()) detailReports.value = rows
  } catch {
    if (requestIsCurrent()) detailReportsError.value = true
  }
  await sanctionsRead
}

function retryDetail() {
  if (!detailKind.value || !detailTargetId.value || detailLoading.value) return
  void loadAdminDetail(detailKind.value, detailTargetId.value, false)
}

async function openReportById(id: string) {
  await loadAdminDetail('report', id)
}
function openReport(r: ReportRow) { return openReportById(r.id) }

/* gaps-2: close ALL pending sibling reports on a target in one action,
   behind a confirm (it can touch many rows). */
const selectMode = ref(false)
const selectedKeys = ref<string[]>([])
const bulkResolving = ref(false)
function gKey(g: ReportGroup): string { return g.target_type + ':' + g.target_id }
function isSelected(g: ReportGroup): boolean { return selectedKeys.value.includes(gKey(g)) }
function toggleSelect(g: ReportGroup) {
  if (g.pending_count <= 0) return
  const k = gKey(g)
  const i = selectedKeys.value.indexOf(k)
  if (i >= 0) selectedKeys.value.splice(i, 1)
  else selectedKeys.value.push(k)
}
function toggleSelectMode() {
  selectMode.value = !selectMode.value
  if (!selectMode.value) selectedKeys.value = []
}

function bulkResolve(status: 'resolved' | 'dismissed') {
  const owner = captureAdminSessionOwner()
  if (!owner || bulkResolving.value) return
  const groups = reportGroups.value.filter(g => isSelected(g) && g.pending_count > 0)
  if (!groups.length) return
  const total = groups.reduce((s, g) => s + g.pending_count, 0)
  const previewGroups = groups.slice(0, 3)
  const remainingGroups = groups.length - previewGroups.length
  const targets = previewGroups.map(adminReportTarget).join('\n\n')
  const more = remainingGroups > 0 ? t('admin.confirmMoreTargets', { n: remainingGroups }) : ''
  uni.showModal({
    title: status === 'resolved' ? t('admin.resolveAllConfirmTitle') : t('admin.dismissAllConfirmTitle'),
    content: t('admin.bulkConfirmBody', { groups: groups.length, n: total, targets, more }),
    confirmText: status === 'resolved' ? t('admin.resolve') : t('admin.dismiss'),
    success: async (r) => {
      if (!r.confirm || !isAdminSessionOwnerCurrent(owner) || bulkResolving.value) return
      bulkResolving.value = true
      const loadingOwner = adminLoading.show(t('admin.loading'))
      try {
        const outcomes = await apiPostBatch(groups.map(g => ({
          action: 'resolve_target_reports',
          target_type: g.target_type,
          target_id: g.target_id,
          status,
        })), owner, async () => {
          if (!isAdminSessionOwnerCurrent(owner)) throw new AdminSessionChangedError()
          await Promise.all([loadTab('reports', owner, true), loadStats(owner, true)])
          if (!isAdminSessionOwnerCurrent(owner)) throw new AdminSessionChangedError()
        })
        const failed = outcomes.filter((result): result is PromiseRejectedResult => result.status === 'rejected')
        // What failed only because somebody else had already closed it is done as well.
        const gone = failed.length > 0 && failed.every(result =>
          result.reason instanceof Error && result.reason.message === 'admin_mutation_not_found')
        if (failed.length > 0 && !gone) {
          selectedKeys.value = selectedKeys.value.filter(key =>
            reportGroups.value.some(group => gKey(group) === key && group.pending_count > 0))
          selectMode.value = selectedKeys.value.length > 0
          showAdminRequestError(failed[0].reason, t('admin.toastUpdateFailed'))
        } else {
          uni.showToast(gone ? { title: t('admin.goneSome'), icon: 'none' } : { title: t('admin.toastUpdated'), icon: 'success' })
          selectMode.value = false
          selectedKeys.value = []
        }
      } catch (err: any) {
        showAdminRequestError(err, t('admin.toastUpdateFailed'))
      } finally {
        if (isAdminSessionOwnerCurrent(owner)) {
          bulkResolving.value = false
          adminLoading.hide(loadingOwner)
        }
      }
    },
  })
}

function resolveTargetReports(g: Pick<ReportGroup, 'target_type' | 'target_id' | 'pending_count'>, status: 'resolved' | 'dismissed') {
  const owner = captureAdminSessionOwner()
  const mutationKey = reportMutationKey(g)
  if (!owner || moderationMutationBusy(mutationKey)) return
  uni.showModal({
    title: status === 'resolved' ? t('admin.resolveAllConfirmTitle') : t('admin.dismissAllConfirmTitle'),
    content: t('admin.resolveAllConfirmBody', {
      n: g.pending_count,
      target: adminReportTarget(g),
    }),
    confirmText: status === 'resolved' ? t('admin.resolve') : t('admin.dismiss'),
    success: async (r) => {
      if (!r.confirm || !isAdminSessionOwnerCurrent(owner) || !beginModerationMutation(mutationKey)) return
      // The target's report can open while this runs; a different target keeps its panel.
      const panel = shownPanel()
      // At the answer, a report panel still being read (its target not known yet) reads again and shows the state
      // after it; else the panel of this target closes, or the one open at the confirm.
      const settleDetail = () => detailOpen.value && detailKind.value === 'report' && detailLoading.value && !detailRow.value
        ? loadAdminDetail('report', detailTargetId.value, false)
        : closeDetailIfStill(detailReportFor(g) ? shownPanel() : panel)
      try {
        await apiPost({
          action: 'resolve_target_reports',
          target_type: g.target_type,
          target_id: g.target_id,
          status,
        }, owner, async () => {
          if (!isAdminSessionOwnerCurrent(owner)) throw new AdminSessionChangedError()
          const detailSettled = settleDetail()
          await Promise.all([loadTab('reports', owner, true), loadStats(owner, true), detailSettled])
          if (!isAdminSessionOwnerCurrent(owner)) throw new AdminSessionChangedError()
        })
        if (isAdminSessionOwnerCurrent(owner)) {
          uni.showToast({ title: t('admin.toastUpdated'), icon: 'success' })
        }
      } catch (err: any) {
        if (await goneMeanwhile(err, owner, undefined, undefined, settleDetail)) return
        showAdminRequestError(err, t('admin.toastUpdateFailed'))
      } finally {
        if (isAdminSessionOwnerCurrent(owner)) endModerationMutation(mutationKey)
      }
    },
  })
}

async function openSuspension(s: SuspensionRow | AppealRow) {
  await loadAdminDetail('suspension', s.id)
}

function adminProfileTarget(nickname: string | null | undefined, profileId: string): string {
  return t('admin.profileTarget', {
    name: boundedAuditField(nickname) || '—',
    profileId: boundedAuditField(profileId) || '—',
  })
}

function adminTokenTarget(token: AdminTokenRow): string {
  return t('admin.tokenTarget', {
    name: boundedAuditField(token.admin_name || token.admin_email) || '—',
    tokenId: boundedAuditField(token.id) || '—',
    adminId: boundedAuditField(token.admin_id) || t('admin.tokenAdminDetached'),
  })
}

function adminBannerTarget(banner: BannerRow): string {
  return t('admin.bannerTarget', {
    title: boundedAuditField(banner.title_zh || banner.title_en || banner.title) || '—',
    bannerId: boundedAuditField(banner.id) || '—',
  })
}

function adminPostTarget(post: PlazaPostRow): string {
  return t('admin.postTarget', {
    excerpt: boundedAuditField(post.content) || '—',
    postId: boundedAuditField(post.id) || '—',
  })
}

function adminReportTarget(report: Pick<ReportGroup, 'target_type' | 'target_id'>): string {
  return t('admin.reportTarget', {
    type: reportKindWords(report.target_type),
    targetId: boundedAuditField(report.target_id) || '—',
  })
}

function adminSuspensionTarget(
  nickname: string | null | undefined,
  profileId: string,
  suspensionId: string,
): string {
  return t('admin.suspensionTarget', {
    profile: adminProfileTarget(nickname, profileId),
    suspensionId: boundedAuditField(suspensionId) || '—',
  })
}

function appealDecisionTarget(a: AppealRow): string {
  return adminSuspensionTarget(a.profile_nickname, a.profile_id, a.id)
}

function appealCanLift(a: AppealRow): boolean {
  return !a.lifted_at && !isExpired(a.ends_at)
}

function appealMoreInfoRequestedAt(a: AppealRow): string | null {
  return a.review_status === 'more_information_required' ? a.reviewed_at || null : null
}

async function refreshAppealDecisionState(owner: AdminSessionOwner) {
  await loadTab('appeals', owner, true)
  if (!isAdminSessionOwnerCurrent(owner)) throw new AdminSessionChangedError()
  const suspensionsRequest = beginAdminRequest('tab-load', owner)
  if (!suspensionsRequest) throw new AdminSessionChangedError()
  await loadPagedAdminTab('suspensions', true, suspensionsRequest)
  if (!isAdminSessionOwnerCurrent(owner)) throw new AdminSessionChangedError()
  const auditRequest = beginAdminRequest('tab-load', owner)
  if (!auditRequest) throw new AdminSessionChangedError()
  await loadPagedAdminTab('audit', true, auditRequest)
  if (!isAdminSessionOwnerCurrent(owner)) throw new AdminSessionChangedError()
  await loadStats(owner, true)
  if (!isAdminSessionOwnerCurrent(owner)) throw new AdminSessionChangedError()
}

// Editable uni.showModal uses content as the input value and hides the
// explanation. Keep the impact separate from an intentionally blank reason.
// P3.6 (SPEC 6.10): how long a reported target has waited, as the queue colours it.
function reportWait(g: ReportGroup) {
  return reportWaitLevel(g.oldest_pending_at, Date.now())
}

// P3.5: the topic list and its governance buttons. Marking a topic official and
// putting it under "Start here" are the owner's; the database checks that again.
const canMarkOfficial = computed(() => whoami.value?.role === 'owner')
const topicMutationKey = (p: CommunityPostRow) => `topic:${p.id}`
// Removing a topic from its card shares the lock of a removal from its report.
const topicBusy = (p: CommunityPostRow) => moderationMutationBusy(topicMutationKey(p))
  || takedownMutationBusy({ target_type: 'post', target_id: p.id })
// A topic's title, or the first words of an update.
const topicLine = (p: CommunityPostRow) => Array.from((p.title || p.content).trim()).slice(0, 60).join('')
// SPEC 6.11: the start of the body; the list read cuts it at 200 characters. An update has no title,
// so its line is already the start of its body, and a short one is not printed twice.
const topicExcerpt = (p: CommunityPostRow) => {
  const body = p.content.trim()
  return body === topicLine(p) ? '' : body
}

async function setTopicStatus(status: 'active' | 'hidden') {
  if (topicStatus.value === status) return
  const owner = captureAdminSessionOwner()
  if (!owner) return
  topicStatus.value = status
  communityPosts.value = []
  listHasMore.value = { ...listHasMore.value, community_posts: false }
  updateTabReadState('community_posts', newAdminReadState())
  await loadTab('community_posts', owner)
}

// Every governance action asks for a reason, goes through the journaled POST and then re-reads what it changed.
// readsGone: a target somebody else already handled is told as such and read again.
function governWithReason(
  mutationKey: string,
  label: string,
  content: string,
  change: Record<string, unknown>,
  reread: (owner: AdminSessionOwner) => Promise<unknown>,
  readsGone = false,
) {
  const owner = captureAdminSessionOwner()
  if (!owner || moderationMutationBusy(mutationKey)) return
  showModerationReason({
    title: label,
    content,
    placeholderText: t('admin.governReasonPh'),
    confirmText: label,
    success: async (r) => {
      if (!r.confirm || !isAdminSessionOwnerCurrent(owner) || moderationMutationBusy(mutationKey)) return false
      const reason = moderationReasonOrNotify(r.content)
      if (reason === null) return false
      if (!beginModerationMutation(mutationKey)) return false
      try {
        const result = await apiPost<{ media_restore_pending?: boolean }>({ ...change, reason }, owner, async () => {
          if (!isAdminSessionOwnerCurrent(owner)) throw new AdminSessionChangedError()
          await reread(owner)
          if (!isAdminSessionOwnerCurrent(owner)) throw new AdminSessionChangedError()
        })
        if (!isAdminSessionOwnerCurrent(owner)) return false
        // The topic is back either way; its photos may still be on their way.
        if (result.media_restore_pending) uni.showModal({ title: label, content: t('admin.mediaRestorePending'), showCancel: false })
        else uni.showToast({ title: t('admin.toastGovernDone'), icon: 'success' })
        return true
      } catch (err: any) {
        if (readsGone && await goneMeanwhile(err, owner)) return true
        showAdminRequestError(err, t('admin.toastGovernFailed'))
        return false
      } finally {
        if (isAdminSessionOwnerCurrent(owner)) endModerationMutation(mutationKey)
      }
    },
  })
}
function governTopic(p: CommunityPostRow, label: string, change: Record<string, unknown>) {
  governWithReason(topicMutationKey(p), label, topicLine(p), change, owner => loadTab('community_posts', owner, true))
}
// A hidden reply is shown again from its report, under the same lock as its removal; tab, counts and report are
// read again.
function onRestoreReply(row: any) {
  governWithReason(takedownMutationKey(row), t('admin.restoreContent'), adminReportTarget(row),
    { action: 'restore_content', target_type: 'comment', target_id: row.target_id },
    async owner => {
      if (detailReportFor(row)) detailRemoved.value = false
      await Promise.all([
        loadTab(activeTab.value, owner, true),
        loadStats(owner, true),
        detailReportFor(row) && loadAdminDetail('report', row.id, false),
      ])
      // Restore went with the hidden reply: the panel, still open, takes the focus once the dialog closes.
      if (detailReportFor(row)) reasonFocusHandOff = focusDetailDialog
    }, true)
}
// P4.9: the events list. The discussion topic is the owner's to open, once per
// organization's event; a member's event already has its own topic.
const eventMutationKey = (e: CommunityEventRow) => `event:${e.id}`
const eventBusy = (e: CommunityEventRow) => moderationMutationBusy(eventMutationKey(e))
const eventLine = (e: CommunityEventRow) => Array.from(eventConsoleTitle(e) || e.id).slice(0, 60).join('')
const eventActions = (e: CommunityEventRow) => eventConsoleActions(e, canMarkOfficial.value)
function governEvent(e: CommunityEventRow, label: string, action: 'create_event_discussion' | 'hide_event' | 'unhide_event') {
  const owner = captureAdminSessionOwner()
  const mutationKey = eventMutationKey(e)
  if (!owner || moderationMutationBusy(mutationKey)) return
  showModerationReason({
    title: label,
    content: eventLine(e),
    placeholderText: t('admin.governReasonPh'),
    confirmText: label,
    success: async (r) => {
      if (!r.confirm || !isAdminSessionOwnerCurrent(owner) || moderationMutationBusy(mutationKey)) return false
      const reason = moderationReasonOrNotify(r.content)
      if (reason === null) return false
      if (!beginModerationMutation(mutationKey)) return false
      try {
        await apiPost({ action, event_id: e.id, reason }, owner, async () => {
          if (!isAdminSessionOwnerCurrent(owner)) throw new AdminSessionChangedError()
          await loadTab('community_events', owner, true)
          if (!isAdminSessionOwnerCurrent(owner)) throw new AdminSessionChangedError()
        })
        if (!isAdminSessionOwnerCurrent(owner)) return false
        uni.showToast({ title: t('admin.toastGovernDone'), icon: 'success' })
        return true
      } catch (err: any) {
        showAdminRequestError(err, t('admin.toastGovernFailed'))
        return false
      } finally {
        if (isAdminSessionOwnerCurrent(owner)) endModerationMutation(mutationKey)
      }
    },
  })
}
function onEventDiscussion(e: CommunityEventRow) { governEvent(e, t('admin.openDiscussion'), 'create_event_discussion') }
function onHideEvent(e: CommunityEventRow) { governEvent(e, t('admin.hideEvent'), 'hide_event') }
function onUnhideEvent(e: CommunityEventRow) { governEvent(e, t('admin.unhideEvent'), 'unhide_event') }

// D-62: a campus event is imported by hand. The pasted link is previewed, only a usable preview is imported, and
// an imported row is refreshed one at a time until it ends (api/admin, preview/import/refresh_campus_event).
interface CampusPreviewRow {
  title_en: string; starts_at: string; ends_at: string | null; location: string | null; occurrence_count: number
}
interface CampusPreview {
  status: 'ok' | 'exists' | 'not_found' | 'error'; code: string | null
  calendar: string; pageLink: string; row: CampusPreviewRow | null; skipped: number; token: string | null
}
const CAMPUS_LINK_KEY = 'campus:link'
const CAMPUS_PAGE_LINK = /^https:\/\/calendars\.illinois\.edu\/detail\/[0-9]{1,6}\?eventId=[0-9]{1,12}$/
const campusLink = ref('')
const campusPreview = ref<CampusPreview | null>(null)
const campusLinkBusy = computed(() => moderationMutationBusy(CAMPUS_LINK_KEY))

function campusWhen(value: string | null): string {
  return value ? eventConsoleTime(value, lang.value === 'zh' ? 'zh' : 'en') : ''
}
function campusPreviewWhen(row: CampusPreviewRow): string {
  return [row.starts_at, row.ends_at].map(campusWhen).filter(Boolean).join(' – ')
}

/** What a refusal of the API or an answer of the school is called, by its code; anything else is unknown. */
function campusErrorKey(code: string): string {
  if (code === 'campus_link_invalid') return 'link'
  if (code === 'campus_calendar_not_allowed') return 'calendar'
  if (code === 'bad_ics' || code === 'campus_uid_mismatch' || code === 'campus_unexpected_tz') return 'badIcs'
  if (code === 'too_large') return 'tooLarge'
  if (code === 'campus_too_many_occurrences') return 'tooMany'
  // http_4xx, http_5xx and http_403_edge as much as a bare status: the prefix is what marks the school's answer.
  if (code.startsWith('http_') || ['timeout', 'upstream_redirect', 'unexpected_failure', 'bad_json'].includes(code)) return 'source'
  if (code === 'campus_import_ended' || code === 'campus_refresh_ended') return 'ended'
  if (code === 'campus_refresh_too_soon') return 'tooSoon'
  if (code === 'campus_moderation_block') return 'moderation'
  if (code === 'campus_rate_limited') return 'rateLimited'
  if (code === 'campus_preview_expired') return 'expired'
  if (code === 'campus_unavailable') return 'unavailable'
  return 'unknown'
}
function campusErrorText(code: string): string {
  const key = campusErrorKey(code)
  return key === 'source' ? t('admin.campusErr.source', { code }) : t(`admin.campusErr.${key}`)
}
function isCampusRefusal(code: string): boolean {
  return code.startsWith('campus_') || code === 'rate_limit_unavailable'
}
function campusPreviewNote(preview: CampusPreview): string {
  if (preview.status === 'exists') return t('admin.campusExists')
  if (preview.status === 'not_found') return t('admin.campusNotFoundPreview')
  return campusErrorText(preview.code ?? '')
}

function isCampusPreviewRow(value: unknown): value is CampusPreviewRow {
  return hasExactAdminKeys(value, [
    'all_day', 'content_hash', 'ends_at', 'location', 'occurrence_count', 'review_flag', 'source_updated_at', 'starts_at', 'title_en',
  ])
    && typeof value.title_en === 'string'
    && isAdminIsoTimestamp(value.starts_at)
    && (value.ends_at === null || isAdminIsoTimestamp(value.ends_at))
    && isNullableAdminString(value.location)
    && typeof value.occurrence_count === 'number' && Number.isSafeInteger(value.occurrence_count) && value.occurrence_count > 0
}
function campusPreviewOf(value: unknown): CampusPreview {
  const data = isStrictAdminDataEnvelope(value) && typeof value.data === 'object' ? value.data as Record<string, unknown> : null
  const status = data?.status
  if (!data || (status !== 'ok' && status !== 'exists' && status !== 'not_found' && status !== 'error')) {
    throw new Error('admin_response_invalid')
  }
  if (status === 'ok' && (!isCampusPreviewRow(data.row) || typeof data.preview_token !== 'string')) {
    throw new Error('admin_response_invalid')
  }
  return {
    status,
    code: typeof data.code === 'string' ? data.code : null,
    calendar: typeof data.calendar_name === 'string' ? data.calendar_name : '',
    pageLink: typeof data.page_link === 'string' && CAMPUS_PAGE_LINK.test(data.page_link) ? data.page_link : '',
    row: status === 'ok' ? data.row as CampusPreviewRow : null,
    skipped: typeof data.skipped === 'number' && Number.isSafeInteger(data.skipped) && data.skipped > 0 ? data.skipped : 0,
    token: status === 'ok' ? data.preview_token as string : null,
  }
}
function campusRefreshOf(value: unknown): { status: string; code: string | null; rejected: boolean } {
  const data = isStrictAdminDataEnvelope(value) && typeof value.data === 'object' ? value.data as Record<string, unknown> : null
  if (!data || !['ok', 'not_found', 'error'].includes(data.status as string)) throw new Error('admin_response_invalid')
  return { status: data.status as string, code: typeof data.code === 'string' ? data.code : null, rejected: data.rejected === true }
}

async function reloadCampusEvents(owner: AdminSessionOwner) {
  try {
    await loadTab('community_events', owner, true)
  } catch (err) {
    showAdminRequestError(err, t('admin.toastLoadFailed'))
  }
}
async function onCampusPreview() {
  const owner = captureAdminSessionOwner()
  if (!owner || !beginModerationMutation(CAMPUS_LINK_KEY)) return
  campusPreview.value = null
  try {
    const preview = campusPreviewOf(await postCampus({ action: 'preview_campus_event', link: campusLink.value.trim() }, owner))
    if (isAdminSessionOwnerCurrent(owner)) campusPreview.value = preview
  } catch (err) {
    showAdminRequestError(err, t('admin.campusErr.unknown'))
  } finally {
    if (isAdminSessionOwnerCurrent(owner)) endModerationMutation(CAMPUS_LINK_KEY)
  }
}
async function onCampusImport() {
  const preview = campusPreview.value
  const owner = captureAdminSessionOwner()
  if (!owner || !preview?.token || !beginModerationMutation(CAMPUS_LINK_KEY)) return
  try {
    await postCampus({ action: 'import_campus_event', preview_token: preview.token }, owner)
    if (!isAdminSessionOwnerCurrent(owner)) return
    if (campusPreview.value === preview) {
      campusPreview.value = null
      campusLink.value = ''
    }
    uni.showToast({ title: t('admin.campusImported'), icon: 'success' })
    await reloadCampusEvents(owner)
  } catch (err) {
    showAdminRequestError(err, t('admin.campusErr.unknown'))
  } finally {
    if (isAdminSessionOwnerCurrent(owner)) endModerationMutation(CAMPUS_LINK_KEY)
  }
}
async function onCampusRefresh(e: CommunityEventRow) {
  const owner = captureAdminSessionOwner()
  const mutationKey = eventMutationKey(e)
  if (!owner || !beginModerationMutation(mutationKey)) return
  try {
    const result = campusRefreshOf(await postCampus({ action: 'refresh_campus_event', event_id: e.id }, owner))
    if (!isAdminSessionOwnerCurrent(owner)) return
    uni.showToast(result.status === 'error' ? { title: campusErrorText(result.code ?? ''), icon: 'none' }
      : result.rejected ? { title: t('admin.campusRefreshRejected'), icon: 'none' }
        : { title: t('admin.campusRefreshed'), icon: 'success' })
    await reloadCampusEvents(owner)
  } catch (err) {
    showAdminRequestError(err, t('admin.campusErr.unknown'))
  } finally {
    if (isAdminSessionOwnerCurrent(owner)) endModerationMutation(mutationKey)
  }
}

function onRestoreTopic(p: CommunityPostRow) {
  governTopic(p, t('admin.restoreContent'), { action: 'restore_content', target_type: 'post', target_id: p.id })
}
function onLockTopic(p: CommunityPostRow) {
  governTopic(p, t(p.locked_at ? 'admin.unlockReplies' : 'admin.lockReplies'),
    { action: 'set_post_locked', post_id: p.id, locked: !p.locked_at })
}
function onOfficialTopic(p: CommunityPostRow) {
  // A topic in "Start here" must stay official, so it leaves Start here first.
  if (p.is_official && p.is_featured) {
    uni.showToast({ title: t('admin.unfeatureFirst'), icon: 'none' })
    return
  }
  governTopic(p, t(p.is_official ? 'admin.unsetOfficial' : 'admin.setOfficial'),
    { action: 'set_post_official', post_id: p.id, official: !p.is_official })
}
function onFeatureTopic(p: CommunityPostRow) {
  // Only an official topic can be put under "Start here"; the button says so when it is not.
  if (!p.is_official) return
  governTopic(p, t(p.is_featured ? 'admin.unfeature' : 'admin.feature'),
    { action: 'set_post_featured', post_id: p.id, featured: !p.is_featured })
}
function onMoveTopic(p: CommunityPostRow) {
  if (topicBusy(p)) return
  const boards = POST_CATEGORIES.filter(category => category !== p.category)
  uni.showActionSheet({
    itemList: boards.map(category => t(`plaza.category.${category}`)),
    success: (res) => {
      const category = boards[res.tapIndex]
      if (category) governTopic(p, t('admin.changeBoard'), { action: 'set_post_category', post_id: p.id, category })
    },
  })
}

interface ModerationReasonPrompt {
  title: string
  content: string
  placeholderText: string
  confirmText?: string
  confirmColor?: string
  // true when the request is done and the dialog may close; false keeps the dialog and its reason.
  success: (result: { confirm: boolean; content: string }) => Promise<boolean>
}
const reasonPrompt = ref<ModerationReasonPrompt | null>(null)
const reasonText = ref('')
const reasonSending = ref(false)
const reasonDialogEl = ref<unknown>(null)
let reasonOpener: HTMLElement | null = null
// Where the focus goes when the dialog closes and its opener went away with what the answer changed.
let reasonFocusHandOff: (() => void) | null = null
let reasonFocusEpoch = 0
function showModerationReason(prompt: ModerationReasonPrompt) {
  if (reasonPrompt.value) return
  reasonText.value = ''
  reasonPrompt.value = prompt
  if (typeof document === 'undefined') return
  const epoch = ++reasonFocusEpoch
  nextTick(() => {
    if (epoch !== reasonFocusEpoch || !reasonPrompt.value) return
    // Not earlier: a menu item that led here has only now given focus back to what opened the menu.
    reasonOpener = document.activeElement instanceof HTMLElement ? document.activeElement : null
    resolveHtmlElement(reasonDialogEl.value)?.focus()
  })
}
function closeReasonPrompt(restoreFocus = true) {
  reasonPrompt.value = null
  reasonText.value = ''
  reasonSending.value = false
  const opener = reasonOpener
  const handOff = reasonFocusHandOff
  reasonOpener = null
  reasonFocusHandOff = null
  const epoch = ++reasonFocusEpoch
  nextTick(() => {
    if (!restoreFocus || epoch !== reasonFocusEpoch || typeof document === 'undefined') return
    if (opener && document.contains(opener)) opener.focus()
    else if (handOff) handOff()
    else if (detailOpen.value) focusDetailDialog()
  })
}
// A tap beside the dialog closes it only while nothing is typed. uni-h5 hands the handler copies of target and
// currentTarget, so `.self` never matches there: the tap counts when the element it hit is the mask itself.
function onReasonMaskTap(event: { target?: unknown }) {
  const hit = event.target as { id?: unknown } | null | undefined
  if (hit?.id !== 'admin-reason-mask' || reasonSending.value) return
  if (!reasonText.value.trim()) closeReasonPrompt()
}
async function confirmReasonPrompt() {
  const prompt = reasonPrompt.value
  if (!prompt || reasonSending.value) return
  const content = moderationReasonOrNotify(reasonText.value)
  if (content === null) return
  reasonSending.value = true
  // Its buttons are disabled while it sends: the dialog itself keeps the focus, not the page behind it.
  resolveHtmlElement(reasonDialogEl.value)?.focus()
  try {
    if (await prompt.success({ confirm: true, content }) && reasonPrompt.value === prompt) closeReasonPrompt()
  } finally {
    if (reasonPrompt.value === prompt) reasonSending.value = false
  }
}
useDomKeydown(reasonDialogEl, event => {
  if (event.key === 'Escape') {
    event.preventDefault()
    event.stopPropagation()
    if (!reasonSending.value) closeReasonPrompt()
  } else if (event.key === 'Tab' && typeof document !== 'undefined') {
    const dialog = resolveHtmlElement(reasonDialogEl.value)
    const focusables = Array.from(dialog?.querySelectorAll<HTMLElement>('textarea, button') || [])
    if (!focusables.length) return
    const index = focusables.indexOf(document.activeElement as HTMLElement)
    if (event.shiftKey && index <= 0) {
      event.preventDefault(); focusables[focusables.length - 1].focus()
    } else if (!event.shiftKey && (index < 0 || index === focusables.length - 1)) {
      event.preventDefault(); focusables[0].focus()
    }
  }
})

// The report the panel shows, when it is about this target.
function detailReportFor(target: { target_type?: string; target_id?: string }) {
  return detailOpen.value && detailKind.value === 'report'
    && detailRow.value?.target_type === target.target_type && detailRow.value?.target_id === target.target_id
    ? detailRow.value : null
}
// Somebody else was faster: the target is already handled or gone. Say so and read again. A report about the
// target stays open where it is read, as after a removal; any other panel is left to settleDetail (by default
// the one open now closes).
async function goneMeanwhile(
  err: unknown,
  owner: AdminSessionOwner,
  title = t('admin.goneMeanwhile'),
  target?: { target_type?: string; target_id?: string },
  settleDetail: () => Promise<void> | void = () => closeDetailIfStill(shownPanel()),
): Promise<boolean> {
  if (!(err instanceof Error) || err.message !== 'admin_mutation_not_found' || !isAdminSessionOwnerCurrent(owner)) return false
  const report = target ? detailReportFor(target) : null
  const detailSettled = report ? undefined : settleDetail()
  uni.showToast({ title, icon: 'none' })
  await Promise.all([loadTab(activeTab.value, owner), loadStats(owner), report && showRemovedInDetail(report), detailSettled])
  return true
}
// After a removal, or a sanction given while it is shown, the panel reads its report again and keeps it open.
let removedLineFocusOwed = false
async function showRemovedInDetail(row: { id: string } | null) {
  if (!row || !detailOpen.value || detailKind.value !== 'report' || detailTargetId.value !== row.id) return
  detailRemoved.value = true
  removedLineFocusOwed = true
  await loadAdminDetail('report', row.id, false)
}
// Once that report stands again and no reason is asked for, the line saying what is left takes the focus, once
// per removal or sanction: a dialog closed later gives the focus back to its opener.
watch(() => detailRemoved.value && !!detailRow.value && !detailLoading.value && !reasonPrompt.value, ready => {
  if (!ready || !removedLineFocusOwed) return
  removedLineFocusOwed = false
  nextTick(() => {
    const line = resolveHtmlElement(detailRemovedLineEl.value)
    if (!line) return
    line.scrollIntoView({ block: 'center' })
    line.focus({ preventScroll: true })
  })
})

function onDecideAppeal(a: AppealRow, decision: AppealDecision) {
  const owner = captureAdminSessionOwner()
  if (!owner || appealDecisionIds.value.includes(a.id)) return
  const canLift = appealCanLift(a)
  showModerationReason({
    title: decision === 'accepted'
      ? t('admin.appealAcceptConfirmTitle')
      : decision === 'denied'
        ? t('admin.appealDenyConfirmTitle')
        : t('admin.appealMoreInfoConfirmTitle'),
    content: decision === 'accepted'
      ? t(canLift ? 'admin.appealAcceptConfirmBody' : 'admin.appealAcceptInactiveConfirmBody', {
          target: appealDecisionTarget(a),
        })
      : decision === 'denied'
        ? t(canLift ? 'admin.appealDenyConfirmBody' : 'admin.appealDenyInactiveConfirmBody', {
            target: appealDecisionTarget(a),
          })
        : t('admin.appealMoreInfoConfirmBody', { target: appealDecisionTarget(a) }),
    placeholderText: t('admin.appealDecisionReasonPh'),
    confirmText: decision === 'accepted'
      ? t('admin.appealAcceptConfirm')
      : decision === 'denied'
        ? t('admin.appealDenyConfirm')
        : t('admin.appealMoreInfoConfirm'),
    confirmColor: decision === 'accepted'
      ? '#527A45'
      : decision === 'denied'
        ? '#c0392b'
        : '#4A6178',
    success: async (r) => {
      if (!r.confirm || !isAdminSessionOwnerCurrent(owner) || appealDecisionIds.value.includes(a.id)) return false
      const reason = moderationReasonOrNotify(r.content)
      if (reason === null) return false
      appealDecisionIds.value = [...appealDecisionIds.value, a.id]
      try {
        await apiPost(
          {
            action: 'decide_appeal',
            suspension_id: a.id,
            decision,
            reason,
          },
          owner,
          async () => {
            if (!isAdminSessionOwnerCurrent(owner)) throw new AdminSessionChangedError()
            closeDetail()
            await refreshAppealDecisionState(owner)
          },
        )
        if (isAdminSessionOwnerCurrent(owner)) {
          uni.showToast({
            title: decision === 'accepted'
              ? t('admin.appealAccepted')
              : decision === 'denied'
                ? t('admin.appealDenied')
                : t('admin.appealMoreInfoSaved'),
            icon: decision === 'more_information_required' ? 'none' : 'success',
            duration: decision === 'more_information_required' ? 5000 : 2000,
          })
        }
        return true
      } catch (err) {
        if (!isAdminSessionOwnerCurrent(owner)) return false
        // Somebody else decided first: the reason has nothing left to decide.
        if (err instanceof Error && err.message === 'appeal_already_decided') {
          try {
            await refreshAppealDecisionState(owner)
            if (isAdminSessionOwnerCurrent(owner)) {
              uni.showToast({ title: t('admin.appealAlreadyDecided'), icon: 'none', duration: 4000 })
            }
          } catch (refreshError) {
            showAdminRequestError(refreshError, t('admin.appealAlreadyDecidedRefreshFailed'))
          }
          return true
        }
        showAdminRequestError(err, t('admin.appealDecisionFailed'))
        return false
      } finally {
        if (isAdminSessionOwnerCurrent(owner)) {
          appealDecisionIds.value = appealDecisionIds.value.filter(id => id !== a.id)
        }
      }
    },
  })
}

/* Open-target navigation from report detail. Map each target_type to the
   page that renders it in the consumer app. comment + message have no
   dedicated viewer: a reply opens its topic, at the reply while it is shown,
   and messages are labelled not-viewable (admin can still see the preview
   in the report detail sheet). */
function canOpenTarget(row: any): boolean {
  if (!row) return false
  if (row.target_type === 'item' || row.target_type === 'post') return !!row.target_id
  if (row.target_type === 'user') return !!row.target_id
  if (row.target_type === 'comment') return !!row.target_reply
  return false
}

function previewThumb(url: string, urls: string[] = [url]) {
  if (!url) return
  uni.previewImage({ urls, current: url })
}

function openTarget(row: any) {
  closeDetail(false)
  if (row.target_type === 'item') {
    uni.navigateTo({ url: `/pages/detail/index?id=${row.target_id}` })
  } else if (row.target_type === 'post') {
    uni.navigateTo({ url: `/pages/post/index?id=${row.target_id}` })
  } else if (row.target_type === 'user') {
    uni.navigateTo({ url: `/pages/seller/index?id=${row.target_id}` })
  } else if (row.target_type === 'comment' && row.target_reply) {
    const reply = row.target_reply.status === 'active'
      ? `&reply_at=${encodeURIComponent(row.target_reply.created_at)}`
      : ''
    uni.navigateTo({ url: `/pages/post/index?id=${encodeURIComponent(row.target_reply.post_id)}${reply}` })
  } else {
    uni.showToast({ title: t('admin.cannotOpenTarget'), icon: 'none' })
  }
}

/* Per-content takedown (gaps-1). Only item/post have a status soft-hide today
   (comments need a schema change — deferred), so the button is gated to those.
   Destructive → behind a confirm, like ban/lift. */
function canTakedown(row: any): boolean {
  return !!row && !!row.target_id && (row.target_type === 'item' || row.target_type === 'post' || row.target_type === 'comment')
}

function onTakedownContent(row: any) {
  const owner = captureAdminSessionOwner()
  const mutationKey = takedownMutationKey(row)
  if (!owner || moderationMutationBusy(mutationKey)) return
  showModerationReason({
    title: t('admin.takedownConfirmTitle'),
    // In a list of cards an id alone does not say which one is meant.
    content: (row.title ? `${row.title}\n` : '') + t('admin.takedownConfirmBody', {
      type: reportKindWords(row.target_type),
      id: boundedAuditField(row.target_id) || '—',
    }),
    placeholderText: t('admin.takedownReasonPh'),
    confirmText: t('admin.takedownConfirm'),
    confirmColor: '#c0392b',
    success: async (r) => {
      if (!r.confirm || !isAdminSessionOwnerCurrent(owner) || moderationMutationBusy(mutationKey)) return false
      const reason = moderationReasonOrNotify(r.content)
      if (reason === null) return false
      if (!beginModerationMutation(mutationKey)) return false
      try {
        const result = await apiPost<{ media_cleanup_pending?: boolean; media_cache_pending?: boolean }>({
          action: 'takedown_content',
          target_type: row.target_type,
          target_id: row.target_id,
          reason,
        }, owner, async () => {
          if (!isAdminSessionOwnerCurrent(owner)) throw new AdminSessionChangedError()
          // A report whose content this was stays open where it is read: it still has to be resolved.
          const report = detailReportFor(row)
          if (report) await showRemovedInDetail(report)
          else closeDetail()
          await Promise.all([loadTab(activeTab.value, owner, true), loadStats(owner, true)])
          if (!isAdminSessionOwnerCurrent(owner)) throw new AdminSessionChangedError()
        })
        if (isAdminSessionOwnerCurrent(owner)) {
          if (result.media_cleanup_pending) {
            uni.showModal({
              title: t('admin.takedownMediaPendingTitle'),
              content: t('admin.takedownMediaPendingBody'),
              showCancel: false,
            })
          } else if (result.media_cache_pending) {
            uni.showModal({
              title: t('admin.toastTakedownDone'),
              content: t('admin.takedownCachePendingBody'),
              showCancel: false,
            })
          } else {
            uni.showToast({ title: t('admin.toastTakedownDone'), icon: 'success' })
          }
        }
        return true
      } catch (err: any) {
        // Somebody else has removed it since the list was read: a report about it stays open where it is read.
        if (await goneMeanwhile(err, owner, t('admin.toastContentGone'), row)) return true
        showAdminRequestError(err, t('admin.toastTakedownFailed'))
        return false
      } finally {
        if (isAdminSessionOwnerCurrent(owner)) endModerationMutation(mutationKey)
      }
    },
  })
}

function openUser(userId: string) {
  if (!userId) return
  closeDetail(false)
  uni.navigateTo({ url: `/pages/seller/index?id=${userId}` })
}

function onLiftSuspension(s: {
  id: string
  profile_id?: string
  profile_nickname?: string | null
  ends_at?: string | null
}) {
  const owner = captureAdminSessionOwner()
  const mutationKey = liftMutationKey(s)
  if (!owner || moderationMutationBusy(mutationKey) || (s.ends_at && isExpired(s.ends_at))) return
  const target = adminSuspensionTarget(s.profile_nickname, s.profile_id || '—', s.id)
  showModerationReason({
    title: t('admin.liftConfirmTitle'),
    content: t('admin.liftConfirmBody', { target }),
    placeholderText: t('admin.liftReasonPh'),
    confirmText: t('admin.liftConfirm'),
    success: async (r) => {
      if (!r.confirm || !isAdminSessionOwnerCurrent(owner) || moderationMutationBusy(mutationKey)) return false
      const reason = moderationReasonOrNotify(r.content)
      if (reason === null) return false
      if (!beginModerationMutation(mutationKey)) return false
      try {
        await apiPost(
          { action: 'lift_suspension', suspension_id: s.id, reason },
          owner,
          async () => {
            if (!isAdminSessionOwnerCurrent(owner)) throw new AdminSessionChangedError()
            closeDetail()
            await Promise.all([loadTab(activeTab.value, owner, true), loadStats(owner, true)])
            if (!isAdminSessionOwnerCurrent(owner)) throw new AdminSessionChangedError()
          },
        )
        if (isAdminSessionOwnerCurrent(owner)) {
          uni.showToast({ title: t('admin.toastLifted'), icon: 'success' })
        }
        return true
      } catch (err: any) {
        if (await goneMeanwhile(err, owner)) return true
        showAdminRequestError(err, t('admin.toastLiftFailed'))
        return false
      } finally {
        if (isAdminSessionOwnerCurrent(owner)) endModerationMutation(mutationKey)
      }
    },
  })
}

function onBanPrompt(targetId: string, nickname?: string) {
  const owner = captureAdminSessionOwner()
  const mutationKey = banMutationKey(targetId)
  if (!owner || moderationMutationBusy(mutationKey)) return
  uni.showActionSheet({
    itemList: [
      t('admin.banL1'),
      t('admin.banL2'),
      t('admin.banL3'),
      t('admin.banL4'),
      t('admin.banL5'),
    ],
    success: async (a) => {
      if (!isAdminSessionOwnerCurrent(owner)) return
      const level = a.tapIndex + 1
      const warning = level === 1
      const target = adminProfileTarget(nickname, targetId)
      // A scope of its own: this read cancels none of the panel's.
      const request = beginAdminRequest('sanctions', owner)
      if (!request) return
      let restriction = ''
      const loadingOwner = adminLoading.show(t('admin.loading'))
      try {
        const inForce = (await readSanctions(targetId, request))
          .find(s => s.level >= 2 && !s.lifted_at && !isExpired(s.ends_at))
        if (inForce) restriction = t('admin.alreadyRestricted', { level: inForce.level, time: fmtSuspensionEnd(inForce.ends_at) })
      } catch {
        restriction = `\n${t('admin.sanctionsFailed')}`
      } finally {
        // The dialog opens once the mask is gone; opened under it, it could not be reached.
        await adminLoading.hide(loadingOwner)
      }
      if (!isAdminRequestCurrent(request)) return
      showModerationReason({
        title: t(warning ? 'admin.warnConfirmTitle' : 'admin.banConfirmTitle'),
        content: t('admin.banConfirmBody', {
          target,
          impact: t(`admin.banL${level}`),
        }) + restriction,
        placeholderText: t(warning ? 'admin.warnReasonPh' : 'admin.banReasonPh'),
        confirmText: warning ? t('admin.warnConfirm') : undefined,
        success: async (r) => {
          if (!r.confirm || !isAdminSessionOwnerCurrent(owner) || moderationMutationBusy(mutationKey)) return false
          const reason = moderationReasonOrNotify(r.content)
          if (reason === null) return false
          if (!beginModerationMutation(mutationKey)) return false
          try {
            await apiPost({
              action: 'apply_ban',
              target_id: targetId,
              level,
              reason,
              category: 'admin',
            }, owner, async () => {
              if (!isAdminSessionOwnerCurrent(owner)) throw new AdminSessionChangedError()
              if (detailRemoved.value) await showRemovedInDetail(detailRow.value)
              else closeDetail()
              await Promise.all([loadTab(activeTab.value, owner, true), loadStats(owner, true)])
              if (!isAdminSessionOwnerCurrent(owner)) throw new AdminSessionChangedError()
            })
            if (isAdminSessionOwnerCurrent(owner)) {
              uni.showToast({ title: t(warning ? 'admin.toastWarned' : 'admin.toastBanApplied'), icon: 'success' })
            }
            return true
          } catch (err: any) {
            showAdminRequestError(err, t(warning ? 'admin.toastWarnFailed' : 'admin.toastBanFailed'))
            return false
          } finally {
            if (isAdminSessionOwnerCurrent(owner)) endModerationMutation(mutationKey)
          }
        },
      })
    },
  })
}

function fmtTime(iso: string | null | undefined): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (isNaN(d.getTime())) return iso
  return d.toLocaleString()
}

function fmtSuspensionEnd(endsAt: string | null | undefined): string {
  return !endsAt || isPermanentSuspensionEnd(endsAt) ? t('admin.permanent') : fmtTime(endsAt)
}

function isExpired(endsAt: string | null): boolean {
  if (!endsAt) return false
  const t = new Date(endsAt).getTime()
  return !isNaN(t) && t <= adminClockNow()
}

</script>

<style lang="scss" scoped>
.reason-mask { position: fixed; inset: 0; z-index: 1200; background: rgba(0,0,0,.38); display: flex; align-items: center; justify-content: center; padding: 20px; box-sizing: border-box; }
.reason-dialog { width: 100%; max-width: 520px; max-height: 85vh; overflow-y: auto; background: var(--surface); border-radius: 20px; padding: 24px; box-sizing: border-box; box-shadow: var(--shadow-float); animation: reasonEnter 180ms ease-out both; }
.reason-title { display: block; color: var(--ink); font-size: 20px; font-weight: 650; }
.reason-impact { display: block; color: var(--ink-soft); white-space: pre-wrap; overflow-wrap: anywhere; line-height: 1.6; margin: 16px 0 24px; }
.reason-label { display: block; color: var(--ink-soft); font-size: 13px; margin-bottom: 8px; }
.reason-input { width: 100%; height: 100px; padding: 12px; box-sizing: border-box; border-radius: 12px; background: var(--bg-subtle); color: var(--ink); font-size: 16px; line-height: 1.5; }
.reason-actions { display: flex; gap: 12px; margin-top: 20px; }
.reason-cancel, .reason-confirm { flex: 1; margin: 0; min-height: 44px; border-radius: 12px; font-size: 15px; }
.reason-cancel { background: var(--bg-subtle); color: var(--ink); }
.reason-confirm { background: var(--accent-action); color: var(--ink-inverse); }
// uni paints a disabled button grey; while a reason is being sent both keep their colours, dimmed.
.reason-cancel.disabled { background: var(--bg-subtle); color: var(--ink); opacity: .6; }
.reason-confirm.disabled { background: var(--accent-action); color: var(--ink-inverse); opacity: .6; }
@keyframes reasonEnter { from { opacity: .65; transform: translateY(6px); } to { opacity: 1; transform: translateY(0); } }
@media (prefers-reduced-motion: reduce) { .reason-dialog { animation: none; } }

.admin {
  min-height: 100vh; background: var(--bg-subtle);
  padding: calc(20px + var(--mp-status-bar, env(safe-area-inset-top, 0px))) 16px 40px;
  max-width: 960px; margin: 0 auto;
  font-family: var(--font-hei);
}
/* #ifdef H5 */
.admin [role='button']:focus-visible,
.admin [role='tab']:focus-visible,
.admin [role='checkbox']:focus-visible {
  outline: 2px solid var(--accent-primary);
  outline-offset: 2px;
}
/* #endif */
.admin-header {
  display: flex; align-items: center; justify-content: space-between;
  margin-bottom: 18px;
  gap: 12px;
}
.admin-title { font-size: 22px; font-weight: 700; color: var(--text-primary); flex-shrink: 0; }
.admin-whoami {
  flex: 1 1 auto; min-width: 0;
  display: flex; flex-direction: column; align-items: flex-end;
  text-align: right;
  margin-right: 4px;
}
.admin-whoami-label {
  font-size: 13px; font-weight: 600;
  color: var(--text-primary);
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 220px;
}
.admin-whoami-detail {
  font-size: 11px; color: var(--text-faint);
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 220px;
}
.admin-logout {
  font-size: 13px; color: var(--accent-danger); cursor: pointer;
  padding: 6px 10px; border-radius: 6px; flex-shrink: 0;
  &:active { background: var(--danger-soft); }
}
.admin-refresh {
  font-size: 17px; line-height: 1; color: var(--text-secondary); cursor: pointer;
  padding: 5px 9px; border-radius: 6px; flex-shrink: 0;
  &:active { background: var(--bg-subtle); }
  &.spinning .admin-refresh-icon { animation: admin-spin 0.7s linear infinite; }
}
.admin-refresh-icon { display: flex; align-items: center; justify-content: center; }
@keyframes admin-spin { to { transform: rotate(360deg); } }
.admin-lang {
  font-size: 13px; font-weight: 600; color: var(--text-secondary); cursor: pointer;
  padding: 6px 10px; border-radius: 6px; flex-shrink: 0;
  &:active { background: var(--bg-subtle); }
}

.gate {
  display: flex; flex-direction: column; gap: 12px;
  max-width: 360px; margin: 80px auto 0; padding: 22px;
  background: var(--bg-elev-1); border-radius: 14px; box-shadow: var(--shadow-soft);
}
.gate-label { font-size: 13px; color: var(--text-secondary); }
.gate-input {
  width: 100%; height: 42px; padding: 0 14px;
  background: var(--bg-subtle); border-radius: 8px; font-size: 15px; color: var(--text-primary);
  box-sizing: border-box;
}
.gate-btn {
  height: 42px; border-radius: 8px; background: var(--accent-primary);
  display: flex; align-items: center; justify-content: center;
  cursor: pointer;
  .gate-btn-label { color: var(--ink-inverse); font-size: 15px; font-weight: 600; }
  &.disabled { opacity: 0.4; pointer-events: none; }
  &:active { opacity: 0.85; }
}
.gate-error { font-size: 12px; color: var(--accent-danger); text-align: center; }
.gate-hint { font-size: 11px; color: var(--text-muted); line-height: 1.5; margin-top: 4px; }

.dash { display: flex; flex-direction: column; gap: 16px; }
.admin-recovery-barrier {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 14px;
  border: 1px solid var(--accent-warn);
  border-radius: var(--radius-md);
  background: var(--warning-soft);
  color: var(--text-primary);
  font-size: 13px;
  line-height: 1.5;
}
.admin-recovery-title { font-weight: 800; }
.admin-recovery-error { color: var(--accent-danger); font-weight: 650; }
.admin-recovery-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 2px; }
.admin-read-state {
  display: flex; align-items: center; justify-content: space-between; gap: 12px;
  padding: 12px 14px; border: 1px solid var(--border-subtle); border-radius: 10px;
  color: var(--text-primary); font-size: 13px; line-height: 1.45;
}
.admin-read-error { background: var(--danger-soft); border-color: var(--accent-danger); }
.admin-read-stale { background: var(--warning-soft); border-color: var(--accent-warn); }
.admin-read-refreshing { background: var(--bg-subtle); color: var(--text-secondary); }
.admin-read-copy { min-width: 0; display: flex; flex-direction: column; gap: 3px; }
.admin-read-title { font-weight: 750; color: var(--text-primary); }
.admin-read-time { font-size: 11px; color: var(--text-secondary); }
.stats-row { display: flex; gap: 10px; flex-wrap: wrap; }
.stat {
  flex: 1; min-width: 140px;
  padding: 14px 16px; background: var(--bg-elev-1); border-radius: 12px;
  display: flex; flex-direction: column; gap: 4px;
  box-shadow: var(--shadow-soft);
}
.stat-n { font-size: 22px; font-weight: 700; color: var(--text-primary); font-variant-numeric: tabular-nums; }
.stat-n.stat-warn { color: var(--accent-danger); }
.stat-l { font-size: 12px; color: var(--text-secondary); }

.tabs { display: flex; gap: 6px; flex-wrap: wrap; }
.tab {
  padding: 8px 14px; border-radius: 18px;
  background: var(--bg-elev-1); cursor: pointer;
  .tab-label { font-size: 13px; color: var(--text-secondary); font-weight: 500; }
  &.active { background: var(--accent-primary); .tab-label { color: var(--ink-inverse); } }
}

.dash-loading { padding: 40px 0; text-align: center; color: var(--text-muted); }

.list { display: flex; flex-direction: column; gap: 10px; }
.empty { padding: 40px 0; text-align: center; color: var(--text-secondary); font-size: 13px; }

.card {
  padding: 14px; background: var(--bg-elev-1); border-radius: 10px;
  display: flex; flex-direction: column; gap: 6px;
}
.card-head { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.mini-avatar { width: 24px; height: 24px; border-radius: 50%; background: var(--bg-inset); flex-shrink: 0; }
.card-title { font-size: 14px; font-weight: 600; color: var(--text-primary); }
.card-meta { font-size: 13px; color: var(--text-secondary); }
.card-note { font-size: 13px; color: var(--text-primary); font-style: italic; }
.card-appeal { font-size: 13px; color: var(--text-primary); background: var(--warning-soft); padding: 8px 10px; border-radius: 6px; border-left: 3px solid var(--accent-warn); }
.card-appeal-flag { font-size: 11px; color: var(--accent-warn); font-weight: 600; }
.card-more-info {
  display: flex; flex-direction: column; gap: 3px;
  padding: 9px 10px; border-radius: 6px;
  background: var(--campus-blue-soft); color: var(--text-primary);
  font-size: 12px; line-height: 1.45;
}
.card-more-info-title { font-weight: 700; }
.card-time { font-size: 11px; color: var(--text-muted); font-variant-numeric: tabular-nums; }
.card-stats { display: flex; align-items: center; gap: 5px; }
.card-stat { display: inline-flex; align-items: center; gap: 2px; }
.card-audit { font-size: 11px; color: var(--text-muted); }
.audit-name { color: var(--text-secondary); font-weight: 600; }
.card-actions { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 4px; }
/* D-62: a campus row's checks and its page, and the import panel's preview. */
.campus-status { display: flex; align-items: center; gap: 6px 8px; flex-wrap: wrap; font-size: 12px; color: var(--text-secondary); }
.campus-status .pill { font-size: 12px; color: var(--warning-text); }
.campus-preview { display: flex; flex-direction: column; gap: 4px; }
.campus-link { font-size: 12px; color: var(--text-primary); text-decoration: underline; overflow-wrap: anywhere; }
.linked-box { margin-top: 8px; padding-top: 8px; border-top: 1px solid var(--line-soft); display: flex; flex-direction: column; gap: 8px; }
.linked-empty { font-size: 12px; color: var(--text-secondary); }
.linked-row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.linked-name { font-size: 13px; font-weight: 600; color: var(--text-primary); }
.linked-meta { font-size: 11px; color: var(--text-muted); font-variant-numeric: tabular-nums; }
.bulk-bar { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 4px; }
.bulk-count { font-size: 12px; color: var(--text-secondary); font-variant-numeric: tabular-nums; }
.select-box {
  width: 18px; height: 18px; margin-right: 2px; flex-shrink: 0;
  display: inline-flex; align-items: center; justify-content: center;
  border: 1.5px solid var(--campus-blue); border-radius: 4px;
}
.select-box.checked { background: var(--campus-blue); }
.select-box.disabled { border-color: var(--text-faint); opacity: 0.6; }
.card-selected { outline: 2px solid var(--campus-blue); outline-offset: -1px; }
/* P3.6: a reported target that has waited more than 24 hours, and more than 48. */
.card.wait-24 { background: var(--warning-soft); }
.card.wait-48 { background: var(--danger-soft); }
.pill-wait { background: var(--bg-elev-1); color: var(--text-primary); }
.topic-body { display: flex; align-items: flex-start; gap: 8px; }
.topic-excerpt { flex: 1; min-width: 0; overflow-wrap: anywhere; }
.filter-row { display: flex; gap: 8px; margin-bottom: 8px; }
.plaza-sec-title { font-size: 13px; font-weight: 700; color: var(--text-secondary); margin: 8px 0 2px; }
.banner-thumb { width: 72px; height: 40px; border-radius: 6px; background: var(--bg-inset); flex-shrink: 0; }
.banner-head-info { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.banner-head-info .card-meta { overflow: hidden; text-overflow: ellipsis; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
.banner-form { gap: 8px; scroll-margin-top: 16px; }
.token-identifiers { display: flex; flex-direction: column; gap: 3px; }
.token-identifier { display: flex; align-items: baseline; gap: 6px; min-width: 0; font-size: 11px; line-height: 1.4; }
.token-identifier-label { flex-shrink: 0; color: var(--text-muted); font-weight: 600; }
.token-identifier-value {
  min-width: 0; color: var(--text-secondary); font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-variant-numeric: tabular-nums; overflow-wrap: anywhere; word-break: break-all; user-select: text;
}
.token-revoke-evidence {
  display: flex; flex-direction: column; gap: 8px; margin-top: 6px; padding: 12px;
  border: 1px solid var(--line-soft); border-radius: 8px; background: var(--bg-subtle);
}
.token-revoke-title { font-size: 13px; font-weight: 700; color: var(--text-primary); }
.token-revoke-target {
  display: flex; flex-direction: column; gap: 4px; padding: 8px;
  border: 1px solid var(--line-soft); border-radius: 6px; background: var(--bg-elev-1);
}
.token-revoke-target-title { font-size: 11px; font-weight: 700; color: var(--text-secondary); }
.token-revoke-hint { font-size: 12px; line-height: 1.45; color: var(--text-secondary); }
.token-revoke-field { display: flex; flex-direction: column; gap: 4px; }
.token-revoke-error { font-size: 12px; color: var(--accent-danger); }
.bf-img-row { display: flex; align-items: center; gap: 10px; }
.bf-preview { width: 120px; height: 48px; border-radius: 8px; background: var(--bg-inset); }
.bf-input {
  height: 34px; padding: 0 10px; background: var(--bg-subtle);
  border-radius: 8px; font-size: 13px; color: var(--text-primary);
}
.banner-pills { display: flex; flex-direction: column; align-items: flex-end; gap: 4px; flex-shrink: 0; }
.bf-sched { display: flex; gap: 10px; }
.bf-sched-cell { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 4px; }
.bf-label { font-size: 12px; color: var(--text-secondary); }
.bf-sched-pick { display: flex; align-items: center; gap: 8px; }
.bf-picker { flex: 1; min-width: 0; }
.bf-pick { display: flex; align-items: center; }
.bf-clear { font-size: 12px; color: var(--campus-blue); flex-shrink: 0; }
.bf-default-row { display: flex; align-items: center; gap: 10px; padding: 4px 0; }
.bf-check {
  width: 22px; height: 22px; border-radius: 6px; flex-shrink: 0;
  border: 1.5px solid var(--border-strong); background: var(--bg-subtle);
  display: flex; align-items: center; justify-content: center;
}
.bf-check.on { background: var(--accent-good); border-color: var(--accent-good); }
.bf-default-txt { display: flex; flex-direction: column; min-width: 0; }
.bf-default-label { font-size: 13px; color: var(--text-primary); font-weight: 600; }
.bf-default-hint { font-size: 12px; color: var(--text-secondary); }
.pill-default { background: var(--campus-blue-soft); color: var(--campus-blue-on-soft); }
.pill-pinned { background: var(--campus-blue-soft); color: var(--campus-blue-on-soft); }
.chip {
  padding: 4px 12px; border-radius: 999px; font-size: 13px;
  background: var(--bg-elev-1); color: var(--text-secondary);
}
.chip.active { background: var(--campus-blue); color: #fff; }
.load-more { text-align: center; padding: 12px; font-size: 13px; color: var(--campus-blue); font-weight: 600; }

.search-row {
  display: flex; align-items: center; gap: 10px;
  padding: 10px 12px; background: var(--bg-elev-1); border-radius: 10px;
  margin-bottom: 4px;
}
.search-input {
  flex: 1; height: 28px; padding: 0 8px;
  background: var(--bg-subtle); border-radius: 6px;
  font-size: 13px; color: var(--text-primary);
}
.search-clear {
  font-size: 12px; color: var(--text-secondary); cursor: pointer;
  padding: 4px 8px;
  &:active { opacity: 0.6; }
}
.search-validation { color: var(--accent-danger); font-size: 12px; line-height: 1.4; }
.admin-search-limit {
  padding: 10px 12px;
  border: 1px solid var(--accent-warn);
  border-radius: 8px;
  background: var(--warning-soft);
  color: var(--text-primary);
  font-size: 12px;
  line-height: 1.45;
}

.audit-row {
  display: flex; gap: 10px; align-items: baseline;
  padding: 10px 12px; background: var(--bg-elev-1); border-radius: 8px;
  font-size: 12px;
}
.audit-kind {
  flex-shrink: 0; font-size: 10px; font-weight: 700;
  padding: 2px 6px; border-radius: 10px;
  letter-spacing: 0.3px;
  background: var(--bg-subtle); color: var(--text-secondary);
}
.kind-ban_applied           { background: var(--danger-soft); color: var(--accent-danger); }
.kind-suspension_lifted     { background: var(--success-soft); color: var(--accent-good); }
.kind-report_status_changed { background: var(--campus-blue-soft); color: var(--campus-blue-on-soft); }
.kind-actor_blocked         { background: var(--warning-soft); color: var(--accent-warn); }
.kind-admin_login           { background: var(--bg-subtle); color: var(--text-muted); }
.kind-admin_unauthorized    { background: var(--accent-primary); color: var(--ink-inverse); }
.audit-msg { flex: 1; color: var(--text-primary); word-break: normal; overflow-wrap: anywhere; }
.audit-time {
  flex-shrink: 0; font-size: 10px; color: var(--text-muted);
  font-variant-numeric: tabular-nums;
}

.mini-btn {
  padding: 6px 12px; border-radius: 6px;
  background: var(--bg-subtle); cursor: pointer;
  font-size: 12px; color: var(--text-primary); font-weight: 500;
  &:active { background: var(--bg-inset); }
  &.primary { background: var(--accent-primary); color: var(--ink-inverse); }
  &.primary:active { opacity: 0.85; }
  &.danger { background: var(--danger-soft); color: var(--accent-danger); }
  &.danger:active { background: var(--danger-soft); }
  &.disabled { opacity: 0.45; pointer-events: none; }
}

.pill {
  padding: 2px 8px; border-radius: 10px;
  font-size: 10px; font-weight: 700; letter-spacing: 0.3px;
}
.pill-pending    { background: var(--warning-soft); color: var(--accent-warn); }
.pill-reviewed   { background: var(--campus-blue-soft); color: var(--campus-blue-on-soft); }
.pill-resolved   { background: var(--success-soft); color: var(--accent-good); }
.pill-dismissed  { background: var(--bg-subtle); color: var(--text-muted); }
.pill-active     { background: var(--danger-soft); color: var(--accent-danger); }
.pill-lifted     { background: var(--success-soft); color: var(--accent-good); }
.pill-expired    { background: var(--bg-subtle); color: var(--text-muted); }
/* An enabled banner is a healthy state, not a danger like an active ban —
   green, not the suspensions tab's red pill-active (QA8 audit #26). */
.pill-on         { background: var(--success-soft); color: var(--accent-good); }
.pill-shadow     { background: var(--accent-primary); color: var(--ink-inverse); }
.pill-trust      { background: var(--bg-subtle); color: var(--text-secondary); }
.token-role-operator { background: var(--campus-blue-soft); color: var(--campus-blue-on-soft); }
.token-role-security_admin { background: var(--warning-soft); color: var(--accent-warn); }
.token-role-owner { background: var(--danger-soft); color: var(--accent-danger); }
.owner-recovery {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 12px 14px;
  border-radius: 10px;
  border: 1px solid var(--border-subtle);
  font-size: 13px;
  color: var(--text-secondary);
}
.owner-recovery-title { font-weight: 700; color: var(--text-primary); }
.owner-recovery-compact { margin-bottom: 14px; }
.owner-recovery-healthy { background: var(--success-soft); border-color: var(--accent-good); }
.owner-recovery-warning { background: var(--warning-soft); border-color: var(--accent-warn); }
.owner-recovery-critical { background: var(--danger-soft); border-color: var(--accent-danger); color: var(--accent-danger); }
.pill-count      { background: var(--campus-blue-soft); color: var(--campus-blue-on-soft); }
.level-0, .level-1 { background: var(--warning-soft); color: var(--accent-warn); }
.level-2, .level-3 { background: var(--danger-soft); color: var(--accent-danger); }
.level-4, .level-5 { background: var(--accent-primary); color: var(--ink-inverse); }

.detail-mask {
  position: fixed; inset: 0; z-index: 900;
  background: rgba(0,0,0,0.35);
}
.detail-sheet {
  position: fixed; left: 50%; bottom: 0;
  transform: translate(-50%, 100%);
  width: 100%; max-width: 600px;
  max-height: 80vh; background: var(--bg-elev-1);
  border-radius: 16px 16px 0 0; z-index: 901;
  transition: transform 0.25s cubic-bezier(0.4,0,0.2,1);
  display: flex; flex-direction: column;
  &.open { transform: translate(-50%, 0); }
}
.detail-sheet-reports { height: 80vh; }
.detail-head {
  display: flex; align-items: center; justify-content: space-between;
  padding: 16px 18px; border-bottom: 0.5px solid var(--line-hair);
}
.detail-title { font-size: 16px; font-weight: 700; color: var(--text-primary); }
.detail-close {
  width: 28px; height: 28px; border-radius: 50%; background: var(--bg-subtle);
  display: flex; align-items: center; justify-content: center; cursor: pointer;
  color: var(--text-secondary);
  &:active { background: var(--bg-inset); }
}
.detail-body { flex: 1; min-height: 0; box-sizing: border-box; padding: 16px 18px 30px; }
.detail-error { display: flex; flex-direction: column; align-items: flex-start; gap: 10px; color: var(--text-primary); }
.d-row { display: block; font-size: 13px; color: var(--text-primary); line-height: 1.6; margin-bottom: 6px; }
.snapshot-original, .snapshot-translation { display: block; white-space: pre-wrap; overflow-wrap: anywhere; }
.target-reports { margin: 12px 0; }
.target-report { border-top: 1px solid var(--border); padding-top: 10px; margin-top: 10px; }
.past-sanctions { margin: 12px 0; }
.past-sanction { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; overflow-wrap: anywhere; }
.d-key { color: var(--text-secondary); font-weight: 600; }
.d-preview { background: var(--bg-subtle); padding: 8px 10px; border-radius: 6px; margin: 8px 0; font-style: italic; }
.d-thumb { width: 120px; height: 120px; border-radius: 8px; margin: 4px 0 10px; background: var(--bg-inset); cursor: pointer; }
.snapshot-images { display: flex; flex-wrap: wrap; gap: 8px; margin: 4px 0 10px; }
.snapshot-images .d-thumb { margin: 0; }
.d-removed { margin-top: 14px; padding: 10px; border-radius: 6px; border-left: 3px solid var(--accent-good); background: var(--success-soft); font-size: 13px; color: var(--text-primary); line-height: 1.6; }
.d-appeal { background: var(--warning-soft); padding: 10px; border-radius: 6px; border-left: 3px solid var(--accent-warn); margin: 10px 0; }
.d-actions { margin-top: 14px; display: flex; gap: 8px; flex-wrap: wrap; }
.d-actions + .card-meta { display: block; margin-top: 14px; }
.card-meta + .d-actions { margin-top: 6px; }

/* #ifdef H5 */
@media (prefers-reduced-motion: reduce) {
  .admin-refresh.spinning .admin-refresh-icon { animation: none; transform: none; }
  .detail-sheet { transition: none; }
}
/* #endif */

@media (max-width: 600px) {
  .admin { padding-left: 12px; padding-right: 12px; }
  .admin-header { flex-wrap: wrap; }
  .admin-whoami { order: 2; flex-basis: 100%; align-items: flex-start; text-align: left; }
  .admin-whoami-label,
  .admin-whoami-detail { max-width: 100%; }
  .bf-sched { flex-direction: column; }
  .card-title,
  .card-meta,
  .card-note,
  .linked-name,
  .linked-meta,
  .d-row { overflow-wrap: anywhere; word-break: break-word; }
  .admin-refresh,
  .admin-lang,
  .admin-logout,
  .tab,
  .chip,
  .load-more,
  .mini-btn,
  .search-clear,
  .bf-clear {
    min-height: 44px;
    box-sizing: border-box;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .card-actions > .mini-btn { flex: 1 1 120px; text-align: center; }
  .admin-read-state { align-items: stretch; flex-direction: column; }
  .detail-close { width: 44px; height: 44px; }
  .detail-body { padding-bottom: calc(30px + env(safe-area-inset-bottom, 0px)); }
}
</style>
