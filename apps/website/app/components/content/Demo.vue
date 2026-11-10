<script lang="ts">
// ::demo — a live example from the fenced code blocks inside it:
//
//   ::demo{title="Tones" device="phone" height="320" align="start"}
//   ```html
//   <button data-variant="solid">Save</button>
//   ```
//   ```css
//   button { … }
//   ```
//   ::
//
// html, css and js blocks run; other languages are shown only. Attributes: title, device
// (desktop | tablet | phone), height (smallest stage height), fit (content | viewport: on
// desktop, a fixed-height window that scrolls, for fixed overlays and scroll effects), padding,
// align (center | start), theme, scheme, dir, hide-code. A pattern page gets its registry files
// the same way.
import { defineComponent, h } from 'vue'
import DemoView from '~/components/demo/View.vue'
import { codeFiles } from '~/utils/demo-files'
import type { DemoDevice, DemoFit, DemoScheme, DemoTheme } from '#shared/demo'

const length = (value?: string | number) => {
  if (value === undefined || value === '') return undefined
  return /^\d+(\.\d+)?$/.test(String(value)) ? `${value}px` : String(value)
}
const flag = (value?: string | boolean) => value === true || value === '' || value === 'true'
const oneOf = <T extends string>(value: string | undefined, options: readonly T[]) => (options.includes(value as T) ? (value as T) : undefined)
const sentence = (name: string) => name.charAt(0).toUpperCase() + name.slice(1).replaceAll('-', ' ')

export default defineComponent({
  name: 'Demo',
  props: {
    title: { type: String, default: undefined },
    device: { type: String, default: 'desktop' },
    height: { type: [String, Number], default: undefined },
    fit: { type: String, default: 'content' },
    padding: { type: String, default: undefined },
    align: { type: String, default: 'center' },
    pattern: { type: String, default: undefined },
    theme: { type: String, default: undefined },
    scheme: { type: String, default: undefined },
    dir: { type: String, default: 'ltr' },
    hideCode: { type: [Boolean, String], default: false },
  },
  setup(props, { slots }) {
    return () =>
      h(DemoView, {
        // Read in render, where slots belong.
        files: codeFiles(slots.default?.()),
        title: props.title ?? (props.pattern ? sentence(props.pattern) : undefined),
        device: oneOf<DemoDevice>(props.device, ['desktop', 'tablet', 'phone']) ?? 'desktop',
        minHeight: length(props.height),
        fit: oneOf<DemoFit>(props.fit, ['content', 'viewport']) ?? 'content',
        padding: length(props.padding),
        center: props.align !== 'start',
        theme: oneOf<DemoTheme>(props.theme, ['default', 'flat', 'depth', 'mono']),
        scheme: oneOf<DemoScheme>(props.scheme, ['light', 'dark']),
        dir: props.dir === 'rtl' ? 'rtl' : 'ltr',
        hideCode: flag(props.hideCode),
      })
  },
})
</script>
