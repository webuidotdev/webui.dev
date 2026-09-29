import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { PassThrough, Writable } from 'node:stream'
import { fileURLToPath } from 'node:url'
import { stripVTControlCharacters } from 'node:util'
import { run } from '../src/cli'
import type { Io } from '../src/lib/io'

export const fixtureRegistry = fileURLToPath(new URL('./fixtures/registry', import.meta.url))

export function temp(prefix = 'ui-cli-') {
  return mkdtempSync(join(tmpdir(), prefix))
}

function sink() {
  let text = ''
  const stream = new Writable({
    write(chunk, _encoding, done) {
      text += String(chunk)
      done()
    },
  })
  return { stream, text: () => stripVTControlCharacters(text) }
}

const offline: typeof fetch = () => Promise.reject(new Error('network access is disabled in tests'))

/** Runs the CLI in-process with captured output and no prompts or network. */
export async function cli(argv: string[], cwd: string, { fetch = offline, env = {} }: { fetch?: typeof globalThis.fetch, env?: NodeJS.ProcessEnv } = {}) {
  const out = sink()
  const err = sink()
  const io: Io = {
    cwd,
    env,
    stdout: out.stream,
    stderr: err.stream,
    stdin: new PassThrough(),
    interactive: false,
    fetch,
  }
  const code = await run(argv, io)
  return { code, stdout: out.text(), stderr: err.text() }
}

export function write(root: string, file: string, content: string | Buffer) {
  const path = join(root, file)
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, content)
}

export function read(root: string, file: string) {
  return readFileSync(join(root, file), 'utf8')
}

export function exists(root: string, file: string) {
  return existsSync(join(root, file))
}
