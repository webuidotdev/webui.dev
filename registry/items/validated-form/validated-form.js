/**
 * Error summary for every form with the class "validated-form".
 *
 * Each <form-field> shows its own message next to its control. After a failed submit, this
 * script lists those messages at the top of the form, one link per field, and moves focus to
 * the list instead of the browser's validation bubble. While a valid form is on its way to the
 * server, the submit button shows a spinner beside its label (and stays enabled).
 *
 * Without this script the form still validates natively, and every field still shows its message.
 */
let generated = 0
for (const form of document.querySelectorAll('form.validated-form')) enhance(form)

function enhance(form) {
  const summary = form.querySelector('.error-summary')
  const list = summary?.querySelector('.error-summary-list')
  let failed = new Set()

  // A blocked submit fires "invalid" on every failing control, then stops. Cancelling the events
  // replaces the browser's bubble with the summary, built once they have all arrived and each
  // field has written its message. A radio group counts once. checkValidity() fires "invalid"
  // too, but only a submit attempt marks the controls :user-invalid.
  form.addEventListener('invalid', (event) => {
    if (!event.target.matches(':user-invalid')) return
    event.preventDefault()
    if (failed.size === 0) setTimeout(report)
    failed.add(event.target.closest('form-field') ?? event.target)
  }, true)

  function report() {
    const fields = [...failed]
    failed = new Set()
    if (!summary || !list) {
      controlOf(fields[0])?.focus()
      return
    }
    list.replaceChildren(...fields.map((field) => {
      const control = controlOf(field)
      control.id ||= `validated-form-control-${++generated}`
      const link = document.createElement('a')
      link.href = `#${control.id}`
      link.textContent = field.querySelector?.('[data-part="error"]')?.textContent.trim() || control.validationMessage
      const item = document.createElement('li')
      item.append(link)
      return item
    }))
    summary.hidden = false
    summary.focus()
  }

  // A link focuses its control and brings the whole field, label included, into view.
  list?.addEventListener('click', (event) => {
    const link = event.target.closest('a[href^="#"]')
    const control = link && document.getElementById(decodeURIComponent(link.hash.slice(1)))
    if (!control) return
    event.preventDefault()
    control.focus({ preventScroll: true })
    ;(control.closest('form-field') ?? control).scrollIntoView({ block: 'center' })
  })

  form.addEventListener('submit', (event) => {
    if (summary) summary.hidden = true
    // The button that sent it; a submit from script (requestSubmit()) has none, so the default one.
    const button = event.submitter ?? form.querySelector('button:not([type]), [type="submit"]')
    // Only when nobody else took over the submit (a script sending it with fetch shows its own state).
    setTimeout(() => {
      if (!event.defaultPrevented && button) button.ariaBusy = 'true'
    })
  })

  // Back from the next page, the browser may show this one as it was left: not busy any more.
  addEventListener('pageshow', () => {
    for (const button of form.querySelectorAll('[aria-busy="true"]')) button.ariaBusy = null
  })
}

/** The control people focus in a field: its input, select or textarea. */
function controlOf(field) {
  if (!field?.matches?.('form-field')) return field
  return field.querySelector('input:not([type="hidden"]), select, textarea') ?? field
}
