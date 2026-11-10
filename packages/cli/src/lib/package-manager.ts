// The project's package manager and its commands, through nypm (detection from the
// `packageManager` field, `devEngines` and lockfiles up the tree; the command tables).
import { spawn } from 'node:child_process'
import { addDependencyCommand, detectPackageManager as detect, installDependenciesCommand, runScriptCommand as runScript } from 'nypm'

export const packageManagers = ['npm', 'pnpm', 'yarn', 'bun', 'deno'] as const
export type PackageManager = (typeof packageManagers)[number]

/**
 * Detects the package manager of a project (walking up, so workspaces resolve to their root),
 * then the one that launched the CLI, then npm.
 */
export async function detectPackageManager(cwd: string, env: NodeJS.ProcessEnv = process.env): Promise<PackageManager> {
  const found = await detect(cwd, { ignoreArgv: true, includeParentDirs: true }).catch(() => undefined)
  const name = packageManagers.find(manager => manager === found?.name)
  return name ?? fromUserAgent(env.npm_config_user_agent) ?? 'npm'
}

/** The package manager that started this process (`npx`, `pnpm dlx`, `yarn dlx`, `bunx`, `deno run`). */
export function fromUserAgent(agent: string | undefined): PackageManager | undefined {
  const name = agent?.split('/')[0]
  return packageManagers.find(manager => manager === name)
}

const split = (command: string): [string, string[]] => {
  const [name = '', ...args] = command.split(' ').filter(Boolean)
  return [name, args]
}

export function addCommand(manager: PackageManager, packages: string[], { dev = false } = {}): [string, string[]] {
  return split(addDependencyCommand(manager, packages, { dev }))
}

export function installCommand(manager: PackageManager): [string, string[]] {
  return split(installDependenciesCommand(manager))
}

export function runScriptCommand(manager: PackageManager, script: string): string {
  return runScript(manager, script)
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
