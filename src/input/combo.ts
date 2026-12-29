import { attribute, read } from '../build/attribute.ts'
import { begins, holds } from '../build/text.ts'

/**
 * `<input list="cities">` with its `<datalist>`, as Open UI describes the customizable combobox: the
 * datalist is a popover under the input, arrows move through the options, Enter picks one.
 * `search` on the input says how to filter: `includes` (the default) or `startswith`.
 * `<p part="empty">` in the datalist is what it says when nothing fits.
 * Runs inside `.ui`; elsewhere the browser's own list stays.
 */
attribute('list', (input, id) => {
  const list = document.getElementById(id)
  if (!(input instanceof HTMLInputElement) || !(list instanceof HTMLDataListElement) || !input.closest('.ui')) return

  // The browser would open its own list on top of ours. The listeners below go away with the input.
  input.removeAttribute('list')
  input.role = 'combobox'
  input.autocomplete = 'off'
  input.ariaAutoComplete = 'list'
  input.ariaExpanded = 'false'
  input.setAttribute('aria-controls', id)
  list.popover = 'manual'
  list.role = 'listbox'
  if (input.labels?.length) list.ariaLabelledByElements = [...input.labels]
  // An open list inside the label would become a part of the name: "Port Uno Takamatsu".
  const inside = !input.ariaLabel && !input.hasAttribute('aria-labelledby') && list.closest('label')

  /** The person is choosing, so the list may open and may be refilled by the app. */
  let choosing = false
  let active: HTMLOptionElement | undefined

  const shown = () => [...list.options].filter((option) => !option.hidden)
  const highlight = (option?: HTMLOptionElement) => {
    if (active) active.ariaSelected = 'false'
    active = option
    if (!option) return input.removeAttribute('aria-activedescendant')
    option.ariaSelected = 'true'
    option.scrollIntoView({ block: 'nearest' })
    input.setAttribute('aria-activedescendant', option.id)
  }
  const show = (query: string) => {
    choosing = true
    const wanted = query.trim()
    const fits = read(input, 'search') === 'startswith' ? begins : holds
    for (const [i, option] of [...list.options].entries()) {
      option.id ||= `${id}-${i}`
      option.role = 'option'
      if (!option.textContent) option.textContent = option.label || option.value
      option.hidden = !fits(option.textContent.trim(), wanted)
    }
    highlight()
    const empty = shown().length ? undefined : list.querySelector('[part="empty"]')?.textContent.trim()
    if (empty) document.ariaNotify?.(empty)
    const open = (shown().length > 0 || Boolean(empty)) && !input.disabled && !input.readOnly
    if (open !== list.matches(':popover-open')) {
      if (open) {
        if (inside) input.ariaLabel = inside.innerText.trim()
        list.showPopover({ source: input })
      } else list.hidePopover()
    }
    input.ariaExpanded = String(open)
  }
  const close = () => {
    choosing = false
    highlight()
    list.hidePopover()
    input.ariaExpanded = 'false'
  }
  const pick = (option: HTMLOptionElement) => {
    input.value = option.value
    close()
    input.dispatchEvent(new Event('input', { bubbles: true }))
    input.dispatchEvent(new Event('change', { bubbles: true }))
  }

  input.addEventListener('input', (event) => event.isTrusted && show(input.value))
  input.addEventListener('click', () => show(''))
  input.addEventListener('blur', () => {
    close()
    if (inside) input.ariaLabel = null
  })
  input.addEventListener('keydown', (event) => {
    // This Enter finishes a Japanese or Chinese word. It isn't for the list. Safari says 229.
    if (event.isComposing || event.keyCode === 229) return
    const open = list.matches(':popover-open')
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key]
    if (step) {
      if (!open) show('')
      const options = shown()
      const from = active ? options.indexOf(active) : step > 0 ? -1 : 0
      highlight(options.at((from + step) % options.length))
    } else if (event.key === 'Enter' && open && active) pick(active)
    else if (event.key === 'Escape' && open) {
      event.stopPropagation()
      close()
    } else return
    event.preventDefault()
  })
  // The input keeps the focus while the list is pressed.
  list.addEventListener('pointerdown', (event) => event.preventDefault())
  list.addEventListener('click', (event) => {
    const option = (event.target as Element).closest('option')
    if (!option) return
    // A label around the list would press the input now, and the list would open again.
    event.preventDefault()
    pick(option)
  })
  // New options from a server appear while the person types.
  new MutationObserver(() => choosing && show(input.value)).observe(list, { childList: true })
})
