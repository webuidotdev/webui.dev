// The head mirrors the HTML boilerplate. Unhead orders it the capo way: charset, viewport,
// title, the critical inline script, stylesheets, preloads, module scripts, then the rest.
// The color-scheme and theme-color metas and the no-js class are rendered on the server only
// (app/plugins/color-scheme.server.ts) so the client never resets a stored choice.
const colorSchemeScript = `(() => {
  document.documentElement.classList.replace('no-js', 'js')
  let scheme
  try {
    scheme = localStorage.getItem('color-scheme')
  } catch {}
  const colorScheme = document.querySelector('meta[name="color-scheme"]')
  if (!colorScheme || (scheme !== 'light' && scheme !== 'dark')) return
  colorScheme.content = scheme
  document.addEventListener('DOMContentLoaded', () => {
    for (const meta of document.querySelectorAll('meta[name="theme-color"]')) {
      meta.dataset.media ??= meta.media
      meta.media = meta.dataset.media.includes(scheme) ? 'all' : 'not all'
    }
  })
})()`

export default defineNuxtConfig({
  compatibilityDate: '2026-09-29',
  modules: ['webui.dev/nuxt', './modules/security-headers'],
  css: ['~/assets/css/styles.css'],
  // stylesheets stay files, so the CSP needs no 'unsafe-inline' for styles
  features: { inlineStyles: false },
  // same-document view transitions between pages (Chromium, Safari, Firefox 144+)
  experimental: { viewTransition: true },
  vue: {
    compilerOptions: {
      // <search> is a native element that Vue's compiler does not list yet
      isCustomElement: tag => tag === 'search',
    },
  },
  app: {
    head: {
      htmlAttrs: { lang: 'en', dir: 'ltr' },
      title: 'Home · Example',
      meta: [
        { charset: 'utf-8' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content' },
        { name: 'text-scale', content: 'scale', tagPriority: -13 },
        { name: 'description', content: 'Your projects at a glance.' },
        { property: 'og:type', content: 'website' },
        { property: 'og:image', content: 'https://example.com/og-image.png' },
        { property: 'og:image:alt', content: 'The Example icon' },
        { name: 'twitter:card', content: 'summary_large_image' },
      ],
      link: [
        { rel: 'icon', href: '/favicon.ico', sizes: '32x32' },
        { rel: 'icon', href: '/icon.svg', type: 'image/svg+xml' },
        { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' },
        { rel: 'manifest', href: '/manifest.webmanifest' },
        { rel: 'stylesheet', href: '/print.css', media: 'print', tagPriority: 100 },
      ],
      script: [{ innerHTML: colorSchemeScript, tagPriority: 'critical' }],
    },
  },
  // Speculation rules are left out: the router navigates in place, and links prefetch on their own.
})
