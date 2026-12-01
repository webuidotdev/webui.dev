// The shipped packs by primary language subtag. This map is its own chunk: only a page in a
// language other than English downloads it, and then only its own pack.
import type { Pack } from '../types'

const loaders: Record<string, () => Promise<{ default: Pack }>> = {
  ar: () => import('./ar'),
  de: () => import('./de'),
  es: () => import('./es'),
  fr: () => import('./fr'),
  he: () => import('./he'),
  it: () => import('./it'),
  ja: () => import('./ja'),
  ko: () => import('./ko'),
  nl: () => import('./nl'),
  pl: () => import('./pl'),
  pt: () => import('./pt'),
  ru: () => import('./ru'),
  sv: () => import('./sv'),
  uk: () => import('./uk'),
  zh: () => import('./zh'),
}

/** The pack for a primary subtag, or undefined when none ships. */
export async function loadPack(primary: string): Promise<Pack | undefined> {
  return (await loaders[primary]?.())?.default
}
