---
title: Agents
description: Let the AI agent that works for a person use your page through its own forms and buttons, in browsers that have WebMCP.
order: 9
---

People increasingly ask an AI agent to do things on a page for them: the browser's assistant, an extension, a chat panel inside the app. Without help, an agent reads the page and guesses where to click. **WebMCP** lets the page say what it can do instead: it offers **tools**, each with a name, a description and its inputs, through `document.modelContext`.

webui.dev builds on native HTML, so most of this is markup you already have. A form is a tool with two attributes, and any button is one with `webui.dev/tools`.

::callout{tone="warning" title="Limited availability"}
WebMCP is a draft from the W3C Web Machine Learning Community Group. Chrome is testing it in an origin trial, and you can turn it on locally with the **Experimental Web Platform features** flag. Firefox and Safari haven't said whether they'll implement it. Everything on this page is progressive enhancement: where the API is missing, the attributes are ignored and the module does nothing.
::

## Forms are tools

The browser turns a form into a tool when it has `toolname` and `tooldescription`. Its inputs become the tool's parameters: names, types, `required`, `min` and `max`, and the options of a select or a radio group. Each parameter is described by its label, or by `toolparamdescription`.

```html
<form toolname="search-products" tooldescription="Search the product catalog" toolautosubmit>
  <div class="field">
    <label for="query">Search</label>
    <input id="query" name="q" type="search" required toolparamdescription="Words to look for, such as a product name">
  </div>
  <button>Search</button>
</form>
```

With `toolautosubmit` the agent submits the form itself. Leave it out for anything that spends money, sends a message or is hard to undo: the agent fills the form in, and the person presses the button.

The base styles show both moments. The form an agent is filling in gets a dashed ring (`:tool-form-active`), and the button it waits on gets the focus ring (`:tool-submit-active`). Restyle them like any other state:

```css
form:tool-form-active {
  outline-color: var(--color-accent-solid);
}
```

A form that answers on the page, without a navigation, hands its result to the agent in the `submit` handler:

```js
form.addEventListener('submit', (event) => {
  event.preventDefault()
  const results = search(new FormData(form)) // a promise
  if (event.agentInvoked) event.respondWith(results)
})
```

::callout{title="Elements that hold a value"}
The browser builds the parameters from native controls only. `<select-picker>` and `<form-field>` wrap a native control, so they are included. `<combo-box>` and `<sortable-list>` hold their own value, and Chrome leaves them out today: register a tool for those forms with `registerTool()`, below.
::

## Buttons are tools

`webui.dev/tools` does for every other control what the browser does for forms. An element with `data-tool-name` and `data-tool-description` becomes a tool that clicks it, so every command a button already invokes is one an agent can call:

```html
<button commandfor="cart" command="show-modal"
  data-tool-name="open-cart" data-tool-description="Open the shopping cart">Cart</button>

<button commandfor="gallery" command="--next"
  data-tool-name="next-photo" data-tool-description="Show the next photo in the gallery">Next</button>
```

Start it once in your entry module:

```js
import { init } from 'webui.dev/tools'

init()
```

- **The agent acts through the control**, so the person sees what happened, and the action follows the same path as a click.
- **Only what a person could use.** A control that is disabled (`disabled` or `aria-disabled="true"`), hidden, inert or behind a modal dialog isn't clicked. The agent gets an error it can read, and can try something else.
- **Names** are unique, up to 128 letters, digits, `_`, `-` and `.`. Start with a verb: `open-cart`, not `cart`. When several controls share a name, such as a toolbar button and a menu item, the first one in the document describes the tool and the first usable one is clicked.
- **The page can change.** Controls added, removed or renamed later are registered and unregistered as they come and go.

### Hints

`data-tool-hints` tells the agent what kind of action it is:

| Hint | Meaning |
| --- | --- |
| `readonly` | The action changes nothing: it opens, shows or reads |
| `consequential` | The action is hard to undo, so the agent should ask the person first |

```html
<button data-tool-name="empty-cart" data-tool-description="Remove every item from the cart"
  data-tool-hints="consequential">Empty cart</button>
```

Hints inform the agent; they enforce nothing. Keep the confirmation dialog a person would get.

## Tools with input

For an action that takes input or returns data, register a tool in script. `registerTool()` takes the same definition as `document.modelContext.registerTool()`, does nothing where the API is missing, and returns the function that unregisters the tool:

```js
import { registerTool } from 'webui.dev/tools'

const unregister = registerTool({
  name: 'find-order',
  description: 'Finds an order by its number and returns its status',
  inputSchema: {
    type: 'object',
    properties: { number: { type: 'string', description: 'The order number, such as A-1042' } },
    required: ['number'],
  },
  async execute({ number }, { signal }) {
    const response = await fetch(`/api/orders/${encodeURIComponent(number)}`, { signal })
    return response.ok ? response.json() : { error: `No order has the number ${number}.` }
  },
  annotations: { readOnlyHint: true },
})
```

- Describe every parameter. The description is all the agent knows about it.
- Return the result as JSON, and return an `{ error }` the agent can act on instead of throwing.
- Pass `signal` to anything that takes time, so a cancelled call stops.
- Register a tool while its screen is shown and unregister it when the screen goes away, so the agent only sees what it can use now.

## Nuxt

The [Nuxt module](/getting-started/nuxt) starts the module on the client with one option:

```ts [nuxt.config.ts]
export default defineNuxtConfig({
  modules: ['webui.dev/nuxt'],
  elements: { tools: true },
})
```

This site uses it: the search button and the color scheme button in the header are tools.

## Try it

In Chrome, turn on **Experimental Web Platform features** at `chrome://flags` and reload. The tools of the page are listed in the console:

```js
const tools = await document.modelContext.getTools()
console.table(tools.map(({ name, description }) => ({ name, description })))

await document.modelContext.executeTool(tools.find((tool) => tool.name === 'open-search'), {})
```

## Platform

::tiers{features="declarative-webmcp"}
::
