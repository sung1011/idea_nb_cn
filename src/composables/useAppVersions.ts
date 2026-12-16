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

export type VersionFetch = (url: string, init?: RequestInit) => Promise<Response>
export type VersionReloader = (href: string) => void

export type CacheStorageLike = {
  keys(): Promise<string[]>
  delete(cacheName: string): Promise<boolean>
}

export type ServiceWorkerContainerLike = {
  getRegistrations(): Promise<readonly { unregister(): Promise<boolean> }[]>
}

function pendingSignature(groups: VersionGroup[]): string {
  return groups.map((group) => `${group.version}|${group.date}|${group.summaries.join('\n')}`).join(';;')
}

export function createVersionChecker(options: {
  buildVersion: string
  baseUrl?: string
  fetch?: VersionFetch
  now?: () => number
  storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
  sessionStorage?: Pick<Storage, 'clear'> | null
  caches?: CacheStorageLike | null
  serviceWorker?: ServiceWorkerContainerLike | null
  locationHref?: () => string
  replace?: VersionReloader
  replaceState?: (url: string) => void
  clearTimeoutMs?: number
}) {
  const buildVersion = options.buildVersion
  const baseUrl = options.baseUrl ?? (typeof import.meta !== 'undefined' ? import.meta.env.BASE_URL : '/')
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
        ? caches
        : null
  const serviceWorkerImpl =
    options.serviceWorker !== undefined
      ? options.serviceWorker
      : typeof navigator !== 'undefined' && 'serviceWorker' in navigator
        ? navigator.serviceWorker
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

  async function clearCaches(targetVersion?: string) {
    const tasks: Promise<unknown>[] = []

    // 1. 清空浏览器 Cache Storage
    if (cachesImpl) {
      tasks.push(
        cachesImpl
          .keys()
          .then((keys) => Promise.all(keys.map((key) => cachesImpl.delete(key))))
          .catch(() => undefined),
      )
    }

    // 2. 注销可能残留的 Service Worker
    if (serviceWorkerImpl && typeof serviceWorkerImpl.getRegistrations === 'function') {
      tasks.push(
        serviceWorkerImpl
          .getRegistrations()
          .then((regs) => Promise.all(regs.map((reg) => reg.unregister())))
          .catch(() => undefined),
      )
    }

    // 3. 清空会话缓存与旧版本已读标记（保留孩子的贴纸册与本机设置）
    try {
      sessionStorageImpl?.clear()
    } catch {
      // ignore
    }
    clearAcked(storage)

    // 4. 强制刷新浏览器 HTTP 缓存中的入口 HTML，避免旧版 index.html 被复用
    const root = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`
    const revalidateUrls = [root, `${root}index.html`, versionsUrl(baseUrl, now())]
    if (targetVersion) {
      revalidateUrls.push(`${root}?_v=${encodeURIComponent(targetVersion)}`)
    }
    for (const url of revalidateUrls) {
      tasks.push(
        fetchImpl(url, { cache: 'reload' }).catch(() => undefined),
      )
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
