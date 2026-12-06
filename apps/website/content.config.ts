// Collections:
//   docs      content/**/*.md except elements/ and patterns/: guides and reference pages
//   elements  one page per element: content/elements/<tag>.md (docs/contracts/element-api.md §10),
//             or, until it's written, a reference generated from the element's manifest entry
//   patterns  one page per registry pattern (registry/items/<name>/meta.json), generated so a new
//             pattern appears without writing a page; content/patterns/<name>.md replaces the
//             generated page, and inherits the registry fields it leaves out
//   snippets  content/snippets/*.md: highlighted code for Vue pages (the home page), not routed
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineCollection, defineCollectionSource, defineContentConfig, z } from '@nuxt/content'

const contentDir = fileURLToPath(new URL('./content', import.meta.url))
const registryDir = fileURLToPath(new URL('../../registry', import.meta.url))
// The same metadata the server reads (nuxt.config.ts).
const generatedDir = process.env.UI_GENERATED_DIR
  ? resolve(process.env.UI_GENERATED_DIR)
  : fileURLToPath(new URL('../../tooling/generated', import.meta.url))

interface RegistryFile {
  path: string
  target?: string
  content?: string
}

interface RegistryItem {
  name: string
  type?: string
  title?: string
  description?: string
  categories?: string[]
  docs?: string
  files?: RegistryFile[]
  meta?: { platform?: string[]; apg?: string; wave?: string; status?: string; elements?: string[]; type?: string }
}

const readJson = <T>(file: string): T | undefined => {
  try {
    return JSON.parse(readFileSync(file, 'utf8')) as T
  } catch {
    return undefined
  }
}

/** A registry pattern with its file contents (the built item, else the sources). */
function registryPattern(name: string): RegistryItem | undefined {
  const built = readJson<RegistryItem>(join(registryDir, 'dist/r', `${name}.json`))
  if (built) return built.meta?.type === 'registry:pattern' || built.type === 'registry:block' ? built : undefined
  const meta = readJson<RegistryItem>(join(registryDir, 'items', name, 'meta.json'))
  if (!meta || meta.type !== 'registry:pattern') return undefined
  const files = (meta.files ?? []).map((file) => ({ ...file, content: readFileSync(join(registryDir, 'items', name, file.path), 'utf8') }))
  return { ...meta, files }
}

function registryPatternNames() {
  const dir = join(registryDir, 'items')
  if (!existsSync(dir)) return []
  return readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && !entry.name.startsWith('_'))
    .map((entry) => entry.name)
    .filter((name) => registryPattern(name))
}

/** Pages written by hand in content/<folder>/, without the "_" drafts. */
function authoredNames(folder: string) {
  const dir = join(contentDir, folder)
  if (!existsSync(dir)) return []
  return readdirSync(dir)
    .filter((file) => file.endsWith('.md') && !file.startsWith('_'))
    .map((file) => file.replace(/\.md$/, ''))
}

/** A fence longer than any run of backticks in the code. */
const fence = (code: string) => '`'.repeat(Math.max(3, ...[...code.matchAll(/`+/g)].map(([run]) => run.length + 1)))

const language = (path: string) => ({ html: 'html', css: 'css', js: 'js', mjs: 'js', ts: 'ts', json: 'json' })[path.split('.').pop() ?? ''] ?? 'text'

/** The registry files as the fenced code blocks a ::demo takes. */
function demoFiles(item: RegistryItem) {
  return (item.files ?? [])
    .filter((file) => file.content !== undefined && ['html', 'css', 'js'].includes(language(file.path)))
    .map((file) => {
      const code = String(file.content).replace(/\n$/, '')
      const marks = fence(code)
      return `${marks}${language(file.path)} [${file.path.split('/').pop()}]\n${code}\n${marks}`
    })
    .join('\n\n')
}

/** Front-matter fields a pattern page inherits from the registry (YAML accepts JSON values). */
function registryFields(item: RegistryItem) {
  return {
    title: item.title ?? item.name,
    description: item.description ?? '',
    pattern: item.name,
    categories: item.categories ?? [],
    platform: item.meta?.platform ?? [],
    elements: item.meta?.elements ?? [],
    ...(item.meta?.apg ? { apg: item.meta.apg } : {}),
    ...(item.meta?.wave ? { wave: item.meta.wave } : {}),
    status: item.meta?.status ?? 'experimental',
  }
}

/** Paths as a ::file-tree: a nested Markdown list, folders first, each with a trailing slash. */
function fileTree(paths: string[]) {
  interface Folder {
    folders: Map<string, Folder>
    files: string[]
  }
  const root: Folder = { folders: new Map(), files: [] }
  for (const path of paths) {
    const parts = path.split('/')
    const file = parts.pop() ?? ''
    let folder = root
    for (const part of parts) {
      if (!folder.folders.has(part)) folder.folders.set(part, { folders: new Map(), files: [] })
      folder = folder.folders.get(part) ?? folder
    }
    folder.files.push(file)
  }
  const lines = (folder: Folder, depth: number): string[] => [
    ...[...folder.folders].toSorted(([a], [b]) => a.localeCompare(b)).flatMap(([name, child]) => [`${'  '.repeat(depth)}- ${name}/`, ...lines(child, depth + 1)]),
    ...folder.files.toSorted().map((file) => `${'  '.repeat(depth)}- ${file}`),
  ]
  return `::file-tree\n${lines(root, 0).join('\n')}\n::`
}

const frontMatter = (fields: Record<string, unknown>) =>
  `---\n${Object.entries(fields)
    .map(([key, value]) => `${key}: ${JSON.stringify(value)}`)
    .join('\n')}\n---\n`

function generatedPage(item: RegistryItem) {
  const sections = [
    frontMatter(registryFields(item)),
    // Overlays need room to open inside the preview.
    `::demo{pattern="${item.name}"${item.categories?.includes('overlays') ? ' height="440"' : ''}}\n${demoFiles(item)}\n::`,
    item.docs ? `## Usage\n\n${item.docs.trim()}` : '',
    [
      '## Add it to your project',
      'The CLI copies the files into your project, next to your own code, so you can change anything:',
      `\`\`\`sh\nnpx webui.dev add ${item.name}\n\`\`\``,
      (item.files ?? []).length
        ? `It writes these files to the recipes folder set in \`ui.json\` (\`ui/\` by default):\n\n${fileTree((item.files ?? []).map((file) => `ui/${file.target ?? file.path}`))}`
        : '',
    ]
      .filter(Boolean)
      .join('\n\n'),
    item.meta?.platform?.length ? `## Platform\n\n::tiers{pattern="${item.name}"}\n::` : '',
    item.meta?.apg ? `## Accessibility\n\nThe markup follows the [ARIA Authoring Practices guidance](${item.meta.apg}) for this pattern.` : '',
  ]
  return sections.filter(Boolean).join('\n\n') + '\n'
}

/** An authored page: its own front-matter first, registry fields for what it leaves out; an empty ::demo{pattern} gets the files. */
function authoredPage(source: string, item: RegistryItem | undefined) {
  if (!item) return source
  const match = source.match(/^---\n([\s\S]*?)\n---\n?/)
  const own = new Set([...(match?.[1] ?? '').matchAll(/^([A-Za-z_][\w-]*):/gm)].map(([, key]) => key))
  const inherited = Object.fromEntries(Object.entries(registryFields(item)).filter(([key]) => !own.has(key)))
  const body = (match ? source.slice(match[0].length) : source).replace(
    new RegExp(`::demo\\{([^}]*pattern="${item.name}"[^}]*)\\}\\s*\\n::`, 'g'),
    (_, attributes: string) => `::demo{${attributes}}\n${demoFiles(item)}\n::`,
  )
  const head = match ? `---\n${match[1]}${Object.keys(inherited).length ? `\n${frontMatter(inherited).slice(4, -4)}` : ''}\n---\n` : frontMatter(inherited)
  return `${head}${body}`
}

const patternsSource = defineCollectionSource({
  getKeys: async () => [...new Set([...registryPatternNames(), ...authoredNames('patterns')])].toSorted().map((name) => `${name}.md`),
  getItem: async (key) => {
    const name = key.replace(/\.md$/, '')
    const authored = join(contentDir, 'patterns', key)
    const item = registryPattern(name)
    if (existsSync(authored)) return authoredPage(readFileSync(authored, 'utf8'), item)
    return item ? generatedPage(item) : ''
  },
})
Object.assign(patternsSource, { prefix: '/patterns' })

interface ElementDeclaration {
  tagName?: string
  description?: string
  summary?: string
  status?: string
  category?: string
  wave?: string
  apg?: string
  anatomy?: unknown[]
  platform?: string[]
}

/** Element declarations from the Custom Elements Manifest (tooling/generated). */
function manifestElements() {
  const manifest = readJson<{ modules?: { declarations?: ElementDeclaration[] }[] }>(join(generatedDir, 'custom-elements.json'))
  return (manifest?.modules ?? []).flatMap((module) => module.declarations ?? []).filter((declaration) => declaration.tagName)
}

/** `sheet-view` → "Sheet view". */
const titleOf = (tag: string) => tag.charAt(0).toUpperCase() + tag.slice(1).replaceAll('-', ' ')

/** The reference an element gets until its guide is written: anatomy, API and platform, all from the manifest. */
function generatedElementPage(declaration: ElementDeclaration & { tagName: string }) {
  const tag = declaration.tagName
  return (
    [
      frontMatter({
        title: titleOf(tag),
        description: declaration.description ?? declaration.summary ?? '',
        tag,
        category: declaration.category ?? 'Other',
        ...(declaration.wave ? { wave: declaration.wave } : {}),
        status: declaration.status === 'stable' ? 'stable' : 'experimental',
        ...(declaration.apg ? { apg: declaration.apg } : {}),
      }),
      "::callout\nThis reference comes from the element's manifest. Its guide, with demos, is being written.\n::",
      declaration.anatomy?.length ? `## Anatomy\n\n::anatomy{tag="${tag}"}\n::` : '',
      `## API\n\n::api{tag="${tag}"}\n::`,
      declaration.platform?.length ? `## Platform\n\n::tiers{tag="${tag}"}\n::` : '',
    ]
      .filter(Boolean)
      .join('\n\n') + '\n'
  )
}

const elementsSource = defineCollectionSource({
  getKeys: async () =>
    [...new Set([...manifestElements().map((declaration) => declaration.tagName ?? ''), ...authoredNames('elements')])]
      .filter(Boolean)
      .toSorted()
      .map((tag) => `${tag}.md`),
  getItem: async (key) => {
    const authored = join(contentDir, 'elements', key)
    if (existsSync(authored)) return readFileSync(authored, 'utf8')
    const declaration = manifestElements().find((entry) => `${entry.tagName}.md` === key)
    return declaration?.tagName ? generatedElementPage({ ...declaration, tagName: declaration.tagName }) : ''
  },
})
Object.assign(elementsSource, { prefix: '/elements' })

/**
 * The method (docs/method/*.md) as pages under /method, from the same files the repository
 * reads: README.md is the section's index, the first heading the title, and links between the
 * files point at their pages.
 */
const methodDir = fileURLToPath(new URL('../../docs/method', import.meta.url))
const methodOrder = ['README.md', 'jobs.md', 'surfaces.md', 'flow.md', 'anti-patterns.md']
const methodSource = defineCollectionSource({
  getKeys: async () =>
    existsSync(methodDir)
      ? readdirSync(methodDir)
          .filter((file) => file.endsWith('.md'))
          .map((file) => (file === 'README.md' ? 'index.md' : file))
      : [],
  getItem: async (key) => {
    const file = key === 'index.md' ? 'README.md' : key
    const text = readFileSync(join(methodDir, file), 'utf8')
    const heading = /^#\s+(.+)$/m.exec(text)?.[1] ?? file
    const title = file === 'README.md' ? 'The method' : heading
    const body = text
      .replace(/^#\s+.+\n+/, '')
      .replace(/\]\((?:\.\/)?([\w-]+)\.md(#[\w-]+)?\)/g, (_, name: string, hash = '') => `](/method${name === 'README' ? '' : `/${name}`}${hash})`)
      .replace(/\]\(\.\.\/([^)]+)\)/g, '](https://github.com/webuidotdev/webui.dev/blob/main/docs/$1)')
    // The first paragraph is the page's description, shown under the title, so it leaves the body.
    const [lead = '', ...rest] = body.split('\n\n')
    const isProse = lead.trim() && !/^[|#\-\d]/.test(lead.trim())
    const description = isProse ? lead.replace(/\s+/g, ' ').trim() : ''
    const frontmatter = [`title: ${JSON.stringify(title)}`, `description: ${JSON.stringify(description)}`, `navTitle: ${JSON.stringify(file === 'README.md' ? 'Overview' : heading)}`, `order: ${methodOrder.indexOf(file) + 1 || 50}`]
    return `---\n${frontmatter.join('\n')}\n---\n\n${isProse ? rest.join('\n\n') : body}`
  },
})
Object.assign(methodSource, { prefix: '/method' })

export default defineContentConfig({
  collections: {
    docs: defineCollection({
      type: 'page',
      source: [{ include: '**/*.md', exclude: ['elements/**', 'patterns/**', 'snippets/**', '**/_*.md'] }, methodSource],
      schema: z.object({
        /** Position in its sidebar group. */
        order: z.number().default(100),
        /** Shorter title for the sidebar. */
        navTitle: z.string().optional(),
        /** A short label next to the title, e.g. "New". */
        badge: z.string().optional(),
        /** Show "On this page". */
        toc: z.boolean().default(true),
      }),
    }),
    elements: defineCollection({
      type: 'page',
      source: elementsSource,
      schema: z.object({
        tag: z.string(),
        category: z.string().default('Other'),
        wave: z.string().optional(),
        status: z.enum(['experimental', 'stable']).default('experimental'),
        apg: z.string().optional(),
      }),
    }),
    snippets: defineCollection({
      type: 'page',
      source: 'snippets/*.md',
    }),
    patterns: defineCollection({
      type: 'page',
      source: patternsSource,
      schema: z.object({
        pattern: z.string(),
        categories: z.array(z.string()).default([]),
        platform: z.array(z.string()).default([]),
        elements: z.array(z.string()).default([]),
        apg: z.string().optional(),
        wave: z.string().optional(),
        status: z.string().default('experimental'),
      }),
    }),
  },
})
