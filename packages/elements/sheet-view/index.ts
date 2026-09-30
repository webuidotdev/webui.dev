import { SheetView } from './schema'

export { SheetView }
export type { DetentChangeDetail, SheetSide } from './schema'
export default SheetView

declare global {
  interface HTMLElementTagNameMap {
    'sheet-view': InstanceType<typeof SheetView>
  }
}
