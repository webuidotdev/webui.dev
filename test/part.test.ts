// One part, without the rest of the library: what a person gets with `import 'webui.dev/press/menu'`.
import '../src/press/menu.ts'
import { expect, test } from 'vite-plus/test'
import { userEvent } from 'vite-plus/test/browser'

test('a part on its own brings the polyfills this browser needs', async () => {
  document.body.innerHTML = `<button commandfor="m" command="toggle-popover">Menu</button>
    <div id="m" popover><div focusgroup="menu"><button>Edit</button><button id="copy">Copy</button></div></div>`
  await expect.poll(() => 'commandForElement' in HTMLButtonElement.prototype).toBe(true)
  await expect.poll(() => 'interestForElement' in HTMLButtonElement.prototype).toBe(true)
  await expect.poll(() => document.querySelector<HTMLElement>('#m button')!.role ?? '').not.toBe('none')
  document.querySelector('button')!.focus()
  await userEvent.keyboard('{Enter}')
  await expect.poll(() => document.activeElement?.textContent).toBe('Edit')
  await userEvent.keyboard('{ArrowDown}')
  await expect.poll(() => document.activeElement?.id).toBe('copy')
})
