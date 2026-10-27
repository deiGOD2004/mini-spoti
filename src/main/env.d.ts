/// <reference types="electron-vite/node" />

interface ImportMetaEnv {
  readonly SPOTIFY_CLIENT_ID?: string
  readonly SPOTIFY_REDIRECT_PORT?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
