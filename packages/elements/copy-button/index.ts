import { CopyButton } from './schema'

export { CopyButton }
export default CopyButton

declare global {
  interface HTMLElementTagNameMap {
    'copy-button': InstanceType<typeof CopyButton>
  }
}
