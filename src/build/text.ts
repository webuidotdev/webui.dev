/** Compares as a person reads: "sao" is "São", "е" is "ё", capitals and full-width letters don't matter. */
const same = new Intl.Collator(undefined, { usage: 'search', sensitivity: 'base', ignorePunctuation: true })

/** Whether the text begins with these words. */
export const begins = (text: string, words: string) => !same.compare(text.slice(0, words.length), words)

/** Whether these words are anywhere in the text. */
export function holds(text: string, words: string) {
  for (let at = 0; at <= text.length - words.length; at++) if (begins(text.slice(at), words)) return true
  return false
}
