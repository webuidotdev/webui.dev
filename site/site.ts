import { UIElement } from 'webui.dev'

/* ── Code is colored by the grammar: what it is, how it looks, how much, how it behaves… ───── */

const words: [kind: string, names: RegExp][] = [
  ['look', /^class$/],
  ['amount', /^style$/],
  ['act', /^(command|commandfor|interestfor)$/],
  ['anatomy', /^(part|slot)$/],
  ['agent', /^tool(name|description)$/],
  [
    'behavior',
    /^(popover|focusgroup|(data-)?(sortable|selectable|confirm|optimistic|undo|autosave|autosubmit|all|search|async)|full-swipe|closedby|list|aria-keyshortcuts|aria-errormessage)$/,
  ],
]

function* tokens(text: string, language: string): Generator<[kind: string, from: number, to: number]> {
  if (language !== 'html') {
    const pattern =
      /(?<note>\/\*[^]*?\*\/|\/\/.*)|(?<amount>--[\w-]+)|(?<look>'[^']*'|"[^"]*"|`[^`]*`)|(?<tag>\b(?:import|from|export|const|let|await|new|class|extends|static|return|if|npm)\b|::?[\w-]+(?=[ ({:]))/g
    for (const { groups, index, 0: match } of text.matchAll(pattern)) {
      const kind = Object.keys(groups!).find((name) => groups![name] !== undefined)!
      yield [kind, index, index + match.length]
    }
    return
  }
  for (const { index, 0: tag, 1: name } of text.matchAll(/<\/?([a-z][\w-]*)(?:\s+[\w-]+(?:="[^"]*")?)*\s*>/g)) {
    const start = index + tag.indexOf(name!)
    yield ['tag', start, start + name!.length]
    for (const attribute of tag.matchAll(/\s([\w-]+)(?:="[^"]*")?/g)) {
      const kind = words.find(([, names]) => names.test(attribute[1]!))?.[0] ?? 'note'
      yield [kind, index + attribute.index + 1, index + attribute.index + attribute[0].length]
    }
  }
}

const painted = new WeakMap<Element, [Highlight, Range][]>()
function paint(code: Element) {
  if (!globalThis.CSS?.highlights) return
  for (const [highlight, range] of painted.get(code) ?? []) highlight.delete(range)
  code.normalize()
  const text = code.firstChild
  if (!text) return
  const ranges = [...tokens(text.textContent!, (code as HTMLElement).dataset.language!)].map(([kind, from, to]) => {
    const range = new Range()
    range.setStart(text, from)
    range.setEnd(text, to)
    let highlight = CSS.highlights.get(kind)
    if (!highlight) CSS.highlights.set(kind, (highlight = new Highlight()))
    highlight.add(range)
    return [highlight, range] as [Highlight, Range]
  })
  painted.set(code, ranges)
}

/* ── A live example: the code you see is the code that runs ───────────────────────────────── */

const events = [
  'command',
  'toggle',
  'scrollsnapchange',
  'reorder',
  'actionstart',
  'actionend',
  'autosave',
  'zoomchange',
  'change',
]

class LiveDemo extends UIElement {
  connectedCallback() {
    super.connectedCallback()
    const play = this.querySelector<HTMLElement>('.play')!
    const code = this.querySelector<HTMLElement>('.source code')!
    const said = this.querySelector<HTMLOutputElement>('.stage > output')!
    let typing: ReturnType<typeof setTimeout>

    const tune = (knob: HTMLInputElement) => {
      const value = knob.value + knob.dataset.unit
      knob.parentElement!.querySelector('output')!.value = value
      // Theme inputs belong to the whole stage, the others to the element itself.
      if (knob.name.startsWith('--')) play.style.setProperty(knob.name, value)
      for (const element of play.children) (element as HTMLElement).style.setProperty(knob.name, value)
    }
    // The page came with the example in it, so this is only for code that was changed.
    const run = () => {
      play.innerHTML = code.textContent
      // Scripts put in as text don't run, a new element does.
      for (const old of play.querySelectorAll('script')) {
        const script = Object.assign(document.createElement('script'), { type: old.type, textContent: old.textContent })
        old.replaceWith(script)
      }
      this.querySelectorAll<HTMLInputElement>('.knobs input').forEach(
        (knob) => knob.value !== knob.defaultValue && tune(knob),
      )
    }
    paint(code)
    this.on(code, 'input', () => {
      paint(code)
      clearTimeout(typing)
      typing = setTimeout(run, 300)
    })
    this.on(this, 'input', ({ target }) => {
      if ((target as Element).matches('.knobs input')) tune(target as HTMLInputElement)
    })

    const switches: Record<string, (on: boolean) => void> = {
      dark: (on) => play.parentElement!.classList.toggle('dark', on),
      rtl: (on) => (play.dir = on ? 'rtl' : ''),
      phone: (on) => play.classList.toggle('phone', on),
    }
    this.on(this.querySelector('.tools')!, 'click', ({ target }) => {
      const button = (target as Element).closest('button')
      if (!button) return
      const on = button.ariaPressed !== 'true'
      button.ariaPressed = String(on)
      switches[button.name]!(on)
    })

    // What just happened, in the words an app would listen for.
    for (const type of events) {
      play.addEventListener(type, (event) => this.#say(said, event), { capture: true, signal: this.signal })
    }
    // A form here has no server, so the answer is made up.
    this.on(play, 'submit', (event) => {
      if (!(event.target as Element).matches('[async], [optimistic], [undo], [method="dialog"]')) event.preventDefault()
    })
  }

  #say(output: HTMLOutputElement, event: Event) {
    const { type, target } = event
    const facts =
      event instanceof CommandEvent
        ? event.command
        : event instanceof ToggleEvent
          ? event.newState
          : event instanceof CustomEvent
            ? Object.entries(event.detail ?? {})
                .map(([key, value]) => `${key}: ${value instanceof Element ? value.localName : String(value)}`)
                .join(', ')
            : 'snapTargetInline' in event
              ? (event.snapTargetInline as Element | null)?.ariaLabel
              : (target as HTMLInputElement).value
    output.value = `${type} ${facts ?? ''}`.trim()
  }
}

document.querySelectorAll('pre code:not(live-demo code)').forEach(paint)
LiveDemo.define('live-demo')

/* ── The way in use lights up: a finger, a cursor or the keyboard ─────────────────────────── */

const way = (name: string) => (document.documentElement.dataset.way = name)
way(matchMedia('(pointer: coarse)').matches ? 'touch' : 'cursor')
// The map of the home page starts with what is in the hand, and the person can look at the others.
const now = document.querySelector<HTMLInputElement>(`[name="hand"][value="${document.documentElement.dataset.way}"]`)
if (now) now.checked = true
// A finger can't rest on a picture, so a tap plays it. Safari sends no click for a tap on a picture,
// and a finger that scrolls the page ends in pointercancel.
document.addEventListener('pointerup', ({ target }) => {
  for (const scene of document.querySelectorAll('.scene'))
    scene.classList.toggle('play', scene.contains(target as Node))
})
for (const type of ['pointerdown', 'pointermove'] as const)
  addEventListener(type, ({ pointerType }) => way(pointerType === 'mouse' ? 'cursor' : 'touch'), true)
addEventListener('keydown', () => way('keyboard'), true)

/* ── Find a page ───────────────────────────────────────────────────────────────────────────── */

const map = document.querySelector<HTMLElement>('#all-pages')!
const find = map.querySelector('input')!
const links = [...map.querySelectorAll<HTMLAnchorElement>('.map a')]
map.addEventListener('toggle', ({ newState }) => {
  // On a phone the keyboard would cover the pages.
  if (newState === 'open' && matchMedia('(pointer: fine)').matches) find.focus()
})
const found = () => {
  const text = find.value
    .trim()
    .toLowerCase()
    .replace(/^webui\.dev\//, '')
  // Its own name comes first, then what others call it.
  const at = ({ pathname, title }: HTMLAnchorElement) =>
    [pathname.includes(`/${text}`), pathname.includes(text), title.toLowerCase().includes(text)].indexOf(true)
  return links.filter((link) => at(link) >= 0).toSorted((a, b) => at(a) - at(b))
}
find.addEventListener('input', () => {
  const pages = new Set(found())
  // The drawer keeps its height, so nothing jumps under the finger.
  const list = map.querySelector<HTMLElement>('.map')!
  list.style.minBlockSize ||= `${list.offsetHeight}px`
  for (const group of list.querySelectorAll<HTMLElement>('section')) {
    const [own, ...under] = group.querySelectorAll<HTMLAnchorElement>('a')
    for (const link of under) link.parentElement!.hidden = !pages.has(link)
    group.hidden = ![own!, ...under].some((link) => pages.has(link))
  }
  for (const heading of list.querySelectorAll<HTMLElement>('header'))
    heading.hidden = !heading.nextElementSibling!.querySelector('section:not([hidden])')
  map.querySelector('[role="status"]')!.textContent = pages.size ? '' : 'There is nothing like this yet'
})
find.addEventListener('keydown', ({ key }) => {
  if (key === 'Enter') found()[0]?.click()
})

// Requests of the examples stay in the page.
const request = globalThis.fetch
globalThis.fetch = async (input, init) => {
  if (init?.method?.toLowerCase() !== 'post') return request(input, init)
  await new Promise((done) => setTimeout(done, 600))
  // Maya has an account already.
  const taken = init.body instanceof FormData && init.body.get('email') === 'maya@example.com'
  if (taken) return Response.json({ errors: { email: 'There is an account with this email' } }, { status: 422 })
  return new Response('{}')
}
