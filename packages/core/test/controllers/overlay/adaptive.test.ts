import { afterEach, describe, expect, it } from 'vitest'
import { page } from 'vitest/browser'
import { nextTick, ref } from '../../../src/reactivity'
import { useAdaptive } from '../../../src/controllers/adaptive'
import { cleanup, inScope } from './harness'

afterEach(cleanup)

describe('useAdaptive', () => {
  it('follows the media query as the viewport changes', async () => {
    await page.viewport(800, 600)
    const { result: narrow } = inScope(() => useAdaptive('(width < 40rem)'))
    expect(narrow.value).toBe(false)
    await page.viewport(400, 600)
    await expect.poll(() => narrow.value).toBe(true)
    await page.viewport(800, 600)
    await expect.poll(() => narrow.value).toBe(false)
  })

  it('follows a changing query, and never matches an empty or invalid one', async () => {
    const query = ref<string | null>('(min-width: 1px)')
    const { result: matches } = inScope(() => useAdaptive(query))
    expect(matches.value).toBe(true)
    query.value = '(max-width: 1px)'
    await nextTick()
    expect(matches.value).toBe(false)
    query.value = '(min-width: 1px)'
    await nextTick()
    expect(matches.value).toBe(true)
    query.value = ''
    await nextTick()
    expect(matches.value).toBe(false)
    query.value = 'not a query ((('
    await nextTick()
    expect(matches.value).toBe(false)
  })
})
