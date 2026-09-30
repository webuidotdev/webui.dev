import type { Ref } from 'vue'
import { assetBase, demoAssetError } from '#shared/demo'

/** How often a frame reloads itself before giving up (a file that is really missing). */
const maxReloads = 3
const pollInterval = 1000
const pollAttempts = 60

let waiting: Promise<boolean> | undefined

/** Resolves once the element build answers with JavaScript again, or false after a minute. */
function assetsBack() {
  waiting ??= (async () => {
    for (let attempt = 0; attempt < pollAttempts; attempt++) {
      try {
        const response = await fetch(`${assetBase}/cdn/autoloader.js`, { cache: 'no-store' })
        if (response.ok && /javascript/.test(response.headers.get('content-type') ?? '')) return true
      } catch {
        // The server is still down: try again.
      }
      await new Promise((resolve) => setTimeout(resolve, pollInterval))
    }
    return false
  })().finally(() => {
    waiting = undefined
  })
  return waiting
}

/**
 * Loads a demo frame again when its stylesheets or modules failed to load: the dev server
 * restarts after the manifest or the registry is rebuilt, and frames that loaded meanwhile would
 * otherwise keep plain, undefined elements until the page reloads. The frame reports failures
 * itself (demoRuntime); this waits until the files are served again, then calls `reload`.
 */
export function useDemoRecovery(frame: Readonly<Ref<HTMLIFrameElement | null | undefined>>, reload: () => void) {
  let reloads = 0
  let pending = false

  async function onMessage(event: MessageEvent) {
    const view = frame.value?.contentWindow
    if (!view || event.source !== view) return
    if ((event.data as { type?: unknown } | null)?.type !== demoAssetError) return
    if (pending || reloads >= maxReloads) return
    pending = true
    const back = await assetsBack()
    pending = false
    if (!back || !frame.value) return
    reloads++
    reload()
  }

  onMounted(() => addEventListener('message', onMessage))
  onBeforeUnmount(() => removeEventListener('message', onMessage))
}
