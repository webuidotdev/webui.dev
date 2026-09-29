# example-element

Maintainer notes: anatomy and decisions. User docs live in `apps/website/content/elements/example-element.md`.

- **APG pattern:** [Disclosure](https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/)
- **Headless pattern:** B, enhance native children (docs/plan.md §3.2)
- **Status:** experimental

## Anatomy

```html
<example-element open>
  <button type="button">Details</button>   <!-- trigger: native button, gets aria-expanded + aria-controls -->
  <div data-part="panel">…</div>            <!-- panel: gets an id and `hidden` -->
</example-element>

<!-- optional external invoker -->
<button commandfor="id" command="--toggle">More</button>
```

## Decisions

- `open` reflects, like `<details open>`. Every change fires a non-bubbling `toggle` ToggleEvent.
- Interactions (button, `--toggle`) fire a cancelable `beforetoggle` first. Opening can be cancelled; closing cannot, as with popovers.
- Writes on author nodes: `aria-expanded`, `aria-controls` and `id` on the button, `hidden` and `id` on the panel. Never `class` or `style`.
- Without JS the panel stays visible, so content is never lost.

## Copying this template

1. `pnpm new:element <tag>` copies this folder to `packages/elements/<tag>/` and renames `example-element`, `ExampleElement` and `Example element`.
2. Rewrite `schema.ts` first (the schema is the single source of truth), then the `.ce.vue` behavior, then the tests.
3. Add the skin (`packages/css/src/skins/<tag>.css`), the docs page and the playground page. The build, manifest, autoloader and playground discover the folder on their own.
4. Run `pnpm manifest`, `pnpm --filter @ui/elements test` and `pnpm --filter @ui/elements typecheck`.
