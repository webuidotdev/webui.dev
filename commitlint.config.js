// Conventional Commits: `type(scope)?: subject`, e.g. `feat(sheet-view): add detent command`.
// Scopes are optional: a package (core, css, tokens, elements, ui, cli, nuxt, website,
// playground, registry, starters, tooling) or an element tag. release-please builds the
// changelog of `webui.dev` from these commits.
export default {
  extends: ['@commitlint/config-conventional'],
  rules: {
    // Bodies often carry links and stack traces.
    'body-max-line-length': [0],
    'footer-max-line-length': [0],
  },
}
