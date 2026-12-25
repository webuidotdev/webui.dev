---
title: Your own element
summary: HTMLElement with typed attributes, commands and listeners that clean up after themselves. The library's own elements are built on it.
for: A part with its own insides
is: extends UIElement
platform: HTMLElement, ElementInternals, AbortSignal, custom states
---

```html demo
<like-button count="3"><button>♥ 3</button></like-button>

<script type="module">
  import { UIElement } from 'webui.dev'

  class LikeButton extends UIElement {
    static props = { count: Number }

    connectedCallback() {
      super.connectedCallback()
      const button = this.querySelector('button')
      this.on(button, 'click', () => this.count++)
      this.effect(() => {
        button.textContent = `♥ ${this.count}`
        this.state('liked', this.count > 3)
      })
    }
  }
  LikeButton.define('like-button')
</script>
```

Native callbacks keep their names. There is no template language and no second component model.

| Member                       | What it is                                                                                      |
| ---------------------------- | ----------------------------------------------------------------------------------------------- |
| `static props`               | Properties kept in attributes: `Number`, `String`, `Boolean`, or `{ type, attribute, default }` |
| `static styles`              | CSS of a shadow root. Without it there is none                                                  |
| `define(tag)`                | Registers it. Safe on a server                                                                  |
| `on(target, type, listener)` | `addEventListener` until the element leaves                                                     |
| `effect(fn)`                 | Runs now, and after a prop or a signal it read changes                                          |
| `command('--name', run)`     | Answers a button                                                                                |
| `state(name, on)`            | `:state(name)` in CSS                                                                           |
| `emit(type, detail)`         | An event that bubbles                                                                           |
| `internals`, `signal`        | `ElementInternals`, and an `AbortSignal` for the element's stay in the page                     |

A form control is the same class with the platform's own `static formAssociated = true`.

A behavior for any element is an [attribute](/build/attribute), and `effect` reads [signals](/build/signal).
