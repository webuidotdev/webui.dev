import { HintPopover } from './schema'

export { HintPopover }
export default HintPopover

declare global {
  interface HTMLElementTagNameMap {
    'hint-popover': HintPopover
  }
}
