import { createInterface } from 'node:readline/promises'
import { styleText } from 'node:util'
import { isAgent, isCI } from 'std-env'

type Format = Parameters<typeof styleText>[0]

export interface Io {
  cwd: string
  env: NodeJS.ProcessEnv
  stdout: NodeJS.WritableStream & { isTTY?: boolean }
  stderr: NodeJS.WritableStream & { isTTY?: boolean }
  stdin: NodeJS.ReadableStream & { isTTY?: boolean }
  /** Prompts are shown only when both ends are terminals and `--yes` is not set. */
  interactive: boolean
  fetch: typeof fetch
}

export function processIo(): Io {
  return {
    cwd: process.cwd(),
    env: process.env,
    stdout: process.stdout,
    stderr: process.stderr,
    stdin: process.stdin,
    // Never ask in CI or when an AI coding agent runs the CLI (std-env): defaults apply instead.
    interactive: Boolean(process.stdin.isTTY && process.stdout.isTTY) && !isCI && !isAgent,
    fetch: globalThis.fetch,
  }
}

export type Logger = ReturnType<typeof createLogger>

export function createLogger(io: Io) {
  const paint = (format: Format, text: string, stream: Io['stdout'] = io.stdout) =>
    styleText(format, text, { stream: stream as NodeJS.WriteStream, validateStream: true })
  const write = (stream: Io['stdout'], text = '') => stream.write(`${text}\n`)

  return {
    paint,
    bold: (text: string) => paint('bold', text),
    dim: (text: string) => paint('dim', text),
    code: (text: string) => paint('cyan', text),
    line: (text = '') => write(io.stdout, text),
    info: (text: string) => write(io.stdout, text),
    step: (text: string) => write(io.stdout, `${paint('dim', '·')} ${text}`),
    success: (text: string) => write(io.stdout, `${paint('green', '✓')} ${text}`),
    skip: (text: string) => write(io.stdout, `${paint('dim', '–')} ${paint('dim', text)}`),
    warn: (text: string) => write(io.stderr, `${paint('yellow', '!', io.stderr)} ${text}`),
    error: (text: string) => write(io.stderr, `${paint('red', '✗', io.stderr)} ${text}`),
  }
}

export interface Choice<T extends string> {
  value: T
  label: string
  hint?: string
}

/** Minimal prompts on top of node:readline. Every prompt has a default for Enter. */
export function createPrompts(io: Io, log: Logger) {
  async function ask(question: string) {
    const rl = createInterface({ input: io.stdin, output: io.stdout, terminal: Boolean(io.stdout.isTTY) })
    try {
      return (await rl.question(question)).trim()
    } finally {
      rl.close()
    }
  }

  return {
    async text(question: string, initial: string) {
      const answer = await ask(`${log.bold(question)} ${log.dim(`(${initial})`)} `)
      return answer || initial
    },
    async select<T extends string>(question: string, choices: Choice<T>[], initial: T): Promise<T> {
      log.line(log.bold(question))
      choices.forEach((choice, index) => {
        const hint = choice.hint ? ` ${log.dim(`– ${choice.hint}`)}` : ''
        log.line(`  ${log.dim(`${index + 1}.`)} ${choice.label}${hint}`)
      })
      while (true) {
        const answer = await ask(`${log.dim(`Choose 1-${choices.length} or a name`)} ${log.dim(`(${initial})`)} `)
        if (!answer) return initial
        const byIndex = choices[Number(answer) - 1]
        const byValue = choices.find(choice => choice.value === answer)
        const picked = byIndex ?? byValue
        if (picked) return picked.value
        log.warn(`"${answer}" is not one of the choices.`)
      }
    },
    async confirm(question: string, initial = true) {
      const answer = (await ask(`${log.bold(question)} ${log.dim(initial ? '(Y/n)' : '(y/N)')} `)).toLowerCase()
      if (!answer) return initial
      return answer === 'y' || answer === 'yes'
    },
  }
}
