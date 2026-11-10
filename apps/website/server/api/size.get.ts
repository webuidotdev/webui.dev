// Bundle sizes per element (tooling/generated/size.json, written by `pnpm size`), for /bundle.
export default defineEventHandler(async () => {
  const data = await readCachedJsonAsset<{ elements: unknown[] }>('generated', 'size.json')
  return data ?? { elements: [] }
})
