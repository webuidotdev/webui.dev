// Localized UI strings for <form-field>: a small subset of ICU MessageFormat, the syntax
// translation tools already speak.
//
//   formatMessage('{count} of {max}', { count: 12, max: 280 }, 'en')               → "12 of 280"
//   formatMessage('{n, plural, one {# character left} other {# characters left}}', { n: 1 })
//                                                                                    → "1 character left"
//
// `{name}` is a number formatted with Intl.NumberFormat. `{name, plural, …}` picks a branch with
// Intl.PluralRules: an exact `=N` first, then the category (zero, one, two, few, many), then
// `other`; `#` in the branch is the formatted number. Anything else stays as written.

const cache = new Map<string, [Intl.NumberFormat, Intl.PluralRules]>()

/** Intl objects for `locale`, cached; an invalid language tag falls back to the default locale. */
function intl(locale = '') {
  let pair = cache.get(locale)
  if (!pair) {
    try {
      pair = [new Intl.NumberFormat(locale || undefined), new Intl.PluralRules(locale || undefined)]
    } catch {
      pair = [new Intl.NumberFormat(), new Intl.PluralRules()]
    }
    cache.set(locale, pair)
  }
  return pair
}

/** Text with `{name}` placeholders: one level of braces. */
const TEXT = String.raw`(?:[^{}]|\{[^{}]*\})*`
/** `{name, plural, …}`, whose branches may hold placeholders: two levels. */
const PLURAL = new RegExp(String.raw`\{\s*(\w+)\s*,\s*plural\s*,((?:[^{}]|\{${TEXT}\})*)\}`, 'g')
const BRANCH = new RegExp(String.raw`(=?\w+)\s*\{(${TEXT})\}`, 'g')

export function formatMessage(pattern: string, values: Readonly<Record<string, number>>, locale?: string) {
  const [numbers, plurals] = intl(locale)
  const fill = (text: string, hash?: number) =>
    text.replace(/#|\{\s*(\w+)\s*\}/g, (match, name?: string) => {
      const value = name ? values[name] : hash
      return value === undefined ? match : numbers.format(value)
    })
  return fill(
    pattern.replace(PLURAL, (match, name: string, body: string) => {
      const value = values[name]
      if (value === undefined) return match
      const branches = new Map([...body.matchAll(BRANCH)].map(([, selector, text]) => [selector, text ?? '']))
      return fill(branches.get(`=${value}`) ?? branches.get(plurals.select(value)) ?? branches.get('other') ?? '', value)
    }),
  )
}
