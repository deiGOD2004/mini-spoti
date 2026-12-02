import { useState } from 'react'
import type { AuthStatus, Settings } from '../../../shared/types'
import { Icon } from './Icon'
import { Toolbar } from './Toolbar'

export function Login({ auth, settings }: { auth: AuthStatus; settings: Settings }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [clientId, setClientId] = useState('')

  const login = async () => {
    setBusy(true)
    setError(null)
    const r = await window.mini.auth.login()
    setBusy(false)
    if (!r.ok) setError(r.error ?? 'No se pudo iniciar sesión')
  }

  const saveClientId = async () => {
    setError(null)
    const r = await window.mini.auth.setClientId(clientId)
    if (!r.ok) setError(r.error ?? 'Client ID no válido')
  }

  if (!auth.hasClientId) {
    return (
      <div className="bar">
        <div className="cover">
          <Icon name="music" size={26} />
        </div>
        <form
          className="meta"
          onSubmit={(e) => {
            e.preventDefault()
            void saveClientId()
          }}
        >
          <div
            className={`subtitle ${error ? 'error-text' : ''}`}
            title={`Créalo en developer.spotify.com/dashboard con la Redirect URI ${auth.redirectUri}`}
          >
            {error ?? 'Pega tu Client ID de Spotify'}
          </div>
          <input
            className="client-id"
            value={clientId}
            onChange={(e) => setClientId(e.target.value)}
            placeholder="Client ID"
            spellCheck={false}
            autoFocus
          />
        </form>
        <div className="side">
          <Toolbar settings={settings} canExpand={false} />
          <div className="controls">
            <button className="login-btn" onClick={saveClientId} disabled={!clientId.trim()}>
              Guardar
            </button>
          </div>
        </div>
      </div>
    )
  }

  const message = error ?? (busy ? 'Continúa en el navegador…' : 'Conecta tu cuenta de Spotify')

  return (
    <div className="bar">
      <div className="cover">
        <Icon name="music" size={26} />
      </div>
      <div className="meta">
        <div className="title">Mini Spoti</div>
        <div className={`subtitle ${error ? 'error-text' : ''}`} title={message}>
          {message}
        </div>
      </div>
      <div className="side">
        <Toolbar settings={settings} canExpand={false} />
        <div className="controls">
          <button className="login-btn" onClick={login} disabled={busy}>
            {busy ? 'Esperando…' : 'Conectar'}
          </button>
        </div>
      </div>
    </div>
  )
}
