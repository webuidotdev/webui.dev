// Browser-mode tests (Vitest + Playwright: Chromium, Firefox, WebKit, plus the polyfill project).
// navigator.share is stubbed: a real share sheet would block the run.
import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest'
import { userEvent } from 'vitest/browser'
import { expectNoA11yViolations } from '@ui/test/axe'
import { fixture, oneEvent, render } from '@ui/test/fixture'
import type { ShareButton } from './schema'

type Share = InstanceType<typeof ShareButton>

afterEach(() => {
  vi.restoreAllMocks()
  // The stubs are own properties that shadow the prototype's.
  delete (navigator as { share?: unknown }).share
  delete (navigator as { canShare?: unknown }).canShare
})

/** Shadows navigator.share() (undefined: no share sheet) for the next element that connects. */
function stubShare(impl?: (data: ShareData) => Promise<void>) {
  const share = impl && vi.fn(impl)
  Object.defineProperty(navigator, 'share', { value: share, configurable: true })
  Object.defineProperty(navigator, 'canShare', { value: share && (() => true), configurable: true })
  return share!
}

describe('before definition', () => {
  test('keeps properties set before upgrade', async () => {
    const element = fixture('<share-button><button type="button">Share</button></share-button>')
    Object.assign(element, { url: '/early', shareTitle: 'Early' })
    await import('./define')
    expect(customElements.get('share-button')).toBeDefined()
    expect((element as Share).url).toBe('/early')
    expect((element as Share).shareTitle).toBe('Early')
  })
})

describe('share-button', () => {
  beforeAll(async () => {
    await import('./define')
  })

  function setup(html = '<share-button url="/docs" share-title="Docs" text="Read this"><button type="button">Share</button><span data-part="status"></span></share-button>') {
    const rendered = render(html)
    const share = rendered.query<Share>('share-button')
    return { share, button: share.querySelector('button')!, status: share.querySelector<HTMLElement>('[data-part="status"]') }
  }

  test('opens the share sheet with a resolved URL, the title and the text', async () => {
    const sheet = stubShare(async () => {})
    const { share, button } = setup()
    expect(share.matches(':state(unsupported)')).toBe(false)
    const result = oneEvent<CustomEvent>(share, 'shareresult')
    await userEvent.click(button)
    const url = new URL('/docs', document.baseURI).href
    expect((await result).detail).toEqual({ outcome: 'shared', url })
    expect(sheet).toHaveBeenCalledWith({ url, title: 'Docs', text: 'Read this' })
    expect(share.matches(':state(copied)')).toBe(false)
  })

  test('a closed sheet is canceled and shows nothing', async () => {
    stubShare(() => Promise.reject(new DOMException('closed', 'AbortError')))
    const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue()
    const { share, button, status } = setup()
    const result = oneEvent<CustomEvent>(share, 'shareresult')
    await userEvent.click(button)
    expect((await result).detail.outcome).toBe('canceled')
    expect(writeText).not.toHaveBeenCalled()
    expect(status?.textContent).toBe('')
  })

  test('without a share sheet it copies the link and says so in the page language', async () => {
    stubShare()
    const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue()
    const { share, button, status } = setup('<div lang="uk"><share-button><button type="button">Share</button><span data-part="status"></span></share-button></div>')
    expect(share.matches(':state(unsupported)')).toBe(true)
    const result = oneEvent<CustomEvent>(share, 'shareresult')
    await userEvent.click(button)
    expect((await result).detail).toEqual({ outcome: 'copied', url: location.href })
    expect(writeText).toHaveBeenCalledWith(location.href)
    expect(share.matches(':state(copied)')).toBe(true)
    await expect.poll(() => status?.textContent).toBe('Посилання скопійовано')
  })

  test('the --share command shares, and an unnamed button gets a name', async () => {
    const sheet = stubShare(async () => {})
    render('<div lang="fr"><share-button id="page-share"><button type="button"></button></share-button><button type="button" commandfor="page-share" command="--share">Partager la page</button></div>')
    const inner = document.querySelector<HTMLButtonElement>('#page-share > button')!
    await expect.poll(() => inner.getAttribute('aria-label')).toBe('Partager')
    await userEvent.click(document.querySelector<HTMLElement>('[command="--share"]')!)
    await expect.poll(() => sheet.mock.calls.length).toBe(1)
  })

  test('has no accessibility violations', async () => {
    const { share } = setup()
    await expectNoA11yViolations(share)
  })
})
