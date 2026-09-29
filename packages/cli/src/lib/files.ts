import { existsSync } from 'node:fs'
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, isAbsolute, join, normalize, relative, sep } from 'node:path'
import type { RegistryFile } from './registry'

/** Joins a registry target to a root directory and refuses paths that leave it. */
export function safeJoin(root: string, target: string) {
  const clean = normalize(target.replace(/\\/g, '/'))
  if (isAbsolute(clean) || clean === '..' || clean.startsWith(`..${sep}`) || clean.startsWith('../')) {
    throw new Error(`Refusing to write outside the project: ${target}`)
  }
  const file = join(root, clean)
  const rel = relative(root, file)
  if (rel.startsWith('..') || isAbsolute(rel)) throw new Error(`Refusing to write outside the project: ${target}`)
  return file
}

export function decodeFile(file: RegistryFile) {
  return file.encoding === 'base64' ? Buffer.from(file.content ?? '', 'base64') : Buffer.from(file.content ?? '', 'utf8')
}

export async function readIfExists(file: string) {
  try {
    return await readFile(file)
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined
    throw error
  }
}

export async function writeFileDeep(file: string, content: string | Uint8Array) {
  await mkdir(dirname(file), { recursive: true })
  await writeFile(file, content)
}

export function isDirectoryEmpty(dir: string, ignore = new Set(['.git', '.DS_Store'])) {
  if (!existsSync(dir)) return Promise.resolve(true)
  return readdir(dir).then(entries => entries.every(entry => ignore.has(entry)))
}

const skipDirectories = new Set(['node_modules', 'dist', '.nuxt', '.output', '.data', '.cache', '.git', '.vite'])

/** Lists files under a directory (posix-style relative paths), skipping build output and dependencies. */
export async function listFiles(root: string, dir = root): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true })
  const files: string[] = []
  for (const entry of entries.toSorted((a, b) => a.name.localeCompare(b.name))) {
    if (entry.name === '.DS_Store') continue
    const full = join(dir, entry.name)
    if (entry.isDirectory()) {
      if (!skipDirectories.has(entry.name)) files.push(...await listFiles(root, full))
    } else if (entry.isFile()) {
      files.push(relative(root, full).split(sep).join('/'))
    }
  }
  return files
}

export function isProbablyText(buffer: Uint8Array) {
  const sample = buffer.subarray(0, 4096)
  return !sample.includes(0)
}
