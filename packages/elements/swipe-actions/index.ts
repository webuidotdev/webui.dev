import { SwipeActions } from './schema'

export { SwipeActions }
export type { SwipeSide } from './schema'
export default SwipeActions

declare global {
  interface HTMLElementTagNameMap {
    'swipe-actions': InstanceType<typeof SwipeActions>
  }
}
