import { useState } from 'react'
import type { AuthStatus, Settings } from '../../../shared/types'
import { Icon } from './Icon'
import { Toolbar } from './Toolbar'

export function Login({ auth, settings }: { auth: AuthStatus; settings: Settings }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const login = async () => {
    setBusy(true)
    setError(null)
    const r = await window.mini.auth.login()
    setBusy(false)
    if (!r.ok) setError(r.error ?? 'No se pudo iniciar sesión')
  }

  let message = busy ? 'Continúa en el navegador…' : 'Conecta tu cuenta de Spotify'
  if (!auth.hasClientId) message = 'Falta SPOTIFY_CLIENT_ID en .env'
  if (error) message = error

  return (
    <div className="bar">
      <div className="cover">
        <Icon name="music" size={26} />
      </div>
      <div className="meta">
        <div className="title">Mini Spoti</div>
        <div className={`subtitle ${error || !auth.hasClientId ? 'error-text' : ''}`} title={message}>
          {message}
        </div>
      </div>
      <div className="side">
        <Toolbar settings={settings} canExpand={false} />
        <div className="controls">
          <button className="login-btn" onClick={login} disabled={busy || !auth.hasClientId}>
            {busy ? 'Esperando…' : 'Conectar'}
          </button>
        </div>
      </div>
    </div>
  )
}
