import { ViewStack } from './schema'

export { ViewStack }
export type { ViewChangeDetail, ViewDirection, ViewStackHistory } from './schema'
export default ViewStack

declare global {
  interface HTMLElementTagNameMap {
    'view-stack': InstanceType<typeof ViewStack>
  }
}
