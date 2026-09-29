import { formatShortcut, isApplePlatform } from '@ui/core/hotkeys'

/**
 * The search shortcut, spelled for the platform once mounted: `aria-keyshortcuts` names the keys
 * screen readers announce (⌘K on Apple platforms, Ctrl+K elsewhere, and /), and `label` is what
 * the button shows. webui.dev/hotkeys activates the button on either.
 */
export function useSearchShortcut() {
  const keys = ref('Meta+K /')
  const label = ref('')
  onMounted(() => {
    const apple = isApplePlatform()
    keys.value = apple ? 'Meta+K /' : 'Control+K /'
    label.value = formatShortcut('Meta+K', { apple })
  })
  return { keys, label }
}
