// Rendered on the server only. The inline script rewrites these before the first paint when a
// scheme or theme is stored, and the client never manages them, so hydration can't reset a choice.
const script = `(() => {
  const root = document.documentElement
  root.classList.replace('no-js', 'js')
  let scheme, theme, pm, lines, typeface
  try {
    scheme = localStorage.getItem('color-scheme')
    theme = localStorage.getItem('theme')
    pm = localStorage.getItem('tabs:package-manager')
    lines = localStorage.getItem('code-lines')
    typeface = localStorage.getItem('typeface')
  } catch {}
  if (theme === 'flat' || theme === 'depth' || theme === 'mono') root.dataset.theme = theme
  if (pm === 'pnpm' || pm === 'yarn' || pm === 'bun' || pm === 'deno') root.dataset.pm = pm
  if (lines === 'on') root.setAttribute('data-code-lines', '')
  if (typeface === 'grotesk' || typeface === 'classic' || typeface === 'rounded' || typeface === 'system') root.dataset.typeface = typeface
  try {
    const [hue, chroma] = (localStorage.getItem('accent') || '').split(' ').map(Number)
    if (Number.isFinite(hue) && Number.isFinite(chroma) && 'adoptedStyleSheets' in document) {
      const sheet = new CSSStyleSheet()
      sheet.accent = true
      sheet.replaceSync(':root { --accent-hue: ' + hue + '; --accent-chroma: ' + Math.min(chroma, 0.4) + '; }')
      document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet]
    }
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

export default defineNuxtPlugin(() => {
  useHead({
    htmlAttrs: { class: 'no-js' },
    meta: [
      // Right after the viewport: the color scheme decides the first paint.
      { name: 'color-scheme', content: 'light dark', tagPriority: -14 },
      // The page background of each scheme (--color-bg-page).
      { name: 'theme-color', content: '#fcfdfe', media: '(prefers-color-scheme: light)' },
      { name: 'theme-color', content: '#0d0e12', media: '(prefers-color-scheme: dark)' },
    ],
    // A classic blocking script, before the stylesheets.
    script: [{ innerHTML: script, tagPriority: 'critical' }],
  })
})
