// The registry (shadcn schema): /r/index.json, /r/<item>.json and /r/schema/*.json, from
// registry/dist/r (node registry/scripts/build.mjs). Used by `npx webui.dev add`.
export default defineEventHandler(async (event) => {
  const path = getRouterParam(event, 'path') ?? ''
  if (!/^[a-z\d-]+(\/[a-z\d-]+)*\.json$/.test(path)) {
    throw createError({ statusCode: 404, message: 'Registry items are JSON files: /r/index.json or /r/<name>.json.' })
  }
  const item = await readJsonAsset<unknown>('registry', path)
  if (item === undefined) {
    throw createError({
      statusCode: 404,
      message: path === 'index.json' ? 'The registry is not built yet.' : `There is no registry item at /r/${path}.`,
    })
  }
  setResponseHeader(event, 'content-type', 'application/json; charset=utf-8')
  setResponseHeader(event, 'cache-control', 'public, max-age=300')
  return item
})
