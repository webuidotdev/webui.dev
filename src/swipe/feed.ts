import { attribute } from '../build/attribute.ts'
import { nameByHeading } from '../press/dialog.ts'

const REACHABLE = 'a[href], button, input, select, textarea, summary, [tabindex="0"]'
const WRITING = 'input, select, textarea, [contenteditable]'

/**
 * `<section role="feed">` with an `<article>` for each post. Page Down and Page Up go from post to
 * post, Ctrl+End goes on to what comes after the feed. The button that brings more,
 * `<button command="--more" commandfor="feed">`, is pressed by itself when the end comes near.
 */
attribute(
  'role',
  (feed, role, signal) => {
    if (role !== 'feed') return
    const posts = () => [...feed.querySelectorAll<HTMLElement>(':scope > article')]
    const more = () =>
      document.querySelector<HTMLButtonElement>(`[command="--more"][commandfor="${CSS.escape(feed.id)}"]:not([hidden])`)

    /** The nearest thing that scrolls, or the page. A margin of its own works in every browser. */
    const area = () => {
      for (let at = feed.parentElement; at && at !== document.body; at = at.parentElement)
        if (/auto|scroll/.test(getComputedStyle(at).overflowY)) return at
      return document
    }
    let near: IntersectionObserver | undefined
    const watch = () => {
      // Watched anew after every change, so a page that is still not full asks again.
      near?.disconnect()
      const button = more()
      // Before that the app may not listen yet, and the question would be lost.
      if (!button || document.readyState !== 'complete') return
      near = new IntersectionObserver(
        ([entry]) => entry!.isIntersecting && button.ariaBusy !== 'true' && button.click(),
        { root: area(), rootMargin: '100%' },
      )
      near.observe(button)
    }
    const name = () => {
      const all = posts()
      // Nobody knows how many there are while more can come.
      const size = String(more() ? -1 : all.length)
      for (const [i, post] of all.entries()) {
        if (!post.hasAttribute('tabindex')) post.tabIndex = 0
        post.ariaPosInSet = String(i + 1)
        post.ariaSetSize = size
        nameByHeading(post)
        const text = post.querySelector('p')
        if (text && !post.hasAttribute('aria-describedby')) post.ariaDescribedByElements = [text]
      }
      watch()
    }
    addEventListener('load', watch, { signal })

    feed.addEventListener(
      'keydown',
      (event) => {
        const target = event.target as HTMLElement
        const { key } = event
        if (event.defaultPrevented || event.altKey || target.matches(WRITING)) return
        const all = posts()
        const at = all.findIndex((post) => post.contains(target))
        const way = { PageDown: 1, PageUp: -1 }[key]
        const beyond = (event.ctrlKey || event.metaKey) && { End: true, Home: false }[key]
        let next: HTMLElement | undefined
        if (way) next = all[at + way]
        else if (typeof beyond === 'boolean') {
          const side = beyond ? Node.DOCUMENT_POSITION_FOLLOWING : Node.DOCUMENT_POSITION_PRECEDING
          const others = [...document.querySelectorAll<HTMLElement>(REACHABLE)].filter(
            (each) =>
              !feed.contains(each) &&
              feed.compareDocumentPosition(each) & side &&
              each.checkVisibility() &&
              !each.matches(':disabled, [inert] *'),
          )
          next = others.at(beyond ? 0 : -1)
        } else return
        event.preventDefault()
        next?.focus()
      },
      { signal },
    )

    const changed = new MutationObserver(name)
    changed.observe(feed, { childList: true })
    signal.addEventListener('abort', () => (changed.disconnect(), near?.disconnect()))
    name()
  },
  'feed',
)
