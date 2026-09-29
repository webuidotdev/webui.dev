<script lang="ts">
// ::tabs — code blocks (labelled by their file name, ```sh [pnpm]) or :::tab{label} panels.
// `sync` shares the choice with every tab set of the same name, and remembers it:
//
//   ::tabs{sync="package-manager"}
//   ```sh [npm]
//   npm install webui.dev
//   ```
//   ```sh [pnpm]
//   pnpm add webui.dev
//   ```
//   ::
//
//   ::tabs
//   :::tab{label="One theme"}
//   Any markdown …
//   :::
//   ::
import { Comment, defineComponent, Fragment, h, isVNode, Text, type VNode } from 'vue'
import TabsView from '~/components/site/TabsView.vue'

const labels: Record<string, string> = { html: 'HTML', css: 'CSS', js: 'JavaScript', ts: 'TypeScript', vue: 'Vue', jsx: 'JSX', tsx: 'TSX', svelte: 'Svelte', sh: 'Terminal', bash: 'Terminal' }

function flatten(nodes: unknown[]): VNode[] {
  return nodes.flatMap((node) => {
    if (!isVNode(node) || node.type === Comment || node.type === Text) return []
    if (node.type === Fragment && Array.isArray(node.children)) return flatten(node.children)
    return [node]
  })
}

export default defineComponent({
  name: 'Tabs',
  props: {
    sync: { type: String, default: undefined },
    label: { type: String, default: undefined },
  },
  setup(props, { slots }) {
    return () => {
      const items = flatten(slots.default?.() ?? []).flatMap((node) => {
        const nodeProps = (node.props ?? {}) as { code?: string; filename?: string; language?: string; label?: string }
        if (typeof nodeProps.code === 'string') {
          const language = nodeProps.language ?? ''
          return [{ label: nodeProps.filename || labels[language] || language.toUpperCase() || 'Code', vnode: node, code: nodeProps.code }]
        }
        // A panel: ::tab, or any component given a label. (Content components load lazily, so the
        // vnode's type is an async wrapper and its name can't tell a tab apart.)
        if (typeof nodeProps.label === 'string') return [{ label: nodeProps.label, vnode: node }]
        return []
      })
      return h(TabsView, { items, sync: props.sync, label: props.label })
    }
  },
})
</script>
