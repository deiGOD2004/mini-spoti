import { app } from 'electron'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

export interface AppConfig {
  clientId: string
  port: number
  redirectUri: string
}

function parseEnv(text: string): Record<string, string> {
  const out: Record<string, string> = {}
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/)
    if (m) out[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2')
  }
  return out
}

/**
 * El Client ID se toma, por orden, de un .env junto al .exe (o en userData, o en la
 * carpeta del proyecto en desarrollo), de la variable de entorno, o del .env que había
 * al compilar.
 */
export function loadConfig(): AppConfig {
  const candidates = [
    process.env.PORTABLE_EXECUTABLE_DIR && join(process.env.PORTABLE_EXECUTABLE_DIR, '.env'),
    join(dirname(app.getPath('exe')), '.env'),
    join(app.getPath('userData'), '.env'),
    !app.isPackaged && join(process.cwd(), '.env')
  ].filter((p): p is string => !!p)

  let vars: Record<string, string> = {}
  const found = candidates.find((p) => existsSync(p))
  if (found) {
    try {
      vars = parseEnv(readFileSync(found, 'utf8'))
    } catch {
      // .env ilegible: seguimos con los demás orígenes
    }
  }

  const clientId = (
    vars.SPOTIFY_CLIENT_ID ||
    process.env.SPOTIFY_CLIENT_ID ||
    import.meta.env.SPOTIFY_CLIENT_ID ||
    ''
  ).trim()
  const port =
    Number(
      vars.SPOTIFY_REDIRECT_PORT ||
        process.env.SPOTIFY_REDIRECT_PORT ||
        import.meta.env.SPOTIFY_REDIRECT_PORT
    ) || 8888

  return { clientId, port, redirectUri: `http://127.0.0.1:${port}/callback` }
}
