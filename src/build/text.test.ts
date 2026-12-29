import { expect, test } from 'vite-plus/test'
import { begins, holds } from './text.ts'

test('letters are the same however a person types them', () => {
  for (const [text, words] of [
    ['São Paulo', 'sao'],
    ['Sa\u0303o Paulo'.normalize('NFC'), 'SAO'],
    ['Łódź', 'lodz'],
    ['Орёл', 'орел'],
    ['Tokyo', 'ｔｏｋ'],
    ['Anything', ''],
  ])
    expect(begins(text!, words!), `${words} in ${text}`).toBe(true)
  expect(begins('Uno', 'n')).toBe(false)
  expect(begins('Uno', 'uno port')).toBe(false)
})

test('words are found in the middle and at the very end', () => {
  expect(holds('Rio de Janeiro', 'jan')).toBe(true)
  expect(holds('🇫🇷 France', 'ce')).toBe(true)
  expect(holds('Uno', '')).toBe(true)
  expect(holds('', '')).toBe(true)
  expect(holds('Uno', 'k')).toBe(false)
})
