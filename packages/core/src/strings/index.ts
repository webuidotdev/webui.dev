// Element strings in the language of the nearest `lang`. English ships with each element (its
// defaults); other languages are packs loaded on first use, so a page pays only for the languages
// it shows. Strings follow `lang` changes anywhere in the document. Attributes an element offers
// (`slide-label`, `announcements`, …) still win over any pack.
import { useElement } from '../context'
import { computed, shallowReactive, shallowRef } from '../reactivity'
import type { Pack, Plural, StringKey, StringParams, Strings } from './types'

export type { Pack, Plural, StringKey, StringParams, Strings } from './types'

/** Languages with a complete pack (every element string), besides English. */
export const fullPacks = ['ar', 'es', 'fr', 'ja', 'ru', 'uk', 'zh'] as const

const packs = shallowReactive(new Map<string, Pack>())
const loading = new Map<string, Promise<void>>()

/**
 * Adds or overrides strings for a language tag (`de`, `pt-BR`): your own translations, or
 * corrections to a shipped pack. A tag with a region falls back to its language, then English.
 */
export function registerStrings(lang: string, pack: Pack) {
  const tag = lang.toLowerCase()
  packs.set(tag, { ...packs.get(tag), ...pack })
}

/** Loads the shipped pack for a language now, instead of on first use (for tests and prerendering). */
export function loadStrings(lang: string): Promise<void> {
  const primary = lang.toLowerCase().split('-')[0] ?? ''
  if (!primary || primary === 'en') return Promise.resolve()
  let pending = loading.get(primary)
  if (!pending) {
    pending = import('./packs/index').then(
      async ({ loadPack }) => {
        const pack = await loadPack(primary)
        // Strings registered before the pack arrived stay on top of it.
        if (pack) packs.set(primary, { ...pack, ...packs.get(primary) })
      },
      () => {
        loading.delete(primary)
      },
    )
    loading.set(primary, pending)
  }
  return pending
}

function lookup<K extends StringKey>(lang: string, key: K): Strings[K] | undefined {
  const tag = lang.toLowerCase()
  const primary = tag.split('-')[0] ?? ''
  if (!loading.has(primary)) void loadStrings(primary)
  return (packs.get(tag)?.[key] ?? packs.get(primary)?.[key]) as Strings[K] | undefined
}

/* ---------------------------------------------------------------- formatting */

const numberFormats = new Map<string, Intl.NumberFormat>()
const pluralRules = new Map<string, Intl.PluralRules>()

function cached<T>(cache: Map<string, T>, lang: string, make: (lang: string | undefined) => T) {
  let value = cache.get(lang)
  if (!value) {
    try {
      value = make(lang || undefined)
    } catch {
      // An invalid tag (lang="x-made-up") formats like the browser's default language.
      value = make(undefined)
    }
    cache.set(lang, value)
  }
  return value
}

/** Fills {name} placeholders, formatting numbers for the language; a plural picks its form by `count`. */
export function formatString(lang: string, template: string | Plural, params: StringParams = {}) {
  let text: string
  if (typeof template === 'string') text = template
  else {
    const count = Number(params.count ?? 0)
    const rule = cached(pluralRules, lang, (tag) => new Intl.PluralRules(tag)).select(count)
    text = template[rule] ?? template.other
  }
  return text.replace(/\{(\w+)\}/g, (match, name: string) => {
    const value = params[name]
    if (value === undefined) return match
    return typeof value === 'number' ? cached(numberFormats, lang, (tag) => new Intl.NumberFormat(tag)).format(value) : value
  })
}

/* ---------------------------------------------------------------- language */

const langVersion = shallowRef(0)
let observer: MutationObserver | undefined

function observeLang() {
  if (observer || typeof MutationObserver === 'undefined') return
  observer = new MutationObserver(() => langVersion.value++)
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'], subtree: true })
}

/** The language of a node: its nearest `lang`, then the page's, then the browser's. Reactive. */
export function langOf(node: Element) {
  observeLang()
  void langVersion.value
  return node.closest('[lang]')?.getAttribute('lang') || document.documentElement.lang || navigator.language || 'en'
}

/** A string in a language, with English as the fallback. Reactive: it updates when the pack loads. */
export function translate<K extends StringKey>(lang: string, key: K, fallback: Strings[K], params?: StringParams) {
  return formatString(lang, lookup(lang, key) ?? fallback, params)
}

export interface Translator<K extends StringKey> {
  /** The string in the host's language, placeholders filled. */
  (key: K, params?: StringParams): string
  /** The unfilled template, for elements that fill their own placeholders. */
  raw<Key extends K>(key: Key): Strings[Key]
  /** The host's language. */
  readonly lang: string
}

/**
 * The element's strings in the language of its nearest `lang`, during setup. Pass the English
 * defaults it uses: `useStrings({ dismiss: en.dismiss })`. Reading a string inside an effect or
 * computed re-runs it when the language changes or its pack arrives.
 */
export function useStrings<K extends StringKey>(defaults: Pick<Strings, K>): Translator<K> {
  const { host } = useElement()
  const lang = computed(() => langOf(host))
  const translator = ((key: K, params?: StringParams) => translate(lang.value, key, defaults[key], params)) as Translator<K>
  translator.raw = (key) => lookup(lang.value, key) ?? defaults[key]
  Object.defineProperty(translator, 'lang', { get: () => lang.value })
  return translator
}
