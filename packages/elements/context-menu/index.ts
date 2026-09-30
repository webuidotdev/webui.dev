import { ContextMenu } from './schema'

export { ContextMenu }
export default ContextMenu

declare global {
  interface HTMLElementTagNameMap {
    'context-menu': ContextMenu
  }
}
