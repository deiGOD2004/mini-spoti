import type { MiniApi } from '../shared/types'

declare global {
  interface Window {
    mini: MiniApi
  }
}
