// Shell for element pages. Page state lives in the URL, so every state has a link that
// Playwright tests and bug reports can open directly:
//   ?scheme=light|dark      color scheme (default: the system's)
//   ?theme=flat|depth|mono       design-system theme (default theme otherwise)
//   ?dir=rtl                right-to-left
//   ?bare                   no CSS at all: behavior must still work
//   ?polyfills              remove native APIs and load webui.dev/polyfills (fallback paths)
import loadCss from 'virtual:playground/css'

const params = new URLSearchParams(location.search)
const reloads = new Set(['bare', 'polyfills'])

function apply() {
  const root = document.documentElement
  const scheme = params.get('scheme')
  document.querySelector('meta[name="color-scheme"]')?.setAttribute('content', scheme === 'light' || scheme === 'dark' ? scheme : 'light dark')
  const theme = params.get('theme')
  if (theme) root.dataset.theme = theme
  else delete root.dataset.theme
  root.dir = params.get('dir') === 'rtl' ? 'rtl' : 'ltr'
}

function update(name: string, value: string | null) {
  if (value === null || value === '') params.delete(name)
  else params.set(name, value)
  const query = params.toString()
  const url = `${location.pathname}${query ? `?${query.replace(/=(&|$)/g, '$1')}` : ''}`
  if (reloads.has(name)) location.assign(url)
  else {
    history.replaceState(null, '', url)
    apply()
  }
}

function select(label: string, name: string, options: [value: string, text: string][]) {
  const field = document.createElement('label')
  const control = document.createElement('select')
  for (const [value, text] of options) control.add(new Option(text, value, false, (params.get(name) ?? '') === value))
  control.addEventListener('change', () => update(name, control.value))
  field.append(`${label} `, control)
  return field
}

function toggle(label: string, name: string) {
  const field = document.createElement('label')
  const control = document.createElement('input')
  control.type = 'checkbox'
  control.checked = params.has(name)
  control.addEventListener('change', () => update(name, control.checked ? '' : null))
  field.append(control, ` ${label}`)
  return field
}

function toolbar() {
  const bar = document.querySelector('[data-playground]')
  if (!bar) return
  const controls = document.createElement('div')
  controls.append(
    select('Scheme', 'scheme', [['', 'System'], ['light', 'Light'], ['dark', 'Dark']]),
    select('Theme', 'theme', [['', 'Default'], ['flat', 'Flat'], ['depth', 'Depth'], ['mono', 'Mono']]),
    select('Direction', 'dir', [['', 'LTR'], ['rtl', 'RTL']]),
    toggle('No CSS', 'bare'),
    toggle('Polyfill mode', 'polyfills'),
  )
  bar.append(controls)
}

/** Applies the URL state, then loads polyfill mode and the CSS before the element defines. */
export async function setup({ tag }: { tag: string }) {
  apply()
  document.documentElement.dataset.element = tag
  if (params.has('polyfills')) await import('@ui/test/polyfill-mode.ts')
  if (!params.has('bare')) await loadCss()
  if (document.readyState === 'loading') await new Promise((resolve) => document.addEventListener('DOMContentLoaded', resolve, { once: true }))
  toolbar()
}
