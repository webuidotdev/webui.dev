# Playground

One page per element at `/elements/<tag>/`, built from `packages/elements/<tag>/playground.html`, plus an index that links them all. Pages load the elements and `@ui/css` from source, so edits show up immediately.

```sh
pnpm dev:playground            # http://localhost:5173
pnpm build:playground          # static build in apps/playground/dist
pnpm test:e2e                  # Playwright against it (starts the server)
```

`playground.html` is an HTML fragment: the page shell adds the document, the CSS, the element's `define.ts` and a toolbar. Every toolbar state is a URL parameter, so any state can be linked and tested:

| Parameter | Effect |
|---|---|
| `?scheme=light` / `dark` | color scheme (default: the system's) |
| `?theme=flat` / `depth` / `mono` | design-system theme |
| `?dir=rtl` | right to left |
| `?bare` | no CSS at all: behavior must still work |
| `?polyfills` | polyfill mode: native APIs removed, `webui.dev/polyfills` loaded |

`html[data-ready]` is set once the element is defined. `UI_PLAYGROUND_TEMPLATE=1` adds the template element's page.
