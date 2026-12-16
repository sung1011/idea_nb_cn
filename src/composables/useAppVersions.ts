import { onMounted, onUnmounted, ref } from 'vue'
import {
  ACKED_VERSION_KEY,
  clearAcked,
  groupVersions,
  parseVersions,
  pendingGroups,
  stripReloadParam,
  versionsUrl,
  withReloadParam,
  writeAcked,
  type VersionGroup,
} from '../logic/appVersion'

export const POLL_MS = 60_000
export const CLEAR_CACHE_TIMEOUT_MS = 1_800

const APP_KEY_PREFIXES = ['ideaNbCn.', 'idea_nb_cn.', 'idea-nb-cn.'] as const

export type VersionFetch = (url: string, init?: RequestInit) => Promise<Response>
export type VersionReloader = (href: string) => void

export type CacheBucketLike = {
  keys(): Promise<readonly { url: string }[]>
  delete(request: { url: string } | string): Promise<boolean>
}

export type CacheStorageLike = {
  keys(): Promise<string[]>
  open(cacheName: string): Promise<CacheBucketLike>
  delete(cacheName: string): Promise<boolean>
}

export type ServiceWorkerRegLike = {
  scope?: string
  unregister(): Promise<boolean>
}

export type ServiceWorkerContainerLike = {
  getRegistrations(): Promise<readonly ServiceWorkerRegLike[]>
}

export type SessionStorageLike = Pick<Storage, 'length' | 'key' | 'removeItem'>

function pendingSignature(groups: VersionGroup[]): string {
  return groups.map((group) => `${group.version}|${group.date}|${group.summaries.join('\n')}`).join(';;')
}

export function normalizeScopePath(baseUrl: string): string {
  const withLead = baseUrl.startsWith('/') ? baseUrl : `/${baseUrl}`
  return withLead.endsWith('/') ? withLead : `${withLead}/`
}

export function isUrlInAppScope(rawUrl: string, scopePath: string, origin: string): boolean {
  try {
    const parsed = new URL(rawUrl, origin)
    if (parsed.origin !== origin) return false
    const bare = scopePath.length > 1 ? scopePath.slice(0, -1) : scopePath
    return parsed.pathname === bare || parsed.pathname.startsWith(scopePath)
  } catch {
    return false
  }
}

export function isAppCacheName(cacheName: string): boolean {
  const lower = cacheName.toLowerCase()
  return lower.includes('idea_nb_cn') || lower.includes('idea-nb-cn') || lower.includes('ideanbcn')
}

export function isAppScopedKey(key: string): boolean {
  return APP_KEY_PREFIXES.some((prefix) => key.startsWith(prefix))
}

export function createVersionChecker(options: {
  buildVersion: string
  baseUrl?: string
  fetch?: VersionFetch
  now?: () => number
  storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
  sessionStorage?: SessionStorageLike | null
  caches?: CacheStorageLike | null
  serviceWorker?: ServiceWorkerContainerLike | null
  locationHref?: () => string
  replace?: VersionReloader
  replaceState?: (url: string) => void
  clearTimeoutMs?: number
}) {
  const buildVersion = options.buildVersion
  const baseUrl = options.baseUrl ?? (typeof import.meta !== 'undefined' ? import.meta.env.BASE_URL : '/')
  const scopePath = normalizeScopePath(baseUrl)
  const fetchImpl = options.fetch ?? fetch
  const now = options.now ?? Date.now
  const storage = options.storage ?? localStorage
  const sessionStorageImpl =
    options.sessionStorage !== undefined
      ? options.sessionStorage
      : typeof sessionStorage !== 'undefined'
        ? sessionStorage
        : null
  const cachesImpl =
    options.caches !== undefined
      ? options.caches
      : typeof caches !== 'undefined'
        ? (caches as unknown as CacheStorageLike)
        : null
  const serviceWorkerImpl =
    options.serviceWorker !== undefined
      ? options.serviceWorker
      : typeof navigator !== 'undefined' && 'serviceWorker' in navigator
        ? (navigator.serviceWorker as unknown as ServiceWorkerContainerLike)
        : null
  const locationHref = options.locationHref ?? (() => window.location.href)
  const replace = options.replace ?? ((href: string) => window.location.replace(href))
  const replaceState =
    options.replaceState ?? ((url: string) => window.history.replaceState(null, '', url))
  const clearTimeoutMs = options.clearTimeoutMs ?? CLEAR_CACHE_TIMEOUT_MS

  const pending = ref<VersionGroup[]>([])
  const history = ref<VersionGroup[]>([])
  const updating = ref(false)

  async function refresh() {
    try {
      const response = await fetchImpl(versionsUrl(baseUrl, now()), { cache: 'no-store' })
      if (!response.ok) return
      const data: unknown = await response.json()
      if (!Array.isArray(data)) return
      const groups = groupVersions(parseVersions(data))
      history.value = groups
      const next = pendingGroups(groups, buildVersion)
      if (pendingSignature(pending.value) === pendingSignature(next)) return
      pending.value = next
    } catch {
      // 离线或坏数据静默跳过
    }
  }

  function markRunningBuild() {
    writeAcked(storage, buildVersion)
  }

  function stripReload() {
    if (typeof window === 'undefined') return
    const next = stripReloadParam(locationHref())
    if (next) replaceState(next)
  }

  function currentOrigin(): string {
    try {
      return new URL(locationHref()).origin
    } catch {
      return 'https://localhost'
    }
  }

  async function clearScopedCacheStorage(origin: string) {
    if (!cachesImpl) return
    const cacheNames = await cachesImpl.keys()
    await Promise.all(
      cacheNames.map(async (cacheName) => {
        // 明确属于本应用的独立缓存桶直接删桶
        if (isAppCacheName(cacheName)) {
          await cachesImpl.delete(cacheName)
          return
        }
        // 其他共享缓存桶：逐条检查 URL，仅删除属于 /idea_nb_cn/ 路径下的条目
        const bucket = await cachesImpl.open(cacheName)
        const requests = await bucket.keys()
        const matched = requests.filter((req) => isUrlInAppScope(req.url, scopePath, origin))
        if (matched.length === 0) return
        await Promise.all(matched.map((req) => bucket.delete(req)))
        // 仅当桶内原本所有条目都属于本应用时，才一并删掉空桶
        if (matched.length === requests.length) {
          await cachesImpl.delete(cacheName)
        }
      }),
    )
  }

  async function clearScopedServiceWorkers(origin: string) {
    if (!serviceWorkerImpl || typeof serviceWorkerImpl.getRegistrations !== 'function') return
    const regs = await serviceWorkerImpl.getRegistrations()
    const scoped = regs.filter(
      (reg) => typeof reg.scope === 'string' && isUrlInAppScope(reg.scope, scopePath, origin),
    )
    await Promise.all(scoped.map((reg) => reg.unregister()))
  }

  function clearScopedSessionStorage() {
    if (!sessionStorageImpl) return
    try {
      const toRemove: string[] = []
      for (let i = 0; i < sessionStorageImpl.length; i += 1) {
        const key = sessionStorageImpl.key(i)
        if (key && isAppScopedKey(key)) {
          toRemove.push(key)
        }
      }
      for (const key of toRemove) {
        sessionStorageImpl.removeItem(key)
      }
    } catch {
      // ignore
    }
  }

  async function clearCaches(targetVersion?: string) {
    const origin = currentOrigin()
    const tasks: Promise<unknown>[] = [
      clearScopedCacheStorage(origin).catch(() => undefined),
      clearScopedServiceWorkers(origin).catch(() => undefined),
    ]

    // 仅清理本应用的 sessionStorage 键与旧版本已读标记，不碰同域其他应用，也不删贴纸与设置
    clearScopedSessionStorage()
    clearAcked(storage)

    // 仅强制刷新本应用路径（/idea_nb_cn/）入口 HTML 与 versions.json 的 HTTP 缓存
    const revalidateUrls = [scopePath, `${scopePath}index.html`, versionsUrl(baseUrl, now())]
    if (targetVersion) {
      revalidateUrls.push(`${scopePath}?_v=${encodeURIComponent(targetVersion)}`)
    }
    for (const url of revalidateUrls) {
      tasks.push(fetchImpl(url, { cache: 'reload' }).catch(() => undefined))
    }

    await Promise.allSettled(tasks)
  }

  async function applyUpdate() {
    if (updating.value) return
    updating.value = true
    const targetVersion = pending.value[0]?.version
    try {
      await Promise.race([
        clearCaches(targetVersion),
        new Promise<void>((resolve) => {
          setTimeout(resolve, clearTimeoutMs)
        }),
      ])
    } catch {
      // 忽略清理异常，继续强制刷新到新版本
    }
    replace(withReloadParam(locationHref(), now(), targetVersion))
  }

  return {
    buildVersion,
    pending,
    history,
    updating,
    ackKey: ACKED_VERSION_KEY,
    refresh,
    markRunningBuild,
    stripReload,
    clearCaches,
    applyUpdate,
  }
}

export function useAppVersions() {
  const checker = createVersionChecker({
    buildVersion: __APP_VERSION__,
  })
  let timer = 0

  function stopPolling() {
    if (timer) {
      window.clearInterval(timer)
      timer = 0
    }
  }

  function startPolling() {
    stopPolling()
    timer = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return
      void checker.refresh()
    }, POLL_MS)
  }

  function onVisibilityChange() {
    if (typeof document === 'undefined') return
    if (document.visibilityState === 'hidden') {
      stopPolling()
    } else {
      void checker.refresh()
      startPolling()
    }
  }

  onMounted(() => {
    checker.stripReload()
    checker.markRunningBuild()
    void checker.refresh()
    if (typeof document === 'undefined' || document.visibilityState !== 'hidden') {
      startPolling()
    }
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVisibilityChange)
    }
  })

  onUnmounted(() => {
    stopPolling()
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  })

  return checker
}
