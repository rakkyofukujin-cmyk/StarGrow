import {
  AUTO_COLLECT,
  BLESSING,
  CARRY,
  FIELD,
  ITEM_MAX_SEC,
  LIGHT_HAND_LEVELS,
  OFFLINE,
  SHOOTING_STARS,
  SHOOTING_STAR_TIMING,
  SHOP_ITEMS,
  SKILLS,
  STAGES,
  STAR_HELPER,
} from './balance.js'

// 状態の意味：
//   sparkles       使えるほしのかけら（納品すると増え、購入すると減る）。v0.3までの「きらめき」と同じ項目を使い続ける
//   totalSparkles  使えるようになったほしのかけらの累計（減らない。成長はこちらで決まる）
//   stage          成長段階（1〜STAGES.length）。累計だけで決まる
//   lightHandLevel ひかりの手のレベル（0は未購入）
//   totalPieces    歩いて拾ったかけらの累計個数（v0.3までのタップ数を引き継ぐ）
//   blessingPieces 前の星座の加護のあとに、歩いて拾った個数
//   carriedPieces    袋に入れて持っている、まだ納品していないかけらの個数
//   carriedSparkles  それを納品すると増える量（拾ったときの1個あたりの量と、星座の加護のぶん）
//   skills         スキルのレベル（スキルのidごと。0は未購入）
//   items          ショップのアイテム（idごと。時間で切れるものは残り秒数、ほかは持っている数）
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
    carriedPieces: 0,
    carriedSparkles: 0,
    skills: Object.fromEntries(SKILLS.map(({ id }) => [id, 0])),
    items: Object.fromEntries(SHOP_ITEMS.map(({ id }) => [id, 0])),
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

const skill = (id) => SKILLS.find((item) => item.id === id)
const shopItem = (id) => SHOP_ITEMS.find((item) => item.id === id)

// 小数の計算誤差で1ずれないようにする切り捨て
const floor = (value) => Math.floor(value + 1e-6)

// スキルのいまのレベルでの効果（未購入なら0）
export function skillBonus(state, id, key = 'effects') {
  return skill(id)[key][state.skills[id] - 1] ?? 0
}

// 拾ったかけら1個あたりの量
export function gainPerPiece(state) {
  return LIGHT_HAND_LEVELS[state.lightHandLevel].gainPerPiece * (1 + skillBonus(state, 'bag'))
}

export function playerSpeed(state) {
  return FIELD.playerSpeed * (1 + skillBonus(state, 'speed')) * (state.items.dash > 0 ? shopItem('dash').speed : 1)
}

export function pickupRange(state) {
  return FIELD.pickupRange * (1 + skillBonus(state, 'range'))
}

// フィールドに出すかけらの数
export function fieldPieceCount(state) {
  return FIELD.pieceCount + skillBonus(state, 'fieldPieces')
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

// 星の磁石が効いている間、拾える範囲の外側どれだけの距離まで、かけらを引き寄せるか
export function magnetPull(state) {
  return state.items.magnet > 0 ? shopItem('magnet').pull : 0
}

// ふだんの、袋に入るかけらの数
function bagCapacity(state) {
  return CARRY.capacity + skillBonus(state, 'carry')
}

// 持てるかけらの数。大きなカゴがあれば、そのぶん増える
export function carryCapacity(state) {
  return bagCapacity(state) + (state.items.basket > 0 ? shopItem('basket').capacity : 0)
}

// あと何個拾えるか
export function carryRoom(state) {
  return Math.max(0, carryCapacity(state) - state.carriedPieces)
}

// 主人公が歩いて count 個のかけらを拾い、袋に入れる。持てる数を超えるぶんは拾わない。
// 星座の加護のボーナスも袋に入るが、個数には数えない
export function collectPieces(state, count) {
  const picked = Math.min(count, carryRoom(state))
  if (picked === 0) return state
  const every = blessingInterval(state)
  const progress = state.blessingPieces + picked
  const blessings = Math.floor(progress / every)
  return {
    ...state,
    totalPieces: state.totalPieces + picked,
    blessingPieces: progress % every,
    carriedPieces: state.carriedPieces + picked,
    carriedSparkles: state.carriedSparkles + gainPerPiece(state) * (picked + blessings * BLESSING.bonusPieces),
  }
}

// 持っているかけらをすべてショップに納品し、使えるかけらにする
export function deliverPieces(state) {
  if (state.carriedPieces === 0) return state
  // 大きなカゴは、ふだんの上限を超えて持ち帰ったときに使い終わる
  const basketUsed = state.carriedPieces > bagCapacity(state)
  return addSparkles(
    {
      ...state,
      carriedPieces: 0,
      carriedSparkles: 0,
      items: basketUsed ? { ...state.items, basket: 0 } : state.items,
    },
    state.carriedSparkles,
  )
}

// 星座の加護をもらうのに拾う個数
export function blessingInterval(state) {
  return BLESSING.everyPieces - skillBonus(state, 'compass')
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

// 以下2つの random は 0以上1未満の乱数
export function shootingStarDelay(state, random) {
  const { minDelayMs, maxDelayMs } = SHOOTING_STAR_TIMING
  return (minDelayMs + random * (maxDelayMs - minDelayMs)) * (1 - skillBonus(state, 'starCall', 'rates'))
}

export function pickShootingStar(random) {
  let rest = random * sum(SHOOTING_STARS.map(({ weight }) => weight))
  return SHOOTING_STARS.find(({ weight }) => (rest -= weight) < 0)
}

// 流れ星のボーナスが、もとの何倍か
function starBonusTimes(state) {
  return 1 + skillBonus(state, 'starCall')
}

export function catchShootingStar(state, { id, bonusPieces, minBonus }) {
  const bonus = Math.max(minBonus, gainPerPiece(state) * bonusPieces) * starBonusTimes(state)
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
  return Math.max(STAR_HELPER.minGain, floor(gainPerPiece(state) * STAR_HELPER.gainRatio))
}

// 星の手伝いがかけらを1個拾う。歩いて集める意味が残るよう、星座の加護の個数には数えない
export function helperCollect(state) {
  return state.starHelperOn ? addSparkles(state, helperGain(state)) : state
}

// スキルを次のレベルにする費用。最大レベルなら null
export function nextSkillCost(state, id) {
  return skill(id).costs[state.skills[id]] ?? null
}

export function canBuySkill(state, id) {
  const cost = nextSkillCost(state, id)
  return cost !== null && state.sparkles >= cost
}

export function buySkill(state, id) {
  if (!canBuySkill(state, id)) return state
  return {
    ...state,
    sparkles: state.sparkles - nextSkillCost(state, id),
    skills: { ...state.skills, [id]: state.skills[id] + 1 },
  }
}

// アイテムのいまの値段
export function itemCost(state, id) {
  const { costPieces, minCost } = shopItem(id)
  return Math.max(minCost, gainPerPiece(state) * costPieces) * (id === 'whistle' ? starBonusTimes(state) : 1)
}

// これ以上は買い足せないなら true
export function itemFull(state, id) {
  const { durationSec, max } = shopItem(id)
  return durationSec ? state.items[id] + durationSec > ITEM_MAX_SEC : state.items[id] >= max
}

export function canBuyItem(state, id) {
  return !itemFull(state, id) && state.sparkles >= itemCost(state, id)
}

// 時間で切れるアイテムと大きなカゴは、買うとすぐに効く
export function buyItem(state, id) {
  if (!canBuyItem(state, id)) return state
  return {
    ...state,
    sparkles: state.sparkles - itemCost(state, id),
    items: { ...state.items, [id]: state.items[id] + (shopItem(id).durationSec ?? 1) },
  }
}

// ワープの星や流れ星の笛を、ひとつ使う
export function consumeItem(state, id) {
  if (state.items[id] === 0) return state
  return { ...state, items: { ...state.items, [id]: state.items[id] - 1 } }
}

// 時間で切れるアイテムのうち、いま効いているもの
export function activeEffects(state) {
  return SHOP_ITEMS.filter(({ id, durationSec }) => durationSec && state.items[id] > 0)
}

// 効いているアイテムの残り時間を1秒減らす
export function tickItems(state) {
  return activeEffects(state).reduce((next, { id }) => consumeItem(next, id), state)
}

// 自動購入で選べる強化。cost は次のレベルの費用で、もう買うものがなければ null
const UPGRADES = {
  lightHand: { cost: (state) => nextLightHand(state)?.cost ?? null, buy: buyLightHand },
  autoCollect: { cost: (state) => (state.autoCollectOwned ? null : AUTO_COLLECT.cost), buy: buyAutoCollect },
  starHelper: { cost: (state) => (state.starHelperOwned ? null : STAR_HELPER.cost), buy: buyStarHelper },
  ...Object.fromEntries(
    SKILLS.map(({ id }) => [
      id,
      { cost: (state) => nextSkillCost(state, id), buy: (state) => buySkill(state, id) },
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
    Object.values(state.skills).some((level) => level > 0)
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
    .filter((id) => state.autoBuyTargets[id] && nextUpgradeCost(state, id) !== null)
    .sort((a, b) => nextUpgradeCost(state, a) - nextUpgradeCost(state, b))
  return cheapest ? UPGRADES[cheapest].buy(state) : state
}

export function offlinePerSecond(state) {
  return OFFLINE.perSecond + gainPerPiece(state) * skillBonus(state, 'offlineBoost')
}

export function offlineMaxMs(state) {
  return OFFLINE.maxMs + skillBonus(state, 'offlineBoost', 'hours') * 60 * 60 * 1000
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
