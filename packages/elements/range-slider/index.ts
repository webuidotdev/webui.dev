import { RangeSlider } from './schema'

export { RangeSlider }
export default RangeSlider

declare global {
  interface HTMLElementTagNameMap {
    'range-slider': InstanceType<typeof RangeSlider>
  }
}
