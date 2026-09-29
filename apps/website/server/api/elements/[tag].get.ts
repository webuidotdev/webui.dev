// One element's declaration from the Custom Elements Manifest, for ::api, ::anatomy and ::tiers.
export default defineEventHandler(async (event) => {
  const tag = getRouterParam(event, 'tag')
  const declarations = await elementDeclarations()
  if (!declarations) return { manifest: false, declaration: null }
  return { manifest: true, declaration: declarations.find((declaration) => declaration.tagName === tag) ?? null }
})
