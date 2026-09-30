import { setup } from '~/lib/shell.js'

export default defineNuxtPlugin((nuxtApp) => {
  // The layout's DOM exists once the app is mounted; pages render their own search results,
  // and pages chosen in the command palette open through the router.
  nuxtApp.hook('app:mounted', () => setup({ search: false, navigate: href => navigateTo(href) }))

  // After a client-side navigation, move focus to the new page's main landmark, so screen
  // readers announce it, and start the new page at its top when the content scrolls in its own
  // container. The first load keeps the browser's own focus and scroll position.
  let firstPage = true
  nuxtApp.hook('page:finish', () => {
    if (firstPage) {
      firstPage = false
      return
    }
    const main = document.getElementById('main')
    main?.closest('scroll-area')?.scrollTo({ top: 0 })
    // A drawer still animating out would hand focus back to its button when it closes.
    const dialog = document.querySelector('dialog[open]')
    if (dialog) dialog.addEventListener('close', () => main?.focus({ preventScroll: true }), { once: true })
    else main?.focus({ preventScroll: true })
  })
})
