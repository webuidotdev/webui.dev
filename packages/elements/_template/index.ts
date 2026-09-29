import { ExampleElement } from './schema'

export { ExampleElement }
export default ExampleElement

declare global {
  interface HTMLElementTagNameMap {
    'example-element': InstanceType<typeof ExampleElement>
  }
}
