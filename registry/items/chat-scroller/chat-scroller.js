// Chat scroller: with a keyboard, Enter sends and Shift+Enter starts a new line, which a textarea
// can't do on its own; on touch screens Enter adds a line and the Send button sends. The sent
// message joins the conversation and the view returns to the latest message, even if you had
// scrolled back. Replace the append with your own send; the scroll area follows any message you
// add to the list, and text you stream into the last one.
const touch = matchMedia('(pointer: coarse)')

for (const form of document.querySelectorAll('.chat-composer')) {
  const chat = form.closest('.chat')
  const messages = chat?.querySelector('.chat-messages')
  const list = messages?.querySelector('.chat-list')
  const jump = chat?.querySelector('.chat-jump')
  const draft = form.querySelector('textarea')
  if (!messages || !list || !draft) continue

  draft.addEventListener('keydown', (event) => {
    // keyCode 229: Safari's Enter that commits an input method's text reports isComposing false.
    if (event.key !== 'Enter' || event.shiftKey || event.isComposing || event.keyCode === 229) return
    if (touch.matches) return
    event.preventDefault()
    form.requestSubmit()
  })

  // "Jump to latest" hides as soon as the conversation follows again. If it had focus, move focus
  // into the conversation first (or to the field when the log isn't focusable), so it doesn't
  // fall back to the top of the page.
  messages.addEventListener('detachedchange', (event) => {
    if (event.detail.detached || !jump || document.activeElement !== jump) return
    const target = messages.hasAttribute('tabindex') ? messages : draft
    target.focus({ preventScroll: true })
  })

  form.addEventListener('submit', (event) => {
    event.preventDefault()
    const text = draft.value.trim()
    if (!text) return

    const message = document.createElement('li')
    message.className = 'chat-message'
    message.dataset.from = 'me'
    const bubble = document.createElement('p')
    bubble.className = 'chat-bubble'
    // The sender, for screen readers: the bubble's color and side show it on screen.
    const sender = document.createElement('span')
    sender.className = 'visually-hidden'
    sender.textContent = 'You: '
    bubble.append(sender, text)
    message.append(bubble)
    list.append(message)

    draft.value = ''
    // Back to the latest: reaching the end attaches the area again, so replies follow too.
    messages.scrollTo({ top: messages.scrollHeight, behavior: 'instant' })
  })
}
