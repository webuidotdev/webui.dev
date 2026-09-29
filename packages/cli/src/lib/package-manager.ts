import { spawn } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

export const packageManagers = ['npm', 'pnpm', 'yarn', 'bun'] as const
export type PackageManager = (typeof packageManagers)[number]

const lockfiles: [file: string, manager: PackageManager][] = [
  ['pnpm-lock.yaml', 'pnpm'],
  ['yarn.lock', 'yarn'],
  ['bun.lock', 'bun'],
  ['bun.lockb', 'bun'],
  ['package-lock.json', 'npm'],
  ['npm-shrinkwrap.json', 'npm'],
]

/**
 * Detects the package manager of a project: the `packageManager` field of the
 * nearest package.json, then the nearest lockfile (walking up, so workspaces
 * resolve to their root), then the manager that launched the CLI.
 */
export function detectPackageManager(cwd: string, env: NodeJS.ProcessEnv = process.env): PackageManager {
  let dir = cwd
  while (true) {
    const field = readPackageManagerField(join(dir, 'package.json'))
    if (field) return field
    for (const [file, manager] of lockfiles) {
      if (existsSync(join(dir, file))) return manager
    }
    const parent = dirname(dir)
    if (parent === dir) break
    dir = parent
  }
  return fromUserAgent(env.npm_config_user_agent) ?? 'npm'
}

/** The package manager that started this process (`npx`, `pnpm dlx`, `yarn dlx`, `bunx`). */
export function fromUserAgent(agent: string | undefined): PackageManager | undefined {
  const name = agent?.split('/')[0]
  return packageManagers.find(manager => manager === name)
}

function readPackageManagerField(file: string): PackageManager | undefined {
  if (!existsSync(file)) return undefined
  try {
    const { packageManager } = JSON.parse(readFileSync(file, 'utf8')) as { packageManager?: string }
    const name = packageManager?.split('@')[0]
    return packageManagers.find(manager => manager === name)
  } catch {
    return undefined
  }
}

/** The command that adds dependencies. Bun uses `bun add` (the old CLI called `bun pm add`, which does not exist). */
export function addCommand(manager: PackageManager, packages: string[], { dev = false } = {}): [string, string[]] {
  if (manager === 'npm') return ['npm', ['install', ...(dev ? ['--save-dev'] : []), ...packages]]
  return [manager, ['add', ...(dev ? ['-D'] : []), ...packages]]
}

export function installCommand(manager: PackageManager): [string, string[]] {
  return manager === 'yarn' ? ['yarn', []] : [manager, ['install']]
}

export function runScriptCommand(manager: PackageManager, script: string): string {
  return manager === 'npm' || manager === 'bun' ? `${manager} run ${script}` : `${manager} ${script}`
}

export function formatCommand([command, args]: [string, string[]]) {
  return [command, ...args].join(' ')
}

/** Runs a package manager command in `cwd`, streaming its output. Resolves with the exit code. */
export function runCommand([command, args]: [string, string[]], cwd: string) {
  return new Promise<number>((resolve) => {
    const child = spawn(command, args, { cwd, stdio: 'inherit', shell: process.platform === 'win32' })
    child.on('error', () => resolve(1))
    child.on('close', code => resolve(code ?? 1))
  })
}
