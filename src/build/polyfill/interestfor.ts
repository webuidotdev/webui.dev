/**
 * `<button interestfor="hint">`: rest on it, focus it or hold a finger on it, and the target gets an
 * `interest` event and opens when it is a popover. Leave both or press Escape, and it gets
 * `loseinterest`. The source has the class `interest-source` meanwhile, for `:interest-source`.
 */
export default function install(attribute = 'interestfor') {
  if (!('interestForElement' in HTMLButtonElement.prototype)) {
    for (const { prototype } of [HTMLButtonElement, HTMLAnchorElement])
      Object.defineProperty(prototype, 'interestForElement', {
        get(this: Element) {
          return document.getElementById(this.getAttribute(attribute) ?? '')
        },
      })
  }

  let source: HTMLElement | undefined
  let target: HTMLElement | undefined
  let timer: ReturnType<typeof setTimeout>

  const say = (type: 'interest' | 'loseinterest') =>
    target!.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), { source }))
  /** Reads `--interest-delay-start` or `--interest-delay-end` of the source, in ms. */
  const delay = (end: 'start' | 'end', element: Element) => {
    const time = getComputedStyle(element).getPropertyValue(`--interest-delay-${end}`).trim() || '0.5s'
    return Number.parseFloat(time) * (time.endsWith('ms') ? 1 : 1000)
  }
  const after = (ms: number, run: () => void) => {
    clearTimeout(timer)
    timer = setTimeout(run, ms)
  }

  function show(element: HTMLElement) {
    clearTimeout(timer)
    const next = document.getElementById(element.getAttribute(attribute) ?? '')
    if (element === source || !next || !element.isConnected) return
    if (source) hide()
    source = element
    target = next
    if (!say('interest')) return (source = target = undefined)
    source.classList.add('interest-source')
    if (target.popover && !target.matches(':popover-open')) target.showPopover({ source })
  }
  function hide() {
    clearTimeout(timer)
    if (!source || !say('loseinterest')) return
    source.classList.remove('interest-source')
    if (target!.matches(':popover-open')) target!.hidePopover()
    source = target = undefined
  }

  const trigger = (place: EventTarget | null) =>
    (place as Element | null)?.closest?.<HTMLElement>(`:is(button, a[href])[${attribute}]:not(:disabled)`)
  const within = (place: EventTarget | null) =>
    source?.contains(place as Node | null) || target?.contains(place as Node | null)

  /** A focus that comes with a press is not interest. */
  let pressed = false

  document.addEventListener('pointerover', ({ target: place, pointerType }) => {
    if (pointerType === 'touch') return
    const element = trigger(place)
    if (element && element !== source) after(delay('start', element), () => show(element))
    else if (within(place)) clearTimeout(timer)
    else if (source) after(delay('end', source), hide)
    else clearTimeout(timer)
  })
  document.addEventListener('pointerdown', ({ target: place, pointerType }) => {
    pressed = true
    const element = trigger(place)
    if (pointerType === 'touch' && element) after(500, () => show(element))
    else if (!within(place)) hide()
  })
  for (const type of ['pointerup', 'pointercancel'] as const)
    document.addEventListener(type, ({ pointerType }) => {
      pressed = false
      if (pointerType === 'touch' && !source) clearTimeout(timer)
    })
  document.addEventListener('focusin', ({ target: place }) => {
    const element = trigger(place)
    if (element && !pressed) after(delay('start', element), () => show(element))
    else if (source && !within(place)) hide()
  })
  document.addEventListener('focusout', ({ relatedTarget }) => {
    if (!source) clearTimeout(timer)
    else if (!within(relatedTarget) && !source.matches(':hover')) hide()
  })
  document.addEventListener('keydown', ({ key }) => key === 'Escape' && hide(), true)
}
