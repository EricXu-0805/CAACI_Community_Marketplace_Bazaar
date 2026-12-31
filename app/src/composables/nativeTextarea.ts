import { watch, type Ref } from 'vue'
import { resolveHtmlElement } from '../utils/domElement'

/*
 * uni's textarea on the web hands what is typed to the page at most every 100 ms. This keeps the
 * page's text and the box in step at once: each key reaches the text as it is typed, and text the
 * page changes, such as a box emptied after a send, is in the box at once, so a late hand-over of
 * keys typed before cannot bring the sent text back. Keys typed after the change stay.
 */
export function keepTextareaInStep(box: Ref<unknown>, text: Ref<string>): void {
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
