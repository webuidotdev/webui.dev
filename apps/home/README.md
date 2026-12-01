# webui.dev teaser

The page served at webui.dev until the website (`apps/website`) launches. One screen: on the
left, the library in one line, the app's own markup (it lights up with the layout in use and with
what the app does: an open dialog, a tucked tab bar), the install command behind construction
tape, and the numbers (weight, tests, engines); on the right, the live app in a window the visitor
resizes by hand, from desktop through tablet to phone.

`public/` is the built, static site, deployed to Vercel as it is (no build step):

- `index.html` the page
- `screens/` the app in the window (`app.html` uses the registry's app-shell pattern; `frame.js`
  talks to the page)
- `webui/` a copy of `packages/ui/dist/cdn` and `dist/css/index.min.css` (as `index.css`), with
  the context-menu chunk patched for the minifier bug noted in the chunk's build

Rebuild it from the page sources and copy the output here, then redeploy.
