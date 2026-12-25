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
//   stage          成長段階（1〜STAGES.length）。累計だけで決まる
//   lightHandLevel ひかりの手のレベル（0は未購入）
//   totalPieces    歩いて拾ったかけらの累計個数（v0.3までのタップ数を引き継ぐ）
//   blessingPieces 前の星座の加護のあとに、歩いて拾った個数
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
    blessingPieces: 0,
    shop: Object.fromEntries(SHOP_ITEMS.map(({ id }) => [id, 0])),
    shootingStars: Object.fromEntries(SHOOTING_STARS.map(({ id }) => [id, 0])),
    autoCollectOwned: false,
    autoCollectOn: false,
    starHelperOwned: false,
    starHelperOn: false,
    autoBuyOn: false,
    autoBuyTargets: Object.fromEntries(Object.keys(UPGRADES).map((id) => [id, false])),
    offlineSparkles: 0,
    savedAt: 0,
  }
}

export function stageForTotal(totalSparkles) {
  return STAGES.findLastIndex((stage) => totalSparkles >= stage.requiredTotal) + 1
}

const shopItem = (id) => SHOP_ITEMS.find((item) => item.id === id)

// 小数の計算誤差で1ずれないようにする、切り捨てと切り上げ
const floor = (value) => Math.floor(value + 1e-6)
const ceil = (value) => Math.ceil(value - 1e-6)

// 商品のいまのレベルでの効果（未購入なら0）
export function shopBonus(state, id) {
  return shopItem(id).effects[state.shop[id] - 1] ?? 0
}

// 拾ったかけら1個あたりの量
export function gainPerPiece(state) {
  return LIGHT_HAND_LEVELS[state.lightHandLevel].gainPerPiece * (1 + shopBonus(state, 'bag'))
}

export function playerSpeed(state) {
  return FIELD.playerSpeed * (1 + shopBonus(state, 'speed'))
}

export function pickupRange(state) {
  return FIELD.pickupRange * (1 + shopBonus(state, 'range'))
}

// フィールドに出すかけらの数
export function fieldPieceCount(state) {
  return FIELD.pieceCount + shopBonus(state, 'fieldPieces')
}

function addSparkles(state, gain) {
  const totalSparkles = state.totalSparkles + gain
  return {
    ...state,
    sparkles: state.sparkles + gain,
    totalSparkles,
    stage: stageForTotal(totalSparkles),
  }
}

// 主人公が歩いて count 個のかけらを拾う
export function collectPieces(state, count) {
  const gain = gainPerPiece(state)
  const every = blessingInterval(state)
  const progress = state.blessingPieces + count
  const next = { ...state, totalPieces: state.totalPieces + count, blessingPieces: progress % every }
  return addSparkles(next, gain * (count + Math.floor(progress / every) * blessingBonusPieces(state)))
}

// 星座の加護のボーナスが、かけら何個ぶんか
export function blessingBonusPieces(state) {
  return BLESSING.bonusPieces + shopBonus(state, 'crown')
}

// 星座の加護をもらうのに拾う個数
export function blessingInterval(state) {
  return BLESSING.everyPieces - shopBonus(state, 'compass')
}

// 次の星座の加護までに拾う個数。羅針盤を買って必要な個数をもう超えていれば、次の1個でもらえる
export function piecesUntilBlessing(state) {
  return Math.max(1, blessingInterval(state) - state.blessingPieces)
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

const sum = (values) => values.reduce((total, value) => total + value, 0)

// 流れ星の種類ごとの出やすさ（SHOOTING_STARS と同じ順）
function shootingStarWeights(state) {
  const luck = shopBonus(state, 'starLuck')
  return SHOOTING_STARS.map(({ weight, lucky }) => weight + (lucky ? luck : 0))
}

// 以下2つの random は 0以上1未満の乱数
export function shootingStarDelay(state, random) {
  const { minDelayMs, maxDelayMs } = SHOOTING_STAR_TIMING
  return (minDelayMs + random * (maxDelayMs - minDelayMs)) * (1 - shopBonus(state, 'starRate'))
}

export function pickShootingStar(state, random) {
  const weights = shootingStarWeights(state)
  let rest = random * sum(weights)
  return SHOOTING_STARS.find((_, i) => (rest -= weights[i]) < 0)
}

// 流れる星が、大きな流れ星か金の流れ星である割合（0〜1）
export function luckyStarRatio(state) {
  const weights = shootingStarWeights(state)
  return sum(weights.filter((_, i) => SHOOTING_STARS[i].lucky)) / sum(weights)
}

export function catchShootingStar(state, { id, bonusPieces, minBonus }) {
  const bonus = Math.max(minBonus, gainPerPiece(state) * bonusPieces) * (1 + shopBonus(state, 'starCall'))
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

export function autoCollectPerSecond(state) {
  return AUTO_COLLECT.perSecond + ceil(gainPerPiece(state) * shopBonus(state, 'autoBoost'))
}

// 1秒ぶんの自動収集
export function autoCollect(state) {
  return state.autoCollectOn ? addSparkles(state, autoCollectPerSecond(state)) : state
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

// 星の手伝いが1個拾ったときの量の、自分で拾ったときに対する割合
export function helperGainRatio(state) {
  return STAR_HELPER.gainRatio + shopBonus(state, 'helperGain')
}

export function helperGain(state) {
  return Math.max(STAR_HELPER.minGain, floor(gainPerPiece(state) * helperGainRatio(state)))
}

// 星の手伝いの動きの速さ（1がもとの速さ）
export function helperPace(state) {
  return 1 + shopBonus(state, 'helperBoost')
}

// 星の手伝いがかけらを1個拾う。歩いて集める意味が残るよう、星座の加護の個数には数えない
export function helperCollect(state) {
  return state.starHelperOn ? addSparkles(state, helperGain(state)) : state
}

// 商品を次のレベルにする費用。最大レベルなら null
export function nextShopCost(state, id) {
  return shopItem(id).costs[state.shop[id]] ?? null
}

// 商品が強くする仕組みを、まだ解放していなければ true
export function shopItemLocked(state, id) {
  const { requires } = shopItem(id)
  return requires !== undefined && !state[`${requires}Owned`]
}

export function canBuyShopItem(state, id) {
  const cost = nextShopCost(state, id)
  return cost !== null && !shopItemLocked(state, id) && state.sparkles >= cost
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
      {
        cost: (state) => nextShopCost(state, id),
        buy: (state) => buyShopItem(state, id),
        locked: (state) => shopItemLocked(state, id),
      },
    ]),
  ),
}

export function nextUpgradeCost(state, id) {
  return UPGRADES[id].cost(state)
}

// ほかの仕組みを解放するまで買えない強化なら true
export function upgradeLocked(state, id) {
  return UPGRADES[id].locked?.(state) ?? false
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

// 選んだ強化のうち、いま買える状態でいちばん安いものの次のレベルをひとつだけ買う
export function autoBuy(state) {
  if (!state.autoBuyOn) return state
  const [cheapest] = Object.keys(UPGRADES)
    .filter((id) => state.autoBuyTargets[id] && nextUpgradeCost(state, id) !== null && !upgradeLocked(state, id))
    .sort((a, b) => nextUpgradeCost(state, a) - nextUpgradeCost(state, b))
  return cheapest ? UPGRADES[cheapest].buy(state) : state
}

export function offlinePerSecond(state) {
  return OFFLINE.perSecond + gainPerPiece(state) * shopBonus(state, 'offlineBoost')
}

export function offlineMaxMs(state) {
  const hours = (shopItem('offlineBoost').hours[state.shop.offlineBoost - 1] ?? 0) + shopBonus(state, 'offlineHours')
  return OFFLINE.maxMs + hours * 60 * 60 * 1000
}

export function maxOfflineSparkles(state) {
  return floor((offlineMaxMs(state) / 1000) * offlinePerSecond(state))
}

// 最後の保存から now までを離れていた時間とみなし、受け取り待ちのほしのかけらを貯める。
// 数えた時間を二重に貯めないよう、保存時刻も now に進める。
// 時計が戻されていたときや、時刻の記録がない古いセーブデータでは何もしない
export function accrueOffline(state, now) {
  const elapsed = now - state.savedAt
  if (state.savedAt === 0 || elapsed < OFFLINE.minMs) return state
  const gain = floor((elapsed / 1000) * offlinePerSecond(state))
  return {
    ...state,
    offlineSparkles: Math.min(maxOfflineSparkles(state), state.offlineSparkles + gain),
    savedAt: now,
  }
}

export function claimOffline(state) {
  if (state.offlineSparkles === 0) return state
  return addSparkles({ ...state, offlineSparkles: 0 }, state.offlineSparkles)
}
