import { createApp, nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import app from './app.vue'
import { createAppSession } from './session/appSession'

function mountApp() {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const speech = { speak: vi.fn(() => true), cancel: vi.fn() }
  const sound = { play: vi.fn() }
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

  it('toggles pinyin visibility live across views via Settings', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify([{ id: 'v0.1.0', version: '0.1.0', date: '2026-12-16', summary: 'init' }]), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    ) as typeof fetch
    const { container, unmount } = mountApp()
    await nextTick()

    // 默认在摘果子视图且显示拼音
    expect(container.querySelector('[data-view="orchard"]')).not.toBeNull()
    expect(container.querySelectorAll('[data-pinyin]').length).toBe(4)

    // 打开设置并点击「隐藏拼音」
    ;(container.querySelector('[data-open-settings]') as HTMLButtonElement).click()
    await nextTick()
    expect(container.querySelector('[data-settings-view]')).not.toBeNull()
    ;(container.querySelector('[data-pinyin-off]') as HTMLButtonElement).click()
    await nextTick()
    ;(container.querySelector('[data-settings-back]') as HTMLButtonElement).click()
    await nextTick()

    expect(container.querySelectorAll('[data-pinyin]').length).toBe(0)

    // 切换到「魔术窗」确认拼音也已隐藏，且点「变一变」可显示象形故事
    const select = container.querySelector('[data-play-switch]') as HTMLSelectElement
    select.value = 'picto'
    select.dispatchEvent(new Event('change'))
    await nextTick()
    expect(container.querySelector('[data-view="picto"]')).not.toBeNull()
    expect(container.querySelectorAll('[data-pinyin]').length).toBe(0)

    ;(container.querySelector('[data-picto-morph-btn]') as HTMLButtonElement).click()
    await nextTick()
    expect(container.querySelector('.morph-char')).not.toBeNull()

    // 切换到「逛超市」验证货架与购物篮交互
    select.value = 'market'
    select.dispatchEvent(new Event('change'))
    await nextTick()
    expect(container.querySelector('[data-view="market"]')).not.toBeNull()

    const submitBtn = container.querySelector('[data-market-submit]') as HTMLButtonElement
    expect(submitBtn.disabled).toBe(true)

    const shelfBtns = container.querySelectorAll('[data-shelf-tile]')
    expect(shelfBtns.length).toBe(6)
    ;(shelfBtns[0] as HTMLButtonElement).click()
    ;(shelfBtns[1] as HTMLButtonElement).click()
    await nextTick()
    expect(submitBtn.disabled).toBe(false)

    unmount()
  })
})
