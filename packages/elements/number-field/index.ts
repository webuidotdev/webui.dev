import { NumberField } from './schema'

export { NumberField }
export default NumberField

declare global {
  interface HTMLElementTagNameMap {
    'number-field': InstanceType<typeof NumberField>
  }
}
