// A promise-based confirm() on the page's #confirm-dialog. Text goes in with textContent only.
const dialog = () => document.getElementById('confirm-dialog')

/**
 * Asks before an action that can't be undone. Resolves true for the confirm button, false for
 * Cancel, Escape or the back gesture. Questions asked while one is open wait their turn.
 * @param {{ title: string, message?: string, confirm?: string, cancel?: string, tone?: 'danger' | 'accent' }} options
 * @returns {Promise<boolean>}
 */
export function confirmAction({ title, message = '', confirm = 'Confirm', cancel = 'Cancel', tone = 'accent' }) {
  const answer = queue.then(() => ask({ title, message, confirm, cancel, tone }))
  queue = answer.catch(() => false)
  return answer
}

let queue = Promise.resolve(false)

function ask({ title, message, confirm, cancel, tone }) {
  const element = dialog()
  if (!element) return Promise.reject(new Error('confirm-dialog: put the #confirm-dialog markup in the page'))
  element.querySelector('.confirm-dialog-title').textContent = title
  const text = element.querySelector('.confirm-dialog-message')
  text.textContent = message
  text.hidden = !message
  const yes = element.querySelector('.confirm-dialog-confirm')
  yes.textContent = confirm
  // The tone is a class: the dialog is reused, so the previous call's tone goes first.
  yes.classList.remove('accent', 'danger')
  yes.classList.add(tone)
  element.querySelector('.confirm-dialog-cancel').textContent = cancel
  element.returnValue = ''
  return new Promise((resolve) => {
    element.addEventListener('close', () => resolve(element.returnValue === 'confirm'), { once: true })
    element.showModal()
  })
}
