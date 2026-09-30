// Toast stack: one region for the whole app, and the three kinds of toast most apps need.
// Saving shows a promise toast that turns into the result; removing something offers Undo (a
// toast with an action stays until you act on it or dismiss it); a failure stays until dismissed.
// Copy link needs no script: its button runs the region's --toast command with data attributes.
// Replace the timeouts with your own requests.
const region = document.getElementById('toast-stack')
await customElements.whenDefined('toast-region')

const request = (ok, value) =>
  new Promise((resolve, reject) => setTimeout(() => (ok ? resolve(value) : reject(new Error('The server did not respond.'))), 1200))

document.querySelector('[data-toast-save]')?.addEventListener('click', () => {
  region.show({
    promise: request(true, new Date()),
    loading: 'Saving…',
    success: (date) => ({ title: 'Roadmap saved', description: `Version of ${date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}.` }),
    error: (error) => ({ title: 'Could not save', description: error.message }),
  })
})

for (const button of document.querySelectorAll('[data-toast-remove]')) {
  button.addEventListener('click', () => {
    const item = button.closest('li')
    if (!item) return
    // The button that had focus is going: keep focus in the list, on the nearest milestone still
    // shown (the next one, else the one before), or on Publish when none is left.
    if (item.contains(document.activeElement)) {
      const rest = [...item.parentElement.children].filter((other) => other !== item && !other.hidden)
      const next = rest.find((other) => item.compareDocumentPosition(other) & Node.DOCUMENT_POSITION_FOLLOWING) ?? rest.at(-1)
      ;(next?.querySelector('button') ?? document.querySelector('[data-toast-publish]'))?.focus()
    }
    item.hidden = true
    region.show({
      title: 'Milestone removed',
      description: item.querySelector('span')?.textContent ?? '',
      action: {
        label: 'Undo',
        onClick: () => {
          item.hidden = false
          item.querySelector('button')?.focus()
        },
      },
    })
  })
}

document.querySelector('[data-toast-publish]')?.addEventListener('click', () => {
  region.show({
    promise: request(false),
    loading: 'Publishing…',
    success: 'Published',
    error: (error) => ({ title: 'Could not publish', description: error.message }),
  })
})
