// Ambient module declarations for element sources.

// mechanics.css is imported as a string and adopted as one constructable stylesheet per definition.
declare module '*.css?inline' {
  const css: string
  export default css
}
