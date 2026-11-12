---
title: Frameworks
navTitle: Overview
description: Elements are native HTML elements. Every framework renders them the way it renders a <button>.
order: 1
---

There is nothing framework-specific to install. Elements are defined with the platform's `customElements`, keep your content in the light DOM, take properties and attributes, and fire lowercase events that bubble. Each guide below shows the one or two lines a framework needs.

::card-grid
:link-card{title="Vue and Nuxt" to="/frameworks/vue" icon="code" description="Mark the tags as custom elements. In Nuxt, one module does everything."}
:link-card{title="React and Next.js" to="/frameworks/react" icon="code" description="React 19 sets properties and listens to events natively."}
:link-card{title="Svelte and SvelteKit" to="/frameworks/svelte" icon="code" description="Properties, on… attributes and types, nothing else."}
:link-card{title="Angular" to="/frameworks/angular" icon="code" description="Allow custom elements, bind with the usual syntax."}
:link-card{title="Solid" to="/frameworks/solid" icon="code" description="prop: and on: directives, typed through JSX."}
:link-card{title="Astro" to="/frameworks/astro" icon="code" description="Plain HTML in templates, one script tag."}
:link-card{title="Server templates" to="/frameworks/server" icon="code" description="Laravel, Rails, Django, Phoenix, Go: write the markup."}
::

## What every framework shares

- **Load once, on the client.** Import `webui.dev/css` anywhere. Import `webui.dev/polyfills` and `webui.dev/autoloader` in client-only code: they read the document as soon as they load.
- **Server HTML is the page.** Elements render a slot around your content and never replace it, so server-rendered markup is what people see and screen readers read before the script runs. Skins style `:not(:defined)` elements close to their final layout, so nothing jumps on upgrade.
- **Properties before definition are kept.** A framework may set `detent` or `value` before the element is defined; the value is applied when it upgrades.
- **Events are lowercase.** `detentchange`, `valuechange`, `toggle`. Their payload is in `event.detail`.
- **Types come from one manifest.** `webui.dev/jsx` (React, Preact, Solid), `webui.dev/vue` and `webui.dev/svelte` type every attribute, property and event. Editors read `webui.dev/custom-elements.json`.

## What elements change in your markup

So that frameworks that own the DOM stay in control, elements write only ARIA states, `id`, `tabindex`, `hidden`, and an `anchor-name` on an invoker where implicit anchors are missing. They never write `class` or `style`, and never move your nodes, apart from documented cases such as a sortable list in its DOM mode.
