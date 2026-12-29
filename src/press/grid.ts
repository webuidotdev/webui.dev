import { attribute } from '../build/attribute.ts'

const ROW = 'tr, [role="row"]'
const CELL = ':is(td, th, [role="gridcell"], [role="rowheader"], [role="columnheader"])'
const WIDGET = ':is(a[href], button, input, select, textarea, [contenteditable]):not(:disabled)'
/** What has its own use for arrows, so a cell with it is entered with Enter and left with Escape. */
const FIELD = ':is(select, textarea, [contenteditable], input:not([type="checkbox"], [type="button"]))'

/**
 * `<table role="grid">`: one stop for Tab, and arrows go from cell to cell. In a cell with one button
 * or link they go to that. In a cell with a field, Enter or a letter starts writing.
 * `<table role="treegrid">`: rows with `aria-level` fold under the row above that has `aria-expanded`.
 */
attribute(
  'role',
  (table, role, signal) => {
    const tree = role === 'treegrid'
    if (role !== 'grid' && !tree) return

    const rows = () => [...table.querySelectorAll<HTMLElement>(ROW)]
    const cells = (row: Element) => [...row.querySelectorAll<HTMLElement>(`:scope > ${CELL}`)]
    const cellOf = (place: Element) => place.closest<HTMLElement>(CELL)
    /** What takes the focus in a cell. Nothing in the name of a column that does nothing. */
    const spot = (cell?: HTMLElement) => {
      const [widget, more] = cell?.querySelectorAll<HTMLElement>(WIDGET) ?? []
      if (widget && !more && !widget.matches(FIELD)) return widget
      return widget || !cell?.closest('thead') ? cell : undefined
    }

    /** The one place that Tab comes to. */
    let stop: HTMLElement | undefined
    /** Written only where it changes: a table can have thousands of fields. */
    const tab = (part: Element | null | undefined, index: number) => {
      for (const widget of part?.querySelectorAll<HTMLElement>(WIDGET) ?? [])
        if (widget !== stop && widget.getAttribute('tabindex') !== String(index)) widget.tabIndex = index
    }
    const mark = (place?: HTMLElement) => {
      if (stop === place) return
      const from = stop
      if (from) from.tabIndex = -1
      stop = place
      if (place) place.tabIndex = 0
      if (!tree) return
      // In a treegrid Tab goes on through what lies in the same row.
      tab(from?.closest(ROW), -1)
      tab(place?.closest(ROW), 0)
    }
    const go = (place?: HTMLElement) => {
      mark(place ?? stop)
      stop?.focus()
    }

    /** What lies under a closed row is hidden, however deep. */
    const fold = () => {
      let closed = Infinity
      for (const row of rows()) {
        if (row.closest('thead')) continue
        row.ariaLevel ??= '1'
        if (!row.hasAttribute('tabindex')) row.tabIndex = -1
        const level = +row.ariaLevel
        const hidden = level > closed
        if (row.hidden !== hidden) row.hidden = hidden
        if (!hidden) closed = row.ariaExpanded === 'false' ? level : Infinity
      }
    }
    const open = (row: HTMLElement, yes: boolean) => {
      const focused = table.contains(document.activeElement) && document.activeElement
      row.ariaExpanded = String(yes)
      fold()
      if (focused && focused.closest('[hidden]')) go(row)
      const [oldState, newState] = yes ? ['closed', 'open'] : ['open', 'closed']
      row.dispatchEvent(new ToggleEvent('toggle', { bubbles: true, oldState, newState }))
    }

    const name = () => {
      if (tree) fold()
      const body = rows().filter((row) => !row.closest('thead'))
      if (!stop || !table.contains(stop)) mark(tree ? body[0] : spot(body[0] && cells(body[0])[0]))
      tab(table, -1)
      if (tree) tab(stop?.closest(ROW), 0)
    }

    /** What a field held when the person came to it. */
    let before = ''
    table.addEventListener(
      'focusin',
      (event) => {
        const target = event.target as HTMLInputElement
        const cell = cellOf(target)
        const place = cell ? spot(cell) : target
        mark(place)
        if (target !== place) before = target.value
      },
      { signal },
    )
    // A cell takes the focus from a press only when it could have it, and giving it to thousands takes time.
    table.addEventListener(
      'pointerdown',
      ({ target }) => {
        const cell = cellOf(target as Element)
        if (cell && spot(cell) === cell && !cell.hasAttribute('tabindex')) cell.tabIndex = -1
      },
      { signal },
    )
    table.addEventListener(
      'click',
      ({ target }) => {
        const cell = cellOf(target as Element)
        const row = cell?.parentElement
        if (!tree || !row?.ariaExpanded || cell !== row.firstElementChild) return
        if (!(target as Element).closest(WIDGET)) open(row, row.ariaExpanded === 'false')
      },
      { signal },
    )

    table.addEventListener(
      'keydown',
      (event) => {
        const target = event.target as HTMLInputElement
        const { key, altKey } = event
        const ctrl = event.ctrlKey || event.metaKey
        const row = target.closest<HTMLElement>(ROW)
        if (event.defaultPrevented || altKey || !row) return
        const cell = cellOf(target)
        const all = rows().filter((each) => !each.hidden)
        const y = all.indexOf(row)
        const inRow = cells(row)
        // The row itself comes before its first cell.
        const x = cell ? inRow.indexOf(cell) : -1

        const [on, back] = table.matches(':dir(rtl)') ? ['ArrowLeft', 'ArrowRight'] : ['ArrowRight', 'ArrowLeft']

        /** The place nearest to a row, looking on in one direction. */
        const down = (from: number, way: number, column = x) => {
          for (let at = from; all[at]; at += way) {
            const each = all[at]!
            const place = tree && column < 0 ? !each.closest('thead') && each : spot(cells(each).at(column))
            if (place) return place
          }
        }
        const along = (from: number, way: number) => {
          for (let at = from; inRow[at]; at += way) if (spot(inRow[at])) return spot(inRow[at])
        }
        const enter = (end = false) => {
          const field = cell?.querySelector<HTMLInputElement>(WIDGET)
          field?.focus()
          if (!end) field?.select?.()
        }

        if (cell && spot(cell) !== target) {
          // Writing: the arrows belong to the field.
          if (key === 'Escape') {
            if (target.value !== before) {
              target.value = before
              target.dispatchEvent(new Event('input', { bubbles: true }))
            }
            go(cell)
          } else if (key === 'F2') go(cell)
          else if (key === 'Enter' && target.localName === 'input') go(down(y + 1, 1) ?? cell)
          else if (key === 'Tab' && !tree) {
            // On to the next field, and out of the table after the last one.
            const all = [...table.querySelectorAll<HTMLElement>(WIDGET)].filter((each) => spot(cellOf(each)!) !== each)
            const next = all[all.indexOf(target) + (event.shiftKey ? -1 : 1)]
            if (!next) return
            next.focus()
          } else if (key.startsWith('Arrow') && !target.matches(FIELD)) {
            // Several buttons in a cell are a row of their own.
            const all = [...cell.querySelectorAll<HTMLElement>(WIDGET)]
            const way = key === 'ArrowDown' || key === on ? 1 : -1
            all.at((all.indexOf(target) + way) % all.length)!.focus()
          } else return
          event.preventDefault()
          return
        }

        const foldable = tree && !cell && row.ariaExpanded
        let next: HTMLElement | undefined
        if (key === 'ArrowDown') next = down(y + 1, 1)
        else if (key === 'ArrowUp') next = down(y - 1, -1)
        else if (key === 'PageDown') next = down(Math.min(y + 10, all.length - 1), -1)
        else if (key === 'PageUp') next = down(Math.max(y - 10, 0), 1)
        else if (key === 'Home') next = ctrl || !cell ? down(0, 1, tree ? x : 0) : along(0, 1)
        else if (key === 'End')
          next = ctrl || !cell ? down(all.length - 1, -1, tree ? x : -1) : along(inRow.length - 1, -1)
        else if (key === on) {
          if (foldable === 'false') open(row, true)
          else next = along(x + 1, 1)
        } else if (key === back) {
          if (foldable === 'true') open(row, false)
          else next = along(x - 1, -1) ?? (tree && cell ? row : undefined)
        } else if (key === ' ' && event.shiftKey) row.querySelector<HTMLElement>('[type="checkbox"]')?.click()
        else if (key === 'Enter' && row.ariaExpanded && x < 1 && target === (cell ?? row))
          open(row, row.ariaExpanded === 'false')
        else if ((key === 'Enter' || key === 'F2') && target === cell) enter(key === 'F2')
        else if (key.length === 1 && key !== ' ' && !ctrl && target === cell && cell.querySelector('input, textarea')) {
          // The letter goes into the field and takes the place of what was there.
          enter()
          return
        } else return
        event.preventDefault()
        if (next) go(next)
      },
      { signal },
    )

    const changed = new MutationObserver(name)
    changed.observe(table, { subtree: true, childList: true })
    signal.addEventListener('abort', () => changed.disconnect())
    name()
  },
  'grid',
)
