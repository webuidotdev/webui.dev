# webui.dev teaser

The page served at webui.dev until the website (`apps/website`) launches. First screen: one live
app in a window the visitor resizes by hand, from desktop through tablet to phone, next to the
app's own markup, which lights up with the layout in use and with what the app does (an open
dialog, a tucked tab bar). Below it: the idea, what the library holds, and how it will install.

`public/` is the built, static site, deployed to Vercel as it is (no build step):

- `index.html` the page
- `screens/` the app in the window (`app.html` uses the registry's app-shell pattern; `frame.js`
  talks to the page)
- `webui/` a copy of `packages/ui/dist/cdn` and `dist/css/index.min.css` (as `index.css`), with
  the context-menu chunk patched for the minifier bug noted in the chunk's build

Rebuild it from the page sources and copy the output here, then redeploy.
