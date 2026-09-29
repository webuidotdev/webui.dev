// ?ids=popover,anchor-positioning → Baseline status, our tier and fallback notes (for ::tiers).
export default defineEventHandler(async (event) => {
  const { ids } = getQuery(event)
  const list = [...new Set(String(ids ?? '').split(',').map((id) => id.trim()).filter((id) => /^[a-z\d-]+$/.test(id)))].slice(0, 60)
  return describeFeatures(list)
})
