import { describe, expect, it, vi } from 'vitest'
import { ACKED_VERSION_KEY, stripReloadParam, withReloadParam } from '../logic/appVersion'
import {
  createVersionChecker,
  type CacheBucketLike,
  type CacheStorageLike,
  type SessionStorageLike,
} from './useAppVersions'

function makeStorage(initial: Record<string, string> = {}) {
  const map = new Map<string, string>(Object.entries(initial))
  return {
    map,
    get length() {
      return map.size
    },
    key: (index: number) => Array.from(map.keys())[index] ?? null,
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value)
    },
    removeItem: (key: string) => {
      map.delete(key)
    },
  }
}

function makeFakeCaches(initial: Record<string, string[]>) {
  const buckets = new Map<string, Set<string>>(
    Object.entries(initial).map(([name, urls]) => [name, new Set(urls)]),
  )

  const caches: CacheStorageLike = {
    keys: async () => Array.from(buckets.keys()),
    open: async (name: string): Promise<CacheBucketLike> => {
      const set = buckets.get(name) ?? new Set<string>()
      return {
        keys: async () => Array.from(set).map((url) => ({ url })),
        delete: async (req) => {
          const url = typeof req === 'string' ? req : req.url
          return set.delete(url)
        },
      }
    },
    delete: async (name: string) => buckets.delete(name),
  }

  return { caches, buckets }
}

describe('useAppVersions scoped cache-clearing update flow', () => {
  it('clears ONLY /idea_nb_cn/ caches, SWs, and ideaNbCn.* session keys while leaving sibling apps (e.g. idea10_nb_math) completely untouched', async () => {
    const local = makeStorage({
      'ideaNbCn.v1': '{"unlockedStickers":["star"]}',
      [ACKED_VERSION_KEY]: '0.1.2',
      'idea10Nb.v1': '{"rounds":5}',
      'idea10Nb.ackedVersion': '0.6.28',
    })
    const session = makeStorage({
      'ideaNbCn.temp': '1',
      'idea10Nb.temp': 'keep-me',
      otherSiteKey: 'keep-me-too',
    }) as SessionStorageLike & { map: Map<string, string> }

    const { caches, buckets } = makeFakeCaches({
      'idea-nb-cn-precache': ['https://sung1011.github.io/idea_nb_cn/assets/old.js'],
      'idea10-nb-math-precache': ['https://sung1011.github.io/idea10_nb_math/assets/math.js'],
      'shared-runtime': [
        'https://sung1011.github.io/idea_nb_cn/index.html',
        'https://sung1011.github.io/idea10_nb_math/index.html',
      ],
      'cn-only-anonymous': ['https://sung1011.github.io/idea_nb_cn/stickers/sticker-star.svg'],
    })

    const unregCn = vi.fn().mockResolvedValue(true)
    const unregMath = vi.fn().mockResolvedValue(true)
    const unregRoot = vi.fn().mockResolvedValue(true)

    const fetched: { url: string; cache?: RequestCache }[] = []
    const replace = vi.fn()

    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      fetched.push({ url, cache: init?.cache })
      if (url.includes('versions.json')) {
        return new Response(
          JSON.stringify([
            { id: 'v0.1.3', version: '0.1.3', date: '2026-12-16', summary: '仅清本游戏缓存' },
          ]),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        )
      }
      return new Response('<html></html>', { status: 200 })
    })

    const checker = createVersionChecker({
      buildVersion: '0.1.2',
      baseUrl: '/idea_nb_cn/',
      fetch: fetchMock,
      now: () => 1734300000000,
      storage: local,
      sessionStorage: session,
      caches,
      serviceWorker: {
        getRegistrations: async () => [
          { scope: 'https://sung1011.github.io/idea_nb_cn/', unregister: unregCn },
          { scope: 'https://sung1011.github.io/idea10_nb_math/', unregister: unregMath },
          { scope: 'https://sung1011.github.io/', unregister: unregRoot },
        ],
      },
      locationHref: () => 'https://sung1011.github.io/idea_nb_cn/',
      replace,
      replaceState: vi.fn(),
    })

    await checker.refresh()
    expect(checker.pending.value[0]?.version).toBe('0.1.3')

    // 连续触发两次，只会清理并刷新一次
    await Promise.all([checker.applyUpdate(), checker.applyUpdate()])

    // 1. CacheStorage：仅删除本游戏桶与本游戏条目，兄弟应用毫发无损
    expect(buckets.has('idea-nb-cn-precache')).toBe(false)
    expect(buckets.has('cn-only-anonymous')).toBe(false)
    expect(buckets.has('idea10-nb-math-precache')).toBe(true)
    expect(Array.from(buckets.get('idea10-nb-math-precache')!)).toEqual([
      'https://sung1011.github.io/idea10_nb_math/assets/math.js',
    ])
    expect(buckets.has('shared-runtime')).toBe(true)
    expect(Array.from(buckets.get('shared-runtime')!)).toEqual([
      'https://sung1011.github.io/idea10_nb_math/index.html',
    ])

    // 2. Service Worker：仅注销 /idea_nb_cn/ 作用域，不动 /idea10_nb_math/ 与根路径
    expect(unregCn).toHaveBeenCalledTimes(1)
    expect(unregMath).not.toHaveBeenCalled()
    expect(unregRoot).not.toHaveBeenCalled()

    // 3. sessionStorage & localStorage：仅清本应用临时/已读键，不动本应用贴纸与兄弟应用数据
    expect(session.map.has('ideaNbCn.temp')).toBe(false)
    expect(session.map.get('idea10Nb.temp')).toBe('keep-me')
    expect(session.map.get('otherSiteKey')).toBe('keep-me-too')
    expect(local.map.has(ACKED_VERSION_KEY)).toBe(false)
    expect(local.map.get('ideaNbCn.v1')).toBe('{"unlockedStickers":["star"]}')
    expect(local.map.get('idea10Nb.v1')).toBe('{"rounds":5}')
    expect(local.map.get('idea10Nb.ackedVersion')).toBe('0.6.28')

    // 4. 仅强制刷新本游戏入口 HTML
    expect(fetched.some((req) => req.url === '/idea_nb_cn/' && req.cache === 'reload')).toBe(true)
    expect(
      fetched.some((req) => req.url === '/idea_nb_cn/index.html' && req.cache === 'reload'),
    ).toBe(true)
    expect(fetched.some((req) => req.url.includes('idea10_nb_math'))).toBe(false)

    // 5. 带防缓存参数重载
    expect(replace).toHaveBeenCalledTimes(1)
    expect(replace).toHaveBeenCalledWith(
      'https://sung1011.github.io/idea_nb_cn/?_reload=1734300000000&_v=0.1.3',
    )
  })

  it('adds and cleanly strips both _reload and _v params', () => {
    const tagged = withReloadParam('https://sung1011.github.io/idea_nb_cn/', 12345, '0.1.3')
    expect(tagged).toBe('https://sung1011.github.io/idea_nb_cn/?_reload=12345&_v=0.1.3')
    expect(stripReloadParam(tagged)).toBe('/idea_nb_cn/')
    expect(stripReloadParam('https://sung1011.github.io/idea_nb_cn/')).toBeNull()
  })
})
