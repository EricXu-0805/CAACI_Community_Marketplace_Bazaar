<template>
  <view class="page has-sidebar" :class="mpThemeClass" :style="mpChrome">
    <!-- #ifndef H5 -->
    <AppToast />
    <!-- #endif -->
    <!-- #ifdef H5 -->
    <AppSidebar current="publish" />
    <!-- #endif -->

    <!--
      Subpage header with back button — mirrors pages/profile/edit.vue
      (the canonical non-tabbar subpage pattern in this repo). The
      bottom .submit-bar with "Save Changes" button is preserved per
      the Hybrid header decision: thumb-reachable + matches the
      new-publish flow's muscle memory. No top-bar Save action.
    -->
    <view v-if="editReady" class="header">
      <view class="back-btn" role="button" :aria-label="t('a11y.back')" @click="onBack">
        <UIcon name="chevron-left" size="xs" color="accent-primary" />
      </view>
      <text class="header-title" role="heading" aria-level="1">{{ t(form.listingType === 'wanted' ? 'publish.editWantedTitle' : 'publish.editTitle') }}</text>
    </view>

    <!-- Outside the live region: a heading announced as part of a status
         update would be read on every change instead of sitting in the rotor. -->
    <text v-if="!editReady" class="sr-only" role="heading" aria-level="1">{{ t(form.listingType === 'wanted' ? 'publish.editWantedTitle' : 'publish.editTitle') }}</text>
    <view v-if="!editReady" class="auth-check" role="status" aria-live="polite">
      <text>{{ t('login.wait') }}</text>
    </view>

    <view v-if="editReady" class="form" :aria-busy="submitting ? 'true' : 'false'">
      <view class="image-section">
        <view class="image-list">
          <view v-for="(img, i) in imageList" :key="i" class="image-item">
            <image :src="img" :alt="form.title || 'Item photo'" mode="aspectFill" class="preview-image" />
            <view class="remove-btn" role="button" :aria-disabled="submitting ? 'true' : 'false'" :aria-label="t('a11y.delete')" @click="removeImage(i)">
              <UIcon name="close" size="xs" color="#FFFFFF" aria-hidden="true" />
            </view>
            <view v-if="i > 0" class="cover-select" role="button" :aria-label="t('publish.makeCoverPhoto', { n: i + 1 })" :aria-disabled="submitting ? 'true' : 'false'" @click="makeCover(i)">
              <text>{{ t('publish.makeCover') }}</text>
            </view>
            <view v-if="i === 0" class="cover-tag">
              <text class="cover-tag-label">{{ t('publish.cover') }}</text>
            </view>
          </view>
          <view v-if="imageList.length < 9" class="image-add" role="button" :aria-disabled="submitting ? 'true' : 'false'" :aria-label="t('publish.addPhoto')" @click="chooseImage">
            <UIcon name="plus" size="sm" color="text-faint" />
            <text class="add-text">{{ t('publish.addPhoto') }}</text>
            <text class="add-count">{{ imageList.length }}/9</text>
          </view>
        </view>
        <text class="image-tip">{{ imageList.length >= 9 ? t('publish.imageMaxReached') : t(form.listingType === 'wanted' ? 'publish.wantedImageOptional' : 'publish.imageOptional') }}</text>
      </view>

      <ListingPreview :form="form" :images="imageList" />

      <!-- Upload progress -->
      <view v-if="uploadProgress" class="upload-bar">
        <view class="upload-fill" :style="{ width: uploadProgress + '%' }"></view>
        <text class="upload-text">{{ t('publish.uploading') }} {{ uploadProgress }}%</text>
      </view>

      <view class="form-group">
        <input :disabled="submitting" v-model="form.title" :placeholder="form.listingType === 'wanted' ? t('publish.wantedTitlePlaceholder') : t('publish.titlePlaceholder')" :aria-label="form.listingType === 'wanted' ? t('publish.wantedTitlePlaceholder') : t('publish.titlePlaceholder')" maxlength="50" class="form-input title-input" @focus="onFieldFocus" @blur="onFieldBlur" />
        <text class="char-count">{{ form.title.length }}/50</text>
      </view>

      <view class="form-group">
        <textarea :disabled="submitting" v-model="form.description" :placeholder="t(form.listingType === 'wanted' ? 'publish.wantedDescPlaceholder' : 'publish.descPlaceholder')" :aria-label="t(form.listingType === 'wanted' ? 'publish.wantedDescPlaceholder' : 'publish.descPlaceholder')" maxlength="500" class="form-textarea" @focus="onFieldFocus" @blur="onFieldBlur" />
        <text class="field-guidance">{{ t('publish.guide.' + (form.listingType === 'wanted' ? 'wanted' : form.category || 'general')) }}</text>
        <text class="char-count">{{ form.description.length }}/500</text>
      </view>

      <view class="form-group row">
        <text class="label">{{ form.listingType === 'wanted' ? t('publish.budget') : t('publish.price') }}</text>
        <view class="price-input">
          <text class="currency">$</text>
          <input :disabled="submitting" v-model="form.price" type="digit" :placeholder="form.listingType === 'wanted' ? t('publish.budgetPlaceholder') : '0.00'" :aria-label="form.listingType === 'wanted' ? t('publish.budget') : t('publish.price')" class="form-input" @focus="onFieldFocus" @blur="onFieldBlur" />
        </view>
      </view>



      <text class="price-guidance">{{ t(form.listingType === 'wanted' ? 'publish.budgetHint' : 'publish.priceHint') }}</text>

      <!-- Category: inline pill selector -->
      <view class="form-group">
        <view
          class="field-header"
          role="button" :aria-disabled="submitting ? 'true' : 'false'"
          :aria-label="t('publish.category')"
          :aria-expanded="showCat ? 'true' : 'false'"
          aria-controls="edit-category-options"
          @click="!submitting && (showCat = !showCat)"
        >
          <text class="label">{{ t('publish.category') }}</text>
          <text :class="['field-value', { placeholder: !form.category }]">
            {{ form.category ? t('cat.' + form.category) : t('publish.categorySelect') }}
          </text>
          <view :class="['chevron', { open: showCat }]"><UIcon name="chevron-right" size="xs" color="text-faint" /></view>
        </view>
        <view v-if="showCat" id="edit-category-options" class="pill-grid">
          <view
            v-for="cat in categoryKeys"
            :key="cat"
            :class="['sel-pill', { active: form.category === cat }]"
            role="button" :aria-disabled="submitting ? 'true' : 'false'"
            :aria-label="t('cat.' + cat)"
            :aria-pressed="form.category === cat ? 'true' : 'false'"
            @click="onCategoryTap(cat)"
          >
            <text>{{ t('cat.' + cat) }}</text>
            <UIcon v-if="form.category === cat" class="sel-pill-clear" name="close" size="xs" color="currentColor" aria-hidden="true" />
          </view>
        </view>
      </view>

      <!-- Condition: inline pill selector (sell only — N/A for a wanted post) -->
      <view v-if="form.listingType !== 'wanted' && !hasCategoryDetails(form.category)" class="form-group">
        <view
          class="field-header"
          role="button" :aria-disabled="submitting ? 'true' : 'false'"
          :aria-label="t('publish.condition')"
          :aria-expanded="showCond ? 'true' : 'false'"
          aria-controls="edit-condition-options"
          @click="!submitting && (showCond = !showCond)"
        >
          <text class="label">{{ t('publish.condition') }}</text>
          <text :class="['field-value', { placeholder: !form.condition }]">
            {{ form.condition ? t('condition.' + form.condition) : t('publish.conditionSelect') }}
          </text>
          <view :class="['chevron', { open: showCond }]"><UIcon name="chevron-right" size="xs" color="text-faint" /></view>
        </view>
        <view v-if="showCond" id="edit-condition-options" class="pill-grid">
          <view
            v-for="cond in conditionKeys"
            :key="cond"
            :class="['sel-pill cond-pill', { active: form.condition === cond }]"
            role="button" :aria-disabled="submitting ? 'true' : 'false'"
            :aria-label="t('condition.' + cond)"
            :aria-pressed="form.condition === cond ? 'true' : 'false'"
            @click="onConditionTap(cond)"
          >
            <text class="cp-name">{{ t('condition.' + cond) }}</text>
            <text class="cp-hint">{{ t('condition.' + cond + '_hint') }}</text>
            <UIcon v-if="form.condition === cond" class="sel-pill-clear" name="close" size="xs" color="currentColor" aria-hidden="true" />
          </view>
        </view>
      </view>

      <ListingCategoryFields v-model="form.details" :category="form.category" :listing-type="form.listingType" :disabled="submitting" :legacy-optional="legacyDetailsOptional" @focus="onFieldFocus" @blur="onFieldBlur" />

      <PickupLocationField
        v-model="form.location"
        :disabled="submitting"
        :detecting="detectingLoc"
        :phase="locationPhase"
        :verified="!!streetVerification || loadedCheckedLocation === form.location"
        :previously-checked="!streetVerification && loadedCheckedLocation === form.location"
        :detected="detectedLocationLabel === form.location && !!form.location"
        :feedback="locationFeedback"
        @detect="onDetectLocation"
        @cancel="cancelDetection"
        @focus="onFieldFocus"
        @blur="onFieldBlur"
      />

      <view
        class="form-group row toggle-row"
        role="button" :aria-disabled="submitting ? 'true' : 'false'"
        :aria-label="t(form.listingType === 'wanted' ? 'publish.wantedObo' : 'publish.obo')"
        :aria-pressed="form.negotiable ? 'true' : 'false'"
        @click="!submitting && (form.negotiable = !form.negotiable)"
      >
        <text class="label">{{ t(form.listingType === 'wanted' ? 'publish.wantedObo' : 'publish.obo') }}</text>
        <text class="toggle-hint">{{ t(form.listingType === 'wanted' ? 'publish.wantedOboHint' : 'publish.oboHint') }}</text>
        <view :class="['toggle', { on: form.negotiable }]">
          <view class="toggle-knob"></view>
        </view>
      </view>
    </view>

    <view v-show="editReady && !typing" class="submit-bar u-glass u-glass--hair-t">
      <button :class="['submit-btn', { disabled: submitting }]" :disabled="submitting" @click="onSubmit">
        {{ submitting ? t('publish.submitting') : t('publish.update') }}
      </button>
    </view>
    <!--
      No <CustomTabBar /> here — this is a non-tabbar subpage. Users
      land here via uni.navigateTo from detail / profile and exit via
      the back button or after a successful save (uni.navigateBack).
    -->

    <PermissionDeniedModal
      v-if="editReady"
      :visible="permissionModalVisible"
      return-focus-selector=".locate-btn"
      @close="permissionModalVisible = false"
    />
  </view>
</template>

<script setup lang="ts">
import { photoPickerErrorKey } from '../../utils/photoPicker'
import { mergeListingImages } from '../../utils/listingImages'
import { mpChromeVars, mpThemeClass } from '../../composables/useMpChrome'
const mpChrome = mpChromeVars()
// #ifndef H5
import AppToast from '../../components/AppToast.vue'
// #endif
import { watch, ref, reactive, computed, onUnmounted } from 'vue'
import { onLoad, onShow, onHide, onUnload } from '@dcloudio/uni-app'
import { useAuth } from '../../composables/useAuth'
import { useI18n } from '../../composables/useI18n'
import { stopIfRestricted } from '../../composables/useRestriction'
import { authoredLang } from '../../composables/i18n/format'
import { useLocation } from '../../composables/useLocation'
import { useStreetVerification } from '../../composables/useStreetVerification'
import { useItems, type UploadAccountToken } from '../../composables/useItems'
import { useTranslate } from '../../composables/useTranslate'
import { mutationCommitState, mutationOutcomeError, shouldCompensateMutationFailure } from '../../api/mutationCommit'
import { friendlyErrorMessage, navigateBackOr, PUBLISHABLE_CATEGORIES } from '../../utils'
import { hasVisibleText } from '../../utils/communityEvents'
import { DIALOG_DANGER, DIALOG_WARN } from '../../utils/dialogColors'
import { captureException } from '../../utils/sentry'
import type { Item, ItemCategory, ItemCondition } from '../../types'
import type { ImageDim } from '../../types'
// #ifdef H5
import AppSidebar from '../../components/AppSidebar.vue'
// #endif
import PermissionDeniedModal from '../../components/PermissionDeniedModal.vue'
import UIcon from '../../components/UIcon.vue'
import ListingPreview from '../../components/ListingPreview.vue'
import ListingCategoryFields from '../../components/ListingCategoryFields.vue'
import { emptyListingDetailForm, hasCategoryDetails, listingDetailsFromForm, listingDetailsError, listingDetailFormFromValue, departureError } from '../../utils/listingDetails'
import PickupLocationField from '../../components/PickupLocationField.vue'
import { leaveForm, takeLeftForm } from '../../composables/keptInput'
import {
  captureAccountRequest,
  isAccountRequestCurrent,
  onAccountTransition,
  type AccountRequestToken,
} from '../../composables/accountScope'

const { t, lang } = useI18n()

const { detectLocation, cancelDetection, detecting: detectingLoc, phase: locationPhase } = useLocation()
const streetVerification = useStreetVerification()
const loadedCheckedLocation = ref('')
function locationCheckToken() {
  const receipt = streetVerification.value
  return receipt?.location === form.location && Date.parse(receipt.expires_at) > Date.now() ? receipt.token : undefined
}
const { currentUser, requireAuth, awaitAuthReady } = useAuth()
const { updateItem, fetchItem, uploadImagesWithDims, removeOwnedItemImages } = useItems()
const { translateItemContent } = useTranslate()

const editId = ref('')
const loadedUpdatedAt = ref('')
const loadedEditableSnapshot = ref('')
/*
 * D-69: what this page sent in each Save whose answer never arrived, since the listing was
 * loaded or a Save was last confirmed. Such a Save may have been stored. The next one is then
 * refused for its stale version, and the listing read back is this page's own content, not an
 * edit made somewhere else.
 */
const unknownSaves = new Set<string>()
const unconfirmedImageUrls = new Set<string>()
/*
 * The text as it was loaded, so Save can tell a real edit from a price change.
 * Re-deriving source_lang and re-seeding the i18n maps on every save threw away
 * translations nobody had asked to change: a Chinese listing that had grown a
 * proper {en, zh} title map lost its English title the moment its owner edited
 * the price under an English UI.
 *
 * null while one of those unanswered Saves may have replaced the stored text.
 */
const loadedTitle = ref<string | null>('')
const loadedDescription = ref<string | null>('')
let editPageAccountToken: AccountRequestToken | null = null
const editReady = ref(false)
let routeEditId = ''
let editPageMounted = true
let editPageVisible = false
let editPrepareEpoch = 0
let editOperationEpoch = 0
let editNavigationEpoch = 0
let editPageDestroyed = false
let editLoadToastOwned = false
let editLoadToastEpoch = 0

function showOwnedEditLoadToast(title: string, duration = 2000) {
  if (!editPageMounted || !editPageVisible) return
  const toastEpoch = ++editLoadToastEpoch
  editLoadToastOwned = true
  uni.showToast({ title, icon: 'none', duration })
  // Natural expiry releases ownership only; it must never issue a late
  // hideToast that could dismiss a newer page's toast.
  setTimeout(() => {
    if (toastEpoch === editLoadToastEpoch) editLoadToastOwned = false
  }, duration)
}

function hideOwnedEditLoadToast() {
  if (!editLoadToastOwned) return
  editLoadToastOwned = false
  editLoadToastEpoch += 1
  try { uni.hideToast() } catch {}
}

type EditableItem = Pick<Item,
  'title' | 'description' | 'price' | 'category' | 'condition' | 'location' |
  'images' | 'image_dimensions' | 'negotiable' | 'listing_type' | 'listing_details'
>

/*
 * jsonb returns the keys of an object in its own order, so what a Save sent and the row that
 * Save produced only compare equal with their keys sorted.
 */
function sortedKeys(_key: string, value: unknown) {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
    : value
}

function editableSnapshot(item: EditableItem): string {
  return JSON.stringify({
    title: item.title,
    description: item.description,
    price: Number(item.price),
    category: item.category,
    condition: item.condition,
    location: item.location || '',
    images: item.images || [],
    image_dimensions: item.image_dimensions || [],
    negotiable: item.negotiable ?? false,
    listing_details: item.listing_details ?? null,
    listing_type: item.listing_type || 'sell',
  }, sortedKeys)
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
let adConfirmedForSubmit = false
function confirmSuspectedAd(): Promise<boolean> {
  // commitEditWithCompatibleRetry can call updateItem three times for one Save;
  // asking again after the seller already said yes is just a second dialog.
  if (adConfirmedForSubmit) return Promise.resolve(true)
  return new Promise<boolean>((resolve) => {
    uni.showModal({
      title: t('moderation.adTitle'),
      content: t('moderation.adBody'),
      confirmText: t('moderation.adConfirm'),
      cancelText: t('moderation.adCancel'),
      confirmColor: DIALOG_WARN,
      success: (r) => {
        adConfirmedForSubmit = !!r.confirm
        resolve(!!r.confirm)
      },
      fail: () => {
        adConfirmedForSubmit = true
        resolve(true)
      },
    })
  })
}

/*
 * Photos that only this page's unanswered Saves sent, and that the listing as read back does not
 * use. Once the page stops trying, nothing will ever reference them, so they are removed; a
 * removal that fails is only reported and does not change what the seller is told.
 */
async function removeUnclaimedUploads(images: string[], ownerUserId: string) {
  const unused = [...unconfirmedImageUrls].filter(url => !images.includes(url))
  unconfirmedImageUrls.clear()
  if (unused.length === 0) return
  try {
    await removeOwnedItemImages(unused, {
      ownerUserId,
      telemetrySource: 'publish.edit_conflict_image_cleanup',
    })
  } catch (cleanupError) {
    captureException(cleanupError, { tags: { source: 'publish.edit_conflict_image_cleanup' }, level: 'warning' })
  }
}

async function commitEditWithCompatibleRetry(
  updates: Parameters<typeof updateItem>[1] & Omit<EditableItem, 'listing_type'>,
  accountToken?: UploadAccountToken,
) {
  adConfirmedForSubmit = false
  const prepareEpoch = editPrepareEpoch
  const itemId = editId.value
  const listingType = form.listingType
  const retryStillOwned = () => (
    editPageMounted
    && prepareEpoch === editPrepareEpoch
    && editId.value === itemId
    && accountToken !== undefined
    && editPageAccountToken === accountToken
    && isAccountRequestCurrent(accountToken)
  )
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      return await updateItem(
        itemId,
        updates,
        { expectedUpdatedAt: loadedUpdatedAt.value, accountToken, confirmSuspectedAd, locationCheckToken: locationCheckToken() },
      )
    } catch (error: any) {
      if (!retryStillOwned()) throw error
      if (mutationCommitState(error) === 'unknown') {
        unknownSaves.add(editableSnapshot({ ...updates, listing_type: listingType }))
        // The stored text may now be this Save's, with the one-key maps it seeded. Until a Save
        // is confirmed, the next one seeds them again, whatever the text is by then.
        if (updates.title !== loadedTitle.value) loadedTitle.value = null
        if (updates.description !== loadedDescription.value) loadedDescription.value = null
      }
      if (error?.message !== 'item_edit_conflict' || attempt === 2) throw error
      const current = await fetchItem(itemId, { incrementView: false })
      if (!accountToken || !retryStillOwned()) {
        throw mutationOutcomeError(new Error('Account changed during edit retry'), 'not_committed')
      }
      if (current.status === 'sold' || current.status === 'deleted') {
        await removeUnclaimedUploads(current.images, accountToken.userId)
        throw new Error('item_not_editable')
      }
      // Ignore version bumps caused only by async i18n enrichment, counters,
      // or other non-editable metadata. Any user-editable field difference is
      // a real concurrent edit and remains fail-closed, unless the listing is
      // exactly what one of this page's own unanswered Saves sent.
      const snapshot = editableSnapshot(current)
      if (snapshot !== loadedEditableSnapshot.value && !unknownSaves.has(snapshot)) {
        await removeUnclaimedUploads(current.images, accountToken.userId)
        throw error
      }
      loadedUpdatedAt.value = current.updated_at
    }
  }
  throw new Error('item_edit_conflict')
}

function goBack() { navigateBackOr(() => uni.switchTab({ url: '/pages/profile/index' })) }

/*
 * What the seller can change, as it stood when the form was shown or last saved. The back button
 * asks before anything else is thrown away.
 */
let openedForm = ''
function formState() { return JSON.stringify({ form, imageList: imageList.value }) }

function onBack() {
  if (submitting.value) return
  if (!editReady.value || formState() === openedForm) { goBack(); return }
  const accountToken = editPageAccountToken
  leaveDialogOpen = true
  uni.showModal({
    title: t('edit.leaveTitle'),
    confirmText: t('edit.leave'),
    cancelText: t('filter.cancel'),
    confirmColor: DIALOG_DANGER,
    success: (r) => {
      leaveDialogOpen = false
      if (!r.confirm || !accountToken || editPageAccountToken !== accountToken || !isAccountRequestCurrent(accountToken)) return
      openedForm = formState()
      goBack()
    },
    fail: () => { leaveDialogOpen = false },
  })
}

// uni-h5 shows the dialog outside the page, so a page left by browser Back or a swipe would leave
// it standing over the next one. The page closes its own dialog, never another page's.
let leaveDialogOpen = false
function closeLeaveDialog() {
  if (!leaveDialogOpen) return
  leaveDialogOpen = false
  // #ifdef H5
  const hideModal = (uni as unknown as { hideModal?: () => void }).hideModal
  hideModal?.()
  // #endif
}

/*
 * Fire-and-forget bilingual filler — same pattern as publish/index.vue.
 * Save UX must not block on translation. The user sees "Updated!" toast
 * and navigateBack immediately; the translator runs in the background
 * and patches title_i18n / description_i18n via updateItem if it gets
 * back something useful before the page unloads. If it fails, the
 * existing reader-side fallback (`map[lang] ?? original`) keeps showing
 * the author's text in whatever language they typed.
 */
async function scheduleBilingualFill(
  itemId: string,
  title: string,
  description: string,
  sourceLang: string,
  expectedUpdatedAt: string,
  accountToken: UploadAccountToken,
) {
  try {
    if (!title && !description) return
    const { title_i18n, description_i18n } = await translateItemContent({
      title,
      description,
      sourceLang: sourceLang as any,
    })
    const titleKeys = Object.keys(title_i18n)
    const descKeys = Object.keys(description_i18n)
    if (titleKeys.length <= 1 && descKeys.length <= 1) return

    await updateItem(itemId, {
      title_i18n: Object.keys(title_i18n).length ? title_i18n : null,
      description_i18n: Object.keys(description_i18n).length ? description_i18n : null,
    }, { expectedUpdatedAt, accountToken })
  } catch (err) {
    console.warn('[publish-edit] bilingual fill skipped')
  }
}


const categoryKeys: ItemCategory[] = PUBLISHABLE_CATEGORIES
const conditionKeys = ['new', 'like_new', 'good', 'fair', 'defective']

const imageList = ref<string[]>([])
const originalImageUrls = ref<string[]>([])
// Keep dimensions index-aligned with imageList. `{ w: 0, h: 0 }` is an
// explicit unknown slot that render helpers already treat as a fallback.
const imageDimensions = ref<ImageDim[]>([])
const showCat = ref(false)
const showCond = ref(false)
const submitting = ref(false)
let submitEntryLocked = false
const uploadProgress = ref(0)

/* Same phone-viewport bar hiding as publish/index — with the keyboard
   open the fixed save bar wedges in right above it. */
const fieldFocused = ref(false)
let typingT: ReturnType<typeof setTimeout> | null = null
function isPhoneViewport(): boolean {
  // #ifdef H5
  return typeof window !== 'undefined' && window.innerWidth < 768
  // #endif
  // #ifndef H5
  return true
  // #endif
}
/* Read from the window as it is now, as on publish/index: asked once at focus,
   a window widened with the field still focused kept the save bar hidden. */
const phoneViewport = ref(isPhoneViewport())
// #ifdef H5
const syncPhoneViewport = () => { phoneViewport.value = isPhoneViewport() }
if (typeof window !== 'undefined') window.addEventListener('resize', syncPhoneViewport)
onUnmounted(() => { if (typeof window !== 'undefined') window.removeEventListener('resize', syncPhoneViewport) })
// #endif
const typing = computed(() => fieldFocused.value && phoneViewport.value)
function onFieldFocus() {
  if (typingT) clearTimeout(typingT)
  fieldFocused.value = true
}
function onFieldBlur() {
  if (typingT) clearTimeout(typingT)
  typingT = setTimeout(() => { fieldFocused.value = false }, 120)
}

const form = reactive({
  title: '',
  description: '',
  price: '',
  category: '' as ItemCategory | '',
  condition: '' as ItemCondition | '',
  location: '',
  negotiable: false,
  listingType: 'sell' as 'sell' | 'wanted',
  details: emptyListingDetailForm(),
})

/*
 * Phase 1b: permission_denied now opens a modal (LocationPermission
 * DeniedModal) instead of a fleeting toast. The modal teaches users
 * the Settings path; other failure reasons stay as toast since
 * they're either retryable or environmental. Mirrors publish/index.vue
 * per handoff §11 A9 (twin publish surfaces require lockstep).
 */
const permissionModalVisible = ref(false)
const loadedHadDetails = ref(false)
const loadedCategory = ref('')
const legacyDetailsOptional = computed(() => !loadedHadDetails.value && form.category === loadedCategory.value)
const currentListingDetails = () => legacyDetailsOptional.value && !Object.values(form.details).some(Boolean) ? null : listingDetailsFromForm(form.category, form.details)

function onCategoryTap(cat: ItemCategory) {
  if (submitting.value) return
  form.category = form.category === cat ? '' : cat
  form.details = emptyListingDetailForm()
  if (hasCategoryDetails(form.category)) form.condition = ''
  showCat.value = false
}
function onConditionTap(cond: string) {
  if (submitting.value) return
  form.condition = (form.condition === cond ? '' : cond) as ItemCondition | ''
  showCond.value = false
}

/*
 * Edit-mode load: read ?id=<itemId> and prefill the form from the
 * existing row. If the id is missing OR fetchItem rejects (item
 * deleted, RLS denies, network blip), surface a friendly toast and
 * auto-navigate back instead of leaving the user on a stuck-empty
 * form with a Save button that would fail server-side anyway.
 *
 * The bare `?id=` requirement is enforced first because reaching this
 * page without an id is illegitimate — the only callers are detail
 * and profile, both of which always pass an id. A bare URL means a
 * hand-crafted attempt or a stale deep link; same UX response works.
 */
function resetEditForm() {
  loadedCheckedLocation.value = ''
  streetVerification.value = null
  form.title = ''
  form.description = ''
  form.price = ''
  form.category = ''
  form.condition = ''
  form.location = ''
  form.negotiable = false
  form.listingType = 'sell'
  form.details = emptyListingDetailForm()
  loadedHadDetails.value = false
  loadedCategory.value = ''
  imageList.value = []
  originalImageUrls.value = []
  imageDimensions.value = []
  loadedUpdatedAt.value = ''
  loadedEditableSnapshot.value = ''
  unknownSaves.clear()
  unconfirmedImageUrls.clear()
  loadedTitle.value = ''
  loadedDescription.value = ''
  showCat.value = false
  showCond.value = false
}

function resetEditPrivateState() {
  editPrepareEpoch += 1
  editOperationEpoch += 1
  editReady.value = false
  editPageAccountToken = null
  editId.value = ''
  submitEntryLocked = false
  submitting.value = false
  uploadProgress.value = 0
  permissionModalVisible.value = false
  if (typingT) {
    clearTimeout(typingT)
    typingT = null
  }
  fieldFocused.value = false
  resetEditForm()
}

async function prepareEditPage(itemId: string) {
  const prepareEpoch = ++editPrepareEpoch
  const navigationEpoch = editNavigationEpoch
  const prepareStillVisible = () => (
    editPageMounted
    && editPageVisible
    && prepareEpoch === editPrepareEpoch
    && navigationEpoch === editNavigationEpoch
  )
  editReady.value = false
  const state = await awaitAuthReady()
  if (!prepareStillVisible()) return
  if (!requireAuth(undefined, 'redirectTo') || !currentUser.value) {
    if (state === 'authenticated' && prepareStillVisible()) {
      showOwnedEditLoadToast(t('error.loadFailed'), 1500)
      setTimeout(() => {
        if (prepareStillVisible()) goBack()
      }, 1200)
    }
    return
  }
  if (stopIfRestricted()) { goBack(); return }
  const accountToken = captureAccountRequest(currentUser.value.id)
  if (!isAccountRequestCurrent(accountToken)) return
  editPageAccountToken = accountToken
  editId.value = itemId
  try {
    const item = await fetchItem(itemId, { incrementView: false })
    if (
      !prepareStillVisible()
      || editPageAccountToken !== accountToken
      || !isAccountRequestCurrent(accountToken)
      || item.user_id !== accountToken.userId
    ) return
    if (item.status === 'sold' || item.status === 'deleted') {
      showOwnedEditLoadToast(t('publish.itemNotEditable'))
      setTimeout(() => {
        if (
          prepareStillVisible()
          && isAccountRequestCurrent(accountToken)
        ) {
          goBack()
        }
      }, 1500)
      return
    }
    form.title = item.title
    form.description = item.description
    form.price = String(item.price)
    form.category = item.category
    form.details = listingDetailFormFromValue(item.category, item.listing_details)
    loadedHadDetails.value = !!item.listing_details
    loadedCategory.value = item.category
    form.condition = item.condition
    form.location = item.location
    loadedCheckedLocation.value = item.location_verified && item.location_checked_at ? item.location : ''
    form.negotiable = item.negotiable ?? false
    form.listingType = (item.listing_type || 'sell') as 'sell' | 'wanted'
    imageList.value = [...item.images]
    originalImageUrls.value = [...item.images]
    loadedUpdatedAt.value = item.updated_at
    loadedEditableSnapshot.value = editableSnapshot(item)
    unknownSaves.clear()
    unconfirmedImageUrls.clear()
    loadedTitle.value = item.title
    loadedDescription.value = item.description
    imageDimensions.value = item.images.map((_, index) => {
      const dim = item.image_dimensions?.[index]
      return dim && dim.w > 0 && dim.h > 0 ? dim : { w: 0, h: 0 }
    })
    openedForm = formState()
    const left = takeLeftForm<LeftEditForm>(accountToken, `edit:${itemId}`)
    if (left?.openedForm === openedForm) {
      Object.assign(form, left.form)
      // After the location's watch has cleared them for the restored address.
      streetVerification.value = left.streetVerification
      detectedLocationLabel.value = left.detectedLocationLabel
      imageList.value = left.imageList
      imageDimensions.value = left.imageDimensions
      uni.showToast({ title: t('publish.draftRestored'), icon: 'none' })
    }
    editReady.value = true
  } catch (err) {
    if (
      !prepareStillVisible()
      || !isAccountRequestCurrent(accountToken)
    ) return
    console.error('[publish-edit] fetch item failed')
    showOwnedEditLoadToast(t('publish.editFetchFailed'))
    setTimeout(() => {
      if (
        prepareStillVisible()
        && isAccountRequestCurrent(accountToken)
      ) {
        goBack()
      }
    }, 1500)
  }
}

const stopAccountTransitionListener = onAccountTransition(() => {
  resetEditPrivateState()
  closeLeaveDialog()
  // Anonymous settlement must resume the auth gate too, after invalidating
  // the old preparation, so an expired session reaches login instead of hanging.
  if (editPageVisible && routeEditId) {
    void Promise.resolve().then(() => {
      if (editPageMounted && editPageVisible && routeEditId) return prepareEditPage(routeEditId)
    })
  }
})

/* A changed form left by browser Back, a swipe or the sidebar, which cannot be stopped. */
type LeftEditForm = {
  openedForm: string; form: typeof form; imageList: string[]; imageDimensions: ImageDim[]
  streetVerification: typeof streetVerification.value; detectedLocationLabel: string
}

function destroyEditPage() {
  cancelDetection()
  if (editPageDestroyed) return
  editPageDestroyed = true
  closeLeaveDialog()
  if (editReady.value && formState() !== openedForm) {
    leaveForm(editPageAccountToken, `edit:${editId.value}`, {
      ...JSON.parse(formState()), openedForm, imageDimensions: [...imageDimensions.value],
      streetVerification: streetVerification.value, detectedLocationLabel: detectedLocationLabel.value,
    })
  }
  // uni-app can defer Vue unmount after the native page has already left the
  // stack. Invalidate every pending fetch/timer in onUnload itself so an old
  // edit page cannot navigateBack from whatever route is now visible.
  editPageMounted = false
  editPageVisible = false
  editNavigationEpoch += 1
  hideOwnedEditLoadToast()
  routeEditId = ''
  resetEditPrivateState()
  stopAccountTransitionListener()
}

onLoad((options) => {
  routeEditId = typeof options?.id === 'string' ? options.id : ''
})

onShow(() => {
  if (!editPageMounted) return
  editPageVisible = true
  if (!routeEditId) {
    const invalidRouteEpoch = editPrepareEpoch
    const invalidRouteNavigationEpoch = editNavigationEpoch
    showOwnedEditLoadToast(t('publish.editFetchFailed'))
    setTimeout(() => {
      if (
        editPageMounted
        && editPageVisible
        && invalidRouteEpoch === editPrepareEpoch
        && invalidRouteNavigationEpoch === editNavigationEpoch
        && !routeEditId
      ) goBack()
    }, 1500)
    return
  }
  if (!editReady.value) void prepareEditPage(routeEditId)
})

onHide(() => {
  editPageVisible = false
  editNavigationEpoch += 1
  hideOwnedEditLoadToast()
})
onUnload(destroyEditPage)

onUnmounted(destroyEditPage)



const MAX_IMAGES_PUBLISH = 9

function chooseImage() {
  if (submitting.value || stopIfRestricted()) return
  const pickerAccountToken = editPageAccountToken
  if (
    !editReady.value
    || !pickerAccountToken
    || !isAccountRequestCurrent(pickerAccountToken)
  ) return
  const remaining = MAX_IMAGES_PUBLISH - imageList.value.length
  if (remaining <= 0) {
    uni.showToast({ title: t('publish.imageMaxReached'), icon: 'none' })
    return
  }
  uni.chooseImage({
    count: remaining,
    sizeType: ['original'],
    sourceType: ['album', 'camera'],
    success: (res) => {
      if (submitting.value) return
      if (
        !editReady.value
        || editPageAccountToken !== pickerAccountToken
        || !isAccountRequestCurrent(pickerAccountToken)
      ) return
      const picked = Array.isArray(res.tempFilePaths)
        ? res.tempFilePaths
        : res.tempFilePaths ? [res.tempFilePaths] : []
      const accepted = picked.slice(0, Math.max(0, MAX_IMAGES_PUBLISH - imageList.value.length))
      const dropped = picked.length - accepted.length
      imageList.value.push(...accepted)
      imageDimensions.value.push(...accepted.map(() => ({ w: 0, h: 0 })))
      if (dropped > 0) {
        uni.showToast({
          title: t('publish.imageDropped').replace('{n}', String(dropped)),
          icon: 'none',
          duration: 2500,
        })
      }
    },
    fail: (error) => {
      if (!editReady.value || submitting.value || editPageAccountToken !== pickerAccountToken || !isAccountRequestCurrent(pickerAccountToken)) return
      const key = photoPickerErrorKey(error)
      if (key) uni.showToast({ title: t(key), icon: 'none', duration: 3500 })
    },
  })
}

function makeCover(index: number) {
  if (submitting.value || index < 1 || index >= imageList.value.length) return
  const [cover] = imageList.value.splice(index, 1)
  imageList.value.unshift(cover)
  const [dims] = imageDimensions.value.splice(index, 1)
  imageDimensions.value.unshift(dims || { w: 0, h: 0 })
}

function removeImage(index: number) {
  if (submitting.value) return
  imageList.value.splice(index, 1)
  imageDimensions.value.splice(index, 1)
}

const detectedLocationLabel = ref('')
const locationFeedback = ref('')
let locationEditRevision = 0
watch(() => form.location, value => {
  cancelDetection()
  locationEditRevision++
  if (value !== streetVerification.value?.location) streetVerification.value = null
  if (value !== detectedLocationLabel.value) detectedLocationLabel.value = ''
  locationFeedback.value = ''
}, { flush: 'sync' })

async function onDetectLocation() {
  if (submitting.value || detectingLoc.value) return
  const editRevision = locationEditRevision
  const locationAccountToken = editPageAccountToken
  if (
    !editReady.value
    || !locationAccountToken
    || !isAccountRequestCurrent(locationAccountToken)
  ) return
  locationFeedback.value = ''
  const result = await detectLocation({ itemId: editId.value })
  if (submitting.value || editRevision !== locationEditRevision) return
  if (
    !editReady.value
    || editPageAccountToken !== locationAccountToken
    || !isAccountRequestCurrent(locationAccountToken)
  ) return
  if (!result.ok) {
    if (result.reason === 'cancelled') return
    console.warn('[publish-edit] location detect failed')
    /*
     * Phase 1b dispatch: permission_denied → modal (teach the
     * Settings path), other reasons → toast. Mirrors publish/index.vue
     * onDetectLocation character-for-character (modulo debug prefix)
     * per handoff §11 A9 twin-surface lockstep rule.
     */
    if (result.reason === 'permission_denied') {
      locationFeedback.value = t('publish.gpsPermissionDenied')
      permissionModalVisible.value = true
      return
    }
    const reasonKey: Record<string, string> = {
      permission_prompt_dismissed: 'publish.gpsPermissionDismissed',
      position_unavailable: 'publish.gpsUnavailable',
      timeout: 'publish.gpsTimeout',
      geocode_failed: 'publish.gpsGeocodeFailed',
      unsupported: 'publish.gpsUnsupported',
    }
    locationFeedback.value = t(reasonKey[result.reason] || 'publish.gpsUnknownError')
    uni.showToast({
      title: locationFeedback.value,
      icon: 'none',
      duration: 2500,
    })
    return
  }
  form.location = result.location
  streetVerification.value = result.verification || null
  detectedLocationLabel.value = result.location
}


async function onSubmit() {
  // Lock before auth readiness and the high-price confirmation modal so
  // rapid clicks cannot launch two edit/upload transactions in parallel.
  if (stopIfRestricted()) return
  if (submitEntryLocked) return
  submitEntryLocked = true
  const operationEpoch = ++editOperationEpoch
  const operationPrepareEpoch = editPrepareEpoch
  const operationNavigationEpoch = editNavigationEpoch
  const entryAccountToken = editPageAccountToken
  const operationStillOwned = () => (
    operationEpoch === editOperationEpoch
    && operationPrepareEpoch === editPrepareEpoch
    && editPageMounted
    && editReady.value
    && entryAccountToken !== null
    && editPageAccountToken === entryAccountToken
    && isAccountRequestCurrent(entryAccountToken)
  )
  const operationStillCurrent = () => (
    operationStillOwned()
    && operationNavigationEpoch === editNavigationEpoch
    && editPageVisible
  )
  try {
  await awaitAuthReady()
  if (!operationStillCurrent()) return
  if (!requireAuth()) return
  if (!hasVisibleText(form.title)) { uni.showToast({ title: t('publish.needTitle'), icon: 'none' }); return }
  const rawPrice = form.price.trim()
  const price = rawPrice === '' && form.listingType === 'wanted'
    ? 0
    : /^\d+(?:\.\d{1,2})?$/.test(rawPrice)
      ? Number(rawPrice)
      : Number.NaN
  if (!Number.isFinite(price) || price < 0) { uni.showToast({ title: t('publish.needPrice'), icon: 'none' }); return }
  if (!form.category) { uni.showToast({ title: t('publish.needCategory'), icon: 'none' }); return }
  if (form.listingType !== 'wanted' && !hasCategoryDetails(form.category) && !form.condition) { uni.showToast({ title: t('publish.needCondition'), icon: 'none' }); return }
  const details = currentListingDetails()
  // Against what the page loaded: only a departure this edit moves is checked.
  const detailError = listingDetailsError(form.category, details)
    || departureError(details, JSON.parse(loadedEditableSnapshot.value).listing_details)
  if (detailError) { uni.showToast({ title: t(detailError), icon: 'none' }); return }
  if (price > 100000) {
    const confirmed = await new Promise<boolean>((resolve) => {
      uni.showModal({
        title: t('publish.priceTooHigh'),
        content: t('publish.priceTooHighBody'),
        confirmText: t('publish.priceTooHighConfirm'),
        cancelText: t('publish.priceTooHighCancel'),
        confirmColor: DIALOG_WARN,
        success: (r) => resolve(!!r.confirm),
        fail: () => resolve(false),
      })
    })
    if (!confirmed || !operationStillCurrent()) return
  }

  if (!operationStillCurrent() || !entryAccountToken) {
    uni.showToast({ title: t('publish.fail'), icon: 'none' })
    return
  }
  const submitAccountToken = entryAccountToken

  submitting.value = true
  uploadProgress.value = 0
  let uploadedForCleanup: string[] = []
  // See pages/publish/index.vue: the shortfall has to reach the terminal
  // message, or the success toast becomes the user's last word.
  let partialUpload: { done: number; total: number } | null = null
  let uploadAccountToken: UploadAccountToken | null = null
  let updateCommitted = false
  let uploaded: string[] = []
  let uploadedDims: Array<{ w: number; h: number }> = []
  let uploadedSourceIndices: number[] = []
  try {
    const originalImages = [...imageList.value]
    const originalDimensions = [...imageDimensions.value]
    const toUpload = originalImages.filter(img => !img.startsWith('http'))
    if (toUpload.length > 0) {
      try {
        const res = await uploadImagesWithDims(toUpload, {
          entryPoint: 'publish',
          accountToken: submitAccountToken,
        })
        uploaded = res.urls
        uploadedForCleanup = [...res.urls]
        uploadedDims = res.dims
        uploadedSourceIndices = res.sourceIndices
        uploadAccountToken = res.accountToken
        if (
          res.accountToken.userId !== submitAccountToken.userId
          || res.accountToken.generation !== submitAccountToken.generation
          || !isAccountRequestCurrent(submitAccountToken)
        ) {
          throw mutationOutcomeError(new Error('Account changed during item edit upload'), 'not_committed')
        }
      } catch (upErr: any) {
        if (upErr?.heic === true) throw new Error(t('heic.unsupported'))
        throw new Error(upErr?.message || t('publish.uploadFailed'))
      }
      uploadProgress.value = 100
      if (uploaded.length === 0) {
        throw new Error(t('publish.uploadFailed'))
      }
      if (uploaded.length < toUpload.length) {
        if (!operationStillCurrent()) {
          throw mutationOutcomeError(new Error('Account changed during item edit upload'), 'not_committed')
        }
        partialUpload = { done: uploaded.length, total: toUpload.length }
      }
    }

    const { images, imageDimensions: finalDims } = mergeListingImages(originalImages, originalDimensions, {
      urls: uploaded, dims: uploadedDims, sourceIndices: uploadedSourceIndices,
    })

    const trimmedTitle = form.title.trim()
    const trimmedDesc = form.description.trim()
    const titleChanged = trimmedTitle !== loadedTitle.value
    const descChanged = trimmedDesc !== loadedDescription.value
    const textChanged = titleChanged || descChanged
    const sourceLang = authoredLang(`${trimmedTitle}\n${trimmedDesc}`, lang.value)

    const payload: Parameters<typeof commitEditWithCompatibleRetry>[0] = {
      title: trimmedTitle,
      description: trimmedDesc,
      // Wanted post: blanked budget → 0 (open budget); condition N/A → keep the
      // column default. listing_type is intentionally NOT updated (immutable
      // once posted — a sell item stays sell and vice versa).
      price,
      category: form.category as ItemCategory,
      condition: (form.condition || 'good') as ItemCondition,
      location: form.location || '',
      images,
      image_dimensions: finalDims,
      negotiable: form.negotiable,
      listing_details: currentListingDetails(),
    }
    // Seeding a one-key map is how a translation gets requested, so only do it
    // for text that actually changed. A price edit must leave the finished
    // {en, zh} maps of untouched title/description exactly where they are.
    if (titleChanged) payload.title_i18n = trimmedTitle ? { [sourceLang]: trimmedTitle } : null
    if (descChanged) payload.description_i18n = trimmedDesc ? { [sourceLang]: trimmedDesc } : null
    if (textChanged) payload.source_lang = sourceLang

    const updatedItem = await commitEditWithCompatibleRetry(
      { ...payload },
      submitAccountToken,
    )
    // A form left by browser Back during this Save and not yet taken by a newer page is dropped now
    // that the Save is stored; one a newer page has taken stays there.
    takeLeftForm(submitAccountToken, `edit:${updatedItem.id}`)
    if (!operationStillOwned()) {
      throw mutationOutcomeError(new Error('Account changed after item edit'), 'committed')
    }
    updateCommitted = true
    loadedUpdatedAt.value = updatedItem.updated_at
    const removedImages = originalImageUrls.value.filter(url => !images.includes(url))
    // Commit the uploaded URLs/dimensions as the new local baseline before
    // re-enabling Save in finally. Without this, a fast second click during
    // the delayed navigateBack window re-uploaded the same temp file and left
    // the first object orphaned.
    imageList.value = [...images]
    imageDimensions.value = [...finalDims]
    originalImageUrls.value = [...images]
    loadedEditableSnapshot.value = editableSnapshot(updatedItem)
    unknownSaves.clear()
    unconfirmedImageUrls.clear()
    loadedTitle.value = updatedItem.title
    loadedDescription.value = updatedItem.description
    openedForm = formState()
    if (removedImages.length > 0) {
      try {
        await removeOwnedItemImages(removedImages, {
          ownerUserId: updatedItem.user_id,
          telemetrySource: 'publish.edit_removed_image_cleanup',
        })
      } catch (cleanupError) {
        captureException(cleanupError, { tags: { source: 'publish.edit_removed_image_cleanup' }, level: 'warning' })
      }
    }
    if (!operationStillCurrent()) return
    if (partialUpload) {
      uni.showToast({
        title: t('publish.updatedPartial', partialUpload),
        icon: 'none',
        duration: 4000,
      })
    } else {
      uni.showToast({ title: t('publish.updated'), icon: 'success' })
    }
    if (textChanged) scheduleBilingualFill(
      editId.value,
      trimmedTitle,
      trimmedDesc,
      sourceLang,
      updatedItem.updated_at,
      submitAccountToken,
    )
    // Keep both locks held through the success acknowledgement. Releasing in
    // finally while a detached timer was pending allowed a second Save to race
    // the first bilingual fill and surface a false edit conflict.
    await new Promise<void>((resolve) => setTimeout(resolve, 1500))
    if (operationStillCurrent()) goBack()
  } catch (error: any) {
    if (!updateCommitted && shouldCompensateMutationFailure(error) && uploadedForCleanup.length > 0) {
      try {
        await removeOwnedItemImages(uploadedForCleanup, {
          ownerUserId: uploadAccountToken?.userId,
          telemetrySource: 'publish.edit_upload_cleanup',
        })
      } catch (cleanupError) {
        captureException(cleanupError, { tags: { source: 'publish.edit_upload_cleanup' }, level: 'warning' })
      }
    } else if (!updateCommitted && mutationCommitState(error) === 'unknown' && uploadedForCleanup.length > 0) {
      captureException(error, {
        tags: { source: 'publish.edit_commit_unknown', orphan_risk: 'true' },
        extra: { objectCount: uploadedForCleanup.length },
        level: 'warning',
      })
    }
    if (operationStillOwned() && !updateCommitted && mutationCommitState(error) === 'unknown' && uploaded.length > 0) {
      // D-69: the listing may already show these photos. The form keeps their URLs, so the next
      // Save sends them instead of uploading the files again, and a photo that failed to upload
      // stays to be tried again. They join the baseline, so one the next Save leaves out is
      // removed from Storage once that Save is confirmed.
      const kept = mergeListingImages(imageList.value, imageDimensions.value, {
        urls: uploaded, dims: uploadedDims, sourceIndices: uploadedSourceIndices,
      }, true)
      imageList.value = kept.images
      imageDimensions.value = kept.imageDimensions
      originalImageUrls.value = [...originalImageUrls.value, ...uploaded]
      for (const url of uploaded) unconfirmedImageUrls.add(url)
    }
    if (!operationStillCurrent()) return
    // The seller pressed Edit on the solicitation confirm; the form still holds
    // everything they typed.
    if (error?.message === 'ad_declined') return
    if (error?.message === 'Invalid price') {
      uni.showToast({ title: t('publish.priceExceedsLimit'), icon: 'none', duration: 3000 })
      return
    }
    if (error?.message === 'item_edit_conflict') {
      uni.showToast({ title: t('publish.editConflict'), icon: 'none', duration: 3000 })
      await new Promise<void>((resolve) => setTimeout(resolve, 1800))
      if (operationStillCurrent()) goBack()
      return
    }
    if (error?.message === 'item_not_editable') {
      uni.showToast({ title: t('publish.itemNotEditable'), icon: 'none', duration: 3000 })
      await new Promise<void>((resolve) => setTimeout(resolve, 1800))
      if (operationStillCurrent()) goBack()
      return
    }
    captureException(error, { tags: { source: 'publish.edit' }, level: 'error' })
    uni.showToast({
      title: friendlyErrorMessage(error, lang.value as 'en' | 'zh') || t('publish.fail'),
      icon: 'none',
      duration: 3000,
    })
  } finally {
    if (operationEpoch === editOperationEpoch) {
      submitting.value = false
      uploadProgress.value = 0
    }
  }
  } finally {
    if (operationEpoch === editOperationEpoch) submitEntryLocked = false
  }
}
</script>

<style lang="scss" scoped>
/* #ifdef H5 */
.form [aria-disabled="true"] { cursor: wait; opacity: 0.65; }
/* #endif */
.page {
  min-height: 100vh; background: var(--bg-subtle);
  padding-bottom: calc(72px + 62px); max-width: 480px; margin: 0 auto;
}
.auth-check { min-height: 60vh; display: flex; align-items: center; justify-content: center; color: var(--text-subtle); }

/*
  ========== Header (subpage style with back button) ==========
  Replaces the sticky title-only .page-header used in publish/index.vue.
  Mirrors pages/profile/edit.vue's header so the two edit-flow subpages
  have a consistent shape. .header-title gets padding-right equal to
  the back-btn width (32px) so the title is visually centered without
  needing a right-side spacer view.
*/
.header {
  display: flex; align-items: center; padding: 12px 16px;
  padding-top: calc(12px + var(--mp-status-bar, env(safe-area-inset-top, 0px)));
  background: var(--bg-elev-1); border-bottom: 0.5px solid var(--line-hair);
  position: sticky; top: 0; z-index: 50;
}
.back-btn {
  width: 32px; height: 32px; display: flex;
  align-items: center; justify-content: center; cursor: pointer;
}
.header-title {
  flex: 1; text-align: center; font-size: 17px; font-weight: 600;
  color: var(--text-primary); padding-right: 32px;
}

/* ========== Form (verbatim from publish/index.vue) ========== */
.form { background: var(--bg-elev-1); }
.image-section { padding: 16px; }
.image-list { display: flex; flex-wrap: wrap; gap: 9px; }
.image-item { position: relative; width: 96px; height: 96px; }
.preview-image { width: 100%; height: 100%; border-radius: 9px; object-fit: cover; }
.remove-btn {
  position: absolute; top: -5px; right: -5px;
  width: 32px; height: 32px; background: rgba(0,0,0,0.62); backdrop-filter: blur(4px);
  border-radius: 50%; display: flex; align-items: center; justify-content: center;
  cursor: pointer;
}
.cover-tag {
  position: absolute; bottom: 0; left: 0; right: 0;
  background: rgba(0,0,0,0.60); backdrop-filter: blur(4px);
  border-radius: 0 0 9px 9px; text-align: center; padding: 2px 0;
  .cover-tag-label { font-size: 10px; color: #fff; font-weight: 500; }
}
.cover-select { position: absolute; bottom: 0; left: 0; right: 0; min-height: 32px; display: flex; align-items: center; justify-content: center; background: rgba(0,0,0,0.72); color: #fff; font-size: 11px; border-radius: 0 0 9px 9px; cursor: pointer; }
.field-guidance, .price-guidance, .location-guidance { display: block; font-size: 12px; line-height: 1.6; color: var(--text-subtle); }
.field-guidance { margin-top: 8px; }
.price-guidance, .location-guidance { padding: 8px 16px; }
.image-add {
  width: 96px; height: 96px;
  border: 1.5px dashed var(--border-strong);
  border-radius: var(--radius-md);
  background: var(--surface);
  display: flex; flex-direction: column;
  align-items: center; justify-content: center; gap: 4px; cursor: pointer;
  transition: background var(--dur-1, 120ms) var(--ease-std, ease);
  &:active { background: var(--paper-2); }
}
.add-text { font-size: 11px; color: var(--text-subtle); }
.add-count { font-size: 10px; color: var(--text-subtle); margin-top: 2px; font-variant-numeric: tabular-nums; }
.image-tip { font-size: 12px; color: var(--text-subtle); margin-top: 8px; }

/* ========== Upload Progress ========== */
.upload-bar {
  position: relative; height: 28px; margin: 0 16px 8px;
  background: var(--bg-subtle); border-radius: 6px; overflow: hidden;
}
.upload-fill {
  position: absolute; top: 0; bottom: 0; left: 0;
  background: var(--line-hair);
  transition: width 0.3s ease;
}
.upload-text {
  position: relative; z-index: 1;
  font-size: 12px; color: var(--text-secondary); font-weight: 500;
  line-height: 28px; padding-left: 10px;
}

/* ========== Form Groups ========== */
.form-group {
  padding: 13px 16px;
  border-bottom: 0.5px solid var(--line-hair);
  &.row { display: flex; align-items: center; }
}
.label { font-size: 15px; color: var(--text-primary); min-width: 64px; flex-shrink: 0; font-weight: 500; padding-right: 8px; }
.form-input { font-size: 15px; width: 100%; color: var(--text-primary); }
.title-input { font-size: 17px; font-weight: 600; }
.form-textarea { width: 100%; height: 110px; font-size: 15px; line-height: 1.6; color: var(--text-primary); overflow-y: auto; word-break: normal; overflow-wrap: break-word; }
.price-input {
  display: flex; align-items: center; flex: 1;
  .currency { font-size: 17px; color: var(--text-primary); font-weight: 700; margin-right: 4px; }
}
.flex-input { flex: 1; }
.char-count { display: block; text-align: right; font-size: 11px; color: var(--text-subtle); margin-top: 4px; }


.field-header {
  display: flex; align-items: center; cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}
.field-value {
  flex: 1; text-align: right; font-size: 15px; color: var(--text-primary);
  &.placeholder { color: var(--text-subtle); }
}
.chevron {
  display: flex; margin-left: 8px;
  transition: transform 0.2s;
  &.open { transform: rotate(90deg); }
}

.pill-grid {
  display: flex; flex-wrap: wrap; gap: 8px;
  padding-top: 12px; animation: fadeIn 0.15s ease;
}
@keyframes fadeIn { from { opacity: 0; transform: translateY(-4px); } to { opacity: 1; transform: none; } }
.sel-pill {
  padding: 7px 14px; border-radius: 8px; font-size: 13px;
  background: var(--bg-subtle); color: var(--text-secondary); cursor: pointer;
  transition: all 0.12s; font-weight: 500;
  position: relative;
  &.active {
    background: var(--accent-primary); color: var(--ink-inverse);
    padding-right: 26px;
  }
  &:active { transform: scale(0.96); }
}
.sel-pill-clear { position: absolute; right: 7px; top: 50%; transform: translateY(-50%); opacity: 0.72; }
.cond-pill {
  display: flex; flex-direction: column; gap: 2px; align-items: flex-start;
  padding: 8px 14px;
  min-width: 112px;
}
.cp-name { font-size: 13px; font-weight: 600; }
.cp-hint { font-size: 10px; opacity: 0.7; line-height: 1.25; }
.cond-pill.active .cp-hint { color: rgba(255,255,255,0.8); }

@keyframes spin { to { transform: rotate(360deg); } }

/* ========== Toggle ========== */
.toggle-row { cursor: pointer; -webkit-tap-highlight-color: transparent; }
.toggle-hint { flex: 1; font-size: 13px; color: var(--text-subtle); text-align: right; margin-right: 10px; }
.toggle {
  width: 44px; height: 26px; border-radius: 13px;
  background: var(--border-strong);
  position: relative; transition: background var(--dur-2, 220ms) var(--ease-std, ease);
  flex-shrink: 0;
  &.on { background: var(--success); }
}
.toggle-knob {
  width: 22px; height: 22px; border-radius: 50%; background: var(--bg-elev-1);
  position: absolute; top: 2px; left: 2px; transition: transform 0.25s;
  box-shadow: var(--shadow-soft);
}
.toggle.on .toggle-knob { transform: translateX(18px); }

/*
  ========== Submit (Hybrid header decision) ==========
  This subpage keeps the bottom .submit-bar with the "Save Changes"
  button instead of moving Save into the top header. The 56px bottom
  offset accounts for the absent CustomTabBar — but mp-weixin and H5
  agree: position:fixed / safe-area-inset-bottom is the same calc as
  publish/index.vue. Kept identical so users get muscle-memory match
  with the new-publish flow.
*/
.submit-bar {
  position: fixed; bottom: calc(56px + env(safe-area-inset-bottom, 0px));
  left: 50%; transform: translateX(-50%);
  width: 100%; max-width: 480px; padding: 9px 16px;
  /* fill + blur + top hairline come from .u-glass + .u-glass--hair-t */
  z-index: 40;
}
.submit-btn {
  width: 100%; height: 46px; background: var(--accent-primary); color: var(--ink-inverse);
  border-radius: 23px; font-size: 15px; font-weight: 600;
  display: flex; align-items: center; justify-content: center; border: none;
  &.disabled { opacity: 0.3; }
  &:active { opacity: 0.8; }
}

/* #ifdef H5 */
@media (min-width: 768px) {
  /* Adaptive shell: rail reserves the left; fill + center the form, and
     re-center the fixed submit bar under the 720px form column. */
  .page { max-width: none; margin: 0; }
  /* Keep the back button reachable on desktop (the sidebar is global nav,
     not "return to the item you came from") and align it with the form. */
  .header { max-width: 720px; margin-left: auto; margin-right: auto; }
  .form { max-width: 720px; margin-left: auto; margin-right: auto; }
  .submit-bar { bottom: 0; left: var(--sidebar-w); right: 0; width: auto; max-width: 720px; margin-left: auto; margin-right: auto; transform: none; }
}
/* #endif */
</style>
