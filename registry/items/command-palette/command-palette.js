/**
 * Runs the command palette: a chosen option runs its command and closes the dialog; an option
 * with data-page opens a nested page (Backspace or Escape on the empty field goes back).
 *
 * ⌘K (Ctrl+K elsewhere) comes from the button's aria-keyshortcuts. Start webui.dev/hotkeys
 * once in your app's entry module:
 *
 *   import { init } from 'webui.dev/hotkeys'
 *   init()
 *
 * Replace run() with your own commands.
 */
for (const dialog of document.querySelectorAll('dialog.command-palette')) {
  const palette = dialog.querySelector('combo-box')
  const input = palette?.querySelector('input')
  const list = palette?.querySelector('[data-part~="listbox"]')
  const crumb = dialog.querySelector('.command-palette-page')
  const back = dialog.querySelector('.command-palette-back')
  const result = document.querySelector(`output[for="${dialog.id}"]`)
  if (!palette || !input || !list) continue

  // The first page, kept to come back to.
  const home = [...list.childNodes].map((node) => node.cloneNode(true))
  let page = ''

  /** Empties the field the way typing would, so the list shows everything again. */
  const clearField = () => {
    input.value = ''
    input.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'deleteContent' }))
  }

  const show = (name) => {
    const template = name ? dialog.querySelector(`template[data-page="${name}"]`) : null
    if (name && !template) return
    page = name
    list.replaceChildren(...(template ? [template.content.cloneNode(true)] : home.map((node) => node.cloneNode(true))))
    if (crumb) {
      crumb.textContent = template?.dataset.title ?? ''
      crumb.hidden = !template
    }
    if (back) back.hidden = !template
    clearField()
  }

  const run = (value, option) => {
    if (value.startsWith('scheme:')) {
      const scheme = value.slice('scheme:'.length)
      if (scheme === 'system') document.documentElement.removeAttribute('data-color-scheme')
      else document.documentElement.setAttribute('data-color-scheme', scheme)
    } else if (value === 'copy-link') {
      navigator.clipboard?.writeText(location.href).catch(() => {})
    }
    if (result) result.textContent = `Ran “${option.querySelector('[data-part~="label"]')?.textContent ?? value}”`
  }

  palette.addEventListener('select', (event) => {
    // The field keeps the search, not the command's name.
    event.preventDefault()
    const { option, value } = event.detail
    if (option.dataset.page) return show(option.dataset.page)
    dialog.close()
    run(value, option)
  })

  // On a nested page, Backspace or Escape on the empty field goes back instead of closing.
  dialog.addEventListener(
    'keydown',
    (event) => {
      if (!page || event.target !== input || input.value !== '') return
      if (event.key !== 'Backspace' && event.key !== 'Escape') return
      event.preventDefault()
      event.stopPropagation()
      show('')
    },
    true,
  )

  // Every opening starts fresh, on the first page.
  dialog.addEventListener('close', () => {
    if (page) show('')
    else if (input.value) clearField()
  })
}
