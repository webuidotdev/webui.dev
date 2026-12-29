import { attribute } from '../build/attribute.ts'

/** A folder or a leaf. A folder is a button with the list of what is inside right after it. */
const ROW = 'li > :is(a, button):first-child'
const inside = (row: Element) =>
  row.nextElementSibling instanceof HTMLUListElement ? row.nextElementSibling : undefined

/**
 * `<ul role="tree">`: lists inside lists. A button opens the list after it, and `hidden` on that list
 * means closed. The role only promises a tree to a screen reader. The keys, the levels and the
 * numbers that come with the promise are made here.
 */
attribute(
  'role',
  (tree, role, signal) => {
    if (role !== 'tree') return
    const all = () => [...tree.querySelectorAll<HTMLElement>(ROW)]
    /** One row can be reached with Tab: where the person was, or the current one, or the first. */
    let stop: HTMLElement | null | undefined

    const mark = (row?: HTMLElement | null) => {
      if (stop && stop !== row) stop.tabIndex = -1
      stop = row
      if (row) row.tabIndex = 0
    }
    const name = () => {
      const rows = all()
      for (const row of rows) {
        const item = row.parentElement!
        const list = item.parentElement!
        item.role = 'none'
        if (list !== tree) list.role = 'group'
        row.role = 'treeitem'
        if (row !== stop) row.tabIndex = -1
        row.ariaPosInSet = String([...list.children].indexOf(item) + 1)
        row.ariaSetSize = String(list.children.length)
        const above = list === tree ? null : list.previousElementSibling
        row.ariaLevel = String(1 + Number(above?.ariaLevel ?? 0))
        const below = inside(row)
        if (!below) continue
        // The list lies beside the button, a screen reader has to hear that it is inside.
        row.ariaOwnsElements = [below]
        row.ariaExpanded = String(!below.hidden)
        // Closed, but the browser's own search still finds what is in it.
        if (below.hidden) below.setAttribute('hidden', 'until-found')
      }
      mark(rows.includes(stop!) ? stop : (tree.querySelector<HTMLElement>(`${ROW}[aria-current]`) ?? rows[0]))
    }
    const open = (row: HTMLElement, yes: boolean) => {
      const list = inside(row)
      if (!list || yes === !list.hidden) return
      if (!yes && list.contains(document.activeElement)) row.focus()
      if (yes) list.removeAttribute('hidden')
      else list.setAttribute('hidden', 'until-found')
      row.ariaExpanded = String(yes)
      const [oldState, newState] = yes ? ['closed', 'open'] : ['open', 'closed']
      list.dispatchEvent(new ToggleEvent('toggle', { bubbles: true, oldState, newState }))
    }

    tree.addEventListener('focusin', ({ target }) => (target as Element).matches(ROW) && mark(target as HTMLElement), {
      signal,
    })
    tree.addEventListener(
      'click',
      ({ target }) => {
        const row = (target as Element).closest<HTMLElement>(ROW)
        if (row) open(row, row.ariaExpanded === 'false')
      },
      { signal },
    )
    // The browser found a word in a closed folder and opens it.
    tree.addEventListener(
      'beforematch',
      ({ target }) => {
        for (const row of all()) if (inside(row)?.contains(target as Node)) row.ariaExpanded = 'true'
      },
      { signal },
    )

    let typed = ''
    let last = 0
    tree.addEventListener(
      'keydown',
      (event) => {
        const row = event.target as HTMLElement
        const { key } = event
        if (event.ctrlKey || event.metaKey || event.altKey || !row.matches(ROW)) return
        // Asked of the markup, so a folder that is just closing counts as closed.
        const rows = all().filter((each) => !each.matches('ul[hidden] *'))
        const at = rows.indexOf(row)
        const closed = row.ariaExpanded === 'false'
        const [into, out] = tree.matches(':dir(rtl)') ? ['ArrowLeft', 'ArrowRight'] : ['ArrowRight', 'ArrowLeft']
        let next: Element | null | undefined
        if (key === 'ArrowDown') next = rows[at + 1]
        else if (key === 'ArrowUp') next = rows[at - 1]
        else if (key === 'Home') next = rows[0]
        else if (key === 'End') next = rows.at(-1)
        else if (key === into) {
          if (closed) open(row, true)
          else if (inside(row)) next = rows[at + 1]
        } else if (key === out) {
          if (inside(row) && !closed) open(row, false)
          else next = row.closest('ul')!.previousElementSibling
        } else if (key === '*') {
          for (const { firstElementChild } of row.closest('ul')!.children) open(firstElementChild as HTMLElement, true)
        } else if (key.length === 1 && key !== ' ') {
          // One letter goes to the next name, several in a row spell it.
          typed = (event.timeStamp - last < 700 ? typed : '') + key.toLowerCase()
          last = event.timeStamp
          const from = typed.length > 1 ? at : at + 1
          next = [...rows.slice(from), ...rows.slice(0, from)].find((each) =>
            each.innerText.trim().toLowerCase().startsWith(typed),
          )
        } else return
        event.preventDefault()
        if (next instanceof HTMLElement && tree.contains(next)) next.focus()
      },
      { signal },
    )

    const changed = new MutationObserver(name)
    changed.observe(tree, { subtree: true, childList: true })
    signal.addEventListener('abort', () => changed.disconnect())
    name()
  },
  'tree',
)
