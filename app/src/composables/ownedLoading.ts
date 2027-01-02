/**
 * Owns one global uni.showLoading surface without letting an older async
 * continuation dismiss a newer operation's overlay. Pages must call cancel()
 * from account-transition and unmount cleanup.
 *
 * On H5 the mask stays up at least MIN_SHOWN_MS from show to hide: uni's toast
 * and loading share one popup that closes through a fade, and a mask shown and
 * hidden while a notice is still fading out can be left over the page. A hide
 * that comes sooner waits until then; a show in the meantime, by this loader
 * or any other, makes it void: uni.hideLoading is global, and the mask is then
 * someone else's. In the mini-program hide() and cancel() hide at once: there
 * uni.hideLoading closes a toast as well, and a hide put off would close the
 * notice a page shows right after it. hide() answers true once the mask is
 * hidden, false when it was not this owner's or a newer show took over.
 */
let MIN_SHOWN_MS = 0
// #ifdef H5
MIN_SHOWN_MS = 300
// #endif
// Every show of every loader takes the next number.
let lastShow = 0

export function createOwnedLoading() {
  let nextOwner = 0
  let activeOwner: number | null = null
  let shownAt = 0
  let shownAs = 0
  let waitingHide: { timer: ReturnType<typeof setTimeout>; settle: (hidden: boolean) => void } | null = null

  function show(title: string): number {
    const owner = ++nextOwner
    activeOwner = owner
    if (waitingHide) {
      clearTimeout(waitingHide.timer)
      waitingHide.settle(false)
      waitingHide = null
    }
    shownAt = Date.now()
    shownAs = ++lastShow
    uni.showLoading({ title, mask: true })
    return owner
  }

  function hide(owner: number): Promise<boolean> {
    if (activeOwner !== owner) return Promise.resolve(false)
    activeOwner = null
    return hideShownMask()
  }

  function cancel(): void {
    nextOwner += 1
    if (activeOwner === null) return
    activeOwner = null
    void hideShownMask()
  }

  // On H5 uni.hideLoading leaves alone a toast shown in the meantime.
  function hideShownMask(): Promise<boolean> {
    return new Promise(resolve => {
      const hideNow = () => {
        waitingHide = null
        try { uni.hideLoading() } catch {}
        resolve(true)
      }
      const wait = shownAt + MIN_SHOWN_MS - Date.now()
      if (wait <= 0) hideNow()
      else {
        waitingHide = {
          timer: setTimeout(() => {
            if (shownAs === lastShow) hideNow()
            else {
              waitingHide = null
              resolve(false)
            }
          }, wait),
          settle: resolve,
        }
      }
    })
  }

  return { show, hide, cancel }
}
