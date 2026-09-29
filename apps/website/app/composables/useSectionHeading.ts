/**
 * The id of the heading that opens the section an element sits in: the nearest h2 to h4 before it,
 * looking through its ancestors up to the page content. Scroll regions take it as their name, so
 * two tables on one page get different names.
 */
export function useSectionHeading(target: Readonly<Ref<HTMLElement | null | undefined>>) {
  const id = ref<string>()
  onMounted(() => {
    for (let element = target.value; element && !element.classList.contains('prose'); element = element.parentElement) {
      for (let sibling = element.previousElementSibling; sibling; sibling = sibling.previousElementSibling) {
        if (/^H[2-4]$/.test(sibling.tagName) && sibling.id) {
          id.value = sibling.id
          return
        }
      }
    }
  })
  return id
}
