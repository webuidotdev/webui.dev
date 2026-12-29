import { attribute } from '../build/attribute.ts'
import { follow, hold, swallowClick } from '../build/gesture.ts'

/**
 * `<ul hold-select>` around rows with checkboxes: hold a row, then slide over others to select them
 * too, and back to change your mind. A mouse drags across the boxes, Shift takes everything between.
 * Around radios, as in a segmented track, the choice follows the finger.
 */
attribute('hold-select', (list, _value, signal) => {
  const boxes = () => [
    ...list.querySelectorAll<HTMLInputElement>('input:is([type="checkbox"], [type="radio"]):not(:disabled)'),
  ]
  /** The box itself or the only one in the row around the place. */
  const boxAt = (place: Element | null, all = boxes()) => {
    for (let around = place; around && around !== list; around = around.parentElement) {
      const inside = all.filter((box) => around.contains(box))
      if (inside.length) return inside.length === 1 ? inside[0] : undefined
    }
  }
  const under = ({ clientX, clientY }: PointerEvent, all?: HTMLInputElement[]) =>
    boxAt(document.elementFromPoint(clientX, clientY), all)

  function set(box: HTMLInputElement, checked: boolean) {
    if (box.checked === checked) return
    box.checked = checked
    box.dispatchEvent(new Event('input', { bubbles: true }))
    box.dispatchEvent(new Event('change', { bubbles: true }))
  }

  /** Everything between the first box and the current one gets one state, the rest keeps its own. */
  function paint(first: HTMLInputElement) {
    const all = boxes()
    const before = all.map(({ checked }) => checked)
    const from = all.indexOf(first)
    const state = !before[from]
    return (current = first) => {
      const to = all.indexOf(current)
      all.forEach((box, i) => {
        set(box, i >= Math.min(from, to) && i <= Math.max(from, to) ? state : before[i]!)
      })
    }
  }

  /** The last box a person touched, where the next Shift starts. */
  let anchor: HTMLInputElement | undefined
  let painting: ReturnType<typeof paint> | undefined

  hold(
    list,
    {
      wait: 350,
      press: (event) => event.pointerType !== 'mouse' && under(event)?.type === 'checkbox',
      start(event) {
        const box = under(event)!
        anchor = box
        painting = paint(box)
        painting()
      },
      move(event) {
        const box = under(event)
        if (box) painting?.(box)
      },
    },
    signal,
  )

  list.addEventListener(
    'pointerdown',
    (down) => {
      const first = under(down)
      if (!first || down.button) return
      if (first.type === 'radio') {
        let current = first
        const move = (event: PointerEvent) => {
          const box = under(event)
          if (!box || box === current || box.name !== first.name) return
          current = box
          set(box, true)
        }
        follow(down, { move, end: () => current !== first && swallowClick() }, signal)
        return
      }
      // A mouse has to start on the box or its label, so text in a row can still be selected.
      if (down.pointerType !== 'mouse' || down.shiftKey || !(down.target as Element).closest('input, label')) return
      let paintTo: ReturnType<typeof paint> | undefined
      const move = (event: PointerEvent) => {
        const box = under(event)
        if (!box || (box === first && !paintTo)) return
        paintTo ??= paint(first)
        paintTo(box)
        getSelection()?.removeAllRanges()
      }
      follow(down, { move, end: () => paintTo && swallowClick() }, signal)
    },
    { signal },
  )

  list.addEventListener(
    'click',
    (event) => {
      const box = event.target as HTMLInputElement
      if (box.type !== 'checkbox' || !boxes().includes(box)) return
      if (event.shiftKey && anchor?.isConnected) {
        const all = boxes()
        const ends = [all.indexOf(anchor), all.indexOf(box)].toSorted((a, b) => a - b) as [number, number]
        for (const each of all.slice(ends[0], ends[1] + 1)) if (each !== box) set(each, box.checked)
      }
      anchor = box
    },
    { signal },
  )

  list.addEventListener(
    'keydown',
    (event) => {
      const { key, shiftKey } = event
      const all = boxes()
      const box = event.target as HTMLInputElement
      const from = all.indexOf(box)
      if (from < 0 || box.type !== 'checkbox' || event.altKey) return
      if (event.ctrlKey || event.metaKey) {
        // Another alphabet types another letter with the same key.
        if (key.toLowerCase() !== 'a' && (event.code !== 'KeyA' || /[a-z]/i.test(key))) return
        event.preventDefault()
        // All of them, and with the next press none.
        const checked = !all.every((each) => each.checked)
        for (const each of all) set(each, checked)
        return
      }
      const to = { ArrowDown: from + 1, ArrowUp: from - 1, Home: 0, End: all.length - 1 }[key]
      const next = to === undefined ? undefined : all[to]
      if (!next) return
      event.preventDefault()
      next.focus()
      if (shiftKey) for (const each of all.slice(Math.min(from, to!), Math.max(from, to!) + 1)) set(each, box.checked)
      anchor = next
    },
    { signal },
  )
})
