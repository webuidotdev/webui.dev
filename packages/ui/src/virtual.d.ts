// Modules generated at build time from the element folders (scripts/lib/entries.mjs).

interface ElementClass {
  readonly tag: string
  define(tag?: string, registry?: CustomElementRegistry): void
}

declare module 'virtual:ui/loaders' {
  /** Tag → lazy import of the element's class module. */
  export const loaders: Readonly<Record<string, () => Promise<{ default: ElementClass }>>>
}

declare module 'virtual:ui/elements' {
  /** Tag → element class. */
  export const elements: Readonly<Record<string, ElementClass>>
  export const tags: readonly string[]
  /** Defines every element, or the given tags, in `registry`. */
  export function define(tags?: string | readonly string[], registry?: CustomElementRegistry): void
}
