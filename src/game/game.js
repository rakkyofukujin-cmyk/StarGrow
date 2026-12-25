import { LIGHT_HAND_LEVELS, STAGES } from './balance.js'

// 状態の意味：
//   sparkles       手持ちのきらめき（購入すると減る）
//   totalSparkles  集めたきらめきの累計（減らない。成長はこちらで決まる）
//   stage          成長段階（1〜5）
//   lightHandLevel ひかりの手のレベル（0は未購入）
export function createInitialState() {
  return { sparkles: 0, totalSparkles: 0, stage: 1, lightHandLevel: 0 }
}

export function stageForTotal(totalSparkles) {
  return STAGES.findLastIndex((stage) => totalSparkles >= stage.requiredTotal) + 1
}

export function gainPerTap(state) {
  return LIGHT_HAND_LEVELS[state.lightHandLevel].gainPerTap
}

export function tapStar(state) {
  const gain = gainPerTap(state)
  const totalSparkles = state.totalSparkles + gain
  return {
    ...state,
    sparkles: state.sparkles + gain,
    totalSparkles,
    // 数値調整で必要量が増えても、一度育った星は小さくならない
    stage: Math.max(state.stage, stageForTotal(totalSparkles)),
  }
}

// 次の段階までの情報。最終段階なら null。
export function nextStageProgress(state) {
  const next = STAGES[state.stage]
  if (!next) return null
  const start = STAGES[state.stage - 1].requiredTotal
  const ratio = (state.totalSparkles - start) / (next.requiredTotal - start)
  return {
    remaining: next.requiredTotal - state.totalSparkles,
    ratio: Math.min(1, Math.max(0, ratio)),
  }
}

// 次に買えるひかりの手。最大レベルなら null。
export function nextLightHand(state) {
  return LIGHT_HAND_LEVELS[state.lightHandLevel + 1] ?? null
}

export function canBuyLightHand(state) {
  const next = nextLightHand(state)
  return next !== null && state.sparkles >= next.cost
}

export function buyLightHand(state) {
  if (!canBuyLightHand(state)) return state
  return {
    ...state,
    sparkles: state.sparkles - nextLightHand(state).cost,
    lightHandLevel: state.lightHandLevel + 1,
  }
}
