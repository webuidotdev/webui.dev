// It imports nothing: a page with <script src="https://webui.dev"> would download the whole library a
// second time, by the name of its file.

/** What each behavior means: its roles, the arrows that move, and whether the ends meet. */
const behaviors: Record<string, { item?: string; axis?: 'inline' | 'block'; wrap?: true }> = {
  toolbar: { axis: 'inline' },
  tablist: { item: 'tab', axis: 'inline', wrap: true },
  radiogroup: { item: 'radio', wrap: true },
  listbox: { item: 'option', axis: 'block' },
  menu: { item: 'menuitem', axis: 'block', wrap: true },
  menubar: { item: 'menuitem', axis: 'inline', wrap: true },
}
const FOCUSABLE = ':is(a[href], button, input, select, textarea, summary, [tabindex], [contenteditable])'

/** `<div focusgroup="toolbar | tablist | menu … wrap nowrap inline block nomemory">`: one stop for Tab, arrows inside. */
export default function install(attribute = 'focusgroup') {
  const GROUP = `[${attribute}]:not([${attribute}="none"])`
  const remembered = new WeakMap<Element, Element>()
  const words = (group: Element) => group.getAttribute(attribute)!.split(/\s+/)

  const items = (group: Element) =>
    [...group.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
      (item) => item.closest(`[${attribute}]`) === group && !item.matches(':disabled, [inert] *'),
    )
  /** One item can be reached with Tab: where the person was, or the start, or the first. */
  const sync = (group: Element) => {
    const all = items(group)
    const memory = words(group).includes('nomemory') ? undefined : remembered.get(group)
    const active = document.activeElement
    const stop =
      all.find((item) => item === active) ??
      all.find((item) => item === memory) ??
      all.find((item) => item.hasAttribute(`${attribute}start`)) ??
      all.find((item) => item.checkVisibility()) ??
      all[0]
    for (const item of all) if (item.tabIndex !== (item === stop ? 0 : -1)) item.tabIndex = item === stop ? 0 : -1
  }

  const update = (group: Element) => {
    const role = words(group).find((word) => word in behaviors)
    const { item: itemRole } = behaviors[role!] ?? {}
    if (role && !group.role) group.role = role
    if (itemRole) for (const item of items(group)) if (item.localName === 'button') item.role ??= itemRole
    sync(group)
  }

  // Groups that came, and those in which something came, went or was disabled.
  new MutationObserver((records) => {
    const changed = new Set<Element>()
    for (const { target, addedNodes } of records) {
      const around = (target as Element).closest?.(GROUP)
      if (around) changed.add(around)
      for (const node of addedNodes) {
        if (!(node instanceof Element)) continue
        if (node.matches(GROUP)) changed.add(node)
        node.querySelectorAll(GROUP).forEach((group) => changed.add(group))
      }
    }
    changed.forEach(update)
  }).observe(document, {
    subtree: true,
    childList: true,
    attributeFilter: [attribute, `${attribute}start`, 'disabled'],
  })
  document.querySelectorAll(GROUP).forEach(update)

  for (const type of ['focusin', 'focusout'] as const)
    document.addEventListener(type, ({ target }) => {
      const group = (target as Element).closest?.(GROUP)
      if (!group) return
      if (type === 'focusin') remembered.set(group, target as Element)
      // After the focus has arrived at its new place.
      queueMicrotask(() => group.isConnected && sync(group))
    })

  document.addEventListener('keydown', (event) => {
    const { target, key, defaultPrevented, ctrlKey, metaKey, altKey, shiftKey } = event
    const group = (target as Element).closest?.(`[${attribute}]`)
    if (!group?.matches(GROUP) || defaultPrevented || ctrlKey || metaKey || altKey || shiftKey) return
    // Arrows belong to the text inside a field.
    if (
      (target as Element).matches('input:not([type="checkbox"], [type="button"]), textarea, select, [contenteditable]')
    )
      return
    const all = items(group).filter((item) => item.checkVisibility())
    const from = all.indexOf(target as HTMLElement)
    const list = words(group)
    const behavior = behaviors[list.find((word) => word in behaviors)!] ?? {}
    const axis = list.find((word) => word === 'inline' || word === 'block') ?? behavior.axis
    const forward = getComputedStyle(group).direction === 'rtl' ? 'ArrowLeft' : 'ArrowRight'
    const by =
      axis !== 'block' && /^Arrow(Left|Right)$/.test(key)
        ? key === forward
          ? 1
          : -1
        : axis !== 'inline' && /^Arrow(Up|Down)$/.test(key)
          ? key === 'ArrowDown'
            ? 1
            : -1
          : 0
    let to: number | undefined = by ? from + by : key === 'Home' ? 0 : key === 'End' ? all.length - 1 : undefined
    if (to === undefined || from < 0) return
    if ((behavior.wrap || list.includes('wrap')) && !list.includes('nowrap')) to = (to + all.length) % all.length
    const next = all[to]
    if (!next) return
    event.preventDefault()
    next.focus()
  })
}
