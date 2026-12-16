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

  it('switches cleanly across all 9 play modes and toggles pinyin visibility live via Settings', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify([{ id: 'v0.2.0', version: '0.2.0', date: '2026-12-16', summary: '9 modes' }]),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    ) as typeof fetch
    const { container, unmount } = mountApp()
    await nextTick()

    // 默认在摘果子视图且显示拼音
    expect(container.querySelector('[data-view="orchard"]')).not.toBeNull()
    expect(container.querySelectorAll('[data-pinyin]').length).toBe(4)

    const select = container.querySelector('[data-play-switch]') as HTMLSelectElement
    expect(select.options.length).toBe(PLAY_OPTIONS.length)
    expect(PLAY_OPTIONS.length).toBe(9)

    // 依次切换到全部 9 个玩法，验证都能正常挂载对应视图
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

    // 切到「喂恐龙」验证无拼音渲染（设置关闭后 play-switch 重新挂载，需重新获取元素）
    const activeSelect = container.querySelector('[data-play-switch]') as HTMLSelectElement
    activeSelect.value = 'dino'
    activeSelect.dispatchEvent(new Event('change'))
    await nextTick()
    expect(container.querySelector('[data-view="dino"]')).not.toBeNull()
    expect(container.querySelectorAll('[data-pinyin]').length).toBe(0)

    // 切到「拼词机」验证滚筒和拉杆存在
    activeSelect.value = 'wheel'
    activeSelect.dispatchEvent(new Event('change'))
    await nextTick()
    expect(container.querySelector('[data-wheel-left]')).not.toBeNull()
    expect(container.querySelector('[data-wheel-right]')).not.toBeNull()
    expect(container.querySelector('[data-wheel-pull]')).not.toBeNull()

    // 切到「拼积木」验证点选 2 块托盘积木后按钮激活
    activeSelect.value = 'blocks'
    activeSelect.dispatchEvent(new Event('change'))
    await nextTick()
    const blocksSubmit = container.querySelector('[data-blocks-submit]') as HTMLButtonElement
    expect(blocksSubmit.disabled).toBe(true)
    const trayBtns = container.querySelectorAll('[data-tray-part]')
    expect(trayBtns.length).toBe(4)
    ;(trayBtns[0] as HTMLButtonElement).click()
    ;(trayBtns[1] as HTMLButtonElement).click()
    await nextTick()
    expect(blocksSubmit.disabled).toBe(false)

    // 切到「萤火虫」验证沙盘渲染
    activeSelect.value = 'trace'
    activeSelect.dispatchEvent(new Event('change'))
    await nextTick()
    expect(container.querySelector('[data-trace-pad]')).not.toBeNull()

    unmount()
  })
})
