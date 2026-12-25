import {
  AUTO_COLLECT,
  BLESSING,
  LIGHT_HAND_LEVELS,
  SHOOTING_STARS,
  SHOOTING_STAR_TIMING,
  STAGES,
} from './balance.js'

// 状態の意味：
//   sparkles       手持ちのきらめき（購入すると減る）
//   totalSparkles  集めたきらめきの累計（減らない。成長はこちらで決まる）
//   stage          成長段階（1〜5）
//   lightHandLevel ひかりの手のレベル（0は未購入）
//   totalTaps      星をタップした累計回数（星座の加護はこれで決まる）
//   shootingStars  つかまえた流れ星の回数（種類のidごと。図鑑で使う）
//   autoCollectOwned / autoCollectOn  ちいさな流れ星を解放したか／動かしているか
export function createInitialState() {
  return {
    sparkles: 0,
    totalSparkles: 0,
    stage: 1,
    lightHandLevel: 0,
    totalTaps: 0,
    shootingStars: Object.fromEntries(SHOOTING_STARS.map(({ id }) => [id, 0])),
    autoCollectOwned: false,
    autoCollectOn: false,
  }
}

export function stageForTotal(totalSparkles) {
  return STAGES.findLastIndex((stage) => totalSparkles >= stage.requiredTotal) + 1
}

export function gainPerTap(state) {
  return LIGHT_HAND_LEVELS[state.lightHandLevel].gainPerTap
}

function addSparkles(state, gain) {
  const totalSparkles = state.totalSparkles + gain
  return {
    ...state,
    sparkles: state.sparkles + gain,
    totalSparkles,
    // 数値調整で必要量が増えても、一度育った星は小さくならない
    stage: Math.max(state.stage, stageForTotal(totalSparkles)),
  }
}

export function tapStar(state) {
  const gain = gainPerTap(state)
  const totalTaps = state.totalTaps + 1
  const blessing = totalTaps % BLESSING.everyTaps === 0 ? gain * BLESSING.bonusTaps : 0
  return addSparkles({ ...state, totalTaps }, gain + blessing)
}

// 次の星座の加護までのタップ数
export function tapsUntilBlessing(state) {
  return BLESSING.everyTaps - (state.totalTaps % BLESSING.everyTaps)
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

// 以下2つの random は 0以上1未満の乱数
export function shootingStarDelay(random) {
  const { minDelayMs, maxDelayMs } = SHOOTING_STAR_TIMING
  return minDelayMs + random * (maxDelayMs - minDelayMs)
}

export function pickShootingStar(random) {
  let rest = random * SHOOTING_STARS.reduce((sum, { weight }) => sum + weight, 0)
  return SHOOTING_STARS.find(({ weight }) => (rest -= weight) < 0)
}

export function catchShootingStar(state, { id, bonusTaps, minBonus }) {
  const bonus = Math.max(minBonus, gainPerTap(state) * bonusTaps)
  const shootingStars = { ...state.shootingStars, [id]: state.shootingStars[id] + 1 }
  return addSparkles({ ...state, shootingStars }, bonus)
}

export function canBuyAutoCollect(state) {
  return !state.autoCollectOwned && state.sparkles >= AUTO_COLLECT.cost
}

// 解放したらすぐに集め始める
export function buyAutoCollect(state) {
  if (!canBuyAutoCollect(state)) return state
  return {
    ...state,
    sparkles: state.sparkles - AUTO_COLLECT.cost,
    autoCollectOwned: true,
    autoCollectOn: true,
  }
}

export function toggleAutoCollect(state) {
  return state.autoCollectOwned ? { ...state, autoCollectOn: !state.autoCollectOn } : state
}

// 1秒ぶんの自動収集
export function autoCollect(state) {
  return state.autoCollectOn ? addSparkles(state, AUTO_COLLECT.perSecond) : state
}
