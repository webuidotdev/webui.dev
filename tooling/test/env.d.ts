// Test tooling imports workspace packages the way element tests do. At runtime a Vite plugin
// resolves them from the testing package (see config.ts); for the type checker this
// fallback applies only where the real package isn't resolvable (inside tooling/test).
declare module '@ui/core/polyfills' {
  const polyfills: Record<string, unknown>
  export = polyfills
}
