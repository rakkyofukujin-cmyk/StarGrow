// オフラインでも遊べるように、アプリのファイル一式をキャッシュする。
// VERSION と FILES はビルド時に pwa/vite-plugin-service-worker.js が埋め込む。
// セーブデータ（localStorage）には触らない。
const VERSION = '__VERSION__'
const FILES = ['__FILES__']

// github.ioは他のプロジェクトとキャッシュを共有するので、自分の分だけを名前で見分ける
const CACHE_PREFIX = 'stargrow-'
const CACHE_NAME = CACHE_PREFIX + VERSION
const APP_URL = self.registration.scope

self.addEventListener('install', (event) => {
  // HTTPキャッシュに残った古いファイルを混ぜないよう、必ずサーバーから取り直す
  const requests = FILES.map((file) => new Request(new URL(file, APP_URL), { cache: 'reload' }))
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(requests)))
})

// skipWaitingは使わない。遊んでいる途中で古いファイルを消さず、次に開いたときに新しい版へ切り替える
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((names) =>
      Promise.all(
        names
          .filter((name) => name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME)
          .map((name) => caches.delete(name)),
      ),
    ),
  )
})

async function respond(request) {
  const url = new URL(request.url)
  url.search = ''
  url.hash = ''
  if (url.href === new URL('index.html', APP_URL).href) url.href = APP_URL
  const cache = await caches.open(CACHE_NAME)
  return (await cache.match(url.href, { ignoreVary: true })) ?? fetch(request)
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method === 'GET' && request.url.startsWith(APP_URL)) event.respondWith(respond(request))
})
