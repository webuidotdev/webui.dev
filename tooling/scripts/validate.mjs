#!/usr/bin/env node
// Validates the Custom Elements Manifest shipped in packages/ui/dist against the package:
// @wc-toolkit/cem-validator rules (package.json fields, schema version, tag names, module and
// definition paths, exported types), then checks that every path the manifest points at
// exists and that tags.json matches it. Run after `pnpm build`.
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { validateCem } from '@wc-toolkit/cem-validator'
import { root } from './lib/elements.mjs'

const packageDir = join(root, 'packages/ui')
const read = (file) => JSON.parse(readFileSync(join(packageDir, file), 'utf8'))
const manifestFile = 'dist/custom-elements.json'
if (!existsSync(join(packageDir, manifestFile))) {
  console.error('validate: packages/ui/dist/custom-elements.json is missing. Run `pnpm build` first.')
  process.exit(1)
}
const manifest = read(manifestFile)

// The validator resolves paths from the working directory: the package root.
process.chdir(packageDir)
await validateCem(manifest, {
  packageJsonPath: './package.json',
  cemFileName: 'custom-elements.json',
  rules: {
    packageJson: { packageType: 'error', main: 'error', module: 'error', types: 'error', exports: 'error', customElementsProperty: 'error', publishedCem: 'error' },
    // typeDefinitionPath is off: the rule rejects any `.d.ts` path. Types are checked below.
    manifest: { schemaVersion: 'error', modulePath: 'error', definitionPath: 'error', typeDefinitionPath: 'off', exportTypes: 'error', tagName: 'error' },
  },
})

const problems = []
const declared = []
for (const module of manifest.modules ?? []) {
  if (!existsSync(join(packageDir, module.path))) problems.push(`module ${module.path} is missing`)
  for (const declaration of module.declarations ?? []) {
    if (!declaration.customElement) continue
    declared.push(declaration.tagName)
    const types = module.path.replace(/\.js$/, '.d.ts')
    if (!existsSync(join(packageDir, types))) problems.push(`types ${types} are missing`)
  }
}
const duplicates = declared.filter((tag, index) => declared.indexOf(tag) !== index)
if (duplicates.length) problems.push(`tags declared twice: ${duplicates.join(', ')}`)
const tags = read('dist/tags.json')
if (JSON.stringify(tags.toSorted()) !== JSON.stringify(declared.toSorted())) problems.push(`tags.json (${tags.join(', ')}) doesn't match the manifest (${declared.join(', ')})`)

if (problems.length) {
  console.error(`validate: ${problems.length} problem${problems.length === 1 ? '' : 's'}:\n  ${problems.join('\n  ')}`)
  process.exit(1)
}
console.log(`validate: manifest OK (${declared.length} element${declared.length === 1 ? '' : 's'}).`)
