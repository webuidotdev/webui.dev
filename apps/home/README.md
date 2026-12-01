# webui.dev teaser

The one-screen page served at webui.dev until the website (`apps/website`) launches: one live
app document shown on a desktop, a tablet and a phone, three looks made from the design system's
brand inputs, the markup behind it and measured sizes.

`public/` is the built, static site, deployed to Vercel as it is (no build step):

- `index.html` the page
- `screens/` the app shown in the three frames (`app.html` uses the registry's app-shell pattern)
- `webui/` a copy of `packages/ui/dist/cdn` and `dist/css/index.min.css` (as `index.css`), with
  the context-menu chunk patched for the minifier bug noted in the chunk's build

Rebuild it from the page sources and copy the output here, then redeploy.
