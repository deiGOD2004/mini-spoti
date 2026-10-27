import { useEffect, useState } from 'react'
import type { AuthStatus, Settings } from '../../shared/types'
import { Library } from './components/Library'
import { Login } from './components/Login'
import { NowPlaying } from './components/NowPlaying'
import { usePlayer } from './usePlayer'

export default function App() {
  const [auth, setAuth] = useState<AuthStatus | null>(null)
  const [settings, setSettings] = useState<Settings | null>(null)

  useEffect(() => {
    void window.mini.auth.status().then(setAuth)
    void window.mini.settings.get().then(setSettings)
    const offAuth = window.mini.auth.onChange(setAuth)
    const offSettings = window.mini.settings.onChange(setSettings)
    return () => {
      offAuth()
      offSettings()
    }
  }, [])

  if (!auth || !settings) return null

  return (
    <div className={`app ${settings.mode}`}>
      {auth.loggedIn ? <Player settings={settings} /> : <Login auth={auth} settings={settings} />}
    </div>
  )
}

function Player({ settings }: { settings: Settings }) {
  const player = usePlayer()
  return (
    <>
      <NowPlaying player={player} settings={settings} />
      {settings.mode === 'expanded' && <Library player={player} />}
    </>
  )
}
