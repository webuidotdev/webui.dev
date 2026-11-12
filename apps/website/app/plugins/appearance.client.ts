// Reads the choices the inline script applied, once the app has hydrated (so the first client
// render matches the server), then keeps them in sync with the system and other tabs.
export default defineNuxtPlugin((nuxtApp) => {
  const { pinned, systemDark, ready } = useAppearance()

  nuxtApp.hook('app:mounted', () => {
    const content = document.querySelector('meta[name="color-scheme"]')?.getAttribute('content')
    pinned.value = isScheme(content) ? content : null

    const query = matchMedia('(prefers-color-scheme: dark)')
    systemDark.value = query.matches
    query.addEventListener('change', (event) => (systemDark.value = event.matches))

    window.addEventListener('storage', (event) => {
      if (event.key === storageKeys.scheme) {
        pinned.value = isScheme(event.newValue) ? event.newValue : null
        withoutTransitions(() => applyScheme(pinned.value))
      }
    })
    ready.value = true
  })
})
