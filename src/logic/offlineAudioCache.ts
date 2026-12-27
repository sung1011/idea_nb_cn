import { hanziForScope, type BankScope } from '../data/hanziBank'
import { STATIC_AUDIO_KEYS } from '../data/staticAudioKeys'
import { STORY_SENTENCES } from '../data/storySentences'
import { TRACE_BANK } from '../data/traceBank'

export const AUDIO_CACHE_NAME = 'ideaNbCn-audio-v1'

function normalizedBase(baseUrl?: string): string {
  const raw =
    baseUrl ?? (typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL ? import.meta.env.BASE_URL : '/')
  return raw.endsWith('/') ? raw : `${raw}/`
}

export function registerAppServiceWorker(baseUrl?: string): void {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return
  if (typeof import.meta !== 'undefined' && import.meta.env?.DEV) return
  const root = normalizedBase(baseUrl)
  window.addEventListener(
    'load',
    () => {
      navigator.serviceWorker
        .register(`${root}sw.js`, { scope: root })
        .catch(() => {
          // 受限环境或本地文件协议下静默降级
        })
    },
    { once: true },
  )
}

/**
 * 收集当前分册所需的全部离线 MP3 路径（单字提示/夸奖/纠错、象形故事、数字描红与分册小画书整句）。
 */
export function audioUrlsForScope(scope: BankScope, baseUrl?: string): string[] {
  const root = normalizedBase(baseUrl)
  const keys = new Set<string>()
  const addIfStatic = (key: string) => {
    if (STATIC_AUDIO_KEYS.has(key)) keys.add(key)
  }

  addIfStatic('test_welcome')
  const scopeEntries = hanziForScope(scope)
  const scopeIds = new Set(scopeEntries.map((h) => h.id))
  for (const h of scopeEntries) {
    addIfStatic(`cue_${h.id}`)
    addIfStatic(`win_${h.id}`)
    addIfStatic(`wrong_${h.id}`)
    addIfStatic(`picto_${h.id}`)
  }
  for (const s of STORY_SENTENCES) {
    const targetId = s.tokens[s.defaultBlankIndex]?.hanziId
    if (targetId && scopeIds.has(targetId)) {
      addIfStatic(`story_${s.id}`)
    }
  }
  for (const t of TRACE_BANK) {
    addIfStatic(`cue_${t.id}`)
    addIfStatic(`win_${t.id}`)
  }

  return Array.from(keys)
    .sort()
    .map((key) => `${root}audio/${key}.mp3`)
}

export type PrecacheProgress = {
  done: number
  total: number
  failed: number
}

/**
 * 一键将当前分册语音包预缓存到本应用专属 Cache Storage（ideaNbCn-audio-v1），
 * 方便出门坐车/坐飞机前提前存好，断网也能听清晰女声朗读。
 */
export async function precacheScopeAudio(options: {
  scope: BankScope
  baseUrl?: string
  onProgress?: (progress: PrecacheProgress) => void
  fetchImpl?: typeof fetch
  cachesImpl?: Pick<CacheStorage, 'open'> | null
}): Promise<{ ok: boolean; cached: number; total: number; failed: number }> {
  const urls = audioUrlsForScope(options.scope, options.baseUrl)
  const cachesObj =
    options.cachesImpl !== undefined
      ? options.cachesImpl
      : typeof caches !== 'undefined'
        ? caches
        : null
  const fetchFn = options.fetchImpl ?? (typeof fetch !== 'undefined' ? fetch : null)

  if (!cachesObj || !fetchFn) {
    return { ok: false, cached: 0, total: urls.length, failed: urls.length }
  }

  const cache = await cachesObj.open(AUDIO_CACHE_NAME)
  let done = 0
  let failed = 0
  const total = urls.length
  const BATCH_SIZE = 6

  for (let i = 0; i < urls.length; i += BATCH_SIZE) {
    const batch = urls.slice(i, i + BATCH_SIZE)
    await Promise.all(
      batch.map(async (url) => {
        try {
          const hit = await cache.match(url)
          if (!hit) {
            const res = await fetchFn(url)
            if (res.ok && res.status === 200) {
              await cache.put(url, res)
            } else {
              failed += 1
            }
          }
        } catch {
          failed += 1
        } finally {
          done += 1
          options.onProgress?.({ done, total, failed })
        }
      }),
    )
  }

  return {
    ok: failed < total,
    cached: total - failed,
    total,
    failed,
  }
}
