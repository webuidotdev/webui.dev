// Tests read announcements from the live regions. Chromium and Firefox speak through
// Element.ariaNotify(), which leaves nothing in the DOM to read, so this setup takes it away and
// every engine announces through the regions. The ariaNotify path has its own test, with a stub
// (packages/core/test/controllers/overlay/live-region.test.ts).
const prototype = Element.prototype as Element & { ariaNotify?: unknown }
if ('ariaNotify' in prototype) {
  ;(globalThis as { nativeAriaNotify?: unknown }).nativeAriaNotify = prototype.ariaNotify
  delete prototype.ariaNotify
}
