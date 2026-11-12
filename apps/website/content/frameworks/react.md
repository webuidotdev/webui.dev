---
title: React and Next.js
description: React 19 sets properties on custom elements and listens to their events. No wrappers.
order: 3
---

## React

```js [src/main.jsx]
import 'webui.dev/css'
import 'webui.dev/polyfills'
import 'webui.dev/autoloader'
```

React 19 assigns props as properties when the element has them, and attaches lowercase `on…` props as event listeners:

```jsx [Share.jsx]
export function Share({ onDetent }) {
  return (
    <dialog id="share" closedby="any" aria-labelledby="share-title">
      <sheet-view detents="medium large" ondetentchange={(event) => onDetent(event.detail.detent)}>
        <article>
          <h2 id="share-title">Share</h2>
        </article>
      </sheet-view>
    </dialog>
  )
}
```

- Open the dialog with an invoker, `<button commandfor="share" command="show-modal">`, or with `ref.current.showModal()`.
- For types, add `/// <reference types="webui.dev/jsx" />` to a declaration file.

## Next.js

Server components render elements as plain HTML. Load the CSS in the root layout and the elements in one client component:

```tsx [app/layout.tsx]
import 'webui.dev/css'
import { Elements } from './elements'

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        <Elements />
      </body>
    </html>
  )
}
```

```tsx [app/elements.tsx]
'use client'
import { useEffect } from 'react'

export function Elements() {
  useEffect(() => {
    import('webui.dev/polyfills')
    import('webui.dev/autoloader')
  }, [])
  return null
}
```

The import runs after hydration, so elements never change markup React is still claiming. Event props work only in client components; server components pass attributes.
