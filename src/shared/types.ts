export type Mode = 'compact' | 'expanded'

export interface Size {
  w: number
  h: number
}

export interface Settings {
  mode: Mode
  x?: number
  y?: number
  sizes: Record<Mode, Size>
  /** 60–100 */
  opacity: number
  alwaysOnTop: boolean
  mediaShortcuts: boolean
}

export interface AuthStatus {
  loggedIn: boolean
  hasClientId: boolean
  redirectUri: string
}

export type HttpMethod = 'GET' | 'PUT' | 'POST'

export interface ApiResult<T = unknown> {
  status: number
  data?: T
  error?: string
  reason?: string
}

export interface MiniApi {
  auth: {
    status(): Promise<AuthStatus>
    login(): Promise<{ ok: boolean; error?: string }>
    logout(): Promise<void>
    setClientId(clientId: string): Promise<{ ok: boolean; error?: string }>
    onChange(cb: (status: AuthStatus) => void): () => void
  }
  spotify: {
    request<T = unknown>(method: HttpMethod, path: string, body?: unknown): Promise<ApiResult<T>>
    onPlayerChanged(cb: () => void): () => void
  }
  settings: {
    get(): Promise<Settings>
    onChange(cb: (settings: Settings) => void): () => void
  }
  win: {
    setMode(mode: Mode): Promise<void>
    setOpacity(value: number): Promise<void>
    setAlwaysOnTop(value: boolean): Promise<void>
    hide(): Promise<void>
    quit(): Promise<void>
  }
}
