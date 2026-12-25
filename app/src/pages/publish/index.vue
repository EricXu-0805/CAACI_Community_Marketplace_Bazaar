<template>
  <view class="page has-sidebar" :class="mpThemeClass" :style="mpChrome">
    <!-- #ifndef H5 -->
    <AppToast />
    <!-- #endif -->
    <!-- #ifdef H5 -->
    <AppSidebar current="publish" />
    <!-- #endif -->

    <!-- One accessible page heading across desktop and mobile layouts. -->
    <text class="sr-only" role="heading" aria-level="1">{{ t(form.listingType === 'wanted' ? 'home.publishWanted' : 'publish.title') }}</text>

    <!-- Responsive page header -->
    <view v-if="publishReady" class="page-header">
      <text class="ph-title">{{ t(form.listingType === 'wanted' ? 'home.publishWanted' : 'publish.title') }}</text>
    </view>

    <view v-if="!publishReady" class="auth-check" role="status" aria-live="polite">
      <view class="auth-check-spinner"></view>
      <text class="auth-check-text">{{ t('login.wait') }}</text>
    </view>

    <view v-if="publishReady" class="form" :aria-busy="submitting ? 'true' : 'false'">
      <view v-if="draftStorageUnavailable" class="recovery-notice draft-storage-notice" role="status">
        {{ t('publish.draftSessionOnly') }}
      </view>
      <view v-if="publishOutcomeUncertain && !submitting" class="recovery-notice" role="status">
        {{ t('publish.recoveryNotice') }}
      </view>
      <!-- 出售 / 求购 — a wanted post (migration 054) relaxes price + condition. -->
      <view class="listing-type-seg" role="group" :aria-label="t('publish.title')">
        <view
          :class="['lt-seg', 'u-press', { on: form.listingType === 'sell' }]"
          role="button" :aria-disabled="submitting ? 'true' : 'false'"
          :aria-label="t('publish.typeSell')"
          :aria-pressed="form.listingType === 'sell' ? 'true' : 'false'"
          @click="!submitting && (form.listingType = 'sell')"
        >
          <text class="lt-seg-label">{{ t('publish.typeSell') }}</text>
        </view>
        <view
          :class="['lt-seg', 'u-press', { on: form.listingType === 'wanted' }]"
          role="button" :aria-disabled="submitting ? 'true' : 'false'"
          :aria-label="t('publish.typeWanted')"
          :aria-pressed="form.listingType === 'wanted' ? 'true' : 'false'"
          @click="!submitting && (form.listingType = 'wanted')"
        >
          <text class="lt-seg-label">{{ t('publish.typeWanted') }}</text>
        </view>
      </view>

      <view class="ask-community" role="button" :aria-disabled="submitting ? 'true' : 'false'" @click="askCommunity">
        <text>{{ t('publish.askCommunity') }}</text>
      </view>

      <view class="image-section">
        <text class="section-title">{{ t('publish.photosHeading') }}</text>
        <view class="image-list">
          <view v-for="(img, i) in imageList" :key="i" class="image-item">
            <image :src="img" alt="Photo" mode="aspectFill" class="preview-image" />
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

      <view id="publish-title-field" class="form-group title-group">
        <text class="field-label">{{ t('publish.titleLabel') }}</text>
        <input :disabled="submitting" v-model="form.title" :focus="focusedField === 'title'" :aria-describedby="fieldErrors.title ? 'publish-title-error' : undefined" :aria-invalid="fieldErrors.title ? 'true' : 'false'" :placeholder="t(form.listingType === 'wanted' ? 'publish.wantedTitleExample' : 'publish.titleExample')" :aria-label="form.listingType === 'wanted' ? t('publish.wantedTitlePlaceholder') : t('publish.titlePlaceholder')" maxlength="50" class="form-input title-input" @focus="onFieldFocus" @blur="onFieldBlur('title')" />
        <text v-if="fieldErrors.title" id="publish-title-error" class="field-error" role="alert">{{ fieldErrors.title }}</text>
        <text class="char-count">{{ form.title.length }}/50</text>
      </view>

      <view id="publish-price-field" class="form-group">
        <view class="price-row">
          <text class="label">{{ form.listingType === 'wanted' ? t('publish.budget') : t('publish.price') }}</text>
          <view class="price-input">
            <text class="currency">$</text>
            <input :disabled="submitting" v-model="form.price" :focus="focusedField === 'price'" :aria-describedby="fieldErrors.price ? 'publish-price-error' : undefined" :aria-invalid="fieldErrors.price ? 'true' : 'false'" type="digit" :placeholder="form.listingType === 'wanted' ? t('publish.budgetPlaceholder') : '0.00'" :aria-label="form.listingType === 'wanted' ? t('publish.budget') : t('publish.price')" class="form-input" @focus="onFieldFocus" @blur="onFieldBlur('price')" />
          </view>
        </view>
        <text v-if="fieldErrors.price" id="publish-price-error" class="field-error" role="alert">{{ fieldErrors.price }}</text>
      </view>



      <text class="price-guidance">{{ t(form.listingType === 'wanted' ? 'publish.budgetHint' : 'publish.priceHint') }}</text>

      <!-- Category: inline pill selector -->
      <view class="form-group">
        <view
          id="publish-category-field"
          class="field-header"
          role="button" tabindex="0" :aria-disabled="submitting ? 'true' : 'false'"
          :aria-label="t('publish.category')"
          :aria-describedby="fieldErrors.category ? 'publish-category-error' : undefined"
          :aria-expanded="categoryOpen ? 'true' : 'false'"
          aria-controls="publish-category-options"
          @click="!submitting && (showCat = !showCat)"
        >
          <text class="label">{{ t('publish.category') }}</text>
          <text :class="['field-value', { placeholder: !form.category }]">
            {{ form.category ? t('cat.' + form.category) : t('publish.categorySelect') }}
          </text>
          <view :class="['chevron', { open: categoryOpen }]"><UIcon name="chevron-right" size="xs" color="text-faint" /></view>
        </view>
        <text v-if="fieldErrors.category" id="publish-category-error" class="field-error" role="alert">{{ fieldErrors.category }}</text>
        <view v-if="categoryOpen" id="publish-category-options" class="pill-grid">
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
          id="publish-condition-field"
          class="field-header"
          role="button" tabindex="0" :aria-disabled="submitting ? 'true' : 'false'"
          :aria-label="t('publish.condition')"
          :aria-describedby="fieldErrors.condition ? 'publish-condition-error' : undefined"
          :aria-expanded="conditionOpen ? 'true' : 'false'"
          aria-controls="publish-condition-options"
          @click="!submitting && (showCond = !showCond)"
        >
          <text class="label">{{ t('publish.condition') }}</text>
          <text :class="['field-value', { placeholder: !form.condition }]">
            {{ form.condition ? t('condition.' + form.condition) : t('publish.conditionSelect') }}
          </text>
          <view :class="['chevron', { open: conditionOpen }]"><UIcon name="chevron-right" size="xs" color="text-faint" /></view>
        </view>
        <text v-if="fieldErrors.condition" id="publish-condition-error" class="field-error" role="alert">{{ fieldErrors.condition }}</text>
        <view v-if="conditionOpen" id="publish-condition-options" class="pill-grid">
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

      <view v-if="hasCategoryDetails(form.category)" id="publish-details-field" role="group" :aria-describedby="fieldErrors.details ? 'publish-details-error' : undefined">
        <ListingCategoryFields v-model="form.details" :category="form.category" :listing-type="form.listingType" :disabled="submitting" @focus="onFieldFocus" @blur="onFieldBlur" />
        <text v-if="fieldErrors.details" id="publish-details-error" class="field-error details-error" role="alert">{{ fieldErrors.details }}</text>
      </view>

      <view id="publish-description-field" class="form-group description-group">
        <text class="field-label">{{ t('publish.descriptionOptional') }}</text>
        <textarea :disabled="submitting" v-model="form.description" :focus="focusedField === 'description'" :aria-describedby="fieldErrors.description ? 'publish-description-error' : undefined" :aria-invalid="fieldErrors.description ? 'true' : 'false'" :placeholder="t(form.listingType === 'wanted' ? 'publish.wantedDescPlaceholder' : 'publish.descPlaceholder')" :aria-label="t(form.listingType === 'wanted' ? 'publish.wantedDescPlaceholder' : 'publish.descPlaceholder')" maxlength="500" class="form-textarea" @focus="onFieldFocus" @blur="onFieldBlur('description')" />
        <text v-if="fieldErrors.description" id="publish-description-error" class="field-error" role="alert">{{ fieldErrors.description }}</text>
        <text class="field-guidance">{{ t('publish.guide.' + (form.listingType === 'wanted' ? 'wanted' : form.category || 'general')) }}</text>
        <text class="char-count">{{ form.description.length }}/500</text>
      </view>

      <PickupLocationField
        v-model="form.location"
        :disabled="submitting"
        :detecting="detectingLoc"
        :phase="locationPhase"
        :verified="!!streetVerification"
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

    <view v-show="publishReady && !typing" class="submit-bar">
      <UButton size="lg" block :loading="submitting" @click="onSubmit">
        {{ t(form.listingType === 'wanted' ? 'home.publishWanted' : 'publish.submit') }}
      </UButton>
    </view>

    <CustomTabBar v-if="publishReady" current="publish" :hidden="typing" />

    <PermissionDeniedModal
      v-if="publishReady"
      :visible="permissionModalVisible"
      return-focus-selector=".locate-btn"
      @close="permissionModalVisible = false"
    />
  </view>
</template>

<script setup lang="ts">
import { photoPickerErrorKey } from '../../utils/photoPicker'
import { mergeListingImages } from '../../utils/listingImages'
import { consumePublishNavigationIntent, parsePublishNavigationIntent, type PublishNavigationIntent } from '../../api/navigationIntent'
import { getActiveAccountId, captureAccountIdentityGeneration } from '../../composables/accountScope'
import { mpChromeVars, mpThemeClass } from '../../composables/useMpChrome'
const mpChrome = mpChromeVars()
// #ifndef H5
import AppToast from '../../components/AppToast.vue'
// #endif
import { watch, ref, reactive, computed, onUnmounted, nextTick } from 'vue'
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
import { friendlyErrorMessage, PUBLISHABLE_CATEGORIES } from '../../utils'
import { checkContent } from '../../utils/contentSafety'
import { hasVisibleText } from '../../utils/communityEvents'
import { DIALOG_INK, DIALOG_WARN } from '../../utils/dialogColors'
import { captureException } from '../../utils/sentry'
import type { ItemCategory, ItemCondition } from '../../types'
// #ifdef H5
import AppSidebar from '../../components/AppSidebar.vue'
// #endif
import CustomTabBar from '../../components/CustomTabBar.vue'
import PermissionDeniedModal from '../../components/PermissionDeniedModal.vue'
import UIcon from '../../components/UIcon.vue'
import ListingPreview from '../../components/ListingPreview.vue'
import ListingCategoryFields from '../../components/ListingCategoryFields.vue'
import { emptyListingDetailForm, hasCategoryDetails, listingDetailsFromForm, listingDetailsError, listingDetailFormFromValue, departureError } from '../../utils/listingDetails'
import { publishDraftDocumentId, restorableDraftImages } from '../../utils/publishDraft'
import { createClientMessageId as createPublishId } from '../../api/clientMessageId'
import PickupLocationField from '../../components/PickupLocationField.vue'
import UButton from '../../components/UButton.vue'
import {
  captureAccountRequest,
  isAccountRequestCurrent,
  onAccountTransition,
  type AccountRequestToken,
} from '../../composables/accountScope'
import {
  readAccountPrivateStorage,
  removeAccountPrivateStorage,
  writeAccountPrivateStorage,
} from '../../api/accountLocalPrivacy'

const { t, lang } = useI18n()

const { detectLocation, cancelDetection, detecting: detectingLoc, phase: locationPhase } = useLocation()
const streetVerification = useStreetVerification()
function locationCheckToken() {
  const receipt = streetVerification.value
  return receipt?.location === form.location && Date.parse(receipt.expires_at) > Date.now() ? receipt.token : undefined
}
const { currentUser, requireAuth, awaitAuthReady } = useAuth()
const { createItem, updateItem, fetchItem, uploadImagesWithDims, removeOwnedItemImages, fetchItems } = useItems()
const { translateItemContent } = useTranslate()

/*
 * Fire-and-forget bilingual filler.
 *
 * Publish UX must not block on translation — the endpoint can be cold
 * (8s) and we already pay 5-10s for moderation. So we insert the row
 * with only the source-language entry in title_i18n, pop the success
 * toast immediately, and THEN ask the translator to fill the other
 * locale(s) and patch the row via updateItem. If the network drops or
 * the endpoint returns garbage, the i18n map stays partial and the
 * reader-side fallback (`map[lang] ?? original`) simply shows the
 * author's original text in whatever language they typed it in — not
 * a regression from the pre-migration state.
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
    // Nothing new — author-only map already in DB.
    if (titleKeys.length <= 1 && descKeys.length <= 1) return

    await updateItem(itemId, {
      title_i18n: Object.keys(title_i18n).length ? title_i18n : null,
      description_i18n: Object.keys(description_i18n).length ? description_i18n : null,
    }, { expectedUpdatedAt, accountToken })
  } catch (err) {
    console.warn('[publish] bilingual fill skipped')
  }
}


const categoryKeys: ItemCategory[] = PUBLISHABLE_CATEGORIES
const conditionKeys = ['new', 'like_new', 'good', 'fair', 'defective']

const imageList = ref<string[]>([])
const showCat = ref(false)
const showCond = ref(false)
const submitting = ref(false)
let submitEntryLocked = false
let publishItemId = createPublishId()
const publishOutcomeUncertain = ref(false)
const uploadProgress = ref(0)
const publishReady = ref(false)

/*
 * While a text field has focus on a PHONE viewport, hide the fixed
 * submit bar + tab bar. With the keyboard open both bars land right
 * above it (H5 interactive-widget shrinks the layout viewport; mp's
 * adjust-position pushes the page) and wedge the form into a sliver —
 * Eric device report 07-13. Desktop has no on-screen keyboard, so ≥768px
 * viewports keep the bars. 120ms blur grace stops the bars flashing
 * when focus hops between fields.
 */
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
/*
 * Whether this is a phone is read from the window as it is now. It used to be
 * asked once, when the field took focus: a window widened with that field
 * still focused kept the bar hidden at a width where it is the only way to
 * publish, and a field focused in a wide window never hid it on a phone.
 */
const phoneViewport = ref(isPhoneViewport())
// #ifdef H5
const syncPhoneViewport = () => { phoneViewport.value = isPhoneViewport() }
if (typeof window !== 'undefined') window.addEventListener('resize', syncPhoneViewport)
onUnmounted(() => { if (typeof window !== 'undefined') window.removeEventListener('resize', syncPhoneViewport) })
// #endif
/*
 * After a refused Post both bars stay where they are for a moment although its problem field
 * now has the focus: the second tap of a double tap meets Post again, not whatever the form,
 * scrolled to that field, brought under the finger. A field the member taps hides them at once.
 */
const REFUSED_POST_HOLD_MS = 800
const barsHeld = ref(false)
let barsHeldT: ReturnType<typeof setTimeout> | null = null
// The refused Post's own focus on a text field is not a member's tap; it ends nothing.
let refusalFocusPending = false
function holdBarsAfterRefusal(field: PublishField) {
  if (barsHeldT) clearTimeout(barsHeldT)
  barsHeld.value = true
  refusalFocusPending = field === 'title' || field === 'description' || field === 'price'
  barsHeldT = setTimeout(releaseBars, REFUSED_POST_HOLD_MS)
}
function releaseBars() {
  if (barsHeldT) clearTimeout(barsHeldT)
  barsHeldT = null
  barsHeld.value = false
  refusalFocusPending = false
}
const typing = computed(() => fieldFocused.value && phoneViewport.value && !barsHeld.value)
function onFieldFocus() {
  if (typingT) clearTimeout(typingT)
  if (refusalFocusPending) refusalFocusPending = false
  else releaseBars()
  fieldFocused.value = true
}
function onFieldBlur(field?: PublishField) {
  if (typingT) clearTimeout(typingT)
  typingT = setTimeout(() => { fieldFocused.value = false }, 120)
  // A field focused for its problem keeps :focus until it is left, or a rebuilt form
  // focuses it again. Only its own blur clears it: focusPublishField moves the focus
  // from one field to the next, and the field it leaves blurs after that.
  if (!field || focusedField.value !== field) return
  // #ifdef H5
  // The window itself losing focus blurs the field too. That is not leaving it: the field keeps
  // :focus and takes the typing again when the window returns.
  if (!document.hasFocus()) return
  // #endif
  focusedField.value = ''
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

const categoryOpen = computed(() => showCat.value || !form.category)
const conditionOpen = computed(() => showCond.value || (!!form.category && !form.condition))
type PublishField = 'title' | 'description' | 'price' | 'category' | 'condition' | 'details'
const fieldErrors = ref<Partial<Record<PublishField, string>>>({})
const focusedField = ref<PublishField | ''>('')
watch(() => form.title, () => { delete fieldErrors.value.title })
watch(() => form.description, () => { delete fieldErrors.value.description })
watch(() => form.price, () => { delete fieldErrors.value.price })
watch(() => form.category, () => {
  delete fieldErrors.value.category
  if (!form.category || hasCategoryDetails(form.category)) delete fieldErrors.value.condition
  delete fieldErrors.value.details
})
watch(() => form.condition, () => { delete fieldErrors.value.condition })
// ListingCategoryFields emits a new object on every blur; only a changed value clears the line.
watch(() => JSON.stringify(form.details), () => { delete fieldErrors.value.details })
watch(() => form.listingType, () => { fieldErrors.value = {} })

async function focusPublishField(field: PublishField) {
  focusedField.value = ''
  await nextTick()
  if (field === 'title' || field === 'description' || field === 'price') focusedField.value = field
  await nextTick()
  // The problem line itself goes to the middle of the screen, below the sticky header and
  // above the publish bar; centring a tall group such as housing details can hide its line.
  const selector = `#publish-${field}-error`
  // #ifdef H5
  if (field === 'category' || field === 'condition') {
    document.querySelector<HTMLElement>(`#publish-${field}-field`)?.focus({ preventScroll: true })
  }
  document.querySelector<HTMLElement>(selector)?.scrollIntoView({
    block: 'center',
    behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
  })
  // #endif
  // #ifndef H5
  uni.pageScrollTo({ selector, offsetTop: -uni.getWindowInfo().windowHeight / 2, duration: 250 })
  // #endif
}

function askCommunity() {
  if (submitting.value) return
  uni.switchTab({ url: '/pages/plaza/index' })
}

/*
 * Phase 1b: permission_denied now opens a modal (LocationPermission
 * DeniedModal) instead of a fleeting toast. The modal teaches users
 * the Settings path; other failure reasons stay as toast since
 * they're either retryable or environmental.
 */
const permissionModalVisible = ref(false)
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

/*
 * Tag toggle handlers: tapping the currently-active pill clears the
 * selection (form.category / form.condition becomes ''). This is what
 * lets users escape the "I picked a category by mistake, now the form
 * is permanently dirty" trap. The pill's active style adds a × hint
 * (see .sel-pill.active::after in the scoped styles) to advertise
 * that re-tapping unselects. Choices collapse after a selection; clearing
 * a required choice opens its options again.
 */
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
 * Edit-mode entry was split into pages/publish/edit.vue (registered as
 * a non-tabbar subpage in pages.json). This file is now exclusively the
 * tabbar "Post" entry for new-listing creation. onLoad accepts a validated
 * sale/wanted/category context from a login return, never an edit id.
 */



const MAX_IMAGES_PUBLISH = 9

/* ---------- Draft save ----------
   Persist in-progress form data to local storage so users don't lose
   work when they accidentally tap a tabbar icon mid-compose. Scoped to
   new-item mode only (edit mode has a live item row already). */
const DRAFT_KEY = 'publish_draft_v1'
const draftStorageUnavailable = ref(false)
let routePublishIntent: PublishNavigationIntent | null = null
// Visit-only fallback for blocked/quota-limited storage. Never shared across accounts.
let visitDraft: PublishDraft | null | undefined
let visitDraftIsTemporary = false
onLoad((options) => { routePublishIntent = parsePublishNavigationIntent(options || {}) })
function applyPublishContext(intent: PublishNavigationIntent | null) {
  if (!intent) return
  resetForm()
  form.listingType = intent.listingType
  form.category = intent.category
  initialContext.category = intent.category
  initialContext.listingType = intent.listingType
}

const initialContext = reactive({ category: '', listingType: 'sell' })
const isDirty = computed(() => {
  return (
    form.title.trim().length > 0 ||
    form.description.trim().length > 0 ||
    form.price.trim().length > 0 ||
    form.category !== initialContext.category ||
    form.condition !== '' ||
    form.location.trim().length > 0 ||
    form.negotiable !== false ||
    form.listingType !== initialContext.listingType ||
    Object.values(form.details).some(Boolean) ||
    imageList.value.length > 0
  )
})

function saveDraft(images = imageList.value) {
  if (!publishPageAccountToken || !isAccountRequestCurrent(publishPageAccountToken)) return false
  const snapshot: PublishDraft = {
    form: { ...form, details: { ...form.details } },
    images: [...images],
    itemId: publishItemId,
    outcomeUncertain: publishOutcomeUncertain.value,
    documentId: publishDraftDocumentId,
    savedAt: Date.now(),
  }
  visitDraft = snapshot
  const durable = writeAccountPrivateStorage(DRAFT_KEY, snapshot)
  visitDraftIsTemporary = !durable
  return durable
}

function checkpointDraft() {
  if (publishPageMounted && publishReady.value && publishVisible && isDirty.value) saveDraft()
}

// Browser Back, reload and backgrounding do not go through uni.switchTab.
// Synchronous storage lets the last edit survive without delaying navigation.
// #ifdef H5
function checkpointHiddenDraft() {
  if (document.visibilityState === 'hidden') checkpointDraft()
}
window.addEventListener('pagehide', checkpointDraft)
document.addEventListener('visibilitychange', checkpointHiddenDraft)
// #endif

function clearDraft() {
  visitDraft = null
  visitDraftIsTemporary = false
  removeAccountPrivateStorage(DRAFT_KEY)
}

type PublishDraft = { form: Record<string, any>; images: string[]; savedAt: number; documentId?: string; itemId?: string; outcomeUncertain?: boolean }

function loadDraft(): PublishDraft | null {
  if (visitDraft !== undefined) return visitDraft
  try {
    const stored = readAccountPrivateStorage<unknown>(DRAFT_KEY, null)
    if (!stored.allowed) return null
    const raw = stored.value
    if (!raw || typeof raw !== 'object') return null
    return raw as PublishDraft
  } catch { return null }
}

function applyDraft(draft: PublishDraft) {
  invalidateDraftDecision()
  draftStorageUnavailable.value = visitDraftIsTemporary
  publishItemId = typeof draft.itemId === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(draft.itemId) ? draft.itemId : createPublishId()
  publishOutcomeUncertain.value = draft.outcomeUncertain === true
  Object.assign(form, draft.form)
  form.details = { ...emptyListingDetailForm(), ...draft.form?.details }
  const images = Array.isArray(draft.images) ? draft.images : []
  imageList.value = [...images]
  // #ifdef H5
  imageList.value = restorableDraftImages(images, draft.documentId)
  // #endif
  uni.showToast({
    title: t(imageList.value.length < images.length ? 'publish.draftPhotosExpired' : 'publish.draftRestored'),
    icon: 'none',
    duration: imageList.value.length < images.length ? 5000 : 1500,
  })
}

/*
 * Reset all form state to defaults — used after the user picks "Save"
 * or "Discard" in the draft prompt. Critical: without this reset the
 * form stays dirty after the prompt closes, which means the recursive
 * uni.switchTab() inside promptSaveDraft would
 * trigger the SAME tab guard, the SAME prompt, and uni.showModal's
 * single-instance lock would swallow the second modal silently — user
 * sees "stuck on publish, second tap does nothing". Resetting first
 * makes isDirty=false, so the recursive switchTab passes through the
 * guard cleanly.
 */
function resetForm() {
  invalidateDraftDecision()
  fieldErrors.value = {}
  focusedField.value = ''
  cancelDetection()
  initialContext.category = ''
  initialContext.listingType = 'sell'
  streetVerification.value = null
  draftStorageUnavailable.value = false
  publishItemId = createPublishId()
  publishOutcomeUncertain.value = false
  form.title = ''
  form.description = ''
  form.price = ''
  form.category = ''
  form.condition = ''
  form.location = ''
  form.negotiable = false
  form.listingType = 'sell'
  form.details = emptyListingDetailForm()
  showCat.value = false
  showCond.value = false
  imageList.value = []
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

function isCurrentPublishRoute() {
  const pages = getCurrentPages()
  return pages[pages.length - 1]?.route === 'pages/publish/index'
}

function invalidateDraftDecision() {
  draftDecisionEpoch += 1
  draftPromptOpen = false
}

function promptSaveDraft(url: string) {
  if (draftPromptOpen) return
  draftPromptOpen = true
  // A show version changes on background/resume; this decision belongs to
  // the current form and page visit, with its own captured destination.
  const promptEpoch = ++draftDecisionEpoch
  const promptAccountToken = publishPageAccountToken
  uni.showModal({
    title: t('publish.draftPromptTitle'),
    content: t('publish.draftPromptBody'),
    confirmText: t('publish.draftSave'),
    cancelText: t('publish.draftDiscard'),
    confirmColor: DIALOG_INK,
    success: (r) => {
      // A late callback must not unlock or consume a newer dialog.
      if (promptEpoch !== draftDecisionEpoch) return
      draftPromptOpen = false
      if (
        !publishPageMounted
        || !publishVisible
        || !isCurrentPublishRoute()
        || !promptAccountToken
        || publishPageAccountToken !== promptAccountToken
        || !isAccountRequestCurrent(promptAccountToken)
      ) return
      if (r.confirm) {
        const durable = saveDraft()
        // A valid account can keep the draft for this visit even when the
        // browser rejects storage. Never trap the user in the save dialog.
        if (!visitDraft) return
        resetForm()
        uni.showToast({ title: t(durable ? 'publish.draftSaved' : 'publish.draftSavedVisit'), icon: 'none', duration: durable ? 1500 : 5000 })
      } else if (r.cancel) {
        clearDraft()
        resetForm()
      } else {
        // Modal dismissed without a clear confirm/cancel (rare on H5
        // but possible on mp). Don't navigate — leave the form alone
        // and let the user try again. Equivalent to fail() below.
        return
      }
      uni.switchTab({ url })
    },
    /*
     * Modal failed to show at all (very rare — usually means uni runtime
     * is in a degraded state). Only release this dialog's lock; never
     * unlock a newer prompt or navigate without a decision.
     */
    fail: () => { if (promptEpoch === draftDecisionEpoch) draftPromptOpen = false },
  })
}

/* Tabbar uses uni.switchTab, which bypasses navigation guards. The
   official escape hatch is uni.addInterceptor('switchTab'). Scope the
   interceptor to this page's lifetime so other pages don't inherit it. */
let switchTabInterceptor: { invoke: (args: any) => boolean } | null = null
let draftPromptOpen = false
let draftDecisionEpoch = 0
const removeScopedInterceptor = uni.removeInterceptor as unknown as (
  method: string,
  interceptor: { invoke: (args: any) => boolean },
) => void

function installTabGuard() {
  if (switchTabInterceptor) return
  switchTabInterceptor = {
    invoke(args: { url: string }) {
      /* Staying on the publish tab itself shouldn't trigger the prompt. */
      if (args.url && args.url.includes('/pages/publish/index')) return true
      if (!isDirty.value) return true
      if (draftPromptOpen) return false
      promptSaveDraft(args.url)
      return false
    },
  }
  uni.addInterceptor('switchTab', switchTabInterceptor)
}

function removeTabGuard() {
  if (switchTabInterceptor) {
    // Passing only the method removes every interceptor registered for that
    // navigation API, including App.vue's consent/suspension gate. Remove this
    // page's exact handler so the global fail-closed gate remains installed.
    removeScopedInterceptor('switchTab', switchTabInterceptor)
    switchTabInterceptor = null
  }
}

let publishShowVersion = 0
let publishPageAccountToken: AccountRequestToken | null = null
let publishVisible = false
let publishOperationEpoch = 0
let publishPageMounted = true
// App hide precedes the current page's hide on both H5 and mini-programs.
// Consume it once so a later route departure, even while hidden, invalidates.
let publishBackgroundHide = false
function markPublishBackgroundHide() { publishBackgroundHide = publishVisible }
uni.onAppHide(markPublishBackgroundHide)

function resetPublishMemoryState() {
  visitDraft = undefined
  visitDraftIsTemporary = false
  draftPromptOpen = false
  publishShowVersion += 1
  publishOperationEpoch += 1
  publishReady.value = false
  publishPageAccountToken = null
  submitEntryLocked = false
  submitting.value = false
  uploadProgress.value = 0
  permissionModalVisible.value = false
  if (typingT) {
    clearTimeout(typingT)
    typingT = null
  }
  releaseBars()
  fieldFocused.value = false
  removeTabGuard()
  resetForm()
}

const stopAccountTransitionListener = onAccountTransition(() => {
  // This runs inside transitionAccount(), before useAuth publishes the next
  // profile. Hide and erase A's mounted refs synchronously, then only re-open
  // the still-visible tab after B/anonymous auth and durable storage ownership
  // have settled.
  resetPublishMemoryState()
  // Anonymous startup/sign-out also invalidates the pending preparation.
  // Re-run it so the settled anonymous state can open login; otherwise the
  // stale showVersion exits and leaves "Please wait" on screen indefinitely.
  if (publishVisible) {
    void Promise.resolve().then(() => {
      if (publishPageMounted && publishVisible) return preparePublishPage()
    })
  }
})

async function preparePublishPage() {
  const showVersion = ++publishShowVersion
  publishReady.value = false
  removeTabGuard()

  // A null profile during app startup is not proof of an anonymous session.
  // Wait for the shared auth handshake before deciding whether to open login,
  // and keep the editable form hidden until that decision is authoritative.
  const state = await awaitAuthReady()
  if (showVersion !== publishShowVersion) return
  if (state !== 'authenticated') {
    requireAuth(undefined, 'reLaunch')
    return
  }
  if (!requireAuth() || !currentUser.value) return
  // The listing form never opens while restricted (D-49); deep links and
  // back navigation land here without the tab-bar guard.
  if (stopIfRestricted()) {
    uni.switchTab({ url: '/pages/index/index' })
    return
  }

  const nextAccountToken = captureAccountRequest(currentUser.value.id)
  if (
    publishPageAccountToken
    && (
      publishPageAccountToken.userId !== nextAccountToken.userId
      || publishPageAccountToken.generation !== nextAccountToken.generation
    )
  ) {
    // The tab instance survives account switches; never submit the previous
    // account's in-memory form under the new session. accountLocalPrivacy owns
    // persistent A -> B cleanup; this page only clears mounted refs here.
    resetForm()
  }
  // Keep this token stable across a permission prompt/background resume when
  // the authenticated account epoch has not changed.
  if (!publishPageAccountToken || !isAccountRequestCurrent(publishPageAccountToken)) publishPageAccountToken = nextAccountToken

  publishReady.value = true
  const intent = consumePublishNavigationIntent({ userId: getActiveAccountId(), identityGeneration: captureAccountIdentityGeneration() }) || routePublishIntent
  routePublishIntent = null
  const draft = loadDraft()
  if ((draft && !isDirty.value) || (intent && isDirty.value)) {
    const draftShowVersion = showVersion
    const draftAccountToken = nextAccountToken
    uni.showModal({
      title: t('publish.draftRestoreTitle'),
      content: t('publish.draftRestoreBody'),
      confirmText: t('publish.draftRestore'),
      cancelText: t('publish.draftDiscard'),
      confirmColor: DIALOG_INK,
      success: (r) => {
        if (
          draftShowVersion !== publishShowVersion
          || !isAccountRequestCurrent(draftAccountToken)
        ) return
        if (r.confirm) { if (draft && !isDirty.value) applyDraft(draft) }
        else if (r.cancel) { clearDraft(); resetForm(); applyPublishContext(intent) }
      },
    })
  }
  else applyPublishContext(intent)
  installTabGuard()
}

function leavePublishPage() {
  publishShowVersion += 1
  publishReady.value = false
  // The form is taken down: no field in it has focus now, and none takes it on return.
  focusedField.value = ''
  if (typingT) clearTimeout(typingT)
  releaseBars()
  fieldFocused.value = false
  removeTabGuard()
}

function destroyPublishPage() {
  if (!publishPageMounted) return
  checkpointDraft()
  uni.offAppHide(markPublishBackgroundHide)
  // #ifdef H5
  window.removeEventListener('pagehide', checkpointDraft)
  document.removeEventListener('visibilitychange', checkpointHiddenDraft)
  // #endif
  visitDraft = undefined
  visitDraftIsTemporary = false
  draftPromptOpen = false
  publishPageMounted = false
  publishVisible = false
  // Preserve a deliberately saved local draft, but synchronously erase the
  // mounted page's private refs and invalidate in-flight submit/navigation.
  publishShowVersion += 1
  publishOperationEpoch += 1
  publishReady.value = false
  publishPageAccountToken = null
  submitEntryLocked = false
  submitting.value = false
  uploadProgress.value = 0
  permissionModalVisible.value = false
  if (typingT) {
    clearTimeout(typingT)
    typingT = null
  }
  releaseBars()
  fieldFocused.value = false
  removeTabGuard()
  resetForm()
  stopAccountTransitionListener()
}

onShow(() => {
  if (!publishPageMounted) return
  publishBackgroundHide = false
  publishVisible = true
  void preparePublishPage()
})

onHide(() => {
  checkpointDraft()
  if (!publishBackgroundHide) invalidateDraftDecision()
  // An untouched form left for another page returns without its old problem lines;
  // a switch to the background keeps them.
  if (!publishBackgroundHide && !isDirty.value) {
    fieldErrors.value = {}
    focusedField.value = ''
  }
  publishBackgroundHide = false
  publishVisible = false
  leavePublishPage()
})
onUnload(() => {
  destroyPublishPage()
})
onUnmounted(destroyPublishPage)

function chooseImage() {
  if (submitting.value || stopIfRestricted()) return
  const pickerAccountToken = publishPageAccountToken
  if (!pickerAccountToken || !isAccountRequestCurrent(pickerAccountToken)) return
  const remaining = MAX_IMAGES_PUBLISH - imageList.value.length
  if (remaining <= 0) {
    uni.showToast({ title: t('publish.imageMaxReached'), icon: 'none' })
    return
  }
  uni.chooseImage({
    count: remaining,
    // Compress once in the shared upload pipeline, retaining product detail.
    sizeType: ['original'],
    sourceType: ['album', 'camera'],
    success: (res) => {
      if (submitting.value) return
      if (
        !publishReady.value
        || publishPageAccountToken !== pickerAccountToken
        || !isAccountRequestCurrent(pickerAccountToken)
      ) return
      /* On H5 the `count` hint is advisory — the underlying <input
         type="file" multiple> lets users pick unlimited files. Enforce
         the cap here and surface it to the user (WeChat-style) instead
         of silently truncating. */
      const picked = Array.isArray(res.tempFilePaths)
        ? res.tempFilePaths
        : res.tempFilePaths ? [res.tempFilePaths] : []
      const accepted = picked.slice(0, Math.max(0, MAX_IMAGES_PUBLISH - imageList.value.length))
      const dropped = picked.length - accepted.length
      imageList.value.push(...accepted)
      if (dropped > 0) {
        uni.showToast({
          title: t('publish.imageDropped').replace('{n}', String(dropped)),
          icon: 'none',
          duration: 2500,
        })
      }
    },
    fail: (error) => {
      if (!publishReady.value || submitting.value || publishPageAccountToken !== pickerAccountToken || !isAccountRequestCurrent(pickerAccountToken)) return
      const key = photoPickerErrorKey(error)
      if (key) uni.showToast({ title: t(key), icon: 'none', duration: 3500 })
    },
  })
}

function makeCover(index: number) {
  if (submitting.value || index < 1 || index >= imageList.value.length) return
  const [cover] = imageList.value.splice(index, 1)
  imageList.value.unshift(cover)
}

function removeImage(index: number) {
  if (submitting.value) return
  imageList.value.splice(index, 1)
}

async function onDetectLocation() {
  if (submitting.value || detectingLoc.value) return
  const editRevision = locationEditRevision
  const locationAccountToken = publishPageAccountToken
  if (!locationAccountToken || !isAccountRequestCurrent(locationAccountToken)) return
  locationFeedback.value = ''
  const result = await detectLocation({ itemId: publishItemId })
  if (submitting.value || editRevision !== locationEditRevision) return
  if (
    !publishReady.value
    || publishPageAccountToken !== locationAccountToken
    || !isAccountRequestCurrent(locationAccountToken)
  ) return
  if (!result.ok) {
    if (result.reason === 'cancelled') return
    console.warn('[publish] location detect failed')
    /*
     * Phase 1b dispatch: permission_denied → modal (teach the
     * Settings path), other reasons → toast (retryable or rare
     * environmental). The publish.gpsPermissionDenied i18n key
     * stays in the cluster for forward-compat / fallback even
     * though it's no longer routed through the toast path here.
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
  // Acquire before the first await (including auth readiness and the high-price
  // confirmation modal). Two rapid taps must never enter parallel upload or
  // create flows while the visible submitting state is still false.
  if (stopIfRestricted()) return
  if (submitEntryLocked) return
  submitEntryLocked = true
  const operationEpoch = ++publishOperationEpoch
  const operationShowVersion = publishShowVersion
  const entryAccountToken = publishPageAccountToken
  const operationStillCurrent = () => (
    operationEpoch === publishOperationEpoch
    && operationShowVersion === publishShowVersion
    && publishPageMounted
    && publishVisible
    && publishReady.value
    && entryAccountToken !== null
    && publishPageAccountToken === entryAccountToken
    && isAccountRequestCurrent(entryAccountToken)
  )
  try {
  await awaitAuthReady()
  if (!operationStillCurrent()) return
  if (!requireAuth()) return
  const errors: Partial<Record<PublishField, string>> = {}
  if (!hasVisibleText(form.title)) { errors.title = t('publish.needTitle') }
  else {
    /*
     * Pre-flight the same checks createItem runs. Without this they fire only
     * after every photo has finished uploading, so a one-character title costs a
     * full nine-image upload over campus wifi before saying "Content is too
     * short" -- a message that never names the field. createItem keeps its own
     * copy; it is the gate for every other caller.
     */
    const titleSafety = checkContent(form.title, { kind: 'item_title', judgeCopy: true, requireVisible: true })
    if (!titleSafety.ok) {
      errors.title = titleSafety.category === 'too_short'
        ? t('publish.titleTooShort')
        : friendlyErrorMessage(new Error(`moderation_block:${titleSafety.category}`), lang.value as 'en' | 'zh')
    }
  }
  if (form.description.trim()) {
    const descSafety = checkContent(form.description, { kind: 'item_desc', judgeCopy: true })
    if (!descSafety.ok) {
      errors.description = friendlyErrorMessage(new Error(`moderation_block:${descSafety.category}`), lang.value as 'en' | 'zh')
    }
  }
  // A wanted post relaxes price (budget optional → 0) and condition (N/A).
  const rawPrice = form.price.trim()
  const price = rawPrice === '' && form.listingType === 'wanted'
    ? 0
    : /^\d+(?:\.\d{1,2})?$/.test(rawPrice)
      ? Number(rawPrice)
      : Number.NaN
  if (!Number.isFinite(price) || price < 0) errors.price = t('publish.needPrice')
  if (!form.category) errors.category = t('publish.needCategory')
  if (form.category && form.listingType !== 'wanted' && !hasCategoryDetails(form.category) && !form.condition) errors.condition = t('publish.needCondition')
  const details = listingDetailsFromForm(form.category, form.details)
  const detailError = listingDetailsError(form.category, details) || departureError(details)
  if (detailError) errors.details = t(detailError)
  fieldErrors.value = errors
  const first = (['title', 'price', 'category', 'condition', 'details', 'description'] as const).find(field => errors[field])
  if (first) {
    holdBarsAfterRefusal(first)
    await focusPublishField(first)
    return
  }
  // Soft gating — price advisory uses modal confirm so user must ack but can continue.
  // 100,000 is a soft ceiling; 99% of trips above it are unit/decimal mistakes,
  // and user actively confirming is cheap insurance.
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
  // Set only when some images were dropped, so the terminal message can say
  // "published, N of M photos" instead of a flat success.
  let partialUpload: { done: number; total: number } | null = null
  let uploadAccountToken: UploadAccountToken | null = null
  let itemCreated = false
  let submittedImages: string[] | null = null
  const originalImages = [...imageList.value]
  try {
    const toUpload = originalImages.filter(img => !img.startsWith('http'))
    let uploaded: string[] = []
    let uploadedDims: Array<{ w: number; h: number }> = []
    let uploadedSourceIndices: number[] = []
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
          throw mutationOutcomeError(new Error('Account changed during item upload'), 'not_committed')
        }
      } catch (upErr: any) {
        if (upErr?.heic === true) throw new Error(t('heic.unsupported'))
        throw new Error(upErr?.message || t('publish.uploadFailed'))
      }
      uploadProgress.value = 100
      if (uploaded.length === 0) {
        throw new Error(t('publish.uploadFailed'))
      }
      /* Diagnostic: surface partial upload failures that would otherwise be
         swallowed. uploadImagesWithDims() catches per-file errors and skips
         them, so uploaded.length < toUpload.length means some images were lost.

         The count is carried to the terminal message rather than shown here.
         A warning toast fired at this point is replaced by the success toast
         a moment later, so the user's last word was "published" even though
         some of their photos never made it. */
      if (uploaded.length < toUpload.length) {
        if (!operationStillCurrent()) {
          throw mutationOutcomeError(new Error('Account changed during item upload'), 'not_committed')
        }
        partialUpload = { done: uploaded.length, total: toUpload.length }
      }
    }

    const { images, imageDimensions: finalDims } = mergeListingImages(originalImages, [], {
      urls: uploaded, dims: uploadedDims, sourceIndices: uploadedSourceIndices,
    })

    const trimmedTitle = form.title.trim()
    const trimmedDesc = form.description.trim()
    const sourceLang = authoredLang(`${trimmedTitle}\n${trimmedDesc}`, lang.value)

    const payload = {
      title: trimmedTitle,
      description: trimmedDesc,
      // Wanted posts: empty budget → 0 (reads as "open budget"); condition is
      // N/A so fall back to the column default so the NOT NULL insert succeeds.
      price,
      category: form.category as ItemCategory,
      condition: (form.condition || 'good') as ItemCondition,
      listing_type: form.listingType,
      location: form.location || '',
      listing_details: listingDetailsFromForm(form.category, form.details),
      images,
      image_dimensions: finalDims,
      // Seed the i18n maps with the original text in the source lang.
      // The async translation pass below adds the other language(s).
      title_i18n: trimmedTitle ? { [sourceLang]: trimmedTitle } : null,
      description_i18n: trimmedDesc ? { [sourceLang]: trimmedDesc } : null,
      source_lang: sourceLang,
      negotiable: form.negotiable,
    }

    const retryCreate = publishOutcomeUncertain.value
    publishOutcomeUncertain.value = true
    submittedImages = images
    imageList.value = images
    // Prefer a durable checkpoint, but quota/private-browsing restrictions
    // must not disable publication. The current page retains the same logical
    // id and uploaded URLs for reconciliation/retry if the response is lost.
    // Be explicit that a reload cannot restore an unsaved draft.
    draftStorageUnavailable.value = !saveDraft(images)
    const newItem = await createItem(payload, {
      accountToken: submitAccountToken,
      confirmSuspectedAd,
      itemId: publishItemId,
      locationCheckToken: locationCheckToken(),
      retryCreate,
    })
    if (!operationStillCurrent()) {
      throw mutationOutcomeError(new Error('Account changed after item create'), 'committed')
    }
    itemCreated = true
    // A retry may recover the earlier payload. Delete only this attempt's
    // unused uploads, never photos referenced by the confirmed listing.
    const unusedUploads = uploadedForCleanup.filter(url => !newItem.images.includes(url))
    if (unusedUploads.length) {
      void removeOwnedItemImages(unusedUploads, { ownerUserId: submitAccountToken.userId,
        telemetrySource: 'publish.recovered_upload_cleanup' }).catch(error => {
        captureException(error, { tags: { source: 'publish.recovered_upload_cleanup' }, level: 'warning' })
      })
    }
    uploadProgress.value = 0
    resetForm()
    clearDraft()
    if (partialUpload) {
      // The listing exists, so this is not a failure — but it is not a clean
      // success either, and the count has to survive as the last thing said.
      uni.showToast({
        title: t('publish.successPartial', partialUpload),
        icon: 'none',
        duration: 4000,
      })
    } else {
      uni.showToast({ title: t('publish.success'), icon: 'success' })
    }
    scheduleBilingualFill(
      newItem.id,
      newItem.title,
      newItem.description || '',
      newItem.source_lang || sourceLang,
      newItem.updated_at,
      submitAccountToken,
    )
    setTimeout(() => {
      if (operationStillCurrent()) {
        uni.navigateTo({ url: `/pages/detail/index?id=${newItem.id}` })
      }
    }, 1000)
  } catch (error: any) {
    if (!itemCreated && shouldCompensateMutationFailure(error) && uploadedForCleanup.length > 0) {
      try {
        await removeOwnedItemImages(uploadedForCleanup, {
          ownerUserId: uploadAccountToken?.userId,
          telemetrySource: 'publish.upload_cleanup',
        })
      } catch (cleanupError) {
        captureException(cleanupError, { tags: { source: 'publish.upload_cleanup' }, level: 'warning' })
      }
    } else if (!itemCreated && mutationCommitState(error) === 'unknown' && uploadedForCleanup.length > 0) {
      // The request may have committed before its response was lost. Deleting
      // now could break the authoritative row, so retain for reconciliation/GC.
      captureException(error, {
        tags: { source: 'publish.create_commit_unknown', orphan_risk: 'true' },
        extra: { objectCount: uploadedForCleanup.length },
        level: 'warning',
      })
    }
    if (!operationStillCurrent()) return
    publishOutcomeUncertain.value = !shouldCompensateMutationFailure(error)
    if (publishOutcomeUncertain.value && submittedImages) imageList.value = submittedImages
    else imageList.value = originalImages
    saveDraft()
    // The seller pressed Edit on the solicitation confirm. Their form is still
    // on screen with every field in it, so there is nothing to say about it.
    if (error?.message === 'ad_declined') return
    // Backend createItem/updateItem in useItems.ts throw 'Invalid price' when
    // input.price > 1,000,000 (the hard cap, defense-in-depth above the 100k
    // soft ceiling enforced by the modal earlier in onSubmit). Translate to a
    // user-friendly toast that names the actual limit so users know what to do
    // — the raw 'Invalid price' string is too terse and doesn't tell the user
    // whether they hit a min, max, or some other constraint.
    if (error?.message === 'Invalid price') {
      uni.showToast({ title: t('publish.priceExceedsLimit'), icon: 'none', duration: 3000 })
      return
    }
    captureException(error, { tags: { source: 'publish.create' }, level: 'error' })
    uni.showToast({
      title: friendlyErrorMessage(error, lang.value as 'en' | 'zh') || t('publish.fail'),
      icon: 'none',
      duration: 3000,
    })
  } finally {
    if (operationEpoch === publishOperationEpoch) {
      submitting.value = false
      uploadProgress.value = 0
    }
  }
  } finally {
    if (operationEpoch === publishOperationEpoch) submitEntryLocked = false
  }
}
</script>

<style lang="scss" scoped>
/* #ifdef H5 */
.form [aria-disabled="true"] { cursor: wait; opacity: 0.65; }
/* #endif */
.recovery-notice { padding: 14px; margin-bottom: 16px; border: 1px solid currentColor; border-radius: 12px; font-size: 14px; line-height: 1.6; }
.page {
  min-height: 100vh; background: var(--bg-subtle);
  /* Clear the solid submit footer (70px) sitting flush on the 62px tab bar +
     ~14px breathing, plus safe-area so the last field isn't hidden on notch
     devices. */
  padding-bottom: calc(146px + env(safe-area-inset-bottom, 0px)); max-width: 480px; margin: 0 auto;
}

.auth-check {
  min-height: calc(100vh - 146px);
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  gap: 10px; color: var(--text-subtle);
}
.auth-check-spinner {
  width: 20px; height: 20px;
  border: 2px solid var(--line-soft); border-top-color: var(--accent-primary);
  border-radius: 50%; animation: spin 0.7s linear infinite;
}
.auth-check-text { font-size: 13px; color: var(--text-subtle); }

/* ========== Header ========== */
.page-header {
  padding: 11px 16px;
  padding-top: calc(11px + var(--mp-status-bar, env(safe-area-inset-top, 0px)));
  background: var(--surface); border-bottom: 0.5px solid var(--line-hair);
  position: sticky; top: 0; z-index: 50;
}
.ph-title { font-size: 17px; font-weight: 700; color: var(--text-primary); }

/* P1 §1.6: soften page-title color in dark — see commentary in
 * profile/index.vue. Pure cream-on-charcoal hits ~14:1 contrast on
 * the deepened dark canvas; --ink-strong (0.92α) drops to ~12:1
 * while staying above AA. Light unchanged. */
/* #ifdef H5 */
[data-theme="dark"] .ph-title { color: var(--ink-strong); }
@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) .ph-title { color: var(--ink-strong); }
}
/* #endif */

/* #ifdef H5 */
@media (min-width: 768px) { .page-header { position: static; max-width: 880px; margin: 24px auto 0; padding: 0; background: none; border: 0; } .ph-title { font-size: 26px; letter-spacing: -.4px; } }
/* #endif */

/* ========== Form ========== */
.form {
  animation: publish-enter 180ms ease-out; background: var(--bg-elev-1); border-radius: 18px; overflow: hidden; margin: 12px; }
/* 出售 / 求购 segmented toggle at the top of the form. */
.listing-type-seg {
  display: flex; gap: 8px; padding: 14px 16px 0;
}
.ask-community { display: flex; align-items: center; min-height: 44px; padding: 0 16px; font-size: 13px; line-height: 1.5; color: var(--text-secondary); cursor: pointer; }
.lt-seg {
  flex: 1; height: 38px;
  display: flex; align-items: center; justify-content: center;
  border-radius: var(--radius-md);
  background: var(--surface-alt); cursor: pointer;
  .lt-seg-label { font-size: 14px; font-weight: 600; color: var(--ink-quiet); }
  &.on {
    background: var(--brand-soft);
    .lt-seg-label { color: var(--brand-on-soft); }
  }
}
.image-section { padding: 20px; }
.section-title { display: block; margin-bottom: 14px; font-size: 16px; font-weight: 650; color: var(--ink); }
.field-label { display: block; margin-bottom: 10px; font-size: 13px; font-weight: 600; color: var(--text-secondary); }
.title-group .form-input, .description-group .form-textarea { padding: 12px; box-sizing: border-box; border-radius: 10px; background: var(--bg-subtle); }
.title-group .form-input { min-height: 48px; }
.description-group .form-textarea { height: 130px; }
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
.field-error { display: block; margin-top: 8px; font-size: 13px; line-height: 1.5; color: var(--danger); }
.details-error { margin: 8px 16px 12px; }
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
.image-tip { font-size: 12px; color: var(--text-subtle); margin-top: 12px; display: block; line-height: 1.5; }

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
/* Labels need a min-width so short Chinese labels (分类 / 成色 / 价格) line
   up vertically across rows, but a fixed width breaks longer English labels
   (Category / Condition / Location). min-width + flex-shrink: 0 + padding-right
   gives both: ZH locks to the 64px floor, EN grows past it without wrapping. */
.label { font-size: 15px; color: var(--text-primary); min-width: 64px; flex-shrink: 0; font-weight: 500; padding-right: 8px; }
.form-input { font-size: 15px; width: 100%; color: var(--text-primary); }
.title-input { font-size: 17px; font-weight: 600; }
.form-textarea { width: 100%; height: 110px; font-size: 15px; line-height: 1.6; color: var(--text-primary); overflow-y: auto; word-break: normal; overflow-wrap: break-word; }
.price-input {
  display: flex; align-items: center; flex: 1;
  .currency { font-size: 17px; color: var(--text-primary); font-weight: 700; margin-right: 4px; }
}
.price-row { display: flex; align-items: center; }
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

/* ========== Submit ========== */
.submit-bar {
  /* QA6 r4 (#9后续/leak): was a translucent .u-glass bar floating 8px above the
     tab bar — the lower form fields (Location, campus chips, "use current
     location") bled THROUGH the 60% glass and PEEKED through the 8px gap. Now a
     SOLID, opaque footer sitting flush on top of the solid 62px tab bar (no gap,
     no translucency) so nothing leaks. A top hairline keeps the two bars
     visually distinct; the 9px padding keeps the red CTA off the nav row. */
  position: fixed; bottom: calc(62px + env(safe-area-inset-bottom, 0px));
  left: 50%; transform: translateX(-50%);
  width: 100%; max-width: 480px; padding: 9px 16px;
  background: var(--surface);
  border-top: 0.5px solid var(--border-hair);
  z-index: 40;
}
/* #ifdef H5 */
@media (min-width: 768px) {
  /* Center the fixed submit bar under the 720px form column: span the
     area right of the rail, then margin:auto caps it at the form width. */
  .submit-bar { bottom: 0; left: var(--sidebar-w); right: 0; width: auto; max-width: 880px; margin-left: auto; margin-right: auto; transform: none; }
  /* The base .page rule centers a 480px column for phone; on desktop the
     .has-sidebar rail already reserves the left edge via padding-left, so
     let the page fill the remaining column and center the form instead. */
  .page { max-width: none; margin: 0; }
  .form { max-width: 880px; margin-top: 16px; margin-bottom: 24px; margin-left: auto; margin-right: auto; }
}
/* #endif */
@keyframes publish-enter { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: translateY(0); } }
@media (prefers-reduced-motion: reduce) { .form { animation: none; } }
</style>
