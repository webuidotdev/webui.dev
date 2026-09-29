/**
 * Enhances every form with the class "validated-form":
 * - a field that matches :user-invalid gets aria-invalid and its message (#<id>-error) as a description;
 * - a submit with errors shows the error summary, one link per field, and moves focus to it
 *   instead of the browser's validation bubble.
 * Without this script the form still validates natively and the field messages still show.
 */
for (const form of document.querySelectorAll('form.validated-form')) enhance(form)

function enhance(form) {
  const summary = form.querySelector('.error-summary')
  const list = summary?.querySelector('.error-summary-list')
  let invalidControls = []

  const errorFor = control => document.getElementById(`${control.id}-error`)

  const sync = (control) => {
    if (!control.id || !control.willValidate) return
    const invalid = control.matches(':user-invalid')
    const error = errorFor(control)
    if (invalid) control.setAttribute('aria-invalid', 'true')
    else control.removeAttribute('aria-invalid')
    if (!error) return
    const ids = new Set(control.getAttribute('aria-describedby')?.split(/\s+/).filter(Boolean))
    if (invalid) ids.add(error.id)
    else ids.delete(error.id)
    if (ids.size > 0) control.setAttribute('aria-describedby', [...ids].join(' '))
    else control.removeAttribute('aria-describedby')
  }

  const report = () => {
    const controls = invalidControls
    invalidControls = []
    controls.forEach(sync)
    if (!summary || !list) {
      controls[0]?.focus()
      return
    }
    list.replaceChildren(...controls.map((control) => {
      const link = document.createElement('a')
      link.href = `#${control.id}`
      link.textContent = errorFor(control)?.textContent.trim() || control.validationMessage
      const item = document.createElement('li')
      item.append(link)
      return item
    }))
    summary.hidden = false
    summary.focus()
  }

  // A blocked submit fires "invalid" on every failing control, then stops. Cancelling the events
  // replaces the browser bubble with the summary, which is built once they have all arrived.
  form.addEventListener('invalid', (event) => {
    event.preventDefault()
    invalidControls.push(event.target)
    if (invalidControls.length === 1) setTimeout(report)
  }, true)

  for (const type of ['input', 'change', 'focusout']) {
    form.addEventListener(type, event => sync(event.target))
  }

  form.addEventListener('submit', () => {
    if (summary) summary.hidden = true
  })

  list?.addEventListener('click', (event) => {
    const link = event.target.closest('a[href^="#"]')
    const control = link && document.getElementById(decodeURIComponent(link.hash.slice(1)))
    if (!control) return
    event.preventDefault()
    control.focus({ preventScroll: true })
    ;(control.labels?.[0] ?? control).scrollIntoView({ block: 'center' })
  })
}
