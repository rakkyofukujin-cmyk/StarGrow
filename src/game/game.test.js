import { describe, expect, it } from 'vitest'
import { LIGHT_HAND_LEVELS, STAGES } from './balance.js'
import {
  buyLightHand,
  canBuyLightHand,
  createInitialState,
  gainPerTap,
  nextLightHand,
  nextStageProgress,
  stageForTotal,
  tapStar,
} from './game.js'

const stateWith = (values) => ({ ...createInitialState(), ...values })

describe('バランス設定', () => {
  it('成長段階は5段階で、必要量は0から始まり増えていく', () => {
    expect(STAGES).toHaveLength(5)
    expect(STAGES[0].requiredTotal).toBe(0)
    for (let i = 1; i < STAGES.length; i += 1) {
      expect(STAGES[i].requiredTotal).toBeGreaterThan(STAGES[i - 1].requiredTotal)
    }
  })

  it('ひかりの手は費用も効果もレベルとともに増える', () => {
    for (let i = 1; i < LIGHT_HAND_LEVELS.length; i += 1) {
      expect(LIGHT_HAND_LEVELS[i].cost).toBeGreaterThan(LIGHT_HAND_LEVELS[i - 1].cost)
      expect(LIGHT_HAND_LEVELS[i].gainPerTap).toBeGreaterThan(LIGHT_HAND_LEVELS[i - 1].gainPerTap)
    }
  })
})

describe('タップ', () => {
  it('最初は1タップで1きらめき', () => {
    expect(tapStar(createInitialState())).toEqual({
      sparkles: 1,
      totalSparkles: 1,
      stage: 1,
      lightHandLevel: 0,
    })
  })

  it.each([
    [0, 1],
    [1, 2],
    [2, 4],
    [3, 8],
  ])('ひかりの手Lv%iなら1タップで%iきらめき', (lightHandLevel, gain) => {
    const next = tapStar(stateWith({ lightHandLevel }))
    expect(next.sparkles).toBe(gain)
    expect(next.totalSparkles).toBe(gain)
  })

  it('元の状態を書き換えない', () => {
    const state = createInitialState()
    tapStar(state)
    expect(state).toEqual(createInitialState())
  })
})

describe('成長', () => {
  it.each([
    [0, 1],
    [49, 1],
    [50, 2],
    [199, 2],
    [200, 3],
    [799, 3],
    [800, 4],
    [2999, 4],
    [3000, 5],
    [999999, 5],
  ])('累計%iなら段階%i', (total, stage) => {
    expect(stageForTotal(total)).toBe(stage)
  })

  it('タップで必要量に届くと段階が上がる', () => {
    expect(tapStar(stateWith({ sparkles: 49, totalSparkles: 49 })).stage).toBe(2)
  })

  it('手持ちではなく累計で育つ', () => {
    expect(tapStar(stateWith({ sparkles: 0, totalSparkles: 199, stage: 2 })).stage).toBe(3)
  })

  it('必要量の調整後も、育った星は小さくならない', () => {
    expect(tapStar(stateWith({ totalSparkles: 10, stage: 3 })).stage).toBe(3)
  })

  it('次段階までの残りと割合を返す', () => {
    expect(nextStageProgress(createInitialState())).toEqual({ remaining: 50, ratio: 0 })
    expect(nextStageProgress(stateWith({ totalSparkles: 125, stage: 2 }))).toEqual({
      remaining: 75,
      ratio: 0.5,
    })
  })

  it('最終段階では次がない', () => {
    expect(nextStageProgress(stateWith({ totalSparkles: 3000, stage: 5 }))).toBeNull()
  })
})

describe('ひかりの手の購入', () => {
  it('費用ぶんの手持ちが減り、累計と段階は減らない', () => {
    const next = buyLightHand(stateWith({ sparkles: 60, totalSparkles: 60, stage: 2 }))
    expect(next).toEqual({ sparkles: 10, totalSparkles: 60, stage: 2, lightHandLevel: 1 })
    expect(gainPerTap(next)).toBe(2)
  })

  it('ちょうどの額で買える', () => {
    expect(canBuyLightHand(stateWith({ sparkles: 50 }))).toBe(true)
  })

  it('足りないと何も変わらない', () => {
    const state = stateWith({ sparkles: 49, totalSparkles: 500 })
    expect(canBuyLightHand(state)).toBe(false)
    expect(buyLightHand(state)).toBe(state)
  })

  it('最大レベルではそれ以上買えない', () => {
    const state = stateWith({ sparkles: 99999, lightHandLevel: 3 })
    expect(nextLightHand(state)).toBeNull()
    expect(buyLightHand(state)).toBe(state)
  })
})
