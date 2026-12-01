# webui.dev — product & engineering plan (v1 Core + roadmap)

## Context
- **What it is:** the most modern **native custom-elements library + CSS design-system framework**, built on Baseline Newly-available features, polyfilled limited APIs and a marked "Soon" set. It is run like a big product: API contract, design system, patterns, quality gates, docs, distribution.
- **v1 is the Core (decided 2026-11-10, after a full rethink).** The first release ships:
  - the **principles** and a **first-principles method** for choosing and composing UI (`docs/method/`);
  - the **architecture** (`docs/contracts/architecture.md`): which entity a piece becomes, and how entities compose through roles and one document-wide arbiter;
  - great **basic primitives** (tokens, CSS foundation and components, controllers, elements, modules) and a complete **CSS framework**;
  - **distribution** (npm, CDN, versioned registry, CLI, starters) and the **docs** to use all of it.

  Together they must let people build any modern UI from modern HTML, CSS and JavaScript, replacing a UI library and a CSS framework. Everything large that only composes or extends the core is on the **roadmap** (`tooling/roadmap.ts`, rendered as `docs/roadmap.md`, statuses v1 / next / later / watching), and the docs show it as *Planned* next to what to use today. Nothing discussed is dropped.
- **The v1 boundary.** A thing is v1 when it is a principle, a primitive, or the docs, tools and distribution needed to use primitives. It moves to the roadmap when it is large and only assembles or extends primitives. That covers the eight showcase apps, site translations, heavy widgets (color picker, date picker, rich-text editor, data grid), the email package, PWA patterns and the business plan.
- **Decisions of 2026-11-10** (they replace older ones where they disagree):
  - **Engine.** Elements keep our own `defineElement` class. Vue's renderer leaves the elements (no element renders a template), `@vue/reactivity` stays, and behaviors become `.ts` modules made of controller classes on Lit's `ReactiveController` protocol, so they also work in authors' own custom elements and in Lit apps (§3.4). Vue stays for the website.
  - **Method first.** Every element, pattern and CSS page carries "When to use / Not when / Alternatives", generated from the typed decision data in `tooling/method/`.
  - **Docs are a learning path:** fundamentals → gestures → elements (v1), then composites and apps (roadmap); the playground merges into the site as live labs.
  - **Styles.** flat / depth / mono plus an accent picker are site showcases and copyable theme recipes; the library stays style-agnostic with one neutral default, and `glass` becomes a material.
  - **Color** is OKLCH with chroma caps per gamut (sRGB → P3 → Rec2020).
  - **Feedback** includes synthesized UI sounds (off by default) and haptics.
  - **Element strings** come in built-in packs for en, fr, es, zh, ja, ru, uk and ar.
  - **UnJS first** in the CLI (bundled, so `npx` still installs nothing); **portless** for dev servers.
  - **Hosting** on Vercel.
  - **No htmx** anywhere: server-driven pages are documented without naming a library.
  - **Tiers** come from web-features per-key data plus a small editorial notes file; the Notion hub and radar are archived.
- **Decisions of 2026-09-29, two rounds of answers** (still valid unless replaced above):
  - **Native only for end users.** Users get HTML custom elements, CSS and copy-paste HTML/CSS recipes. There are no Vue/React component packages. Vue, Motion and dnd kit are the *internal* authoring toolkit, compiled into the elements.
  - **Headless primitives.** Elements give behavior, accessibility, state and gesture mechanics. They never impose visual design or layout.
    - The design system is a separate, optional layer.
    - The whole should feel like **"extended, complete HTML and CSS"**: enough to build any modern UI pattern (latest iOS, best libraries) on phone, tablet and desktop.
  - **Names:** two meaningful words per element (`<sheet-view>`, `<hint-popover>`), no shared prefix. Tokens are unprefixed too.
  - **Support:** the main set is ✅ Widely + 🆕 Newly + 🧩 limited-with-polyfill. A 🔮 **Soon lab** holds components built on limited APIs, badged "Limited availability".
  - **Scope changes:**
    - No theme-switch element; theme switching becomes a recipe.
    - Add a general **popover** element.
    - Make **tooltips** first-class: accessible and customizable.
    - Add a **patterns catalog** drawn from the latest big libraries and iOS.
  - **Website and any backend:** Nuxt + Vue ecosystem only (no Laravel/Inertia).
  - **Distribution:** npm, CDN, and CLI recipes (a registry).
  - **No Tailwind support.** The defaults are distilled from a survey of today's best default and reset stylesheets (including Tailwind's preflight and theme, as a reference only) and current platform recommendations.
  - **App boilerplate:** starters built on the latest recommended HTML boilerplate, from a bare document up to a full app shell.
  - **Plain UI names in sources.** Identifiers, files, tokens, layers, pattern ids and CSS never carry a brand, neither ours nor anyone else's.
    - Where a namespace is unavoidable we use `ui`, e.g. `@layer ui.base` and `ui.json`.
    - Patterns are named for what they are ("stacked toasts", "command palette"). Inspirations are credited once, on an acknowledgements page.
    - The brand lives only in the npm package name and the domain.
  - **Quality bar from the design skill families**, applied to every skin, pattern and interaction:
    - Emil Kowalski's design-engineering skills: `emil-design-eng`, `animate`, `apple-design`, `mobile-native`, `review-animations`.
    - Jakub Krehel's `better-*` skills: `better-interface`, `better-ui`, `better-layout`, `better-typography`, `better-colors`, `better-accessibility`, `better-writing`, plus `interface-review`, `variant`, `break` and `explain-interface`.
    - `design-taste-frontend` for the website's own pages, and `modern-web-guidance` before building any web feature.
- **Facts:**
  - You own the npm package `webui.dev` (0.0.1) and the domain. npm `webui`, the `@webui` scope and GitHub `webui` belong to others.
  - `qruto/webui` (private) holds a 2025 prototype: Vue CEs, a Nuxt module starter, a CLI and a Nuxt Content site. It is a *reference*, not a base; what we reuse is listed in §8.
  - On 2026-09-29 this directory had only `.mcp.json` (Notion, Craft, MDN, Motion), the `motion` and `modern-web-guidance` skills, and the `motion-reviewer` agent.
- **Inputs to this revision:**
  - A review of the old prototype repo.
  - A survey of the latest library and iOS patterns (Base UI, Vaul/Sonner/cmdk, Silk, Zag/Ark, shadcn, M3 Expressive, Apple HIG for iOS 26/27).
  - An architecture stress test against the Vue 3.5.43/3.6-rc source, the HTML spec, web-features and npm. It changed the element class, the command vocabulary, the sheet design, several names, the budgets and the schedule.
  - A digest of both skill families, turned into concrete values: type roles, color system, surfaces, focus, targets, motion recipes, gesture maths, process. Their 14 conflicts are resolved in `DESIGN.md` (§4.4).
  - A survey of nine current reset and default stylesheets (§4.1).
  - HTML boilerplate research: HTML5 Boilerplate 9, Manuel Matuzović's Aug 2026 boilerplate, capo.js, the 2026 favicon set, manifest and security headers (§7.1).
- **Outcome:** **v1.0 Core** on `latest`, reached through previews on `next` after each phase of §9. It contains:
  - the method and the architecture contract;
  - the migrated 17 elements and 5 new ones;
  - the public controllers and modules;
  - the CSS framework with three theme recipes;
  - the 45 patterns, versioned, plus confirm-dialog, switch and stepper;
  - the starters;
  - a website that teaches L0–L3 with live labs.

  There is no date: each phase ships when its definition of done holds.

## 1. Product principles
1. **Extended HTML.**
   - Elements behave like built-ins: reflected attributes, properties/methods/events that mirror their native cousins, invoked with `commandfor`/`interestfor`, taking part in forms, and working in plain HTML with no build step.
   - Where a native element already exists, we **enhance it rather than replace it**. For example, `<dialog><sheet-view>` turns a native dialog into a draggable sheet with detents, and the native `command="show-modal"` still opens it.
2. **Headless primitives.** Elements ship **zero visual CSS**: no colors, borders, radii, shadows, fonts or spacing. They force no layout on your content and reset UA chrome on hosts. Every visual node is markup you own.
3. **Native first.**
   - The platform does the heavy lifting: top layer, invokers, anchor positioning, scroll snap, view transitions, customizable select, ElementInternals.
   - JS fills only the gaps: polyfills, gesture physics (Motion) and drag-and-drop (dnd kit).
4. **Adaptive by default.**
   - Mouse, touch, pen, keyboard, switch access and screen readers are all first-class.
   - Presentation adapts to the device: popover ↔ sheet, tabs ↔ swipeable pages, native pickers on touch.
5. **Honest tiers.** Every platform feature carries a ✅/🆕/🧩/🔮 badge with its fallback. A limited API never breaks a core task.
6. **Fast.**
   - Elements lazy-define and share chunks.
   - No per-frame events; progress is exposed as CSS variables.
   - Animations run on the compositor.
   - Handlers are INP-safe.
7. **Customizable at every layer:** tokens → themes → skins → states/parts/variables → your own CSS → eject.
8. **Good defaults over options** (a lesson from the most-loved toast library).
   - The defaults must be beautiful and correct out of the box, and edge cases are handled invisibly: timers pause on hidden tabs, pointers are captured mid-drag, stacked items keep their hover gaps.
   - An option is added only when a real use case can't be met with CSS.
9. **Plain UI names.** No brand in identifiers, files, tokens, layers or pattern ids. Everything is named for what it is.
10. **Teach the method.** Every piece has one job, a surface and a weight (`docs/method/`). The docs explain when to use something, when not to, and what to use instead, from the same data that names the pieces, and they prefer interactive demos to prose.
11. **Infer before you ask.** If the library can derive something, it does: anatomy from semantics, language from `lang`, sheet or popover from the pointer, the package manager from the project. Configuration is the exception.
12. **Everything that moves, moves lightly.** State changes get 100–200 ms of motion. Actions people repeat from the keyboard stay instant, and reduced motion means crossfades only.

## 2. Product shape
| Surface | What it is | Delivered as |
|---|---|---|
| **Primitives** | headless custom elements (behavior, a11y, state, gestures) | `webui.dev/elements`, per-tag entries, CDN autoloader |
| **Design system** | defaults (reset + classless base), tokens, themes, **skins** for every primitive, CSS-only components and layouts | `webui.dev/css` (plus per-file imports) |
| **Patterns** | HTML + CSS recipes that compose primitives into real UI (sheet stack, command palette, stacked toasts…) | website gallery + `npx webui.dev add <pattern>` (shadcn-compatible registry schema) |
| **Starters** | the latest recommended HTML boilerplate, then site and app-shell templates built on it (§7.1) | `npx webui.dev new <dir> --template blank\|site\|app` in plain HTML, Vite or Nuxt flavors |

**One published npm package, `webui.dev`, with these subpath exports:**
- `webui.dev/css`, plus `css/reset.css`, `css/tokens.css`, `css/base.css`, `css/skins/<tag>.css`, `css/themes/*.css` and `css/layouts.css`.
- `webui.dev/<tag>` auto-defines one element (e.g. `webui.dev/sheet-view`). Every `define` is guarded by `customElements.get()`.
- `webui.dev/elements` gives side-effect-free classes, `define(tag?, registry?)` and the exported `tags` list (used for Vue's `isCustomElement`).
- `webui.dev/autoloader` lazy-defines tags as they appear; `webui.dev/all` defines everything.
- `webui.dev/polyfills` loads the 🧩 polyfills conditionally.
- `webui.dev/transitions` provides `transition()`/`morph()`.
- `webui.dev/hotkeys` makes any element with the standard `aria-keyshortcuts` attribute (e.g. `aria-keyshortcuts="Meta+K"`) activate on that shortcut, with platform-aware display. Used by command palette, sidebar and toast recipes.
- `webui.dev/tools` offers any control with `data-tool-name` and `data-tool-description` to AI agents as a tool that clicks it, through `document.modelContext` (WebMCP, 🔮), and exports `registerTool()` for tools with input. Forms are tools natively (`<form toolname>`); the base CSS styles their agent states.
- `webui.dev/nuxt` is the Nuxt module. Its options sit under a neutral key (`elements`) to avoid clashing with other UI modules.
- `bin: ui` runs `npx webui.dev new | init | add | eject | diff` and writes `ui.json`.

**Builds:**
- **npm build:** `vue`, `motion` and `@dnd-kit/dom` are regular dependencies kept external, so app bundlers can dedupe them.
- **CDN build:** bundles them into shared lazy chunks. `<link href=".../webui.dev/css">` plus `<script type="module" src=".../webui.dev/autoloader">` works on any site.

**Docs:** every element and pattern page shows its platform features with tier badges and fallbacks. The badges are generated at build time from `web-features` per-compat-key status and drawn with the official Baseline icons. A small editorial notes file in the repo holds our own calls (fallback notes, the Soon/Enhancement/Avoid tiers). The Notion platform radar is archived.

## 3. Architecture

### 3.1 Layers
`docs/contracts/architecture.md` is the binding version: the layers, the ladder that decides which entity a piece becomes, the roles every piece is composed from, and the arbiter. In short, each layer builds on the one before it:
1. **Tokens.**
2. **CSS framework:** `@layer ui.reset, ui.tokens, ui.base, ui.layouts, ui.components, ui.skins, ui.utilities, ui.mechanics`, declared once at the top.
3. **Element runtime:** `defineElement()`, the public controllers (on the `ReactiveController` protocol), the modules and the polyfill loader.
4. **Elements**, including capability elements.
5. **Patterns, theme recipes and starters.**
6. **Delivery:** build, CDN, registry, CLI and website.

### 3.2 Headless element model — one model, three patterns
- **Shadow root.** Every element has an open shadow root that is just a pass-through `<slot>`, plus mechanics nodes only where the pattern needs them.
  - Your content stays in light DOM, so any CSS (our skins or your own) styles it directly, and frameworks and SSR keep ownership of it.
- **Mechanics CSS** lives in each element's adopted stylesheet, as `:host` and `::part` rules.
  - It holds only what the behavior needs: positioning mode, overflow and snap on scrollers, `touch-action`, and resets of UA popover/dialog chrome.
  - Any outer author rule beats it.
  - It is CSP-safe: no `<style>` injection.
- **Anatomy comes from native semantics.** Elements find their parts through native elements, roles and invokers (`<select>`, `<input>`, `role="tab"`, `commandfor`).
  - `data-part="…"` is used only for parts with no semantics: hint, error, arrow, handle, empty, loading.
  - Elements fill in missing ARIA and ids, and warn about invalid anatomy in dev builds.
- **What elements may write on your nodes:** ARIA states, `id`, `tabindex` and `hidden`, plus `anchor-name` on an invoker when implicit anchoring is unavailable.
  - Never `class` or `style`. Documented per element and tested against framework re-renders and server-driven DOM swaps.
  - Never re-parenting, with two documented exceptions:
    - `sortable-list`'s opt-in DOM mode (§6.9);
    - `toast-region`, which moves itself (via `moveBefore()` where available) into the topmost open modal. Otherwise toasts would be inert under a modal (whatwg/html#10811).
- **Events and mounting:**
  - Elements never re-dispatch native events that already bubble out of your controls, so there is no duplicate `change`.
  - Pattern B uses a real shadow root with a default `<slot>`. Vue's `shadowRoot: false` mode is banned because it moves your children into its slot outlets.

| Pattern | When | How | Elements |
|---|---|---|---|
| **A · Popover host** | anchored or top-layer content | the host carries `popover`, so native invokers target it directly (`commandfor` + `toggle-popover`, `popovertarget`, `interestfor`) | `pop-over`, `hint-popover`, `dropdown-menu`, `context-menu`, `toast-region` |
| **B · Enhance native children** | native elements own the semantics or form data | the element wraps your HTML (`<select>`, `<input>`, buttons + panels, lists, a scroller) and adds behavior. Mechanics nodes (sentinels, named slots) sit in the shadow root around the slot | `select-picker`, `combo-box`, `form-field`, `tab-group`, `scroll-carousel`, `scroll-area`, `scroll-scene`, `sortable-list`, `swipe-actions` |
| **C · Enhance the native container** | a native top-layer element should gain gestures | the element lives *inside* your `<dialog>` or `[popover]`. The container keeps native commands, modality, focus, labelling and `closedby`; the element becomes the snap viewport around your panel | `sheet-view`; `pop-over` uses the same engine in its sheet presentation |

- **Why C and not a shadow-owned `<dialog>`:**
  - A dialog inside a shadow root can't receive native `show-modal`/`close` commands, and its initial focus ignores slotted content (whatwg/html#9245).
  - IDREFs can't reach into the shadow root.
  - M0 still A/B-tests C against a shadow-owned `<sheet-dialog>` on a real iPhone and records the decision.
  - 🔮 Shadow-root `referenceTarget` (Chrome 152) may later let the shadow-owned variant take native commands too.

### 3.3 Styling hooks (the headless contract)
- **Host states** use the native custom-state API only; there is no attribute mirroring, so framework or server DOM swaps can't strip them.
  - Lifecycle: `:state(open)`, `:state(starting)`, `:state(ending)`.
  - Interaction: `:state(dragging)`, `:state(snapped)`, `:state(instant)` (skip-delay tooltips), `:state(covered)`.
  - Placement: `:state(side-top)`, `:state(align-start)`, …
  - Presentation: `:state(sheet)`, `:state(inline)`, …
  - They combine with `:has()`, e.g. `body:has(sheet-view:state(open))`.
- **Part states** (your light-DOM elements): ARIA first (`aria-selected`, `aria-current`, `aria-checked`, `aria-expanded`, `aria-invalid`), then `data-highlighted`, `data-active` and `data-snapped`.
- **Continuous values never go through inherited CSS variables per frame.** An inherited variable changed on a container restyles every child (the Emil Kowalski performance rule). So:
  - **Scroll-driven progress** (sheet travel, swipe actions, carousels, scroll scenes) is exposed as **named timelines**, e.g. `--sheet`, `--swipe`, `--scroll`. You bind your own keyframes to them with `animation-timeline`, which runs on the compositor. Firefox falls back to Motion `scroll()` on the same elements.
  - **Pointer drags** (swiping a toast, mouse-dragging a sheet) scrub a paused Web Animation on the dragged element, then play it out with the release velocity. There are no inline-style writes.
- **Discrete values** are CSS variables published through the shadow `:host` rule. They are `@property`-registered, and use `inherits: false` unless children need them:
  - `--anchor-width`, `--transform-origin`, `--available-height` (computed on open);
  - `--detent-height`, `--nested-count`, `--keyboard-inset`;
  - `--toast-index`, `--toast-count`, `--toast-offset`, `--list-height`.
- **Parts** exist only on mechanics nodes, e.g. `sheet-view::part(track)`. Your panel is always your own light-DOM element.

### 3.4 Authoring: behaviors on our own element class
**Decision of 2026-11-10.** No element renders a template: all 18 `*.ce.vue` files are `<script setup>` only. Vue supplies reactivity, `inject`, `useId` and `nextTick`, while its 21.7 kB renderer sits on the eager path because `define-element.ts` imports `createApp`. So:
- `defineElement()` keeps owning the class. That covers property capture across upgrade, form association, lazy activation and call replay, none of which Lit's `ReactiveElement` offers.
- A ~1 kB setup runner replaces `createApp`:
  - `effectScope().run()`;
  - a module-level host context instead of `provide`/`inject`;
  - an id counter;
  - `watch` scheduled on microtasks;
  - Promise-based `nextTick`.
- Reactivity comes from `@vue/reactivity` (6.5 kB, the alien-signals algorithm). The Phase 0 spike measures alien-signals (1.7 kB plus a `watch` shim) against it.
- Budget: core runtime ≤ 10 kB gz; the eager path falls from ~30 kB to ~9 kB.
- `.ce.vue` becomes `behavior.ts`, built from controller classes that implement Lit's `ReactiveController` protocol.
  - `UIElement` implements the host members.
  - A ~0.5 kB `ControllerHost` mixin makes authors' own custom elements hosts.
  - Lit elements are hosts already.
- Vapor and building on `LitElement` are rejected. `docs/decisions/engine.md` records the measurements.

The rest of this section is the reasoning behind owning the class, which still holds.

**Why not Vue's `defineCustomElement` class.** The stress test (Vue 3.5.43 / 3.6.0-rc.9 source) found it breaks the native-like contract:
- Prop accessors appear per instance only at connect, so React 19 misses properties set before that.
- `emit` fires non-bubbling `CustomEvent`s with array `detail`s.
- Every host attribute (`popover`, `data-*`, `style`) is observed, fed into props, and falls through to the root node.
- Attribute observation and exposed methods go stale after detach/reattach.
- `useId()` repeats across instances.
- Styles are injected as a `<style>` per instance.
- Consumer Vue apps couple to our bundled Vue's internals (`_isVueCE`).

**So `defineElement()` owns the class and Vue powers the behavior:**
```ts
export const SheetView = defineElement({
  tag: 'sheet-view',
  props: { detents: { type: String, default: 'medium large' }, side: { type: String, default: 'bottom' } },
  events: { detentchange: DetentChangeEvent },
  commands: ['--detent', '--expand', '--collapse'],
  states: ['open', 'dragging', 'snapped'], parts: ['track', 'backdrop'],
  timelines: ['--sheet'], cssVars: ['--detent-height', '--keyboard-inset'],
  mechanics,                              // shared constructable stylesheet (adopted once per definition)
  activate: 'open',                       // 'connect' | 'visible' | 'interest' | 'open' — when Vue mounts
  component: () => import('./SheetView.ce.vue'),
})
```
- **The schema is the single source** for:
  - prototype accessors (so properties work before upgrade and before connect) and `observedAttributes`;
  - the typed native event classes, dispatched via a helper (`emit` is lint-banned);
  - command routing;
  - the `CustomStateSet` + `data-*` mirrors;
  - ElementInternals/form association;
  - the **Custom Elements Manifest**, types and docs.

  There are no hand-written `.ce.ts` shims; the prototype's drifted from its props.
- **The static shadow template** (a `<slot>` + mechanics nodes) exists from connect. The SFC (`<script setup lang="ts">`, composables from `core`) is mounted **lazily** on its activation trigger with `createApp(SFC).mount(shadowRoot)`, using `inheritAttrs: false` and a per-instance `app.config.idPrefix`.
  - As a result, 1,000 dormant hint popovers cost almost nothing.
  - Unmounting waits one tick, so moves survive. A no-op `connectedMoveCallback` keeps state across `moveBefore()`.
  - Cross-element coordination (nested sheets, menus) goes through the DOM (closest ancestor host), never Vue `provide`/`inject` across elements.
- **Libraries:** vanilla `motion` for `spring()`, `scroll()` and its generator helpers (`calcGeneratorDuration`, `generateLinearEasing`); nothing else from it is imported. `@dnd-kit/dom` for sorting. `motion-v` and `@dnd-kit/vue` stay banned: they are VDOM-bound and `motion-v` is 66.6 kB.
- **Vue version:** superseded by the decision above. Vapor brings no saving for renderless code, and its `getCurrentInstance()` returns null.

### 3.5 Element API contract (RFC, frozen at the end of M0)
- **Names:** two meaningful words, checked in M0 against known un-prefixed elements.
  - Already known and avoided:
    - GitHub Catalyst `tab-container`, `auto-complete`, `clipboard-copy`, `relative-time`, `details-menu`;
    - Primer `action-menu`, `tool-tip`;
    - `bottom-sheet` (pure-web-bottom-sheet and others);
    - `side-drawer`, `theme-switch`, `pinch-zoom`, `number-flow`, `emoji-picker`, `model-viewer`.
  - Also avoided because they mislead: `scroll-reveal` (the ScrollReveal library), `select-menu` (ARIA "menu" means actions), `masonry-grid` (CSS now calls it grid-lanes).
  - A first GitHub code search found only a few hobby repos using `pop-over`, `sheet-view`, `select-picker` or `toast-region`, and none using `hint-popover`.
  - Every class has `define(tag = default, registry = customElements)`, and `npx webui.dev eject --as <tag>` rewrites skin selectors for renamed tags. Scoped registries come later.
- **State model, like built-ins:**
  - Open-state elements reflect `open`, like `<details>`/`<dialog>`.
  - Value elements follow input semantics: the `value` attribute is the default, the `value` property is the current value, and `defaultValue` and form reset behave as for inputs.
  - Interaction fires a cancelable `before…` event, then changes state, then fires the event.
  - **Apps control state from outside** by setting properties and cancelling the before-events. State flows in as properties and out as events.
- **Events:**
  - **Native names follow native semantics exactly.** For example, `beforetoggle`/`toggle` are non-bubbling `ToggleEvent`s. Pattern A hosts already get them from `popover`, so they dispatch nothing extra. `sheet-view` relays its container's events.
  - Custom names are lowercase (so React 19's `ondetentchange` works): `detentchange`, `slidechange`, `reorder`, `select`, `search`, `toastclose`, `inviewchange`. They bubble and are composed.
  - Intent events are cancelable and carry `detail.reason`: `escape`, `outside`, `swipe`, `command`, `timeout`.
  - Nothing fires per frame; progress is exposed as CSS variables.
- **Commands (checked against the HTML spec's "is valid command" steps).** `command` events reach *any* element for custom `--commands` and for popover commands, but `show-modal`/`close`/`request-close` reach only `<dialog>`. So:
  - Pattern A hosts use the native `toggle-popover`, `show-popover` and `hide-popover`.
  - Sheets use the native dialog commands on the native `<dialog>` they live in (pattern C).
  - Element verbs are custom: `--detent`, `--expand`, `--collapse`, `--next`, `--prev`, `--go`, `--toast`, `--dismiss`, `--clear`, `--push`, `--back`. Arguments come from `data-*` attributes on `event.source`, e.g. `<button commandfor="share-sheet" command="--detent" data-detent="large">`.
  - Elements keep `aria-expanded`/`aria-current`/`aria-disabled` in sync on the invokers they know about.
  - Polyfill note: `invokers-polyfill` dispatches every command to every target, unlike native engines. The contract uses only commands that native engines also dispatch, and polyfills are tested on real older engines too.
- **Presence (enter/exit):**
  - Enter uses `@starting-style` + `:state(starting)`.
  - Exit sets `:state(ending)` and waits for `element.getAnimations()`, so CSS and Motion both work.
  - CSS transitions, not keyframes, for anything that can be re-triggered quickly, because transitions retarget when interrupted.
  - Chrome uses `overlay` + `allow-discrete`. Elsewhere the node stays rendered, stacked above other content, until the animations finish.
  - `keep-mounted` keeps content in the DOM when closed.
- **Forms:**
  - Value-bearing elements are form-associated through ElementInternals (`combo-box`, `sortable-list`): `setFormValue`, `setValidity`, `formResetCallback`, `formStateRestoreCallback`.
  - Wrappers of native controls leave the native control as the form participant (`select-picker`, `form-field`): one form value, one `change`.
- **Dismiss:**
  - Esc, light dismiss, swipe.
  - Android back: native for `<dialog>`, and `CloseWatcher` (🔮) for popover hosts, with a keydown fallback.
  - History-synced overlays and deep links are left to apps and recipes, not in v1.
- **Adaptive:**
  - An `adaptive="(width < 40rem)"` media query switches the presentation (popover → sheet).
  - Pointer-aware defaults, safe areas, and a `--keyboard-inset` variable.
- **i18n:** logical properties and RTL. UI strings follow `lang`, can be overridden by attribute (`label-close="…"`), and are formatted with `Intl`.
- **No-JS baseline:**
  - Pattern B degrades to native HTML.
  - Pattern A hosts are hidden by the UA `[popover]` rule until opened.
  - Pattern C content sits in a native `<dialog>`/`[popover]`: it still opens natively, just without the sheet gestures.
- **Security:**
  - No `innerHTML` with app strings; the toast API takes text or nodes only (Trusted Types-safe).
  - One shared constructable stylesheet per definition, so there is no `style-src` exemption to ask for.
  - Runtime-only Vue build (no template compiler, no `eval`).
  - The Trusted Types policy name is documented.

### 3.6 Interaction model — hover, press, drag, swipe, scroll, external state
- **Hover / interest:**
  - `interestfor` covers hover with delays, keyboard focus and touch long-press.
  - Hover-only effects are gated by `@media (hover: hover)`.
  - Submenus use safe-triangle hover intent.
  - Toasts and carousels pause on hover and focus.
- **Press:**
  - Native buttons and `:active` feedback (a CSS scale on the spring tokens). The press controller (v1) unifies pointer, keyboard and touch presses with cancel on leave for custom elements.
  - Targets are at least 24px, and 44px on coarse pointers via hit-area expansion (from the prototype's TouchTarget).
- **One-axis swipe/drag → native scroll snap:**
  - Used for sheets, drawers, carousels, swipe actions, swipeable tabs and swipe-back.
  - We get off-main-thread momentum, velocity-aware snapping, and trackpad/wheel input for free.
  - Motion adds only mouse drag and springs.
- **Free drag / reorder → dnd kit:** pointer, touch and keyboard sensors; auto-scroll; announcements. Motion adds throw physics.
- **Scroll state:**
  - Scroll-state queries (🔮, Chrome) fall back to IntersectionObserver sentinels in the shadow root.
  - Scroll-driven animations (🧩) fall back to Motion `scroll()`.
  - Scroll direction is exposed for bars that minimize on scroll.
- **Keyboard:** APG maps for each element; roving focus and typeahead are shared.
- **External state:**
  - Properties in, events out (§3.5).
  - Media conditions: reduced motion, reduced transparency, contrast, forced colors.
  - Document visibility pauses timers and autoplay.
  - Resize and orientation changes re-snap sheets and carousels (Safari resets snap on resize).
  - The virtual keyboard sets `--keyboard-inset` (VirtualKeyboard API in Chromium, `visualViewport` elsewhere).

### 3.7 Shared controllers (`packages/core`)
Today these are composables; v1 turns the public ones into controller classes on the `ReactiveController` protocol (§3.4), and makes the layer stack public as the **arbiter** (`docs/contracts/architecture.md` §4). New in v1: press, the `focusgroup` polyfill, highlight (Custom Highlight API), live-region on `ariaNotify`, and selection models in listbox. `tooling/method/entities.ts` lists the internal ones.
- **Host and state:** `useHost` · `useInternals` (role, states, form value) · `useStateAttrs` · `useCssVars` (writes the `:host` rule) · `useCommands` · `usePresence` · `useDismiss` (light dismiss, Esc, CloseWatcher) · `useContainer` (the parent `<dialog>`/`[popover]` for pattern C).
- **Positioning and layout:** `useAnchor` (placement → `position-area` + `position-try-fallbacks`, arrow, implicit or explicit anchors; `--available-height` computed only on open) · `useAdaptive` (presentation by media query) · `useKeyboardInset` · `useHotkeys` (`aria-keyshortcuts`).
- **Focus and keyboard:** `useRovingFocus` · `useTypeahead` · `useListbox` (active descendant, selection, filtering).
- **Gestures and scroll:** `useSnapEngine` (detents/slides on scroll snap: `scrollsnapchange` → IntersectionObserver, `scrollend`, velocity, re-snap) · `usePointerDrag` (mouse drag → scroll/Motion spring) · `useLongPress` · `useScrollState` · `useScrollProgress` (native `animation-timeline` → Motion `scroll()`).
- **Motion and transitions:** `useViewTransition` (element-scoped → document → none; types; focus restore) · `useReducedMotion`.
- **Other:** `useSortable` (dnd kit) · `useLiveRegion` · `useFormField`.

### 3.8 Platform support & polyfills
- **Target:** Baseline Newly *at each release*, i.e. current stable Chrome/Edge, Firefox and Safari on macOS and iOS.
  - Newly features (popover, invokers, anchor positioning, `@starting-style`, same-document view transitions, `hidden="until-found"`, `sibling-index()`) are used **natively**.
- **Older engines** (e.g. iPhones stuck on iOS 18): core tasks must still work.
  - `webui.dev/polyfills` backfills invoker commands (`invokers-polyfill`, ~2 kB) when `commandForElement` is missing.
  - Anchored overlays fall back to a centered or sheet presentation under `@supports not (anchor-name: --a)`. The 40 kB anchor polyfill is not shipped.
- **🧩 conditional polyfills**, loaded once by `webui.dev/polyfills`:
  - `interestfor` (interest invokers, ~2.6 kB);
  - `dialog-closedby-polyfill`;
  - a CloseWatcher shim;
  - fallback paths inside elements: the customizable-select fallback picker (`select-picker`), IntersectionObserver in place of scroll-state and `scrollsnapchange`, and Motion `scroll()` in place of `animation-timeline`.
- **Testing polyfills:**
  - A "polyfill mode" CI project deletes the native APIs before load, so every fallback path runs on current engines.
  - Because deleting IDL attributes doesn't remove native behavior, a **legacy-engine job** also runs a pinned older WebKit (≈ Safari 18) and a real iOS 18 device pass before each release.

### 3.9 Framework interop, SSR, editor support
- **SSR:** elements render only `<slot>` plus mechanics, so server HTML *is* your light DOM. It is accessible and styled before JS, with no Declarative Shadow DOM or hydration coupling.
- **FOUC:**
  - Skins ship `:not(:defined)` rules, scoped to the JS tags, that approximate the final layout.
  - `npx webui.dev init`/`new` adds `modulepreload` hints.
  - An inline blocking snippet applies the stored color scheme before first paint.
- **Frameworks without wrappers:**
  - Vue `v-model`, React 19 properties and lowercase `on<event>` props, Svelte 5 bindings and Angular work through the native-like properties and events.
  - Properties set before upgrade are honored.
- **Server-driven DOM:** partial page updates, page-snapshot caches and morphing libraries can strip JS-set attributes or clone elements. Elements re-derive their state on (re)connect, and a guide ("Server-rendered pages and partial updates") plus tests cover these cases without naming a library.
- **Nuxt module:**
  - Sets an **exact** `isCustomElement` list from the exported `tags`. The prototype used `tag.includes('-')`, which also swallowed kebab-case Vue components.
  - Adds CSS and the autoloader plugin, and generates per-tag `GlobalComponents` types.
- **Editors:** the manifest feeds VS Code custom data, JetBrains `web-types.json`, JSX/React 19 and Vue typings (wc-toolkit) and the docs API tables.

### 3.10 Versioning & stability
- **SemVer covers the whole public surface:** the manifest (attributes, properties, methods, events, commands), tokens, parts, states and CSS variables.
- **CI guard:** a manifest diff decides the minimum version bump for each release.
- **Deprecations** warn through a `development` export condition and are removed only in majors.
- **Stability labels:** each element is marked `experimental` or `stable` in the manifest and the docs. Soon-lab items stay `experimental`.

## 4. Design system (CSS framework)

### 4.1 Defaults: reset + classless base
- **Method.**
  - Surveyed (Sep 2026): Tailwind 4.3 preflight + theme, modern-normalize 3, Josh Comeau (Mar 2026), Andy Bell, sanitize.css 13, Open Props 1.7/2-beta, Pico 2.1, the-new-css-reset, and Pawel Grzybek (Oct 2025), plus the platform's newer defaults.
  - Every rule gets a line in `DESIGN.md`: which libraries include it, our decision, the rationale and its tier.
  - References are credited only on the acknowledgements page, never in sources.
- **`@layer ui.reset`**: ~50 lines, all `:where()` (zero specificity):
  - **Box model:** `box-sizing: border-box` set directly (not inherited) on `*, ::before, ::after, ::backdrop, ::file-selector-button`.
  - **`margin: 0` everywhere except `dialog, [popover]`**, since the browser centers both with `margin: auto`. No surveyed library exempts `[popover]`.
  - **On `html`:**
    - `text-size-adjust: none`, with `-webkit-`/`-moz-` prefixes. It is equivalent to `100%`, and Firefox Android's prefixed form accepts keywords only.
    - `overflow-wrap: break-word`.
    - `interpolate-size: allow-keywords` under `no-preference` (🔮 Chromium).
  - **Media:** `img, picture, video, canvas, svg` get `display: block; max-inline-size: 100%; vertical-align: middle`, and `img, video` get `block-size: auto`.
  - **Form controls and `::file-selector-button`:** `font: inherit`, plus `font-feature-settings`, `font-variation-settings` and `letter-spacing`.
  - **Normalize fixes:**
    - `b, strong { font-weight: bolder }`;
    - `code, kbd, samp, pre` get `font-family: monospace, monospace; font-size: 1em`;
    - `table` gets `border-collapse: collapse; border-color: currentColor; text-indent: 0`;
    - `summary { display: list-item }`.
  - **`[hidden]:not([hidden="until-found"]) { display: none !important }`.** Layered `!important` in the first layer beats every later layer.
  - **Deliberately not reset:**
    - universal padding/border;
    - list, heading and link styles (the classless base needs the defaults);
    - tap highlight (only removed together with `:active` styles);
    - font smoothing;
    - global reduced-motion `!important` kill switches (reduced motion goes through duration tokens instead).
- **`@layer ui.base`**, the classless look:
  - **Theme:** `color-scheme: light dark` + `light-dark()` tokens, `accent-color`, `scrollbar-color` (🆕). Dialog and popover surfaces get explicit colors instead of the UA's `Canvas`.
  - **Type:**
    - The role tokens from §4.2.
    - A system font stack with explicit platform fonts first, so CJK follows `lang` on Windows, plus emoji fonts.
    - Body 1.5, headings 1.1–1.25, `text-wrap: balance` on headings and `pretty` on prose, `tab-size: 4`.
    - `hanging-punctuation` (🌱 Safari).
    - 🆕 `text-box: trim-both cap alphabetic` on buttons and badges.
    - Styles for `small`, `sub/sup`, `abbr[title]`, `mark`, `kbd` and `hr`.
    - The root `font-size` is never set in px, so `text-scale` and OS text size work. iOS Dynamic Type is available opt-in via `font: -apple-system-body`.
  - **Flow:**
    - `margin-block` flow tokens;
    - `:target { scroll-margin-block: 5ex }`;
    - `[role=list]` unstyled;
    - links with `text-underline-offset` and `text-decoration-skip-ink`.
  - **Interaction:**
    - `:focus-visible` outline + offset (never removed);
    - `cursor: pointer` on `button`, `summary` and `label[for]`, plus a disabled cursor;
    - the `mobile-native` rules from §7.1.
  - **Forms:**
    - `color: inherit` + field surface/border/radius tokens;
    - placeholder `color-mix(in oklab, currentColor 50%, transparent)`;
    - `textarea { field-sizing: content; min-block-size: 3lh; resize: block }` (🆕 since Firefox 152);
    - customizable `<select>` under `@supports (appearance: base-select)`.
  - **Media:** `svg:not([fill]) { fill: currentColor }`, a borderless `iframe`, figure/figcaption.
  - **Overlays:** `::backdrop`, `overscroll-behavior: contain`, `@starting-style` + `transition-behavior: allow-discrete`, `::details-content` open/close.
  - **Page:**
    - `body { min-block-size: 100dvh }` and an optional `scrollbar-gutter: stable`.
    - Smooth scrolling and `@view-transition { navigation: auto }` go behind `no-preference`, with `@view-transition` outside any layer.

- **Reference scales**, borrowed as method rather than brand, and kept in the reference tier behind the role tokens:

  | Scale | Values |
  |---|---|
  | Space | `--space-unit: .25rem`; `--space-1…9` = 4/8/12/16/24/32/40/48/64 px; `--space-fluid-*` via `clamp()` |
  | Text | `--text-xs…4xl` = .75/.875/1/1.125/1.25/1.5/1.875/2.25rem, each with a paired `-leading`; `--leading-tight/snug/normal/relaxed` = 1.25/1.375/1.5/1.625; `--tracking-tight/wide/wider` = −.025/.025/.05em; `--measure` 60–75ch |
  | Radius | `--radius-xs…4xl` = .125–2rem, `--radius-full`, and `--radius-conditional: clamp(0px, calc(100vw - 100%) * 1e5, var(--radius-lg))`, which goes square when a card or sheet is full-width on phones |
  | Depth | shadow-as-border for surfaces (§4.2); `--shadow-1…5` elevation for overlays, derived from `--shadow-color` + `--shadow-strength` per scheme |
  | Blur | `--blur-sm…2xl` = 8/12/16/24/40 px; glass uses 20 px |
  | Layout | breakpoints 40/48/64/80/96rem, kept as documented constants because custom properties can't be used in `@media` and `@custom-media` is still limited; `--container-*`; container queries preferred |
  | Color | OKLCH ramps with chroma peaking mid-ramp. We use 12 role steps (§4.2) rather than any vendor's 11-step palette or hues |

### 4.2 Tokens, themes, materials, motion
- **Tokens:** plain, unprefixed CSS custom properties.
  - The source is **DTCG 2025.10** JSON (the first stable Design Tokens format). It builds CSS variables and a JSON export.
  - Namespaces: `--color-*`, `--font-*`, `--text-*`, `--leading-*`, `--tracking-*`, `--radius-*`, `--shadow-*`, `--blur-*`, `--space-*`, `--breakpoint-*`, `--container-*`, `--ease-*`, `--duration-*`, `--spring-*`, `--density`, `--material-*`.
  - The scales come from the defaults survey (§4.1), not from compatibility with any framework.
  - Three tiers:
    1. **Reference:** OKLCH ramps of 12 role steps each, generated by a library rather than by hand.
       - One neutral ramp (80–90% of the UI), one accent, and status ramps only for states the product shows.
       - Even perceived lightness and constant hue; chroma peaks mid-ramp; no pure black or white.
       - Steps 1–2 are backgrounds, 3–5 component backgrounds, 6–8 borders (8 is the focus ring), 9–10 solid and solid-hover, 11–12 text.
    2. **System** (`better-colors` naming): `--color-{text|bg|border|accent|<status>}-{variant}-{state}`.
       - bg: `-page`, `-surface`, `-raised`, `-sunken`, `-overlay` (scrim).
       - text: `-primary`, `-secondary`, `-disabled`, `-inverse`, `-on-accent`.
       - border: `-subtle`, `-default`, `-strong`, `-focus`, `-separator`.
       - accent and status: `-subtle-bg`, `-border`, `-solid`, `-solid-hover`, `-text`.
       - Text on the accent uses 🆕 `contrast-color()`.
       - Primitives never appear in skins.
    3. **Component:** `--sheet-radius`, `--tooltip-delay`, etc. Each has an empty override hook, a cheap escape hatch.
  - **Type roles** (`better-typography`):

    | Role | Size / line-height / weight | Extras |
    |---|---|---|
    | Display | 36/1.1/600, fluid via `clamp()` | tracking −0.02em |
    | Title | 24/1.2/600 | |
    | Heading | 18/1.3/600 | |
    | Body | 16/1.5/400 | |
    | Caption | 13/1.4/400 | uppercase labels get +0.05em |

    - Inputs and menus are 14px on fine pointers and 16px on coarse ones, so iOS doesn't zoom.
    - `font-optical-sizing: auto`; `tabular-nums` for changing values; `text-wrap: balance` on headings and `pretty` on descriptions; a 60–75ch measure.
    - Font stack: `system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`.
  - **Contrast:** WCAG is the gate (4.5:1 text, 3:1 large text and UI); APCA breaks ties (body Lc 75+). It is measured on the rendered pairs, including translucent surfaces, in both schemes and under `prefers-contrast: more` (at least 15 more lightness points of separation).
  - **Dark mode:** roles swap, vividness drops 1–2 steps and the dark end is spaced wider. One switching mechanism (`color-scheme` + `light-dark()`).
- **Themes and modes:**
  - `color-scheme: light dark` + `light-dark()`.
  - Brand themes via `data-theme`: accent hue, neutrals, radius, font.
  - `--density`.
  - Variants for `prefers-contrast`, `forced-colors` and `prefers-reduced-transparency`.
  - v1 ships **one neutral default** (calm neutrals, one expressive accent) and stays style-agnostic. **glass** stops being a theme: translucent layered surfaces are a material any theme uses. **flat**, **depth** and **mono** are token-only theme recipes in the registry; the website uses them, with an accent picker, to show the range.
    - **mono:** monochrome neutrals, color only in the accent.
    - **depth:** convex and concave surfaces from paired 1 px insets (≤ 2 px blur), one-hue vertical gradients, overlaps and perspective. A convex surface takes the light inset at `+1px` and the dark one at `-1px`; the reverse draws a well. A real 1 px border keeps the edge in forced colors.
  - **Color gamut tiers:** OKLCH is the source, with chroma capped per gamut. Values are sRGB-safe by default and raised under `@media (color-gamut: p3)` and `(color-gamut: rec2020)`, because browsers clip out-of-gamut colors instead of mapping them. Caps for the runtime accent inputs are computed when they change.
- **Surfaces, materials and shape** (`better-ui` surfaces, `apple-design` materials):
  - Depth comes from a shadow used as a border.
    - Light: `0 0 0 1px oklch(0 0 0/.06), 0 1px 2px -1px oklch(0 0 0/.06), 0 2px 4px oklch(0 0 0/.04)`; on hover .08/.08/.06.
    - Dark: `0 0 0 1px oklch(1 0 0/.08)` (.13 on hover).
    - Real borders stay only for inputs, dividers, table cells and focus.
    - Images get a `1px` inset outline at 10% contrast.
  - `--material-glass`: `backdrop-filter: blur(20px) saturate(180%)` plus a bright top edge.
    - Larger surfaces blur more and cast deeper shadows.
    - Never stack translucent on translucent; go opaque under `prefers-reduced-transparency`.
    - Glass bars get a "scroll edge" fade; surfaces that aren't glass keep structural borders.
    - Real refraction (SVG displacement) exists only in Chromium; everywhere else it is plain blur.
  - Scrims are only for modal tasks; stacked sheets dim their parents.
  - Concentric radii: outer = inner + padding (20 = 12 + 8). Past 24px padding, each radius is chosen on its own merits.
  - Continuous corners via 🔮 `corner-shape: squircle` as progressive enhancement.
- **Focus, targets, icons, spacing** (`better-accessibility`, `better-ui`, `better-layout`):
  - Focus: the browser ring + `outline-offset: 2px`, or `outline: 2px solid var(--color-border-focus)`, which must pass against every color it crosses. `Highlight` in forced colors.
  - Targets: 24×24 minimum, 40×40 on desktop, 44×44 on touch, extended with a non-overlapping `::after` hit area.
  - Icons:
    - `currentColor` on 16/20/24 grids at 1–1.25em.
    - Stroke 1.5/2/2.5px matched to text weight 400/600/700.
    - Outline at rest, filled when active; only directional glyphs mirror in RTL.
    - Optical alignment: icon-side padding −2px.
  - Spacing:
    - The gap between groups is at least 2× the gap within one.
    - 12px between bordered controls, 24px around borderless groups, 16px phone margins.
    - Scrollers let the next item peek by 16–32px.
    - Logical properties and container queries throughout.
- **Motion tokens** (`emil-design-eng`, `animate`, `apple-design`):
  - **Easing:**
    - `--ease-out: cubic-bezier(0.23, 1, 0.32, 1)` for enter/exit (the default);
    - `--ease-in-out: cubic-bezier(0.77, 0, 0.175, 1)` for on-screen movement;
    - `--ease-drawer: cubic-bezier(0.32, 0.72, 0, 1)` for sheets;
    - `ease` for hover and color, `linear` for constant motion;
    - **never `ease-in`**.
  - **Durations:** `--duration-press` 100–160 ms, `--duration-tooltip` 125–200, `--duration-menu` 150–250, `--duration-modal` 250, `--duration-sheet` 200–500. UI stays under 300 ms, and exit is faster than enter.
  - **Springs** as CSS `linear()`, generated with the `motion` skill's css-spring tool:
    - `--spring-default` = `{ duration: 0.4, bounce: 0 }`;
    - `--spring-release` = `{ duration: 0.5, bounce: 0.2 }`, used only after momentum (drag release).
    - There is no bounce anywhere else, icons included.
  - **Recipes built into the skins:**
    - popover, menu and select: 200 ms `scale(0.95)` + opacity from `--transform-origin`;
    - tooltip: 125 ms `scale(0.97)`, and 0 ms once a sibling is open;
    - modal: 250 ms `scale(0.96)`, centered;
    - sheet: `translateY(100%)` 500 ms `--ease-drawer`;
    - toast: 400 ms `ease` via `@starting-style`;
    - accordion: height + opacity 200 ms;
    - press: `scale(0.97)` 160 ms;
    - icon swap: scale 0.25→1 + opacity + `blur(4px)`→0 with `{ duration: 0.3, bounce: 0 }`;
    - list stagger: 30–80 ms via `sibling-index()`;
    - staged section entrances: ~100 ms chunks of opacity + `translateY(12px)` + `blur(4px)`;
    - crossfade mask: `blur(2px)`, never above 20 px.
  - **Gesture maths** in `core`:
    - ~10 px of movement locks the direction; the grab offset is kept.
    - Commit vs reverse follows the sign of the velocity; a flick above 0.11 px/ms commits.
    - Projection: `(v/1000)·d/(1−d)` with d = 0.998. Rubber-banding: `o·dim·0.55/(dim + 0.55·|o|)`.
    - Separate X/Y springs that blend velocity on reversal.
    - Input is never locked while animating.
  - **Rules:**
    - Nothing animates on first paint: elements opened at load start with `:state(instant)`.
    - Transitions are suppressed during a theme switch, except in the opt-in `theme-reveal` pattern.
    - Hover motion is gated by `@media (hover: hover) and (pointer: fine)`.
    - All skin motion is authored under `prefers-reduced-motion: no-preference`. Under `reduce`, crossfades replace slides and scales, and parallax and autoplay stop. Focus, press feedback and spinners stay. There is never a 0.01 ms kill switch.
    - Every animated state also has a static cue.
  - **View-transition presets:** `view-transition-class` values `slide`, `fade`, `morph`, `zoom`, plus `:active-view-transition-type(forward|back)` rules.
- **Customization layers, lightest first:**
  1. tokens;
  2. theme file;
  3. component tokens + override hooks;
  4. states, parts and variables;
  5. cascade position: everything sits in `@layer ui.*`, so unlayered user CSS always wins;
  6. **unstyled mode**: import elements without skins;
  7. **eject** a skin or pattern via the CLI.
### 4.3 Scope of the CSS framework
- **What it covers:**
  - **Classless base:** every native element looks finished.
    - Typography: `text-box` trim and `text-wrap: balance`.
    - Links, buttons, inputs, `field-sizing` textareas.
    - Customizable `<select>` (`appearance: base-select` under `@supports`).
    - Checkbox, radio and switch (`role=switch` and Safari's native `switch`).
    - Range, progress/meter, `<dialog>` (full-screen sheet style on phones).
    - `[popover]` placements.
    - `<details>` with `::details-content` (height animation only where 🔮 `interpolate-size` exists).
    - Tables, fieldset, figure, code/kbd.
  - **Skins** (`css/skins/<tag>.css`): the default look for every primitive's states and parts, built only from tokens. It is removable and ejectable.
  - **CSS-only components**, on native markup plus `data-variant`/`data-size`/`data-tone`:
    - button (toggle, icon, group), segmented control (radios + an anchor-positioned indicator);
    - badge, card, callout, avatar and avatar stack;
    - skeleton, spinner, progress ring, divider, empty state;
    - navbar, breadcrumbs, pagination.
  - **Layouts** as attributes on semantic elements: `data-layout="stack|cluster|grid|sidebar|center|cover|switcher|frame"`, plus 🔮 `lanes` (`display: grid-lanes` with a columns fallback). The intrinsic-layout approach they come from is credited on the acknowledgements page.
    - These are not pseudo-custom-elements: they collide with nothing and need no JS.
  - **Utilities:** a small set only:
    - visually-hidden, hit-area, safe-area padding, scroll fades;
    - `[data-reveal]` scroll-entry effects via native `animation-timeline: view()`. This is progressive, with no fallback; `scroll-scene` is the fallback-backed primitive.
### 4.4 Design direction & design QA
- **Direction:**
  - Calm surfaces; depth from shadow-borders.
  - One expressive accent, and one filled action per view.
  - Interruptible motion that grows out of its source.
  - `system-ui` type with clear role steps.
  - P3 accents on top of an sRGB fallback.
  - Opt-in UI sounds (tiny Web Audio helper, off by default).
- **`DESIGN.md` decision record** at the repo root. Every deliberate choice is written down, so reviews don't re-argue it. That includes the resolved conflicts between the two skill families:

  | Topic | Decision |
  |---|---|
  | Press feedback | `scale(0.97)` 160 ms `--ease-out`; `data-press="static"` opts out |
  | Curves | Emil's custom curves |
  | Stagger | 30–80 ms per list item; ~100 ms chunks for page sections |
  | Exits | spatial overlays (sheets, toasts) leave along their entry path; everything else exits softer and shorter |
  | Bounce | 0 by default; ≤ 0.2 only after momentum |
  | Selection | `user-select: none` + `-webkit-touch-callout: none` on buttons, drag handles and gesture surfaces, never on text or links |
  | Hover | motion behind `(hover: hover) and (pointer: fine)`; color-only hover behind `(hover: hover)` |
  | Reduced motion | motion authored under `no-preference`, gentler alternatives under `reduce` |
  | Theme switch | transitions suppressed; `theme-reveal` is opt-in |
  | Tab indicator | animated 250 ms by default; the `app` starter sets `--duration-tab: 0ms` for work tools |
  | Sticky chrome | scroll-edge fade on glass material; structural borders elsewhere |
  | `will-change` | only while a gesture is active or after measured stutter |
  | Input zoom | 16px on coarse pointers, never scaling tricks |
| `text-size-adjust` | `none` with prefixes (`mobile-native` suggests `100%`; equivalent in WebKit, and Firefox Android accepts keywords only) |
| Easing set | only Emil's three curves plus `ease`/`linear`. Surveyed libraries' standard curves are not shipped, and there is no `--ease-in` token at all |
| Overscroll | inner scrollers get `overscroll-behavior: contain`, *except* inside sheets, where chaining to the sheet is the dismiss gesture; the `app` starter sets `overscroll-behavior: none` on `html` |
| Viewport units | `100dvh` for the app shell and sheets, `100svh` for heroes; safe areas via `env(safe-area-inset-*, 0px)` on fixed bars, toasts and sheet panels |
- **Who runs which skill.** The `*` skills are invoked by the maintainer in Claude Code and recorded in the PR.

  | When | Skill | Gate |
  |---|---|---|
  | Designing a skin or pattern | `variant`* (3 variants on one axis, in the real page); `explain-interface`* on reference sites | pick one; record why in `DESIGN.md` |
  | Motion options | `prototype`* (3–5 variants on an isolated route), then `animate` to build | chosen variant only |
  | Sheets, swipe, carousels, sortable | `apple-design` | rules applied |
  | Every element/pattern PR | `interface-review`* → `better-interface` (≤ 15 findings) + `review-animations`* (Before/After/Why table) | both **Approve** |
  | Before a wave ships | `break`* scenario page (320 px, squeezed/wide containers, every state, dark, zoom, reduced motion) | findings fixed or recorded |
  | Before a wave ships | `mobile-native` checklist on real hardware (older phone, keyboard open, landscape, installed PWA) | done |
  | Polish passes | `find-animation-opportunities`, `improve-animations` | backlog items |
  | Docs and UI copy | `better-writing` (verbs on buttons, errors state the fix, sentence case, no string-concatenated plurals) | clean |
  | Any web feature | `modern-web-guidance` guides + MDN; `motion-reviewer` agent | fallbacks applied |

- **Visual QA matrix:** every state (rest, hover, active, focus-visible, disabled, invalid, loading) × light/dark × contrast-more × density × RTL × phone/tablet/desktop × 200% zoom and 320px reflow. It is checked at 10% speed and frame by frame for motion, on a real device, and again the next day.

## 5. Catalog

### 5.1 Primitives (headless custom elements)
Release wave: **W1** = 0.2 elements preview (M2), **W2** = 0.3 (M3), **W3** = 0.4 (M4). All three waves are in 1.0.

| Wave | Category | Element | Pat. | Native core | Headline capability |
|---|---|---|---|---|---|
| W1 | Overlays | **`<sheet-view>`** ★ | C | inside your `<dialog>` / `[popover]`; scroll-snap viewport | iOS detents from any edge (bottom sheet, side drawer, detached, page sheet), velocity swipe-to-dismiss, nested/stacked sheets with background indent, modal (dialog) or non-modal (popover), keyboard avoidance |
| W1 | Overlays | **`<pop-over>`** ★ | A | host `popover` + anchor positioning | click (`commandfor`) or hover-card (`interestfor`) triggers; placement/flip/arrow; **adaptive → sheet on phones** (iPadOS-style adaptive presentation); `morph` out of its invoker |
| W1 | Overlays | **`<hint-popover>`** ★ (tooltip) | A | host `popover="hint"` (🔮 → `manual`) + `interestfor` 🧩 | hover/focus/long-press; delay groups (after the first tooltip, the next ones open instantly); WCAG 1.4.13 hoverable/dismissible/persistent; description wiring; shortcut hints from `aria-keyshortcuts` |
| W1 | Forms | **`<select-picker>`** ★ | B | native `<select>` + `appearance: base-select` 🔮 | rich options in Chrome and Safari 27; **fallback listbox picker** with the same markup where base-select is missing (Firefox); native picker on touch; async/empty/loading states; clear |
| W1 | Forms | `<form-field>` | B | label + control + `data-part` hint/error | wires ids, `aria-describedby` and `aria-errormessage` (an IDREF, contract §7); validation timing (`:user-invalid` ↔ `aria-invalid`); localized messages; counters |
| W1 | Scroll | **`<scroll-carousel>`** ★ | B | host = scroll-snap container | invoker controls (`--prev`/`--next`/`--go`), markers, active-slide state, autoplay with WCAG pause, mouse drag, slide effects |
| W1 | Scroll | `<scroll-area>` | B | host = scroller + shadow sentinels | overflow / at-start / at-end / **scroll-direction** states (for bars that minimize), edge fades, focusable region, `scrollbar-*` styling, stick-to-bottom mode (chat) |
| W2 | Overlays | `<dropdown-menu>` | A | host `popover` + `role=menu` | APG menu, typeahead, submenus with safe-triangle hover intent, checkbox/radio items, close-on-select, `morph` |
| W2 | Overlays | `<context-menu>` | A | host `popover` + pointer anchor | right-click, Shift+F10/Menu key, **touch long-press with lifted preview** (iOS); shares the menu controller |
| W2 | Feedback | `<toast-region>` | A | host `popover="manual"` + live region | stacked toasts that expand on hover, velocity swipe to dismiss, timers paused on hover/focus/hidden page, promise/action/undo toasts, hotkey, template markup, stays interactive over modals |
| W2 | Forms | `<combo-box>` | B | native `<input>` + listbox (or `<datalist>`) | APG combobox: filter/autocomplete, async `search`, empty/loading, groups, keywords, **inline mode for command palettes**, form value |
| W2 | Navigation | `<tab-group>` | B | `role=tab`/`tabpanel` on your elements | APG tabs (auto/manual), `hidden="until-found"` panels, anchor-positioned indicator (CSS), **swipeable pages**, element-scoped directional transitions |
| W3 | Scroll | `<scroll-scene>` | B | `animation-timeline` 🧩 | your plain `@keyframes` bound to its `--scene` view timeline run everywhere: natively where supported, elsewhere scrubbed from scroll progress (Motion `scroll()`); `:state(inview)` for entry effects |
| W3 | Collections | `<sortable-list>` | B | your `<ul>`/`<ol>` | dnd kit reorder (pointer/touch/keyboard), handles, groups (kanban), auto-scroll, announcements, `moveBefore()`, form value = order |
| W3 | Gestures | `<swipe-actions>` | B | horizontal scroll snap | iOS row swipe actions (leading/trailing), full-swipe commit, one row open per `name` group (like `<details name>`) |

**Views transitions** are cross-cutting rather than one element:
- `webui.dev/transitions`: `transition(update, { scope, types })` picks element-scoped `el.startViewTransition()` (🔮 Chrome 147), then document-scoped (🆕), then an instant update. `morph(from, to)` handles the rest, and both handle focus and reduced motion.
- The `morph` attribute on `pop-over`, `sheet-view`, `dropdown-menu` and `context-menu` morphs the overlay out of its invoker, iOS 26 style.
  - It uses an element-scoped view transition where it captures the top layer, a document transition otherwise, and a Web Animations FLIP + crossfade where view transitions are missing or abort.
  - Open and close use the same names and classes, so the reverse mirrors the forward. A press or a key finishes it, coarse pointers morph to the sheet edge, and reduced motion crossfades.
  - v1 reworks it after reproducing today's glitches and broken reverse in all three engines on `morph-popover`, with visual regression across engines.
- `tab-group` and `sortable-list` use transitions internally.
- Theme presets and patterns: lightbox, card → detail zoom, list filtering, theme reveal, page transitions.

### 5.2 Soon lab (🔮 limited APIs, each page badged "Limited availability" with its fallback)
Each lab item can slip to 1.x without blocking 1.0.
- **`<view-stack>`: an iOS navigation stack.**
  - push/pop via `--push`/`--back` commands, plus Navigation API integration (🆕);
  - zoom or slide pushes;
  - swipe-back via horizontal scroll snap, avoiding the conflict with Safari's own edge swipe;
  - element-scoped view transitions (Chrome 147), falling back to document transitions, then to none;
  - large titles that collapse on scroll.
- **`<mini-player>`:** Document Picture-in-Picture (Chrome desktop, Firefox 151). Falls back to an in-page floating popover you can drag.
- **CSS Soon features:**
  - `::scroll-button`/`::scroll-marker` carousel mode;
  - arrows that flip via anchored container queries (Chrome 143);
  - `corner-shape` squircles;
  - a glass tab bar that minimizes on scroll via `scroll-state(scrolled)` (Chrome 144), with the `scroll-area` direction-state fallback;
  - `animation-trigger` scroll-triggered animations (Chrome 145);
  - `interest-delay`;
  - `if()`/`@function` tokens;
  - `interactivity: inert`;
  - `lanes` layout (`display: grid-lanes`, Safari 26.4).
- **Platform proposals, tracked:**
  - native `focusgroup` (Chrome 150), which our roving-focus controller defers to when present;
  - shadow-root `referenceTarget` (Chrome 152), for native commands on shadow-owned dialogs.

### 5.3 Patterns catalog (recipes = primitives + skins → website gallery + `npx webui.dev add <pattern>`)
Pattern ids are plain UI names and become the file and registry names. The "Learned from" column is research context only; it never appears in sources and is credited on the acknowledgements page. ★ = flagship demo.

| Wave | Pattern id — what it is | Built from | Learned from |
|---|---|---|---|
| W1 | ★ `sheet` — sheet with detents, grabber, keyboard avoidance | `<dialog>` + `sheet-view` | iOS sheets, Vaul, Silk, Base UI Drawer |
| W1 | ★ `sheet-stack` — stacked sheets with the background indented | nested `sheet-view` + `--nested-count` | iOS, Silk |
| W1 | `drawer`, `floating-sheet`, `page-sheet` (a centered form sheet that becomes full screen on phones) | `sheet-view side/detents` | iPadOS, Base UI |
| W1 | ★ `morph-popover`, `action-sheet` — overlays that grow out of their button: anchored on desktop, sheet on phone | `pop-over morph adaptive` | iOS 26 |
| W1 | `tooltip` (delay group, shortcut hint), `hover-card` (link preview) | `hint-popover`; `pop-over` + `interestfor` | Base UI, Emil Kowalski |
| W1 | `alert-dialog`, `confirm-dialog` (native `requestClose` flow) | `<dialog>` + skin (CSS only) | APG |
| W1 | `rich-select`; `validated-form` with error summary | `select-picker`; `form-field` | customizable-select demos, GOV.UK-style error summaries |
| W1 | `segmented-control` (sliding indicator), `switch`, `stepper` | CSS only (radios + anchor positioning) | iOS, Emil's clip-path tabs |
| W1 | `carousel` (hero, peeking cards, autoplay), `shelf` (horizontal list with edge fades) | `scroll-carousel`; `scroll-area` | CSS carousels, app-store shelves |
| W1 | ★ `minimizing-tab-bar` — a glass tab bar that shrinks on scroll, with a scroll edge effect; `sticky-header` with a stuck state | `scroll-area` direction state + glass material (🔮 `scroll-state`) | iOS 26 tab bars |
| W1 | ★ `lightbox` — zooms out of the thumbnail, swipe between photos, drag down to close | `<dialog>` + `sheet-view` + `scroll-carousel` + `morph` | Silk, Motion |
| W1 | `list-transitions` (filter/shuffle), `theme-reveal` (circular reveal; replaces the dropped element), `page-transitions` | `webui.dev/transitions` + tokens | view-transition demos |
| W2 | ★ `command-palette` — keywords, groups, nested pages, ⌘K, no open/close animation | `<dialog>` + `combo-box inline` + `hotkeys` | cmdk, Raycast |
| W2 | ★ `context-menu-preview` — long-press or right-click, the preview lifts | `context-menu` + `morph` | iOS context menus |
| W2 | `dropdown-menu` (submenus, checkable items), `split-button`, `fab-menu` | `dropdown-menu` | Base UI, M3 Expressive |
| W2 | ★ `toast-stack` — expands on hover, promise and undo toasts, swipe | `toast-region` | Sonner, Base UI Toast |
| W2 | `autocomplete`, `async-search`, `searchable-select` | `combo-box` | APG, Base UI |
| W2 | `tabs` (sliding indicator), `paged-tabs` (swipeable pages) | `tab-group swipe` | iOS page views |
| W2 | `sidebar` — collapsible/icon/floating on desktop ↔ drawer on phone, ⌘B, remembers its state | `sheet-view` + CSS + `hotkeys` | shadcn sidebar |
| W2 | `navigation-menu` — a mega menu whose viewport resizes and follows direction | `pop-over` + `interestfor` + `morph` | Base UI, Stripe |
| W3 | ★ `swipe-list` — row swipe actions, full-swipe delete | `swipe-actions` | iOS Mail |
| W3 | ★ `kanban` / `sortable` — drag between lists, with a 250 ms ease-out drop (no spring, `DESIGN.md` Motion behavior) | `sortable-list group` | dnd kit examples |
| W3 | `scroll-reveal`, `parallax-hero`, `reading-progress` | `scroll-scene` (+ `[data-reveal]`) | scroll-driven animation demos |
| W3 | `story-viewer` — tap zones, progress bars, swipe between people | `scroll-carousel` + `scroll-scene` | social apps |
| W3 | `chat-scroller` — anchored turns, streaming, jump to latest | `scroll-area` stick-to-bottom | shadcn chat (June 2026) |
| W1–W3 | **`app-shell`** — header, sidebar ↔ drawer, minimizing tab bar on phones, main, toasts, command palette (§7.1) | starters + the patterns above | — |
| Lab | ★ `navigation-stack` — zoom push and swipe-back; `mini-player` | `view-stack`; `mini-player` | iOS navigation, Document PiP |

### 5.4 New in v1, and everything after it
**New in v1** (the not-yet-built ones are `status: 'v1'` items in `tooling/roadmap.ts`):
- **Elements:** `range-slider` (multi-thumb, vertical, form-associated, RTL), `number-field` (stepper, scrub, `Intl` parsing), `otp-field` (`one-time-code`, paste spreading, WebOTP).
- **Capability elements:** `copy-button` (Clipboard API, then select the text) and `share-button` (Web Share, then copy the link). They prove the capability contract in `docs/contracts/architecture.md` §6.
- **Controllers:** press, the `focusgroup` polyfill (toolbars, menubars, radio groups), highlight, the public arbiter.
- **Modules:** element string packs, feedback (sounds and haptics), clipboard, a `scheduler.yield()` helper.
- **CSS components:** toggle button, chips and filter chips, list rows and grouped lists, selection bar, steps indicator, presence dot.
- **Patterns:** confirm-dialog, switch and stepper.
- **Theme recipes:** flat, depth and mono.

**After v1** everything lives in `tooling/roadmap.ts`, under three statuses, and the docs show each item as *Planned*:
- **next:** builds directly on v1;
- **later:** large widgets and business;
- **watching:** waiting for the platform.

The old backlog is merged there, including the paid-pack candidates. `navigation-menu` stays a pattern.

The known gap of English-only element strings is closed in v1 by the string packs module. It covers `combo-box` result counts, `sheet-view`'s filled-in handle label, `sortable-list`'s default announcements and the toast's "Dismiss":
- one pack per language (en, fr, es, zh, ja, ru, uk, ar), picked from the nearest `lang`;
- attributes still override;
- numbers keep going through `Intl`.

### 5.5 Interaction & external-state matrix
| Element | Hover / interest | Press / keyboard | Drag / swipe / scroll | Dismiss | External state (in → out, commands) | Motion / VT |
|---|---|---|---|---|---|---|
| sheet-view | — | Esc; handle `<button>` steps through detents (↑/↓) | scroll-snap detents + velocity; mouse drag; hand-off to inner scroll | container's `closedby`, Esc, back, swipe down, outside tap | container: native `show-modal`/`close`/`request-close` or popover commands, its `toggle`/`cancel`/`close` · sheet: `detent` · `detentchange` · `--detent`/`--expand`/`--collapse` | native scroll physics, springs, nested indent, `morph` |
| pop-over | `interestfor` (hover-card mode) | click via `commandfor`; Esc; focus return | sheet presentation on phones | light dismiss, Esc, swipe (sheet) | `open` · native toggle events · native popover commands | `@starting-style`, `morph` |
| hint-popover | `interestfor` + delay group | focus shows, Esc hides | long-press on touch | loss of interest, Esc | `open` · native toggle events | `@starting-style` |
| select-picker | — | native select keys (APG select-only combobox in the fallback) | — | native | `value` · native `input`/`change` · native form | picker enter/exit |
| form-field | — | — | — | — | mirrors control validity · `invalid` | reduced-motion-aware error reveal |
| scroll-carousel | autoplay pauses | ←/→, `--prev`/`--next`/`--go`, markers | native swipe, mouse drag | — | `index` · `slidechange` | scroll-driven slide effects |
| scroll-area | — | focusable region | native | — | overflow/edge/direction states · `scrollend` | fades |
| dropdown-menu | submenu hover intent | APG menu + typeahead | — | light dismiss, Esc, select | `open` · `select`(item), toggle | `@starting-style` |
| context-menu | — | contextmenu, Shift+F10 / Menu key | touch long-press | light dismiss, Esc, select | `open` · `select` | preview `morph` |
| toast-region | hover expands the stack and pauses | hotkey to focus the region, Esc | swipe to dismiss | timer, swipe, close | `show(options)`, `--toast` · `toastclose`(reason) | springs, `sibling-index()` |
| combo-box | — | APG combobox (arrows, Enter, Esc, Alt+↓) | — | light dismiss, Esc | `value`, `open` · `input`, `change`, `search`(query), `select` · form | `@starting-style` |
| tab-group | — | APG tabs | optional swipe pages | — | `value` · `change` · optional URL sync | CSS indicator, scoped VT |
| scroll-scene | — | — | scroll | — | `--scene` timeline, `:state(inview)` · `inviewchange` | native timeline, or your CSS animations scrubbed |
| sortable-list | handle hover | Space/arrows/Esc keyboard drag | dnd kit pointer/touch, auto-scroll, groups | Esc cancels | `value` (order, form) · `reorder` | drop animation / VT |
| swipe-actions | — | actions reachable by keyboard (focus reveals) | horizontal snap swipe, full-swipe commit | outside tap, `--close` | `open` · `action` | native physics |

## 6. Flagship specs (RFC inputs)
Before building each element, retrieve its modern-web-guidance guides (named per spec).

### 6.1 `<sheet-view>` — draggable sheet (bottom sheet, drawer, detached, page sheet, stacked)
```html
<button commandfor="share" command="show-modal">Share</button>
<dialog id="share" closedby="any" aria-labelledby="share-title">
  <sheet-view detents="medium large">
    <article class="sheet">                     <!-- your panel: any markup, any CSS -->
      <button data-part="handle" aria-label="Resize sheet"></button>
      <h2 id="share-title">Share</h2> …
      <button commandfor="share" command="close">Done</button>
    </article>
  </sheet-view>
</dialog>
```
- **The container is yours and stays native.**
  - Modal: `<dialog>` + `show-modal`.
  - Non-modal (Maps-style, persistent): `<dialog popover="manual">` + `toggle-popover`.
  - Native commands, modality, initial focus, labelling, Android back and `closedby` all keep working.
  - A document-level mechanics rule turns the container into a transparent full-viewport layer: `:where(dialog, [popover]):has(> sheet-view)`, in `@layer ui.mechanics`, with `!important` only on the few properties the gesture needs.
- **Anatomy:**
  - The host is the snap viewport. Its shadow root holds an unpainted shield + `part="track"` (a closed spacer + detent markers) + `<slot>`. The scrim is the container's native `::backdrop`.
  - Your single child is the panel.
  - An optional `[data-part=handle]` button steps through detents; it is the WCAG 2.5.7 alternative to dragging.
- **API:**
  - Attributes: `side="bottom|top|start|end"`, `detents="content | medium large | 40svh 90%"`, `morph`.
  - Property: `detent`. Event: `detentchange`.
  - Commands: `--detent` (`data-detent`), `--expand`, `--collapse`.
  - Everything else is the container's native API.
- **Gesture engine** (research: scroll snap wins on iOS; Silk proves it in production):
  - The host uses `scroll-snap-type: y mandatory; overscroll-behavior: none`. The spacer comes first, so scroll position 0 means closed.
  - `scroll-snap-stop: always` makes detents sequential; `normal` lets a fast flick dismiss.
  - On the container's `beforetoggle`/`toggle` (Newly for dialogs), the sheet enters by scrolling to the first detent.
  - The current detent comes from `scrollsnapchange`, falling back to IntersectionObserver. A panel ratio ≈ 0 closes the container.
  - A ResizeObserver re-snaps, because Safari resets snap on resize.
  - Mouse drag on the panel/handle uses pointer capture to write `scrollTop`.
    - On release, a flick faster than ~0.11 px/ms dismisses or advances regardless of distance (Emil's momentum rule, matching the prototype's flick maths).
    - Past the last detent, drag meets rising friction rather than a hard stop.
    - Extra touch points are ignored mid-drag.
- **Motion values** (the `emil-design-eng`/`apple-design` rules): enter 200–500 ms with `--ease-drawer: cubic-bezier(0.32, 0.72, 0, 1)`; exit faster than enter; springs `{ duration: 0.5, bounce: 0.2 }` only for drag release. `motion-reviewer` + `review-animations` sign off.
- **Animated close:**
  - The element intercepts the container's cancelable paths: the `command` event for `close`/`request-close`, `cancel` for Esc, and `method=dialog` submits. It animates out first, then closes natively.
  - A direct `dialog.close()` from app code closes instantly (documented).
  - Chromium makes a repeated `cancel` non-cancelable, so Esc is also handled on keydown.
- **Effects:**
  - The viewport publishes a named scroll timeline, `--sheet`, and the skin sets `timeline-scope: --sheet` on `body`.
  - Backdrop opacity and the "card stack" indent of the parent/page are ordinary keyframes bound to it: compositor-driven, with no per-frame JS. Firefox falls back to Motion `scroll()` scrubbing the same animations.
  - Never transform the snap target.
- **Nesting:** each sheet's container is its own top-layer element. The parent sheet gets `:state(covered)` and `--nested-count`, and the skin indents it the way iOS does.
- **Inner scrolling:**
  - At `scrollTop: 0`, a downward swipe hands off to the sheet.
  - No `overscroll-behavior: contain` on inner scrollers.
  - Keep the inner scroller `overflow: hidden` below the top detent if lower detents must expand first.
- **Keyboard:**
  - Recommend `interactive-widget=resizes-content`.
  - `--keyboard-inset` comes from VirtualKeyboard (Chromium) or `visualViewport` (Safari), and detents are recomputed.
  - `autofocus` on the dialog keeps the initial focus from jumping the scroll.
- **Accessibility:**
  - Native dialog semantics; focus is restored on close.
  - A visible close button in every recipe.
  - Non-modal sheets set `scroll-padding` so they don't cover focused content (WCAG 2.4.11).
  - Reduced motion: no smooth scroll and no indent; the sheet still follows the finger.
- **Pitfalls:**
  - The backdrop of a full-viewport container never gets hit, so outside taps are hit-tested against the panel.
  - Use `svh`.
  - Indenting the page wrapper changes the containing block for its `position: fixed` children.
- **M0 A/B:** this design versus a shadow-owned `<sheet-dialog>`, on a real iPhone, Android and desktop (§3.2).
- **Guides:** navigation-drawer, stack-drill-down, swipe-to-remove, animate-to-from-top-layer, declarative-dialog-popover-control.

### 6.2 `<pop-over>` + `<hint-popover>` — anchored overlays
- **Anatomy:**
  - The `pop-over` host is the positioner: top layer, anchored, with UA chrome reset (Base UI's Positioner).
  - Its first element child is the panel (Base UI's Popup); an optional `[data-part=arrow]` sits alongside.
  - `hint-popover`'s host *is* the bubble: text content only, no interactive content. Use a `pop-over` hover card for that.
- **Placement:**
  - `placement="block-end span-inline-end"` (logical `position-area`), `offset`, `flip` (`position-try-fallbacks: flip-block, flip-inline`), `match-width` (`anchor-size()`).
  - Publishes `:state(side-*)`/`:state(align-*)` and `--transform-origin`, so skins scale the panel out of its trigger (never from `scale(0)`: start at `scale(0.95)` + `opacity: 0`, 150–200 ms, `--ease-out`). Modals stay centered.
  - Implicit anchors come from `commandfor`/`popovertarget`/`interestfor`. Where those are unavailable, the element writes a unique `anchor-name` on the invoker; M0 re-tests Safari 27, whose `position-anchor` initial value is now `normal`.
- **Triggers:**
  - click via `commandfor` + `toggle-popover`;
  - hover card via `interestfor` (touch long-press; interactive content is linked via `aria-details`);
  - nested popovers via `popover="auto"` stacking.
- **Adaptive:**
  - `adaptive="(width < 40rem)"` switches to the sheet presentation, reusing `useSnapEngine` and the same panel element.
  - `:state(sheet)` lets skins restyle.
  - Engines without anchor positioning get this presentation (or a centered one) automatically.
- **Tooltip specifics (`hint-popover`):**
  - `popover="hint"` where supported (🔮 Chrome 151/Firefox 153). Otherwise `manual`, and the element closes sibling hints itself.
  - Delays via `interest-delay` (🔮), or custom properties for the `interestfor` polyfill (which needs its classes).
  - Delay groups: once one hint has opened, the next opens instantly and without animation (`:state(instant)`). Otherwise the transition is 125 ms with `scale(0.97)` + opacity from `--transform-origin`.
  - Don't duplicate the tooltip role or `aria-describedby` that the browser adds; the polyfill path sets `ariaDescribedByElements`.
  - Natively `disabled` controls get no hint; use `aria-disabled` to keep the control focusable. A hint is never the only place important information lives.
  - Performance budget: 1,000 dormant hints connect in ≤ 50 ms at 4× CPU throttle, because Vue mounts on first interest.
- **Guides:** interest-triggered-tooltips, interest-triggered-action-previews, position-aware-tooltips, animate-to-from-top-layer.

### 6.3 `<select-picker>` — native customizable select, everywhere
- **Anatomy:** your `<label>` + `<select name>` whose first child is `<button><selectedcontent></selectedcontent></button>`. Options hold rich, non-interactive content; groups are `<optgroup><legend>`.
- **Chrome 135+ / Safari 27 path:**
  - Pure native `appearance: base-select`, styled by the skin: `::picker(select)` anchored and animated with `@starting-style`, plus `::picker-icon`, `::checkmark`, `:open`, `option:checked`.
  - The element adds only:
    - re-syncing `<selectedcontent>` after option mutations (it is a one-time clone);
    - a clear command;
    - async `:state(loading)` and empty states;
    - a placeholder option;
    - SSR/hydration hardening, since frameworks can strip these tags.
- **Fallback path (Firefox, older engines), 🧩:**
  - The element renders an APG select-only combobox from the *same* options: a button plus an anchored popover listbox with rich content, typeahead and keyboard support.
  - The native `<select>` stays in the DOM, visually hidden, as the form value source, so validation, reset and `:user-invalid` stay native.
  - It is deleted once Firefox ships base-select.
- **Touch:** by default the native OS picker (the iOS wheel) is kept on coarse pointers (`native-on-touch`); base-select applies under `(pointer: fine)`.
- **Out of scope** (use `combo-box`): search/filter, creatable options, multi-select chips, 2-D grids, interactive options.
- **Pitfalls:** `<selectedcontent>` duplicates ids; the author's `<button>` is inert; the select no longer sizes itself to its longest option. Write option text that works without markup (WebKit's "golden rule").
- **Guides:** animated-select-picker, branded-select-styling, rich-media-picker, custom-select-picker-layouts, select-menu-interaction.

### 6.4 Menus — `<dropdown-menu>`, `<context-menu>`
- **Menu host:** the host is `popover="auto"` + `role=menu`.
- **Items:** `<button>`/`[role=menuitem|menuitemcheckbox|menuitemradio]`.
- **Submenus:**
  - Each is a nested menu opened by an item's `commandfor`.
  - A submenu opened from inside its parent keeps the parent open.
  - →/← open and close; the safe triangle guards hover.
- **Keyboard and selection:** typeahead, Home/End, and Esc returns focus. A `select` event fires, then the menu closes (unless `data-keep-open`).
- **Context menu:**
  - `for="region-id"`. It opens on `contextmenu`: `preventDefault`, then move a zero-size anchor to the pointer and `showPopover()` so flips still work.
  - Keyboard opening anchors to the focused element.
  - On touch, a long-press opens it with a scaled `[data-part=preview]`, iOS-style.
- **Guides:** resilient-context-menus-and-nested-dropdowns, custom-button-actions.

### 6.5 `<toast-region>` — stacked toasts
- **Host:** `popover="manual"` containing a stable live region that starts empty: `role="status"`, and `alert` only for urgent toasts. Toasts are never focused automatically. Toasts with an action or an error stay until dismissed; timed ones last at least 5 s and pause on hover/focus (`better-accessibility`).
- **Over modals:** a top-layer popover outside an open modal is inert, and clicks on it light-dismiss (whatwg/html#10811). So while a modal is open, the region moves itself into the topmost modal, via `moveBefore()` where available, and moves back after.
- **Markup:**
  - Toasts are cloned from your `<template>`, whose fields are filled by `data-field` with **text only**, or appended as your own elements.
  - The JS API is `show({ title, description, type, action, duration, promise })`; declarative use is `--toast` with `data-*`.
- **State for CSS:**
  - Discrete variables: `--toast-index`, `--toast-count`, `--toast-offset`, `--front-height`. They are updated only when the stack changes; stagger uses 🆕 `sibling-index()`.
  - `:state(expanded)` on hover/focus; `:state(swiping)` on the region; `data-swiping` on the dragged toast.
  - The swipe itself scrubs a paused Web Animation on the toast; there are no per-frame variables.
- **Behavior:**
  - `max` visible, with the rest queued.
  - Timers pause on hover, focus and hidden page.
  - The region can be focused with a hotkey.
  - Swipe direction depends on position; a velocity above ~0.11 px/ms dismisses.
  - Gaps between stacked toasts are bridged so hover never flickers.
  - Enter and exit share one direction, so swipe-to-dismiss reads spatially.
  - Transitions only (no keyframes), because toasts arrive in bursts.
- **Guide:** persistent-toast-notifications.

### 6.6 `<combo-box>` — autocomplete, search, command palette
- **Anatomy:**
  - `<input>` gets `role=combobox`, `aria-expanded`, `aria-controls` and `aria-activedescendant`.
  - A listbox of `[role=option]` elements (rich), or a native `<datalist>` (text only, and it works without JS).
  - A popover by default; `inline` mode keeps the list always visible (command palette = `<dialog>` + `<combo-box inline>`).
- **Filtering:**
  - Built-in `filter="contains|startswith|fuzzy|none"`, ranked, with `data-keywords` aliases (as in popular command menus).
  - The `search` event carries `detail.query` for remote results; the element shows `:state(loading)` and `[data-part=empty]`.
  - It publishes `--list-height` for smooth resizing.
- **Form:** form-associated `value`, strict or free text. Multi-select tags come in v1.x.
- **Command palette recipe:** opened with ⌘K via `hotkeys`, with no enter/exit animation. Emil Kowalski's frequency rule: UI used 100+ times a day, or opened from the keyboard, never animates.

### 6.7 `<tab-group>`
- **Anatomy and keys:** `role=tablist|tab|tabpanel` on your elements (added if missing) and APG keys. `activation="auto|manual"`, `orientation`.
- **Panels and URL:** panels use `hidden="until-found"` (🆕) and `beforematch` selects the tab; optional URL/hash sync.
- **Indicator:** pure CSS in the skin: `[aria-selected=true] { anchor-name: --tab }`, and the indicator positioned with `position-anchor`.
- **`swipe` mode:** panels become a snap carousel on touch, iOS page-view style.
- **Transitions:** directional element-scoped view transitions.
- **Guides:** anchor-positioning-tab-underline, search-hidden-content, directional-navigation-transitions.

### 6.8 Scroll family — `<scroll-carousel>`, `<scroll-area>`, `<scroll-scene>`, `<swipe-actions>`
- **Carousel:**
  - The host is the snap scroller.
  - Controls are your buttons anywhere, via `commandfor` + `--prev`/`--next`/`--go`. They are disabled by edge state.
  - Active slide via `scrollsnapchange`, falling back to IntersectionObserver (`rootMargin: 0px -49%`), with a sync on load.
  - APG carousel semantics ("n of N" slide labels).
  - Autoplay follows WCAG 2.2.2: the rotation button comes first, it pauses on hover and focus, and it is off under reduced motion.
  - Slide effects via `view(inline)` (🧩).
- **Area:**
  - Native scrollbars (`scrollbar-color`/`scrollbar-width`, 🆕).
  - Shadow-root sentinels for edge states, and fades via `mask-image`.
  - A scroll-direction state for bars that minimize (the fallback for 🔮 `scroll-state(scrolled)`).
  - A `stick-to-bottom` mode for chat and logs: anchored turns, streaming, `--jump` to latest.
  - `tabindex=0` + a label when there is no focusable content.
- **Scene:**
  - Publishes a named view timeline, `--scene`. You write ordinary `@keyframes` + `animation-timeline: --scene` (or `view()`), and they run on the compositor where supported.
  - Where scroll-driven animations are missing (Firefox), the element pauses those same CSS animations (`getAnimations()`) and scrubs their `currentTime` from Motion `scroll()` progress. You write effects once, in plain CSS.
  - `once` and `:state(inview)` for entry effects.
  - An opt-in `--scene-progress` variable exists for rare cases keyframes can't express. It is registered with `inherits: false`.
- **Swipe actions:** host = horizontal snap scroller with named slots `leading`/default/`trailing` (the order is mechanically required). A full swipe fires `action`; a `name` group keeps one row open.
- **Guides:** carousel-snap-highlights, carousel-slide-effects, scroll-snap-state-sync, scroll-snap-realtime-feedback, scrollability-affordance-hints, soft-edge-content-fade, customize-scrollbar-color-and-thickness, scroll-entry-exit-effects, parallax-scroll-effects, swipe-to-remove.

### 6.9 `<sortable-list>` and `<form-field>`
- **`sortable-list`:**
  - `@dnd-kit/dom` sortable with pointer, touch and keyboard sensors, the Accessibility, AutoScroller and Feedback plugins, handles (`[data-part=handle]`), `group` for multiple containers, and localized announcements.
  - Two modes:
    - `mode="dom"` (default, for plain HTML) moves the nodes, using `moveBefore()` where available.
    - `mode="event"` leaves the DOM to the framework and only fires `reorder`.
  - Callbacks are idempotent under moves.
  - WCAG 2.5.7 move buttons in recipes.
- **`form-field`:**
  - Wires the label, the hint and error parts, `aria-describedby` and `aria-errormessage`. `aria-errormessage` is an id reference, not `ariaErrorMessageElements`: assigning the property writes `aria-errormessage=""`, which axe reports as a critical violation, and the parts share one tree scope (contract §7).
  - Reveals errors after interaction via `:user-invalid`, announces them politely, and supports localized `validationMessage` overrides and counters.
  - Recipes follow `better-accessibility`/`better-writing`:
    - visible labels + `autocomplete`, `inputmode`, `enterkeyhint`;
    - the submit button stays enabled and shows a spinner beside its label while pending;
    - errors state the fix next to the field (`aria-invalid` + `aria-describedby`), with no "oops" and no exclamation marks.
  - Guides: validate-input-after-interaction, required-field-feedback, accessible-error-announcement, style-parent-with-has, form-fields-automatically-fit-contents.

## 7. Website, registry & distribution — Nuxt only
- **`apps/website` (webui.dev):** Nuxt 4 + Nuxt Content 3. It dogfoods webui.dev: the site UI uses our CSS and elements, and Vue only for the site's own chrome.
  - **Information architecture (v1):**
    - **Method:** the flow, the ten jobs, the surface ladder, the arbiter, anti-patterns, and the worked example as a live demo.
    - **Learn**, as a path:
      - L0 How web UI works: documents, boxes, focus, scroll, input events, top layer, forms, history;
      - L1 Input basics;
      - L2 Gestures;
      - L3 Elements.

      Each lesson is an interactive explanation plus labs, and lists its platform features with Baseline badges and MDN links. L4 Composites and L5 Apps follow on the roadmap, with the showcases.
    - **Reference:** elements, capability elements, controllers, modules, CSS components, layouts, tokens, CLI, Nuxt module, manifest.
    - **Design system:** color with a gamut tool that copies `oklch()`, `color(display-p3)`, `color(rec2020)` or mapped hex; type; space; motion and springs; depth; sound; preferences.
    - **Guides:** one per framework (HTML/CDN, Vite, Vue + Nuxt, React + Next, Svelte, Angular, Solid, Astro, server templates), server-rendered pages and partial updates, accessibility, i18n and RTL, performance budgets.
    - **Platform:** every feature we use, with its tier, date and fallback; it replaces the radar.
    - **Bundle:** a treemap per element (eager, first interaction, on demand), from `tooling/generated/cdn-graph.json`.
    - **Roadmap:** `/roadmap`, from `tooling/roadmap.ts`.
    - Changelog, Acknowledgements (Adam Argyle and GUI Challenges by name, plus the HTML5 logo credit).
  - **Every reference page** opens with "When to use / Not when / Alternatives", generated from `tooling/method/`. Planned alternatives show a *Planned* chip and the fallback to use today.
  - **Labs replace the playground.**
    - Each element's playground page becomes a `/labs/<kind>/<name>` route on `::demo`'s frame runtime. It gets knobs and an event log generated from the manifest.
    - **Toggles:**
      - devices, free resize and rotation;
      - dark mode and RTL (Arabic);
      - reduced motion, forced colors, more contrast, reduced transparency;
      - 200/400 % zoom and text scale;
      - no-JS, no-CSS and polyfill-only;
      - a keyboard-focus overlay.
    - Playwright and axe run on these routes. Editable code and more panels are on the roadmap.
  - **Code blocks:**
    - one global picker for the package manager (npm, pnpm, yarn, bun, deno, CDN) and for line numbers, rendered at build time and restored before paint;
    - the total line count in the header;
    - HTML5, CSS and JS logos;
    - MDN links.
  - **Looks:**
    - the "tactile instrument" design: precise, physical, springs, optional sound;
    - a self-hosted variable sans + mono pair;
    - the flat, depth and mono looks with an accent picker;
    - the "webui.dev" wordmark;
    - favicons generated with `@realfavicongenerator/generate-favicon` (ICO 16/32/48, SVG with dark mode, 96 px PNG, touch icon, 192/512 `any` + maskable).
    - Scroll-driven scenes and view transitions are used where they teach something, always behind preferences.
  - **i18n-ready:** content under `content/en/`, `@nuxtjs/i18n`, `lang` and `dir` per route. Translations are on the roadmap.
  - **Collections:** docs, elements (manifest + markdown), patterns (from `registry/`), changelog.
  - Search via Nuxt Content search sections, with matches marked by the Custom Highlight API. A static Open Graph image for now; generated ones come later. Docs are prerendered.
- **Every element page:**
  - overview, demos, anatomy;
  - generated API: attributes, properties, methods, events, commands, states, parts, CSS variables;
  - keyboard map and screen-reader notes;
  - tiers and fallbacks;
  - skin tokens;
  - patterns that use it.
- **Guides:**
  - getting started (CDN, npm, Vue/Nuxt, React 19, Svelte 5, Angular, Solid, Astro, plain server-rendered HTML);
  - headless and styling (cascade layers, states, parts, timelines);
  - adaptive design;
  - forms;
  - motion and transitions;
  - server-rendered pages and partial updates;
  - accessibility statement;
  - support policy;
  - the Soon lab.
- **Analytics:** cookieless site analytics, Vercel Speed Insights for field Core Web Vitals (p75 LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1), and jsDelivr per-file stats to see per-element adoption. The library has no telemetry.
- **Registry:**
  - `registry/` sources build into `/r/index.json` and `/r/<item>.json`, served by Nitro and shadcn-schema compatible.
  - Item types: pattern, skin, theme, template (the starters).
  - **Versioned (v1):** items carry a semver `version` and the library range they need. `ui.json` records what is installed, `diff` compares against the installed version, and a new `update` applies newer versions with a three-way merge prompt.
- **"Boilerplate" page:** the annotated `index.html` from §7.1, line by line, each with its purpose, tier badge and source. It is re-verified every release, because head best practices change.
- **CLI (`packages/cli`, UnJS first, bundled so `npx` installs nothing):**
  - It uses nypm (package-manager detection and commands), citty, consola, std-env (non-interactive defaults under CI and agents), confbox, pathe and defu, bundled by tsdown into `dist`.
  - Its own code stays for what UnJS doesn't cover: the HTML head parser, the CSS tag rewriter, CSP hashing, diffs and tsconfig paths.
  - `new <dir> --template blank|site|app --flavor html|vite|nuxt` scaffolds a starter from §7.1.
  - `init` detects Nuxt/Vite/plain HTML in an existing project and adds the CSS, theme and autoloader (or the Nuxt module), writing `ui.json`. Recipes go to `ui/` by default.
  - `add <pattern>` writes the HTML/CSS into the configured paths.
  - `eject <skin>`.
  - `diff`.
  - Carried over from the prototype: `resolvePathAlias` + its fixtures, the `used`-dependency registry model, and package-manager detection (with the bun command fixed).
- **CDN:** jsDelivr/unpkg from day one; `cdn.webui.dev` optional later.
- **After v1, the paid pack on the same Nuxt app:**
  - Nitro API, `nuxt-auth-utils`, Drizzle + a managed database, and payment webhooks (Polar/Stripe).
  - License keys, CLI device-code login, and a private registry namespace (the shadcn registry supports auth headers).
- **Hosting: Vercel** (decided 2026-11-10). Docs are prerendered and Vercel functions serve the registry (later also the paid API). A strict CSP is set by hash. Elements need no SSR: their content is the server's HTML in light DOM, and framework SSR (Nuxt, Next) must produce no hydration warnings.

### 7.1 Starters & the HTML boilerplate
- **Templates** (`npx webui.dev new <dir> --template …`), each one a superset of the one before:
  - `blank`: the boilerplate + CSS only.
  - `site`: a content site. Header/nav/main/footer landmarks, skip link, prose, cross-document view transitions, speculation rules, and dark mode with no flash.
  - `app`: an app shell.
    - Header; sidebar on desktop ↔ `drawer` on tablets and phones; a `minimizing-tab-bar` on phones.
    - Command palette on ⌘K, toast region, settings sheet.
    - Safe areas and keyboard insets.
    - Installable: manifest, icons, `display: standalone`.
- **Flavors:**
  - `html`: no build; static files that load the package from a CDN or a vendored copy.
  - `vite`: Vite 8 MPA.
  - `nuxt`: Nuxt 4 + `webui.dev/nuxt`, with `app.head` mirroring the boilerplate.
- **The boilerplate** (`index.html`). Sources: HTML5 Boilerplate 9.0.1, Manuel Matuzović's boilerplate (Aug 2026), capo.js head order, Evil Martians' 2026 favicon set, and the `mobile-native` skill. The head, in capo order:
  1. `<!doctype html>`, then `<html lang dir class="no-js">`.
  2. `<meta charset="utf-8">`.
  3. `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content">`.
     - `viewport-fit=cover` enables `env(safe-area-inset-*)`.
     - `interactive-widget` works in Chromium/Firefox Android; Safari ignores it. It is kept in the `app` template only.
     - Never `user-scalable=no` or `maximum-scale`.
  4. `<meta name="color-scheme" content="light dark">`, placed early on purpose because it affects first paint.
  5. `<meta name="text-scale" content="scale">` (🔮 Chromium 146+), which honors the OS text size. It requires rem/em type; test at 200%.
  6. `<title>`.
  7. An inline **classic** blocking script: `no-js` → `js`, and a stored `light`/`dark` override written into the `color-scheme` meta. The CSS defaults to the system scheme, so a failed script still themes correctly. CSP gets its hash.
  8. The stylesheet (`@layer` order statement first, `:not(:defined)` placeholders, `@view-transition { navigation: auto }` under `no-preference`).
  9. Preload of at most 1–2 fonts (`crossorigin`), plus `modulepreload` for the elements chunk.
  10. `<script type="module">`, which is deferred by default.
  11. `<script type="speculationrules">` (moderate prerender, Chromium only). The CSP allows it by its hash, never by `'inline-speculation-rules'`, which browsers ignore once a policy has hashes (`DESIGN.md`, Starters, patterns and CSP).
  12. Everything else: description, canonical, icons, manifest, OG/Twitter tags, a `media="print"` stylesheet.
     - Icons: `favicon.ico` with `sizes="32x32"`, `icon.svg`, `apple-touch-icon.png`.
     - `theme-color` per `prefers-color-scheme`. Chromium-only: Safari 26 tints from the page background, so `html`/`body` and sticky headers share one opaque background. The script rewrites these tags when a scheme is pinned.
  - **Optional:** `rel="expect" blocking="render"` for view-transition first paint; `format-detection` for iOS phone links.
  - **Left out on purpose:** `X-UA-Compatible`, `shrink-to-fit`, `msapplication-*`, `mask-icon`, `apple-mobile-web-app-capable` (the manifest covers it), `http-equiv` content type, `type="text/javascript"`, `nomodule`, `rel="prerender"`, a referrer meta (the default is already right), CSP in a meta tag (headers only), keywords.
  - The website's **Boilerplate page** annotates every line with its purpose, tier and source.
- **Companion files:**
  - Icons: `favicon.ico` 32², `icon.svg` with an internal dark-mode style, `apple-touch-icon.png` 180², 192/512 PNGs and a 512 maskable icon.
  - `manifest.webmanifest`: `id`, `start_url`, `scope`, `display: standalone`, colors, icons, and `screenshots` for the rich install dialog. No service worker is required to install; one is added only for offline support.
  - `robots.txt` + `sitemap.xml`, a `404.html` that uses the same shell, and `/.well-known/security.txt`.
  - A `_headers` file:
    - CSP with a script hash;
    - HSTS, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, COOP;
    - `immutable` caching for hashed assets only.
- **App-shell body (plain names, landmarks first):**
  - A skip link as the first focusable element.
  - `header` (with `<search>`).
  - `nav#nav[popover]`: a drawer on phones, and a sticky sidebar from 64rem by overriding popover styles. Without popover support it simply shows inline. The `app` template upgrades it to `<dialog><sheet-view side="start">` for swiping.
  - `main#main[tabindex=-1]`, which receives focus after SPA navigations.
  - An optional `aside`, a `footer`, and a phone-only `nav.tab-bar` (the `minimizing-tab-bar` pattern).
  - Modal drawers set `inert` on the rest of the page. Modal tasks use `<dialog>` + `command="show-modal"`; `closedby` has a click-outside fallback.
  - `100dvh` shell, `100svh` heroes, safe-area padding on the header and tab bar, `scroll-padding-block-start` equal to the header height, and a `visualViewport` fallback for bottom input bars on iOS.
  - `mobile-native` base rules:
    - `-webkit-tap-highlight-color: transparent`, with `:active` feedback on controls;
    - 16px inputs with `inputmode`/`enterkeyhint`;
    - `touch-action: manipulation` on controls, `overscroll-behavior: contain` on inner scrollers;
    - hover behind `(hover: hover) and (pointer: fine)`.
- **Flavor notes:**
  - Vite: companion files live in `public/`, and Vite adds `modulepreload` itself.
  - Nuxt: Unhead already orders the head the capo way. The theme script gets `tagPriority: 'critical'`, and the module sets the exact `isCustomElement` list.
- Starters use only plain UI names and ship no demo branding (the stored-scheme key is simply `color-scheme`). They pass the §11 checks: HTML validation, capo order, axe, Lighthouse, installability, no layout shift, no theme flash, and a working no-JS path for `blank`/`site`.

## 8. Repository, tooling & prototype reuse
**Layout:** `qruto/webui`. Tag the prototype `prototype-2025`, then start a new `main` in this directory with pnpm workspaces and Node 24 LTS.
```
packages/
  tokens/     DTCG 2025.10 source → CSS variables + JSON
  css/        reset, tokens, base (classless), skins/<tag>.css, components, layouts, utilities, themes
  core/       defineElement() + schema, controllers (§3.7), polyfill loader, feature detection, transitions, hotkeys
  elements/   <tag>/ schema.ts · <Name>.ce.vue · mechanics.css · index.ts · <tag>.test.ts
  nuxt/       Nuxt module (exact isCustomElement list, CSS, autoloader plugin, per-tag GlobalComponents types)
  cli/        the `ui` CLI (new/init/add/eject/diff)
  ui/         the only published package (npm name `webui.dev`): subpath exports, npm + CDN builds, bin
starters/     blank · site · app templates (html · vite · nuxt flavors), built on the boilerplate (§7.1)
registry/     patterns, skins, themes (HTML + CSS + meta) → /r/*.json
apps/
  website/    webui.dev — Nuxt 4 + Nuxt Content 3
  playground/ plain HTML + Vite pages per element (QA, visual and interaction test targets); retires into the website's /labs routes in v1
tooling/      tsconfig, lint, test utils (polyfill mode, gesture helpers), scripts (web-features sync, manifest, sizes)
AGENTS.md     conventions carried over from the prototype, plus the skill workflow (§4.4)
DESIGN.md     design decision record: defaults, tokens, motion values, resolved skill conflicts
```
**Build:**
- Elements: Vite 8 library mode (Rolldown) + `@vitejs/plugin-vue`. SFCs are compiled normally, since our class mounts them.
  - Each element gets a class module plus a `define.js` entry; `"sideEffects": ["**/define.js", "**/*.css"]`.
  - SFC chunks load lazily.
  - Separate output folders per build; the prototype's two builds overwrote each other's `dist`.
  - publint and attw checks on the packed tarball.
- `core`/`cli`/`nuxt`: tsdown.
- CSS: Lightning CSS 1.33 bundling with per-file outputs and `targets`.

**Metadata:** each element's `schema.ts` → Custom Elements Manifest 2.1 → wc-toolkit `jsx-types`/`vuejs-types`, `cem-validator`, and `changelog` (the semver guard), plus the VS Code/JetBrains integrations.
- The schema, not the TypeScript compiler API, is the source, so the pipeline doesn't depend on TS versions.
- Prototype lessons: the element description must come before JSDoc tags; Volar shows only single-line JSDoc; generate per-tag `GlobalComponents` entries, since `extends CustomElements` loses the docs.

**Quality:**
- **TypeScript:** pin `typescript@6.0.x` for `vue-tsc` and anything that uses the compiler API. `typescript@7` (tsgo) exposes no JS API yet; use it only to type-check plain-TS packages.
- oxlint (with a rule banning Vue `emit` in elements), lint-staged, commitlint + simple-git-hooks.
- `pnpm method:check`: the method's decision data and the roadmap (`tooling/method/`, `tooling/roadmap.ts`).
- portless for dev servers (`pnpm dev`, names in `portless.json`).

**Budgets:** one table, in `DESIGN.md` (Size budgets), enforced by size-limit and `tooling/scripts/size.mjs`. The v1 engine targets a core runtime with reactivity of at most 10 kB gz and an eager path of about 9 kB. 1,000 dormant `hint-popover`s must connect in at most 50 ms at 4× CPU throttle.

**Tests:**
- Vitest 5 browser mode (`@vitest/browser-playwright`: Chromium, Firefox, WebKit) plus the polyfill-mode project.
- axe-core 4.13 matcher.
- `toMatchScreenshot` in a pinned Playwright Docker image.
- Gesture helpers: `page.mouse` with steps, `hasTouch`, CDP touch on Chromium. Snap assertions await `scrollend` via `expect.poll`.
- Playwright e2e against the website's `/labs` routes (until they land, `apps/playground`) and the website.
- **Element contract suite** (`tooling/test/contract.spec.ts`), run against every element:
  - properties set before upgrade and before connect;
  - complex properties on first render from React 19 and Vue;
  - detach/reattach and `moveBefore()`;
  - unique ids across instances;
  - no re-render on host `style`/`data-*` writes;
  - form association and `:state()`;
  - one `change` per interaction;
  - native-event semantics.
- **Headless check:** every element's behavior and a11y suites also run with no CSS loaded.
- **Interop fixtures:** React 19 / Next, Vue 3.5 / Nuxt 4, Svelte 5 / SvelteKit, Angular, Solid, Astro, a Lit host for the controllers, partial-page updates and a morphing library.

**CI (GitHub Actions):**
- Pipeline: lint → typecheck → contract + browser tests (3 engines + polyfill mode) → a11y → visual → manifest validation + semver guard → size → website build → e2e.
- Before each release, a legacy-engine job runs a pinned older WebKit (≈ Safari 18).

**Release:**
- release-please (conventional commits, as in the prototype) + npm **trusted publishing (OIDC)** with provenance.
- pkg.pr.new previews on every PR.
- Channels `latest`, `next` (preview/beta) and `canary`.
- Per-element `experimental`/`stable` status lives in the manifest and the docs.

**Reused from the prototype:**
- `registerCustomElements` → `define()`/autoloader: skips already-defined tags, `transformTagName` rename, injectable `define`, and a ready event.
- CLI: `resolvePathAlias` + 11 fixtures; the registry model (`used` + deps); lockfile-based package-manager detection; the memfs + msw test setup and alias config from the `command` branch.
- TouchTarget → the `hit-area` utility (44px on coarse pointers).
- The a-link current-page logic → an `aria-current="page"` recipe.
- The dialog-modal flick/snap maths → the mouse-drag path in `sheet-view`.
- Manifest → VS Code custom data + the settings script.
- The Nuxt Content `website/` setup.
- `AGENTS.md` rules: latest standards with stable polyfills; `<script setup lang="ts">`; prefer inference; no unrequested summary docs.
- The bug-report form.

**Dropped from the prototype:**
- Histoire stories and jsdom "browser" tests.
- `.ce.ts` shims and Tailwind-in-shadow styling.
- The Nuxt module starter, `validate.yml`, and the competing release scripts.

## 9. Roadmap & milestones

### 9.1 v1 Core phases (decided 2026-11-10; they replace the milestones in §9.2)
There are no dates; each phase ships when its definition of done holds. That means:
- tests on three engines, native and polyfill;
- axe clean;
- budgets met;
- docs, labs and method data written;
- string packs complete;
- `DESIGN.md` updated.

The sequence is records, then foundations, then vertical slices by hierarchy level, then hardening.

| Phase | Scope |
|---|---|
| **0 · Records and decisions** | Fix the contradictions and remove htmx; archive Notion; update the skills; add portless. Write `docs/method/`, `docs/contracts/architecture.md`, `tooling/method/` and `tooling/roadmap.ts`; rewrite this plan, `AGENTS.md` and `DESIGN.md`. **Engine spike:** port `hint-popover` and `sheet-view`, measure `@vue/reactivity` against alien-signals, build the `ControllerHost` mixin. Freeze the API RFC. |
| **1 · Foundations** | **Library:** migrate all 17 elements to the new engine; make the arbiter public. Tokens: color gamut tiers, springs, shadow and inset scales, depth, sound and haptic. CSS foundation diffs and the new CSS components; string packs; feedback; the morph rework. **Distribution:** versioned registry and `update`; the UnJS CLI; manifest types for Svelte and Solid. **Site shell:** IA, design, looks and accent, fonts, logo and favicons, code blocks, labs, the tiers pipeline, i18n-ready structure, Vercel, the CI suite. **Method:** its pages and the worked example. |
| **2 · L1 Input basics** | Press, the `focusgroup` polyfill, scroll lock, clipboard, highlight, `scheduler.yield()`, live region on `ariaNotify`. L0 and L1 lessons and labs. Method data for Present and Inform. |
| **3 · L2 Gestures** | Long press, interest, drag, swipe, fling and snap, scrub, reorder, re-documented through the method. L2 lessons and labs. Method data for Manipulate. |
| **4 · L3 Elements** | `range-slider`, `number-field`, `otp-field`, `copy-button`, `share-button`. Every overlay, form and navigation element re-documented through the method. Patterns versioned, plus confirm-dialog, switch and stepper. Theme recipes. Method data for Ask, Offer, Orient, Focus, Reveal, Wait and Permit. |
| **5 · Hardening and release** | Accessibility pass (VoiceOver, NVDA, TalkBack); the device and engine matrix; Unlighthouse ≥ 95 and Core Web Vitals; bundle optimization; API freeze; **`1.0.0` Core on `latest`**. |

Phase 0's engine spike stands in for the M0 bake-off and the Vapor measurement in §9.2. The other M0 spikes (support matrix, pattern A/B/C checks, manifest, packaging, name collisions) still apply as Phase 0 and Phase 1 exit checks.

**After v1:** everything planned lives in `tooling/roadmap.ts` (rendered as `docs/roadmap.md` and `/roadmap`), under three statuses:
- **next:** chooser wizards and exercises, L4/L5 lessons, translations, more lab panels, generated framework tabs, offline docs, the next elements and capability elements, capability modules, about 30 new patterns, PWA patterns, the eight showcase apps as starters, and the email package;
- **later:** the color picker, date picker, rich-text editor, data grid, charts, the business plan;
- **watching:** platform features we wait for.

### 9.2 The original milestones (2026-09-29, superseded by §9.1)
Durations assume one developer with AI assistance. Each milestone ends with an exit review.

| Milestone | Scope | Exit criteria |
|---|---|---|
| **M0 · Foundations & spikes** (4 wk) | the ordered spike list below | API contract RFC frozen; decision records written |
| **M1 · Defaults, design system, boilerplate + site skeleton → v0.1** (4 wk) | defaults decision record (§4.1), reset + classless base, tokens (DTCG), 3 themes, skins framework, CSS-only components, `data-layout`, motion/VT tokens; the HTML boilerplate + `blank`/`site` starters (§7.1); Nuxt site skeleton with `::demo`, `::api`, `::tiers`, token docs and the Boilerplate page; hosting chosen | every native element styled across states × light/dark × density × RTL × devices; `better-interface` + `review-animations` passes clean; visual baselines committed; **`0.1.0` (CSS + starters) on `next`**; site live at webui.dev |
| **M2 · Wave 1 → v0.2 elements preview** (7–8 wk) | `sheet-view` (≈ 3 wk on its own), `pop-over`, `hint-popover`, `select-picker` + fallback picker, `form-field`, `scroll-carousel`, `scroll-area`; `transitions` + `hotkeys`; polyfill loader; ~15 patterns; CLI `init`/`add` | each element passes the DoD (§10), docs pages included; **`0.2.0` on `next`** |
| **M3 · Wave 2 → v0.3** (5–6 wk) | `dropdown-menu`, `context-menu`, `toast-region`, `combo-box`, `tab-group`; patterns (command palette, context menu with preview, toast stack, sidebar, tabs, navigation menu); the **`app` starter** (the app shell, §7.1) in all three flavors | DoD; `0.3.0`; `npx webui.dev new my-app --template app` passes the §11 checks |
| **M4 · Wave 3 + Soon lab → v0.4** (5–6 wk) | `scroll-scene`, `sortable-list`, `swipe-actions`; lab (`view-stack`, `mini-player`, CSS Soon features); patterns up to ~35; CLI `eject`/`diff` | DoD; `0.4.0`. Lab items may slip without blocking 1.0 |
| **M5 · Beta → v1.0** (3–4 wk) | API freeze, external a11y audit, device + legacy-engine matrix, perf/size tuning, docs complete | zero open a11y blockers; budgets met; `1.0.0` on `latest` |
| **After v1** | backlog (§5.4), paid pack (Nuxt/Nitro), Figma kit, community | — |

**M0 spike list, in order** (each step has an exit check):
1. **Support policy + interop matrix document**: React 19, Vue 3.5, Nuxt 4, Svelte 5, Angular, partial-page updates and morphing, iOS 18 behavior.
2. **Scaffold**: pnpm, Vite 8, TS 6 pin, Vitest 5 on 3 engines. Exit: a hello-world element is green in CI.
3. **`defineElement` bake-off** (own base class vs. patching `VueElement`). Exit: the contract suite (§8) passes.
4. **Measure** VDOM vs Vapor: size, 1,000 instances, enforced Trusted Types. Exit: budgets committed; Vapor go/no-go recorded.
5. **Pattern A: `hint-popover`.** Covers `hint` → `manual`, `interestfor` native + polyfill, and anchor fallback. Exit: 3 engines + older WebKit pass; axe clean.
6. **Pattern C: `sheet-view` in a native dialog vs. a shadow-owned `<sheet-dialog>`**, on a real iPhone, Android and desktop trackpad+mouse. Exit: a decision record.
7. **Pattern B: `select-picker`** with the fallback picker. Exit: one form value and one `change`; it survives React re-renders and partial-page swaps.
8. **Schema → manifest → types → VS Code/Volar autocomplete**, with the manifest-diff gate.
9. **Packaging**: guarded autoloader, `sideEffects`, publint/attw. Exit: the packed tarball works in Vite, Nuxt and a CDN page.
10. **Name collision check, then freeze the API RFC.**

## 10. Definition of Done (per element)
1. **RFC approved:** native core, pattern, anatomy, API, tiers, APG pattern, adaptive behavior, motion.
2. **Headless + skin quality:** zero visual CSS in the element; the unstyled demo works; the skin covers every state; parts, states and variables are documented. The skin and its patterns pass `better-interface` (via `interface-review` on the PR diff) with no open high-severity findings.
3. **Baselines:** works before definition and without JS where the pattern allows.
4. **Accessibility:** APG keyboard map; screen-reader pass (VoiceOver macOS/iOS, NVDA, TalkBack); axe clean; forced colors; 200/400% zoom; RTL; target sizes.
5. **Adaptive:** phone/tablet/desktop; touch/mouse/pen/keyboard; safe areas; virtual keyboard; orientation changes.
6. **Motion:**
   - Passes Emil's decision framework: frequency → purpose → easing → duration. No animation on keyboard-initiated or 100+/day actions.
   - Interruptible (transitions or springs); exit faster than enter; origin-aware.
   - Reduced motion means fewer and gentler animations: keep opacity and color, drop movement.
   - Compositor-only.
   - `review-animations` + `motion-reviewer` pass; checked in slow motion and on real devices.
7. **External state:** properties in and events out; cancelable intents; commands; forms where value-bearing.
8. **Tests:** 3 engines + polyfill mode + the no-CSS run; gesture interaction tests; skin visual baselines.
9. **Budgets:** within the size budget; INP-safe; no layout thrash.
10. **Docs:** generated API, tiers, anatomy, keyboard map and patterns; manifest entry; conventional-commit changelog entry. Copy reviewed with `better-writing`. Pattern ids and sources carry no brand names.
11. **Stress-tested:** `break` has run against the element (edge inputs, rapid re-triggering, long content, RTL, zoom, slow devices), and every finding is fixed or recorded.

## 11. Verification (end to end)
- **Local commands:**
  - `pnpm test`: browser suites on 3 engines + polyfill mode + the no-CSS headless run, with axe checks.
  - `pnpm test:e2e`: Playwright interaction and visual tests against the website's `/labs` routes (until they land, `apps/playground`) and the website.
  - `pnpm size`: size budgets per entry.
  - `pnpm build && pnpm --filter website generate`: every demo renders the built package, and `/r/*.json` validates against the shadcn registry schema.
- **Consumer smoke tests:** install the packed tarball into plain HTML (CDN build), Vite vanilla, Vue 3.5, Nuxt 4 (module), React 19 and Svelte 5. Check that:
  - `select-picker`, `combo-box` and `sortable-list` values submit with their forms;
  - native `command="show-modal"` opens a `<dialog>` containing `sheet-view`;
  - `commandfor` drives `pop-over` and `scroll-carousel`;
  - v-model, React props and lowercase `on<event>` props work;
  - Nuxt SSR produces no hydration warnings;
  - partial-page swaps and morphing keep elements working;
  - `npx webui.dev init && npx webui.dev add <pattern>` works in Nuxt, Vite and plain HTML.
- **Starters:** `npx webui.dev new` for each template × flavor, then:
  - HTML validation (Nu validator), plus a check that the head follows capo.js order;
  - axe clean;
  - Lighthouse (performance, accessibility, best practices, SEO) ≥ 95;
  - the `app` template installs as a PWA;
  - CLS = 0, with no theme flash on reload in either color scheme;
  - works with JS disabled (`blank`/`site`);
  - no brand names in the generated identifiers.
- **Device matrix, every release:**
  - iPhone Safari 26/27: sheet gestures, keyboard avoidance, long-press.
  - An iOS 18 device, for the legacy path (invokers polyfill, anchor fallback).
  - iPad: touch + trackpad/keyboard.
  - Android Chrome: back gesture, TalkBack.
  - macOS Safari/Chrome/Firefox; Firefox exercises the fallback paths.
  - Windows Chrome/Edge/Firefox with NVDA.

## 12. Risks & mitigations
| Risk | Mitigation |
|---|---|
| Vue's custom-element internals break the native contract | our own element class driven by a schema; behaviors mounted lazily; contract suite in CI |
| Runtime weight / per-instance cost | the renderer leaves the elements (§3.4): reactivity only, lazy activation (dormant elements run no behavior), shared chunks, externals for bundlers, budgets in CI |
| The engine migration touches every element | Phase 0 spike on two elements and the contract suite before Phase 1 migrates the rest |
| v1 scope creeps back toward the whole roadmap | the v1 boundary rule (Context); new ideas go to `tooling/roadmap.ts` first; `range-slider`, `number-field` and `otp-field` are the first to move to *next* if Phase 4 runs long |
| Scroll-snap sheet quirks (Safari re-snaps on resize, gesture hand-off decided at gesture start, keyboard) | M0 device spike; `usePointerDrag` + Motion spring as a fallback engine behind the same API |
| `select-picker` fallback grows into a full custom select | keep it thin (single select, same markup); delete it when Firefox ships base-select; route advanced needs to `combo-box` |
| Framework-owned or server-driven DOM vs elements writing ARIA or moving nodes | strict write rules (§3.2), re-deriving state on connect, `sortable-list` `mode="event"`, interop fixtures (React/Vue/Svelte/Angular/Solid/Astro, partial-page swaps, morphing) |
| Polyfill mode passes where real engines fail | legacy-engine job + iOS 18 device pass; the contract uses only natively dispatched commands |
| Names without a prefix collide | M0 collision check; `define(tag)` + `eject --as`; scoped registries when Baseline |
| 🔮 APIs change or stall | Soon lab isolated behind feature detection; fallbacks mandatory; lab never blocks 1.0 |
| dnd kit (pre-1.0) / Vue 3.6 / TS 7 churn | pin versions (TS 6 for Vue tooling), wrap behind `core`, upgrade in dedicated PRs |
| Headless ≠ pretty out of the box | skins + a neutral default + three theme recipes + patterns + starters ship with every element; the website is the showcase |
| Design quality drifts as scope grows | the same two skill families gate every skin, pattern and starter (§4.4, §10); slow-motion and real-device reviews |
| Boilerplate and defaults go stale | both are re-verified against MDN/web-features every release; the decision records list each rule's source |
| Scope vs one developer | CSS-only 0.1 first; 7 primitives in the first element preview; DoD gates; lab can slip; backlog strictly after v1.0 |
