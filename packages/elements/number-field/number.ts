// Parsing and formatting numbers in a language's own notation, for <number-field>.

interface Notation {
  group: string
  decimal: string
  digits: Map<string, string>
  percent: boolean
}

const notations = new Map<string, Notation>()

function formatter(lang: string, options: Intl.NumberFormatOptions = {}) {
  try {
    return new Intl.NumberFormat(lang || undefined, options)
  } catch {
    return new Intl.NumberFormat(undefined, options)
  }
}

function notation(lang: string, options: Intl.NumberFormatOptions) {
  const key = `${lang}|${options.style ?? ''}`
  let found = notations.get(key)
  if (!found) {
    const parts = formatter(lang, { useGrouping: true }).formatToParts(12345.6)
    const digits = new Map<string, string>()
    // The language's own digits (Arabic-Indic, Devanagari, …), mapped back to 0–9.
    for (let digit = 0; digit <= 9; digit++) digits.set(formatter(lang, { useGrouping: false }).format(digit), String(digit))
    found = {
      group: parts.find((part) => part.type === 'group')?.value ?? ',',
      decimal: parts.find((part) => part.type === 'decimal')?.value ?? '.',
      digits,
      percent: options.style === 'percent',
    }
    notations.set(key, found)
  }
  return found
}

/**
 * Reads a number typed in the language's notation: group separators and spaces go, its decimal
 * separator and digits are understood, as are currency signs and a percent value. NaN when the
 * text holds no number.
 */
export function parseNumber(text: string, lang: string, options: Intl.NumberFormatOptions = {}) {
  const { group, decimal, digits, percent } = notation(lang, options)
  let clean = ''
  for (const character of text.trim()) clean += digits.get(character) ?? character
  clean = clean
    .replaceAll(group, '')
    .replace(/[\s  ']/g, '')
    .replace(/[−‒–]/g, '-')
  if (decimal !== '.') clean = clean.replace(/\./g, '').replaceAll(decimal, '.')
  const match = /-?\d*\.?\d+(?:e-?\d+)?/i.exec(clean.replace(/[^\d.eE-]/g, ''))
  if (!match) return Number.NaN
  const value = Number(match[0])
  return percent ? value / 100 : value
}

/** Formats a value for the language, with as many decimals as the step needs (at least). */
export function formatNumber(value: number, lang: string, options: Intl.NumberFormatOptions = {}, step = 1) {
  const decimals = decimalsOf(step)
  const settings = { ...options }
  if (settings.maximumFractionDigits === undefined && options.style !== 'currency') settings.maximumFractionDigits = Math.max(decimals, settings.minimumFractionDigits ?? 0, 3)
  return formatter(lang, settings).format(value)
}

export function decimalsOf(step: number) {
  if (!Number.isFinite(step)) return 0
  const text = String(step)
  const exponent = /e-(\d+)$/.exec(text)
  if (exponent) return Number(exponent[1])
  return text.includes('.') ? text.split('.')[1]!.length : 0
}

/** Clamps to [min, max] and snaps to the step grid counted from `min` (or 0). */
export function snap(value: number, min: number, max: number, step: number) {
  let result = Math.min(Math.max(value, min), max)
  if (step > 0) {
    const base = Number.isFinite(min) ? min : 0
    const decimals = Math.max(decimalsOf(step), decimalsOf(base))
    result = Number((base + Math.round((result - base) / step) * step).toFixed(decimals))
    if (result > max) result = Number((result - step).toFixed(decimals))
    if (result < min) result = Number((result + step).toFixed(decimals))
  }
  return result
}
