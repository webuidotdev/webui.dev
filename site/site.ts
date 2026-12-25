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
    /^(popover|focusgroup|contextmenu|sortable|full-swipe|closedby|list|search|async|optimistic|undo|autosave|selected|aria-keyshortcuts|aria-errormessage)$/,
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
  'detentchange',
  'tabchange',
  'reorder',
  'actionstart',
  'actionend',
  'autosave',
  'change',
]

class LiveDemo extends UIElement {
  connectedCallback() {
    super.connectedCallback()
    const play = this.querySelector<HTMLElement>('.play')!
    const code = this.querySelector('code')!
    const said = this.querySelector('output')!
    let typing: ReturnType<typeof setTimeout>

    const tune = (knob: HTMLInputElement) => {
      const value = knob.value + knob.dataset.unit
      knob.parentElement!.querySelector('output')!.value = value
      // Theme inputs belong to the whole stage, the others to the element itself.
      if (knob.name.startsWith('--')) play.style.setProperty(knob.name, value)
      for (const element of play.children) (element as HTMLElement).style.setProperty(knob.name, value)
    }
    const run = () => {
      play.innerHTML = code.textContent
      // Scripts put in as text don't run, a new element does.
      for (const old of play.querySelectorAll('script')) {
        const script = Object.assign(document.createElement('script'), { type: old.type, textContent: old.textContent })
        old.replaceWith(script)
      }
      this.querySelectorAll<HTMLInputElement>('.knob input').forEach(
        (knob) => knob.value !== knob.defaultValue && tune(knob),
      )
    }
    // Only the page in view is alive.
    const sync = () => {
      if (!this.checkVisibility()) play.replaceChildren()
      else if (!play.firstChild) run()
    }

    paint(code)
    const resize = new ResizeObserver(sync)
    resize.observe(this)
    this.signal.addEventListener('abort', () => resize.disconnect())
    this.on(code, 'input', () => {
      paint(code)
      clearTimeout(typing)
      typing = setTimeout(run, 300)
    })
    this.on(this, 'input', ({ target }) => {
      if ((target as Element).matches('.knob input')) tune(target as HTMLInputElement)
    })

    const switches: Record<string, (on: boolean) => void> = {
      dark: (on) => play.parentElement!.classList.toggle('dark', on),
      rtl: (on) => (play.dir = on ? 'rtl' : ''),
      narrow: (on) => play.classList.toggle('narrow', on),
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
            : (target as HTMLInputElement).value
    output.value = `${type} ${facts}`.trim()
  }
}

document.querySelectorAll('pre code:not(live-demo code)').forEach(paint)
LiveDemo.define('live-demo')

/* ── Find a page ───────────────────────────────────────────────────────────────────────────── */

const find = document.querySelector<HTMLInputElement>('#find')!
find.addEventListener('change', () => {
  if (!document.getElementById(find.value)) return
  location.hash = find.value
  find.value = ''
  find.blur()
})
// On a phone the current page may be past the edge of the picker.
const reach = () => {
  for (const link of document.querySelectorAll<HTMLElement>('main > :target nav [aria-current]')) {
    const row = link.parentElement!
    row.scrollLeft += link.getBoundingClientRect().right + 48 - row.getBoundingClientRect().right
  }
}
addEventListener('hashchange', reach)
addEventListener('load', reach)

// Requests of the examples stay in the page.
const request = globalThis.fetch
globalThis.fetch = async (input, init) => {
  if (init?.method?.toLowerCase() !== 'post') return request(input, init)
  await new Promise((done) => setTimeout(done, 600))
  return new Response('{}')
}
