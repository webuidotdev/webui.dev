/**
 * Loads suggestions for <combo-box filter="none"> from a server. The element fires `search`
 * once typing pauses, with the query and an AbortSignal that the next search aborts: pass it to
 * fetch() and stale answers never land. Replace searchPeople() with your endpoint, for example:
 *
 *   const response = await fetch(`/api/people?q=${encodeURIComponent(query)}`, { signal })
 *   return response.json()
 *
 * The demo answers from a list in memory, after a delay like a real network's.
 */
const PEOPLE = [
  ['Ada Lovelace', 'Engineering lead', 'Platform'],
  ['Alan Turing', 'Research engineer', 'Machine learning'],
  ['Grace Hopper', 'Staff engineer', 'Compilers'],
  ['Katherine Johnson', 'Data scientist', 'Analytics'],
  ['Margaret Hamilton', 'Head of reliability', 'Platform'],
  ['Hedy Lamarr', 'Hardware engineer', 'Devices'],
  ['Linus Pauling', 'Product manager', 'Growth'],
  ['Dorothy Vaughan', 'Engineering manager', 'Analytics'],
  ['Tim Berners-Lee', 'Web architect', 'Frontend'],
  ['Radia Perlman', 'Network engineer', 'Infrastructure'],
  ['Barbara Liskov', 'Principal engineer', 'Platform'],
  ['Edsger Dijkstra', 'Algorithms engineer', 'Search'],
  ['Frances Allen', 'Performance engineer', 'Compilers'],
  ['Annie Easley', 'Frontend engineer', 'Frontend'],
  ['Claude Shannon', 'Research lead', 'Machine learning'],
  ['Shafi Goldwasser', 'Security engineer', 'Security'],
  ['Mary Jackson', 'Designer', 'Design systems'],
  ['Evelyn Boyd Granville', 'Mobile engineer', 'Devices'],
  ['Adele Goldberg', 'Design engineer', 'Design systems'],
  ['Joan Clarke', 'Security researcher', 'Security'],
].map(([name, role, team]) => ({ name, role, team }))

function searchPeople(query, signal) {
  return new Promise((resolve, reject) => {
    const words = query.toLocaleLowerCase().split(/\s+/).filter(Boolean)
    const matches = PEOPLE.filter((person) => {
      const text = `${person.name} ${person.role} ${person.team}`.toLocaleLowerCase()
      return words.every((word) => text.includes(word))
    }).slice(0, 8)
    const timer = setTimeout(() => resolve(matches), 250 + Math.random() * 350)
    signal.addEventListener('abort', () => {
      clearTimeout(timer)
      reject(signal.reason)
    })
  })
}

/** The name with the typed letters marked, built as nodes (no HTML strings). */
function highlighted(text, query) {
  const at = query ? text.toLocaleLowerCase().indexOf(query.toLocaleLowerCase()) : -1
  if (at < 0) return [document.createTextNode(text)]
  const mark = document.createElement('mark')
  mark.textContent = text.slice(at, at + query.length)
  return [document.createTextNode(text.slice(0, at)), mark, document.createTextNode(text.slice(at + query.length))]
}

function optionFor(person, query) {
  const option = document.createElement('div')
  option.setAttribute('role', 'option')
  option.dataset.value = person.name
  const avatar = document.createElement('span')
  avatar.dataset.part = 'avatar'
  avatar.dataset.initials = person.name.split(' ').map((word) => word[0]).slice(0, 2).join('')
  avatar.setAttribute('aria-hidden', 'true')
  const text = document.createElement('span')
  text.dataset.part = 'text'
  const label = document.createElement('span')
  label.dataset.part = 'label'
  label.append(...highlighted(person.name, query.trim()))
  const description = document.createElement('span')
  description.dataset.part = 'description'
  description.textContent = `${person.role} · ${person.team}`
  text.append(label, description)
  option.append(avatar, text)
  return option
}

for (const box of document.querySelectorAll('.async-search combo-box')) {
  const list = box.querySelector('[data-part~="listbox"]')
  const error = box.querySelector('.async-search-error')
  const form = box.closest('form')
  const result = form?.querySelector('.async-search-result')

  box.addEventListener('search', async (event) => {
    const { query, signal } = event.detail
    if (error) error.hidden = true
    if (!query.trim()) {
      list.replaceChildren()
      box.loading = false
      return
    }
    box.loading = true
    try {
      const people = await searchPeople(query, signal)
      list.replaceChildren(...people.map((person) => optionFor(person, query)))
      box.loading = false
    } catch (reason) {
      // Aborted: a newer search is already on its way and owns the loading state.
      if (signal.aborted) return
      box.loading = false
      list.replaceChildren()
      if (error) error.hidden = false
      console.error(reason)
    }
  })

  // The demo shows what the form would send instead of leaving the page.
  form?.addEventListener('submit', (event) => {
    event.preventDefault()
    const query = new FormData(form).get('q')
    if (result) result.textContent = query ? `Searching for “${query}”` : ''
  })
}
