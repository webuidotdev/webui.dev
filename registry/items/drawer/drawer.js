// Optional: following a link in the drawer closes it, with its animation, and marks the link
// as the current page. Pages that navigate for real get the same close from the new page.
for (const dialog of document.querySelectorAll('dialog.drawer')) {
  dialog.addEventListener('click', (event) => {
    const link = event.target instanceof Element ? event.target.closest('a[href]') : null
    if (!link || event.defaultPrevented || !dialog.open) return
    // A modified click or a new-tab link opens elsewhere: this page and its drawer stay as they are.
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || link.target === '_blank') return
    for (const current of dialog.querySelectorAll('[aria-current="page"]')) current.removeAttribute('aria-current')
    link.setAttribute('aria-current', 'page')
    if (typeof dialog.requestClose === 'function') dialog.requestClose()
    else dialog.close()
  })
}
