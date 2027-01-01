import { DIALOG_DANGER } from './dialogColors'

/*
 * An editor asks before a changed form is thrown away. uni-h5 shows the dialog outside the page, so a page left by
 * browser Back or a swipe would leave it standing over the next one: the page closes its own dialog, never another
 * page's.
 */
export function createLeaveDialog(t: (key: string) => string) {
  let open = false
  return {
    ask(leave: () => void) {
      open = true
      uni.showModal({
        title: t('edit.leaveTitle'),
        confirmText: t('edit.leave'),
        cancelText: t('filter.cancel'),
        confirmColor: DIALOG_DANGER,
        success: (r) => {
          open = false
          if (r.confirm) leave()
        },
        fail: () => { open = false },
      })
    },
    close() {
      if (!open) return
      open = false
      // #ifdef H5
      const hideModal = (uni as unknown as { hideModal?: () => void }).hideModal
      hideModal?.()
      // #endif
    },
  }
}
