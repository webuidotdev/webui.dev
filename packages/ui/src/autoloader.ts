// `webui.dev/autoloader`: defines elements lazily, as their tags appear.
//
//   <script type="module" src="https://cdn.jsdelivr.net/npm/webui.dev/dist/cdn/autoloader.js"></script>
//
// On import it scans the document for undefined elements it knows (`:not(:defined)`), loads
// each element's module once and defines it, then keeps watching with a MutationObserver.
// Elements inside other shadow roots are found with `observe(shadowRoot)`. Tags that are
// already defined, including renamed or self-registered ones, are left alone.
import { loaders } from 'virtual:ui/loaders'

const pending = new Map<string, Promise<void>>()

/** Every tag the autoloader can define. */
export const tags: readonly string[] = Object.freeze(Object.keys(loaders))

const known = (tag: string) => Object.hasOwn(loaders, tag)

/** Loads and defines one element. Resolves once the tag is defined; a failed load can be retried. */
export function load(tag: string): Promise<void> {
  const loader = loaders[tag]
  if (!loader) return Promise.reject(new Error(`webui.dev/autoloader: unknown element <${tag}>`))
  if (customElements.get(tag)) return Promise.resolve()
  let promise = pending.get(tag)
  if (!promise) {
    promise = loader().then((module) => module.default.define())
    promise.catch(() => pending.delete(tag))
    pending.set(tag, promise)
  }
  return promise
}

/** Loads every known, still undefined element in `root` (and `root` itself). */
export function discover(root: ParentNode = document): Promise<void> {
  const found = new Set<string>()
  if (root instanceof Element && known(root.localName) && !root.matches(':defined')) found.add(root.localName)
  for (const element of root.querySelectorAll(':not(:defined)')) {
    if (known(element.localName)) found.add(element.localName)
  }
  return Promise.all([...found].map(load)).then(() => {})
}

/** Discovers now and whenever nodes are added under `root`. Returns a function that stops watching. */
export function observe(root: Document | DocumentFragment | Element = document): () => void {
  const run = (node: ParentNode) => discover(node).catch(reportError)
  run(root)
  const observer = new MutationObserver((records) => {
    for (const record of records) {
      for (const node of record.addedNodes) {
        if (node instanceof Element) run(node)
      }
    }
  })
  observer.observe(root, { childList: true, subtree: true })
  return () => observer.disconnect()
}

observe()
