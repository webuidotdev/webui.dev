/** Compares as a person reads: "sao" is "São", "ё" is "е", capitals and full-width letters don't matter. */
const same = new Intl.Collator(undefined, { usage: 'search', sensitivity: 'base', ignorePunctuation: true })

/** Whether the text begins with these words. */
export const begins = (text: string, words: string) => !same.compare(text.slice(0, words.length), words)

/** Whether these words are anywhere in the text. */
export const holds = (text: string, words: string) => [...text].some((_, i) => begins(text.slice(i), words)) || !words
