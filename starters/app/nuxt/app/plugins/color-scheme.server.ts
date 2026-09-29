/**
 * Rendered on the server only. The inline script in <head> rewrites these tags when a light or
 * dark choice is stored, and the client must not reset them during hydration.
 */
export default defineNuxtPlugin(() => {
  useHead({
    htmlAttrs: { class: 'no-js' },
    meta: [
      // right after the viewport: the color scheme decides the first paint
      { name: 'color-scheme', content: 'light dark', tagPriority: -14 },
      { name: 'theme-color', content: '#fcfdfe', media: '(prefers-color-scheme: light)' },
      { name: 'theme-color', content: '#0d0e12', media: '(prefers-color-scheme: dark)' },
    ],
  })
})
