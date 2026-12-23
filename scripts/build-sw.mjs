// After `next build`: writes out/sw.js with the list of files the site needs to open offline.
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'

const all = readdirSync('out', { recursive: true, withFileTypes: true })
  .filter((f) => f.isFile())
  .map((f) => `${f.parentPath}/${f.name}`.slice('out/'.length))

// One file that fails to load would stop the install, so only what the pages need.
const wanted = (f) => !f.startsWith('404') && (
  f.startsWith('_next/static/') || f.startsWith('icons/')
  || f === 'manifest.webmanifest' || f === 'data.min.json' || f === 'details.json'
  || /(^|\/)index\.(html|txt)$/.test(f)
)

const files = all.filter(wanted).sort()
const hash = createHash('sha256')
for (const f of files) hash.update(f).update(readFileSync(`out/${f}`))
// Pages are requested by folder.
const urls = files.map((f) => f.replace(/index\.html$/, ''))

writeFileSync('out/sw.js', readFileSync('scripts/sw.template.js', 'utf8')
  .replace('__VERSION__', hash.digest('hex').slice(0, 12))
  .replace('__FILES__', JSON.stringify(urls)))
console.log(`sw.js: ${urls.length} files, ${(files.reduce((n, f) => n + readFileSync(`out/${f}`).length, 0) / 1e6).toFixed(1)} MB before compression`)
