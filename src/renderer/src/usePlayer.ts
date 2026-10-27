import { useCallback, useEffect, useRef, useState } from 'react'
import { BLOCKED_TYPES, friendlyError, play, request, type Track } from './spotify'

export type PlayerState =
  | { kind: 'loading' }
  | { kind: 'idle' }
  | { kind: 'unsupported' }
  | { kind: 'ad' }
  | {
      kind: 'track'
      track: Track
      contextUri: string | null
      isPlaying: boolean
      progress: number
      fetchedAt: number
    }

interface PlaybackResponse {
  is_playing: boolean
  progress_ms: number | null
  currently_playing_type: 'track' | 'episode' | 'ad' | 'unknown'
  item: Track | null
  context: { uri: string } | null
}

const POLL_MS = 3000
const POLL_HIDDEN_MS = 10000

export function usePlayer() {
  const [state, setState] = useState<PlayerState>({ kind: 'loading' })
  const [error, setError] = useState<string | null>(null)
  const timer = useRef<number>(undefined)

  const refresh = useCallback(async () => {
    window.clearTimeout(timer.current)
    try {
      const r = await request<PlaybackResponse>('GET', '/me/player?additional_types=episode')
      if (r.status === 204 || (r.status === 200 && !r.data)) {
        setState({ kind: 'idle' })
      } else if (r.status >= 400 || r.status === 0) {
        if (r.status !== 0) setError(friendlyError(r))
      } else {
        const d = r.data!
        const type = d.item?.type ?? d.currently_playing_type
        if (d.currently_playing_type === 'episode' || BLOCKED_TYPES.has(type)) {
          setState({ kind: 'unsupported' })
        } else if (d.currently_playing_type === 'ad') {
          setState({ kind: 'ad' })
        } else if (!d.item) {
          setState({ kind: 'idle' })
        } else {
          setState({
            kind: 'track',
            track: d.item,
            contextUri: d.context?.uri ?? null,
            isPlaying: d.is_playing,
            progress: d.progress_ms ?? 0,
            fetchedAt: Date.now()
          })
        }
      }
    } finally {
      timer.current = window.setTimeout(
        refresh,
        document.visibilityState === 'visible' ? POLL_MS : POLL_HIDDEN_MS
      )
    }
  }, [])

  useEffect(() => {
    void refresh()
    const off = window.mini.spotify.onPlayerChanged(() => setTimeout(refresh, 300))
    const onVisible = () => document.visibilityState === 'visible' && refresh()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.clearTimeout(timer.current)
      off()
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [refresh])

  /** Ejecuta una acción del reproductor y refresca el estado poco después. */
  const run = useCallback(
    async (action: () => Promise<unknown>) => {
      setError(null)
      try {
        await action()
      } catch (e) {
        setError((e as Error).message)
      }
      setTimeout(refresh, 400)
    },
    [refresh]
  )

  const command = async (method: 'PUT' | 'POST', path: string) => {
    const r = await request(method, path)
    if (r.status >= 400 || r.status === 0) throw new Error(friendlyError(r))
  }

  const togglePlay = () =>
    run(async () => {
      if (state.kind === 'track' && state.isPlaying) {
        setState({ ...state, isPlaying: false })
        await command('PUT', '/me/player/pause')
      } else {
        if (state.kind === 'track') setState({ ...state, isPlaying: true, fetchedAt: Date.now() })
        await play()
      }
    })

  return {
    state,
    error,
    clearError: () => setError(null),
    run,
    togglePlay,
    next: () => run(() => command('POST', '/me/player/next')),
    previous: () => run(() => command('POST', '/me/player/previous'))
  }
}

export type Player = ReturnType<typeof usePlayer>

/** Progreso interpolado localmente entre consultas. */
export function useProgress(state: PlayerState): number {
  const [, tick] = useState(0)
  const playing = state.kind === 'track' && state.isPlaying
  useEffect(() => {
    if (!playing) return
    const id = window.setInterval(() => tick((n) => n + 1), 1000)
    return () => window.clearInterval(id)
  }, [playing])
  if (state.kind !== 'track') return 0
  const elapsed = state.isPlaying ? Date.now() - state.fetchedAt : 0
  return Math.min(state.progress + elapsed, state.track.duration_ms)
}
