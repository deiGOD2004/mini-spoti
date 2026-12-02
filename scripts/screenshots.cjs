// Genera las capturas del README con datos ficticios (sin cuenta real).
// Uso: npm run build && node scripts/screenshots.cjs out/renderer <carpeta-salida>
// Requiere Playwright con Chromium instalado.
const { chromium } = require('playwright')
const http = require('http'), fs = require('fs'), path = require('path')
const root = process.argv[2], out = process.argv[3]
fs.mkdirSync(out, { recursive: true })
const types = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.png': 'image/png' }
const srv = http.createServer((req, res) => {
  let u = decodeURIComponent(req.url.split('?')[0]); if (u === '/') u = '/index.html'
  const f = u.startsWith('/__shots/') ? path.join(out, u.slice(9)) : path.join(root, u)
  fs.readFile(f, (e, d) => { if (e) { res.writeHead(404); return res.end() } res.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); res.end(d) })
}).listen(5199)

// Datos ficticios: ninguna cuenta real.
const mock = (mode, auth) => `
const cover = (a, b) => 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + a + '"/><stop offset="1" stop-color="' + b + '"/></linearGradient></defs><rect width="300" height="300" fill="url(#g)"/><circle cx="210" cy="90" r="60" fill="#fff" fill-opacity=".18"/></svg>');
const C = [cover('#ff7a59','#7b2ff7'), cover('#00c6ff','#0072ff'), cover('#f7971e','#ffd200'), cover('#11998e','#38ef7d'), cover('#ee0979','#ff6a00'), cover('#8e2de2','#4a00e0'), cover('#232526','#606c88'), cover('#fc5c7d','#6a82fb')];
const img = (i) => [{ url: C[i % C.length], width: 300 }];
const tr = (n, a, i) => ({ id: 't' + i, uri: 'spotify:track:t' + i, name: n, type: 'track', duration_ms: 214000, artists: [{ name: a }], album: { name: 'Álbum', images: img(i) } });
const tracks = [['Luces de neón','Aurora Vidal'],['Kilómetro cero','Los Faros'],['Marea alta','Nube Norte'],['Café a las tres','Lía Duarte'],['Ciudad dormida','Polar'],['Volver a empezar','Aurora Vidal'],['Carretera 9','Los Faros'],['Siete vidas','Mar de Fondo'],['Último tren','Polar']].map((t, i) => tr(t[0], t[1], i));
const pl = (id, name, owner, i) => ({ id, uri: 'spotify:playlist:' + id, name, type: 'playlist', images: img(i), collaborative: false, owner: { id: owner, display_name: owner === 'me' ? 'Yo' : 'Spotify' } });
const routes = {
  '/me': { id: 'me' },
  '/me/player?additional_types=episode': { is_playing: true, progress_ms: 92000, currently_playing_type: 'track', item: tracks[0], context: { uri: 'spotify:playlist:p1' } },
  '/me/playlists?limit=50': { items: [pl('p1','Para programar','me',0), pl('p2','Domingo tranquilo','me',3), pl('p3','Viaje en carretera','me',4), pl('p4','Lo-fi para estudiar','spotify',5), pl('p5','Indie en español','spotify',1), pl('p6','Clásicos del rock','me',6), pl('p7','Gym','me',2)], next: null },
  '/playlists/p1/items?limit=50&additional_types=track': { items: tracks.map((t) => ({ item: t })), next: null }
};
let settings = { mode: '${mode}', sizes: { compact: { w: 320, h: 90 }, expanded: { w: 320, h: 480 } }, opacity: 100, alwaysOnTop: true, mediaShortcuts: false };
window.mini = {
  auth: { status: async () => (${JSON.stringify(auth)}), login: async () => ({ ok: true }), logout: async () => {}, setClientId: async () => ({ ok: true }), onChange: () => () => {} },
  spotify: { request: async (m, p) => ({ status: 200, data: routes[p] }), onPlayerChanged: () => () => {} },
  settings: { get: async () => settings, onChange: () => () => {} },
  win: { setMode: async () => {}, setOpacity: async () => {}, setAlwaysOnTop: async () => {}, hide: async () => {}, quit: async () => {} }
};`

const loggedIn = { loggedIn: true, hasClientId: true, redirectUri: 'http://127.0.0.1:8888/callback' }
const noClient = { loggedIn: false, hasClientId: false, redirectUri: 'http://127.0.0.1:8888/callback' }

;(async () => {
  const b = await chromium.launch()
  const raw = async (name, mode, w, h, auth, act) => {
    const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 2 })
    p.on('pageerror', (e) => console.log('ERR', e.message))
    await p.addInitScript(mock(mode, auth))
    await p.goto('http://127.0.0.1:5199/')
    await p.waitForTimeout(700)
    if (act) await act(p)
    await p.screenshot({ path: `${out}/raw-${name}.png`, omitBackground: true })
    await p.close()
  }
  await raw('compact', 'compact', 320, 90, loggedIn)
  await raw('expanded', 'expanded', 320, 480, loggedIn)
  await raw('detail', 'expanded', 320, 480, loggedIn, async (p) => { await p.click('text=Para programar'); await p.waitForTimeout(500) })
  await raw('setup', 'compact', 320, 90, noClient)

  // Composición: ventana sobre un fondo de escritorio con desenfoque tipo acrílico.
  const compose = async (name, wins, W, H) => {
    const p = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 2 })
    const items = wins.map(([f, x, y, w, h]) => `
      <div class="win" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px"><img src="http://127.0.0.1:5199/__shots/raw-${f}.png"></div>`).join('')
    await p.setContent(`<style>
      body{margin:0;width:${W}px;height:${H}px;overflow:hidden;
        background:radial-gradient(circle at 20% 30%,#3a7bd5 0,transparent 45%),radial-gradient(circle at 80% 70%,#c471ed 0,transparent 45%),radial-gradient(circle at 60% 10%,#12c2e9 0,transparent 40%),#1b1f3b}
      .win{position:absolute;border-radius:8px;overflow:hidden;backdrop-filter:blur(28px) saturate(1.3);
        box-shadow:0 18px 50px rgba(0,0,0,.45),0 0 0 1px rgba(255,255,255,.08)}
      .win img{display:block;width:100%;height:100%}
    </style>${items}`)
    await p.waitForTimeout(300)
    await p.screenshot({ path: `${out}/${name}.png` })
    await p.close()
  }
  await compose('compact', [['compact', 40, 40, 320, 90]], 400, 170)
  await compose('expanded', [['expanded', 40, 40, 320, 480], ['detail', 400, 40, 320, 480]], 760, 560)
  await compose('setup', [['setup', 40, 40, 320, 90]], 400, 170)
  await b.close(); srv.close()
})()
