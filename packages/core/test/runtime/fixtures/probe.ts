import type { ElementContext } from '../../../src/index'

/** What a fixture component observed, per host element. */
export interface ProbeRecord {
  setups: number
  mounts: number
  unmounts: number
  context: ElementContext | undefined
  ids: string[]
  /** Every command, through `on('command')`. */
  commands: CommandEvent[]
  /** `--x` only, through `onCommand('--x')`. */
  x: CommandEvent[]
  /** `beforetoggle`, `toggle` and `interest`, through `on()`. */
  events: Event[]
  resets: number
  restores: [unknown, string][]
}

const records = new WeakMap<Element, ProbeRecord>()

export function probe(host: Element) {
  let record = records.get(host)
  if (!record) {
    record = {
      setups: 0,
      mounts: 0,
      unmounts: 0,
      context: undefined,
      ids: [],
      commands: [],
      x: [],
      events: [],
      resets: 0,
      restores: [],
    }
    records.set(host, record)
  }
  return record
}

/** The context of a mounted fixture, or a failed assertion. */
export function contextOf(host: Element) {
  const context = probe(host).context
  if (!context) throw new Error(`<${host.localName}> has not mounted`)
  return context
}

/** Schema metadata shared by the fixtures, so dev checks stay quiet. */
export const declarations = {
  commands: ['--x', '--y'],
  events: { thingchange: { detail: '{ value: number }', cancelable: true } },
  states: ['open', 'busy', 'side-*'],
  methods: { echo: { params: '(value: unknown)', returns: 'unknown' } },
  cssVars: ['--gap'],
} as const

let count = 0
/** A tag that is unique across the test run. */
export const uniqueTag = (name: string) => `${name}-${++count}` as `${string}-${string}`

export const tick = () => new Promise<void>((resolve) => setTimeout(resolve))

export const frame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))

export function delay<T>(value: T, ms: number) {
  return () => new Promise<T>((resolve) => setTimeout(() => resolve(value), ms))
}
