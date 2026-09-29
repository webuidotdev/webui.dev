// Vite plugin that lets test tooling import `@ui/test/*` and workspace packages
// (`@ui/core/...`) as if the files lived in `host`, the package that declares those
// dependencies (tooling/test itself depends only on axe-core).
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Plugin } from 'vite'

export const testDir = dirname(fileURLToPath(import.meta.url))

export function testImports(host: string): Plugin {
  const importer = join(host, 'package.json')
  return {
    name: 'ui:test-imports',
    enforce: 'pre',
    config: () => ({
      resolve: { alias: [{ find: /^@ui\/test\/(.*)$/, replacement: `${testDir}/$1` }] },
      server: { fs: { allow: [join(testDir, '../..')] } },
    }),
    async resolveId(source, from, options) {
      if (!from?.startsWith(testDir) || !source.startsWith('@ui/')) return null
      return this.resolve(source, importer, { ...options, skipSelf: true })
    },
  }
}
