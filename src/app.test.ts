import { createApp, nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import app from './app.vue'
import { PLAY_OPTIONS } from './logic/playKind'
import { createAppSession } from './session/appSession'

function mountApp() {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const speech = { speak: vi.fn(() => true), cancel: vi.fn(), unlock: vi.fn(), describeVoice: () => 'Test' }
  const sound = { play: vi.fn(), unlock: vi.fn() }
  const session = createAppSession({
    speech,
    sound,
    rng: () => 0.2,
  })
  const instance = createApp(app, { session })
  instance.mount(container)
  return {
    container,
    session,
    speech,
    unmount() {
      instance.unmount()
      container.remove()
    },
  }
}

describe('一起认 app UI flows', () => {
  const originalFetch = globalThis.fetch

  afterEach(() => {
    globalThis.fetch = originalFetch
    localStorage.clear()
    document.body.innerHTML = ''
  })

  it('defaults to trace first, picto second, switches across all 5 modes, and toggles pinyin live', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify([{ id: 'v0.2.1', version: '0.2.1', date: '2026-12-16', summary: '5 modes' }]),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    ) as typeof fetch
    const { container, unmount } = mountApp()
    await nextTick()

    // 默认在首位玩法「🪄 萤火虫」且显示拼音
    expect(container.querySelector('[data-view="trace"]')).not.toBeNull()
    expect(container.querySelector('[data-trace-pad]')).not.toBeNull()
    expect(container.querySelectorAll('[data-pinyin]').length).toBeGreaterThan(0)

    const select = container.querySelector('[data-play-switch]') as HTMLSelectElement
    expect(PLAY_OPTIONS.map((item) => item.id)).toEqual([
      'trace',
      'picto',
      'sand',
      'fish',
      'market',
    ])
    expect(select.options.length).toBe(5)
    expect(select.options[0]?.value).toBe('trace')
    expect(select.options[1]?.value).toBe('picto')

    // 依次切换到全部 5 个玩法，验证都能正常挂载对应视图
    for (const item of PLAY_OPTIONS) {
      select.value = item.id
      select.dispatchEvent(new Event('change'))
      await nextTick()
      expect(container.querySelector(`[data-view="${item.id}"]`)).not.toBeNull()
    }

    // 打开设置并点击「隐藏拼音」
    ;(container.querySelector('[data-open-settings]') as HTMLButtonElement).click()
    await nextTick()
    expect(container.querySelector('[data-settings-view]')).not.toBeNull()
    ;(container.querySelector('[data-pinyin-off]') as HTMLButtonElement).click()
    await nextTick()
    ;(container.querySelector('[data-settings-back]') as HTMLButtonElement).click()
    await nextTick()
    expect(container.querySelectorAll('[data-pinyin]').length).toBe(0)

    // 切到「魔术窗」验证无拼音渲染且「变一变」正常
    const activeSelect = container.querySelector('[data-play-switch]') as HTMLSelectElement
    activeSelect.value = 'picto'
    activeSelect.dispatchEvent(new Event('change'))
    await nextTick()
    expect(container.querySelector('[data-view="picto"]')).not.toBeNull()
    expect(container.querySelectorAll('[data-pinyin]').length).toBe(0)
    ;(container.querySelector('[data-picto-morph-btn]') as HTMLButtonElement).click()
    await nextTick()
    expect(container.querySelector('.morph-char')).not.toBeNull()

    unmount()
  })
})
