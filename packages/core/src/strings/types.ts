import type * as en from './en'

/** A string with plural forms: Intl.PluralRules categories, `other` always present. */
export type Plural = Partial<Record<Intl.LDMLPluralRule, string>> & { other: string }

/** Every element string, keyed as in the English source. */
export type Strings = { [K in keyof typeof en]: (typeof en)[K] extends Plural ? Plural : string }

export type StringKey = keyof Strings

/** One language's strings. A pack may leave keys out: they fall back to English. */
export type Pack = Partial<Strings>

/** Values for the {name} placeholders. Numbers are formatted for the language. */
export type StringParams = Record<string, string | number>
