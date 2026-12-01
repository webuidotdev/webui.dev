// Editorial notes per web-features id: the part of a feature's tier that Baseline data can't
// say. Which limited features are "soon" (used over a fallback), which are enhancements, which we
// avoid, and what happens where each is missing. tooling/scripts/features.mjs writes them into
// tooling/generated/features.json; the website shows them on every page that lists the feature.
// This file replaces the Notion platform radar.

/** Our editorial tiers for limited features (Baseline tiers come from web-features). */
export type EditorialTier = 'soon' | 'enhancement' | 'avoid'

export interface PlatformNote {
  /** Our tier for a limited feature: `soon` (the default) or `enhancement`; or `avoid`. */
  tier?: EditorialTier
  /** What happens where the feature is missing. */
  note?: string
}

/**
 * Editorial notes per web-features id. Keep them short and name the fallback. They show on
 * every page that lists the feature, so they stay generic: what one element does goes in
 * `contextNotes`.
 */
export const platformNotes: Record<string, PlatformNote> = {
  // Polyfilled or backfilled
  'invoker-commands': { note: 'Older browsers get it from webui.dev/polyfills, loaded only when missing.' },
  'interest-invokers': { note: 'webui.dev/polyfills loads the interestfor polyfill where it is missing.' },
  'dialog-closedby': { note: 'webui.dev/polyfills adds light dismiss where closedby is missing.' },
  closewatcher: { note: 'A small shim handles Escape where CloseWatcher is missing.' },
  focusgroup: { note: 'webui.dev/polyfills adds our focusgroup polyfill where the attribute is missing.' },
  'popover-hint': { note: 'Hint popovers behave as popover="manual" where "hint" is unknown.' },

  // Soon: used on top of a fallback
  'anchor-positioning': {
    note: 'Where it is missing, anchored overlays switch to a centered or sheet presentation. No 40 kB polyfill.',
  },
  'customizable-select': {
    note: 'Browsers without it show a classic select, with the text of each option.',
  },
  'scroll-driven-animations': {
    note: 'Where animation timelines are missing, effects that follow scrolling are scrubbed from script or left out; nothing depends on them.',
  },
  'container-scroll-state-queries': { note: 'scroll-area exposes the same states with IntersectionObserver sentinels.' },
  'scroll-snap-events': { note: 'Snap tracking falls back to IntersectionObserver and scrollend.' },
  'view-transitions-element-scoped': { note: 'Falls back to a document-scoped transition, then to an instant update.' },
  'meta-text-scale': { note: 'Where it is missing, people scale text with browser zoom instead of the system setting.' },
  'hidden-until-found': { note: 'Browsers without it keep collapsed content out of find-in-page until it is opened.' },
  'move-before': { note: 'Without it, a moved element reconnects and re-derives its state.' },
  'document-picture-in-picture': { note: 'mini-player falls back to an in-page floating card you can drag.' },
  'grid-lanes': { note: 'Elsewhere the lanes layout uses CSS columns.' },
  masonry: { note: 'Elsewhere the lanes layout uses CSS columns.' },
  'scroll-buttons': { note: 'Carousels fall back to buttons that send --prev and --next commands.' },
  'scroll-markers': { note: 'Carousels fall back to marker buttons that send --go commands.' },
  referencetarget: { note: 'Tracked in the Soon lab; elements keep their content in light DOM meanwhile.' },
  if: { note: 'Tracked in the Soon lab; shipped CSS does not use it.' },
  function: { note: 'Tracked in the Soon lab; shipped CSS does not use it.' },
  interactivity: { note: 'Tracked in the Soon lab; shipped code uses inert.' },

  // Enhancements: platform bonuses
  'interpolate-size': { tier: 'enhancement', note: 'Chromium animates details to their open height; other browsers open them instantly.' },
  'calc-size': { tier: 'enhancement', note: 'Chromium animates to auto sizes; other browsers change size instantly.' },
  'text-box': { tier: 'enhancement', note: 'Trims the space above caps and below the baseline in buttons and badges; elsewhere line height centers the label.' },
  'text-wrap-pretty': { tier: 'enhancement', note: 'Avoids single-word last lines where supported; elsewhere text wraps normally.' },
  'hanging-punctuation': { tier: 'enhancement', note: 'Safari hangs quotes and bullets outside the text; other browsers ignore it.' },
  'prefers-reduced-transparency': { tier: 'enhancement', note: 'Elsewhere materials stay translucent; their contrast is measured over busy content.' },
  overlay: { tier: 'enhancement', note: 'Chromium keeps a closing overlay on top during its exit transition; other browsers close it instantly.' },
  'speculation-rules': { tier: 'enhancement', note: 'Chromium prerenders likely next pages; other browsers load them normally.' },
  'cross-document-view-transitions': { tier: 'enhancement', note: 'Where it is missing, pages load without a transition.' },
  'text-size-adjust': { tier: 'enhancement', note: 'Stops text inflation in landscape on iOS; Safari and Firefox for Android read the prefixed forms.' },
  'corner-shape': { tier: 'enhancement', note: 'Squircle corners where supported; round corners elsewhere.' },
  'anchor-positioning-animations': { tier: 'enhancement', note: 'Where anchored positions can not transition, the selection moves without sliding.' },
  'accent-color': { tier: 'enhancement', note: 'Native controls keep the system accent where it is unsupported.' },
  'meta-theme-color': { tier: 'enhancement', note: 'Chromium tints its toolbar; Safari samples the page background instead.' },
  manifest: { tier: 'enhancement', note: 'Installs the site as an app where supported; elsewhere it is a regular site.' },
  'declarative-webmcp': { tier: 'enhancement', note: 'Forms become tools for AI agents where supported; elsewhere the attributes are ignored and the form works as usual.' },

  // Newly available, with a note on older engines
  'contrast-color': { note: 'Each theme also sets a static text color for browsers without contrast-color().' },
  'field-sizing': { note: 'Where it is missing, text areas keep a fixed height and resize by hand.' },
  'starting-style': { note: 'Where it is missing, overlays appear without an entry transition.' },
  'view-transitions': { note: 'Where it is missing, the update happens instantly.' },
  'details-content': { note: 'Where it is missing, details open without animating their content.' },
}
