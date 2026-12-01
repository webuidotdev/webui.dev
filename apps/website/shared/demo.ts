// Live demos render a complete document inside an iframe: the built package from /ui, the
// author's HTML, CSS and JavaScript, and a small runtime that emulates reduced motion. The
// same builder serves inline demos (srcdoc), pattern previews (/demos/<name>) and "open in a
// new tab" (a blob with absolute URLs).

export type DemoDevice = 'desktop' | 'tablet' | 'phone'
export type DemoScheme = 'light' | 'dark'
export type DemoDirection = 'ltr' | 'rtl'
export type DemoFit = 'content' | 'viewport'

export interface DemoFiles {
  html: string
  css?: string
  js?: string
}

/** What the preview toolbar changes. A missing scheme follows the system. */
export interface DemoState {
  scheme?: DemoScheme
  dir: DemoDirection
  reducedMotion: boolean
}

export interface DemoDocumentOptions extends DemoState {
  title: string
  files: DemoFiles
  /** `content`: the frame grows with the page (desktop); `viewport`: a fixed device screen. */
  fit: DemoFit
  /** Center the content in the stage. */
  center?: boolean
  /** Stage padding, a CSS length. */
  padding?: string
  /** Smallest stage height in content fit, a CSS length. */
  minHeight?: string
  /** The site's origin, for a document opened on its own (a blob URL has no usable base). */
  origin?: string
}

export const devices: Record<DemoDevice, { label: string; width?: number; height?: number }> = {
  desktop: { label: 'Desktop' },
  tablet: { label: 'Tablet', width: 820, height: 1180 },
  phone: { label: 'Phone', width: 390, height: 844 },
}

/** Where the built package is served (Nitro public assets). */
export const assetBase = '/ui'

/**
 * Runs first in every demo. `data-reduced-motion` on <html> emulates the preference: media
 * rules for prefers-reduced-motion are rewritten in place (same-origin sheets), and
 * matchMedia() answers for it, with change events, so element code reacts too.
 */
/** The message a demo frame posts to its page when an asset failed to load. */
export const demoAssetError = 'demo:asset-error'

export const demoRuntime = `(() => {
  const root = document.documentElement
  const feature = /prefers-reduced-motion/
  const originals = new WeakMap()
  const lists = new Set()
  const nativeMatchMedia = window.matchMedia.bind(window)
  const reduced = () => root.hasAttribute('data-reduced-motion')
  const emulate = (text) => text
    .replace(/\\(\\s*prefers-reduced-motion\\s*:\\s*no-preference\\s*\\)/g, '(width < 0px)')
    .replace(/\\(\\s*prefers-reduced-motion(\\s*:\\s*reduce)?\\s*\\)/g, '(width >= 0px)')
  const visit = (rules, reduce) => {
    for (const rule of rules) {
      const media = rule.media
      if (media && 'mediaText' in media && rule.cssRules) {
        let original = originals.get(rule)
        if (original === undefined && feature.test(media.mediaText)) originals.set(rule, (original = media.mediaText))
        if (original !== undefined) {
          const next = reduce ? emulate(original) : original
          if (media.mediaText !== next) media.mediaText = next
        }
      }
      if (rule.cssRules) visit(rule.cssRules, reduce)
    }
  }
  const restyle = () => {
    const reduce = reduced()
    for (const sheet of [...document.styleSheets, ...(document.adoptedStyleSheets || [])]) {
      let rules
      try { rules = sheet.cssRules } catch { continue }
      visit(rules, reduce)
    }
  }
  class EmulatedMediaQueryList extends EventTarget {
    constructor(native) {
      super()
      this.native = native
      this.onchange = null
      native.addEventListener('change', () => this.notify())
    }
    get media() { return this.native.media }
    get matches() { return reduced() ? nativeMatchMedia(emulate(this.native.media)).matches : this.native.matches }
    addListener(listener) { this.addEventListener('change', listener) }
    removeListener(listener) { this.removeEventListener('change', listener) }
    notify() {
      const event = new MediaQueryListEvent('change', { matches: this.matches, media: this.media })
      if (typeof this.onchange === 'function') this.onchange.call(this, event)
      this.dispatchEvent(event)
    }
  }
  window.matchMedia = (query) => {
    const native = nativeMatchMedia(query)
    if (!feature.test(native.media)) return native
    const list = new EmulatedMediaQueryList(native)
    lists.add(list)
    return list
  }
  new MutationObserver(() => {
    restyle()
    for (const list of lists) list.notify()
  }).observe(root, { attributes: true, attributeFilter: ['data-reduced-motion'] })
  document.addEventListener('DOMContentLoaded', restyle)
  addEventListener('load', restyle)

  // Forms: a demo page has nowhere to send them. A submit that the page's own script left alone
  // (it runs first: this listener is on the window) stays on the page and says so, instead of
  // navigating the frame to an error page.
  let statusTimer = 0
  addEventListener('submit', (event) => {
    const form = event.target
    if (event.defaultPrevented || !(form instanceof HTMLFormElement)) return
    const method = (event.submitter?.getAttribute('formmethod') || form.getAttribute('method') || '').toLowerCase()
    if (method === 'dialog') return
    event.preventDefault()
    form.setAttribute('data-submitted', '')
    const action = event.submitter?.getAttribute('formaction') || form.getAttribute('action')
    let status = document.querySelector('[data-demo-status]')
    if (!status) {
      status = document.createElement('div')
      status.setAttribute('data-demo-status', '')
      status.setAttribute('role', 'status')
      status.popover = 'manual'
      document.body.append(status)
    }
    if (status.matches(':popover-open')) status.hidePopover()
    status.replaceChildren()
    status.showPopover()
    // Filled after it shows, so screen readers announce it.
    requestAnimationFrame(() => {
      const title = document.createElement('strong')
      title.textContent = 'Submitted.'
      status.append(title, \` On a real page, the form would go to \${action || 'your server'}.\`)
    })
    clearTimeout(statusTimer)
    statusTimer = setTimeout(() => status.hidePopover(), 5000)
    form.addEventListener('input', () => form.removeAttribute('data-submitted'), { once: true })
  })

  // Tells the page around the frame when a stylesheet or module failed to load (the dev server
  // restarting, for one), so it can load the demo again once the files are back.
  const report = (url) => {
    try {
      if (parent !== window) parent.postMessage({ type: '${demoAssetError}', url: String(url || '') }, '*')
    } catch {}
  }
  addEventListener('error', (event) => {
    const target = event.target
    if (target instanceof HTMLScriptElement || target instanceof HTMLLinkElement) report(target.src || target.href)
  }, true)
  addEventListener('unhandledrejection', (event) => {
    const reason = event.reason
    if (reason instanceof TypeError && /module|import/i.test(reason.message)) report(reason.message)
  })
})()`

// Centered stages drop the flow margins of their blocks, with no specificity so the demo's CSS
// still wins. Dialogs and popovers keep theirs: the browser centers them with `margin: auto`.
const frameStyle = `
:root { --demo-padding: var(--space-5); }
body { margin: 0; padding: var(--demo-padding); }
html[data-fit="content"] body { min-block-size: var(--demo-min-height, 0px); }
body[data-center] { display: flex; flex-wrap: wrap; place-content: center; align-items: center; gap: var(--space-4); }
:where(body[data-center] > :not(dialog, [popover])) { margin: 0; }
[data-demo-status] {
  position: fixed;
  inset: auto var(--space-4) max(var(--space-4), env(safe-area-inset-bottom, 0px));
  max-inline-size: 26rem;
  margin-inline: auto;
  padding: var(--space-3) var(--space-4);
  border-radius: var(--radius-lg);
  background: var(--color-bg-inverse);
  box-shadow: var(--shadow-3);
  color: var(--color-text-inverse);
  font-size: var(--text-control);
  line-height: var(--leading-snug);
  text-wrap: pretty;
}
[data-demo-status] strong { color: inherit; }
`

const escapeText = (value: string) =>
  value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')

/** Keeps author CSS and JS inside their elements, whatever they contain. */
const within = (code: string, tag: 'style' | 'script') => code.replace(new RegExp(`</(${tag})`, 'gi'), '<\\/$1')

/** The complete demo document. */
export function demoDocument(options: DemoDocumentOptions) {
  const base = assetBase
  const rootAttributes = [
    'lang="en"',
    `dir="${options.dir}"`,
    options.reducedMotion ? 'data-reduced-motion' : '',
    `data-fit="${options.fit}"`,
  ].filter(Boolean)
  const variables = [
    options.padding ? `--demo-padding: ${options.padding};` : '',
    options.minHeight ? `--demo-min-height: ${options.minHeight};` : '',
  ].join(' ')
  return [
    '<!doctype html>',
    `<html ${rootAttributes.join(' ')}>`,
    '<head>',
    '<meta charset="utf-8">',
    // Relative URLs in the author's code (images, links, module imports) resolve against the site.
    options.origin ? `<base href="${escapeText(options.origin)}/">` : '',
    '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">',
    `<meta name="color-scheme" content="${options.scheme ?? 'light dark'}">`,
    `<title>${escapeText(options.title)}</title>`,
    `<script>${demoRuntime}</script>`,
    `<link rel="stylesheet" href="${base}/css/index.css">`,
    `<style>${frameStyle}${variables ? `:root { ${variables} }` : ''}</style>`,
    options.files.css ? `<style>\n${within(options.files.css, 'style')}\n</style>` : '',
    `<script type="module" src="${base}/cdn/polyfills.js"></script>`,
    `<script type="module" src="${base}/cdn/autoloader.js"></script>`,
    '</head>',
    `<body${options.center ? ' data-center' : ''}>`,
    options.files.html.trim(),
    options.files.js ? `<script type="module">\n${within(options.files.js, 'script')}\n</script>` : '',
    '</body>',
    '</html>',
    '',
  ]
    .filter((line) => line !== '')
    .join('\n')
}

/** The parts of a demo's Document that the toolbar touches (shared code has no DOM types). */
interface DemoDocument {
  documentElement: {
    dir: string
    setAttribute(name: string, value: string): void
    removeAttribute(name: string): void
    toggleAttribute(name: string, force?: boolean): boolean
  }
  defaultView: { requestAnimationFrame(callback: () => void): number } | null
  querySelector(selector: string): { setAttribute(name: string, value: string): void } | null
}

/** Applies toolbar changes to a live demo document without reloading it. */
export function applyDemoState(doc: DemoDocument, state: DemoState) {
  const root = doc.documentElement
  const view = doc.defaultView
  // Suspend transitions while everything recolors at once (the CSS honors data-transitions).
  root.setAttribute('data-transitions', 'none')
  root.dir = state.dir
  doc.querySelector('meta[name="color-scheme"]')?.setAttribute('content', state.scheme ?? 'light dark')
  root.toggleAttribute('data-reduced-motion', state.reducedMotion)
  const resume = () => root.removeAttribute('data-transitions')
  if (view) view.requestAnimationFrame(() => view.requestAnimationFrame(resume))
  else resume()
}

/**
 * A demo as a standalone project for an online editor: the page loads the design system and the
 * elements from the site (`/ui`, served with CORS), and the author's HTML, CSS and JS are files
 * of their own. For CodePen's prefill API and StackBlitz's POST API, which take a form post, so
 * no SDK and no script run on the site.
 */
export function playgroundProject(title: string, files: DemoFiles, site: string) {
  const assets = `${site}${assetBase}`
  const head = [
    '<meta name="color-scheme" content="light dark">',
    `<link rel="stylesheet" href="${assets}/css/index.css">`,
    `<script type="module" src="${assets}/cdn/polyfills.js"></script>`,
    `<script type="module" src="${assets}/cdn/autoloader.js"></script>`,
  ].join('\n')
  const codepen = JSON.stringify({
    title,
    description: `From ${site}`,
    head,
    html: files.html.trim(),
    css: files.css ?? '',
    js: files.js ?? '',
    editors: files.js ? '111' : files.css ? '110' : '100',
  })
  const index = [
    '<!doctype html>',
    '<html lang="en">',
    '<head>',
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    `<title>${escapeText(title)}</title>`,
    head,
    files.css ? '<link rel="stylesheet" href="style.css">' : '',
    '</head>',
    '<body>',
    files.html.trim(),
    files.js ? '<script type="module" src="script.js"></script>' : '',
    '</body>',
    '</html>',
    '',
  ]
    .filter((line) => line !== '')
    .join('\n')
  const stackblitz: Record<string, string> = {
    'project[title]': title,
    'project[description]': `From ${site}`,
    'project[template]': 'html',
    'project[files][index.html]': index,
    ...(files.css ? { 'project[files][style.css]': files.css } : {}),
    ...(files.js ? { 'project[files][script.js]': files.js } : {}),
  }
  return { codepen, stackblitz }
}
