import { ScrollArea } from './schema'

export { ScrollArea }
export default ScrollArea

declare global {
  interface HTMLElementTagNameMap {
    'scroll-area': InstanceType<typeof ScrollArea>
  }
}
