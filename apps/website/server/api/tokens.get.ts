// The token catalog (packages/tokens/dist/tokens.meta.json) for the design system pages.
interface TokenMeta {
  $description?: string
  themes?: Record<string, string>
  variants?: Record<string, string>
  tokens?: Record<string, unknown>[]
}

export default defineEventHandler(async () => {
  const meta = await readCachedJsonAsset<TokenMeta>('tokens', 'tokens.meta.json')
  if (!meta) return { available: false, themes: {}, variants: {}, tokens: [] }
  return {
    available: true,
    themes: meta.themes ?? {},
    variants: meta.variants ?? {},
    // Only what the pages show.
    tokens: (meta.tokens ?? []).map(({ path: _path, documentationOnly: _documentationOnly, ...token }) => token),
  }
})
