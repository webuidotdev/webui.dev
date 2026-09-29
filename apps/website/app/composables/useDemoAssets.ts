import { assetBase } from '#shared/demo'

interface DemoAssets {
  /** The design system stylesheet at /ui/css; undefined until checked (and always in production). */
  css?: boolean
  /** The CDN element build at /ui/cdn. */
  elements?: boolean
}

let checked: Promise<DemoAssets> | undefined

/**
 * In development, whether the demo assets exist, so demos can say which build to run instead of
 * rendering unstyled. Production builds always include them.
 */
export function useDemoAssets() {
  const assets = reactive<DemoAssets>({})
  if (import.meta.dev && import.meta.client) {
    onMounted(async () => {
      // A plain GET: the frames load the same files right after, from the cache.
      const exists = (path: string) =>
        fetch(`${assetBase}${path}`)
          .then((response) => response.ok)
          .catch(() => false)
      checked ??= Promise.all([exists('/css/index.css'), exists('/cdn/autoloader.js')]).then(([css, elements]) => ({ css, elements }))
      Object.assign(assets, await checked)
    })
  }
  return assets
}
