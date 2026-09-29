import { mkdirSync, mkdtempSync, realpathSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { parseJsonc } from '../src/lib/jsonc'
import { resolvePathAlias } from '../src/lib/paths'

const fixtures = fileURLToPath(new URL('./fixtures/tsconfig', import.meta.url))

function expectAlias(config: string, alias: string, expected: string) {
  expect(resolvePathAlias(alias, join(fixtures, config))).toBe(join(fixtures, expected))
}

// The cases and fixtures of the 2025 prototype, resolved without the TypeScript compiler API.
describe('resolving an alias from tsconfig.json', () => {
  it('resolves the path from the root tsconfig.json', () =>
    expectAlias('tsconfig.json', '@/components/ui', 'src/components/ui'))

  it('resolves the path with `baseUrl` configured', () =>
    expectAlias('tsconfig-base-path.json', '@/components/ui', 'src/components/ui'))

  it('resolves a direct `@ui` alias to the components folder', () =>
    expectAlias('tsconfig-components-alias.json', '@ui', 'src/components/ui'))

  it('resolves a nested alias', () =>
    expectAlias('tsconfig-nested-alias.json', '@/nested/module', 'src/nested/module'))

  it('resolves with multiple aliases', () =>
    expectAlias('tsconfig-multiple-aliases.json', '@shared/utils', 'src/shared/utils'))

  it('returns the original path if no alias matches', () => {
    expect(resolvePathAlias('~/nonexistent/path/alias', join(fixtures, 'tsconfig.json'))).toBe('~/nonexistent/path/alias')
  })

  it('keeps a simple relative path', () => {
    expect(resolvePathAlias('./src/components/ui', join(fixtures, 'tsconfig.json'))).toBe('./src/components/ui')
  })

  it('resolves an alias without a symbol', () =>
    expectAlias('tsconfig-nonsymbol-alias.json', 'components/ui', 'src/components/ui'))

  it('resolves through project references', () =>
    expectAlias('tsconfig-references.json', '@browser/utils', 'referenced/src/browser/utils'))

  it('resolves through the second project reference', () =>
    expectAlias('tsconfig-references.json', '@cli/commands', 'referenced/src/cli/commands'))

  it('prefers the root paths over project references', () =>
    expectAlias('tsconfig-references-with-alias.json', '@ui', 'src/components/ui'))
})

describe('tsconfig features beyond the prototype', () => {
  it('reads comments and trailing commas', () =>
    expectAlias('tsconfig-jsonc.json', '@/ui', 'src/ui'))

  it('inherits paths through `extends`, relative to the config that declares them', () =>
    expectAlias('tsconfig-extends.json', '#ui/button', 'src/ui/button'))

  it('lets a config override inherited paths and baseUrl', () =>
    expectAlias('tsconfig-extends-override.json', '#ui/button', 'lib/ui/button'))

  it('resolves Nuxt aliases from generated configs behind references', () => {
    expectAlias('nuxt/tsconfig.json', '~/ui', 'nuxt/app/ui')
    expectAlias('nuxt/tsconfig.json', '~', 'nuxt/app')
    expectAlias('nuxt/tsconfig.json', '#server/api', 'nuxt/server/api')
  })

  it('picks the longest matching pattern', () =>
    expectAlias('tsconfig-nested-alias.json', '@/nested/deep/file', 'src/nested/deep/file'))

  it('returns the alias when the config does not exist', () => {
    expect(resolvePathAlias('@/ui', join(fixtures, 'missing.json'))).toBe('@/ui')
  })

  it('extends a config from a package', () => {
    const root = realpathSync(mkdtempSync(join(tmpdir(), 'ui-paths-')))
    const pkg = join(root, 'node_modules', '@acme', 'tsconfig')
    mkdirSync(pkg, { recursive: true })
    writeFileSync(join(pkg, 'package.json'), JSON.stringify({ name: '@acme/tsconfig', version: '1.0.0' }))
    writeFileSync(join(pkg, 'base.json'), JSON.stringify({ compilerOptions: { baseUrl: '.', paths: { '@lib/*': ['lib/*'] } } }))
    writeFileSync(join(root, 'tsconfig.json'), JSON.stringify({ extends: '@acme/tsconfig/base.json' }))
    expect(resolvePathAlias('@lib/ui', join(root, 'tsconfig.json'))).toBe(join(pkg, 'lib', 'ui'))
  })

  it('survives circular extends and references', () => {
    const root = mkdtempSync(join(tmpdir(), 'ui-paths-'))
    writeFileSync(join(root, 'a.json'), JSON.stringify({ references: [{ path: './b.json' }] }))
    writeFileSync(join(root, 'b.json'), JSON.stringify({ references: [{ path: './a.json' }] }))
    expect(resolvePathAlias('@/ui', join(root, 'a.json'))).toBe('@/ui')
  })
})

describe('parseJsonc', () => {
  it('keeps comment markers inside strings', () => {
    expect(parseJsonc('{ "url": "https://example.com/*not a comment*/", "a": [1, 2,], } // end')).toEqual({
      url: 'https://example.com/*not a comment*/',
      a: [1, 2],
    })
  })

  it('handles escaped quotes and a byte order mark', () => {
    expect(parseJsonc('﻿{ "text": "say \\"hi\\" // not a comment" }')).toEqual({ text: 'say "hi" // not a comment' })
  })
})
