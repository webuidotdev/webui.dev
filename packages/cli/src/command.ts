import type { ParseArgsConfig } from 'node:util'
import type { Io, Logger, createPrompts } from './lib/io'

export type Options = NonNullable<ParseArgsConfig['options']>

export interface Context<O extends Options> {
  io: Io
  log: Logger
  prompts: ReturnType<typeof createPrompts>
  values: ParsedValues<O>
  positionals: string[]
}

type ParsedValues<O extends Options> = {
  [K in keyof O]?: O[K]['type'] extends 'boolean'
    ? (O[K]['multiple'] extends true ? boolean[] : boolean)
    : (O[K]['multiple'] extends true ? string[] : string)
}

export interface Command<O extends Options = Options> {
  name: string
  summary: string
  usage: string
  /** Lines under "Options" in `ui <command> --help`. */
  help: string[]
  options: O
  run(context: Context<O>): Promise<number | void>
}

export function defineCommand<const O extends Options>(command: Command<O>) {
  return command
}

/** An expected failure: printed without a stack trace. */
export class UserError extends Error {}
