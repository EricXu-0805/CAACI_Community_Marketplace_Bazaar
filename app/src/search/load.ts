/*
 * The search is a file of its own that comes with the first search. Null: it did not come, and the page searches as it
 * did before there was one. The browser keeps the file, so only the first call waits.
 */
import { captureException } from '../utils/sentry'

export function loadSearch(): Promise<typeof import('./index') | null> {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, 5000, null)
    import('./index').then(resolve, (error) => {
      // App.vue reloads the app when a file of a page is gone. Nothing is broken here.
      error.survived = true
      // The file came and this browser cannot run it. One that did not come is a TypeError.
      if (/^(?:Syntax|Range|Reference)Error$/.test(error.name)) captureException({ name: error.name }, { tags: { source: 'search.load' }, level: 'warning' })
      resolve(null)
    }).finally(() => clearTimeout(timer))
  })
}
