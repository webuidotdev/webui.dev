// The schema is the single source of truth: accessors, observed attributes, commands, states,
// the Custom Elements Manifest, the types and the docs API tables come from it
// (docs/contracts/element-api.md §3). Only `defineElement` is imported from @ui/core: the
// manifest generator loads this file in Node without the element runtime.
import { defineElement, type PropType } from '@ui/core'
import mechanics from './mechanics.css?inline'
import { setFieldsetDisabled } from './fieldset'

// Behavior the platform has no hook for goes through CSS the element adopts once per document
// (inside @layer ui.mechanics, where any unlayered author rule still wins): handles own the touch
// gesture, and never select text or open the callout on a long press; neither do items without a
// handle on touch screens, where a long press picks them up. The drag feedback rules (the lifted
// item in the top layer, the placeholder) are adopted by `useSortable` itself, as a constructable
// sheet (docs/contracts/element-api.md §3.9), and keyboard drags don't animate there either.
const documentMechanics = `
:where(sortable-list) [data-part="handle"] {
  touch-action: none;
  -webkit-user-select: none;
  user-select: none;
  -webkit-touch-callout: none;
}
@media (pointer: coarse) {
  :where(sortable-list) :is(ul, ol, [data-part="items"]) > :not(:has([data-part="handle"])) {
    -webkit-user-select: none;
    user-select: none;
    -webkit-touch-callout: none;
  }
}
`

class SortableListElement extends defineElement({
  tag: 'sortable-list',
  description:
    'Makes the items of a native list reorderable with a pointer, touch and the keyboard, with screen-reader announcements, lists that exchange items, and the order as a form value.',
  status: 'experimental',
  props: {
    name: {
      type: String,
      reflect: true,
      description: 'The form field name. The form data gets one entry per item, in order, with the item’s data-value.',
    },
    group: {
      type: String,
      default: '',
      description: 'Lists with the same group exchange items, like the columns of a board. An empty list of the group still takes items.',
    },
    mode: {
      type: String as PropType<'dom' | 'event'>,
      default: 'dom',
      description:
        'dom moves your nodes (with moveBefore() where available, so focus and media survive). event puts the DOM back after the drop and only fires reorder, so a framework renders the new order.',
    },
    orientation: {
      type: String as PropType<'vertical' | 'horizontal' | 'grid'>,
      default: 'vertical',
      reflect: true,
      description:
        'How the items flow: the skin lays them out as a column, a wrapping row or a grid. The arrow keys follow what people see in every layout, right to left included.',
    },
    disabled: {
      type: Boolean,
      default: false,
      description: 'Nothing can be dragged or moved, and the list leaves the form data. A disabled fieldset does the same.',
    },
    announcements: {
      type: String,
      default: '',
      description:
        'JSON with the screen-reader messages: start, over, drop, cancel, move and instructions, with {item}, {position}, {total} and {list} placeholders. Keys can also be language tags ({"de": {…}}); the closest lang picks one.',
    },
    handle: {
      type: String,
      default: '',
      description: 'A selector for the drag handle inside each item. Default: [data-part=handle]. Items without one drag as a whole.',
    },
  },
  events: {
    input: {
      cancelable: false,
      description: 'Like a native control: after a person’s drag or move changed the order, in mode="dom". Fires right after reorder.',
    },
    change: {
      cancelable: false,
      description:
        'Like a native control: after a person’s drag or move changed the order, in mode="dom", on every list whose order changed. Bubbles, not composed. In mode="event" the order changes when your framework renders, so only reorder fires.',
    },
    beforereorder: {
      detail:
        '{ item: Element, value: string, from: number, to: number, fromList: SortableList, toList: SortableList, order: string[], items: Element[], reason: "drag" | "command" }',
      cancelable: true,
      description:
        'Before a drop or a --move lands, on every list whose order would change (the list the item leaves first). Cancel it to put the item back.',
    },
    reorder: {
      detail:
        '{ item: Element, value: string, from: number, to: number, fromList: SortableList, toList: SortableList, order: string[], items: Element[], reason: "drag" | "command" }',
      cancelable: false,
      description:
        'After the order changed, on every list whose order changed. order is this list’s data-values in their new order; items are the item elements in that order.',
    },
  },
  commands: ['--move'],
  // A label on the element names the group around your list; naming the list itself works too.
  role: 'group',
  states: ['dragging', 'over', 'instant', 'disabled', 'empty'],
  parts: [],
  slots: [],
  timelines: [],
  cssVars: [],
  mechanics,
  documentMechanics,
  template: ({ slot }) => [slot()],
  formAssociated: true,
  activate: 'connect',
  component: () => import('./SortableList.ce.vue'),
  platform: [
    'autonomous-custom-elements',
    'form-associated-custom-elements',
    'state',
    'invoker-commands',
    'move-before',
    'popover',
    'pointer-events-api',
  ],
  anatomy: [
    {
      part: 'items',
      selector: ':scope > :is(ul, ol), :scope [data-part=items]',
      required: true,
      description: 'The list: the first <ul> or <ol> child, or any element marked data-part="items". Its element children are the items.',
    },
    {
      part: 'handle',
      selector: ':scope [data-part=handle]',
      multiple: true,
      description: 'Optional drag handles, one per item: a <button> named "Move …". Without them the whole item drags, and touch waits for a long press.',
    },
  ],
}) {
  /** A disabled fieldset ancestor turns dragging off, like the disabled attribute. */
  formDisabledCallback(disabled: boolean) {
    setFieldsetDisabled(this, disabled)
  }

  /** The order, read-only: each item's data-value, as the form submits it. */
  get value(): string[] {
    const list = this.querySelector('[data-part="items"]') ?? this.querySelector(':scope > :is(ul, ol)')
    if (!list) return []
    return [...list.children]
      .filter((item) => item.hasAttribute('data-value') && !item.hasAttribute('data-dnd-placeholder'))
      .map((item) => item.getAttribute('data-value') ?? '')
  }
}

export const SortableList = SortableListElement
