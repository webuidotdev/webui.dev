// Browser-mode tests (Vitest + Playwright: Chromium, Firefox, WebKit, plus the polyfill project).
// Tests never import skins: behavior and accessibility must work without CSS.
import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest'
import { userEvent } from 'vitest/browser'
import { expectNoA11yViolations } from '@ui/test/axe'
import { fixture, oneEvent, render } from '@ui/test/fixture'
import type { CopyButton } from './schema'

type Copy = InstanceType<typeof CopyButton>

const markup = `
  <div>
    <pre><code id="snippet">  npx webui.dev init  </code></pre>
    <copy-button for="snippet">
      <button type="button" aria-label="Copy the install command">⧉</button>
      <span data-part="status"></span>
    </copy-button>
  </div>
`

afterEach(() => vi.restoreAllMocks())

describe('before definition', () => {
  test('keeps properties set before upgrade', async () => {
    const element = fixture('<copy-button><button type="button">Copy</button></copy-button>')
    Object.assign(element, { value: 'early', feedback: 500 })
    await import('./define')
    expect(customElements.get('copy-button')).toBeDefined()
    expect((element as Copy).value).toBe('early')
    expect((element as Copy).feedback).toBe(500)
  })
})

describe('copy-button', () => {
  beforeAll(async () => {
    await import('./define')
  })

  function setup(html = markup) {
    const rendered = render(html)
    const copy = rendered.query<Copy>('copy-button')
    const button = copy.querySelector('button')!
    const status = copy.querySelector<HTMLElement>('[data-part="status"]')
    return { copy, button, status }
  }

  test('copies the text of the element named by `for`, shows and announces the result, then clears it', async () => {
    const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue()
    const { copy, button, status } = setup()
    copy.feedback = 200
    const result = oneEvent<CustomEvent>(copy, 'copyresult')
    await userEvent.click(button)
    expect((await result).detail).toEqual({ text: 'npx webui.dev init', outcome: 'copied' })
    expect(writeText).toHaveBeenCalledWith('npx webui.dev init')
    expect(copy.matches(':state(copied)')).toBe(true)
    expect(status?.textContent).toBe('Copied')
    expect(status?.getAttribute('aria-hidden')).toBe('true')
    await expect.poll(() => document.querySelector('[role="status"]')?.textContent).toBe('Copied')
    await expect.poll(() => copy.matches(':state(copied)')).toBe(false)
    expect(status?.textContent).toBe('')
  })

  test('a value wins over `for`, and the --copy command copies from anywhere', async () => {
    const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue()
    const { copy } = setup(`
      <div>
        <copy-button id="order" value="ORDER-2048"><button type="button">Copy order</button></copy-button>
        <button type="button" commandfor="order" command="--copy">Copy from outside</button>
      </div>`)
    copy.setAttribute('for', 'nothing')
    await userEvent.click(document.querySelector<HTMLElement>('[command="--copy"]')!)
    await expect.poll(() => writeText.mock.calls).toEqual([['ORDER-2048']])
  })

  test('falls back to the selection, and reports a failure in the language of the page', async () => {
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new DOMException('denied', 'NotAllowedError'))
    vi.spyOn(document, 'execCommand').mockReturnValue(false)
    const { copy, button, status } = setup(`<div lang="fr">${markup}</div>`)
    const result = oneEvent<CustomEvent>(copy, 'copyresult')
    await userEvent.click(button)
    expect((await result).detail.outcome).toBe('selected')
    expect(copy.matches(':state(failed)')).toBe(true)
    expect(document.getSelection()?.toString().trim()).toBe('npx webui.dev init')
    await expect.poll(() => status?.textContent).toBe('Impossible de copier')
  })

  test('names an icon-only button in the page language', async () => {
    const { button: labelled } = setup(`<div lang="es"><copy-button value="x"><button type="button">Copiar enlace</button></copy-button></div>`)
    const { button: empty } = setup(`<div lang="es"><copy-button value="x"><button type="button"></button></copy-button></div>`)
    await expect.poll(() => empty.getAttribute('aria-label')).toBe('Copiar')
    expect(labelled.hasAttribute('aria-label')).toBe(false)
  })

  test('has no accessibility violations', async () => {
    const { copy } = setup()
    await expectNoA11yViolations(copy.parentElement!)
  })
})
