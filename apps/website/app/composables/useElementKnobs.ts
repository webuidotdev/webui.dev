// An element's page offers knobs on its first demo: the page provides its tag, and the first
// demo rendered under it claims it. Render order is the same on the server and the client.
import type { InjectionKey } from 'vue'

const key: InjectionKey<{ tag: string; claimed: boolean }> = Symbol('element-knobs')

/** Called by an element's page with its tag. */
export function provideElementKnobs(tag: string) {
  provide(key, { tag, claimed: false })
}

/** The tag for the first demo on an element's page; undefined for every other demo. */
export function claimElementKnobs() {
  const slot = inject(key, undefined)
  if (!slot || slot.claimed) return undefined
  slot.claimed = true
  return slot.tag
}
