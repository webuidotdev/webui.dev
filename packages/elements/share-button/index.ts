import { ShareButton } from './schema'

export { ShareButton }
export default ShareButton

declare global {
  interface HTMLElementTagNameMap {
    'share-button': InstanceType<typeof ShareButton>
  }
}
