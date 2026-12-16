import { describe, expect, it, vi } from 'vitest'
import { ACKED_VERSION_KEY, stripReloadParam, withReloadParam } from '../logic/appVersion'
import { createVersionChecker } from './useAppVersions'

function makeStorage(initial: Record<string, string> = {}) {
  const map = new Map<string, string>(Object.entries(initial))
  return {
    map,
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value)
    },
    removeItem: (key: string) => {
      map.delete(key)
    },
  }
}

describe('useAppVersions cache-clearing update flow', () => {
  it('clears Cache Storage, Service Workers, sessionStorage, acked version, revalidates HTML, and preserves game progress', async () => {
    const storage = makeStorage({
      'ideaNbCn.v1': '{"unlockedStickers":["star"]}',
      [ACKED_VERSION_KEY]: '0.1.0',
    })
    const deletedCaches: string[] = []
    const unregistered = vi.fn().mockResolvedValue(true)
    const sessionClear = vi.fn()
    const fetched: { url: string; cache?: RequestCache }[] = []
    const replace = vi.fn()

    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      fetched.push({ url, cache: init?.cache })
      if (url.includes('versions.json')) {
        return new Response(
          JSON.stringify([
            { id: 'v0.1.2', version: '0.1.2', date: '2026-12-16', summary: '清空缓存更新' },
          ]),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        )
      }
      return new Response('<html></html>', { status: 200 })
    })

    const checker = createVersionChecker({
      buildVersion: '0.1.0',
      baseUrl: '/idea_nb_cn/',
      fetch: fetchMock,
      now: () => 1734300000000,
      storage,
      sessionStorage: { clear: sessionClear },
      caches: {
        keys: async () => ['workbox-precache', 'runtime-v1'],
        delete: async (key) => {
          deletedCaches.push(key)
          return true
        },
      },
      serviceWorker: {
        getRegistrations: async () => [{ unregister: unregistered }],
      },
      locationHref: () => 'https://sung1011.github.io/idea_nb_cn/',
      replace,
      replaceState: vi.fn(),
    })

    await checker.refresh()
    expect(checker.pending.value).toHaveLength(1)
    expect(checker.pending.value[0]!.version).toBe('0.1.2')

    // 连续触发两次，只会清理并刷新一次
    const first = checker.applyUpdate()
    const second = checker.applyUpdate()
    await Promise.all([first, second])

    expect(deletedCaches).toEqual(['workbox-precache', 'runtime-v1'])
    expect(unregistered).toHaveBeenCalledTimes(1)
    expect(sessionClear).toHaveBeenCalledTimes(1)
    expect(storage.map.has(ACKED_VERSION_KEY)).toBe(false)
    // 保留贴纸与本机游戏存档
    expect(storage.map.get('ideaNbCn.v1')).toBe('{"unlockedStickers":["star"]}')

    // 强制以 cache: 'reload' 刷新入口页
    expect(fetched.some((req) => req.url === '/idea_nb_cn/' && req.cache === 'reload')).toBe(true)
    expect(
      fetched.some((req) => req.url === '/idea_nb_cn/index.html' && req.cache === 'reload'),
    ).toBe(true)

    // 带防缓存时间戳和目标版本号重载
    expect(replace).toHaveBeenCalledTimes(1)
    expect(replace).toHaveBeenCalledWith(
      'https://sung1011.github.io/idea_nb_cn/?_reload=1734300000000&_v=0.1.2',
    )
  })

  it('adds and cleanly strips both _reload and _v params', () => {
    const tagged = withReloadParam('https://sung1011.github.io/idea_nb_cn/', 12345, '0.1.2')
    expect(tagged).toBe('https://sung1011.github.io/idea_nb_cn/?_reload=12345&_v=0.1.2')
    expect(stripReloadParam(tagged)).toBe('/idea_nb_cn/')
    expect(stripReloadParam('https://sung1011.github.io/idea_nb_cn/')).toBeNull()
  })
})
