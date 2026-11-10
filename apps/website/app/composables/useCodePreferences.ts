// The global code block preferences: the package manager (shared with every ::tabs{sync="package-manager"})
// and whether lines are numbered. Both are attributes on <html>, restored before paint by the
// head script, so the page holds every variant and CSS shows the chosen one without a flash.
import { isPackageManager, type PackageManagerName } from '#shared/package-managers'

function store(key: string, value: string | null) {
  try {
    if (value) localStorage.setItem(key, value)
    else localStorage.removeItem(key)
  } catch {
    // Storage can be blocked; the choice lasts for this page.
  }
}

export function useCodePreferences() {
  // The same state and storage key as the synced package-manager tabs.
  const synced = useState<string | undefined>('tabs:package-manager', () => undefined)
  const manager = computed<PackageManagerName>(() => (isPackageManager(synced.value) ? synced.value : 'npm'))
  const numbered = useState('code-lines', () => false)

  onMounted(() => {
    const root = document.documentElement
    if (!synced.value && isPackageManager(root.dataset.pm)) synced.value = root.dataset.pm
    numbered.value = root.hasAttribute('data-code-lines')
  })
  // A synced tab set may change it too.
  watch(manager, (value) => {
    if (import.meta.client) document.documentElement.dataset.pm = value
  })

  function setManager(value: PackageManagerName) {
    synced.value = value
    store('tabs:package-manager', value)
  }

  function setNumbered(on: boolean) {
    numbered.value = on
    document.documentElement.toggleAttribute('data-code-lines', on)
    store('code-lines', on ? 'on' : null)
  }

  return { manager, numbered, setManager, setNumbered }
}
