import { ToastRegion } from './schema'

export { ToastRegion }
export type {
  ToastAction,
  ToastCloseDetail,
  ToastCloseReason,
  ToastOptions,
  ToastOutcome,
  ToastPosition,
  ToastShowDetail,
  ToastType,
} from './schema'
export default ToastRegion

declare global {
  interface HTMLElementTagNameMap {
    'toast-region': ToastRegion
  }
}
