import { MiniPlayer } from './schema'

export { MiniPlayer }
export type { CornerChangeDetail, MiniPlayerCorner, MiniPlayerMode, PopChangeDetail, PopInOptions, PopOutOptions } from './schema'
export default MiniPlayer

declare global {
  interface HTMLElementTagNameMap {
    'mini-player': MiniPlayer
  }
}
