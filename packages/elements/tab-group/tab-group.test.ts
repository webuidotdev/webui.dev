// Browser-mode tests (Vitest + Playwright: Chromium, Firefox, WebKit, plus the polyfill project).
// Tests never import skins: fixtures size the pager with inline styles where geometry matters.
// Coverage (docs/contracts/element-api.md §9, docs/specs/tab-group.md): properties before upgrade,
// attribute <-> property, roles and ids, keyboard (auto, manual, vertical, right to left), the
// change event, commands, find-in-page (beforematch), hash sync, the swipe pager, view
// transitions, reduced motion, detach/reattach, nested groups, forms, fallbacks, axe.
import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest'
import { page, userEvent } from 'vitest/browser'
import { expectNoA11yViolations } from '@ui/test/axe'
import { nextFrame, oneEvent, render } from '@ui/test/fixture'
import { scrollEnd, swipe } from '@ui/test/gestures'
import type { TabGroup } from './schema'

type Tabs = InstanceType<typeof TabGroup>

interface Options {
  attributes?: string
  values?: boolean
  panels?: 'direct' | 'container'
  roles?: boolean
  count?: number
  style?: string
}

const NAMES = ['Monthly', 'Yearly', 'Lifetime', 'Team']

function markup({ attributes = '', values = true, panels = 'direct', roles = true, count = 3, style = '' }: Options = {}) {
  const names = NAMES.slice(0, count)
  const tabs = names
    .map((name) => `<button type="button"${roles ? ' role="tab"' : ''}${values ? ` data-value="${name.toLowerCase()}"` : ''}>${name}</button>`)
    .join('')
  const content = names
    .map((name, i) => `<div${roles ? ' role="tabpanel"' : ''}${i ? ' hidden="until-found"' : ''}><p>${name} plan details</p></div>`)
    .join('')
  const list = `<div${roles ? ' role="tablist"' : ' data-part="tablist"'} aria-label="Billing period">${tabs}</div>`
  const body = panels === 'container' ? `<div data-part="panels" style="${style}">${content}</div>` : content
  return `<tab-group ${attributes}>${list}${body}</tab-group>`
}

type Parts = ReturnType<typeof partsOf>

function partsOf(rendered: ReturnType<typeof render>, options: Options) {
  const group = rendered.query<Tabs>('tab-group')
  const tabs = rendered.queryAll<HTMLButtonElement>('button')
  const panels = options.panels === 'container' ? rendered.queryAll('[data-part="panels"] > div') : rendered.queryAll('tab-group > div:not(:first-child)')
  return { ...rendered, group, tabs, panels }
}

const hosts = new Set<HTMLElement>()
afterEach(() => {
  for (const host of hosts) host.remove()
  hosts.clear()
})

/**
 * Renders the fixture. `before` edits it while it is still disconnected: once the component chunk
 * has loaded, behavior mounts synchronously on connect.
 */
function setup(options: Options = {}, before?: (parts: Parts) => void) {
  if (!before) return partsOf(render(markup(options)), options)
  const parent = document.createElement('div')
  const parts = partsOf(render(markup(options), { parent }), options)
  before(parts)
  document.body.append(parent)
  hosts.add(parent)
  return parts
}

/** Resolves once behavior has mounted (the component is a lazy import). */
async function mounted(tab: Element) {
  await expect.poll(() => tab.getAttribute('aria-controls'), { timeout: 4000 }).toBeTruthy()
}

const selected = (tabs: Element[]) => tabs.findIndex((tab) => tab.getAttribute('aria-selected') === 'true')

/** Emulates `prefers-reduced-motion: reduce` (or a coarse pointer) for script. */
function emulate(match: (query: string) => boolean | undefined) {
  const original = window.matchMedia.bind(window)
  vi.spyOn(window, 'matchMedia').mockImplementation((query: string) => {
    const matches = match(query)
    if (matches === undefined) return original(query)
    return {
      matches,
      media: query,
      onchange: null,
      addEventListener() {},
      removeEventListener() {},
      addListener() {},
      removeListener() {},
      dispatchEvent: () => false,
    } as MediaQueryList
  })
}

afterEach(() => {
  vi.restoreAllMocks()
})

// Runs first: the element is still undefined here, so this checks the upgrade path.
describe('before definition', () => {
  test('keeps properties set before upgrade', async () => {
    const { group, tabs } = setup()
    Object.assign(group, { value: 'lifetime', activation: 'manual' })

    await import('./define')

    expect(customElements.get('tab-group')).toBeDefined()
    await mounted(tabs[0]!)
    expect(group.value).toBe('lifetime')
    expect(group.activation).toBe('manual')
    await expect.element(tabs[2]!).toHaveAttribute('aria-selected', 'true')
  })
})

describe('tab-group', () => {
  beforeAll(async () => {
    await import('./define')
  })

  describe('anatomy', () => {
    test('fills in roles, ids and relations the author left out', async () => {
      const { tabs, panels, query } = setup({ roles: false })
      await mounted(tabs[0]!)
      const list = query('[data-part="tablist"]')

      expect(list.getAttribute('role')).toBe('tablist')
      tabs.forEach((tab, i) => {
        const panel = panels[i]!
        expect(tab.getAttribute('role')).toBe('tab')
        expect(tab.id).toBeTruthy()
        expect(panel.id).toBeTruthy()
        expect(tab.getAttribute('aria-controls')).toBe(panel.id)
        expect(panel.getAttribute('role')).toBe('tabpanel')
        expect(panel.getAttribute('aria-labelledby')).toBe(tab.id)
      })
      await expect.element(page.getByRole('tab', { name: 'Monthly' })).toHaveAttribute('aria-selected', 'true')
      await expect.element(page.getByRole('tabpanel', { name: 'Monthly' })).toBeVisible()
      await expect.element(page.getByRole('tablist', { name: 'Billing period' })).toBeInTheDocument()
    })

    test('keeps the ids and relations the author wrote', async () => {
      const { tabs, panels } = setup({}, (parts) => {
        parts.tabs[0]!.id = 'mine'
        parts.tabs[0]!.setAttribute('aria-controls', 'panel-b')
        parts.panels[1]!.id = 'panel-b'
        parts.panels[1]!.setAttribute('aria-labelledby', 'custom-label')
      })
      await mounted(tabs[1]!)

      // The first tab controls the panel it names; the others pair up in order.
      expect(tabs[0]!.getAttribute('aria-controls')).toBe('panel-b')
      expect(tabs[1]!.getAttribute('aria-controls')).toBe(panels[0]!.id)
      expect(panels[1]!.getAttribute('aria-labelledby')).toBe('custom-label')
      expect(panels[1]!.hidden).toBe(false)
      expect(panels[0]!.hasAttribute('hidden')).toBe(true)
    })

    test('hides inactive panels with hidden="until-found" and gives an empty panel a tab stop', async () => {
      const { tabs, panels } = setup()
      await mounted(tabs[0]!)

      expect(panels[0]!.hasAttribute('hidden')).toBe(false)
      expect(panels[1]!.getAttribute('hidden')).toBe('until-found')
      expect(panels[2]!.getAttribute('hidden')).toBe('until-found')
      // No focusable content: the visible panel is reachable with Tab (APG).
      expect(panels[0]!.getAttribute('tabindex')).toBe('0')
      expect(panels[1]!.hasAttribute('tabindex')).toBe(false)
    })

    test('a panel with focusable content is not a tab stop itself', async () => {
      const { tabs, panels } = setup({}, (parts) => {
        parts.panels[0]!.append(Object.assign(document.createElement('a'), { href: '#plan', textContent: 'Compare plans' }))
      })
      await mounted(tabs[0]!)
      expect(panels[0]!.hasAttribute('tabindex')).toBe(false)

      panels[0]!.querySelector('a')!.remove()
      await expect.poll(() => panels[0]!.getAttribute('tabindex')).toBe('0')
    })

    test('selects the first tab without a value, and the one marked aria-selected', async () => {
      const plain = setup({ values: false })
      await mounted(plain.tabs[0]!)
      expect(plain.group.value).toBe('0')
      expect(selected(plain.tabs)).toBe(0)

      const marked = setup({ values: false }, (parts) => parts.tabs[2]!.setAttribute('aria-selected', 'true'))
      await mounted(marked.tabs[0]!)
      expect(marked.group.value).toBe('2')
      expect(marked.panels[2]!.hidden).toBe(false)
    })

    test('skips a disabled first tab', async () => {
      const { group, tabs } = setup({}, (parts) => (parts.tabs[0]!.disabled = true))
      await mounted(tabs[1]!)
      expect(group.value).toBe('yearly')
    })

    test('nested groups keep their own tabs and panels', async () => {
      const { container } = render(`
        <tab-group>
          <div role="tablist" aria-label="Outer"><button type="button">One</button><button type="button">Two</button></div>
          <div>
            <tab-group value="b">
              <div role="tablist" aria-label="Inner"><button type="button" data-value="a">A</button><button type="button" data-value="b">B</button></div>
              <div>Inner A</div>
              <div>Inner B</div>
            </tab-group>
          </div>
          <div>Outer two</div>
        </tab-group>
      `)
      const [outer, inner] = [...container.querySelectorAll<Tabs>('tab-group')] as [Tabs, Tabs]
      await mounted(outer.querySelector('button')!)
      await mounted(inner.querySelector('button')!)

      expect(outer.value).toBe('0')
      expect(inner.value).toBe('b')
      await expect.element(page.getByRole('tabpanel', { name: 'B' })).toBeVisible()
      await userEvent.click(page.getByRole('tab', { name: 'A' }))
      expect(inner.value).toBe('a')
      expect(outer.value).toBe('0')
      await expectNoA11yViolations(container)
    })
  })

  describe('value', () => {
    test('reflects between attribute and property with input semantics', async () => {
      const { group, tabs, panels } = setup({ attributes: 'value="yearly"' })
      await mounted(tabs[0]!)
      expect(group.value).toBe('yearly')
      expect(group.defaultValue).toBe('yearly')
      expect(panels[1]!.hidden).toBe(false)

      group.value = 'lifetime'
      await expect.element(tabs[2]!).toHaveAttribute('aria-selected', 'true')
      await expect.poll(() => panels[2]!.hidden).toBe(false)
      // The property is the current value; the attribute stays the default.
      expect(group.getAttribute('value')).toBe('yearly')

      // Like <input>: once the value is set, the attribute only changes the default.
      group.setAttribute('value', 'monthly')
      expect(group.defaultValue).toBe('monthly')
      await nextFrame()
      expect(group.value).toBe('lifetime')
    })

    test('the attribute keeps selecting until a person or a property set picks a tab', async () => {
      // No value attribute: the first selection is the group's own, not a dirty value.
      const plain = setup()
      await mounted(plain.tabs[0]!)
      plain.group.setAttribute('value', 'yearly')
      await expect.element(plain.tabs[1]!).toHaveAttribute('aria-selected', 'true')
      expect(plain.group.value).toBe('yearly')

      // An index attribute read back as the tab's value.
      const indexed = setup({ attributes: 'value="1" instant' })
      await mounted(indexed.tabs[0]!)
      expect(indexed.group.value).toBe('yearly')
      indexed.group.setAttribute('value', 'lifetime')
      await expect.element(indexed.tabs[2]!).toHaveAttribute('aria-selected', 'true')

      // After a click the attribute is only the default again.
      await userEvent.click(indexed.tabs[0]!)
      indexed.group.setAttribute('value', 'yearly')
      await nextFrame()
      await nextFrame()
      expect(indexed.group.value).toBe('monthly')
    })

    test('an unknown value reads back as the selected tab; an index works too', async () => {
      const { group, tabs } = setup()
      await mounted(tabs[0]!)
      group.value = 'weekly'
      await expect.poll(() => group.value).toBe('monthly')

      group.value = '2'
      await expect.element(tabs[2]!).toHaveAttribute('aria-selected', 'true')
      expect(group.value).toBe('lifetime')
    })

    test('setting the value does not fire change', async () => {
      const { group, tabs } = setup()
      await mounted(tabs[0]!)
      const changes = vi.fn()
      group.addEventListener('change', changes)
      group.value = 'yearly'
      await expect.element(tabs[1]!).toHaveAttribute('aria-selected', 'true')
      await nextFrame()
      expect(changes).not.toHaveBeenCalled()
    })

    test('follows a data-value that changes, and tabs added later', async () => {
      const { group, tabs, query } = setup()
      await mounted(tabs[0]!)
      tabs[0]!.dataset.value = 'month'
      await expect.poll(() => group.value).toBe('month')

      const tab = Object.assign(document.createElement('button'), { type: 'button', textContent: 'Team' })
      tab.setAttribute('role', 'tab')
      tab.dataset.value = 'team'
      const panel = document.createElement('div')
      panel.setAttribute('role', 'tabpanel')
      panel.textContent = 'Team plan details'
      query('[role="tablist"]').append(tab)
      group.append(panel)
      // Added and selected in the same task, before the group has seen the new tab.
      group.value = 'team'

      await expect.element(tab).toHaveAttribute('aria-selected', 'true')
      await expect.poll(() => panel.hidden).toBe(false)
      expect(tab.getAttribute('aria-controls')).toBe(panel.id)
    })

    test('removing the selected tab selects its neighbor', async () => {
      const { group, tabs, panels } = setup({ attributes: 'value="yearly"' })
      await mounted(tabs[0]!)
      tabs[1]!.remove()
      panels[1]!.remove()
      await expect.poll(() => group.value).toBe('lifetime')
      expect(panels[2]!.hidden).toBe(false)
    })
  })

  describe('pointer and change', () => {
    test('a click selects the tab, shows its panel and fires change', async () => {
      const { container, group, tabs, panels } = setup({ attributes: 'instant' })
      await mounted(tabs[0]!)
      const changed = oneEvent(group, 'change')
      const bubbled = vi.fn()
      container.addEventListener('change', bubbled)

      await userEvent.click(tabs[1]!)
      const event = (await changed) as CustomEvent<{ value: string; previous: string }>

      expect(event.detail).toEqual({ value: 'yearly', previous: 'monthly' })
      expect(event.bubbles).toBe(true)
      expect(event.cancelable).toBe(false)
      expect(bubbled).toHaveBeenCalledTimes(1)
      expect(group.value).toBe('yearly')
      expect(tabs[1]!.getAttribute('aria-selected')).toBe('true')
      expect(tabs[0]!.getAttribute('aria-selected')).toBe('false')
      expect(panels[1]!.hidden).toBe(false)
      expect(panels[0]!.getAttribute('hidden')).toBe('until-found')
    })

    test('clicking the selected tab or a disabled tab changes nothing', async () => {
      const { group, tabs } = setup({}, (parts) => parts.tabs[2]!.setAttribute('aria-disabled', 'true'))
      await mounted(tabs[0]!)
      const changes = vi.fn()
      group.addEventListener('change', changes)

      await userEvent.click(tabs[0]!)
      // Playwright refuses to click an aria-disabled element; a script click still reaches it.
      tabs[2]!.click()
      expect(changes).not.toHaveBeenCalled()
      expect(group.value).toBe('monthly')
    })

    test('tabs inside a form never submit it', async () => {
      const { container } = render(`
        <form>
          <tab-group>
            <div role="tablist" aria-label="Sections"><button>Profile</button><button>Account</button></div>
            <div>Profile fields</div>
            <div>Account fields</div>
          </tab-group>
        </form>
      `)
      const form = container.querySelector('form')!
      const submit = vi.fn((event: Event) => event.preventDefault())
      form.addEventListener('submit', submit)
      await mounted(container.querySelector('button')!)

      await userEvent.click(page.getByRole('tab', { name: 'Account' }))
      await expect.element(page.getByRole('tab', { name: 'Account' })).toHaveAttribute('aria-selected', 'true')
      expect(submit).not.toHaveBeenCalled()
    })
  })

  describe('forms', () => {
    function formSetup(submitButton: boolean) {
      const { container } = render(`
        <form>
          <tab-group value="b">
            <div role="tablist" aria-label="Sections"><button data-value="a">Profile</button><button data-value="b">Account</button></div>
            <div><p>Profile fields</p></div>
            <div><label>Email <input name="email"></label><label>Name <input name="name"></label></div>
          </tab-group>
          ${submitButton ? '<button type="submit">Save</button>' : ''}
        </form>
      `)
      const form = container.querySelector('form')!
      const group = container.querySelector<Tabs>('tab-group')!
      const submit = vi.fn((event: SubmitEvent) => event.preventDefault())
      form.addEventListener('submit', submit)
      return { container, form, group, submit, input: container.querySelector('input')! }
    }

    test('Enter in a field submits with the real submit button and keeps the tab', async () => {
      const { group, submit, input } = formSetup(true)
      await mounted(group.querySelector('button')!)
      input.focus()
      await userEvent.keyboard('{Enter}')
      await expect.poll(() => submit.mock.calls.length).toBe(1)
      expect((submit.mock.calls[0]![0] as SubmitEvent).submitter?.textContent).toBe('Save')
      expect(group.value).toBe('b')
      expect(document.activeElement).toBe(input)
    })

    test('Enter in a field of a form without a submit button keeps the tab and the focus', async () => {
      const { group, submit, input } = formSetup(false)
      await mounted(group.querySelector('button')!)
      input.focus()
      await userEvent.keyboard('{Enter}')
      await nextFrame()
      expect(submit).not.toHaveBeenCalled()
      expect(group.value).toBe('b')
      expect(document.activeElement).toBe(input)
    })
  })

  describe('keyboard', () => {
    test('arrows, Home and End move focus and select (automatic activation)', async () => {
      const { group, tabs } = setup()
      await mounted(tabs[0]!)
      tabs[0]!.focus()

      await userEvent.keyboard('{ArrowRight}')
      expect(document.activeElement).toBe(tabs[1])
      expect(group.value).toBe('yearly')

      await userEvent.keyboard('{End}')
      expect(group.value).toBe('lifetime')
      // Wraps around.
      await userEvent.keyboard('{ArrowRight}')
      expect(document.activeElement).toBe(tabs[0])
      expect(group.value).toBe('monthly')
      await userEvent.keyboard('{ArrowLeft}')
      expect(group.value).toBe('lifetime')
      await userEvent.keyboard('{Home}')
      expect(group.value).toBe('monthly')
      // Up and down belong to the page in a horizontal list.
      await userEvent.keyboard('{ArrowDown}')
      expect(group.value).toBe('monthly')
    })

    test('one tab stop: the selected tab', async () => {
      const { tabs } = setup({ attributes: 'value="yearly"' })
      await mounted(tabs[0]!)
      expect(tabs.map((tab) => tab.getAttribute('tabindex'))).toEqual(['-1', '0', '-1'])
    })

    test('keyboard changes fire change', async () => {
      const { group, tabs } = setup()
      await mounted(tabs[0]!)
      tabs[0]!.focus()
      const changed = oneEvent(group, 'change')
      await userEvent.keyboard('{ArrowRight}')
      expect(((await changed) as CustomEvent).detail).toEqual({ value: 'yearly', previous: 'monthly' })
    })

    test('arrows skip disabled tabs', async () => {
      const { group, tabs } = setup({}, (parts) => (parts.tabs[1]!.disabled = true))
      await mounted(tabs[0]!)
      tabs[0]!.focus()
      await userEvent.keyboard('{ArrowRight}')
      expect(group.value).toBe('lifetime')
    })

    test('arrows reach aria-disabled tabs without selecting them', async () => {
      const { group, tabs } = setup({}, (parts) => parts.tabs[1]!.setAttribute('aria-disabled', 'true'))
      await mounted(tabs[0]!)
      tabs[0]!.focus()
      await userEvent.keyboard('{ArrowRight}')
      expect(document.activeElement).toBe(tabs[1])
      expect(group.value).toBe('monthly')
      await userEvent.keyboard('{ArrowRight}')
      expect(group.value).toBe('lifetime')
    })

    test('right to left: ArrowRight goes to the previous tab', async () => {
      const { group, tabs } = setup({ attributes: 'dir="rtl"' })
      await mounted(tabs[0]!)
      tabs[0]!.focus()
      await userEvent.keyboard('{ArrowLeft}')
      expect(group.value).toBe('yearly')
      await userEvent.keyboard('{ArrowRight}')
      expect(group.value).toBe('monthly')
    })

    test('vertical: up and down, aria-orientation and the vertical state', async () => {
      const { group, tabs, query } = setup({ attributes: 'orientation="vertical"' })
      await mounted(tabs[0]!)
      expect(query('[role="tablist"]').getAttribute('aria-orientation')).toBe('vertical')
      expect(group.matches(':state(vertical)')).toBe(true)
      tabs[0]!.focus()

      await userEvent.keyboard('{ArrowRight}')
      expect(group.value).toBe('monthly')
      await userEvent.keyboard('{ArrowDown}')
      expect(group.value).toBe('yearly')
      await userEvent.keyboard('{ArrowUp}')
      expect(group.value).toBe('monthly')

      group.orientation = 'horizontal'
      await expect.poll(() => query('[role="tablist"]').hasAttribute('aria-orientation')).toBe(false)
      expect(group.matches(':state(vertical)')).toBe(false)
    })

    test('manual activation: arrows move focus, Enter and Space select', async () => {
      const { group, tabs } = setup({ attributes: 'activation="manual"' })
      await mounted(tabs[0]!)
      tabs[0]!.focus()

      await userEvent.keyboard('{ArrowRight}')
      expect(document.activeElement).toBe(tabs[1])
      expect(group.value).toBe('monthly')
      expect(tabs[1]!.getAttribute('tabindex')).toBe('0')

      await userEvent.keyboard('{Enter}')
      expect(group.value).toBe('yearly')

      await userEvent.keyboard('{ArrowRight}')
      await userEvent.keyboard(' ')
      expect(group.value).toBe('lifetime')
    })

    test('manual activation: focus leaving the list returns the tab stop to the selected tab', async () => {
      const { tabs, panels } = setup({ attributes: 'activation="manual"' })
      await mounted(tabs[0]!)
      tabs[0]!.focus()
      await userEvent.keyboard('{ArrowRight}')
      expect(tabs[1]!.getAttribute('tabindex')).toBe('0')

      await userEvent.keyboard('{Tab}')
      expect(document.activeElement).toBe(panels[0])
      expect(tabs[0]!.getAttribute('tabindex')).toBe('0')
      expect(tabs[1]!.getAttribute('tabindex')).toBe('-1')
    })

    test('tabs that are not buttons select with Enter and Space', async () => {
      const { container } = render(`
        <tab-group activation="manual">
          <div role="tablist" aria-label="Views"><span role="tab">List</span><span role="tab">Board</span></div>
          <div>List view</div>
          <div>Board view</div>
        </tab-group>
      `)
      const group = container.querySelector<Tabs>('tab-group')!
      const [list, board] = [...container.querySelectorAll<HTMLElement>('[role="tab"]')] as [HTMLElement, HTMLElement]
      await mounted(list)
      list.focus()
      await userEvent.keyboard('{ArrowRight}')
      expect(document.activeElement).toBe(board)
      await userEvent.keyboard(' ')
      expect(group.value).toBe('1')
      await expectNoA11yViolations(container)
    })
  })

  describe('commands', () => {
    test('--next, --prev and --go select tabs and keep their invokers in sync', async () => {
      const { container } = render(`
        <button type="button" commandfor="plans" command="--prev">Back</button>
        ${markup({ attributes: 'id="plans" instant' })}
        <button type="button" commandfor="plans" command="--next">Continue</button>
        <button type="button" commandfor="plans" command="--go" data-value="lifetime">See lifetime</button>
        <button type="button" commandfor="plans" command="--go" data-index="0">See monthly</button>
      `)
      const group = container.querySelector<Tabs>('tab-group')!
      await mounted(group.querySelector('button')!)
      const back = page.getByRole('button', { name: 'Back' })
      const next = page.getByRole('button', { name: 'Continue' })
      const changes = vi.fn()
      group.addEventListener('change', changes)

      await expect.element(back).toHaveAttribute('aria-disabled', 'true')
      await expect.element(page.getByRole('button', { name: 'See monthly' })).toHaveAttribute('aria-current', 'true')

      await userEvent.click(next)
      expect(group.value).toBe('yearly')
      await expect.element(back).not.toHaveAttribute('aria-disabled')

      await userEvent.click(page.getByRole('button', { name: 'See lifetime' }))
      expect(group.value).toBe('lifetime')
      await expect.element(next).toHaveAttribute('aria-disabled', 'true')
      await expect.element(page.getByRole('button', { name: 'See lifetime' })).toHaveAttribute('aria-current', 'true')

      // --next stops at the end: no wrap. (Playwright won't click an aria-disabled button.)
      ;((await next.findElement()) as HTMLButtonElement).click()
      await nextFrame()
      expect(group.value).toBe('lifetime')

      await userEvent.click(back)
      expect(group.value).toBe('yearly')
      expect(changes).toHaveBeenCalledTimes(3)
    })
  })

  test('invokers added after the group are synced when they arrive', async () => {
    const { group, tabs, container } = setup({ attributes: 'id="late" value="lifetime"' })
    await mounted(tabs[0]!)
    const next = Object.assign(document.createElement('button'), { type: 'button', textContent: 'Next' })
    next.setAttribute('commandfor', 'late')
    next.setAttribute('command', '--next')
    container.append(next)
    await expect.poll(() => next.getAttribute('aria-disabled')).toBe('true')
    group.value = 'monthly'
    await expect.poll(() => next.hasAttribute('aria-disabled')).toBe(false)
  })

  describe('find in page', () => {
    test('beforematch on a hidden panel selects its tab', async () => {
      const { group, tabs, panels } = setup()
      await mounted(tabs[0]!)
      const changed = oneEvent(group, 'change')

      panels[2]!.dispatchEvent(new Event('beforematch', { bubbles: true }))

      expect(((await changed) as CustomEvent).detail).toEqual({ value: 'lifetime', previous: 'monthly' })
      expect(tabs[2]!.getAttribute('aria-selected')).toBe('true')
      expect(panels[2]!.hidden).toBe(false)
      expect(panels[0]!.getAttribute('hidden')).toBe('until-found')
    })

    test('beforematch from a nested group only selects that group', async () => {
      const { container } = render(`
        <tab-group>
          <div role="tablist" aria-label="Outer"><button type="button">One</button><button type="button">Two</button></div>
          <div>
            <tab-group>
              <div role="tablist" aria-label="Inner"><button type="button">A</button><button type="button">B</button></div>
              <div>Inner A</div>
              <div>Inner B</div>
            </tab-group>
          </div>
          <div>Outer two</div>
        </tab-group>
      `)
      const [outer, inner] = [...container.querySelectorAll<Tabs>('tab-group')] as [Tabs, Tabs]
      await mounted(inner.querySelector('button')!)
      await mounted(outer.querySelector('button')!)
      inner.querySelectorAll('tab-group > div')[2]!.dispatchEvent(new Event('beforematch', { bubbles: true }))
      await expect.poll(() => inner.value).toBe('1')
      expect(outer.value).toBe('0')
    })

    test('without hidden="until-found" support, inactive panels use plain hidden', async () => {
      const descriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'onbeforematch')
      if (!descriptor) return
      Reflect.deleteProperty(HTMLElement.prototype, 'onbeforematch')
      try {
        const { tabs, panels } = setup({ attributes: 'instant' })
        await mounted(tabs[0]!)
        expect(panels[1]!.getAttribute('hidden')).toBe('')
        await userEvent.click(tabs[1]!)
        expect(panels[1]!.hasAttribute('hidden')).toBe(false)
        expect(panels[0]!.getAttribute('hidden')).toBe('')
      } finally {
        Object.defineProperty(HTMLElement.prototype, 'onbeforematch', descriptor)
      }
    })
  })

  describe('hash sync', () => {
    const start = location.href
    afterEach(() => history.replaceState(history.state, '', start))

    function setHash(hash: string) {
      const url = new URL(location.href)
      url.hash = hash
      history.replaceState(history.state, '', url)
    }

    test('selects the tab the hash names on load, without change', async () => {
      setHash('yearly')
      const { group, tabs } = setup({ attributes: 'sync="hash" value="lifetime"' })
      const changes = vi.fn()
      group.addEventListener('change', changes)
      await mounted(tabs[0]!)
      expect(group.value).toBe('yearly')
      expect(changes).not.toHaveBeenCalled()
    })

    test('writes the selected tab to the hash without scrolling or history entries', async () => {
      const { tabs } = setup({ attributes: 'sync="hash" instant' })
      await mounted(tabs[0]!)
      const length = history.length
      const scroll = scrollY
      await userEvent.click(tabs[2]!)
      expect(location.hash).toBe('#lifetime')
      expect(history.length).toBe(length)
      expect(scrollY).toBe(scroll)
    })

    test('uses the panel id for tabs without a value, and follows hashchange', async () => {
      const { group, tabs, panels } = setup({ attributes: 'sync="hash" instant', values: false })
      panels[1]!.id = 'yearly-panel'
      await mounted(tabs[0]!)
      await userEvent.click(tabs[1]!)
      expect(location.hash).toBe('#yearly-panel')

      const changed = oneEvent(group, 'change')
      setHash(panels[2]!.id)
      window.dispatchEvent(new HashChangeEvent('hashchange'))
      await changed
      expect(group.value).toBe('2')

      // A hash naming something inside a panel selects that panel.
      const target = document.createElement('span')
      target.id = 'deep-link'
      panels[0]!.append(target)
      setHash('deep-link')
      window.dispatchEvent(new HashChangeEvent('hashchange'))
      await expect.poll(() => group.value).toBe('0')
    })

    test('a fragment link into a panel, followed before the group mounts, opens its tab without sync', async () => {
      const { group, tabs, panels } = setup({}, (parts) => {
        const target = document.createElement('span')
        target.id = 'deep-before-mount'
        parts.panels[2]!.append(target)
        // What the browser does when it follows the link: reveal the panel.
        parts.panels[2]!.removeAttribute('hidden')
        setHash('deep-before-mount')
      })
      await mounted(tabs[0]!)
      expect(group.value).toBe('lifetime')
      expect(panels[2]!.hidden).toBe(false)
      expect(panels[0]!.getAttribute('hidden')).toBe('until-found')
      // Without sync, a hash naming a value is not the group's.
      setHash('yearly')
      const other = setup()
      await mounted(other.tabs[0]!)
      expect(other.group.value).toBe('monthly')
    })

    test('without sync the hash is left alone', async () => {
      const { tabs } = setup({ attributes: 'instant' })
      await mounted(tabs[0]!)
      await userEvent.click(tabs[1]!)
      expect(location.hash).toBe(new URL(start).hash)
    })
  })

  describe('swipe', () => {
    const WIDTH = 320
    const pagerStyle = `inline-size: ${WIDTH}px`

    function swipeSetup(attributes = 'swipe="always"') {
      const result = setup({ attributes, panels: 'container', style: pagerStyle })
      const pager = result.query('[data-part="panels"]')
      for (const panel of result.panels) panel.style.blockSize = '120px'
      return { ...result, pager }
    }

    test('turns the panels container into a pager that follows the selected tab', async () => {
      const { group, tabs, panels, pager } = swipeSetup()
      await mounted(tabs[0]!)
      await expect.poll(() => group.matches(':state(swipe)')).toBe(true)
      expect(getComputedStyle(pager).scrollSnapType).toContain('mandatory')
      expect(pager.scrollWidth).toBeGreaterThanOrEqual(WIDTH * 3)
      // Inactive pages keep their box (until-found) so the pager keeps its geometry.
      expect(panels[1]!.getAttribute('hidden')).toBe('until-found')
      expect(Math.round(panels[1]!.getBoundingClientRect().width)).toBe(WIDTH)

      const settled = scrollEnd(pager, { timeout: 3000 })
      await userEvent.click(tabs[2]!)
      await settled
      await expect.poll(() => Math.round(pager.scrollLeft)).toBe(WIDTH * 2)
      await expect.poll(() => group.matches(':state(swiping)'), { timeout: 3000 }).toBe(false)
      expect(panels[2]!.hidden).toBe(false)
    })

    test('starts on the selected tab and selects the page it rests on', async () => {
      const { group, tabs, pager } = swipeSetup('swipe="always" value="yearly"')
      await mounted(tabs[0]!)
      await expect.poll(() => Math.round(pager.scrollLeft)).toBe(WIDTH)

      // A wheel (or touch) gesture moves the pager: the page it rests on selects its tab.
      const changed = oneEvent(group, 'change')
      pager.dispatchEvent(new WheelEvent('wheel', { deltaX: 400, bubbles: true }))
      pager.scrollTo({ left: WIDTH * 2, behavior: 'instant' })
      const event = (await changed) as CustomEvent
      expect(event.detail).toEqual({ value: 'lifetime', previous: 'yearly' })
      expect(tabs[2]!.getAttribute('aria-selected')).toBe('true')
    })

    test('a re-snap nobody asked for (a resize) keeps the selected page', async () => {
      const { group, tabs, pager } = swipeSetup('swipe="always" value="yearly"')
      await mounted(tabs[0]!)
      await expect.poll(() => Math.round(pager.scrollLeft)).toBe(WIDTH)
      const changes = vi.fn()
      group.addEventListener('change', changes)

      pager.scrollTo({ left: WIDTH * 2, behavior: 'instant' })
      await scrollEnd(pager, { timeout: 1000 })
      await expect.poll(() => Math.round(pager.scrollLeft)).toBe(WIDTH)
      expect(group.value).toBe('yearly')
      expect(changes).not.toHaveBeenCalled()
    })

    test('a press, a key or a wheel that scrolls nothing never turns a later re-snap into a page change', async () => {
      const { group, tabs, pager, panels } = swipeSetup('swipe="always" value="yearly"')
      await mounted(tabs[0]!)
      await expect.poll(() => Math.round(pager.scrollLeft)).toBe(WIDTH)
      const input = document.createElement('input')
      panels[1]!.append(input)
      const changes = vi.fn()
      group.addEventListener('change', changes)
      const text = panels[1]!.querySelector('p')!

      text.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'mouse' }))
      text.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerType: 'mouse' }))
      input.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'ArrowLeft' }))
      pager.dispatchEvent(new WheelEvent('wheel', { deltaY: 300, bubbles: true }))
      await new Promise((resolve) => setTimeout(resolve, 400))

      pager.scrollTo({ left: WIDTH * 2, behavior: 'instant' })
      await scrollEnd(pager, { timeout: 1000 })
      await expect.poll(() => Math.round(pager.scrollLeft)).toBe(WIDTH)
      expect(group.value).toBe('yearly')

      // Keys pressed in a text field never scroll the pager, however soon the re-snap comes.
      input.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'ArrowLeft' }))
      pager.scrollTo({ left: 0, behavior: 'instant' })
      await scrollEnd(pager, { timeout: 1000 })
      await expect.poll(() => Math.round(pager.scrollLeft)).toBe(WIDTH)
      expect(group.value).toBe('yearly')
      expect(changes).not.toHaveBeenCalled()
    })

    test('a far tab jumps next to its page and slides the last one, without passing tabs', async () => {
      const result = setup({ attributes: 'swipe="always"', panels: 'container', style: pagerStyle, count: 4 })
      const pager = result.query('[data-part="panels"]')
      for (const panel of result.panels) panel.style.blockSize = '120px'
      const { group, tabs } = result
      await mounted(tabs[0]!)
      await expect.poll(() => group.matches(':state(swipe)')).toBe(true)
      const changes = vi.fn()
      group.addEventListener('change', changes)
      const positions: number[] = []
      pager.addEventListener('scroll', () => positions.push(Math.round(pager.scrollLeft)))

      await userEvent.click(tabs[3]!)
      await expect.poll(() => Math.round(pager.scrollLeft), { timeout: 3000 }).toBe(WIDTH * 3)
      await expect.poll(() => group.matches(':state(swiping)'), { timeout: 3000 }).toBe(false)
      expect(group.value).toBe('team')
      expect(changes).toHaveBeenCalledTimes(1)
      // Page 1 is never on screen: the pager starts next to page 3.
      expect(positions.every((position) => position >= WIDTH * 2)).toBe(true)
    })

    test('neighbors render while the pager moves', async () => {
      const { group, tabs, panels, pager } = swipeSetup()
      await mounted(tabs[0]!)
      await expect.poll(() => group.matches(':state(swipe)')).toBe(true)
      // Desktop Firefox has no TouchEvent constructor; the listeners only read the type.
      pager.dispatchEvent(new Event('touchstart', { bubbles: true }))
      expect(group.matches(':state(swiping)')).toBe(true)
      expect(getComputedStyle(panels[1]!).contentVisibility).toBe('visible')
      // Only neighbors: a swipe can't reach further.
      expect(getComputedStyle(panels[2]!).contentVisibility).toBe('hidden')
      pager.dispatchEvent(new Event('touchend', { bubbles: true }))
      await expect.poll(() => group.matches(':state(swiping)'), { timeout: 3000 }).toBe(false)
      expect(getComputedStyle(panels[1]!).contentVisibility).toBe('hidden')
    })

    test('a touch swipe pages and selects the next tab', { retry: 2 }, async () => {
      const { group, tabs, pager } = swipeSetup()
      await mounted(tabs[0]!)
      await expect.poll(() => group.matches(':state(swipe)')).toBe(true)
      const settled = scrollEnd(pager, { timeout: 3000 })
      const input = await swipe(pager, { dx: -200, steps: 8, duration: 150 })
      // Mouse drags don't scroll natively: only real touch (Chromium) pages here.
      if (input !== 'touch') return
      await settled
      await expect.poll(() => group.value, { timeout: 3000 }).toBe('yearly')
    })

    test('is off on fine pointers by default, and on coarse ones', async () => {
      const fine = swipeSetup('swipe')
      await mounted(fine.tabs[0]!)
      expect(fine.group.matches(':state(swipe)')).toBe(false)
      fine.unmount()

      emulate((query) => (query.includes('pointer: coarse') ? true : undefined))
      const coarse = swipeSetup('swipe')
      await mounted(coarse.tabs[0]!)
      await expect.poll(() => coarse.group.matches(':state(swipe)')).toBe(true)

      coarse.group.swipe = 'none'
      await expect.poll(() => coarse.group.matches(':state(swipe)')).toBe(false)
      expect(coarse.panels[1]!.getAttribute('hidden')).toBe('until-found')
    })

    test('without hidden="until-found", inactive pages are hidden from assistive tech instead', async () => {
      const descriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'onbeforematch')
      if (!descriptor) return
      Reflect.deleteProperty(HTMLElement.prototype, 'onbeforematch')
      try {
        const { container, group, tabs, panels } = swipeSetup()
        await mounted(tabs[0]!)
        await expect.poll(() => group.matches(':state(swipe)')).toBe(true)
        expect(panels[1]!.hasAttribute('hidden')).toBe(false)
        expect(panels[1]!.getAttribute('aria-hidden')).toBe('true')
        expect(getComputedStyle(panels[1]!).visibility).toBe('hidden')
        expect(panels[0]!.hasAttribute('aria-hidden')).toBe(false)
        await expectNoA11yViolations(container)
      } finally {
        Object.defineProperty(HTMLElement.prototype, 'onbeforematch', descriptor)
      }
    })

    test('has no accessibility violations', async () => {
      const { container, group, tabs } = swipeSetup()
      await mounted(tabs[0]!)
      await expect.poll(() => group.matches(':state(swipe)')).toBe(true)
      await expectNoA11yViolations(container)
    })
  })

  describe('transitions', () => {
    test('a click runs a directional view transition with the panel named tab-panel', async () => {
      const { group, tabs, panels } = setup()
      await mounted(tabs[0]!)
      const scoped = 'startViewTransition' in Element.prototype
      const start = vi.spyOn(scoped ? (group as unknown as { startViewTransition: () => ViewTransition }) : document, 'startViewTransition')

      await userEvent.click(tabs[2]!)

      expect(start).toHaveBeenCalledTimes(1)
      const argument = start.mock.calls[0]![0] as unknown as StartViewTransitionOptions
      const hasTypes = typeof ViewTransition !== 'undefined' && 'types' in ViewTransition.prototype
      if (hasTypes) expect(argument.types).toEqual(['tab-group', 'forward'])
      expect(group.matches(':state(transitioning)')).toBe(true)
      await expect.poll(() => panels[2]!.hidden).toBe(false)
      await expect.poll(() => group.matches(':state(transitioning)'), { timeout: 3000 }).toBe(false)

      start.mockClear()
      await userEvent.click(tabs[0]!)
      if (hasTypes) expect((start.mock.calls[0]![0] as unknown as StartViewTransitionOptions).types).toEqual(['tab-group', 'back'])
    })

    test('the visible panel carries the view-transition name only while transitioning', async () => {
      const { group, tabs, panels } = setup()
      await mounted(tabs[0]!)
      expect(getComputedStyle(panels[0]!).viewTransitionName).toBe('none')
      await userEvent.click(tabs[1]!)
      expect(group.matches(':state(transitioning)')).toBe(true)
      // The old panel before the update, the new one after it: only ever the visible one.
      const names = panels.map((panel) => getComputedStyle(panel).viewTransitionName)
      const visible = panels.findIndex((panel) => !panel.hidden)
      expect(names[visible]).toBe('tab-panel')
      expect(names.filter((name) => name === 'tab-panel')).toHaveLength(1)
      await expect.poll(() => group.matches(':state(transitioning)'), { timeout: 3000 }).toBe(false)
      expect(getComputedStyle(panels[1]!).viewTransitionName).toBe('none')
    })

    test('keyboard, reduced motion and instant switch instantly', async () => {
      const keyboard = setup()
      await mounted(keyboard.tabs[0]!)
      keyboard.tabs[0]!.focus()
      await userEvent.keyboard('{ArrowRight}')
      expect(keyboard.group.matches(':state(transitioning)')).toBe(false)
      expect(keyboard.panels[1]!.hidden).toBe(false)

      const off = setup({ attributes: 'instant' })
      await mounted(off.tabs[0]!)
      await userEvent.click(off.tabs[1]!)
      expect(off.group.matches(':state(transitioning)')).toBe(false)
      expect(off.panels[1]!.hidden).toBe(false)

      emulate((query) => (query.includes('prefers-reduced-motion') ? query.includes('reduce') : undefined))
      const reduced = setup()
      await mounted(reduced.tabs[0]!)
      await userEvent.click(reduced.tabs[1]!)
      expect(reduced.group.matches(':state(transitioning)')).toBe(false)
      expect(reduced.panels[1]!.hidden).toBe(false)
    })

    test('--duration-tab: 0ms on the group switches instantly; a document transition gets the group values', async () => {
      const off = setup({ attributes: 'style="--duration-tab: 0ms"' })
      await mounted(off.tabs[0]!)
      await userEvent.click(off.tabs[1]!)
      expect(off.group.matches(':state(transitioning)')).toBe(false)
      expect(off.panels[1]!.hidden).toBe(false)

      const slow = setup({ attributes: 'style="--duration-tab: 1200ms; --tab-shift: 40px"' })
      await mounted(slow.tabs[0]!)
      await userEvent.click(slow.tabs[1]!)
      if ('startViewTransition' in Element.prototype || typeof document.startViewTransition !== 'function') return
      const rules = document.adoptedStyleSheets.flatMap((sheet) => [...sheet.cssRules].map((rule) => rule.cssText))
      expect(rules.some((rule) => rule.includes('1200ms') && rule.includes('40px') && rule.includes('view-transition'))).toBe(true)
    })

    test('stays interactive: a second click during a transition wins', async () => {
      const { group, tabs, panels } = setup()
      await mounted(tabs[0]!)
      await userEvent.click(tabs[1]!)
      await userEvent.click(tabs[2]!)
      expect(group.value).toBe('lifetime')
      await expect.poll(() => panels[2]!.hidden).toBe(false)
      await expect.poll(() => panels[1]!.getAttribute('hidden')).toBe('until-found')
      await expect.poll(() => group.matches(':state(transitioning)'), { timeout: 3000 }).toBe(false)
    })
  })

  describe('lifecycle', () => {
    test('keeps its selection across detach and reattach', async () => {
      const { container, group, tabs, panels } = setup({ attributes: 'instant' })
      await mounted(tabs[0]!)
      await userEvent.click(tabs[2]!)

      group.remove()
      await nextFrame()
      container.append(group)
      await nextFrame()

      expect(group.value).toBe('lifetime')
      await expect.element(tabs[2]!).toHaveAttribute('aria-selected', 'true')
      expect(panels[2]!.hidden).toBe(false)
      await userEvent.click(tabs[0]!)
      expect(group.value).toBe('monthly')
    })

    test('works without any CSS', async () => {
      const { tabs } = setup({ attributes: 'instant' })
      await mounted(tabs[0]!)
      // checkVisibility(): Playwright's WebKit heuristic counts content-visibility: hidden text as visible.
      const shown = (text: string) => page.getByText(text).element().checkVisibility()
      expect(shown('Monthly plan details')).toBe(true)
      expect(shown('Yearly plan details')).toBe(false)
      await userEvent.click(tabs[1]!)
      expect(shown('Yearly plan details')).toBe(true)
      expect(shown('Monthly plan details')).toBe(false)
    })
  })

  describe('accessibility', () => {
    test('has no violations, horizontal and vertical', async () => {
      const horizontal = setup()
      await mounted(horizontal.tabs[0]!)
      await expectNoA11yViolations(horizontal.container)
      await expect.element(page.getByRole('tab', { name: 'Monthly' })).toHaveAccessibleName('Monthly')
      await expect.element(page.getByRole('tabpanel', { name: 'Monthly' })).toHaveAccessibleName('Monthly')

      const vertical = setup({ attributes: 'orientation="vertical"', roles: false })
      await mounted(vertical.tabs[0]!)
      await expectNoA11yViolations(vertical.container)
    })
  })
})

