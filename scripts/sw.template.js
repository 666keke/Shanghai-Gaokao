// Service worker: the site opens offline and never shows old data while online.
// scripts/build-sw.mjs fills in VERSION and FILES after each build.
const VERSION = '__VERSION__'
const FILES = __FILES__
// The origin is shared with other sites, so only caches with this prefix are ever touched.
const PREFIX = 'shanghai-gaokao-'
const CORE = PREFIX + VERSION
const LOGOS = PREFIX + 'logos'
const BASE = new URL('./', self.location).href
/** How long a slow network may keep a page or the data waiting before the saved copy is used. */
const PATIENCE = 4000

self.addEventListener('install', (event) => {
  // Hashed files can come from the browser's own cache; anything else is asked for again.
  const requests = FILES.map((file) => new Request(BASE + file, { cache: file.startsWith('_next/static/') ? 'default' : 'no-cache' }))
  event.waitUntil(caches.open(CORE).then((cache) => cache.addAll(requests)))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== CORE && k !== LOGOS).map((k) => caches.delete(k)))))
})

/** Saved under the address without its query, which only the page reads. */
const plain = (url) => url.origin + url.pathname

async function savedFirst(request, name) {
  const cache = await caches.open(name)
  const key = plain(new URL(request.url))
  const saved = await cache.match(key)
  if (saved) return saved
  const response = await fetch(request)
  if (response.ok) await cache.put(key, response.clone()).catch(() => {})
  return response
}

async function networkFirst(event) {
  const cache = await caches.open(CORE)
  const key = plain(new URL(event.request.url))
  const network = fetch(event.request).then(async (response) => {
    if (response.ok && !response.redirected) await cache.put(key, response.clone()).catch(() => {})
    return response
  })
  event.waitUntil(network.catch(() => {}))
  const saved = await cache.match(key)
  if (!saved) return network
  const wait = new Promise((resolve) => setTimeout(resolve, PATIENCE, saved))
  return Promise.race([network.catch(() => saved), wait])
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET' || !request.url.startsWith(BASE) || request.headers.has('range')) return
  const path = new URL(request.url).pathname.slice(new URL(BASE).pathname.length)
  if (path.startsWith('_next/static/')) event.respondWith(savedFirst(request, CORE))
  else if (path.startsWith('logos/') || path.startsWith('univ_svg/')) event.respondWith(savedFirst(request, LOGOS))
  else event.respondWith(networkFirst(event))
})
