import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { type Command, type Options, UserError } from './command'
import { add } from './commands/add'
import { diff } from './commands/diff'
import { eject } from './commands/eject'
import { init } from './commands/init'
import { create } from './commands/new'
import { update } from './commands/update'
import { ownPackage } from './lib/cdn'
import { createLogger, createPrompts, type Io } from './lib/io'
import { RegistryError } from './lib/registry'

const commands = [create, init, add, update, eject, diff] as unknown as Command<Options>[]

export async function run(argv: string[], io: Io): Promise<number> {
  const log = createLogger(io)
  const [name, ...rest] = argv

  if (!name || name === 'help' || name === '--help' || name === '-h') {
    const topic = commands.find(command => command.name === rest[0])
    log.line(topic ? commandHelp(topic) : generalHelp())
    return 0
  }
  if (name === '--version' || name === '-v') {
    log.line(version())
    return 0
  }

  const command = commands.find(candidate => candidate.name === name)
  if (!command) {
    log.error(`Unknown command "${name}".`)
    log.line(generalHelp())
    return 1
  }

  try {
    const { values, positionals } = parseArgs({
      args: rest,
      options: { ...command.options, help: { type: 'boolean', short: 'h' } },
      allowPositionals: true,
      allowNegative: true,
      strict: true,
    })
    if (values.help) {
      log.line(commandHelp(command))
      return 0
    }
    const interactive = io.interactive && !(values as { yes?: boolean }).yes
    const context = { io: { ...io, interactive }, log, prompts: createPrompts(io, log), values, positionals }
    return (await command.run(context as never)) ?? 0
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code
    if (error instanceof UserError || error instanceof RegistryError || code?.startsWith('ERR_PARSE_ARGS')) {
      log.error((error as Error).message)
      if (code?.startsWith('ERR_PARSE_ARGS')) log.line(`Run ${log.code(`ui ${command.name} --help`)} for the options.`)
      return 1
    }
    log.error((error as Error).stack ?? String(error))
    return 1
  }
}

export function version() {
  const own = ownPackage()
  if (own) return own.version
  let dir = dirname(fileURLToPath(import.meta.url))
  while (!existsSync(join(dir, 'package.json')) && dirname(dir) !== dir) dir = dirname(dir)
  try {
    return (JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')) as { version: string }).version
  } catch {
    return '0.0.0'
  }
}

function generalHelp() {
  const width = Math.max(...commands.map(command => command.name.length))
  return [
    'Usage: npx webui.dev <command> [options]',
    '',
    'Commands:',
    ...commands.map(command => `  ${command.name.padEnd(width)}  ${command.summary}`),
    '',
    'Run "npx webui.dev <command> --help" for the options of a command.',
  ].join('\n')
}

function commandHelp(command: Command<Options>) {
  return [
    `Usage: npx webui.dev ${command.usage}`,
    '',
    command.summary,
    '',
    'Options:',
    ...command.help.map(line => `  ${line}`),
    '  -h, --help               Show this help',
  ].join('\n')
}
