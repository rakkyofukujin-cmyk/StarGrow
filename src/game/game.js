import {
  AUTO_COLLECT,
  BLESSING,
  FIELD,
  LIGHT_HAND_LEVELS,
  OFFLINE,
  SHOP_ITEMS,
  SHOOTING_STARS,
  SHOOTING_STAR_TIMING,
  STAGES,
  STAR_HELPER,
} from './balance.js'

// 状態の意味：
//   sparkles       手持ちのほしのかけら（購入すると減る）。v0.3までの「きらめき」と同じ項目を使い続ける
//   totalSparkles  集めたほしのかけらの累計（減らない。成長はこちらで決まる）
//   stage          成長段階（1〜5）
//   lightHandLevel ひかりの手のレベル（0は未購入）
//   totalPieces    歩いて拾ったかけらの累計個数（星座の加護はこれで決まる。v0.3までのタップ数を引き継ぐ）
//   shop           ショップの商品のレベル（商品のidごと。0は未購入）
//   shootingStars  つかまえた流れ星の回数（種類のidごと。図鑑で使う）
//   autoCollectOwned / autoCollectOn  ちいさな流れ星を解放したか／動かしているか
//   starHelperOwned / starHelperOn    星の手伝いを解放したか／動かしているか
//   autoBuyOn / autoBuyTargets        自動購入を動かしているか／どの強化を買うか
//   offlineSparkles  おやすみ中に貯まり、まだ受け取っていないほしのかけら
//   savedAt          最後に保存した時刻（ミリ秒。0は記録なし）
export function createInitialState() {
  return {
    sparkles: 0,
    totalSparkles: 0,
    stage: 1,
    lightHandLevel: 0,
    totalPieces: 0,
    shop: { speed: 0, range: 0, bag: 0 },
    shootingStars: Object.fromEntries(SHOOTING_STARS.map(({ id }) => [id, 0])),
    autoCollectOwned: false,
    autoCollectOn: false,
    starHelperOwned: false,
    starHelperOn: false,
    autoBuyOn: false,
    autoBuyTargets: { lightHand: false, autoCollect: false, starHelper: false, speed: false, range: false, bag: false },
    offlineSparkles: 0,
    savedAt: 0,
  }
}

export function stageForTotal(totalSparkles) {
  return STAGES.findLastIndex((stage) => totalSparkles >= stage.requiredTotal) + 1
}

const shopItem = (id) => SHOP_ITEMS.find((item) => item.id === id)

// 商品のレベルによる伸び（未購入なら0）
export function shopBonus(state, id) {
  return shopItem(id).perLevel * state.shop[id]
}

// 拾ったかけら1個あたりの量
export function gainPerPiece(state) {
  return LIGHT_HAND_LEVELS[state.lightHandLevel].gainPerPiece + shopBonus(state, 'bag')
}

export function playerSpeed(state) {
  return FIELD.playerSpeed * (1 + shopBonus(state, 'speed'))
}

export function pickupRange(state) {
  return FIELD.pickupRange * (1 + shopBonus(state, 'range'))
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

// 主人公が歩いて count 個のかけらを拾う
export function collectPieces(state, count) {
  const gain = gainPerPiece(state)
  const totalPieces = state.totalPieces + count
  const blessings =
    Math.floor(totalPieces / BLESSING.everyPieces) - Math.floor(state.totalPieces / BLESSING.everyPieces)
  return addSparkles({ ...state, totalPieces }, gain * (count + blessings * BLESSING.bonusPieces))
}

// 次の星座の加護までに拾う個数
export function piecesUntilBlessing(state) {
  return BLESSING.everyPieces - (state.totalPieces % BLESSING.everyPieces)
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

export function catchShootingStar(state, { id, bonusPieces, minBonus }) {
  const bonus = Math.max(minBonus, gainPerPiece(state) * bonusPieces)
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

export function canBuyStarHelper(state) {
  return !state.starHelperOwned && state.sparkles >= STAR_HELPER.cost
}

// 解放したらすぐに手伝い始める
export function buyStarHelper(state) {
  if (!canBuyStarHelper(state)) return state
  return {
    ...state,
    sparkles: state.sparkles - STAR_HELPER.cost,
    starHelperOwned: true,
    starHelperOn: true,
  }
}

export function toggleStarHelper(state) {
  return state.starHelperOwned ? { ...state, starHelperOn: !state.starHelperOn } : state
}

export function helperGain(state) {
  return Math.max(STAR_HELPER.minGain, Math.floor(gainPerPiece(state) * STAR_HELPER.gainRatio))
}

// 星の手伝いがかけらを1個拾う。歩いて集める意味が残るよう、星座の加護の個数には数えない
export function helperCollect(state) {
  return state.starHelperOn ? addSparkles(state, helperGain(state)) : state
}

// 商品を次のレベルにする費用。最大レベルなら null
export function nextShopCost(state, id) {
  return shopItem(id).costs[state.shop[id]] ?? null
}

export function canBuyShopItem(state, id) {
  const cost = nextShopCost(state, id)
  return cost !== null && state.sparkles >= cost
}

export function buyShopItem(state, id) {
  if (!canBuyShopItem(state, id)) return state
  return {
    ...state,
    sparkles: state.sparkles - nextShopCost(state, id),
    shop: { ...state.shop, [id]: state.shop[id] + 1 },
  }
}

// 自動購入で選べる強化。cost は次のレベルの費用で、もう買うものがなければ null
const UPGRADES = {
  lightHand: { cost: (state) => nextLightHand(state)?.cost ?? null, buy: buyLightHand },
  autoCollect: { cost: (state) => (state.autoCollectOwned ? null : AUTO_COLLECT.cost), buy: buyAutoCollect },
  starHelper: { cost: (state) => (state.starHelperOwned ? null : STAR_HELPER.cost), buy: buyStarHelper },
  ...Object.fromEntries(
    SHOP_ITEMS.map(({ id }) => [
      id,
      { cost: (state) => nextShopCost(state, id), buy: (state) => buyShopItem(state, id) },
    ]),
  ),
}

export function nextUpgradeCost(state, id) {
  return UPGRADES[id].cost(state)
}

// いずれかの強化を1回買うと使えるようになる
export function autoBuyUnlocked(state) {
  return (
    state.lightHandLevel > 0 ||
    state.autoCollectOwned ||
    state.starHelperOwned ||
    Object.values(state.shop).some((level) => level > 0)
  )
}

export function toggleAutoBuy(state) {
  return autoBuyUnlocked(state) ? { ...state, autoBuyOn: !state.autoBuyOn } : state
}

export function toggleAutoBuyTarget(state, id) {
  if (!autoBuyUnlocked(state)) return state
  return { ...state, autoBuyTargets: { ...state.autoBuyTargets, [id]: !state.autoBuyTargets[id] } }
}

// 選んだ強化のうち、いちばん安いものの次のレベルをひとつだけ買う
export function autoBuy(state) {
  if (!state.autoBuyOn) return state
  const [cheapest] = Object.keys(UPGRADES)
    .filter((id) => state.autoBuyTargets[id] && nextUpgradeCost(state, id) !== null)
    .sort((a, b) => nextUpgradeCost(state, a) - nextUpgradeCost(state, b))
  return cheapest ? UPGRADES[cheapest].buy(state) : state
}

export const MAX_OFFLINE_SPARKLES = Math.floor((OFFLINE.maxMs / 1000) * OFFLINE.perSecond)

// 最後の保存から now までを離れていた時間とみなし、受け取り待ちのほしのかけらを貯める。
// 数えた時間を二重に貯めないよう、保存時刻も now に進める。
// 時計が戻されていたときや、時刻の記録がない古いセーブデータでは何もしない
export function accrueOffline(state, now) {
  const elapsed = now - state.savedAt
  if (state.savedAt === 0 || elapsed < OFFLINE.minMs) return state
  const gain = Math.floor((elapsed / 1000) * OFFLINE.perSecond)
  return {
    ...state,
    offlineSparkles: Math.min(MAX_OFFLINE_SPARKLES, state.offlineSparkles + gain),
    savedAt: now,
  }
}

export function claimOffline(state) {
  if (state.offlineSparkles === 0) return state
  return addSparkles({ ...state, offlineSparkles: 0 }, state.offlineSparkles)
}
