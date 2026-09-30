import { FormField } from './schema'

export { FormField }
export default FormField

declare global {
  interface HTMLElementTagNameMap {
    'form-field': InstanceType<typeof FormField>
  }
}
