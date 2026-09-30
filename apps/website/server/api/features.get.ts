// ?ids=popover,anchor-positioning[&context=sheet-view] → Baseline status, our tier and fallback
// notes (for ::tiers). `context` is the element tag or pattern id whose page lists the features.
export default defineEventHandler(async (event) => {
  const { ids, context } = getQuery(event)
  const list = [...new Set(String(ids ?? '').split(',').map((id) => id.trim()).filter((id) => /^[a-z\d-]+$/.test(id)))].slice(0, 60)
  const page = typeof context === 'string' && /^[a-z\d-]+$/.test(context) ? context : undefined
  return describeFeatures(list, page)
})
