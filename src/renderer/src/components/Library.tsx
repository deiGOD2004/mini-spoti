import { useCallback, useEffect, useState } from 'react'
import {
  ApiError,
  artistNames,
  get,
  imageUrl,
  loadAlbums,
  loadAlbumTracks,
  loadLikedTracks,
  loadPlaylists,
  loadPlaylistTracks,
  matches,
  play,
  playInContext,
  playLiked,
  type Album,
  type Playlist,
  type Track
} from '../spotify'
import type { Player } from '../usePlayer'
import { Icon } from './Icon'
import { TrackList } from './TrackList'

type Tab = 'playlists' | 'albums' | 'liked'
type Detail = { kind: 'playlist'; item: Playlist } | { kind: 'album'; item: Album }
interface Loadable<T> {
  data?: T
  error?: string
  loading?: boolean
}

const TABS: Array<[Tab, string]> = [
  ['playlists', 'Playlists'],
  ['albums', 'Álbumes'],
  ['liked', 'Me gusta']
]

export function Library({ player }: { player: Player }) {
  const [tab, setTab] = useState<Tab>('playlists')
  const [filter, setFilter] = useState('')
  const [detail, setDetail] = useState<Detail | null>(null)
  const [detailKey, setDetailKey] = useState(0)
  const [userId, setUserId] = useState<string | null>(null)
  const [playlists, setPlaylists] = useState<Loadable<Playlist[]>>({})
  const [albums, setAlbums] = useState<Loadable<Album[]>>({})
  const [liked, setLiked] = useState<Loadable<Track[]>>({})
  const currentUri = player.state.kind === 'track' ? player.state.track.uri : undefined

  useEffect(() => {
    get<{ id: string }>('/me')
      .then((me) => setUserId(me.id))
      .catch(() => {})
  }, [])

  const load = useCallback(async <T,>(set: (v: Loadable<T>) => void, fn: () => Promise<T>) => {
    set({ loading: true })
    try {
      set({ data: await fn() })
    } catch (e) {
      set({ error: (e as Error).message })
    }
  }, [])

  const reload = useCallback(
    (t: Tab) => {
      if (t === 'playlists') return load(setPlaylists, loadPlaylists)
      if (t === 'albums') return load(setAlbums, loadAlbums)
      return load(setLiked, loadLikedTracks)
    },
    [load]
  )

  useEffect(() => {
    const current = { playlists, albums, liked }[tab]
    if (!current.data && !current.loading && !current.error) void reload(tab)
  }, [tab, playlists, albums, liked, reload])

  const switchTab = (t: Tab) => {
    setTab(t)
    setDetail(null)
    setFilter('')
  }
  const openDetail = (d: Detail) => {
    setDetail(d)
    setFilter('')
  }

  const current = { playlists, albums, liked }[tab]

  return (
    <div className="library">
      <div className="tabs">
        {TABS.map(([id, label]) => (
          <button key={id} className={`tab ${tab === id ? 'active' : ''}`} onClick={() => switchTab(id)}>
            {label}
          </button>
        ))}
        <button className="icon-btn" title="Recargar" onClick={() => (detail ? setDetailKey((k) => k + 1) : reload(tab))}>
          <Icon name="refresh" size={14} />
        </button>
      </div>

      <label className="filter">
        <Icon name="search" size={14} />
        <input
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder={detail ? 'Filtrar canciones' : 'Filtrar mi biblioteca'}
          spellCheck={false}
        />
      </label>

      <div className="scroll">
        {detail ? (
          <DetailView
            key={`${detail.item.id}-${detailKey}`}
            detail={detail}
            filter={filter}
            currentUri={currentUri}
            player={player}
            onBack={() => setDetail(null)}
          />
        ) : current.loading ? (
          <p className="empty">Cargando…</p>
        ) : current.error ? (
          <p className="empty error-text">{current.error}</p>
        ) : tab === 'playlists' ? (
          <ItemList
            items={(playlists.data ?? []).map((p) => ({
              id: p.id,
              name: p.name,
              sub: p.owner.id === userId ? 'Tuya' : `De ${p.owner.display_name ?? p.owner.id}`,
              image: imageUrl(p.images, 40),
              onOpen: () => openDetail({ kind: 'playlist', item: p })
            }))}
            filter={filter}
          />
        ) : tab === 'albums' ? (
          <ItemList
            items={(albums.data ?? []).map((a) => ({
              id: a.id,
              name: a.name,
              sub: artistNames(a.artists),
              image: imageUrl(a.images, 40),
              onOpen: () => openDetail({ kind: 'album', item: a })
            }))}
            filter={filter}
          />
        ) : (
          <TrackList
            tracks={liked.data ?? []}
            filter={filter}
            currentUri={currentUri}
            onPlay={(_t, i) => player.run(() => playLiked(userId, liked.data!, i))}
          />
        )}
      </div>
    </div>
  )
}

interface Item {
  id: string
  name: string
  sub: string
  image?: string
  onOpen: () => void
}

function ItemList({ items, filter }: { items: Item[]; filter: string }) {
  const visible = items.filter((i) => matches(filter, i.name, i.sub))
  if (!visible.length) {
    return <p className="empty">{items.length ? 'Nada coincide con el filtro' : 'Aún no hay nada guardado'}</p>
  }
  return (
    <ul className="list">
      {visible.map((i) => (
        <li key={i.id}>
          <button className="row" onClick={i.onOpen}>
            {i.image ? <img className="thumb" src={i.image} alt="" loading="lazy" /> : <span className="thumb" />}
            <span className="row-text">
              <span className="row-title">{i.name}</span>
              <span className="row-sub">{i.sub}</span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  )
}

function DetailView({
  detail,
  filter,
  currentUri,
  player,
  onBack
}: {
  detail: Detail
  filter: string
  currentUri?: string
  player: Player
  onBack: () => void
}) {
  const [tracks, setTracks] = useState<Loadable<Track[]>>({ loading: true })
  const { item } = detail

  useEffect(() => {
    const fn = detail.kind === 'playlist' ? loadPlaylistTracks(detail.item.id) : loadAlbumTracks(detail.item)
    fn.then((data) => setTracks({ data })).catch((e) =>
      setTracks({
        error:
          // Desde 2026 Spotify solo devuelve el contenido de playlists propias o colaborativas.
          e instanceof ApiError && e.result.status === 403 && detail.kind === 'playlist'
            ? 'Spotify solo deja ver las canciones de playlists tuyas o colaborativas. Puedes reproducirla completa.'
            : (e as Error).message
      })
    )
  }, [detail])

  return (
    <div className="detail">
      <div className="detail-head">
        <button className="icon-btn" title="Volver" onClick={onBack}>
          <Icon name="back" size={16} />
        </button>
        <img className="thumb" src={imageUrl(item.images, 40)} alt="" />
        <span className="row-text">
          <span className="row-title">{item.name}</span>
          <span className="row-sub">
            {detail.kind === 'album' ? artistNames(detail.item.artists) : `${tracks.data?.length ?? '…'} canciones`}
          </span>
        </span>
        <button className="play-btn small" title="Reproducir todo" onClick={() => player.run(() => play({ context_uri: item.uri }))}>
          <Icon name="play" size={14} />
        </button>
      </div>
      {tracks.loading ? (
        <p className="empty">Cargando…</p>
      ) : tracks.error ? (
        <p className="empty">{tracks.error}</p>
      ) : (
        <TrackList
          tracks={tracks.data!}
          filter={filter}
          currentUri={currentUri}
          showCover={detail.kind === 'playlist'}
          onPlay={(t) => player.run(() => playInContext(item.uri, t.uri))}
        />
      )}
    </div>
  )
}
