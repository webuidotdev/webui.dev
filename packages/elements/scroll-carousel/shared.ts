// Module-level helpers of <scroll-carousel>, shared by every instance. (Everything inside
// `<script setup>` runs once per mount, so state that must outlive a mount or be shared lives here.)
import { authored } from '@ui/core'

export type Command = '--prev' | '--next' | '--go' | '--toggle-autoplay'
export const COMMANDS = new Set<string>(['--prev', '--next', '--go', '--toggle-autoplay'])

/** Element children that are never slides. */
export const NOT_SLIDES = new Set(['template', 'script', 'style', 'link', 'meta'])

/** Presses that belong to a control inside a slide, not to a mouse drag of the carousel. */
export const NO_DRAG = 'input, textarea, select, [contenteditable]:not([contenteditable="false"]), [draggable="true"], video[controls], audio[controls]'

/** Content that takes focus by itself; without any, the host joins the tab order. */
export const FOCUSABLE =
  'a[href], area[href], button, input:not([type="hidden"]), select, textarea, iframe, summary, audio[controls], video[controls], [contenteditable]:not([contenteditable="false"]), [tabindex]'

/** The interval of `autoplay` without a value. */
export const DEFAULT_INTERVAL = 6000

/** The loop wrap's fade: out, jump, back in (ms), on DESIGN.md's `--ease-out`. */
export const WRAP_OUT = 150
export const WRAP_IN = 200
export const EASE_OUT = 'cubic-bezier(0.23, 1, 0.32, 1)'

/**
 * Default strings per language: the carousel's role description, the slides' role description
 * and the label of unnamed slides. `label-slide` overrides the label, and an
 * `aria-roledescription` the author writes wins over either role description.
 */
const STRINGS: Record<string, readonly [carousel: string, slide: string, label: string]> = {
  en: ['carousel', 'slide', '{index} of {count}'],
  de: ['Karussell', 'Folie', '{index} von {count}'],
  es: ['carrusel', 'diapositiva', '{index} de {count}'],
  fr: ['carrousel', 'diapositive', '{index} sur {count}'],
  it: ['carosello', 'diapositiva', '{index} di {count}'],
  pt: ['carrossel', 'slide', '{index} de {count}'],
  nl: ['carrousel', 'dia', '{index} van {count}'],
  pl: ['karuzela', 'slajd', '{index} z {count}'],
  sv: ['karusell', 'bild', '{index} av {count}'],
  uk: ['карусель', 'слайд', '{index} з {count}'],
  ru: ['карусель', 'слайд', '{index} из {count}'],
  he: ['קרוסלה', 'שקופית', '{index} מתוך {count}'],
  ja: ['カルーセル', 'スライド', '{count}枚中{index}枚目'],
  ko: ['캐러셀', '슬라이드', '{count}개 중 {index}번째'],
  zh: ['轮播', '幻灯片', '第{index}张，共{count}张'],
}

export function stringsFor(lang: string) {
  return STRINGS[lang.toLowerCase().split('-')[0] ?? ''] ?? STRINGS.en!
}

export function formatLabel(template: string, index: number, count: number, lang: string) {
  let format: Intl.NumberFormat
  try {
    format = new Intl.NumberFormat(lang)
  } catch {
    format = new Intl.NumberFormat('en')
  }
  return template.replaceAll('{index}', format.format(index)).replaceAll('{count}', format.format(count))
}

/**
 * Whether a slide gets the APG slide semantics (role group, the "slide" role description, an
 * "n of N" name). Only plain containers do, whose own role is generic (or a captionless figure),
 * so role="group" hides nothing and ARIA in HTML allows it. A link, button, image or article
 * slide keeps its own role and name; a slide whose author wrote role="group" gets the rest.
 */
export function slideSemantics(el: Element): 'all' | 'described' | 'none' {
  const role = authored(el, 'role')
  if (role !== null) return role.trim().split(/\s+/)[0] === 'group' ? 'described' : 'none'
  switch (el.localName) {
    case 'div':
    case 'span':
    case 'section':
      return 'all'
    case 'figure':
      // A caption names the figure, and ARIA in HTML allows no group role on one with a caption.
      return el.querySelector(':scope > figcaption') ? 'none' : 'all'
    default:
      return 'none'
  }
}

export const commandOf = (button: Element) => button.getAttribute('command') ?? ''

/** A marker's slide, from `data-index` (0-based); -1 when missing or invalid. */
export function markerIndex(button: Element) {
  const value = button.getAttribute('data-index')?.trim() ?? ''
  return /^\d+$/.test(value) && Number.isSafeInteger(Number(value)) ? Number(value) : -1
}

export function isCSSAnimation(animation: Animation): animation is CSSAnimation {
  return typeof CSSAnimation !== 'undefined' && animation instanceof CSSAnimation
}

/**
 * One MutationObserver per root serves every carousel in it:
 * - invokers can be anywhere in the tree, and frameworks often add them after the carousel, so
 *   `invokers` listeners wake once a frame after a relevant change;
 * - a carousel removed and inserted again in one task (a framework reordering a list) keeps its
 *   behavior but loses its scroll position without any event, so `records` listeners see every
 *   batch right away, in the microtask before the next frame.
 */
export interface RootListener {
  invokers: () => void
  records: (records: MutationRecord[]) => void
}

interface RootWatch {
  observer: MutationObserver
  listeners: Set<RootListener>
  frame: number
}

const rootWatches = new WeakMap<Node, RootWatch>()

export function watchRoot(root: Document | ShadowRoot, listener: RootListener) {
  let entry = rootWatches.get(root)
  if (!entry) {
    const listeners = new Set<RootListener>()
    const created: RootWatch = {
      listeners,
      frame: 0,
      observer: new MutationObserver((records) => {
        for (const { records: notify } of listeners) notify(records)
        const relevant = records.some(
          (record) => record.type === 'attributes' || [...record.addedNodes, ...record.removedNodes].some((node) => node instanceof Element),
        )
        if (!relevant || created.frame) return
        created.frame = requestAnimationFrame(() => {
          created.frame = 0
          for (const { invokers } of listeners) invokers()
        })
      }),
    }
    created.observer.observe(root, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['commandfor', 'command', 'data-index', 'id'],
    })
    rootWatches.set(root, created)
    entry = created
  }
  const watched = entry
  watched.listeners.add(listener)
  return () => {
    watched.listeners.delete(listener)
    if (watched.listeners.size) return
    watched.observer.disconnect()
    cancelAnimationFrame(watched.frame)
    rootWatches.delete(root)
  }
}
