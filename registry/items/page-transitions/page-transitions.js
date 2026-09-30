/**
 * Page transitions with a direction, between documents and inside one.
 *
 * Load it in <head>, so the pagereveal listener is in place before the first paint:
 *
 *   <script type="module" src="/ui/page-transitions/page-transitions.js" blocking="render"></script>
 *
 * 1. Between documents. The CSS opts in with `@view-transition { navigation: auto }`. As a page
 *    leaves (pageswap) and as the next one arrives (pagereveal), the transition gets the types
 *    `page` and `forward` or `back`, read from the Navigation API: a traversal to an earlier
 *    history entry, or a link to a shallower URL, is back. Reloads don't transition.
 * 2. Inside one document. Views are sections named by their id (`#message-venue`); links to them
 *    are ordinary fragment links. Where the Navigation API exists the script intercepts those
 *    navigations and shows the view inside a view transition with the same types; elsewhere it
 *    follows `hashchange`. A router for real paths works the same way: replace show().
 *
 * Under reduced motion, and without view transitions, everything updates at once. The update
 * moves focus to the new view's heading, so keyboard and screen reader users start there.
 */
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
const typed = typeof ViewTransition !== 'undefined' && 'types' in ViewTransition.prototype

/** How deep a page's URL goes: its path segments (`/inbox/42` is deeper than `/inbox`). */
const pathDepth = (href) => new URL(href, location.href).pathname.split('/').filter(Boolean).length

/** A history entry's index. WebKit leaves it at -1 on the entry a pageswap traverses to: look it up. */
function indexOf(entry) {
  if (!entry) return -1
  if (entry.index >= 0) return entry.index
  return (entry.key && globalThis.navigation?.entries().find((each) => each.key === entry.key)?.index) ?? -1
}

/**
 * `forward` or `back` for a navigation between two history entries: a traversal to an earlier
 * entry is back, and so is a push or replace to a shallower place (`depth` measures it).
 */
function directionOf(type, from, to, depth = pathDepth) {
  if (type === 'traverse') {
    const [a, b] = [indexOf(from), indexOf(to)]
    if (a >= 0 && b >= 0) return b < a ? 'back' : 'forward'
    // No index for the target: an earlier entry with its URL means back.
    const earlier = a >= 0 && globalThis.navigation?.entries().slice(0, a).some((each) => each.url === to?.url)
    if (a >= 0) return earlier ? 'back' : 'forward'
  }
  if (from?.url && to?.url) return depth(to.url) < depth(from.url) ? 'back' : 'forward'
  return 'forward'
}

/* ------------------------------------------------------------ between documents */

addEventListener('pageswap', (event) => {
  const { viewTransition, activation } = event
  if (!viewTransition) return
  if (activation?.navigationType === 'reload') {
    viewTransition.skipTransition()
    return
  }
  const direction = activation ? directionOf(activation.navigationType, activation.from, activation.entry) : 'forward'
  viewTransition.types.add('page')
  viewTransition.types.add(direction)
})

addEventListener('pagereveal', (event) => {
  const { viewTransition } = event
  const activation = globalThis.navigation?.activation
  if (!viewTransition) return
  if (activation?.navigationType === 'reload') {
    viewTransition.skipTransition()
    return
  }
  const direction = activation ? directionOf(activation.navigationType, activation.from, activation.entry) : 'forward'
  viewTransition.types.add('page')
  viewTransition.types.add(direction)
})

/* ------------------------------------------------------------ inside one document */

function transition(update, direction) {
  if (reducedMotion.matches || typeof document.startViewTransition !== 'function') {
    update()
    return Promise.resolve()
  }
  const started = typed
    ? document.startViewTransition({ update, types: ['page', direction] })
    : document.startViewTransition(update)
  return started.updateCallbackDone
}

for (const app of document.querySelectorAll('.page-transitions')) {
  const views = [...app.querySelectorAll('.page-transitions-view')]
  const back = app.querySelector('.page-transitions-back')
  if (views.length === 0) continue
  const home = views[0]

  /** The view a URL shows: the one its fragment names, the first one for no fragment, else none. */
  const viewFor = (href) => {
    const hash = decodeURIComponent(new URL(href, location.href).hash.slice(1))
    if (!hash) return home
    return views.find((view) => view.id === hash) ?? null
  }
  /** Inside the document, depth is the view's data-depth. */
  const viewDepth = (href) => Number(viewFor(href)?.dataset.depth ?? 0)

  let current = home
  /** The view an intercepted navigation is about to show. */
  let pending = null

  /** Shows one view. Moving focus is for navigations, not for the first render. */
  const show = (view, { focus = true } = {}) => {
    current = view
    pending = null
    for (const each of views) each.hidden = each !== view
    const deep = Number(view.dataset.depth ?? 0) > 0
    if (back) back.hidden = !deep
    if (focus) view.querySelector('h1, h2, h3')?.focus({ preventScroll: true })
  }

  show(viewFor(location.href) ?? home, { focus: false })

  // Fragment links resolve against the base URL. Where that isn't the page's own URL (a <base>
  // element, or a demo in an iframe srcdoc), they would load another page: keep them here.
  app.addEventListener('click', (event) => {
    const link = event.target instanceof Element ? event.target.closest('a[href^="#"]') : null
    if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    const here = new URL(link.getAttribute('href'), location.href)
    if (here.href === link.href) return
    event.preventDefault()
    if (globalThis.navigation) navigation.navigate(here.href)
    else location.hash = here.hash
  })

  globalThis.navigation?.addEventListener('navigate', (event) => {
    if (!event.canIntercept || event.downloadRequest || event.formData) return
    // Only this document's views: another path or query is another page.
    const destination = event.destination.url
    if (destination.split('#')[0] !== location.href.split('#')[0]) return
    const view = viewFor(destination)
    if (!view) return
    const direction = directionOf(event.navigationType, navigation.currentEntry, { url: destination, index: event.destination.index }, viewDepth)
    pending = view
    event.intercept({
      // The view starts at its top; a traversal restores where it was.
      scroll: event.navigationType === 'traverse' ? 'after-transition' : 'manual',
      focusReset: 'manual',
      handler: () => transition(() => show(view), direction),
    })
  })

  // Fragment navigations nobody intercepted (no Navigation API, or an engine that won't intercept
  // this URL) still fire hashchange. Some engines fire it for intercepted traversals too: those
  // views are already on their way.
  addEventListener('hashchange', () => {
    const view = viewFor(location.href) ?? home
    if (view === current || view === pending) return
    const direction = Number(view.dataset.depth ?? 0) < Number(current.dataset.depth ?? 0) ? 'back' : 'forward'
    transition(() => show(view), direction)
  })
}
