import { createHash } from 'node:crypto'
import { parseAttributes } from './html'

/** Inline scripts a policy must allow: classic, module, import map and speculation rules. */
const executable = new Set(['', 'text/javascript', 'module', 'importmap', 'speculationrules'])

/**
 * CSP hash sources (`'sha256-…'`) for the inline scripts of a page. Speculation rules are hashed
 * too: browsers ignore 'inline-speculation-rules' once a policy contains hashes.
 */
export function inlineScriptHashes(html: string) {
  const hashes = new Set<string>()
  const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)]
  for (const [, attributeSource = '', text = ''] of scripts) {
    const attrs = parseAttributes(attributeSource)
    if ('src' in attrs) continue
    if (!executable.has((attrs.type ?? '').trim().toLowerCase())) continue
    hashes.add(`'sha256-${createHash('sha256').update(text, 'utf8').digest('base64')}'`)
  }
  return [...hashes]
}

/**
 * Replaces the hash sources of `script-src` in every Content-Security-Policy header line. A stale
 * `'inline-speculation-rules'` goes too: the hashes already allow the rules, and the keyword is
 * ignored next to them.
 */
export function updateCspHashes(headers: string, hashes: string[]) {
  return headers.replace(/^([ \t]*Content-Security-Policy:[ \t]*)(.*)$/gim, (_, prefix: string, policy: string) => {
    const directives = policy.split(';').map((directive) => {
      const parts = directive.trim().split(/\s+/)
      if (parts[0]?.toLowerCase() !== 'script-src') return directive.trim()
      const sources = parts.slice(1).filter(source => !/^'sha(256|384|512)-/.test(source) && source !== '\'inline-speculation-rules\'')
      const selfIndex = sources.indexOf('\'self\'')
      sources.splice(selfIndex + 1, 0, ...hashes)
      return ['script-src', ...sources].join(' ')
    })
    return `${prefix}${directives.filter(Boolean).join('; ')}`
  })
}

/** Collects the hashes of all given pages (the same inline scripts usually repeat). */
export function pageHashes(pages: string[]) {
  return [...new Set(pages.flatMap(inlineScriptHashes))]
}
