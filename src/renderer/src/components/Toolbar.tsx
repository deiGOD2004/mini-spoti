import { useState } from 'react'
import type { Settings } from '../../../shared/types'
import { Icon } from './Icon'

export function Toolbar({ settings, canExpand = true }: { settings: Settings; canExpand?: boolean }) {
  const [showOpacity, setShowOpacity] = useState(false)
  const { win } = window.mini
  const expanded = settings.mode === 'expanded'

  return (
    <>
      <div className="toolbar">
        <button
          className={`icon-btn ${settings.alwaysOnTop ? 'active' : ''}`}
          title={settings.alwaysOnTop ? 'Desfijar (dejar de estar siempre encima)' : 'Fijar siempre encima'}
          onClick={() => win.setAlwaysOnTop(!settings.alwaysOnTop)}
        >
          <Icon name="pin" size={13} />
        </button>
        <button className="icon-btn" title="Opacidad" onClick={() => setShowOpacity((v) => !v)}>
          <Icon name="opacity" size={13} />
        </button>
        {canExpand && (
          <button
            className="icon-btn"
            title={expanded ? 'Modo compacto' : 'Ver biblioteca'}
            onClick={() => win.setMode(expanded ? 'compact' : 'expanded')}
          >
            <Icon name={expanded ? 'collapse' : 'expand'} size={14} />
          </button>
        )}
        <button className="icon-btn" title="Minimizar a la bandeja" onClick={() => win.hide()}>
          <Icon name="tray" size={13} />
        </button>
        <button className="icon-btn danger" title="Cerrar" onClick={() => win.quit()}>
          <Icon name="close" size={13} />
        </button>
      </div>
      {showOpacity && (
        <div className="opacity-strip">
          <span>Opacidad</span>
          <input
            type="range"
            min={60}
            max={100}
            step={5}
            value={settings.opacity}
            onChange={(e) => win.setOpacity(Number(e.target.value))}
            autoFocus
          />
          <span className="opacity-value">{settings.opacity}%</span>
          <button className="icon-btn" title="Listo" onClick={() => setShowOpacity(false)}>
            <Icon name="close" size={12} />
          </button>
        </div>
      )}
    </>
  )
}
