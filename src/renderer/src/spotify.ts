import type { ApiResult, HttpMethod } from '../../shared/types'

export interface Image {
  url: string
  width?: number | null
}
export interface Artist {
  name: string
}
export interface Track {
  id: string | null
  uri: string
  name: string
  type: string
  duration_ms: number
  artists: Artist[]
  is_local?: boolean
  album?: { name: string; images: Image[] }
}
export interface Playlist {
  id: string
  uri: string
  name: string
  type: string
  images: Image[] | null
  collaborative: boolean
  owner: { id: string; display_name?: string | null }
}
export interface Album {
  id: string
  uri: string
  name: string
  type: string
  images: Image[]
  artists: Artist[]
}
interface Paging<T> {
  items: T[]
  next: string | null
}

/** Tipos que la app no muestra ni controla. */
export const BLOCKED_TYPES = new Set(['episode', 'show', 'audiobook', 'chapter'])

export const isTrack = (t: Track | null | undefined): t is Track =>
  !!t && t.type === 'track' && !BLOCKED_TYPES.has(t.type) && !t.is_local

export class ApiError extends Error {
  constructor(public result: ApiResult) {
    super(friendlyError(result))
  }
}

export function friendlyError(r: ApiResult): string {
  if (r.reason === 'PREMIUM_REQUIRED') return 'Controlar la reproducción requiere Spotify Premium.'
  if (r.reason === 'NO_ACTIVE_DEVICE') return 'Abre Spotify en tu PC o móvil para empezar a reproducir.'
  if (r.status === 401) return 'La sesión caducó. Vuelve a iniciar sesión.'
  if (r.status === 403) return 'Spotify no permite esta acción.'
  if (r.status === 429) return 'Demasiadas peticiones, espera un momento.'
  return r.error || `Error ${r.status}`
}

export const request = <T,>(method: HttpMethod, path: string, body?: unknown) =>
  window.mini.spotify.request<T>(method, path, body)

export async function get<T>(path: string): Promise<T> {
  const r = await request<T>('GET', path)
  if (r.status >= 400 || r.status === 0) throw new ApiError(r)
  return r.data as T
}

/** Descarga todas las páginas de un endpoint paginado. */
export async function getAll<T>(path: string): Promise<T[]> {
  const out: T[] = []
  let next: string | null = path
  while (next) {
    const page: Paging<T> = await get<Paging<T>>(next)
    out.push(...page.items)
    next = page.next
  }
  return out
}

export async function loadPlaylists(): Promise<Playlist[]> {
  const items = await getAll<Playlist | null>('/me/playlists?limit=50')
  return items.filter((p): p is Playlist => !!p && p.type === 'playlist')
}

export async function loadAlbums(): Promise<Album[]> {
  const items = await getAll<{ album: Album | null }>('/me/albums?limit=50')
  return items.map((x) => x.album).filter((a): a is Album => !!a && a.type === 'album')
}

export async function loadLikedTracks(): Promise<Track[]> {
  const items = await getAll<{ track?: Track | null; item?: Track | null }>('/me/tracks?limit=50')
  return items.map((x) => x.track ?? x.item).filter(isTrack)
}

export async function loadPlaylistTracks(id: string): Promise<Track[]> {
  const items = await getAll<{ item?: Track | null; track?: Track | null }>(
    `/playlists/${id}/items?limit=50&additional_types=track`
  )
  return items.map((x) => x.item ?? x.track).filter(isTrack)
}

export async function loadAlbumTracks(album: Album): Promise<Track[]> {
  const items = await getAll<Track>(`/albums/${album.id}/tracks?limit=50`)
  return items
    .map((t) => ({ ...t, album: { name: album.name, images: album.images } }))
    .filter(isTrack)
}

export interface PlayBody {
  context_uri?: string
  uris?: string[]
  offset?: { uri: string } | { position: number }
}

/** Inicia la reproducción; si no hay dispositivo activo, usa el primero disponible. */
export async function play(body?: PlayBody): Promise<void> {
  let r = await request('PUT', '/me/player/play', body)
  if (r.status === 404 || r.reason === 'NO_ACTIVE_DEVICE') {
    const devices = await request<{ devices: Array<{ id: string | null; is_restricted: boolean }> }>(
      'GET',
      '/me/player/devices'
    )
    const device = devices.data?.devices?.find((d) => d.id && !d.is_restricted)
    if (!device) throw new Error('No hay ningún Spotify abierto. Ábrelo en tu PC o móvil.')
    r = await request('PUT', `/me/player/play?device_id=${encodeURIComponent(device.id!)}`, body)
  }
  if (r.status >= 400 || r.status === 0) throw new ApiError(r)
}

/**
 * Reproduce desde una canción dentro de su contexto (playlist o álbum) con
 * context_uri + offset, para que la cola siga con el resto del contexto.
 */
export const playInContext = (contextUri: string, trackUri: string) =>
  play({ context_uri: contextUri, offset: { uri: trackUri } })

/**
 * "Canciones que me gustan" no tiene un URI de contexto documentado. Se intenta con
 * el contexto de colección del usuario y, si Spotify lo rechaza, se envía la lista
 * de canciones desde la elegida.
 */
export async function playLiked(userId: string | null, tracks: Track[], index: number): Promise<void> {
  const fromList = () => play({ uris: tracks.slice(index, index + 100).map((t) => t.uri) })
  if (!userId) return fromList()
  try {
    await play({ context_uri: `spotify:user:${userId}:collection`, offset: { uri: tracks[index].uri } })
  } catch (e) {
    const reason = e instanceof ApiError ? e.result.reason : undefined
    if (reason === 'PREMIUM_REQUIRED' || !(e instanceof ApiError)) throw e
    await fromList()
  }
}

export const imageUrl = (images: Image[] | null | undefined, size = 64): string | undefined => {
  if (!images?.length) return undefined
  const sorted = [...images].sort((a, b) => (a.width ?? 0) - (b.width ?? 0))
  return (sorted.find((i) => (i.width ?? 0) >= size) ?? sorted[sorted.length - 1]).url
}

export const artistNames = (artists: Artist[] | undefined): string =>
  (artists ?? []).map((a) => a.name).join(', ')

const normalize = (s: string): string =>
  s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')

/** Filtro local: todas las palabras deben aparecer en alguno de los textos. */
export function matches(query: string, ...texts: Array<string | undefined | null>): boolean {
  const words = normalize(query).split(/\s+/).filter(Boolean)
  if (!words.length) return true
  const hay = normalize(texts.filter(Boolean).join(' '))
  return words.every((w) => hay.includes(w))
}
