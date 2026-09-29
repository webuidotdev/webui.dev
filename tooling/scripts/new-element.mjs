#!/usr/bin/env node
// Scaffolds packages/elements/<tag>/ from packages/elements/_template:
//   pnpm new:element sheet-view
// Renames the files and every `example-element` / `ExampleElement` / `Example element`, drops
// the template-only notes, and prints the next steps. It never overwrites an existing folder.
import { cpSync, existsSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { elementsDir, pascal, root } from './lib/elements.mjs'

const tag = process.argv[2]
if (!tag || !/^[a-z][a-z\d]*-[a-z\d]+(-[a-z\d]+)*$/.test(tag)) {
  console.error('Usage: pnpm new:element <tag>   (two or more lowercase words joined by hyphens, e.g. sheet-view)')
  process.exit(1)
}
const target = join(elementsDir, tag)
if (existsSync(target)) {
  console.error(`${relative(root, target)} already exists.`)
  process.exit(1)
}

const name = pascal(tag)
const title = tag.replace(/-/g, ' ').replace(/^./, (char) => char.toUpperCase())

cpSync(join(elementsDir, '_template'), target, { recursive: true })
renameSync(join(target, 'ExampleElement.ce.vue'), join(target, `${name}.ce.vue`))
renameSync(join(target, 'example-element.test.ts'), join(target, `${tag}.test.ts`))

for (const file of readdirSync(target)) {
  const path = join(target, file)
  let text = readFileSync(path, 'utf8')
    .replaceAll('example-element', tag)
    .replaceAll('ExampleElement', name)
    .replaceAll('Example element', title)
    .split('\n')
    .filter((line) => !line.startsWith('// Template:'))
    .join('\n')
  if (file === 'README.md') text = `${text.split('\n## Copying this template')[0].trimEnd()}\n`
  writeFileSync(path, text)
}

console.log(`Created ${relative(root, target)}/ from the template:
  ${readdirSync(target).join('\n  ')}

Next:
  1. Rewrite schema.ts (the single source of truth), then ${name}.ce.vue, then ${tag}.test.ts.
  2. Add packages/css/src/skins/${tag}.css, apps/website/content/elements/${tag}.md and the playground page.
  3. pnpm manifest && pnpm --filter @ui/elements typecheck && pnpm --filter @ui/elements test`)
