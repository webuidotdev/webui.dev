import { TabGroup } from './schema'

export { TabGroup }
export default TabGroup

declare global {
  interface HTMLElementTagNameMap {
    'tab-group': InstanceType<typeof TabGroup>
  }
}
