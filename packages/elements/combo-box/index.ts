import { ComboBox } from './schema'

export { ComboBox }
export default ComboBox

declare global {
  interface HTMLElementTagNameMap {
    'combo-box': InstanceType<typeof ComboBox>
  }
}
