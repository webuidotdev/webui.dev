// Module-level helpers of <tab-group>, shared by every instance. (Everything inside
// `<script setup>` runs once per mount; what must outlive a mount or be shared lives here.)

export type Command = '--next' | '--prev' | '--go'
export const COMMANDS = new Set<string>(['--next', '--prev', '--go'])

/** Element children that are never panels. */
export const NOT_PANELS = new Set(['template', 'script', 'style', 'link', 'meta'])

/** Content that takes focus by itself; a panel without any joins the tab order (APG tabs). */
export const FOCUSABLE =
  'a[href], area[href], button:not([disabled]), input:not([type="hidden"], [disabled]), select:not([disabled]), textarea:not([disabled]), iframe, summary, audio[controls], video[controls], [contenteditable]:not([contenteditable="false"]), [tabindex]:not([tabindex="-1"])'

/** `hidden="until-found"` and `beforematch`: Chromium 102, Firefox 148, Safari 26.x. Read per mount. */
export const supportsUntilFound = () => typeof HTMLElement !== 'undefined' && 'onbeforematch' in HTMLElement.prototype

/** When Enter was last pressed, for telling implicit form submission from a click. Tracked once per page. */
let enterAt = Number.NEGATIVE_INFINITY
let tracking = false

export function trackEnter() {
  if (tracking || typeof addEventListener !== 'function') return
  tracking = true
  addEventListener(
    'keydown',
    (event) => {
      if (event.key === 'Enter') enterAt = performance.now()
    },
    { capture: true, passive: true },
  )
}

/**
 * Enter in a form field clicks the form's first submit button (implicit submission). A tab
 * without type="button" can be that button: the click comes from no pointer (`detail` 0), while
 * focus stays in the field, right after Enter.
 */
export function implicitSubmission(event: MouseEvent, tab: HTMLButtonElement) {
  const root = tab.getRootNode() as Document | ShadowRoot
  return event.detail === 0 && root.activeElement !== tab && performance.now() - enterAt < 100
}

/** Input types in which Enter submits a form that has no submit button, when it is the only one. */
const BLOCKING = /^(text|search|url|tel|email|password|date|month|week|time|datetime-local|number)$/

/** Submits the form the way implicit submission would have, had the tabs not been submit buttons. */
export function submitImplicitly(form: HTMLFormElement) {
  const controls = [...form.elements]
  const submitter = controls.find(
    (el): el is HTMLButtonElement | HTMLInputElement =>
      (el instanceof HTMLButtonElement || el instanceof HTMLInputElement) && (el.type === 'submit' || el.type === 'image') && el.getAttribute('role') !== 'tab',
  )
  if (submitter) {
    if (!submitter.disabled) form.requestSubmit(submitter)
    return
  }
  const blocking = controls.filter((el) => el instanceof HTMLInputElement && BLOCKING.test(el.type))
  if (blocking.length === 1) form.requestSubmit()
}

/** One observer per root tells the groups there when an invoker (`commandfor`) is added or retargeted. */
const invokerWatch = new WeakMap<Node, { observer: MutationObserver; groups: Set<() => void> }>()

export function watchInvokers(root: Document | ShadowRoot, sync: () => void) {
  let entry = invokerWatch.get(root)
  if (!entry) {
    const groups = new Set<() => void>()
    const observer = new MutationObserver((records) => {
      const relevant = records.some(
        (record) =>
          record.type === 'attributes' ||
          [...record.addedNodes].some((node) => node instanceof Element && (node.matches('[commandfor]') || !!node.querySelector('[commandfor]'))),
      )
      if (relevant) for (const group of groups) group()
    })
    observer.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ['commandfor', 'command'] })
    entry = { observer, groups }
    invokerWatch.set(root, entry)
  }
  const { groups, observer } = entry
  groups.add(sync)
  return () => {
    groups.delete(sync)
    if (groups.size) return
    observer.disconnect()
    invokerWatch.delete(root)
  }
}

/**
 * Custom properties a document-wide transition needs from the group: its pseudo-elements inherit
 * from the root, not the group (`forward` in webui.dev/transitions copies them over).
 */
export const FORWARDED = ['--duration-tab', '--tab-shift'] as const

/** `--duration-tab: 0ms` (or 0s) on the group turns its animations off. */
export function motionOff(host: HTMLElement) {
  const value = getComputedStyle(host).getPropertyValue('--duration-tab').trim()
  const match = /^(-?[\d.]+)(ms|s)$/.exec(value)
  return !!match && Number.parseFloat(match[1]!) <= 0
}

export const commandOf = (button: Element) => button.getAttribute('command') ?? ''

/** `--go` target: the `data-value` (a string), else the `data-index` from 0 (a number), else null. */
export function goTarget(source: Element | null) {
  if (!source) return null
  const value = source.getAttribute('data-value')?.trim()
  if (value) return value
  const index = source.getAttribute('data-index')?.trim() ?? ''
  return /^\d+$/.test(index) ? Number(index) : null
}
