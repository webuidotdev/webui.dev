// One check of every field right before a form is sent. A `validate` rule can depend on things
// that change without an event on its control (a listener attached late, outside state), so the
// custom validity the field set at its last check may be stale by the time the form submits.
//
// A submit event only fires once the browser's own validation passed. The guard asks each field
// of that form to check again; when one now fails, the submit is stopped before any other
// listener sees it (as the browser does for a failed constraint) and requested again, so the
// browser runs its validation with the fresh messages: `invalid` events, focus on the first
// invalid control, and the form recipe's error summary.

/** Each started field: returns false when it is in `form` and its value is invalid. */
const fields = new Map<Element, (form: HTMLFormElement) => boolean>()
/** Forms being submitted again: their next submit isn't intercepted twice. */
const again = new WeakSet<HTMLFormElement>()

function guard(event: Event) {
  const form = event.target
  // explicit: `submitter` lives on SubmitEvent, which an Event listener doesn't narrow to
  const submitter = (event as SubmitEvent).submitter as HTMLButtonElement | null
  if (!(form instanceof HTMLFormElement) || form.noValidate || submitter?.formNoValidate) return
  let valid = true
  for (const check of fields.values()) valid = check(form) && valid
  if (valid) return
  event.preventDefault()
  event.stopImmediatePropagation()
  if (again.has(form)) return
  window.setTimeout(() => {
    again.add(form)
    try {
      form.requestSubmit(submitter?.form === form ? submitter : null)
    } finally {
      again.delete(form)
    }
  })
}

export function guardSubmit(host: Element, check: (form: HTMLFormElement) => boolean) {
  if (!fields.size) addEventListener('submit', guard, true)
  fields.set(host, check)
  return () => {
    fields.delete(host)
    if (!fields.size) removeEventListener('submit', guard, true)
  }
}
