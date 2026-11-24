// Element strings: plural forms, pack completeness, fallbacks, overrides and `lang` changes.
import { afterEach, describe, expect, test } from 'vitest'
import { effectScope, nextTick, watchEffect } from '../../src/reactivity'
import { formatString, fullPacks, langOf, loadStrings, registerStrings, translate, type Pack, type Plural } from '../../src/strings'
import * as en from '../../src/strings/en'

afterEach(() => document.body.replaceChildren())

const placeholders = (value: string | Plural) =>
  [...new Set((typeof value === 'string' ? [value] : Object.values(value)).flatMap((text) => [...text.matchAll(/\{(\w+)\}/g)].map((match) => match[1])))].toSorted()

describe('formatting', () => {
  test('fills placeholders and formats numbers for the language', () => {
    expect(formatString('en', '{index} of {count}', { index: 2, count: 1200 })).toBe('2 of 1,200')
    expect(formatString('de', '{index} von {count}', { index: 2, count: 1200 })).toBe('2 von 1.200')
    expect(formatString('en', 'Move {item}', { item: 'Milk' })).toBe('Move Milk')
    expect(formatString('en', 'Keep {unknown}')).toBe('Keep {unknown}')
  })

  test('picks the plural form the language needs', () => {
    expect([1, 2].map((count) => formatString('en', en.results, { count }))).toEqual(['1 result', '2 results'])
    const ru: Plural = { one: '{count} результат', few: '{count} результата', many: '{count} результатов', other: '{count} результата' }
    expect([1, 3, 5, 21].map((count) => formatString('ru', ru, { count }))).toEqual(['1 результат', '3 результата', '5 результатов', '21 результат'])
  })

  test('an invalid language tag formats like the default language', () => {
    expect(formatString('not a tag!', '{count} of {count}', { count: 3 })).toBe('3 of 3')
  })
})

describe('packs', () => {
  const english: Record<string, string | Plural> = { ...en }
  const keys = Object.keys(english).toSorted()
  const load = async (lang: string) => ((await import(`../../src/strings/packs/${lang}.ts`)) as { default: Pack }).default

  test.each(fullPacks)('%s has every string, with the same placeholders as English', async (lang) => {
    const pack = await load(lang)
    expect(Object.keys(pack).toSorted()).toEqual(keys)
    const mismatched = keys.filter((key) => {
      const value = pack[key as keyof Pack]!
      return placeholders(value).join() !== placeholders(english[key]!).join()
    })
    expect(mismatched).toEqual([])
  })

  test('plurals in every pack have an other form', async () => {
    for (const lang of fullPacks) {
      const pack = await load(lang)
      expect(typeof pack.results === 'object' && 'other' in pack.results!, lang).toBe(true)
    }
  })
})

describe('lookup', () => {
  test('falls back to English until the pack arrives, then translates', async () => {
    const lang = 'es-MX'
    expect(translate(lang, 'dismiss', en.dismiss)).toBe('Dismiss')
    await loadStrings(lang)
    expect(translate(lang, 'dismiss', en.dismiss)).toBe('Cerrar')
    expect(translate(lang, 'results', en.results, { count: 2 })).toBe('2 resultados')
  })

  test('registered strings add a language and override a shipped pack', async () => {
    registerStrings('eo', { dismiss: 'Fermi' })
    expect(translate('eo', 'dismiss', en.dismiss)).toBe('Fermi')
    expect(translate('eo', 'copy', en.copy)).toBe('Copy')
    await loadStrings('fr')
    registerStrings('fr-CA', { dismiss: 'Fermer la notification' })
    expect(translate('fr-CA', 'dismiss', en.dismiss)).toBe('Fermer la notification')
    expect(translate('fr-CA', 'copy', en.copy)).toBe('Copier')
  })

  test('the language follows the nearest lang, and changes to it', async () => {
    const outer = document.createElement('div')
    outer.lang = 'ja'
    const inner = document.createElement('span')
    outer.append(inner)
    document.body.append(outer)
    await loadStrings('ja')
    await loadStrings('uk')
    const seen: string[] = []
    const scope = effectScope()
    scope.run(() => watchEffect(() => seen.push(translate(langOf(inner), 'copy', en.copy))))
    outer.lang = 'uk'
    await new Promise((resolve) => setTimeout(resolve))
    await nextTick()
    scope.stop()
    expect(seen).toEqual(['コピー', 'Копіювати'])
  })
})
