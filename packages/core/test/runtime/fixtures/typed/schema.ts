import { defineElement, type PropType } from '../../../../src/index'

// Type-level fixture: the component imports `typeof TypedElement` while the schema imports the
// component lazily, the pattern element authors use.
export const TypedElement = defineElement({
  tag: 'typed-element',
  props: {
    side: { type: String as PropType<'top' | 'bottom'>, default: 'bottom' },
    open: { type: Boolean },
    items: { type: Array as PropType<string[]>, default: () => [] },
  },
  commands: ['--expand'],
  component: () => import('./TypedElement.ce.vue'),
})

declare global {
  interface HTMLElementTagNameMap {
    'typed-element': InstanceType<typeof TypedElement>
  }
}
