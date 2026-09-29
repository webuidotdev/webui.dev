import { basename, relative, resolve } from 'node:path'
import { defineCommand, UserError } from '../command'
import { unifiedDiff } from '../lib/diff'
import { decodeFile, isProbablyText, readIfExists, safeJoin } from '../lib/files'
import { readConfig, resolveTargetDirs } from '../lib/project'
import { DEFAULT_REGISTRY, itemKind, openRegistry } from '../lib/registry'

export const diff = defineCommand({
  name: 'diff',
  summary: 'Compare your copies of recipes with the registry.',
  usage: 'diff <name...> [--registry <source>]',
  help: [
    '    --registry <source>  Registry URL or directory (default: ui.json, then https://webui.dev/r)',
    '    --path <dir>         Folder or tsconfig alias the recipes were added to',
    '    --cwd <dir>          Run as if started in <dir>',
  ],
  options: {
    registry: { type: 'string' },
    path: { type: 'string' },
    cwd: { type: 'string' },
  },
  async run({ io, log, values, positionals }) {
    if (positionals.length === 0) throw new UserError('Name the recipes to compare, for example: npx webui.dev diff alert-dialog')
    const root = resolve(io.cwd, values.cwd ?? '.')
    const config = await readConfig(root)
    const registry = openRegistry(values.registry ?? config?.registry ?? DEFAULT_REGISTRY, { ...io, cwd: values.registry ? io.cwd : root })
    const dirs = resolveTargetDirs(root, values.path ? { ...config, paths: { ...config?.paths, ui: values.path } } : config)

    let changed = 0
    let missing = 0
    for (const id of positionals) {
      const item = await registry.item(id)
      const kind = itemKind(item)
      if (kind === 'template') throw new UserError(`${id} is a starter; starters are not tracked after \`new\`.`)
      const base = kind === 'skin' ? dirs.skins : kind === 'theme' ? dirs.themes : dirs.ui

      for (const file of item.files ?? []) {
        const target = safeJoin(base, file.target ?? basename(file.path))
        const shown = relative(root, target)
        const local = await readIfExists(target)
        const remote = decodeFile(file)
        if (!local) {
          missing++
          log.warn(`${shown} is missing (add it with npx webui.dev add ${id})`)
          continue
        }
        if (local.equals(remote)) continue
        changed++
        if (!isProbablyText(remote) || !isProbablyText(local)) {
          log.info(`Binary file ${shown} differs`)
          continue
        }
        const patch = unifiedDiff(local.toString('utf8'), remote.toString('utf8'), { from: `${shown} (yours)`, to: `${shown} (registry)` })
        for (const line of patch.trimEnd().split('\n')) {
          if (line.startsWith('+++') || line.startsWith('---')) log.line(log.bold(line))
          else if (line.startsWith('@@')) log.line(log.paint('cyan', line))
          else if (line.startsWith('+')) log.line(log.paint('green', line))
          else if (line.startsWith('-')) log.line(log.paint('red', line))
          else log.line(line)
        }
      }
    }

    if (changed === 0 && missing === 0) log.success(`${positionals.join(', ')} ${positionals.length === 1 ? 'matches' : 'match'} the registry.`)
    else log.info(`${changed} changed, ${missing} missing. Lines with "-" are yours, lines with "+" come from the registry.`)
  },
})
