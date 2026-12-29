/*
 * The search is a file of its own that comes with the first search. Null: it did not come, and the page searches as it
 * did before there was one. The browser keeps the file, so only the first call waits.
 */
export function loadSearch(): Promise<typeof import('./index') | null> {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, 5000, null)
    import('./index').then(resolve, (error) => {
      // App.vue reloads the app when a file of a page is gone. Nothing is broken here.
      error.survived = true
      resolve(null)
    }).finally(() => clearTimeout(timer))
  })
}
