// Package manager variants of npm commands in docs code blocks, from nypm's command tables. Runs
// at content build time (nuxt.config.ts, content:file:afterParse): nypm reads the file system, so
// it never reaches the browser; the variants travel as a prop of the code block.
import { addDependencyCommand, dlxCommand, runScriptCommand } from 'nypm'
import { packageManagers, type PackageManagerName } from './package-managers'

/** One npm command line in the other managers' words, or undefined when it isn't one we translate. */
function translate(line: string, manager: PackageManagerName): string | undefined {
  const words = line.trim().split(/\s+/)
  if (words[0] === 'npx' && words[1]) {
    const [, name, ...args] = words
    return dlxCommand(manager, name!, { args, short: manager === 'npm' })
  }
  if (words[0] !== 'npm') return undefined
  const [, verb, ...rest] = words
  if ((verb === 'install' || verb === 'i' || verb === 'add') && rest.length) {
    const dev = rest.some((word) => word === '-D' || word === '--save-dev')
    const names = rest.filter((word) => !word.startsWith('-'))
    return names.length ? addDependencyCommand(manager, names, { dev }) : undefined
  }
  if (verb === 'run' && rest[0]) return runScriptCommand(manager, rest[0], { args: rest.slice(1) })
  return undefined
}

/**
 * The block for every package manager, when at least one of its lines is an npm command;
 * comments and other lines stay as they are.
 */
export function packageVariants(code: string): Record<PackageManagerName, string> | null {
  const lines = code.replace(/\n$/, '').split('\n')
  if (!lines.some((line) => translate(line, 'npm') !== undefined)) return null
  return Object.fromEntries(
    packageManagers.map((manager) => [manager, lines.map((line) => translate(line, manager) ?? line).join('\n')]),
  ) as Record<PackageManagerName, string>
}

type Node = [string, Record<string, unknown>, ...unknown[]] | string

/** Adds `variants` to every shell code block of a parsed page (minimark tree) that holds npm commands. */
export function addPackageVariants(nodes: unknown[]) {
  for (const node of nodes) {
    if (!Array.isArray(node)) continue
    const [tag, props, ...children] = node as Exclude<Node, string>
    if (tag === 'pre' && props && typeof props.code === 'string' && ['bash', 'sh', 'shell', 'shellscript'].includes(String(props.language))) {
      const variants = packageVariants(props.code)
      if (variants) props.variants = variants
    }
    addPackageVariants(children)
  }
}
