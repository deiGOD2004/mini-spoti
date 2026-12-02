import {
  app,
  BrowserWindow,
  globalShortcut,
  ipcMain,
  Menu,
  nativeImage,
  screen,
  shell,
  Tray,
  type Rectangle
} from 'electron'
import { join } from 'node:path'
import icon from '../../resources/icon.png?asset'
import type { AuthStatus, HttpMethod, Mode, Settings } from '../shared/types'
import { initAuth, isLoggedIn, login, logout, onAuthChange, setAuthConfig } from './auth'
import { isValidClientId, loadConfig, saveClientId, type AppConfig } from './config'
import { flushSettings, getSettings, loadSettings, updateSettings } from './settings'
import { spotifyRequest } from './spotify'

const TOGGLE_SHORTCUT = 'Control+Alt+S'
const MEDIA_SHORTCUTS: Record<string, () => Promise<void>> = {
  'Control+Alt+Space': togglePlayback,
  'Control+Alt+Right': () => playerCommand('POST', '/me/player/next'),
  'Control+Alt+Left': () => playerCommand('POST', '/me/player/previous')
}
const LIMITS: Record<Mode, { min: [number, number]; max: [number, number] }> = {
  compact: { min: [280, 90], max: [560, 90] },
  expanded: { min: [280, 360], max: [640, 1200] }
}

let win: BrowserWindow | null = null
let tray: Tray | null = null
let config: AppConfig
let quitting = false

// Ruta fija para datos (token cifrado, ajustes, Client ID): %APPDATA%\mini-spoti
app.setPath('userData', join(app.getPath('appData'), 'mini-spoti'))

if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.on('second-instance', showWindow)
  app.whenReady().then(start)
}

function start(): void {
  app.setAppUserModelId('com.manito.minispoti')
  config = loadConfig()
  loadSettings()
  initAuth(config)
  onAuthChange(() => {
    win?.webContents.send('auth:changed', authStatus())
    buildTrayMenu()
  })

  registerIpc()
  createWindow()
  createTray()
  registerShortcuts()
}

app.on('before-quit', () => {
  quitting = true
  saveBounds()
  flushSettings()
})
app.on('will-quit', () => globalShortcut.unregisterAll())
// La app vive en la bandeja: cerrar la ventana no la termina.
app.on('window-all-closed', () => {})

// ---------- Ventana ----------

function createWindow(): void {
  const s = getSettings()
  const bounds = fitToScreen({ x: s.x, y: s.y, width: s.sizes[s.mode].w, height: s.sizes[s.mode].h })

  win = new BrowserWindow({
    ...bounds,
    frame: false,
    show: false,
    resizable: true,
    maximizable: false,
    minimizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    title: 'Mini Spoti',
    icon,
    // Fondo translúcido con desenfoque nativo de Windows 11 (acrílico).
    // Las esquinas redondeadas las pone Windows 11 en ventanas sin marco.
    backgroundColor: '#00000000',
    backgroundMaterial: 'acrylic',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false
    }
  })

  applyLimits(s.mode)
  win.setAlwaysOnTop(s.alwaysOnTop, 'screen-saver')
  win.setOpacity(s.opacity / 100)

  win.once('ready-to-show', () => win?.show())
  win.on('moved', saveBounds)
  win.on('resized', saveBounds)
  win.on('show', buildTrayMenu)
  win.on('hide', buildTrayMenu)
  win.on('close', (e) => {
    if (!quitting) {
      e.preventDefault()
      win?.hide()
    }
  })

  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) void shell.openExternal(url)
    return { action: 'deny' }
  })
  win.webContents.on('will-navigate', (e) => e.preventDefault())

  if (!app.isPackaged && process.env.ELECTRON_RENDERER_URL) {
    void win.loadURL(process.env.ELECTRON_RENDERER_URL)
  } else {
    void win.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

function applyLimits(mode: Mode): void {
  if (!win) return
  const { min, max } = LIMITS[mode]
  win.setMinimumSize(...min)
  win.setMaximumSize(...max)
}

/** Ajusta la ventana para que quede dentro de la pantalla más cercana. */
function fitToScreen(b: { x?: number; y?: number; width: number; height: number }): Rectangle {
  const area =
    b.x !== undefined && b.y !== undefined
      ? screen.getDisplayMatching({ x: b.x, y: b.y, width: b.width, height: b.height }).workArea
      : screen.getPrimaryDisplay().workArea
  const width = Math.min(b.width, area.width)
  const height = Math.min(b.height, area.height)
  const x = b.x ?? area.x + area.width - width - 24
  const y = b.y ?? area.y + area.height - height - 24
  return {
    width,
    height,
    x: Math.min(Math.max(x, area.x), area.x + area.width - width),
    y: Math.min(Math.max(y, area.y), area.y + area.height - height)
  }
}

function saveBounds(): void {
  if (!win || win.isDestroyed()) return
  const { x, y, width, height } = win.getBounds()
  const s = getSettings()
  updateSettings({ x, y, sizes: { ...s.sizes, [s.mode]: { w: width, h: height } } })
}

function setMode(mode: Mode): void {
  if (!win) return
  saveBounds()
  const s = updateSettings({ mode })
  const [x, y] = win.getPosition()
  // Quita los límites del modo anterior antes de cambiar el tamaño.
  win.setMinimumSize(1, 1)
  win.setMaximumSize(10_000, 10_000)
  win.setBounds(fitToScreen({ x, y, width: s.sizes[mode].w, height: s.sizes[mode].h }))
  applyLimits(mode)
  emitSettings()
}

function setAlwaysOnTop(value: boolean): void {
  updateSettings({ alwaysOnTop: value })
  win?.setAlwaysOnTop(value, 'screen-saver')
  emitSettings()
}

function showWindow(): void {
  if (!win) return
  win.show()
  win.focus()
}

function toggleWindow(): void {
  if (win?.isVisible()) win.hide()
  else showWindow()
}

function emitSettings(): void {
  win?.webContents.send('settings:changed', getSettings())
  buildTrayMenu()
}

// ---------- Bandeja ----------

function createTray(): void {
  tray = new Tray(nativeImage.createFromPath(icon).resize({ width: 16, height: 16 }))
  tray.setToolTip('Mini Spoti')
  tray.on('click', toggleWindow)
  buildTrayMenu()
}

function loginItemPath(): { path?: string } {
  // En la versión portable el .exe real es el lanzador, no el extraído en temp.
  const portable = process.env.PORTABLE_EXECUTABLE_FILE
  return portable ? { path: portable } : {}
}

function buildTrayMenu(): void {
  if (!tray) return
  const s = getSettings()
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: win?.isVisible() ? 'Ocultar' : 'Mostrar', click: toggleWindow },
      { type: 'separator' },
      {
        label: 'Siempre encima',
        type: 'checkbox',
        checked: s.alwaysOnTop,
        click: (item) => setAlwaysOnTop(item.checked)
      },
      {
        label: 'Iniciar con Windows',
        type: 'checkbox',
        checked: app.getLoginItemSettings(loginItemPath()).openAtLogin,
        click: (item) => app.setLoginItemSettings({ openAtLogin: item.checked, ...loginItemPath() })
      },
      {
        label: 'Atajos de reproducción (Ctrl+Alt+Espacio / ← / →)',
        type: 'checkbox',
        checked: s.mediaShortcuts,
        click: (item) => {
          updateSettings({ mediaShortcuts: item.checked })
          registerShortcuts()
        }
      },
      { type: 'separator' },
      { label: 'Cerrar sesión', enabled: isLoggedIn(), click: logout },
      { label: 'Salir', click: () => app.quit() }
    ])
  )
}

// ---------- Atajos globales ----------

function registerShortcuts(): void {
  globalShortcut.unregisterAll()
  if (!globalShortcut.register(TOGGLE_SHORTCUT, toggleWindow)) {
    console.warn(`No se pudo registrar ${TOGGLE_SHORTCUT}: otra app lo está usando`)
  }
  // Las teclas multimedia del teclado ya las atiende Spotify; aquí solo hay atajos opcionales.
  if (getSettings().mediaShortcuts) {
    for (const [accel, fn] of Object.entries(MEDIA_SHORTCUTS)) {
      if (!globalShortcut.register(accel, () => void fn())) {
        console.warn(`No se pudo registrar ${accel}`)
      }
    }
  }
}

async function playerCommand(method: HttpMethod, path: string): Promise<void> {
  await spotifyRequest(method, path)
  win?.webContents.send('player:changed')
}

async function togglePlayback(): Promise<void> {
  const state = await spotifyRequest<{ is_playing?: boolean; currently_playing_type?: string }>(
    'GET',
    '/me/player?additional_types=episode'
  )
  if (state.data?.currently_playing_type === 'episode') return
  await playerCommand('PUT', state.data?.is_playing ? '/me/player/pause' : '/me/player/play')
}

// ---------- IPC ----------

function authStatus(): AuthStatus {
  return { loggedIn: isLoggedIn(), hasClientId: !!config.clientId, redirectUri: config.redirectUri }
}

function registerIpc(): void {
  ipcMain.handle('auth:status', () => authStatus())
  ipcMain.handle('auth:login', async () => {
    try {
      await login()
      showWindow()
      return { ok: true }
    } catch (e) {
      return { ok: false, error: (e as Error).message }
    }
  })
  ipcMain.handle('auth:logout', () => logout())
  ipcMain.handle('auth:set-client-id', (_e, value: string) => {
    const clientId = String(value ?? '').trim()
    if (!isValidClientId(clientId)) {
      return { ok: false, error: 'El Client ID son 32 caracteres hexadecimales' }
    }
    saveClientId(clientId)
    config = loadConfig()
    setAuthConfig(config)
    return { ok: true }
  })

  ipcMain.handle('spotify:request', (_e, method: HttpMethod, path: string, body?: unknown) =>
    spotifyRequest(method, String(path), body)
  )

  ipcMain.handle('settings:get', (): Settings => getSettings())
  ipcMain.handle('win:set-mode', (_e, mode: Mode) => setMode(mode === 'expanded' ? 'expanded' : 'compact'))
  ipcMain.handle('win:set-opacity', (_e, value: number) => {
    const opacity = Math.min(100, Math.max(60, Math.round(Number(value) || 100)))
    updateSettings({ opacity })
    win?.setOpacity(opacity / 100)
    emitSettings()
  })
  ipcMain.handle('win:set-always-on-top', (_e, value: boolean) => setAlwaysOnTop(!!value))
  ipcMain.handle('win:hide', () => win?.hide())
  ipcMain.handle('app:quit', () => app.quit())
}
