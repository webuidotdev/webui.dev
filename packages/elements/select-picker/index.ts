import { SelectPicker } from './schema'

export { SelectPicker }
export default SelectPicker

declare global {
  interface HTMLElementTagNameMap {
    'select-picker': InstanceType<typeof SelectPicker>
  }
}
