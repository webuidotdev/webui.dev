// Ambient module declarations for element sources.
// vue-tsc type-checks real .vue files; this shim covers tools that only speak TypeScript.

declare module '*.vue' {
  import type { DefineComponent } from 'vue'

  const component: DefineComponent
  export default component
}

// mechanics.css is imported as a string and adopted as one constructable stylesheet per definition.
declare module '*.css?inline' {
  const css: string
  export default css
}
