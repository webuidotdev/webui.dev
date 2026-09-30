import { ScrollScene } from './schema'

export { ScrollScene }
export default ScrollScene

declare global {
  interface HTMLElementTagNameMap {
    'scroll-scene': InstanceType<typeof ScrollScene>
  }
}
