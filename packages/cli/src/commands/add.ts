import { basename, relative, resolve } from 'node:path'
import { defineCommand, UserError } from '../command'
import { decodeFile, readIfExists, safeJoin, writeFileDeep } from '../lib/files'
import { addCommand, detectPackageManager, formatCommand } from '../lib/package-manager'
import { hashOf, recordItem } from '../lib/lock'
import { CONFIG_FILE, hasDependency, readConfig, readPackageJson, resolveTargetDirs, type UiConfig, writeConfig } from '../lib/project'
import { DEFAULT_REGISTRY, itemElements, itemKind, openRegistry, type RegistryItem, resolveItems } from '../lib/registry'

export const add = defineCommand({
  name: 'add',
  summary: 'Copy recipes (patterns, skins, themes) from the registry into your project.',
  usage: 'add <name...> [--registry <source>] [--path <dir>]',
  help: [
    '    --registry <source>  Registry URL or directory (default: ui.json, then https://webui.dev/r)',
    '    --path <dir>         Folder or tsconfig alias for the files (default: paths.ui in ui.json, then ui/)',
    '    --force              Overwrite files that differ from the registry',
    '    --dry-run            Show what would be written',
    '    --cwd <dir>          Run as if started in <dir>',
    '-y, --yes                Never ask; skip files that differ',
  ],
  options: {
    registry: { type: 'string' },
    path: { type: 'string' },
    force: { type: 'boolean' },
    'dry-run': { type: 'boolean' },
    cwd: { type: 'string' },
    yes: { type: 'boolean', short: 'y' },
  },
  async run({ io, log, prompts, values, positionals }) {
    const root = resolve(io.cwd, values.cwd ?? '.')
    const config = await readConfig(root)
    const registry = openRegistry(values.registry ?? config?.registry ?? DEFAULT_REGISTRY, { ...io, cwd: values.registry ? io.cwd : root })
    const dryRun = Boolean(values['dry-run'])

    let ids = positionals
    if (ids.length === 0) {
      if (!io.interactive) throw new UserError('Name what to add, for example: npx webui.dev add alert-dialog')
      const index = await registry.index()
      const choices = index.items.filter(item => itemKind(item as RegistryItem) !== 'template')
      log.line(log.bold('Available recipes'))
      for (const item of choices) log.line(`  ${item.name.padEnd(24)} ${log.dim(item.description ?? '')}`)
      ids = (await prompts.text('Names to add, separated by spaces', choices[0]?.name ?? '')).split(/[\s,]+/).filter(Boolean)
    }

    if (!config) log.step(`No ${CONFIG_FILE} found; using the defaults (run ${log.code('npx webui.dev init')} to set up the project).`)
    const dirs = resolveTargetDirs(root, values.path ? { ...config, paths: { ...config?.paths, ui: values.path } } : config)
    const items = await resolveItems(registry, ids)

    const templates = items.filter(item => itemKind(item) === 'template')
    if (templates.length > 0) {
      throw new UserError(`${templates.map(item => item.name).join(', ')} is a starter. Create a project with: npx webui.dev new <dir>`)
    }

    let written = 0
    let unchanged = 0
    const conflicts: string[] = []
    const stylesheets: string[] = []

    let record: UiConfig = config ?? {}
    for (const item of items) {
      const installed: Record<string, string> = {}
      const kind = itemKind(item)
      const base = kind === 'skin' ? dirs.skins : kind === 'theme' ? dirs.themes : dirs.ui
      const dependency = !ids.includes(item.name)
      log.step(`${item.title ?? item.name}${dependency ? log.dim(' (required by another item)') : ''}`)

      for (const file of item.files ?? []) {
        const target = safeJoin(base, file.target ?? basename(file.path))
        const shown = relative(root, target)
        const content = decodeFile(file)
        const current = await readIfExists(target)
        if (target.endsWith('.css')) stylesheets.push(shown)
        // The registry's version of the file is the base `update` compares your copy with.
        installed[relative(root, target).split('\\').join('/')] = hashOf(content)

        if (current?.equals(content)) {
          unchanged++
          log.skip(`${shown} is up to date`)
          continue
        }
        if (current && !values.force) {
          const overwrite = io.interactive && await prompts.confirm(`${shown} differs from the registry. Overwrite it?`, false)
          if (!overwrite) {
            conflicts.push(shown)
            log.warn(`${shown} differs from the registry, kept yours (see npx webui.dev diff ${item.name})`)
            continue
          }
        }
        if (!dryRun) await writeFileDeep(target, content)
        written++
        log.success(`${dryRun ? 'Would write' : current ? 'Updated' : 'Added'} ${shown}`)
      }
      record = recordItem(record, item.name, item.meta?.version ?? '0.0.0', installed)
    }

    if (!dryRun) {
      await writeConfig(root, record)
      if (!config) log.step(`Created ${CONFIG_FILE} to record what was added, for ${log.code('npx webui.dev update')}.`)
    }

    const elements = [...new Set(items.flatMap(itemElements))]
    if (elements.length > 0) {
      log.line()
      log.info(`Uses ${elements.map(tag => log.code(`<${tag}>`)).join(', ')}.`)
      const pkg = readPackageJson(root)
      if (config?.framework === 'html' || !pkg) {
        log.info('The autoloader defines them when they appear on a page.')
      } else if (!hasDependency(pkg, 'webui.dev')) {
        log.info(`Install the package: ${log.code(formatCommand(addCommand(await detectPackageManager(root), ['webui.dev'])))}`)
      }
    }

    if (stylesheets.length > 0 && written > 0) {
      log.line()
      log.info(`Load the stylesheets after the design system CSS: ${[...new Set(stylesheets)].map(file => log.code(file)).join(', ')}`)
    }
    for (const item of items.filter(entry => ids.includes(entry.name) && entry.docs)) {
      log.line()
      log.line(log.bold(`${item.title ?? item.name}: notes`))
      for (const line of item.docs!.trim().split('\n')) log.line(line ? `  ${line}` : '')
    }
    log.line()
    log.info(`${written} written, ${unchanged} unchanged${conflicts.length ? `, ${conflicts.length} kept (use --force to overwrite)` : ''}.`)
  },
})
