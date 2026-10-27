import type { Settings } from '../../../shared/types'
import { artistNames, imageUrl } from '../spotify'
import { useProgress, type Player } from '../usePlayer'
import { Icon } from './Icon'
import { Toolbar } from './Toolbar'

export function NowPlaying({ player, settings }: { player: Player; settings: Settings }) {
  const { state, error } = player
  const progress = useProgress(state)
  const track = state.kind === 'track' ? state.track : null
  const cover = imageUrl(track?.album?.images, 64)
  const showControls = state.kind === 'track' || state.kind === 'idle'

  let title = 'Nada en reproducción'
  let subtitle = 'Elige algo de tu biblioteca'
  if (state.kind === 'loading') title = subtitle = ''
  if (state.kind === 'unsupported') {
    title = 'Contenido no compatible'
    subtitle = 'Podcasts y audiolibros no se muestran aquí'
  }
  if (state.kind === 'ad') {
    title = 'Anuncio'
    subtitle = 'Spotify volverá enseguida'
  }
  if (track) {
    title = track.name
    subtitle = artistNames(track.artists)
  }

  return (
    <div className="bar">
      <div className="cover">
        {cover ? <img src={cover} alt="" draggable={false} /> : <Icon name="music" size={26} />}
      </div>
      <div className="meta">
        {error ? (
          <button className="error-line" title={error} onClick={player.clearError}>
            {error}
          </button>
        ) : (
          <>
            <div className="title" title={title}>
              {title}
            </div>
            <div className="subtitle" title={subtitle}>
              {subtitle}
            </div>
          </>
        )}
        {track && (
          <div className="progress">
            <div style={{ width: `${(progress / track.duration_ms) * 100}%` }} />
          </div>
        )}
      </div>
      <div className="side">
        <Toolbar settings={settings} />
        {showControls && (
          <div className="controls">
            <button className="icon-btn" title="Anterior" onClick={player.previous} disabled={!track}>
              <Icon name="prev" size={18} />
            </button>
            <button
              className="play-btn"
              title={state.kind === 'track' && state.isPlaying ? 'Pausa' : 'Reproducir'}
              onClick={player.togglePlay}
            >
              <Icon name={state.kind === 'track' && state.isPlaying ? 'pause' : 'play'} size={18} />
            </button>
            <button className="icon-btn" title="Siguiente" onClick={player.next} disabled={!track}>
              <Icon name="next" size={18} />
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
