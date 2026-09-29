(() => {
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
})()
