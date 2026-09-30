// Browser-mode tests (Vitest + Playwright: Chromium, Firefox, WebKit, plus the polyfill project).
// Tests never import skins: behavior and accessibility must work without CSS.
//
// - The native path runs where the engine supports appearance: base-select (Chromium, WebKit).
//   A test that needs the customizable picker applies `appearance: base-select` itself.
// - The fallback path runs in Firefox, and everywhere once `forceFallback()` hides the engine's
//   support: the element reads it when it mounts.
import { afterEach, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest'
import { userEvent } from 'vitest/browser'
import axe from 'axe-core'
import { expectNoA11yViolations } from '@ui/test/axe'
import { fixture, render } from '@ui/test/fixture'
import { drag } from '@ui/test/gestures'
import type { SelectPicker } from './schema'

type Picker = InstanceType<typeof SelectPicker>

const supportsBaseSelect = CSS.supports('appearance', 'base-select')
const wait = (ms = 0) => new Promise((resolve) => setTimeout(resolve, ms))

const countries = (attributes = '', extra = '') => `
  <form>
    <label for="country">Country</label>
    <select-picker id="picker" ${attributes}>
      <select id="country" name="country">
        <button><selectedcontent></selectedcontent></button>
        <option value="" disabled selected>Choose a country</option>
        <option value="ua"><span data-part="icon" aria-hidden="true">UA</span> Ukraine</option>
        <option value="fr">France</option>
        <option value="de">Germany</option>
        <optgroup label="Asia">
          <legend>Asia</legend>
          <option value="jp">Japan</option>
          <option value="kr" disabled>Korea</option>
          <option value="vn">Vietnam</option>
        </optgroup>
      </select>
      ${extra}
    </select-picker>
    <input id="notes" aria-label="Notes">
    <button type="button" id="after">After</button>
  </form>
`

/** Renders a picker and reaches into its shadow parts. */
function setup(html = countries()) {
  const rendered = render(html)
  const picker = rendered.query<Picker>('select-picker')
  const select = rendered.query<HTMLSelectElement>('select')
  const shadow = picker.shadowRoot!
  const trigger = shadow.querySelector<HTMLButtonElement>('[part~="trigger"]')!
  const listbox = shadow.querySelector<HTMLElement>('[part~="listbox"]')!
  const events: string[] = []
  for (const type of ['input', 'change']) select.addEventListener(type, () => events.push(`${type}:${select.value}`))
  const options = () => [...listbox.querySelectorAll<HTMLElement>('[role="option"]')]
  const option = (text: string) => options().find((node) => node.textContent?.trim().endsWith(text))!
  const highlighted = () => shadow.querySelector('[part~="highlighted"]')?.textContent?.trim() ?? null
  const shown = () => shadow.querySelector('[data-value-text]')?.textContent ?? ''
  const isOpen = () => listbox.matches(':popover-open')
  return { ...rendered, picker, select, shadow, trigger, listbox, events, options, option, highlighted, shown, isOpen }
}

/** Hides the engine's customizable select from the element, so it mounts the fallback picker. */
function forceFallback() {
  const supports = CSS.supports.bind(CSS) as (...args: string[]) => boolean
  vi.spyOn(CSS, 'supports').mockImplementation(((...args: string[]) => !args.join(' ').includes('base-select') && supports(...args)) as never)
}

async function fallbackReady(picker: Element) {
  await expect.poll(() => picker.matches(':state(fallback)')).toBe(true)
}

/** The accessible name, computed by axe (it follows ARIA element reflection; the locator engine doesn't). */
function accessibleName(node: Element) {
  axe.setup(document)
  try {
    return axe.commons.text.accessibleText(node)
  } finally {
    axe.teardown()
  }
}

/** Dispatches a command the way an invoker would, from script. */
function command(target: Element, name: string) {
  const Command = (globalThis as { CommandEvent?: typeof CommandEvent }).CommandEvent
  const event = Command ? new Command('command', { command: name, cancelable: true }) : Object.assign(new Event('command', { cancelable: true }), { command: name, source: null })
  target.dispatchEvent(event)
}

/** Applies the customizable select, as the skin does on fine pointers. */
function useBaseSelect() {
  const sheet = new CSSStyleSheet()
  sheet.replaceSync('select-picker > select, select-picker > select::picker(select) { appearance: base-select; }')
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet]
  return () => {
    document.adoptedStyleSheets = document.adoptedStyleSheets.filter((entry) => entry !== sheet)
  }
}

/** Answers pointer media queries as a touch screen would. */
function useCoarsePointer() {
  const matchMedia = window.matchMedia.bind(window)
  vi.spyOn(window, 'matchMedia').mockImplementation((query: string) => {
    if (!/pointer/.test(query)) return matchMedia(query)
    const matches = /pointer:\s*coarse/.test(query)
    return {
      matches,
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    } as MediaQueryList
  })
}

// Runs first: the element is still undefined here, so this checks the upgrade path.
describe('before definition', () => {
  test('keeps properties set before upgrade', async () => {
    const element = fixture(`<select-picker><select aria-label="Size"><option>S</option></select></select-picker>`)
    Object.assign(element, { nativeOnTouch: false, loading: true, placement: 'block-start' })

    await import('./define')

    const picker = element as Picker
    expect(customElements.get('select-picker')).toBeDefined()
    expect(picker.nativeOnTouch).toBe(false)
    expect(picker.loading).toBe(true)
    expect(picker.placement).toBe('block-start')
    await expect.element(element).toHaveAttribute('native-on-touch', 'false')
    await expect.element(element).toHaveAttribute('loading')
  })
})

describe('select-picker', () => {
  beforeAll(async () => {
    await import('./define')
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe('api', () => {
    test('reflects attributes and properties', async () => {
      const picker = fixture<Picker>(`<select-picker><select aria-label="Size"><option>S</option></select></select-picker>`)
      expect(picker.nativeOnTouch).toBe(true)
      expect(picker.loading).toBe(false)
      expect(picker.placement).toBe('block-end span-inline-end')

      picker.loading = true
      await expect.element(picker).toHaveAttribute('loading')
      picker.removeAttribute('loading')
      expect(picker.loading).toBe(false)

      picker.setAttribute('native-on-touch', 'false')
      expect(picker.nativeOnTouch).toBe(false)
      picker.nativeOnTouch = true
      expect(picker.hasAttribute('native-on-touch')).toBe(false)

      picker.setAttribute('placement', 'block-start span-inline-start')
      expect(picker.placement).toBe('block-start span-inline-start')
      picker.removeAttribute('placement')
      expect(picker.placement).toBe('block-end span-inline-end')
    })

    test('loading: :state(loading) and a busy select, leaving an author aria-busy alone', async () => {
      const { picker, select } = setup(countries('loading'))
      await expect.poll(() => picker.matches(':state(loading)')).toBe(true)
      expect(select.getAttribute('aria-busy')).toBe('true')

      picker.loading = false
      await expect.poll(() => picker.matches(':state(loading)')).toBe(false)
      expect(select.hasAttribute('aria-busy')).toBe(false)

      select.setAttribute('aria-busy', 'false')
      picker.loading = true
      await expect.poll(() => picker.matches(':state(loading)')).toBe(true)
      picker.loading = false
      await expect.poll(() => picker.matches(':state(loading)')).toBe(false)
      expect(select.getAttribute('aria-busy')).toBe('false')
    })

    test(':state(empty) holds until there is something to choose', async () => {
      const { picker, select } = setup(`
        <select-picker><select aria-label="City"><option value="" disabled selected>No cities yet</option></select></select-picker>
      `)
      await expect.poll(() => picker.matches(':state(empty)')).toBe(true)

      const option = document.createElement('option')
      option.value = 'kyiv'
      option.textContent = 'Kyiv'
      select.append(option)
      await expect.poll(() => picker.matches(':state(empty)')).toBe(false)

      option.remove()
      await expect.poll(() => picker.matches(':state(empty)')).toBe(true)
    })

    test('multiple selects and list boxes stay native', async () => {
      vi.spyOn(console, 'warn').mockImplementation(() => {})
      const { picker, trigger } = setup(`
        <select-picker><select aria-label="Sizes" multiple><option>S</option><option>M</option></select></select-picker>
      `)
      await wait(50)
      expect(picker.matches(':state(native)')).toBe(false)
      expect(picker.matches(':state(fallback)')).toBe(false)
      expect(getComputedStyle(trigger).display).toBe('none')
    })
  })

  describe.runIf(supportsBaseSelect)('native path', () => {
    test('uses the customizable select and leaves it as it is', async () => {
      const { picker, select, trigger } = setup()
      await expect.poll(() => picker.matches(':state(native)')).toBe(true)
      expect(picker.matches(':state(fallback)')).toBe(false)
      expect(getComputedStyle(trigger).display).toBe('none')
      expect(select.hasAttribute('tabindex')).toBe(false)
      expect(select.hasAttribute('aria-hidden')).toBe(false)
    })

    test('adds <button><selectedcontent> when it is missing or stripped', async () => {
      const { select } = setup(`
        <select-picker><select aria-label="Size"><option value="s">Small</option><option value="m" selected>Medium</option></select></select-picker>
      `)
      await expect.poll(() => select.firstElementChild?.localName).toBe('button')
      expect(select.querySelector(':scope > button > selectedcontent')?.textContent).toBe('Medium')

      // A framework hydrating the server's markup drops the button again.
      select.querySelector(':scope > button')!.remove()
      await expect.poll(() => select.querySelector(':scope > button > selectedcontent')?.textContent).toBe('Medium')
      expect(select.querySelectorAll(':scope > button')).toHaveLength(1)
    })

    test('re-syncs <selectedcontent> after the selected option changes', async () => {
      const { picker, select } = setup()
      await expect.poll(() => picker.matches(':state(native)')).toBe(true)
      select.value = 'ua'
      const content = select.querySelector('selectedcontent')!
      await expect.poll(() => content.textContent?.trim()).toBe('UA Ukraine')

      select.options[1]!.lastChild!.textContent = ' Ukraina'
      await expect.poll(() => content.textContent?.trim()).toBe('UA Ukraina')

      select.options[1]!.querySelector('[data-part="icon"]')!.textContent = '🇺🇦'
      await expect.poll(() => content.textContent?.trim()).toBe('🇺🇦 Ukraina')
    })

    test('the value changes with the keyboard: one input and one change', async () => {
      const restore = useBaseSelect()
      try {
        const { picker, select, events } = setup()
        await expect.poll(() => picker.matches(':state(native)')).toBe(true)
        select.focus()
        await userEvent.keyboard('{ArrowDown}')
        await expect.poll(() => picker.matches(':state(open)')).toBe(true)
        // Keyboard-initiated: the skin skips the animation.
        expect(picker.matches(':state(instant)')).toBe(true)
        await userEvent.keyboard('{ArrowDown}')
        await userEvent.keyboard('{Enter}')
        await expect.poll(() => picker.matches(':state(open)')).toBe(false)
        expect(select.value).not.toBe('')
        expect(events).toEqual([`input:${select.value}`, `change:${select.value}`])
      } finally {
        restore()
      }
    })

    test('a pointer opens with animation, and --close closes the picker', async () => {
      const restore = useBaseSelect()
      try {
        const { picker, select } = setup()
        await expect.poll(() => picker.matches(':state(native)')).toBe(true)
        await userEvent.click(select)
        await expect.poll(() => picker.matches(':state(open)')).toBe(true)
        expect(picker.matches(':state(instant)')).toBe(false)

        command(picker, '--close')
        expect(select.matches(':open')).toBe(false)
        expect(picker.matches(':state(open)')).toBe(false)
        expect(document.activeElement).toBe(select)
      } finally {
        restore()
      }
    })

    test('--open opens the picker where showPicker() exists, and focuses the select elsewhere', async () => {
      const restore = useBaseSelect()
      try {
        const { picker, select } = setup(countries('', '') + '<button type="button" commandfor="picker" command="--open">Pick</button>')
        await expect.poll(() => picker.matches(':state(native)')).toBe(true)
        await userEvent.click(document.querySelector<HTMLElement>('[command="--open"]')!)
        if ('showPicker' in HTMLSelectElement.prototype) {
          await expect.poll(() => select.matches(':open')).toBe(true)
          await userEvent.keyboard('{Escape}')
        } else {
          await expect.poll(() => document.activeElement).toBe(select)
        }
      } finally {
        restore()
      }
    })

    test('<selectedcontent> shows a parsed, disabled placeholder', async () => {
      const restore = useBaseSelect()
      try {
        const { picker, select } = setup()
        await expect.poll(() => picker.matches(':state(native)')).toBe(true)
        await expect.poll(() => select.querySelector('selectedcontent')?.textContent?.trim()).toBe('Choose a country')
      } finally {
        restore()
      }
    })

    test('a press elsewhere after a keyboard opening dismisses with animation', async () => {
      const restore = useBaseSelect()
      try {
        const { picker, select } = setup()
        await expect.poll(() => picker.matches(':state(native)')).toBe(true)
        select.focus()
        await userEvent.keyboard('{ArrowDown}')
        await expect.poll(() => picker.matches(':state(open)')).toBe(true)
        expect(picker.matches(':state(instant)')).toBe(true)
        document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true }))
        expect(picker.matches(':state(instant)')).toBe(false)
        await userEvent.keyboard('{Escape}')
      } finally {
        restore()
      }
    })

    test('--clear selects the placeholder: one input and one change', async () => {
      const { picker, select, events } = setup(countries('', '') + '<button type="button" commandfor="picker" command="--clear">Clear</button>')
      await expect.poll(() => picker.matches(':state(native)')).toBe(true)
      select.value = 'fr'
      await userEvent.click(document.querySelector<HTMLElement>('[command="--clear"]')!)
      expect(select.value).toBe('')
      expect(select.selectedIndex).toBe(0)
      expect(events).toEqual(['input:', 'change:'])

      await userEvent.click(document.querySelector<HTMLElement>('[command="--clear"]')!)
      expect(events).toHaveLength(2)
    })

    test('has no accessibility violations', async () => {
      const restore = useBaseSelect()
      try {
        const { container, picker } = setup()
        await expect.poll(() => picker.matches(':state(native)')).toBe(true)
        await expectNoA11yViolations(container)
      } finally {
        restore()
      }
    })
  })

  describe('fallback path', () => {
    beforeEach(() => {
      forceFallback()
    })

    test('renders a combobox and keeps the select as the hidden form control', async () => {
      const { picker, select, trigger, shown } = setup()
      await fallbackReady(picker)
      expect(picker.matches(':state(native)')).toBe(false)
      await expect.element(trigger).toBeVisible()
      await expect.element(trigger).toHaveRole('combobox')
      expect(trigger.getAttribute('aria-expanded')).toBe('false')
      expect(trigger.getAttribute('aria-haspopup')).toBe('listbox')
      expect(shown()).toBe('Choose a country')

      // Out of the tab order and the accessibility tree, still in the form, not display: none.
      expect(select.getAttribute('tabindex')).toBe('-1')
      expect(select.getAttribute('aria-hidden')).toBe('true')
      const style = getComputedStyle(select)
      expect(style.display).not.toBe('none')
      expect(style.position).toBe('absolute')
      expect(style.pointerEvents).toBe('none')
    })

    test('the label names the trigger and the listbox', async () => {
      const { picker, trigger, listbox } = setup()
      await fallbackReady(picker)
      const label = document.querySelector('label')!
      expect(trigger.ariaLabelledByElements).toEqual([label])
      expect(accessibleName(trigger)).toBe('Country')
      await userEvent.click(trigger)
      expect(listbox.ariaLabelledByElements).toEqual([label])
      expect(accessibleName(listbox)).toBe('Country')
    })

    test('aria-label and aria-labelledby on the select name the trigger too', async () => {
      const { picker, trigger, select } = setup(`
        <p id="shipping">Shipping speed</p>
        <select-picker><select aria-labelledby="shipping"><option>Standard</option><option>Express</option></select></select-picker>
      `)
      await fallbackReady(picker)
      expect(accessibleName(trigger)).toBe('Shipping speed')

      select.removeAttribute('aria-labelledby')
      select.setAttribute('aria-label', 'Speed')
      await expect.poll(() => accessibleName(trigger)).toBe('Speed')
    })

    test('opens on click, lists the options, and a click chooses: one input and one change', async () => {
      const { picker, select, trigger, events, options, option, highlighted, shown, isOpen, shadow } = setup()
      await fallbackReady(picker)
      const bubbled: Event[] = []
      picker.addEventListener('change', (event) => bubbled.push(event))

      await userEvent.click(trigger)
      expect(isOpen()).toBe(true)
      expect(picker.matches(':state(open)')).toBe(true)
      expect(picker.matches(':state(instant)')).toBe(false)
      expect(trigger.getAttribute('aria-expanded')).toBe('true')
      expect(options()).toHaveLength(7)
      expect(shadow.querySelectorAll('[role="group"]')).toHaveLength(1)
      expect(accessibleName(shadow.querySelector('[role="group"]')!)).toBe('Asia')
      // Nothing chosen yet (the placeholder is disabled): the first enabled option is active.
      expect(highlighted()).toBe('UA Ukraine')
      expect(trigger.getAttribute('aria-activedescendant')).toBe(option('Ukraine').id)
      expect(option('Choose a country').getAttribute('aria-selected')).toBe('true')
      expect(option('Korea').getAttribute('aria-disabled')).toBe('true')

      await userEvent.click(option('France'))
      expect(select.value).toBe('fr')
      expect(events).toEqual(['input:fr', 'change:fr'])
      expect(bubbled).toHaveLength(1)
      expect(bubbled[0]!.target).toBe(select)
      expect(bubbled[0]).not.toBeInstanceOf(CustomEvent)
      expect(isOpen()).toBe(false)
      expect(picker.matches(':state(open)')).toBe(false)
      expect(trigger.getAttribute('aria-expanded')).toBe('false')
      expect(trigger.hasAttribute('aria-activedescendant')).toBe(false)
      expect(shown()).toBe('France')
      expect(shadow.activeElement).toBe(trigger)

      // Choosing the chosen option again changes nothing.
      await userEvent.click(trigger)
      expect(option('France').getAttribute('part')).toContain('selected')
      await userEvent.click(option('France'))
      expect(events).toHaveLength(2)
    })

    test('a click on the trigger closes it again, and disabled options do nothing', async () => {
      const { picker, trigger, option, events, isOpen } = setup()
      await fallbackReady(picker)
      await userEvent.click(trigger)
      // aria-disabled: the locator engine won't click it unless forced.
      await userEvent.click(option('Korea'), { force: true })
      expect(isOpen()).toBe(true)
      expect(events).toEqual([])

      await userEvent.click(trigger)
      expect(isOpen()).toBe(false)
      await userEvent.click(trigger)
      expect(isOpen()).toBe(true)
      await userEvent.click(document.querySelector('#after')!)
      expect(isOpen()).toBe(false)
      expect(events).toEqual([])
    })

    test('keyboard: arrows open without choosing, move past disabled options and stop at the ends', async () => {
      const { picker, trigger, events, highlighted, isOpen, shadow } = setup()
      await fallbackReady(picker)
      trigger.focus()

      await userEvent.keyboard('{ArrowDown}')
      expect(isOpen()).toBe(true)
      expect(picker.matches(':state(instant)')).toBe(true)
      expect(highlighted()).toBe('UA Ukraine')
      await userEvent.keyboard('{ArrowDown}')
      expect(highlighted()).toBe('France')
      await userEvent.keyboard('{End}')
      expect(highlighted()).toBe('Vietnam')
      await userEvent.keyboard('{ArrowUp}')
      expect(highlighted()).toBe('Japan')
      await userEvent.keyboard('{ArrowDown}{ArrowDown}')
      expect(highlighted()).toBe('Vietnam')
      await userEvent.keyboard('{Home}')
      expect(highlighted()).toBe('UA Ukraine')
      await userEvent.keyboard('{ArrowUp}')
      expect(highlighted()).toBe('UA Ukraine')
      await userEvent.keyboard('{PageDown}')
      expect(highlighted()).toBe('Vietnam')
      await userEvent.keyboard('{PageUp}')
      expect(highlighted()).toBe('UA Ukraine')

      await userEvent.keyboard('{Escape}')
      expect(isOpen()).toBe(false)
      expect(events).toEqual([])
      expect(shadow.activeElement).toBe(trigger)
    })

    test('keyboard: Enter, Space and Alt+ArrowUp choose; Tab chooses and moves on', async () => {
      const { picker, select, trigger, events, isOpen, shown } = setup()
      await fallbackReady(picker)
      trigger.focus()

      await userEvent.keyboard('{Enter}')
      expect(isOpen()).toBe(true)
      await userEvent.keyboard('{ArrowDown}{Enter}')
      expect(select.value).toBe('fr')
      expect(isOpen()).toBe(false)
      expect(shown()).toBe('France')

      await userEvent.keyboard(' ')
      expect(isOpen()).toBe(true)
      await userEvent.keyboard('{ArrowDown} ')
      expect(select.value).toBe('de')

      await userEvent.keyboard('{ArrowDown}')
      await userEvent.keyboard('{ArrowUp}{Alt>}{ArrowUp}{/Alt}')
      expect(select.value).toBe('fr')
      expect(isOpen()).toBe(false)

      await userEvent.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}')
      await userEvent.keyboard('{Tab}')
      expect(select.value).toBe('jp')
      expect(isOpen()).toBe(false)
      // An input: Safari's Tab skips buttons unless the user turned that on.
      expect(document.activeElement).toBe(document.querySelector('#notes'))

      expect(events).toEqual(['input:fr', 'change:fr', 'input:de', 'change:de', 'input:fr', 'change:fr', 'input:jp', 'change:jp'])
    })

    test('keyboard: Tab right after opening leaves the value alone', async () => {
      const { picker, select, trigger, events, isOpen } = setup()
      await fallbackReady(picker)
      trigger.focus()
      await userEvent.keyboard('{ArrowDown}')
      expect(isOpen()).toBe(true)
      await userEvent.keyboard('{Tab}')
      expect(isOpen()).toBe(false)
      expect(select.value).toBe('')
      expect(events).toEqual([])
      expect(document.activeElement).toBe(document.querySelector('#notes'))
    })

    test('focus leaving to nothing closes the listbox', async () => {
      const { picker, trigger, isOpen } = setup()
      await fallbackReady(picker)
      await userEvent.click(trigger)
      expect(isOpen()).toBe(true)
      trigger.blur()
      expect(isOpen()).toBe(false)
    })

    test('keyboard: Home and End open on the first and last option', async () => {
      const { picker, trigger, highlighted, isOpen } = setup()
      await fallbackReady(picker)
      trigger.focus()
      await userEvent.keyboard('{End}')
      expect(isOpen()).toBe(true)
      expect(highlighted()).toBe('Vietnam')
      await userEvent.keyboard('{Escape}{Home}')
      expect(highlighted()).toBe('UA Ukraine')
    })

    test('typeahead: typing opens on the first match and repeats cycle through matches', async () => {
      const { picker, select, trigger, highlighted, isOpen } = setup(`
        <select-picker><select aria-label="Fruit">
          <option value="">Pick a fruit</option>
          <option>Apple</option><option>Banana</option><option>Apricot</option><option disabled>Acerola</option><option>Avocado</option><option>Blueberry</option>
        </select></select-picker>
      `)
      await fallbackReady(picker)
      trigger.focus()
      await userEvent.keyboard('b')
      expect(isOpen()).toBe(true)
      expect(highlighted()).toBe('Banana')
      await wait(600)
      await userEvent.keyboard('a')
      expect(highlighted()).toBe('Apricot')
      await userEvent.keyboard('a')
      expect(highlighted()).toBe('Avocado')
      await userEvent.keyboard('a')
      expect(highlighted()).toBe('Apple')
      await wait(600)
      await userEvent.keyboard('blu')
      expect(highlighted()).toBe('Blueberry')
      await userEvent.keyboard('{Enter}')
      expect(select.value).toBe('Blueberry')
    })

    test('press, drag and release chooses the option under the pointer', async () => {
      const { picker, select, trigger, option, events, isOpen } = setup()
      await fallbackReady(picker)
      // Measure where the options land, then press on the trigger and release over France.
      trigger.focus()
      await userEvent.keyboard('{ArrowDown}')
      const from = trigger.getBoundingClientRect()
      const to = option('France').getBoundingClientRect()
      await userEvent.keyboard('{Escape}')
      await drag(trigger, {
        at: { x: from.width / 2, y: from.height / 2 },
        dx: to.left + to.width / 2 - (from.left + from.width / 2),
        dy: to.top + to.height / 2 - (from.top + from.height / 2),
        steps: 6,
        duration: 60,
      })
      await expect.poll(() => select.value).toBe('fr')
      expect(isOpen()).toBe(false)
      expect(events).toEqual(['input:fr', 'change:fr'])
    })

    test('the form submits the chosen value and validates like a select', async () => {
      const { picker, select, trigger, query, shadow } = setup()
      await fallbackReady(picker)
      const form = query<HTMLFormElement>('form')
      let submitted: FormData | undefined
      form.addEventListener('submit', (event) => {
        event.preventDefault()
        submitted = new FormData(form)
      })

      select.required = true
      await expect.poll(() => trigger.getAttribute('aria-required')).toBe('true')
      form.requestSubmit()
      expect(submitted).toBeUndefined()
      // The browser focused the invalid select: the trigger takes the focus and the invalid state.
      await expect.poll(() => shadow.activeElement).toBe(trigger)
      await expect.poll(() => trigger.getAttribute('aria-invalid')).toBe('true')

      await userEvent.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}{Enter}')
      expect(select.value).toBe('de')
      await expect.poll(() => trigger.hasAttribute('aria-invalid')).toBe(false)
      form.requestSubmit()
      expect(submitted?.get('country')).toBe('de')
    })

    test('a form reset shows the restored selection', async () => {
      const { picker, trigger, query, shown, option } = setup()
      await fallbackReady(picker)
      await userEvent.click(trigger)
      await userEvent.click(option('Germany'))
      expect(shown()).toBe('Germany')
      query<HTMLFormElement>('form').reset()
      await expect.poll(shown).toBe('Choose a country')
    })

    test('option mutations re-sync the trigger and the open listbox', async () => {
      const { picker, select, trigger, shown, options, highlighted, shadow } = setup()
      await fallbackReady(picker)
      select.value = 'ua'
      select.dispatchEvent(new Event('change', { bubbles: true }))
      await expect.poll(shown).toBe('Ukraine')

      select.options[1]!.lastChild!.textContent = ' Ukraina'
      await expect.poll(shown).toBe('Ukraina')
      expect(shadow.querySelector('[part~="value"]')!.textContent?.trim()).toBe('UA Ukraina')

      trigger.focus()
      await userEvent.keyboard('{ArrowDown}{ArrowDown}')
      expect(highlighted()).toBe('France')
      const option = document.createElement('option')
      option.value = 'it'
      option.textContent = 'Italy'
      select.options[2]!.after(option)
      await expect.poll(() => options()).toHaveLength(8)
      expect(highlighted()).toBe('France')
      await userEvent.keyboard('{ArrowDown}')
      expect(highlighted()).toBe('Italy')
    })

    test('picks up selections made by script', async () => {
      const { picker, select, shown } = setup()
      await fallbackReady(picker)
      select.value = 'de'
      // No event, no mutation: the next interaction anywhere syncs it.
      document.body.click()
      await expect.poll(shown).toBe('Germany')

      select.options[4]!.selected = true
      document.body.dispatchEvent(new KeyboardEvent('keyup', { bubbles: true }))
      await expect.poll(shown).toBe('Japan')

      // A timer, a fetch or a socket: no interaction at all.
      setTimeout(() => (select.value = 'fr'))
      await expect.poll(shown, { timeout: 1000 }).toBe('France')
    })

    test('loading marks the combobox busy', async () => {
      const { picker, trigger } = setup(countries('loading'))
      await fallbackReady(picker)
      expect(trigger.getAttribute('aria-busy')).toBe('true')
      picker.loading = false
      await expect.poll(() => trigger.hasAttribute('aria-busy')).toBe(false)
    })

    test('mirrors disabled (also from a fieldset), invalid and the description', async () => {
      const { picker, select, trigger, isOpen } = setup(`
        <fieldset>
          <label for="size">Size</label>
          <p id="size-hint">Sizes run small.</p>
          <select-picker><select id="size" aria-describedby="size-hint"><option>S</option><option>M</option></select></select-picker>
        </fieldset>
      `)
      await fallbackReady(picker)
      expect(trigger.ariaDescribedByElements).toEqual([document.querySelector('#size-hint')])

      select.disabled = true
      await expect.poll(() => trigger.disabled).toBe(true)
      await userEvent.click(trigger, { force: true })
      expect(isOpen()).toBe(false)
      select.disabled = false
      await expect.poll(() => trigger.disabled).toBe(false)

      document.querySelector('fieldset')!.disabled = true
      await expect.poll(() => trigger.disabled).toBe(true)
      document.querySelector('fieldset')!.disabled = false
      await expect.poll(() => trigger.disabled).toBe(false)

      select.setAttribute('aria-invalid', 'true')
      await expect.poll(() => trigger.getAttribute('aria-invalid')).toBe('true')
    })

    test('focus the select gets (a label click, select.focus()) moves to the trigger', async () => {
      const { picker, select, trigger, shadow } = setup()
      await fallbackReady(picker)
      await userEvent.click(document.querySelector('label')!)
      expect(shadow.activeElement).toBe(trigger)
      trigger.blur()
      select.focus()
      expect(shadow.activeElement).toBe(trigger)
    })

    test('Escape closes only the listbox inside a modal dialog', async () => {
      const { picker, trigger, isOpen, query } = setup(`
        <dialog aria-label="Address">${countries()}</dialog>
      `)
      const dialog = query<HTMLDialogElement>('dialog')
      dialog.showModal()
      await fallbackReady(picker)
      trigger.focus()
      await userEvent.keyboard('{ArrowDown}')
      expect(isOpen()).toBe(true)
      await userEvent.keyboard('{Escape}')
      expect(isOpen()).toBe(false)
      expect(dialog.open).toBe(true)
      await userEvent.keyboard('{Escape}')
      await expect.poll(() => dialog.open).toBe(false)
    })

    test('clones rich content safely, with data-part names as part names', async () => {
      const { picker, select, trigger, shadow } = setup(`
        <select-picker><select aria-label="Owner">
          <option value="ada" selected><img id="avatar" data-part="icon" alt="" src="data:," onerror="this.closest('select') || (window.clonedHandlerRan = true)"><span data-part="label">Ada</span> <span data-part="description">Engineer</span> <a href="#profile">Profile</a></option>
          <option value="alan">Alan</option>
        </select></select-picker>
      `)
      await fallbackReady(picker)
      const value = shadow.querySelector('[part~="value"]')!
      expect(value.querySelector('img')?.getAttribute('part')).toBe('value-icon')
      expect(value.querySelector('[part="value-description"]')?.textContent).toBe('Engineer')
      expect(shadow.querySelector('[data-value-text]')!.textContent).toBe('Ada Engineer Profile')

      trigger.focus()
      await userEvent.keyboard('{ArrowDown}')
      const clone = shadow.querySelector('#option-0')!
      expect(clone.querySelector('img')!.getAttribute('part')).toBe('icon')
      expect(clone.querySelector('[part="description"]')!.textContent).toBe('Engineer')
      expect(shadow.querySelector('#avatar')).toBeNull()
      expect(clone.querySelector('img')!.hasAttribute('onerror')).toBe(false)
      expect(clone.querySelector('a')!.getAttribute('tabindex')).toBe('-1')
      await wait(20)
      expect((window as { clonedHandlerRan?: boolean }).clonedHandlerRan).toBeUndefined()
      expect(select.querySelectorAll('#avatar')).toHaveLength(1)
    })

    test('an option with a label attribute and no markup shows its label', async () => {
      const { picker, shown, shadow } = setup(`
        <select-picker><select aria-label="Plan"><option label="Pro, 12 € a month" value="pro">pro</option></select></select-picker>
      `)
      await fallbackReady(picker)
      expect(shown()).toBe('Pro, 12 € a month')
      expect(shadow.querySelector('[part~="value"]')!.textContent).toBe('Pro, 12 € a month')
    })

    test('--open, --close and --clear', async () => {
      const { picker, select, trigger, events, isOpen, shadow } = setup(
        countries('', '<button type="button" commandfor="picker" command="--clear" aria-label="Clear country">×</button>') +
          '<button type="button" commandfor="picker" command="--open">Pick</button><button type="button" commandfor="picker" command="--clear">Reset</button>',
      )
      await fallbackReady(picker)
      await userEvent.click(document.querySelector<HTMLElement>('[command="--open"]')!)
      expect(isOpen()).toBe(true)
      command(picker, '--close')
      expect(isOpen()).toBe(false)

      select.value = 'fr'
      await userEvent.click(document.querySelector<HTMLElement>('button[command="--clear"]:not([aria-label])')!)
      expect(select.value).toBe('')
      expect(events).toEqual(['input:', 'change:'])
      // An invoker outside the picker keeps focus where the click left it.
      expect(shadow.activeElement).toBeNull()

      select.value = 'de'
      await userEvent.click(document.querySelector<HTMLElement>('button[aria-label="Clear country"]')!)
      expect(select.value).toBe('')
      // A clear button inside the picker hands focus back to the control.
      expect(shadow.activeElement).toBe(trigger)
    })

    test('--open from an invoker pressed with the keyboard focuses the combobox, without animation', async () => {
      const { picker, select, trigger, events, isOpen, shadow } = setup(
        countries() + '<button type="button" id="open" commandfor="picker" command="--open">Pick</button>',
      )
      await fallbackReady(picker)
      document.querySelector<HTMLElement>('#open')!.focus()
      await userEvent.keyboard('{Enter}')
      await expect.poll(isOpen).toBe(true)
      expect(shadow.activeElement).toBe(trigger)
      expect(picker.matches(':state(instant)')).toBe(true)
      await userEvent.keyboard('{ArrowDown}{Enter}')
      expect(select.value).toBe('fr')
      expect(events).toEqual(['input:fr', 'change:fr'])
    })

    test('--clear selects nothing when there is no empty option', async () => {
      const { picker, select, events } = setup(`
        <select-picker id="size-picker"><select aria-label="Size"><option>S</option><option selected>M</option></select></select-picker>
      `)
      await fallbackReady(picker)
      command(picker, '--clear')
      expect(select.selectedIndex).toBe(-1)
      expect(events).toEqual(['input:', 'change:'])
    })

    test('keeps working across moves, and restores the select while detached', async () => {
      const { container, picker, select, trigger, isOpen } = setup()
      await fallbackReady(picker)
      container.append(picker)
      expect(picker.matches(':state(fallback)')).toBe(true)

      picker.remove()
      await expect.poll(() => select.hasAttribute('aria-hidden')).toBe(false)
      expect(select.hasAttribute('tabindex')).toBe(false)

      container.append(picker)
      await fallbackReady(picker)
      expect(select.getAttribute('aria-hidden')).toBe('true')
      await userEvent.click(trigger)
      expect(isOpen()).toBe(true)
    })

    test('opens where the placement asks, on the inline start side in right-to-left', async () => {
      document.documentElement.dir = 'rtl'
      try {
        const { picker, trigger, listbox } = setup(`<div style="padding: 12rem 4rem">${countries('placement="block-start span-inline-start"')}</div>`)
        await fallbackReady(picker)
        await userEvent.click(trigger)
        const box = listbox.getBoundingClientRect()
        const anchor = trigger.getBoundingClientRect()
        expect(box.bottom).toBeCloseTo(anchor.top, 0)
        // span-inline-start grows towards the inline start, to the right in right-to-left.
        expect(Math.abs(box.left - anchor.left)).toBeLessThan(1.5)
        expect(getComputedStyle(listbox).getPropertyValue('--transform-origin')).toMatch(/bottom$/)
      } finally {
        document.documentElement.removeAttribute('dir')
      }
    })

    test('a right-to-left section of a left-to-right page opens anchored, or centered where the engine misplaces it', async () => {
      const { picker, trigger, listbox } = setup(`<div dir="rtl" style="padding: 12rem 4rem">${countries()}</div>`)
      await fallbackReady(picker)
      await userEvent.click(trigger)
      const box = listbox.getBoundingClientRect()
      const anchor = trigger.getBoundingClientRect()
      expect(box.left).toBeGreaterThanOrEqual(0)
      expect(box.right).toBeLessThanOrEqual(document.documentElement.clientWidth)
      const anchored = box.right > anchor.left && box.left < anchor.right
      if (anchored) {
        expect(box.top).toBeCloseTo(anchor.bottom, 0)
        expect(Math.abs(box.right - anchor.right)).toBeLessThan(1.5)
      }
    })

    test('has no accessibility violations, closed and open', async () => {
      const { container, picker, trigger } = setup()
      await fallbackReady(picker)
      await expectNoA11yViolations(container)
      await userEvent.click(trigger)
      await expectNoA11yViolations(container)
    })
  })

  describe('touch', () => {
    test('coarse pointers keep the native picker', async () => {
      useCoarsePointer()
      const { picker, trigger, select } = setup()
      await wait(100)
      expect(picker.matches(':state(native)')).toBe(false)
      expect(picker.matches(':state(fallback)')).toBe(false)
      expect(getComputedStyle(trigger).display).toBe('none')
      expect(select.hasAttribute('aria-hidden')).toBe(false)
    })

    test('native-on-touch="false" enhances touch screens too', async () => {
      useCoarsePointer()
      const { picker } = setup(countries('native-on-touch="false"'))
      await expect.poll(() => picker.matches(supportsBaseSelect ? ':state(native)' : ':state(fallback)')).toBe(true)
    })
  })
})
