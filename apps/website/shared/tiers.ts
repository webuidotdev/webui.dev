// Support tiers: how webui.dev adopts a platform feature. Baseline status comes from
// web-features at build time; the editorial part (which limited features are "soon" and which
// are platform bonuses, and what each falls back to) lives in `platformNotes`. A note there is
// true on every page; `contextNotes` says what one element or pattern does instead, and
// `featureGroups` folds closely related features into one row.

export type Tier = 'widely' | 'newly' | 'polyfill' | 'soon' | 'enhancement' | 'avoid'

/** Baseline as web-features reports it, plus "polyfill" for limited features we backfill. */
export type BaselineTier = 'widely' | 'newly' | 'polyfill' | 'limited'

export interface TierInfo {
  emoji: string
  label: string
  description: string
}

export const tiers: Record<Tier, TierInfo> = {
  widely: {
    emoji: '✅',
    label: 'Widely available',
    description: 'Baseline widely available. Works in the browsers people use, with no fallback.',
  },
  newly: {
    emoji: '🆕',
    label: 'Newly available',
    description: 'Baseline newly available. Works in the latest version of every major browser, and is used natively.',
  },
  polyfill: {
    emoji: '🧩',
    label: 'Polyfilled',
    description: 'Limited availability, filled in by webui.dev/polyfills only in browsers that lack it.',
  },
  soon: {
    emoji: '🔮',
    label: 'Soon',
    description: 'Limited availability and on its way. Used on top of a fallback that works everywhere.',
  },
  enhancement: {
    emoji: '🌱',
    label: 'Enhancement',
    description: 'Limited to some platforms. A bonus where it exists; nothing depends on it.',
  },
  avoid: {
    emoji: '⛔',
    label: 'Avoid',
    description: 'Not used: discouraged by the platform, or too unstable to rely on.',
  },
}

export const tierOrder: Tier[] = ['widely', 'newly', 'polyfill', 'soon', 'enhancement', 'avoid']

export interface PlatformNote {
  /** Our tier for a limited feature: `soon` (the default) or `enhancement`; or `avoid`. */
  tier?: Tier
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
  focusgroup: { note: 'Roving focus stays in script until the attribute ships everywhere.' },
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

const anchorInPage = 'Where it is missing, the list opens in the page, right below the field.'
const sheetScrub = 'Firefox: sheet-view scrubs the scrim from script, so it still follows the drag.'
const sceneScrub = 'Firefox: scroll-scene sets the animation time from the scroll position, so the effect still follows scrolling.'
const tabIndicator = 'Where it is missing, the indicator doesn’t slide: the selected tab draws it.'

/**
 * Notes for one element (by tag) or pattern (by id), over the generic ones: what that page
 * does where the feature is missing.
 */
export const contextNotes: Record<string, Record<string, string>> = {
  // Elements
  'combo-box': { 'anchor-positioning': anchorInPage },
  'hint-popover': { 'anchor-positioning': 'Where it is missing, the element places the hint above or below its trigger each time it opens.' },
  'pop-over': {
    'scroll-driven-animations': 'In the sheet presentation, the dimming follows the drag where scroll timelines exist; elsewhere it fades in and out with the sheet.',
  },
  'scroll-area': {
    'scroll-driven-animations': 'Firefox: the edge fades crossfade on the element’s states, and animations that repeat their timeline in --animation-timeline are scrubbed from the scroll position.',
  },
  'scroll-carousel': {
    'scroll-driven-animations': 'Firefox: the element scrubs slide effects from the scroll position, loading Motion only when a slide has an animation.',
  },
  'scroll-scene': {
    'scroll-driven-animations': 'Firefox: the element scrubs your keyframes from the scroll position with Motion scroll(); [data-reveal] effects are left out.',
  },
  'select-picker': {
    'customizable-select': 'Firefox gets select-picker’s own picker: the same markup, and a listbox that matches the native one.',
  },
  'sheet-view': {
    'scroll-driven-animations': 'Firefox: the element scrubs the skin’s --sheet animations from script, so the scrim and a covered sheet still follow the drag.',
  },
  'swipe-actions': {
    'scroll-driven-animations': 'Firefox: the action labels sit still, and animations bound to --swipe are scrubbed from the row’s scroll.',
    'overscroll-behavior': 'A row always overflows, so overscroll-behavior-x: contain keeps a swipe from scrolling the page or going back in every engine: Chrome 63, Firefox 59 and Safari 16.',
  },
  'tab-group': { 'anchor-positioning': tabIndicator },

  // Patterns
  'async-search': { 'anchor-positioning': anchorInPage },
  autocomplete: { 'anchor-positioning': anchorInPage },
  'searchable-select': { 'anchor-positioning': anchorInPage },
  tooltip: { 'anchor-positioning': 'Where it is missing, each hint is placed above or below its trigger when it opens.' },
  tabs: { 'anchor-positioning': tabIndicator },
  'segmented-control': { 'anchor-positioning': 'Where it is missing, the checked segment carries the surface itself, without sliding.' },
  'paged-tabs': { 'anchor-positioning': tabIndicator },
  'rich-select': { 'customizable-select': 'Firefox gets select-picker’s own picker, with the same flags and descriptions.' },
  'action-sheet': {
    'scroll-driven-animations': 'On phones the dimming follows the drag where scroll timelines exist; elsewhere it fades in and out with the sheet.',
  },
  drawer: { 'scroll-driven-animations': sheetScrub },
  'floating-sheet': { 'scroll-driven-animations': sheetScrub },
  'page-sheet': { 'scroll-driven-animations': sheetScrub },
  sheet: { 'scroll-driven-animations': sheetScrub },
  'sheet-stack': {
    'scroll-driven-animations': 'Firefox: the page behind moves with the sheet’s own curve instead of following the drag.',
  },
  'sticky-header': {
    'scroll-driven-animations': 'Firefox: the titles crossfade once content scrolls under the bar, instead of following the scroll position.',
  },
  'swipe-list': {
    'scroll-driven-animations': 'Firefox: the action labels sit still while you swipe.',
    'overscroll-behavior': 'A row always overflows, so a swipe never scrolls the page or goes back, in every engine.',
  },
  'parallax-hero': { 'scroll-driven-animations': sceneScrub },
  'reading-progress': { 'scroll-driven-animations': sceneScrub },
  'scroll-reveal': { 'scroll-driven-animations': sceneScrub },
}

/** The note for a feature on one element's or pattern's page, else the generic one. */
export function noteFor(id: string, context?: string) {
  return (context ? contextNotes[context]?.[id] : undefined) ?? platformNotes[id]?.note
}

/**
 * Features shown as one row: the lead, with the others listed inside it. Anchor positioning is
 * one idea in the docs, split into several web-features entries.
 */
export const featureGroups = [
  {
    lead: 'anchor-positioning',
    members: ['anchor-positioning-animations', 'anchor-positioning-transforms', 'container-anchor-position-queries', 'anchor-positioning-position-visibility-plurals'],
  },
]

export interface FeatureRow {
  id: string
  /** Features of the same group, shown inside this row. */
  related: string[]
}

/**
 * Rows for a list of feature ids, in their order: two or more ids of one group become a single
 * row at the first one's place, led by the group's lead when it is listed.
 */
export function groupFeatureIds(ids: string[]): FeatureRow[] {
  const rows: FeatureRow[] = []
  const placed = new Set<string>()
  for (const id of ids) {
    if (placed.has(id)) continue
    const group = featureGroups.find((entry) => entry.lead === id || entry.members.includes(id))
    const present = group ? ids.filter((other) => other === group.lead || group.members.includes(other)) : [id]
    const lead = group && present.includes(group.lead) ? group.lead : id
    for (const other of present) placed.add(other)
    rows.push({ id: lead, related: [...new Set(present)].filter((other) => other !== lead) })
  }
  return rows
}

/** Our tier for a feature, from its Baseline tier and the editorial notes. */
export function tierOf(id: string, baseline: BaselineTier | undefined, discouraged = false): Tier {
  const override = platformNotes[id]?.tier
  if (override === 'avoid' || discouraged) return 'avoid'
  if (baseline === 'limited' || baseline === undefined) return override ?? 'soon'
  return baseline
}

/** Browsers shown in support tables, in order. */
export const browsers = [
  { id: 'chrome', name: 'Chrome' },
  { id: 'edge', name: 'Edge' },
  { id: 'firefox', name: 'Firefox' },
  { id: 'safari', name: 'Safari' },
  { id: 'safari_ios', name: 'Safari on iOS' },
] as const
