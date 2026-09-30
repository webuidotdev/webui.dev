import { PopOver } from './schema'

export { PopOver }
export default PopOver

declare global {
  interface HTMLElementTagNameMap {
    'pop-over': PopOver
  }
}
