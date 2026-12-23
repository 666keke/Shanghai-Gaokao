// Draws every app icon from one mark. Run `node scripts/build-icons.mjs` after changing it, and keep
// components/ui/BrandMark.tsx the same. The results are committed; the site build does not run this.
import { writeFileSync } from 'node:fs'
import sharp from 'sharp'

const MARK = `<g stroke-linejoin="round" stroke-width="20"><path d="M256 106 430 193 256 280 82 193Z" fill="#fff" stroke="#fff"/><path d="M140 274 184 296V404H140ZM372 274 328 296V404H372Z" fill="#fff" stroke="#fff"/><path d="M234 321 256 332 278 321V404H234Z" fill="#5b8cff" stroke="#5b8cff"/></g>`

/** `scale` sizes the mark on its 512 tile; `radius` rounds the tile (0 where the system cuts the shape). */
const tile = (scale, radius) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a2a30"/><stop offset="1" stop-color="#0b0b0c"/></linearGradient></defs><rect width="512" height="512" rx="${radius}" fill="url(#g)"/><g transform="translate(256 256) scale(${scale}) translate(-256 -255)">${MARK}</g></svg>`

const png = (svg, size, file) => sharp(Buffer.from(svg), { density: 288 }).resize(size, size).png({ compressionLevel: 9 }).toFile(file)

writeFileSync('app/icon.svg', tile(1.08, 116))
await Promise.all([
  png(tile(1.08, 116), 48, 'app/icon1.png'),
  png(tile(0.92, 0), 180, 'app/apple-icon.png'),
  png(tile(0.96, 116), 192, 'public/icons/icon-192.png'),
  png(tile(0.96, 116), 512, 'public/icons/icon-512.png'),
  // Android may crop to a circle: everything stays inside the middle 80%.
  png(tile(0.78, 0), 512, 'public/icons/icon-maskable-512.png'),
])
