import { existsSync } from 'node:fs'
import { readFile, writeFile } from 'node:fs/promises'
import { isAbsolute, join, relative, resolve } from 'node:path'
import { defineCommand, UserError } from '../command'
import { cdnFiles, cdnUrl, DEFAULT_RANGE, ownPackage } from '../lib/cdn'
import { headHasTag, insertIntoHead, parseHead } from '../lib/html'
import { addCommand, detectPackageManager, formatCommand, runCommand } from '../lib/package-manager'
import {
  CONFIG_FILE,
  defaultConfig,
  detectFramework,
  findConfigFile,
  type Framework,
  frameworks,
  hasDependency,
  htmlFiles,
  readConfig,
  readPackageJson,
  themes,
  writeConfig,
} from '../lib/project'
import { DEFAULT_REGISTRY } from '../lib/registry'

export const init = defineCommand({
  name: 'init',
  summary: 'Add the CSS, a theme and the element autoloader (or the Nuxt module) to a project and write ui.json.',
  usage: 'init [--framework nuxt|vite|html] [--theme default|flat|depth|mono]',
  help: [
    '    --framework <name>   nuxt, vite or html (detected when omitted)',
    '    --theme <name>       default, flat, depth or mono (default: default)',
    '    --path <dir>         Where `add` writes recipes, a folder or a tsconfig alias (default: ui/)',
    '    --registry <source>  Registry URL or directory to record in ui.json',
    '    --no-install         Do not install the package (print the command instead)',
    '    --dry-run            Show what would change without writing',
    '    --cwd <dir>          Run as if started in <dir>',
    '-y, --yes                Accept the detected setup without asking',
  ],
  options: {
    framework: { type: 'string' },
    theme: { type: 'string' },
    path: { type: 'string' },
    registry: { type: 'string' },
    install: { type: 'boolean', default: true },
    'dry-run': { type: 'boolean' },
    cwd: { type: 'string' },
    yes: { type: 'boolean', short: 'y' },
  },
  async run({ io, log, prompts, values }) {
    const root = resolve(io.cwd, values.cwd ?? '.')
    if (!existsSync(root)) throw new UserError(`${root} does not exist.`)
    const dryRun = Boolean(values['dry-run'])
    const existing = await readConfig(root)

    const detected = detectFramework(root)
    let framework = (values.framework ?? existing?.framework ?? detected) as Framework
    if (!frameworks.includes(framework)) throw new UserError(`Unknown framework "${framework}". Use ${frameworks.join(', ')}.`)
    if (!values.framework && io.interactive) {
      framework = await prompts.select('Project type', frameworks.map(value => ({ value, label: value })), framework)
    }

    const theme = values.theme ?? existing?.theme ?? 'default'
    if (!themes.includes(theme as (typeof themes)[number])) throw new UserError(`Unknown theme "${theme}". Use ${themes.join(', ')}.`)

    log.step(`Setting up a ${framework} project in ${relative(io.cwd, root) || '.'}${dryRun ? ' (dry run)' : ''}`)
    const write = async (file: string, content: string) => {
      if (!dryRun) await writeFile(file, content)
      log.success(`${dryRun ? 'Would update' : 'Updated'} ${relative(root, file)}`)
    }

    if (framework === 'html') {
      const pages = htmlFiles(root)
      if (pages.length === 0) log.warn('No HTML files found. Add the tags from the getting started guide to your pages.')
      const version = ownPackage()?.version ?? DEFAULT_RANGE
      const tags = [
        `<link rel="stylesheet" href="${cdnUrl(cdnFiles.css, version)}">`,
        ...(theme === 'default' ? [] : [`<link rel="stylesheet" href="${cdnUrl(cdnFiles.theme(theme), version)}">`]),
        `<link rel="modulepreload" href="${cdnUrl(cdnFiles.autoloader, version)}">`,
        `<script type="module" src="${cdnUrl(cdnFiles.autoloader, version)}"></script>`,
      ]
      for (const page of pages) {
        let html = await readFile(page, 'utf8')
        if (!parseHead(html)) {
          log.skip(`${relative(root, page)} has no <head>, skipped`)
          continue
        }
        const before = html
        for (const tag of tags) {
          if (!headHasTag(html, tag)) html = insertIntoHead(html, tag) ?? html
        }
        if (html === before) log.skip(`${relative(root, page)} already loads the package`)
        else await write(page, html)
      }
    } else {
      await ensurePackage({ root, framework, install: values.install !== false, dryRun, log })
      if (framework === 'nuxt') {
        const file = findConfigFile(root, 'nuxt')
        if (!file) throw new UserError('No nuxt.config found. Create one or pass --framework.')
        const source = await readFile(file, 'utf8')
        let updated = addToArray(source, 'modules', '\'webui.dev/nuxt\'')
        if (updated !== undefined && theme !== 'default') updated = addToArray(updated, 'css', `'webui.dev/css/themes/${theme}.css'`)
        if (updated === undefined) {
          log.warn(`Could not edit ${relative(root, file)}. Add 'webui.dev/nuxt' to its modules yourself.`)
        } else if (updated === source) {
          log.skip(`${relative(root, file)} already uses the module`)
        } else {
          await write(file, updated)
        }
      } else {
        const entry = await findViteEntry(root)
        if (!entry) {
          log.warn('No module entry found. Import "webui.dev/css" and "webui.dev/autoloader" in your main script.')
        } else {
          const source = await readFile(entry, 'utf8')
          const imports = [
            'import \'webui.dev/css\'',
            ...(theme === 'default' ? [] : [`import 'webui.dev/css/themes/${theme}.css'`]),
            'import \'webui.dev/autoloader\'',
          ].filter(line => !source.includes(line.slice(8, -1)))
          if (imports.length === 0) log.skip(`${relative(root, entry)} already imports the package`)
          else await write(entry, `${imports.join('\n')}\n${source}`)
        }
      }
    }

    const config = {
      ...defaultConfig(framework),
      ...existing,
      framework,
      theme,
      registry: values.registry ? projectRelative(root, io.cwd, values.registry) : existing?.registry ?? DEFAULT_REGISTRY,
      paths: { ...existing?.paths, ui: values.path ?? existing?.paths?.ui ?? 'ui/' },
    }
    if (!dryRun) await writeConfig(root, config)
    log.success(`${dryRun ? 'Would write' : 'Wrote'} ${CONFIG_FILE}`)

    log.line()
    log.line(`Add recipes with ${log.code('npx webui.dev add <name>')}, for example ${log.code('npx webui.dev add alert-dialog')}.`)
  },
})

/** ui.json paths are read from the project root, so a local registry given on the command line is stored relative to it. */
function projectRelative(root: string, cwd: string, source: string) {
  if (/^https?:\/\//i.test(source) || source.startsWith('file:') || isAbsolute(source)) return source
  const path = relative(root, resolve(cwd, source)).split('\\').join('/')
  return path.startsWith('.') ? path : `./${path}`
}

async function ensurePackage({ root, framework, install, dryRun, log }: {
  root: string
  framework: Framework
  install: boolean
  dryRun: boolean
  log: import('../lib/io').Logger
}) {
  const pkg = readPackageJson(root)
  if (!pkg) throw new UserError(`A ${framework} project needs a package.json in ${root}.`)
  if (hasDependency(pkg, 'webui.dev')) return
  const command = addCommand(await detectPackageManager(root), ['webui.dev'])
  if (!install || dryRun) {
    log.step(`Install the package: ${log.code(formatCommand(command))}`)
    return
  }
  log.step(`Running ${formatCommand(command)}`)
  const code = await runCommand(command, root)
  if (code !== 0) throw new UserError(`${formatCommand(command)} failed.`)
}

/**
 * Adds a value to an array property of the object passed to defineNuxtConfig (or `export default {`).
 * Returns the source unchanged when the value is already there, undefined when the shape is unknown.
 */
export function addToArray(source: string, property: string, value: string) {
  if (source.includes(value.slice(1, -1))) return source
  const array = new RegExp(`\\b${property}\\s*:\\s*\\[`).exec(source)
  if (array) {
    const at = array.index + array[0].length
    const rest = source.slice(at)
    const lineBreak = /^[ \t]*\n([ \t]*)/.exec(rest)
    if (lineBreak) return `${source.slice(0, at)}\n${lineBreak[1]}${value},${rest}`
    return `${source.slice(0, at)}${value}${/^\s*\]/.test(rest) ? '' : ', '}${rest}`
  }
  const object = /(?:defineNuxtConfig\(\s*|export\s+default\s+)\{/.exec(source)
  if (!object) return undefined
  const at = object.index + object[0].length
  const rest = source.slice(at)
  if (/^\s*\}/.test(rest)) return `${source.slice(0, at)}\n  ${property}: [${value}],\n${rest.trimStart()}`
  const indent = /^[ \t]*\n([ \t]*)/.exec(rest)?.[1] ?? '  '
  return `${source.slice(0, at)}\n${indent}${property}: [${value}],${rest}`
}

async function findViteEntry(root: string) {
  const index = join(root, 'index.html')
  if (existsSync(index)) {
    const html = await readFile(index, 'utf8')
    const src = /<script[^>]*type=["']module["'][^>]*src=["']([^"']+)["']/i.exec(html)?.[1]
      ?? /<script[^>]*src=["']([^"']+)["'][^>]*type=["']module["']/i.exec(html)?.[1]
    if (src && !/^https?:/.test(src)) {
      const file = join(root, src.replace(/^\//, ''))
      if (existsSync(file)) return file
    }
  }
  for (const name of ['main.ts', 'main.js', 'main.tsx', 'main.jsx', 'index.ts', 'index.js']) {
    const file = join(root, 'src', name)
    if (existsSync(file)) return file
  }
  return undefined
}
