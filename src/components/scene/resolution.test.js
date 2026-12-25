import { describe, expect, it } from 'vitest'
import { createResolution, renderSettings } from './resolution.js'

// frameSec(細かさ) が1コマの長さになる端末で、sec 秒描いたあとの細かさ
function settle(ratio, frameSec, sec = 20) {
  const next = createResolution(ratio)
  let current = ratio
  for (let now = 0; now < sec; now += frameSec(current)) current = next(now)
  return current
}

describe('描き方の初期設定', () => {
  it('細かい画面の端末でも、描く細かさは1.5倍までにする', () => {
    expect(renderSettings(3, 'Apple GPU')).toEqual({ antialias: true, pixelRatio: 1.5 })
    expect(renderSettings(1, 'ANGLE (Intel, Mesa Intel(R) UHD Graphics)')).toEqual({ antialias: true, pixelRatio: 1 })
  })

  it('GPUのない環境では、細かさを下げて軽くする', () => {
    for (const name of ['ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device), SwiftShader driver)', 'llvmpipe (LLVM 15.0.7, 256 bits)']) {
      expect(renderSettings(2, name).antialias).toBe(false)
      expect(renderSettings(2, name).pixelRatio).toBeLessThan(1)
    }
  })
})

describe('画面の細かさの自動調整', () => {
  it('間に合っている端末では変えない', () => {
    expect(settle(2, () => 1 / 60)).toBe(2)
  })

  it('間に合わない端末では、間に合うところまで下げる', () => {
    const ratio = settle(2, (current) => 0.01 * current ** 2)
    expect(ratio).toBeLessThan(2)
    expect(0.01 * ratio ** 2).toBeLessThanOrEqual(1 / 40)
  })

  it('とても遅い端末でも、1より粗くはしない', () => {
    expect(settle(2, (current) => 0.05 * current ** 2)).toBe(1)
    expect(settle(1, () => 0.1)).toBe(1)
  })

  it('下げても速くならなければ、もとの細かさに戻す', () => {
    expect(settle(2, () => 1 / 30)).toBe(2)
  })

  it('画面を切り替えて止まっていた間は数えない', () => {
    const next = createResolution(2)
    for (let i = 0; i < 200; i += 1) expect(next(i * 5)).toBe(2)
  })
})
