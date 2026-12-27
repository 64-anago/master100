import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// ビルドした全ファイルを最初に保存する Service Worker を作る（オフライン用）
const serviceWorker = () => ({
  name: 'service-worker',
  apply: 'build',
  generateBundle(_, bundle) {
    const pub = readdirSync('public', { recursive: true })
      .map((f) => f.replaceAll('\\', '/'))
      .filter((f) => statSync(`public/${f}`).isFile() && !f.endsWith('.DS_Store'))
    const files = [...new Set(['./', 'index.html', ...Object.keys(bundle), ...pub])]
    const hash = createHash('sha256')
    for (const f of Object.values(bundle)) hash.update(f.code ?? f.source)
    for (const f of pub) hash.update(readFileSync(`public/${f}`))
    this.emitFile({
      type: 'asset',
      fileName: 'sw.js',
      source: `const PREFIX = 'hyakunin-'
const CACHE = PREFIX + '${hash.digest('hex').slice(0, 10)}'
const FILES = ${JSON.stringify(files)}
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES))))
self.addEventListener('activate', (e) => e.waitUntil(caches.keys()
  .then((keys) => Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k))))
  .then(() => self.clients.claim())))
// Safari の音声再生は一部分だけ（Range）を要求するので、保存した音声を切り出して返す
async function partial(request, hit) {
  const m = /bytes=(\\d*)-(\\d*)/.exec(request.headers.get('range') || '')
  if (!m) return hit
  const blob = await hit.blob()
  const start = m[1] ? Number(m[1]) : blob.size - Number(m[2])
  const end = m[1] && m[2] ? Math.min(Number(m[2]), blob.size - 1) : blob.size - 1
  return new Response(blob.slice(start, end + 1), {
    status: 206,
    headers: {
      'Content-Type': hit.headers.get('Content-Type') || 'audio/mp4',
      'Content-Range': 'bytes ' + start + '-' + end + '/' + blob.size,
      'Content-Length': String(end - start + 1),
    },
  })
}
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return
  e.respondWith(caches.open(CACHE)
    .then((c) => c.match(e.request, { ignoreSearch: true, ignoreVary: true }))
    .then((hit) => (hit ? partial(e.request, hit) : fetch(e.request))))
})
`,
    })
  },
})

export default defineConfig({ base: './', plugins: [react(), tailwindcss(), serviceWorker()] })
