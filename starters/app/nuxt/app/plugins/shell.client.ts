import { setup } from '~/lib/shell.js'

export default defineNuxtPlugin((nuxtApp) => {
  // The layout's DOM exists once the app is mounted; pages render their own search results.
  nuxtApp.hook('app:mounted', () => setup({ search: false }))

  // After a client-side navigation, move focus to the new page's main landmark,
  // so screen readers announce it; the first load keeps the browser's own focus.
  let firstPage = true
  nuxtApp.hook('page:finish', () => {
    if (firstPage) {
      firstPage = false
      return
    }
    document.getElementById('main')?.focus({ preventScroll: true })
  })
})
