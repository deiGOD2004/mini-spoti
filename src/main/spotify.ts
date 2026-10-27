import type { ApiResult, HttpMethod } from '../shared/types'
import { getAccessToken, invalidateAccessToken, NotLoggedInError } from './auth'

const BASE = 'https://api.spotify.com/v1'

// Solo se permiten las rutas que usa la app: biblioteca guardada y control del reproductor.
const ALLOWED: Array<[HttpMethod, RegExp]> = [
  ['GET', /^\/me(\?|$)/],
  ['GET', /^\/me\/player(\/devices)?(\?|$)/],
  ['GET', /^\/me\/(playlists|albums|tracks)(\?|$)/],
  ['GET', /^\/playlists\/[A-Za-z0-9]+\/items(\?|$)/],
  ['GET', /^\/albums\/[A-Za-z0-9]+\/tracks(\?|$)/],
  ['PUT', /^\/me\/player\/(play|pause)(\?|$)/],
  ['POST', /^\/me\/player\/(next|previous)(\?|$)/]
]

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms))

export async function spotifyRequest<T = unknown>(
  method: HttpMethod,
  path: string,
  body?: unknown
): Promise<ApiResult<T>> {
  if (path.startsWith(BASE)) path = path.slice(BASE.length)
  if (!ALLOWED.some(([m, re]) => m === method && re.test(path))) {
    return { status: 400, error: 'Ruta no permitida' }
  }

  for (let attempt = 0; attempt < 3; attempt++) {
    let token: string
    try {
      token = await getAccessToken()
    } catch (e) {
      if (e instanceof NotLoggedInError) return { status: 401, error: 'No has iniciado sesión' }
      return { status: 0, error: `Sin conexión: ${(e as Error).message}` }
    }

    let res: Response
    try {
      res = await fetch(BASE + path, {
        method,
        headers: {
          Authorization: `Bearer ${token}`,
          ...(body !== undefined && { 'Content-Type': 'application/json' })
        },
        body: body !== undefined ? JSON.stringify(body) : undefined
      })
    } catch (e) {
      return { status: 0, error: `Sin conexión: ${(e as Error).message}` }
    }

    if (res.status === 401 && attempt === 0) {
      invalidateAccessToken()
      continue
    }
    if (res.status === 429 && attempt < 2) {
      const wait = Math.min(Number(res.headers.get('Retry-After')) || 2, 10)
      await sleep(wait * 1000)
      continue
    }

    const text = await res.text()
    let data: unknown
    try {
      data = text ? JSON.parse(text) : undefined
    } catch {
      data = undefined
    }
    const err = (data as { error?: { message?: string; reason?: string } } | undefined)?.error
    return {
      status: res.status,
      data: data as T,
      error: res.ok ? undefined : err?.message || res.statusText,
      reason: err?.reason
    }
  }
  return { status: 429, error: 'Demasiadas peticiones a Spotify, espera un momento' }
}
