import { ScrollCarousel } from './schema'

export { ScrollCarousel }
export default ScrollCarousel

declare global {
  interface HTMLElementTagNameMap {
    'scroll-carousel': InstanceType<typeof ScrollCarousel>
  }
}
