import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { readdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { defineNuxtModule } from 'nuxt/kit'

/** Inline scripts the CSP must allow: classic, module, import map and speculation rules. */
const executable = new Set(['', 'text/javascript', 'module', 'importmap', 'speculationrules'])

/**
 * After `nuxt generate`, adds the hashes of every inline script of the prerendered pages
 * (the color-scheme script, Nuxt's import map and config script) to the Content-Security-Policy
 * in _headers, so the policy needs neither 'unsafe-inline' nor manual updates.
 */
export default defineNuxtModule({
  meta: { name: 'security-headers' },
  setup(_options, nuxt) {
    // Nuxt prerenders first and copies public/ (with _headers) afterwards, so both are ready here.
    nuxt.hook('nitro:build:public-assets', async (nitro) => {
      const publicDir = nitro.options.output.publicDir
      const headersFile = join(publicDir, '_headers')
      if (!existsSync(headersFile)) return

      const hashes = new Set<string>()
      for (const name of await readdir(publicDir, { recursive: true })) {
        if (!name.endsWith('.html')) continue
        const html = await readFile(join(publicDir, name), 'utf8')
        for (const [, attributes = '', code = ''] of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
          const type = /\btype=["']?([^"'\s>]+)/i.exec(attributes)?.[1]?.toLowerCase() ?? ''
          if (/\bsrc=/i.test(attributes) || !executable.has(type)) continue
          hashes.add(`'sha256-${createHash('sha256').update(code).digest('base64')}'`)
        }
      }
      if (hashes.size === 0) return

      const headers = await readFile(headersFile, 'utf8')
      await writeFile(headersFile, headers.replace(/(script-src 'self')((?: 'sha256-[^']+')*)/g, `$1${[...hashes].map(hash => ` ${hash}`).join('')}`))
      nitro.logger.info(`Content-Security-Policy: ${hashes.size} inline script hashes written to _headers`)
    })
  },
})
