import { app } from 'electron'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Settings } from '../shared/types'

const defaults: Settings = {
  mode: 'compact',
  sizes: { compact: { w: 320, h: 90 }, expanded: { w: 320, h: 480 } },
  opacity: 100,
  alwaysOnTop: true,
  mediaShortcuts: false
}

let current: Settings = defaults
let timer: NodeJS.Timeout | undefined

const file = (): string => join(app.getPath('userData'), 'settings.json')

export function loadSettings(): Settings {
  try {
    const saved = JSON.parse(readFileSync(file(), 'utf8')) as Partial<Settings>
    current = { ...defaults, ...saved, sizes: { ...defaults.sizes, ...saved.sizes } }
  } catch {
    current = { ...defaults }
  }
  current.opacity = Math.min(100, Math.max(60, current.opacity))
  return current
}

export const getSettings = (): Settings => current

export function updateSettings(patch: Partial<Settings>): Settings {
  current = { ...current, ...patch }
  clearTimeout(timer)
  timer = setTimeout(save, 400)
  return current
}

export function flushSettings(): void {
  clearTimeout(timer)
  save()
}

function save(): void {
  try {
    writeFileSync(file(), JSON.stringify(current, null, 2))
  } catch (e) {
    console.error('No se pudo guardar la configuración', e)
  }
}
