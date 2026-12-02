import { app, safeStorage, shell } from 'electron'
import { createHash, randomBytes } from 'node:crypto'
import { readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { join } from 'node:path'
import type { AppConfig } from './config'

const SCOPES = [
  'user-library-read',
  'playlist-read-private',
  'playlist-read-collaborative',
  'user-read-playback-state',
  'user-modify-playback-state',
  'user-read-currently-playing'
]
const TOKEN_URL = 'https://accounts.spotify.com/api/token'
const LOGIN_TIMEOUT_MS = 5 * 60_000

interface TokenResponse {
  access_token: string
  expires_in: number
  refresh_token?: string
}

export class NotLoggedInError extends Error {}

let config: AppConfig
let accessToken: string | null = null
let expiresAt = 0
let refreshToken: string | null = null
let refreshing: Promise<string> | null = null
let pendingLogin: Promise<void> | null = null
const listeners = new Set<() => void>()

const tokenFile = (): string => join(app.getPath('userData'), 'auth.bin')
const b64url = (buf: Buffer): string => buf.toString('base64url')

export function initAuth(cfg: AppConfig): void {
  config = cfg
  refreshToken = readStoredToken()
}

export function setAuthConfig(cfg: AppConfig): void {
  config = cfg
  emit()
}

export const isLoggedIn = (): boolean => !!refreshToken

export function onAuthChange(cb: () => void): void {
  listeners.add(cb)
}

const emit = (): void => listeners.forEach((cb) => cb())

function readStoredToken(): string | null {
  try {
    if (!safeStorage.isEncryptionAvailable()) return null
    return safeStorage.decryptString(readFileSync(tokenFile()))
  } catch {
    return null
  }
}

function storeRefreshToken(token: string): void {
  refreshToken = token
  // Sin cifrado disponible no se persiste: la sesión dura hasta cerrar la app.
  if (safeStorage.isEncryptionAvailable()) {
    writeFileSync(tokenFile(), safeStorage.encryptString(token))
  }
}

export function logout(): void {
  accessToken = null
  refreshToken = null
  expiresAt = 0
  rmSync(tokenFile(), { force: true })
  emit()
}

export function login(): Promise<void> {
  pendingLogin ??= runLogin().finally(() => (pendingLogin = null))
  return pendingLogin
}

async function runLogin(): Promise<void> {
  if (!config.clientId) throw new Error('Falta el Client ID de Spotify')

  const verifier = b64url(randomBytes(64))
  const challenge = b64url(createHash('sha256').update(verifier).digest())
  const state = b64url(randomBytes(16))

  const code = await new Promise<string>((resolve, reject) => {
    let done = false
    const finish = (err: Error | null, value?: string): void => {
      if (done) return
      done = true
      clearTimeout(timeout)
      server.close()
      server.closeAllConnections()
      if (err) reject(err)
      else resolve(value!)
    }

    const server = createServer((req, res) => {
      const url = new URL(req.url ?? '/', config.redirectUri)
      if (url.pathname !== '/callback') {
        res.writeHead(404).end()
        return
      }
      const error = url.searchParams.get('error')
      const value = url.searchParams.get('code')
      const ok = !error && !!value && url.searchParams.get('state') === state
      res
        .writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', Connection: 'close' })
        .end(
          callbackPage(
            ok
              ? 'Listo. Ya puedes cerrar esta pestaña y volver a Mini Spoti.'
              : 'No se pudo iniciar sesión. Vuelve a intentarlo desde Mini Spoti.'
          )
        )
      finish(ok ? null : new Error(error === 'access_denied' ? 'Acceso denegado' : 'Respuesta de autorización inválida'), value ?? undefined)
    })

    const timeout = setTimeout(() => finish(new Error('Se agotó el tiempo para iniciar sesión')), LOGIN_TIMEOUT_MS)
    server.on('error', (e) => finish(new Error(`No se pudo abrir el puerto ${config.port}: ${e.message}`)))
    server.listen(config.port, '127.0.0.1', () => {
      const params = new URLSearchParams({
        client_id: config.clientId,
        response_type: 'code',
        redirect_uri: config.redirectUri,
        code_challenge_method: 'S256',
        code_challenge: challenge,
        state,
        scope: SCOPES.join(' ')
      })
      void shell.openExternal(`https://accounts.spotify.com/authorize?${params}`)
    })
  })

  const token = await tokenRequest({
    grant_type: 'authorization_code',
    code,
    redirect_uri: config.redirectUri,
    client_id: config.clientId,
    code_verifier: verifier
  })
  applyToken(token)
  emit()
}

async function tokenRequest(params: Record<string, string>): Promise<TokenResponse> {
  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(params)
  })
  const data = (await res.json().catch(() => ({}))) as TokenResponse & {
    error?: string
    error_description?: string
  }
  if (!res.ok) {
    const err = new Error(data.error_description || data.error || `Error ${res.status}`)
    ;(err as Error & { code?: string }).code = data.error
    throw err
  }
  return data
}

function applyToken(token: TokenResponse): void {
  accessToken = token.access_token
  expiresAt = Date.now() + token.expires_in * 1000
  // Spotify puede rotar el refresh token; si llega uno nuevo, reemplaza al anterior.
  if (token.refresh_token) storeRefreshToken(token.refresh_token)
}

async function refreshAccessToken(): Promise<string> {
  if (!refreshToken) throw new NotLoggedInError()
  try {
    applyToken(
      await tokenRequest({
        grant_type: 'refresh_token',
        refresh_token: refreshToken,
        client_id: config.clientId
      })
    )
    return accessToken!
  } catch (e) {
    if ((e as Error & { code?: string }).code === 'invalid_grant') {
      logout()
      throw new NotLoggedInError()
    }
    throw e
  }
}

export async function getAccessToken(): Promise<string> {
  if (accessToken && Date.now() < expiresAt - 60_000) return accessToken
  refreshing ??= refreshAccessToken().finally(() => (refreshing = null))
  return refreshing
}

export function invalidateAccessToken(): void {
  accessToken = null
  expiresAt = 0
}

function callbackPage(message: string): string {
  return `<!doctype html><html lang="es"><meta charset="utf-8"><title>Mini Spoti</title>
<body style="font-family:Segoe UI,system-ui,sans-serif;background:#121212;color:#fff;display:grid;place-items:center;height:100vh;margin:0">
<p style="font-size:18px">${message}</p></body></html>`
}
