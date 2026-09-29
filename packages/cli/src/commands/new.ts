import { basename, join, relative, resolve } from 'node:path'
import { defineCommand, UserError } from '../command'
import { ownPackage } from '../lib/cdn'
import { isDirectoryEmpty, safeJoin, writeFileDeep } from '../lib/files'
import { fromUserAgent, installCommand, runCommand, runScriptCommand, formatCommand } from '../lib/package-manager'
import { DEFAULT_REGISTRY, openRegistry } from '../lib/registry'
import {
  findBundledStarter,
  type Flavor,
  flavorHints,
  flavors,
  prepareStarter,
  refreshCsp,
  starterFromDirectory,
  starterFromRegistry,
  type Template,
  templateHints,
  templates,
} from '../lib/starters'
import { useVendoredCopy, vendorPackage } from '../lib/vendor'

export const create = defineCommand({
  name: 'new',
  summary: 'Create a project from a starter (blank, site or app; HTML, Vite or Nuxt).',
  usage: 'new <dir> [--template blank|site|app] [--flavor html|vite|nuxt]',
  help: [
    '-t, --template <name>    blank, site or app (default: blank)',
    '-f, --flavor <name>      html, vite or nuxt (default: html)',
    '    --registry <source>  Registry URL or directory to take the starter from',
    '    --vendor             Copy the package files into vendor/ instead of loading them from the CDN (html)',
    '    --install            Install dependencies after creating the project (vite, nuxt)',
    '    --force              Write into a folder that is not empty',
    '    --cwd <dir>          Run as if started in <dir>',
    '-y, --yes                Use defaults instead of asking',
  ],
  options: {
    template: { type: 'string', short: 't' },
    flavor: { type: 'string', short: 'f' },
    registry: { type: 'string' },
    vendor: { type: 'boolean' },
    install: { type: 'boolean' },
    force: { type: 'boolean' },
    cwd: { type: 'string' },
    yes: { type: 'boolean', short: 'y' },
  },
  async run({ io, log, prompts, values, positionals }) {
    const cwd = resolve(io.cwd, values.cwd ?? '.')

    let dir = positionals[0]
    if (!dir) {
      if (!io.interactive) throw new UserError('Name the folder to create, for example: npx webui.dev new my-site')
      dir = await prompts.text('Project folder', 'my-site')
    }

    const template = values.template ?? (io.interactive
      ? await prompts.select('Template', templates.map(value => ({ value, label: value, hint: templateHints[value] })), 'blank')
      : 'blank')
    if (!templates.includes(template as Template)) throw new UserError(`Unknown template "${template}". Use ${templates.join(', ')}.`)

    const flavor = values.flavor ?? (io.interactive
      ? await prompts.select('Flavor', flavors.map(value => ({ value, label: value, hint: flavorHints[value] })), 'html')
      : 'html')
    if (!flavors.includes(flavor as Flavor)) throw new UserError(`Unknown flavor "${flavor}". Use ${flavors.join(', ')}.`)

    const target = resolve(cwd, dir)
    if (!values.force && !await isDirectoryEmpty(target)) {
      const overwrite = io.interactive && await prompts.confirm(`${relative(cwd, target) || '.'} is not empty. Write into it anyway?`, false)
      if (!overwrite) throw new UserError(`${target} is not empty. Pick another folder or pass --force.`)
    }

    const bundled = values.registry ? undefined : findBundledStarter(template as Template, flavor as Flavor)
    const registrySource = values.registry ?? DEFAULT_REGISTRY
    const source = bundled ?? registrySource
    log.step(`Reading the ${template} starter (${flavor}) from ${source}`)
    const raw = bundled
      ? await starterFromDirectory(bundled)
      : await starterFromRegistry(openRegistry(registrySource, io), template as Template, flavor as Flavor)
    if (raw.length === 0) throw new UserError(`The ${template}-${flavor} starter has no files.`)

    let files = prepareStarter(raw, { name: basename(target), version: ownPackage()?.version })

    if (values.vendor) {
      if (flavor !== 'html') {
        log.warn('--vendor only applies to the html flavor; Vite and Nuxt bundle the package from node_modules.')
      } else {
        const pages = files.filter(file => file.target.endsWith('.html')).map(file => file.content.toString('utf8'))
        const vendored = await vendorPackage(pages, io)
        files = refreshCsp([...useVendoredCopy(files, vendored.base), ...vendored.files])
        log.step(`Vendored ${vendored.files.length} package files into vendor/webui.dev@${vendored.version}/`)
      }
    }

    for (const file of files) await writeFileDeep(safeJoin(target, file.target), file.content)
    log.success(`Created ${relative(cwd, target) || '.'} (${files.length} files)`)

    const manager = fromUserAgent(io.env.npm_config_user_agent) ?? 'npm'
    const steps = [`cd ${relative(cwd, target) || '.'}`]
    if (flavor === 'html') {
      steps.push('Serve the folder with any static file server, for example: npx serve .')
    } else {
      if (values.install) {
        log.step(`Installing dependencies with ${manager}`)
        const code = await runCommand(installCommand(manager), target)
        if (code !== 0) log.warn(`${formatCommand(installCommand(manager))} failed. Run it again inside the project.`)
      } else {
        steps.push(formatCommand(installCommand(manager)))
      }
      steps.push(runScriptCommand(manager, 'dev'))
    }

    log.line()
    log.line(log.bold('Next steps'))
    steps.forEach(step => log.line(`  ${log.code(step)}`))
    log.line()
    log.line(`Read ${log.code(join(relative(cwd, target) || '.', 'README.md'))} for what is inside and how to deploy it.`)
  },
})
