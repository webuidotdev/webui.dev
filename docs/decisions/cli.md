# The CLI and UnJS (decided 2026-11-10)

The CLI reaches for an UnJS package wherever one replaces code we would otherwise maintain:

| Need | Package | Replaced |
| --- | --- | --- |
| Package manager detection and command tables | nypm | our lockfile walk and per-manager command strings; adds `devEngines` and Deno |
| `tsconfig.json` and other JSONC | confbox (`confbox/jsonc`) | our comment and trailing-comma stripper |
| Whether to ask | std-env (`isCI`, `isAgent`) | an env check that missed AI coding agents |

All three are bundled into `dist/index.mjs`, so `npx webui.dev` still installs nothing.

Kept on purpose:

- **Commands and prompts** (citty, consola). Our layer is ~130 lines on `node:util` `parseArgs`, `styleText` and `node:readline`, and every command test drives it through an injected `Io` (streams, `interactive`, `fetch`). citty and consola would add bundle weight and a second way to stub input and output, for no behavior people see.
- **Paths** (pathe). The CLI writes POSIX paths into `ui.json` itself and otherwise hands `node:path` results to `node:fs`.
- **Config merging** (defu). `ui.json` has one level of nesting, merged in two places.

Revisit when a command needs subcommands, rich prompts (multi-select, search) or plugins.
