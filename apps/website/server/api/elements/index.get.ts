// Every element in the manifest: tag, description, status and platform features.
export default defineEventHandler(async () => {
  const declarations = await elementDeclarations()
  return {
    manifest: Boolean(declarations),
    elements: (declarations ?? []).map((declaration) => ({
      tag: declaration.tagName,
      name: declaration.name,
      description: declaration.description ?? '',
      status: declaration.status ?? 'experimental',
      platform: declaration.platform ?? [],
    })),
  }
})
