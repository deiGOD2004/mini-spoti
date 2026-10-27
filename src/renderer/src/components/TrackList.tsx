import { artistNames, imageUrl, matches, type Track } from '../spotify'

const MAX_ROWS = 300

export function TrackList({
  tracks,
  filter,
  currentUri,
  showCover = true,
  onPlay
}: {
  tracks: Track[]
  filter: string
  currentUri?: string
  showCover?: boolean
  onPlay: (track: Track, index: number) => void
}) {
  const visible = tracks
    .map((track, index) => ({ track, index }))
    .filter(({ track }) => matches(filter, track.name, artistNames(track.artists), track.album?.name))

  if (!visible.length) {
    return <p className="empty">{tracks.length ? 'Nada coincide con el filtro' : 'No hay canciones'}</p>
  }

  return (
    <>
      <ul className="list">
        {visible.slice(0, MAX_ROWS).map(({ track, index }) => (
          <li key={`${track.uri}-${index}`}>
            <button
              className={`row ${track.uri === currentUri ? 'current' : ''}`}
              onClick={() => onPlay(track, index)}
              title={`Reproducir ${track.name}`}
            >
              {showCover && (
                <img className="thumb" src={imageUrl(track.album?.images, 40)} alt="" loading="lazy" />
              )}
              <span className="row-text">
                <span className="row-title">{track.name}</span>
                <span className="row-sub">{artistNames(track.artists)}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      {visible.length > MAX_ROWS && (
        <p className="empty">
          Mostrando {MAX_ROWS} de {visible.length}. Usa el filtro para encontrar más.
        </p>
      )}
    </>
  )
}
