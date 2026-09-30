import { SortableList } from './schema'

export { SortableList }
export default SortableList

declare global {
  interface HTMLElementTagNameMap {
    'sortable-list': InstanceType<typeof SortableList>
  }
}
