# @ui/nuxt

The Nuxt module, published inside the package as `webui.dev/nuxt`. User docs: [webui.dev/getting-started/nuxt](https://webui.dev/getting-started/nuxt).

```ts
export default defineNuxtConfig({
  modules: ['webui.dev/nuxt'],
  elements: { themes: ['glass'], hotkeys: true },
})
```

| Option | Default | What it does |
| --- | --- | --- |
| `css` | `true` | `webui.dev/css`; `false` for none; a specifier or a list for exactly those files |
| `themes` | `[]` | Theme stylesheets after the CSS; `default` always loads last |
| `autoloader` | `true` | Imports the autoloader on `app:mounted`, after hydration |
| `polyfills` | `true` | Imports `webui.dev/polyfills` on the client |
| `hotkeys` | `false` | Starts `webui.dev/hotkeys` on the client |
| `tools` | `false` | Starts `webui.dev/tools` on the client: controls with `data-tool-name` become tools for AI agents |
| `tags` | `[]` | More tags for Vue to compile as custom elements |
| `types` | `true` | Writes `GlobalComponents` declarations from the manifest (`.nuxt/types/elements.d.ts`) |

The module adds its stylesheets first in `css`, so the cascade layer order is declared before any layer of the app. It sets `vue.compilerOptions.isCustomElement` to the exact tag list (plus `search` and `selectedcontent`), and adds the same list to `@nuxtjs/mdc`'s custom elements when that module is present. `useRuntimeConfig().public.elements` holds `{ themes, tags }`.

## Where files come from

`src/module.ts` finds its files in one of two places:

- **Published** (`node_modules/webui.dev/dist/nuxt/module.mjs`): `dist/tags.json` and `dist/custom-elements.json` next to it, and the package's own entry points (`webui.dev/css`, `webui.dev/autoloader`, …).
- **This monorepo** (`packages/nuxt/src/module.ts`): `tooling/generated/tags.json` and `custom-elements.json`, the CSS from `packages/ui/dist/css` or else `packages/css/dist`, themes from `packages/tokens/dist/themes`, and the polyfills, hotkeys and tools from `packages/core/src/modules`. A missing build is left out with a warning that names the command to run (`pnpm build:ui`). In development, a change to `tags.json` restarts Nuxt.

`packages/ui` bundles `src/module.ts` into `dist/nuxt/module.mjs`; keep imports to `node:*`, `@nuxt/kit` and `./manifest`.

## Checks

```sh
pnpm --filter @ui/nuxt test        # manifest → types, tag list, theme order
pnpm --filter @ui/nuxt typecheck
```

`apps/website` runs on this module, so its build is the integration test.
