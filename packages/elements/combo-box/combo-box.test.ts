// Browser-mode tests (Vitest + Playwright: Chromium, Firefox, WebKit, plus the polyfill project).
// Tests never import skins: behavior and accessibility must work without CSS.
// Coverage (docs/specs/combo-box.md, docs/contracts/element-api.md §9): the APG keyboard map,
// filtering modes and keywords, async search with abort, form value and reset, datalist mode,
// inline mode inside a dialog (command palette), announcements, commands, events, ARIA,
// detach/reattach, properties before upgrade and axe.
import { beforeAll, describe, expect, test, vi } from 'vitest'
import { userEvent } from 'vitest/browser'
import axe from 'axe-core'
import { expectNoA11yViolations } from '@ui/test/axe'
import { fixture, render } from '@ui/test/fixture'
import type { ComboBox } from './schema'

type Combo = InstanceType<typeof ComboBox>

const wait = (ms = 0) => new Promise((resolve) => setTimeout(resolve, ms))
const anchoring = CSS.supports('anchor-name: --a') && CSS.supports('position-area: block-end')

const cities = (attributes = '', extra = '') => `
  <form>
    <button type="button" id="before">Before</button>
    <label for="city">City</label>
    <combo-box id="combo" name="city" ${attributes}>
      <input id="city" autocomplete="off" placeholder="Start typing">
      <div data-part="listbox">
        <div role="option" data-value="kyiv">Kyiv</div>
        <div role="option" data-value="lviv" data-keywords="lemberg lwow">Lviv</div>
        <div role="option" data-value="kharkiv">Kharkiv</div>
        <div role="option" data-value="odesa" aria-disabled="true">Odesa</div>
        <div data-part="separator" role="none"></div>
        <div role="group" aria-label="Abroad">
          <div role="option" data-value="warsaw">Warsaw</div>
          <div role="option" data-value="vilnius">Vilnius</div>
        </div>
      </div>
      <p data-part="empty" hidden>No cities found</p>
      ${extra}
    </combo-box>
    <input id="notes" aria-label="Notes">
    <button type="button" id="after">After</button>
  </form>
`

function setup(html = cities()) {
  const rendered = render(html)
  // Enter in a field submits its form: keep the test page where it is.
  rendered.container.addEventListener('submit', (event) => event.preventDefault())
  const combo = rendered.query<Combo>('combo-box')
  const input = rendered.query<HTMLInputElement>('combo-box input')
  // explicit: datalist fixtures have no listbox
  const listbox = rendered.container.querySelector<HTMLElement>('[data-part~="listbox"]') ?? document.createElement('div')
  const events: string[] = []
  combo.addEventListener('change', (event) => events.push(`change:${(event.target as Combo).value}`))
  combo.addEventListener('select', (event) => events.push(`select:${(event as CustomEvent).detail?.value}`))
  const options = () => [...listbox.querySelectorAll<HTMLElement>('[role="option"]')]
  const option = (text: string) => options().find((node) => node.textContent?.trim() === text)!
  const visible = () => options().filter((node) => !node.hidden).map((node) => node.textContent?.trim())
  const highlighted = () => listbox.querySelector('[data-highlighted]')?.textContent?.trim() ?? null
  const isOpen = () => combo.matches(':state(open)')
  const focus = async () => {
    input.focus()
    await expect.poll(() => document.activeElement).toBe(input)
  }
  return { ...rendered, combo, input, listbox, events, options, option, visible, highlighted, isOpen, focus }
}

/** Mounted: the component (a lazy chunk) has wired the input. */
async function ready(input: HTMLInputElement) {
  await expect.poll(() => input.getAttribute('aria-expanded')).toBeTruthy()
  await wait()
}

/** The accessible name, computed by axe (it follows ARIA element reflection). */
function accessibleName(node: Element) {
  axe.setup(document)
  try {
    return axe.commons.text.accessibleText(node)
  } finally {
    axe.teardown()
  }
}

/** Dispatches a command the way an invoker would, from script. */
function command(target: Element, name: string, source: Element | null = null) {
  const Command = (globalThis as { CommandEvent?: typeof CommandEvent }).CommandEvent
  const event = Command
    ? new Command('command', { command: name, cancelable: true, source: source ?? undefined })
    : Object.assign(new Event('command', { cancelable: true }), { command: name, source })
  target.dispatchEvent(event)
}

/** Types as a person would: one input event per character. */
async function type(text: string) {
  await userEvent.keyboard(text)
}

function liveText() {
  return document.querySelector('[role="status"][aria-live="polite"]')?.textContent ?? ''
}

// Runs first: the element is still undefined here, so this checks the upgrade path.
describe('before definition', () => {
  test('keeps properties set before upgrade', async () => {
    const element = fixture(`
      <combo-box>
        <input aria-label="Fruit" autocomplete="off">
        <div data-part="listbox"><div role="option" data-value="a">Apple</div></div>
      </combo-box>`)
    Object.assign(element, { value: 'a', filter: 'startswith', inline: true, loading: true })

    await import('./define')

    const combo = element as Combo
    expect(customElements.get('combo-box')).toBeDefined()
    expect(combo.value).toBe('a')
    expect(combo.filter).toBe('startswith')
    expect(combo.inline).toBe(true)
    await expect.element(element).toHaveAttribute('inline')
    await expect.element(element).toHaveAttribute('loading')
    await expect.poll(() => element.querySelector('input')?.value).toBe('Apple')
  })
})

describe('combo-box', () => {
  beforeAll(async () => {
    await import('./define')
  })

  describe('attributes and ARIA', () => {
    test('reflects boolean props and reads attributes', async () => {
      const { combo } = setup(cities('filter="fuzzy" strict="false" placement="block-start"'))
      expect(combo.filter).toBe('fuzzy')
      expect(combo.strict).toBe(false)
      expect(combo.placement).toBe('block-start')
      combo.inline = true
      await expect.element(combo).toHaveAttribute('inline')
      combo.removeAttribute('inline')
      expect(combo.inline).toBe(false)
      combo.free = true
      await expect.element(combo).toHaveAttribute('free')
      expect(combo.type).toBe('combo-box')
    })

    test('wires the APG combobox roles, states and names', async () => {
      const { input, listbox, combo } = setup()
      await ready(input)
      expect(input.getAttribute('role')).toBe('combobox')
      expect(input.getAttribute('aria-autocomplete')).toBe('list')
      expect(input.getAttribute('aria-expanded')).toBe('false')
      expect(listbox.getAttribute('role')).toBe('listbox')
      expect(listbox.id).toBeTruthy()
      expect(input.getAttribute('aria-controls')).toBe(listbox.id)
      expect(combo.matches(':state(open)')).toBe(false)
      if (anchoring) expect(listbox.getAttribute('popover')).toBe('manual')
      // The list has the field's label, through element reflection.
      expect(listbox.ariaLabelledByElements).toEqual([document.querySelector('label[for="city"]')])
      input.focus()
      await userEvent.keyboard('{ArrowDown}')
      await expect.poll(() => combo.matches(':state(open)')).toBe(true)
      expect(accessibleName(listbox)).toBe('City')
    })

    test('keeps an aria-autocomplete, role and name the author wrote', async () => {
      const { input, listbox } = setup(`
        <combo-box>
          <input aria-label="Search" aria-autocomplete="both" autocomplete="off">
          <div data-part="listbox" aria-label="Suggestions"><div role="option">One</div></div>
        </combo-box>`)
      await ready(input)
      expect(input.getAttribute('aria-autocomplete')).toBe('both')
      expect(listbox.getAttribute('aria-label')).toBe('Suggestions')
    })
  })

  describe('keyboard', () => {
    test('ArrowDown opens and highlights the first option; arrows move and skip disabled options', async () => {
      const { input, focus, highlighted, isOpen, listbox } = setup()
      await ready(input)
      await focus()

      await userEvent.keyboard('{ArrowDown}')
      await expect.poll(isOpen).toBe(true)
      expect(input.getAttribute('aria-expanded')).toBe('true')
      expect(highlighted()).toBe('Kyiv')
      expect(input.getAttribute('aria-activedescendant')).toBe(listbox.querySelector('[data-highlighted]')!.id)
      if (anchoring) expect(listbox.matches(':popover-open')).toBe(true)

      await userEvent.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}')
      // Odesa is disabled: skipped.
      expect(highlighted()).toBe('Warsaw')
      await userEvent.keyboard('{ArrowUp}')
      expect(highlighted()).toBe('Kharkiv')
    })

    test('ArrowUp opens at the last option; arrows wrap', async () => {
      const { input, focus, highlighted } = setup()
      await ready(input)
      await focus()
      await userEvent.keyboard('{ArrowUp}')
      await expect.poll(highlighted).toBe('Vilnius')
      await userEvent.keyboard('{ArrowDown}')
      expect(highlighted()).toBe('Kyiv')
    })

    test('Alt+ArrowDown opens without highlighting; Alt+ArrowUp closes', async () => {
      const { input, focus, highlighted, isOpen } = setup()
      await ready(input)
      await focus()
      await userEvent.keyboard('{Alt>}{ArrowDown}{/Alt}')
      await expect.poll(isOpen).toBe(true)
      expect(highlighted()).toBe(null)
      expect(input.hasAttribute('aria-activedescendant')).toBe(false)
      await userEvent.keyboard('{Alt>}{ArrowUp}{/Alt}')
      await expect.poll(isOpen).toBe(false)
    })

    test('Enter chooses the highlighted option: select, then change, once', async () => {
      const { input, focus, events, combo, isOpen, option } = setup()
      await ready(input)
      await focus()
      await userEvent.keyboard('{ArrowDown}{ArrowDown}{Enter}')
      expect(combo.value).toBe('lviv')
      expect(input.value).toBe('Lviv')
      expect(events).toEqual(['select:lviv', 'change:lviv'])
      await expect.poll(isOpen).toBe(false)
      expect(option('Lviv').getAttribute('aria-selected')).toBe('true')
      expect(combo.matches(':state(has-value)')).toBe(true)

      // Choosing it again changes nothing.
      await userEvent.keyboard('{ArrowDown}{Enter}')
      expect(events).toEqual(['select:lviv', 'change:lviv', 'select:lviv'])
    })

    test('Escape closes, a second Escape clears', async () => {
      const { input, focus, combo, isOpen, events } = setup()
      await ready(input)
      await focus()
      await userEvent.keyboard('{ArrowDown}{Enter}')
      expect(combo.value).toBe('kyiv')
      await userEvent.keyboard('{ArrowDown}')
      await expect.poll(isOpen).toBe(true)

      await userEvent.keyboard('{Escape}')
      await expect.poll(isOpen).toBe(false)
      expect(input.value).toBe('Kyiv')

      await userEvent.keyboard('{Escape}')
      expect(input.value).toBe('')
      expect(combo.value).toBe('')
      expect(events.at(-1)).toBe('change:')
    })

    test('Home and End move in the list once the arrows are in it; otherwise they move the caret', async () => {
      const { input, focus, highlighted } = setup()
      await ready(input)
      await focus()
      await type('k')
      expect(highlighted()).toBe('Kyiv')
      await userEvent.keyboard('{End}')
      expect(highlighted()).toBe('Kyiv')
      await userEvent.keyboard('{ArrowDown}{End}')
      expect(highlighted()).toBe('Kharkiv')
      await userEvent.keyboard('{Home}')
      expect(highlighted()).toBe('Kyiv')
    })

    test('Tab chooses what the arrows reached, then focus moves on', async () => {
      const { input, focus, combo, events } = setup()
      await ready(input)
      await focus()
      await userEvent.keyboard('{ArrowDown}{ArrowDown}')
      await userEvent.keyboard('{Tab}')
      expect(combo.value).toBe('lviv')
      expect(events).toEqual(['select:lviv', 'change:lviv'])
      // WebKit tabs to text fields only (the macOS default), so the next stop is a field.
      await expect.poll(() => document.activeElement?.id).toBe('notes')
    })

    test('keyboard-initiated opening is instant; a click on the field animates', async () => {
      const { input, focus, combo, isOpen } = setup()
      await ready(input)
      await focus()
      await userEvent.keyboard('{ArrowDown}')
      await expect.poll(isOpen).toBe(true)
      expect(combo.matches(':state(instant)')).toBe(true)
      await userEvent.keyboard('{Escape}')
      await userEvent.click(input)
      await expect.poll(isOpen).toBe(true)
      expect(combo.matches(':state(instant)')).toBe(false)
    })
  })

  describe('filtering', () => {
    test('typing opens the popup, filters (contains), hides empty groups and separators, highlights the best match', async () => {
      const { input, focus, visible, highlighted, isOpen, listbox } = setup()
      await ready(input)
      await focus()
      await type('kiv')
      await expect.poll(isOpen).toBe(true)
      expect(visible()).toEqual(['Kharkiv'])
      expect(highlighted()).toBe('Kharkiv')
      expect(listbox.querySelector<HTMLElement>('[role="group"]')!.hidden).toBe(true)
      expect(listbox.querySelector<HTMLElement>('[data-part="separator"]')!.hidden).toBe(true)

      await userEvent.keyboard('{Backspace}{Backspace}{Backspace}')
      expect(visible()).toHaveLength(6)
      expect(listbox.querySelector<HTMLElement>('[data-part="separator"]')!.hidden).toBe(false)
    })

    test('paints the matched characters with ::highlight(match), and clears them when closed', async () => {
      const { input, focus, isOpen } = setup()
      await ready(input)
      await focus()
      await type('kiv')
      await expect.poll(isOpen).toBe(true)
      await expect.poll(() => [...(CSS.highlights.get('match') ?? [])].map((range) => range.toString())).toEqual(['kiv'])
      await userEvent.keyboard('{Escape}')
      await expect.poll(() => CSS.highlights.has('match')).toBe(false)
    })

    test('ranking: an exact or prefix match is highlighted before earlier partial matches', async () => {
      const { input, focus, highlighted, visible } = setup()
      await ready(input)
      await focus()
      await type('v')
      // Kyiv, Lviv, Kharkiv contain "v"; Vilnius starts with it.
      expect(visible()).toEqual(['Kyiv', 'Lviv', 'Kharkiv', 'Vilnius'])
      expect(highlighted()).toBe('Vilnius')
    })

    test('keywords match as aliases', async () => {
      const { input, focus, visible, highlighted } = setup()
      await ready(input)
      await focus()
      await type('lemb')
      expect(visible()).toEqual(['Lviv'])
      expect(highlighted()).toBe('Lviv')
    })

    test('startswith and fuzzy', async () => {
      const first = setup(cities('filter="startswith"'))
      await ready(first.input)
      await first.focus()
      await type('k')
      expect(first.visible()).toEqual(['Kyiv', 'Kharkiv'])
      first.unmount()

      const second = setup(cities('filter="fuzzy"'))
      await ready(second.input)
      await second.focus()
      await type('khv')
      expect(second.visible()).toEqual(['Kharkiv'])
    })

    test('shows the empty part and :state(empty), and announces it', async () => {
      const { input, focus, combo, query } = setup()
      await ready(input)
      await focus()
      await type('zzz')
      const empty = query('[data-part="empty"]')
      await expect.poll(() => empty.hidden).toBe(false)
      expect(combo.matches(':state(empty)')).toBe(true)
      await expect.poll(liveText).toBe('No cities found')
      // The empty part is outside the popup: the popup closes.
      expect(input.getAttribute('aria-expanded')).toBe('false')
    })

    test('an empty part inside the popup keeps it open', async () => {
      const { input, focus, isOpen, combo } = setup(`
        <combo-box>
          <input aria-label="Fruit" autocomplete="off">
          <div data-part="popup">
            <div data-part="listbox"><div role="option">Apple</div><div role="option">Pear</div></div>
            <p data-part="empty" hidden>Nothing like that</p>
          </div>
        </combo-box>`)
      await ready(input)
      await focus()
      await type('x')
      await expect.poll(isOpen).toBe(true)
      expect(combo.querySelector<HTMLElement>('[data-part="empty"]')!.hidden).toBe(false)
      if (anchoring) expect(combo.querySelector('[data-part="popup"]')!.matches(':popover-open')).toBe(true)
    })

    test('announces the number of results', async () => {
      const { input, focus } = setup()
      await ready(input)
      await focus()
      await type('k')
      await expect.poll(liveText).toBe('2 results')
      await type('y')
      await expect.poll(liveText).toBe('1 result')
    })
  })

  describe('async search', () => {
    test('search is debounced, carries the query and aborts the previous one; new options are read', async () => {
      const { input, focus, combo, listbox, visible, highlighted, isOpen } = setup(`
        <combo-box filter="none" debounce="40" free>
          <input aria-label="Search people" autocomplete="off">
          <div data-part="listbox"></div>
          <p data-part="loading" hidden>Searching…</p>
        </combo-box>`)
      const searches: { query: string; signal: AbortSignal }[] = []
      combo.addEventListener('search', (event) => searches.push((event as CustomEvent).detail))
      await ready(input)
      await focus()

      await type('ad')
      expect(searches).toHaveLength(0)
      await expect.poll(() => searches.length).toBe(1)
      expect(searches[0]!.query).toBe('ad')

      await type('a')
      await expect.poll(() => searches.length).toBe(2)
      expect(searches[0]!.signal.aborted).toBe(true)
      expect(searches[1]!.signal.aborted).toBe(false)

      combo.loading = true
      await expect.poll(() => combo.matches(':state(loading)')).toBe(true)
      expect(listbox.getAttribute('aria-busy')).toBe('true')
      expect(combo.querySelector<HTMLElement>('[data-part="loading"]')!.hidden).toBe(false)
      expect(combo.matches(':state(empty)')).toBe(false)

      for (const name of ['Ada Lovelace', 'Adam Smith']) {
        const option = document.createElement('div')
        option.setAttribute('role', 'option')
        option.textContent = name
        listbox.append(option)
      }
      combo.loading = false
      await expect.poll(isOpen).toBe(true)
      // filter="none": the server already filtered, nothing is hidden.
      expect(visible()).toEqual(['Ada Lovelace', 'Adam Smith'])
      expect(listbox.hasAttribute('aria-busy')).toBe(false)
      // Free text: nothing is highlighted until the arrows move, so Enter keeps the text.
      expect(highlighted()).toBe(null)
      await userEvent.keyboard('{ArrowDown}')
      expect(highlighted()).toBe('Ada Lovelace')
    })

    test('a choice aborts the search in flight', async () => {
      const { input, focus, combo } = setup(cities('debounce="0"'))
      const signals: AbortSignal[] = []
      combo.addEventListener('search', (event) => signals.push((event as CustomEvent).detail.signal))
      await ready(input)
      await focus()
      await type('ky')
      expect(signals).toHaveLength(2)
      await userEvent.keyboard('{Enter}')
      expect(combo.value).toBe('kyiv')
      expect(signals[1]!.aborted).toBe(true)
    })
  })

  describe('value and forms', () => {
    test('submits the value, not the text', async () => {
      const { input, focus, container } = setup()
      await ready(input)
      await focus()
      await type('lemberg')
      await userEvent.keyboard('{Enter}')
      const form = container.querySelector('form')!
      expect(new FormData(form).get('city')).toBe('lviv')
      expect(input.value).toBe('Lviv')
    })

    test('strict: text that matches no option reverts when focus leaves; an exact label is accepted', async () => {
      const { input, focus, combo, events } = setup()
      await ready(input)
      await focus()
      await type('Kyi')
      await userEvent.keyboard('{Tab}')
      expect(input.value).toBe('')
      expect(combo.value).toBe('')
      expect(events).toEqual([])

      await focus()
      await type('lviv')
      await userEvent.keyboard('{Tab}')
      expect(combo.value).toBe('lviv')
      expect(input.value).toBe('Lviv')
      expect(events).toEqual(['select:lviv', 'change:lviv'])
    })

    test('free: any text is the value', async () => {
      const { input, focus, combo, events, container } = setup(cities('free'))
      await ready(input)
      await focus()
      await type('Dnipro')
      await userEvent.keyboard('{Enter}')
      expect(combo.value).toBe('Dnipro')
      expect(events).toEqual(['change:Dnipro'])
      expect(new FormData(container.querySelector('form')!).get('city')).toBe('Dnipro')
    })

    test('Enter commits and submits in the same task: the form sends the new value', async () => {
      const { input, focus, container } = setup(cities('free'))
      const form = container.querySelector('form')!
      // Implicit submission needs a submit button when a form has several fields.
      const submit = document.createElement('button')
      form.append(submit)
      const sent: (string | null)[] = []
      form.addEventListener('submit', (event) => {
        event.preventDefault()
        sent.push(new FormData(form).get('city') as string | null)
      })
      await ready(input)
      await focus()
      await type('Dnipro')
      await userEvent.keyboard('{Enter}')
      await expect.poll(() => sent).toEqual(['Dnipro'])
    })

    test('options that change while idle show the value’s label', async () => {
      const { input, combo, listbox } = setup(cities('value="rome"'))
      await ready(input)
      expect(input.value).toBe('')
      const option = document.createElement('div')
      option.setAttribute('role', 'option')
      option.dataset.value = 'rome'
      option.textContent = 'Rome'
      listbox.append(option)
      await expect.poll(() => input.value).toBe('Rome')
      expect(combo.value).toBe('rome')
      expect(option.getAttribute('aria-selected')).toBe('true')
    })

    test('the value attribute is the default: it shows the label, and reset restores it', async () => {
      const { input, focus, combo, container } = setup(cities('value="kharkiv"'))
      await expect.poll(() => input.value).toBe('Kharkiv')
      expect(combo.defaultValue).toBe('kharkiv')
      await focus()
      await userEvent.keyboard('{ArrowDown}')
      await expect.poll(() => combo.querySelector('[data-highlighted]')?.textContent).toBe('Kharkiv')
      await userEvent.keyboard('{ArrowDown}{Enter}')
      expect(combo.value).toBe('warsaw')
      container.querySelector('form')!.reset()
      expect(combo.value).toBe('kharkiv')
      await expect.poll(() => input.value).toBe('Kharkiv')
    })

    test('setting value from script shows its label and fires no event', async () => {
      const { input, combo, events } = setup()
      await ready(input)
      combo.value = 'vilnius'
      await expect.poll(() => input.value).toBe('Vilnius')
      expect(events).toEqual([])
    })

    test('required: invalid while empty', async () => {
      const { input, combo, focus } = setup(cities('required'))
      await ready(input)
      await expect.poll(() => combo.validity.valueMissing).toBe(true)
      expect(combo.checkValidity()).toBe(false)
      expect(input.getAttribute('aria-required')).toBe('true')
      await focus()
      await userEvent.keyboard('{ArrowDown}{Enter}')
      await expect.poll(() => combo.validity.valid).toBe(true)
    })

    test('the input’s own change and select events stay inside; the host’s change bubbles', async () => {
      const { input, focus, container, combo } = setup()
      const seen: string[] = []
      container.addEventListener('change', (event) => seen.push(`change:${(event.target as Element).localName}`))
      // Only the combo-box's own events: on Linux, Tab into the next field selects its text, which
      // fires that field's own select event.
      container.addEventListener('select', (event) => combo.contains(event.target as Node) && seen.push(`select:${(event.target as Element).localName}`))
      await ready(input)
      await focus()
      await type('lviv')
      input.select()
      await userEvent.keyboard('{Tab}')
      await wait(50)
      expect(seen).toEqual(['select:combo-box', 'change:combo-box'])
    })
  })

  describe('events', () => {
    test('select bubbles, is cancelable and carries the option; canceling keeps the field', async () => {
      const { input, focus, combo, container, option, events } = setup()
      await ready(input)
      let detail: { option: Element; value: string } | undefined
      container.addEventListener(
        'select',
        (event) => {
          detail = (event as CustomEvent).detail
          expect(event.cancelable).toBe(true)
          event.preventDefault()
        },
        { once: true },
      )
      await focus()
      await userEvent.keyboard('{ArrowDown}{Enter}')
      expect(detail?.option).toBe(option('Kyiv'))
      expect(detail?.value).toBe('kyiv')
      expect(combo.value).toBe('')
      expect(events).toEqual(['select:kyiv'])
    })
  })

  describe('pointer', () => {
    test('a click on the field opens; a click on an option chooses it and keeps focus in the field', async () => {
      const { input, combo, option, isOpen } = setup()
      await ready(input)
      await userEvent.click(input)
      await expect.poll(isOpen).toBe(true)
      await userEvent.click(option('Warsaw'))
      expect(combo.value).toBe('warsaw')
      expect(input.value).toBe('Warsaw')
      expect(document.activeElement).toBe(input)
      await expect.poll(isOpen).toBe(false)
    })

    test('a disabled option can’t be chosen', async () => {
      const { input, combo, option, isOpen } = setup()
      await ready(input)
      await userEvent.click(input)
      await expect.poll(isOpen).toBe(true)
      option('Odesa').dispatchEvent(new MouseEvent('click', { bubbles: true }))
      expect(combo.value).toBe('')
    })

    test('a press outside closes the popup; the text commits', async () => {
      const { input, combo, isOpen, container } = setup()
      await ready(input)
      await userEvent.click(input)
      await expect.poll(isOpen).toBe(true)
      await userEvent.click(container.querySelector('#before')!)
      await expect.poll(isOpen).toBe(false)
      expect(combo.value).toBe('')
    })

    test('the trigger toggles the popup without taking focus', async () => {
      const { input, isOpen, query } = setup(cities('', '<button type="button" data-part="trigger" aria-label="Show cities">▾</button>'))
      await ready(input)
      const trigger = query('[data-part="trigger"]')
      await expect.poll(() => trigger.getAttribute('tabindex')).toBe('-1')
      await userEvent.click(trigger)
      await expect.poll(isOpen).toBe(true)
      expect(trigger.getAttribute('aria-expanded')).toBe('true')
      expect(document.activeElement).toBe(input)
      await userEvent.click(trigger)
      await expect.poll(isOpen).toBe(false)
    })
  })

  describe('commands', () => {
    test('--open, --close and --clear', async () => {
      const { input, combo, isOpen, events } = setup(cities('value="lviv"'))
      await expect.poll(() => input.value).toBe('Lviv')

      command(combo, '--open')
      await expect.poll(isOpen).toBe(true)
      expect(document.activeElement).toBe(input)
      expect(combo.querySelector('[data-highlighted]')?.textContent).toBe('Lviv')

      command(combo, '--close')
      await expect.poll(isOpen).toBe(false)

      command(combo, '--clear')
      expect(combo.value).toBe('')
      expect(input.value).toBe('')
      expect(events).toEqual(['change:'])
    })

    test('an invoker button runs the commands', async () => {
      const { input, isOpen, container } = setup(cities('', ''))
      await ready(input)
      const button = document.createElement('button')
      button.type = 'button'
      button.textContent = 'Show cities'
      button.setAttribute('commandfor', 'combo')
      button.setAttribute('command', '--open')
      container.append(button)
      await userEvent.click(button)
      await expect.poll(isOpen).toBe(true)
    })
  })

  describe('inline completion', () => {
    test('aria-autocomplete="both" completes the best prefix match and selects the rest', async () => {
      const { input, focus, combo } = setup(`
        <combo-box>
          <input aria-label="City" aria-autocomplete="both" autocomplete="off">
          <div data-part="listbox">
            <div role="option">Kyiv</div><div role="option">Kharkiv</div>
          </div>
        </combo-box>`)
      await ready(input)
      await focus()
      await type('kh')
      expect(input.value).toBe('kharkiv')
      expect(input.selectionStart).toBe(2)
      expect(input.selectionEnd).toBe(7)
      await userEvent.keyboard('{Backspace}')
      expect(input.value).toBe('kh')
      await type('a')
      await userEvent.keyboard('{Enter}')
      expect(combo.value).toBe('Kharkiv')
      expect(input.value).toBe('Kharkiv')
    })
  })

  describe('datalist', () => {
    const fruits = `
      <form>
        <label for="fruit">Fruit</label>
        <combo-box name="fruit">
          <input id="fruit" list="fruits">
          <datalist id="fruits"><option value="Apple"><option value="Banana"><option value="Cherry"></datalist>
        </combo-box>
      </form>`

    test('reads the options from the datalist and commits a pick', async () => {
      const { input, combo, container } = setup(fruits)
      const events: string[] = []
      // Only the element's own event: the input also fires the native `select` when its text is selected.
      combo.addEventListener('select', (event) => event instanceof CustomEvent && events.push(`select:${event.detail.value}`))
      combo.addEventListener('change', () => events.push(`change:${combo.value}`))
      // Mounted: the element has given the form its (empty) value.
      await expect.poll(() => new FormData(container.querySelector('form')!).has('fruit')).toBe(true)
      // No listbox UI: the browser shows the suggestions; the input keeps its native semantics.
      expect(input.hasAttribute('role')).toBe(false)
      input.focus()
      // A pick replaces the text in one step.
      input.value = 'Banana'
      input.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertReplacementText' }))
      expect(combo.value).toBe('Banana')
      expect(events).toEqual(['select:Banana', 'change:Banana'])
      expect(new FormData(container.querySelector('form')!).get('fruit')).toBe('Banana')
    })

    test('strict typing commits on change: a match is kept, anything else reverts', async () => {
      const { input, combo, container } = setup(fruits)
      await expect.poll(() => new FormData(container.querySelector('form')!).has('fruit')).toBe(true)
      input.focus()
      await type('cherry')
      input.dispatchEvent(new Event('change', { bubbles: true }))
      expect(combo.value).toBe('Cherry')
      expect(input.value).toBe('Cherry')
      input.value = 'Durian'
      input.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: 'n' }))
      input.dispatchEvent(new Event('change', { bubbles: true }))
      expect(combo.value).toBe('Cherry')
      expect(input.value).toBe('Cherry')
    })
  })

  describe('inline mode (command palette)', () => {
    const palette = `
      <button type="button" commandfor="palette" command="show-modal">Search</button>
      <dialog id="palette" aria-label="Command palette">
        <combo-box inline>
          <input aria-label="Search commands" autocomplete="off">
          <div data-part="listbox">
            <div role="group" aria-label="Pages">
              <div role="option" data-value="home">Home</div>
              <div role="option" data-value="settings" data-keywords="preferences">Settings</div>
            </div>
            <div role="group" aria-label="Actions">
              <div role="option" data-value="theme">Toggle theme</div>
              <div role="option" data-value="reset">Reset password</div>
            </div>
          </div>
          <p data-part="empty" hidden>No commands</p>
        </combo-box>
      </dialog>`

    test('the list is always visible, the first option highlighted; Enter selects', async () => {
      const { container } = setup(palette)
      const dialog = container.querySelector('dialog')!
      const combo = container.querySelector<Combo>('combo-box')!
      const input = combo.querySelector('input')!
      const listbox = combo.querySelector<HTMLElement>('[data-part="listbox"]')!
      await ready(input)
      dialog.showModal()
      input.focus()
      expect(combo.matches(':state(inline)')).toBe(true)
      expect(combo.matches(':state(open)')).toBe(true)
      expect(input.getAttribute('aria-expanded')).toBe('true')
      expect(listbox.hasAttribute('popover')).toBe(false)
      await expect.poll(() => listbox.querySelector('[data-highlighted]')?.textContent).toBe('Home')

      const chosen: string[] = []
      combo.addEventListener('select', (event) => {
        event.preventDefault()
        chosen.push((event as CustomEvent).detail.value)
      })
      await type('pref')
      expect(listbox.querySelector('[data-highlighted]')?.textContent).toBe('Settings')
      await userEvent.keyboard('{Enter}')
      expect(chosen).toEqual(['settings'])
      expect(dialog.open).toBe(true)
    })

    test('Escape clears the query first, then closes the dialog', async () => {
      const { container } = setup(palette)
      const dialog = container.querySelector('dialog')!
      const combo = container.querySelector<Combo>('combo-box')!
      const input = combo.querySelector('input')!
      await ready(input)
      dialog.showModal()
      input.focus()
      await type('set')
      await userEvent.keyboard('{Escape}')
      expect(input.value).toBe('')
      expect(dialog.open).toBe(true)
      await userEvent.keyboard('{Escape}')
      await expect.poll(() => dialog.open).toBe(false)
    })

    test('announcements reach the modal dialog', async () => {
      const { container } = setup(palette)
      const dialog = container.querySelector('dialog')!
      const input = container.querySelector('input')!
      await ready(input)
      dialog.showModal()
      input.focus()
      await type('zz')
      await expect.poll(liveText).toBe('No commands')
      expect(dialog.querySelector('[role="status"]')).not.toBeNull()
    })

    test('has no accessibility violations', async () => {
      const { container } = setup(palette)
      const dialog = container.querySelector('dialog')!
      const input = container.querySelector('input')!
      await ready(input)
      dialog.showModal()
      input.focus()
      await expectNoA11yViolations(container)
    })
  })

  describe('popup', () => {
    test.runIf(anchoring)('anchors below the field and at least as wide', async () => {
      const { input, focus, listbox } = setup()
      await ready(input)
      await focus()
      await userEvent.keyboard('{ArrowDown}')
      await expect.poll(() => listbox.matches(':popover-open')).toBe(true)
      await expect
        .poll(() => {
          const field = input.getBoundingClientRect()
          const list = listbox.getBoundingClientRect()
          return Math.abs(list.left - field.left) < 2 && list.top >= field.bottom - 1 && list.width >= field.width - 1
        })
        .toBe(true)
    })

    test('publishes --list-height for the list’s content', async () => {
      const { input, focus, combo } = setup()
      await ready(input)
      await focus()
      await userEvent.keyboard('{ArrowDown}')
      await expect.poll(() => getComputedStyle(combo).getPropertyValue('--list-height')).toMatch(/^\d+px$/)
      const all = Number.parseFloat(getComputedStyle(combo).getPropertyValue('--list-height'))
      await type('warsaw')
      await expect.poll(() => Number.parseFloat(getComputedStyle(combo).getPropertyValue('--list-height'))).toBeLessThan(all)
    })

    test('typing shows and hides the popup without motion, even after a click opened it', async () => {
      const { input, combo, isOpen } = setup()
      await ready(input)
      await userEvent.click(input)
      await expect.poll(isOpen).toBe(true)
      expect(combo.matches(':state(instant)')).toBe(false)
      await type('zzz')
      expect(combo.matches(':state(instant)')).toBe(true)
    })

    test('--list-height ignores the scale the popup is drawn at', async () => {
      const { input, focus, combo, listbox } = setup()
      listbox.style.scale = '0.5'
      await ready(input)
      await focus()
      await userEvent.keyboard('{ArrowDown}')
      await expect.poll(() => getComputedStyle(combo).getPropertyValue('--list-height')).toMatch(/^\d+px$/)
      const height = Number.parseFloat(getComputedStyle(combo).getPropertyValue('--list-height'))
      expect(Math.abs(height - listbox.offsetHeight)).toBeLessThanOrEqual(1)
    })

    /** Opens a 300 px wide list under a 200 px field and returns both boxes. */
    async function placed(html: string) {
      const { input, focus, listbox } = setup(html)
      for (const [name, value] of Object.entries({ margin: '0', padding: '0', border: '0', 'min-inline-size': '300px' })) {
        listbox.style.setProperty(name, value)
      }
      input.style.inlineSize = '200px'
      await ready(input)
      await focus()
      await userEvent.keyboard('{ArrowDown}')
      await expect.poll(() => listbox.matches(':popover-open')).toBe(true)
      await wait(100)
      return { field: input.getBoundingClientRect(), list: listbox.getBoundingClientRect() }
    }

    const rtlCities = (padding: string) => `<div dir="rtl" style="padding-inline-start: ${padding}">${cities()}</div>`

    test.runIf(anchoring)('aligns with a right-to-left field inside a left-to-right page', async () => {
      for (const padding of ['0px', '400px']) {
        const { field, list } = await placed(rtlCities(padding))
        expect(Math.abs(list.right - field.right)).toBeLessThan(2)
        expect(list.top).toBeGreaterThanOrEqual(field.bottom - 1)
        await userEvent.keyboard('{Escape}')
        document.querySelector('[data-fixture]')?.remove()
      }
      // No room below: it flips above, still aligned.
      const { field, list } = await placed(`<div style="padding-block-start: calc(100dvh - 3rem)">${rtlCities('400px')}</div>`)
      expect(Math.abs(list.right - field.right)).toBeLessThan(2)
      expect(list.bottom).toBeLessThanOrEqual(field.top + 1)
    })

    test.runIf(anchoring)('aligns with its field in a right-to-left page', async () => {
      document.documentElement.dir = 'rtl'
      try {
        for (const padding of ['0px', '400px']) {
          const { field, list } = await placed(rtlCities(padding))
          expect(Math.abs(list.right - field.right)).toBeLessThan(2)
          expect(list.top).toBeGreaterThanOrEqual(field.bottom - 1)
          await userEvent.keyboard('{Escape}')
          document.querySelector('[data-fixture]')?.remove()
        }
      } finally {
        document.documentElement.removeAttribute('dir')
      }
    })

    test('open at load shows the popup without animating', async () => {
      const { combo, input } = setup(cities('open'))
      await ready(input)
      await expect.poll(() => combo.matches(':state(open)')).toBe(true)
      expect(combo.matches(':state(instant)')).toBe(true)
      combo.open = false
      await expect.poll(() => combo.matches(':state(open)')).toBe(false)
    })

    test('without anchor positioning the popup stays in flow below the field', async () => {
      const supports = CSS.supports.bind(CSS) as (...args: string[]) => boolean
      const spy = vi
        .spyOn(CSS, 'supports')
        .mockImplementation(((...args: string[]) => !/anchor|position-area/.test(args.join(' ')) && supports(...args)) as never)
      try {
        const { combo, input, focus, listbox, isOpen } = setup()
        await ready(input)
        expect(combo.matches(':state(fallback)')).toBe(true)
        expect(listbox.hasAttribute('popover')).toBe(false)
        expect(listbox.hidden).toBe(true)
        await focus()
        await userEvent.keyboard('{ArrowDown}')
        await expect.poll(isOpen).toBe(true)
        expect(listbox.hidden).toBe(false)
        expect(getComputedStyle(listbox).position).toBe('absolute')
      } finally {
        spy.mockRestore()
      }
    })
  })

  describe('read-only and disabled', () => {
    test('a read-only input keeps its value on Escape and --clear, and Escape reaches the page', async () => {
      const { input, focus, combo, events } = setup(cities('value="lviv"'))
      await ready(input)
      await expect.poll(() => input.value).toBe('Lviv')
      input.readOnly = true
      const escapes: boolean[] = []
      document.addEventListener('keydown', (event) => event.key === 'Escape' && escapes.push(event.defaultPrevented), { once: true })
      await focus()
      await userEvent.keyboard('{Escape}{ArrowDown}')
      expect(escapes).toEqual([false])
      expect(combo.matches(':state(open)')).toBe(false)
      command(combo, '--clear')
      expect(combo.value).toBe('lviv')
      expect(input.value).toBe('Lviv')
      expect(events).toEqual([])
    })

    test('<combo-box disabled> is inert and leaves the form', async () => {
      const { input, focus, combo, events, isOpen, option, container } = setup(cities('value="lviv" disabled'))
      await ready(input)
      expect(combo.matches(':disabled')).toBe(true)
      await expect.poll(() => input.getAttribute('aria-disabled')).toBe('true')
      await focus()
      await userEvent.keyboard('{ArrowDown}{Enter}k{Escape}')
      expect(isOpen()).toBe(false)
      expect(input.value).toBe('Lviv')
      command(combo, '--open')
      command(combo, '--clear')
      await wait()
      expect(isOpen()).toBe(false)
      option('Kyiv').click()
      await userEvent.keyboard('{Tab}')
      expect(combo.value).toBe('lviv')
      expect(events).toEqual([])
      expect(new FormData(container.querySelector('form')!).has('city')).toBe(false)

      combo.removeAttribute('disabled')
      await expect.poll(() => input.hasAttribute('aria-disabled')).toBe(false)
      await focus()
      await userEvent.keyboard('{ArrowDown}')
      await expect.poll(isOpen).toBe(true)
    })

    test('a disabled fieldset around it disables it too', async () => {
      const { input, combo, isOpen, container } = setup()
      await ready(input)
      const fieldset = document.createElement('fieldset')
      container.querySelector('form')!.append(fieldset)
      fieldset.append(combo)
      await ready(input)
      fieldset.disabled = true
      expect(combo.matches(':disabled')).toBe(true)
      command(combo, '--open')
      await wait()
      expect(isOpen()).toBe(false)
    })

    test('a fieldset that becomes disabled closes the open popup at once and marks the input', async () => {
      const { input, combo, focus, isOpen, container } = setup()
      const fieldset = document.createElement('fieldset')
      container.querySelector('form')!.append(fieldset)
      fieldset.append(combo)
      await ready(input)
      await focus()
      await userEvent.keyboard('{ArrowDown}')
      await expect.poll(isOpen).toBe(true)
      fieldset.disabled = true
      await expect.poll(isOpen).toBe(false)
      expect(input.getAttribute('aria-disabled')).toBe('true')
      fieldset.disabled = false
      await expect.poll(() => input.hasAttribute('aria-disabled')).toBe(false)
    })
  })

  describe('your markup', () => {
    test('an option you hid stays hidden and out of reach until you show it', async () => {
      const { input, focus, option, visible, highlighted } = setup()
      await ready(input)
      option('Kharkiv').hidden = true
      await focus()
      await userEvent.keyboard('{ArrowDown}')
      await expect.poll(visible).toEqual(['Kyiv', 'Lviv', 'Odesa', 'Warsaw', 'Vilnius'])
      await userEvent.keyboard('{ArrowDown}{ArrowDown}')
      expect(highlighted()).toBe('Warsaw')
      await type('kh')
      await expect.poll(visible).toEqual([])
      await userEvent.keyboard('{Escape}{Escape}')

      option('Kharkiv').hidden = false
      await type('kh')
      await expect.poll(visible).toEqual(['Kharkiv'])
    })

    test('announces results inside another component’s shadow root', async () => {
      const outer = document.createElement('div')
      document.body.append(outer)
      const shadow = outer.attachShadow({ mode: 'open' })
      try {
        const { input } = setup()
        shadow.append(input.closest('form')!.parentElement!)
        await ready(input)
        input.focus()
        await expect.poll(() => shadow.activeElement).toBe(input)
        await type('k')
        await expect.poll(liveText).toMatch(/results?/)
      } finally {
        outer.remove()
      }
    })

    test('restores its value and text from the form state', async () => {
      const { input, combo } = setup()
      await ready(input)
      const restore = (combo as unknown as { formStateRestoreCallback(state: unknown, mode: string): void }).formStateRestoreCallback
      // The state the element saved: tagged JSON, as the runtime encodes objects.
      restore.call(combo, '\u0000ui:json\u0000' + JSON.stringify({ value: 'warsaw', text: 'Warsaw' }), 'restore')
      await expect.poll(() => combo.value).toBe('warsaw')
      await expect.poll(() => input.value).toBe('Warsaw')
      restore.call(combo, 'kyiv', 'restore')
      await expect.poll(() => input.value).toBe('Kyiv')
      expect(combo.value).toBe('kyiv')
    })
  })

  test('keeps its state across detach and reattach', async () => {
    const { input, focus, combo, container, isOpen } = setup()
    await ready(input)
    await focus()
    await userEvent.keyboard('{ArrowDown}{ArrowDown}{Enter}')
    expect(combo.value).toBe('lviv')
    combo.remove()
    // Past a macrotask: the runtime has really unmounted by now.
    await wait(20)
    container.querySelector('form')!.prepend(combo)
    await ready(input)
    expect(combo.value).toBe('lviv')
    expect(input.value).toBe('Lviv')
    expect(input.getAttribute('role')).toBe('combobox')
    input.focus()
    await userEvent.keyboard('{ArrowDown}')
    await expect.poll(isOpen).toBe(true)
  })

  test('has no accessibility violations, closed and open', async () => {
    const { container, input, focus, isOpen } = setup()
    await ready(input)
    await expectNoA11yViolations(container)
    await focus()
    await userEvent.keyboard('{ArrowDown}')
    await expect.poll(isOpen).toBe(true)
    await expectNoA11yViolations(container)
    await type('zzz')
    await expectNoA11yViolations(container)
  })
})
