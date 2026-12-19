/* 一起认（/idea_nb_cn/）同域隔离离线缓存 Service Worker */
const STATIC_CACHE = 'ideaNbCn-static-v1'
const AUDIO_CACHE = 'ideaNbCn-audio-v1'
const SCOPE_PREFIX = '/idea_nb_cn/'

self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting())
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(
          names
            .filter(
              (name) =>
                name.toLowerCase().includes('ideanbcn') &&
                name !== STATIC_CACHE &&
                name !== AUDIO_CACHE,
            )
            .map((name) => caches.delete(name)),
        ),
      )
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return

  const url = new URL(req.url)
  if (url.origin !== self.location.origin) return
  if (!url.pathname.startsWith(SCOPE_PREFIX) && url.pathname !== '/idea_nb_cn') return

  // 版本清单永远走网络，避免更新提醒被缓存卡住
  if (url.pathname.endsWith('/versions.json')) return

  // 离线语音 MP3：Cache-First，听过一次即自动离线缓存
  if (url.pathname.includes('/audio/') && url.pathname.endsWith('.mp3')) {
    event.respondWith(
      caches.open(AUDIO_CACHE).then(async (cache) => {
        const cached = await cache.match(req)
        if (cached) return cached
        const res = await fetch(req)
        if (res && res.ok && res.status === 200) {
          cache.put(req, res.clone()).catch(() => {})
        }
        return res
      }),
    )
    return
  }

  // 构建产物与图标贴纸：Cache-First
  if (
    url.pathname.includes('/assets/') ||
    url.pathname.includes('/icons/') ||
    url.pathname.includes('/stickers/')
  ) {
    event.respondWith(
      caches.open(STATIC_CACHE).then(async (cache) => {
        const cached = await cache.match(req)
        if (cached) return cached
        const res = await fetch(req)
        if (res && res.ok && res.status === 200) {
          cache.put(req, res.clone()).catch(() => {})
        }
        return res
      }),
    )
    return
  }

  // 页面入口 HTML：Network-First，断网时回退本地缓存
  if (req.mode === 'navigate' || url.pathname === SCOPE_PREFIX || url.pathname.endsWith('/index.html')) {
    event.respondWith(
      caches.open(STATIC_CACHE).then(async (cache) => {
        try {
          const res = await fetch(req)
          if (res && res.ok && res.status === 200) {
            cache.put(SCOPE_PREFIX, res.clone()).catch(() => {})
          }
          return res
        } catch {
          const fallback = (await cache.match(req)) || (await cache.match(SCOPE_PREFIX))
          if (fallback) return fallback
          throw new Error('offline')
        }
      }),
    )
  }
})
