import { basename, relative, resolve } from 'node:path'
import { defineCommand, UserError } from '../command'
import { decodeFile, readIfExists, safeJoin, writeFileDeep } from '../lib/files'
import { compareVersions, hashOf, recordItem } from '../lib/lock'
import { CONFIG_FILE, readConfig, resolveTargetDirs, writeConfig } from '../lib/project'
import { DEFAULT_REGISTRY, itemKind, openRegistry, RegistryError, type RegistryItem } from '../lib/registry'

type Resolution = 'mine' | 'theirs' | 'beside'

export const update = defineCommand({
  name: 'update',
  summary: 'Bring added recipes up to their latest versions, keeping your own edits.',
  usage: 'update [name...] [--registry <source>]',
  help: [
    '    --registry <source>  Registry URL or directory (default: ui.json, then https://webui.dev/r)',
    '    --force              Take the registry\'s version of files you edited too',
    '    --dry-run            Show what would change',
    '    --cwd <dir>          Run as if started in <dir>',
    '-y, --yes                Never ask; files you edited keep your version and get <file>.new beside them',
  ],
  options: {
    registry: { type: 'string' },
    force: { type: 'boolean' },
    'dry-run': { type: 'boolean' },
    cwd: { type: 'string' },
    yes: { type: 'boolean', short: 'y' },
  },
  async run({ io, log, prompts, values, positionals }) {
    const root = resolve(io.cwd, values.cwd ?? '.')
    const config = await readConfig(root)
    const installed = config?.items ?? {}
    if (!config || Object.keys(installed).length === 0) {
      throw new UserError(`${CONFIG_FILE} records no added recipes yet. Add them with: npx webui.dev add <name>`)
    }
    const names = positionals.length > 0 ? positionals : Object.keys(installed)
    const unknown = names.filter(name => !installed[name])
    if (unknown.length > 0) throw new UserError(`${unknown.join(', ')} ${unknown.length === 1 ? 'was' : 'were'} not added with \`add\`, so there is no version to update from.`)

    const registry = openRegistry(values.registry ?? config.registry ?? DEFAULT_REGISTRY, { ...io, cwd: values.registry ? io.cwd : root })
    const dirs = resolveTargetDirs(root, config)
    const dryRun = Boolean(values['dry-run'])
    const ask = io.interactive && !values.yes && !values.force

    let record = config
    let updated = 0
    let current = 0
    let kept = 0

    for (const name of names) {
      const { version, files: hashes } = installed[name]!
      const latest = await registry.item(name)
      const next = latest.meta?.version ?? '0.0.0'
      if (compareVersions(next, version) <= 0) {
        current++
        log.skip(`${name} ${version} is the latest`)
        continue
      }
      log.step(`${latest.title ?? name}: ${version} → ${next}`)
      // The version you installed is the base: what changed since is yours or the registry's.
      let base: RegistryItem | undefined
      try {
        base = await registry.item(name, version)
      } catch (error) {
        if (!(error instanceof RegistryError)) throw error
        log.warn(`${name}@${version} is not in the registry any more; files you changed are treated as edited.`)
      }
      const kind = itemKind(latest)
      const folder = kind === 'skin' ? dirs.skins : kind === 'theme' ? dirs.themes : dirs.ui
      const baseFiles = new Map((base?.files ?? []).map(file => [file.target ?? basename(file.path), decodeFile(file)]))
      const written: Record<string, string> = {}

      for (const file of latest.files ?? []) {
        const targetName = file.target ?? basename(file.path)
        const target = safeJoin(folder, targetName)
        const shown = relative(root, target).split('\\').join('/')
        const theirs = decodeFile(file)
        const mine = await readIfExists(target)
        written[shown] = hashOf(theirs)

        if (mine?.equals(theirs)) continue
        const original = baseFiles.get(targetName)
        // Untouched since it was added (by content, or by the recorded hash): take the new version.
        const untouched = !mine || (original ? mine.equals(original) : hashes[shown] === hashOf(mine))
        let resolution: Resolution = untouched || values.force ? 'theirs' : 'beside'
        if (!untouched && ask) {
          resolution = await prompts.select(`${shown} has your edits, and the registry changed it too.`, [
            { value: 'beside', label: `Keep mine, write theirs to ${basename(target)}.new`, hint: 'compare and merge by hand' },
            { value: 'theirs', label: 'Take theirs', hint: 'your edits are replaced' },
            { value: 'mine', label: 'Keep mine', hint: 'the update to this file is skipped' },
          ], 'beside')
        }
        if (resolution === 'mine') {
          kept++
          log.warn(`${shown}: kept yours`)
          continue
        }
        if (resolution === 'beside') {
          kept++
          if (!dryRun) await writeFileDeep(`${target}.new`, theirs)
          log.warn(`${shown}: kept yours; ${dryRun ? 'would write' : 'wrote'} the new version to ${shown}.new`)
          continue
        }
        if (!dryRun) await writeFileDeep(target, theirs)
        log.success(`${dryRun ? 'Would update' : mine ? 'Updated' : 'Added'} ${shown}`)
      }
      for (const [targetName] of baseFiles) {
        if (!(latest.files ?? []).some(file => (file.target ?? basename(file.path)) === targetName)) {
          log.info(`${relative(root, safeJoin(folder, targetName))} is no longer part of ${name}; delete it when nothing uses it.`)
        }
      }
      updated++
      record = recordItem(record, name, next, written)
    }

    if (!dryRun && updated > 0) await writeConfig(root, record)
    log.line()
    log.info(`${updated} updated, ${current} already current${kept ? `, ${kept} file${kept === 1 ? '' : 's'} with your edits kept` : ''}.`)
  },
})
