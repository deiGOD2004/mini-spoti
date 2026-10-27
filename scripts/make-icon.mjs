// Genera el ícono de la app (círculo verde con barras de ecualizador) como PNG 256×256.
import { writeFileSync } from 'node:fs'
import { deflateSync } from 'node:zlib'

const S = 256
const px = Buffer.alloc(S * S * 4)
const bars = [
  { x: 74, h: 70 },
  { x: 112, h: 120 },
  { x: 150, h: 90 }
]

for (let y = 0; y < S; y++) {
  for (let x = 0; x < S; x++) {
    const i = (y * S + x) * 4
    const d = Math.hypot(x - 127.5, y - 127.5)
    const a = Math.max(0, Math.min(1, 124 - d)) // borde suavizado
    if (a <= 0) continue
    const bar = bars.find((b) => x >= b.x && x < b.x + 32 && y <= 188 && y >= 188 - b.h)
    const [r, g, bl] = bar ? [255, 255, 255] : [29, 185, 84]
    px.set([r, g, bl, Math.round(a * 255)], i)
  }
}

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})
const crc = (buf) => {
  let c = 0xffffffff
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
const chunk = (type, data) => {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const td = Buffer.concat([Buffer.from(type), data])
  const c = Buffer.alloc(4)
  c.writeUInt32BE(crc(td))
  return Buffer.concat([len, td, c])
}

const raw = Buffer.alloc(S * (S * 4 + 1))
for (let y = 0; y < S; y++) px.copy(raw, y * (S * 4 + 1) + 1, y * S * 4, (y + 1) * S * 4)
const ihdr = Buffer.alloc(13)
ihdr.writeUInt32BE(S, 0)
ihdr.writeUInt32BE(S, 4)
ihdr.set([8, 6, 0, 0, 0], 8)
const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk('IHDR', ihdr),
  chunk('IDAT', deflateSync(raw)),
  chunk('IEND', Buffer.alloc(0))
])
writeFileSync('resources/icon.png', png)
writeFileSync('build/icon.png', png)
console.log('icon.png generado')
