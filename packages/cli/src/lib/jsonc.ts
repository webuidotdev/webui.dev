/**
 * Parses JSON with comments and trailing commas (the format of tsconfig.json).
 * Comments are replaced with whitespace, then trailing commas are dropped, so
 * error positions from JSON.parse still point at the original text.
 */
export function parseJsonc<T = unknown>(text: string): T {
  return JSON.parse(stripTrailingCommas(stripComments(text.replace(/^﻿/, '')))) as T
}

function stripComments(text: string) {
  let out = ''
  let i = 0
  while (i < text.length) {
    const char = text[i]
    const next = text[i + 1]
    if (char === '"') {
      const end = skipString(text, i)
      out += text.slice(i, end)
      i = end
    } else if (char === '/' && next === '/') {
      while (i < text.length && text[i] !== '\n') {
        out += ' '
        i++
      }
    } else if (char === '/' && next === '*') {
      const end = text.indexOf('*/', i + 2)
      const stop = end === -1 ? text.length : end + 2
      out += text.slice(i, stop).replace(/[^\n]/g, ' ')
      i = stop
    } else {
      out += char
      i++
    }
  }
  return out
}

function stripTrailingCommas(text: string) {
  let out = ''
  let i = 0
  while (i < text.length) {
    const char = text[i]
    if (char === '"') {
      const end = skipString(text, i)
      out += text.slice(i, end)
      i = end
      continue
    }
    if (char === ',') {
      let j = i + 1
      while (j < text.length && /\s/.test(text[j]!)) j++
      if (text[j] === '}' || text[j] === ']') {
        out += ' '
        i++
        continue
      }
    }
    out += char
    i++
  }
  return out
}

/** Returns the index right after the closing quote of the string starting at `start`. */
function skipString(text: string, start: number) {
  let i = start + 1
  while (i < text.length) {
    if (text[i] === '\\') i += 2
    else if (text[i] === '"') return i + 1
    else i++
  }
  return text.length
}
