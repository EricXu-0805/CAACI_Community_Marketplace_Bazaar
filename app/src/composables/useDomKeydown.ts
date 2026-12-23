import { watchPostEffect, type Ref } from 'vue'
import { resolveHtmlElement } from '../utils/domElement'

/** H5 uni-view's component event adapter can drop keyboard event properties.
 * Bind the real DOM event after rendering, and release it on unmount/ref change.
 * On mini-programs there is no HTMLElement and this effect remains inert.
 */
export function useDomKeydown(reference: Ref<unknown>, handler: (event: KeyboardEvent) => void) {
  watchPostEffect(onCleanup => {
    const values = Array.isArray(reference.value) ? reference.value : [reference.value]
    const elements = values.map(resolveHtmlElement).filter((element): element is HTMLElement => element !== null)
    for (const element of elements) element.addEventListener('keydown', handler)
    onCleanup(() => {
      for (const element of elements) element.removeEventListener('keydown', handler)
    })
  })
}
