/**
 * Renames a custom element tag in the selectors of a stylesheet (used by `eject --as`).
 *
 * Only selector preludes change: style rules, nested rules and `@scope (…)`. Declarations,
 * custom property names, strings, comments, attribute selectors and the arguments of
 * `::part()`, `:state()` and similar functions stay untouched, so `--sheet-view-radius`
 * or `[data-for="sheet-view"]` keep their meaning.
 */
export function renameTag(css: string, from: string, to: string) {
  let out = ''
  let preludeStart = 0
  let i = 0
  // at-rules whose blocks hold declarations, not rules
  const declarationBlocks: boolean[] = []
  const inDeclarations = () => declarationBlocks.at(-1) === true

  while (i < css.length) {
    const char = css[i]
    if (char === '/' && css[i + 1] === '*') {
      const end = css.indexOf('*/', i + 2)
      i = end === -1 ? css.length : end + 2
      continue
    }
    if (char === '"' || char === '\'') {
      i = skipString(css, i)
      continue
    }
    if (char === '{') {
      const prelude = css.slice(preludeStart, i)
      out += inDeclarations() ? prelude : rewritePrelude(prelude, from, to)
      out += '{'
      declarationBlocks.push(opensDeclarationBlock(prelude))
      i++
      preludeStart = i
      continue
    }
    if (char === '}' || char === ';') {
      out += css.slice(preludeStart, i + 1)
      if (char === '}') declarationBlocks.pop()
      i++
      preludeStart = i
      continue
    }
    i++
  }
  return out + css.slice(preludeStart)
}

function opensDeclarationBlock(prelude: string) {
  const at = /^\s*@([\w-]+)/.exec(stripComments(prelude))
  if (!at) return false
  return ['font-face', 'property', 'counter-style', 'page', 'font-palette-values', 'view-transition', 'position-try', 'keyframes', '-webkit-keyframes'].includes(at[1]!.toLowerCase())
}

function rewritePrelude(prelude: string, from: string, to: string) {
  const trimmed = stripComments(prelude).trimStart()
  if (trimmed.startsWith('@')) {
    // only @scope preludes carry selectors; @media, @supports, @container, @layer… do not
    if (!/^@scope\b/i.test(trimmed)) return prelude
    return prelude.replace(/\(([^)]*)\)/g, (_, inner: string) => `(${rewriteSelector(inner, from, to)})`)
  }
  // a declaration inside a nested block ends at ";", so anything reaching "{" is a selector
  return rewriteSelector(prelude, from, to)
}

const opaqueFunctions = new Set(['part', 'state', 'lang', 'dir', 'highlight', 'nth-child', 'nth-last-child', 'nth-of-type', 'nth-last-of-type', 'view-transition-group', 'view-transition-image-pair', 'view-transition-old', 'view-transition-new', 'active-view-transition-type', 'picker', 'scroll-button', 'scroll-marker-group'])

/** Replaces `from` where it is a type selector. */
export function rewriteSelector(selector: string, from: string, to: string) {
  let out = ''
  let i = 0
  while (i < selector.length) {
    const char = selector[i]!
    if (char === '/' && selector[i + 1] === '*') {
      const end = selector.indexOf('*/', i + 2)
      const stop = end === -1 ? selector.length : end + 2
      out += selector.slice(i, stop)
      i = stop
      continue
    }
    if (char === '"' || char === '\'') {
      const end = skipString(selector, i)
      out += selector.slice(i, end)
      i = end
      continue
    }
    if (char === '[') {
      const end = selector.indexOf(']', i)
      const stop = end === -1 ? selector.length : end + 1
      out += selector.slice(i, stop)
      i = stop
      continue
    }
    if (char === '(') {
      const name = /([\w-]+)$/.exec(out)?.[1]?.toLowerCase()
      if (name && opaqueFunctions.has(name)) {
        const stop = matchingParen(selector, i)
        out += selector.slice(i, stop)
        i = stop
        continue
      }
    }
    if (isIdentStart(char)) {
      let end = i
      while (end < selector.length && isIdentChar(selector[end]!)) end++
      const word = selector.slice(i, end)
      const previous = out.at(-1)
      const isTypePosition = previous === undefined || !/[\w\-.#:\\]/.test(previous)
      out += isTypePosition && word.toLowerCase() === from ? to : word
      i = end
      continue
    }
    out += char
    i++
  }
  return out
}

function isIdentStart(char: string) {
  return /[a-zA-Z_-]/.test(char) || char.charCodeAt(0) > 127
}

function isIdentChar(char: string) {
  return /[\w-]/.test(char) || char.charCodeAt(0) > 127
}

function matchingParen(text: string, open: number) {
  let depth = 0
  for (let i = open; i < text.length; i++) {
    if (text[i] === '(') depth++
    else if (text[i] === ')' && --depth === 0) return i + 1
  }
  return text.length
}

function skipString(text: string, start: number) {
  const quote = text[start]
  let i = start + 1
  while (i < text.length) {
    if (text[i] === '\\') i += 2
    else if (text[i] === quote) return i + 1
    else i++
  }
  return text.length
}

function stripComments(text: string) {
  return text.replace(/\/\*[\s\S]*?\*\//g, '')
}
