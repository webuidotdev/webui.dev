import { computed, useElement, useId, watch } from '@ui/core'
import type { ExampleElement } from './schema'

/** The behavior: runs once per mount, in an effect scope the element owns (docs/plan.md §3.4). */
export default function behavior() {
  // Behavior only. The element class owns the host, its attributes and its shadow root; this
  // component is mounted into the shadow root when the element activates. It never renders
  // visual markup, never writes `class` or `style` on author nodes and never uses Vue `emit`:
  // events go through `dispatch`, host states through `state`.

  const { props, state, dispatch, onCommand, slotted } = useElement<typeof ExampleElement>()

  const children = slotted()
  const trigger = computed(() => children.value.find((node) => node instanceof HTMLButtonElement))
  const panel = computed(() =>
    children.value.filter((node) => node instanceof HTMLElement).find((node) => node.matches('[data-part=panel]')),
  )
  const panelId = useId()

  // Fill in the ids and ARIA the author left out.
  watch([trigger, panel], ([button, content]) => {
    if (!button || !content) return // the schema anatomy warns about missing parts in development
    content.id ||= panelId
    button.setAttribute('aria-controls', content.id)
  }, { immediate: true })

  // One source of truth: `open`, whether an attribute, a property or an interaction changed it.
  watch([() => props.open, trigger, panel], ([open, button, content]) => {
    state('open', open)
    button?.setAttribute('aria-expanded', String(open))
    if (content) content.hidden = !open
  }, { immediate: true })

  // `toggle` follows every change, like <details>.
  watch(() => props.open, (open) => {
    const [oldState, newState] = open ? ['closed', 'open'] : ['open', 'closed']
    dispatch('toggle', { event: new ToggleEvent('toggle', { oldState, newState }) })
  })

  // Interactions ask first: `beforetoggle` can cancel opening.
  function request(open: boolean) {
    if (props.open === open) return
    const [oldState, newState] = open ? ['closed', 'open'] : ['open', 'closed']
    const event = new ToggleEvent('beforetoggle', { cancelable: open, oldState, newState })
    if (dispatch('beforetoggle', { event })) props.open = open
  }

  watch(trigger, (button, _, onCleanup) => {
    if (!button) return
    const onClick = () => request(!props.open)
    button.addEventListener('click', onClick)
    onCleanup(() => button.removeEventListener('click', onClick))
  }, { immediate: true })

  // <button commandfor="id" command="--toggle"> from anywhere in the document.
  onCommand('--toggle', (event) => {
    request(!props.open)
    event.source?.setAttribute('aria-expanded', String(props.open))
  })
}
