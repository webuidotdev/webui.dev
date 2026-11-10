import { expectTypeOf } from 'vitest'
import { useElement } from '../../../../src/index'
import type { TypedElement } from './schema'

/** The behavior: runs once per mount, in an effect scope the element owns (docs/plan.md §3.4). */
export default function behavior() {
  const { props, onCommand } = useElement<typeof TypedElement>()
  expectTypeOf(props.side).toEqualTypeOf<'top' | 'bottom'>()
  expectTypeOf(props.items).toEqualTypeOf<string[]>()
  onCommand('--expand', () => {
    props.open = true
  })
}
