/** True after the component mounts: for output that depends on the browser (never during hydration). */
export function useMounted() {
  const mounted = ref(false)
  onMounted(() => (mounted.value = true))
  return mounted
}
