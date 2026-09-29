/// <reference types="vite/client" />

declare module 'virtual:playground/css' {
  /** Loads @ui/css (source when present, else its build). */
  const loadCss: () => Promise<unknown>
  export default loadCss
}
