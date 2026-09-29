// After a client-side navigation, focus moves to the new page's main landmark, so screen readers
// announce it and the next Tab starts from the content. The first load keeps the browser's focus;
// a navigation to a #fragment leaves focus to the target.
export default defineNuxtPlugin((nuxtApp) => {
  const router = useRouter()
  let first = true
  nuxtApp.hook('page:finish', () => {
    if (first) {
      first = false
      return
    }
    if (router.currentRoute.value.hash) return
    document.getElementById('main')?.focus({ preventScroll: true })
  })
})
