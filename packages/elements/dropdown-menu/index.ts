import { DropdownMenu } from './schema'

export { DropdownMenu }
export default DropdownMenu

declare global {
  interface HTMLElementTagNameMap {
    'dropdown-menu': DropdownMenu
  }
}
