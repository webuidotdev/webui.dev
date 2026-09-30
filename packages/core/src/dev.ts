// Development-only checks. Every call site is guarded by `import.meta.env.DEV`, so production builds drop them.
import type { Definition } from './schema'
import type { ElementSchema, NamedList } from './types'

export function devWarn(tag: string, message: string, ...details: unknown[]) {
  console.warn(`[${tag}] ${message}`, ...details)
}

/** Warns once per definition and key. */
export function warnOnce(definition: Definition, tag: string, key: string, message: string) {
  if (definition.warned.has(key)) return
  definition.warned.add(key)
  devWarn(tag, message)
}

const POPOVER_COMMANDS = new Set(['toggle-popover', 'show-popover', 'hide-popover'])

/** The names of a `commands`, `states` or `timelines` list: plain names or a `{ name: description }` record. */
export function names(list: NamedList | undefined): readonly string[] {
  if (!list) return []
  return Array.isArray(list) ? list : Object.keys(list)
}

/** True when `name` is declared, directly or through a `prefix-*` family. */
export function declared(list: NamedList | undefined, name: string) {
  return names(list).some((entry) => entry === name || (entry.endsWith('*') && name.startsWith(entry.slice(0, -1))))
}

export const isPopoverCommand = (command: string) => POPOVER_COMMANDS.has(command)

/** Validates a schema when the class is created. */
export function checkSchema(schema: ElementSchema) {
  const tag = schema.tag
  if (!/^[a-z][a-z\d._-]*-[a-z\d._-]*$/.test(tag)) devWarn(tag, `"${tag}" is not a valid custom element name`)
  for (const key of Object.keys(schema.props ?? {})) {
    if (typeof HTMLElement !== 'undefined' && key in HTMLElement.prototype) {
      devWarn(tag, `prop "${key}" shadows the native HTMLElement member of the same name`)
    }
  }
  for (const name of Object.keys(schema.events ?? {})) {
    if (!/^[a-z]+$/.test(name)) devWarn(tag, `event "${name}" should be lowercase with no separators`)
  }
  for (const command of names(schema.commands)) {
    if (!command.startsWith('--') && !isPopoverCommand(command)) {
      devWarn(tag, `command "${command}" must start with "--" (custom commands) or be a popover command`)
    }
  }
  for (const [field, list] of [['states', schema.states], ['commands', schema.commands], ['timelines', schema.timelines]] as const) {
    if (list && !Array.isArray(list)) {
      for (const [name, text] of Object.entries(list)) if (typeof text !== 'string') devWarn(tag, `${field}["${name}"] needs a description string`)
    }
  }
  for (const name of schema.cssVars ?? []) {
    if (!name.startsWith('--')) devWarn(tag, `CSS variable "${name}" must start with "--"`)
  }
}

/** Warns about invalid light-DOM anatomy once the host's children are parsed. */
export function checkAnatomy(host: HTMLElement, tag: string, schema: ElementSchema) {
  const anatomy = schema.anatomy
  if (!anatomy?.length) return
  const run = () => {
    if (!host.isConnected) return
    for (const entry of anatomy) {
      let count: number
      try {
        count = host.querySelectorAll(entry.selector).length
      } catch {
        devWarn(tag, `anatomy part "${entry.part}" has an invalid selector: ${entry.selector}`)
        continue
      }
      if (entry.required && count === 0) devWarn(tag, `missing required part "${entry.part}" (${entry.selector})`, host)
      else if (entry.multiple === false && count > 1) {
        devWarn(tag, `expected one "${entry.part}", found ${count} (${entry.selector})`, host)
      }
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run, { once: true })
  else queueMicrotask(run)
}
