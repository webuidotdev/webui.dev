/**
 * Closes the popover when its form is submitted, and clears the form for next time. Native
 * validation still runs first: an empty reminder never gets here. Send the data where it
 * belongs before closing, for example with fetch().
 * Without this script the form submits to the page like any other form.
 */
for (const popover of document.querySelectorAll('pop-over.morph-popover')) {
  const form = popover.querySelector('form')
  form?.addEventListener('submit', (event) => {
    event.preventDefault()
    // const data = new FormData(form)
    popover.hidePopover()
    form.reset()
  })
}
