// Browser-mode tests (Vitest + Playwright: Chromium, Firefox, WebKit, plus the polyfill project).
// Tests never import skins: behavior and accessibility must work without CSS.
// Coverage checklist (docs/contracts/element-api.md §9): properties before upgrade,
// attribute <-> property, every command, every event, keyboard map, ARIA, forms
// (value-bearing elements), detach/reattach, no-CSS behavior, axe.
// Template: the _template folder is excluded from runs; `UI_TEST_TEMPLATE=1` includes it.
import { beforeAll, describe, expect, test } from 'vitest'
import { page, userEvent } from 'vitest/browser'
import { expectNoA11yViolations } from '@ui/test/axe'
import { fixture, oneEvent, render } from '@ui/test/fixture'
import type { ExampleElement } from './schema'

type Example = InstanceType<typeof ExampleElement>

const markup = `
  <example-element>
    <button type="button">Details</button>
    <div data-part="panel">Panel content</div>
  </example-element>
`

// Runs first: the element is still undefined here, so this checks the upgrade path.
describe('before definition', () => {
  test('keeps properties set before upgrade', async () => {
    const element = fixture(markup)
    Object.assign(element, { open: true })

    await import('./define')

    expect(customElements.get('example-element')).toBeDefined()
    expect((element as Example).open).toBe(true)
    await expect.element(element).toHaveAttribute('open')
  })
})

describe('example-element', () => {
  beforeAll(async () => {
    await import('./define')
  })

  test('reflects open between attribute and property', async () => {
    const element = fixture<Example>(markup)

    element.open = true
    await expect.element(element).toHaveAttribute('open')

    element.removeAttribute('open')
    expect(element.open).toBe(false)
  })

  test('toggles from its button and keeps ARIA in sync', async () => {
    const { element } = render(markup)
    const button = page.getByRole('button', { name: 'Details' })

    await expect.element(button).toHaveAttribute('aria-expanded', 'false')
    await expect.element(page.getByText('Panel content')).not.toBeVisible()

    await userEvent.click(button)

    await expect.element(button).toHaveAttribute('aria-expanded', 'true')
    await expect.element(page.getByText('Panel content')).toBeVisible()
    expect(element.matches(':state(open)')).toBe(true)
  })

  test('runs --toggle from an invoker anywhere in the document', async () => {
    render(`
      <button type="button" commandfor="example-element-target" command="--toggle">More</button>
      <example-element id="example-element-target">
        <button type="button">Details</button>
        <div data-part="panel">Panel content</div>
      </example-element>
    `)
    const invoker = page.getByRole('button', { name: 'More' })

    await userEvent.click(invoker)

    await expect.element(page.getByText('Panel content')).toBeVisible()
    await expect.element(invoker).toHaveAttribute('aria-expanded', 'true')
  })

  test('beforetoggle can cancel opening; toggle does not bubble', async () => {
    const { container, element } = render(markup)
    const bubbled: Event[] = []
    container.addEventListener('toggle', (event) => bubbled.push(event))

    element.addEventListener('beforetoggle', (event) => event.preventDefault(), { once: true })
    await userEvent.click(page.getByRole('button', { name: 'Details' }))
    expect((element as Example).open).toBe(false)

    const toggled = oneEvent(element, 'toggle')
    await userEvent.click(page.getByRole('button', { name: 'Details' }))
    const event = await toggled

    expect(event).toBeInstanceOf(ToggleEvent)
    expect((event as ToggleEvent).newState).toBe('open')
    expect(bubbled).toHaveLength(0)
  })

  test('keyboard: Enter and Space on the button toggle', async () => {
    const { element } = render(markup)
    const button = page.getByRole('button', { name: 'Details' })

    ;(await button.findElement()).focus()
    await userEvent.keyboard('{Enter}')
    await expect.element(element).toHaveAttribute('open')

    await userEvent.keyboard(' ')
    await expect.element(element).not.toHaveAttribute('open')
  })

  test('keeps its state across detach and reattach', async () => {
    const { container, element } = render(markup)
    ;(element as Example).open = true

    element.remove()
    container.append(element)

    await expect.element(page.getByRole('button', { name: 'Details' })).toHaveAttribute('aria-expanded', 'true')
    expect(element.matches(':state(open)')).toBe(true)
  })

  test('has no accessibility violations', async () => {
    const { container } = render(markup)
    await expectNoA11yViolations(container)

    await userEvent.click(page.getByRole('button', { name: 'Details' }))
    await expectNoA11yViolations(container)
  })
})
