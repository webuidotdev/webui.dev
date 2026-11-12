// Shiki notation comments in code blocks: `// [!code ++]` and `// [!code --]` mark added and
// removed lines, `// [!code focus]` dims the rest, `// [!code hl]` highlights a line and
// `// [!code word:name]` a word. The comments leave the code; app/assets/css/code.css draws the
// marks and shared/code-notation.ts strips them from the copied and Markdown code.
import { transformerNotationDiff, transformerNotationFocus, transformerNotationHighlight, transformerNotationWordHighlight } from '@shikijs/transformers'

// A plain object: MDC's defineConfig only returns it, and @nuxtjs/mdc is Nuxt Content's dependency.
export default {
  shiki: {
    transformers: [transformerNotationDiff(), transformerNotationFocus(), transformerNotationHighlight(), transformerNotationWordHighlight()],
  },
}
