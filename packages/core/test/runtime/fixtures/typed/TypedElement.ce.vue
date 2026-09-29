<script setup lang="ts">
import { expectTypeOf } from 'vitest'
import { useElement } from '../../../../src/index'
import type { TypedElement } from './schema'

const { props, onCommand } = useElement<typeof TypedElement>()
expectTypeOf(props.side).toEqualTypeOf<'top' | 'bottom'>()
expectTypeOf(props.items).toEqualTypeOf<string[]>()
onCommand('--expand', () => {
  props.open = true
})
</script>
