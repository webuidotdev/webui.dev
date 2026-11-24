/** Whether an element's content overflows it in either axis: a scrollable region must be focusable. */
export function useOverflow(target: Readonly<Ref<HTMLElement | null | undefined>>) {
  const overflowing = ref(false)
  let observer: ResizeObserver | undefined
  onMounted(() => {
    const element = target.value
    if (!element) return
    const measure = () => (overflowing.value = element.scrollWidth > element.clientWidth + 1 || element.scrollHeight > element.clientHeight + 1)
    measure()
    observer = new ResizeObserver(measure)
    observer.observe(element)
  })
  onBeforeUnmount(() => observer?.disconnect())
  return overflowing
}
