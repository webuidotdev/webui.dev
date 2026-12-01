// Where a page comes from in the repository, and when that file last changed (git), for the
// "Edit this page" link and the "Last updated" date. Pages are prerendered, so git runs at build
// time; without git (a runtime function) the date is left out.
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { dirname, join } from 'node:path'

export interface PageSource {
  /** The file, relative to the repository root. */
  file: string
  /** Hand-written Markdown, edited on GitHub; otherwise generated from this file. */
  editable: boolean
  /** ISO date of the file's last commit. */
  updated?: string
}

function repositoryRoot() {
  let dir = process.cwd()
  while (!existsSync(join(dir, 'pnpm-workspace.yaml'))) {
    const parent = dirname(dir)
    if (parent === dir) return undefined
    dir = parent
  }
  return dir
}

const root = repositoryRoot()
const exists = (file: string) => (root ? existsSync(join(root, file)) : false)
const content = 'apps/website/content'

/** The repository file a page is written in, or generated from. */
export function sourceFile(path: string): Omit<PageSource, 'updated'> | undefined {
  const slug = path.replace(/^\/+|\/+$/g, '')
  const [section, name] = slug.split('/')
  if (section === 'elements' && name) {
    const authored = `${content}/elements/${name}.md`
    return exists(authored) ? { file: authored, editable: true } : { file: `packages/elements/${name}/schema.ts`, editable: false }
  }
  if (section === 'patterns' && name) {
    const authored = `${content}/patterns/${name}.md`
    return exists(authored) ? { file: authored, editable: true } : { file: `registry/items/${name}/meta.json`, editable: false }
  }
  if (section === 'method') {
    return { file: `docs/method/${name ? `${name}.md` : 'README.md'}`, editable: true }
  }
  for (const file of [`${content}/${slug}.md`, `${content}/${slug}/index.md`]) {
    if (exists(file)) return { file, editable: true }
  }
  return undefined
}

const dates = new Map<string, string | undefined>()

/** The date of the file's last commit, once per file. */
function lastCommit(file: string) {
  if (!dates.has(file)) {
    let date: string | undefined
    try {
      date = execFileSync('git', ['log', '-1', '--format=%cI', '--', file], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim() || undefined
    } catch {
      date = undefined
    }
    dates.set(file, date)
  }
  return dates.get(file)
}

export function pageSource(path: string): PageSource | undefined {
  const source = sourceFile(path)
  if (!source || !exists(source.file)) return undefined
  const updated = lastCommit(source.file)
  return { ...source, ...(updated ? { updated } : {}) }
}
