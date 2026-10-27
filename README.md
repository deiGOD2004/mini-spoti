# Mini Spoti

Mini reproductor flotante de Spotify para Windows 11 (x64). Muestra solo tu biblioteca guardada: playlists, álbumes y canciones que te gustan.

## 1. Crear la app en Spotify

1. Entra a <https://developer.spotify.com/dashboard> y crea una app.
2. En **Redirect URIs** agrega exactamente: `http://127.0.0.1:8888/callback`
   (Spotify ya no acepta `localhost`; tiene que ser la IP de loopback).
3. En **APIs used** marca **Web API**.
4. Copia el **Client ID**. No necesitas el client secret: la app usa PKCE.

Requisitos actuales de Spotify (desde febrero de 2026, apps en modo desarrollo):
- La cuenta dueña de la app necesita **Premium**, y controlar la reproducción también exige Premium.
- Máximo 5 usuarios por app; si otra cuenta la va a usar, agrégala en **User Management**.

## 2. Configurar

```bash
copy .env.example .env   # y pega tu Client ID en SPOTIFY_CLIENT_ID
npm install
npm run dev              # modo desarrollo
```

Si cambias el puerto en `SPOTIFY_REDIRECT_PORT`, cambia también la Redirect URI en el dashboard.

## 3. Generar el instalador (en Windows)

```bash
npm run dist
```

Genera en `dist/`:
- `Mini-Spoti-Setup-1.0.0.exe` (instalador)
- `Mini-Spoti-Portable-1.0.0.exe` (portable)

El Client ID del `.env` queda incluido al compilar. También puedes poner un `.env` junto al `.exe` (o en `%APPDATA%\mini-spoti\`) y tiene prioridad.

## Uso

| Acción | Cómo |
| --- | --- |
| Mostrar / ocultar | `Ctrl+Alt+S` o clic en el ícono de la bandeja |
| Ver biblioteca | Botón ▲ (modo expandido) |
| Fijar siempre encima | Botón del alfiler o menú de la bandeja |
| Opacidad (60–100 %) | Botón de la gota |
| Atajos de reproducción | Se activan en el menú de la bandeja: `Ctrl+Alt+Espacio`, `Ctrl+Alt+→`, `Ctrl+Alt+←` (vienen apagados porque las teclas multimedia ya funcionan con Spotify) |
| Iniciar con Windows / Cerrar sesión / Salir | Menú de la bandeja |

La ventana se arrastra desde la barra superior y las zonas vacías. La lista de la biblioteca no arrastra para poder hacer scroll.

## Notas

- Mini Spoti controla un Spotify que ya esté abierto (PC, móvil, etc.); no reproduce audio por sí mismo. Si no hay ningún dispositivo activo, usa el primero disponible.
- Spotify solo devuelve las canciones de playlists **tuyas o colaborativas**. Las playlists que sigues se pueden reproducir completas, pero no listar canción por canción.
- Podcasts, episodios y audiolibros se filtran. Si suena un episodio, verás "Contenido no compatible".
- "Siempre encima" usa el nivel `screen-saver`: queda sobre apps en pantalla completa sin bordes, pero no sobre juegos en pantalla completa exclusiva.
- El refresh token se guarda cifrado con `safeStorage` (DPAPI de Windows) en `%APPDATA%\mini-spoti\auth.bin`.
