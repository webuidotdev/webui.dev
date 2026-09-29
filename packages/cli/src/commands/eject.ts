import { join, relative, resolve } from 'node:path'
import { defineCommand, UserError } from '../command'
import { renameTag } from '../lib/css'
import { decodeFile, readIfExists, writeFileDeep } from '../lib/files'
import { readConfig, resolveTargetDirs } from '../lib/project'
import { DEFAULT_REGISTRY, itemKind, openRegistry, RegistryError } from '../lib/registry'

/** Custom element names: lowercase, start with a letter, contain a dash. */
const TAG = /^[a-z][a-z0-9._]*-[a-z0-9._-]*$/

export const eject = defineCommand({
  name: 'eject',
  summary: 'Copy the skin of an element into your project to own its look (optionally for a renamed tag).',
  usage: 'eject <tag> [--as <new-tag>]',
  help: [
    '    --as <tag>           Rewrite the selectors for the element registered under another name',
    '    --registry <source>  Registry URL or directory (default: ui.json, then https://webui.dev/r)',
    '    --force              Overwrite an existing ejected skin',
    '    --dry-run            Print the skin instead of writing it',
    '    --cwd <dir>          Run as if started in <dir>',
  ],
  options: {
    as: { type: 'string' },
    registry: { type: 'string' },
    force: { type: 'boolean' },
    'dry-run': { type: 'boolean' },
    cwd: { type: 'string' },
  },
  async run({ io, log, values, positionals }) {
    const tag = positionals[0]
    if (!tag) throw new UserError('Name the element whose skin to eject, for example: npx webui.dev eject sheet-view')
    if (!TAG.test(tag)) throw new UserError(`"${tag}" is not a custom element name.`)
    const as = values.as
    if (as !== undefined && !TAG.test(as)) throw new UserError(`"${as}" is not a valid custom element name (lowercase, with a dash).`)

    const root = resolve(io.cwd, values.cwd ?? '.')
    const config = await readConfig(root)
    const registry = openRegistry(values.registry ?? config?.registry ?? DEFAULT_REGISTRY, { ...io, cwd: values.registry ? io.cwd : root })

    let item
    try {
      item = await registry.item(`${tag}-skin`)
    } catch (error) {
      if (error instanceof RegistryError) throw new UserError(`There is no skin for <${tag}> in ${registry.source}.`)
      throw error
    }
    if (itemKind(item) !== 'skin') throw new UserError(`${item.name} is not a skin.`)
    const file = item.files?.find(candidate => candidate.path.endsWith('.css'))
    if (!file) throw new UserError(`${item.name} has no stylesheet.`)

    const name = as ?? tag
    const source = decodeFile(file).toString('utf8')
    const renamed = as ? renameTag(source, tag, as) : source
    const header = `/* Skin for <${name}>${as ? `, ejected from <${tag}>` : ', ejected'}. This copy is yours: edit it freely. */\n`
    const css = header + renamed

    if (values['dry-run']) {
      log.line(css)
      return
    }

    const target = join(resolveTargetDirs(root, config).skins, `${name}.css`)
    const current = await readIfExists(target)
    if (current && !values.force && current.toString('utf8') !== css) {
      throw new UserError(`${relative(root, target)} already exists. Pass --force to replace it.`)
    }
    await writeFileDeep(target, css)
    log.success(`Ejected the <${tag}> skin to ${relative(root, target)}`)
    log.line()
    log.info('Load it after the design system CSS. It stays in @layer ui.skins, so your unlayered styles still win.')
    if (as) {
      const className = tag.split('-').map(part => part[0]!.toUpperCase() + part.slice(1)).join('')
      log.info(`Register the element under its new name: ${log.code(`import { ${className} } from 'webui.dev/elements'; ${className}.define('${as}')`)}`)
    } else {
      log.info('The package skin still loads with webui.dev/css; your copy comes later in the same layer and wins.')
    }
  },
})
