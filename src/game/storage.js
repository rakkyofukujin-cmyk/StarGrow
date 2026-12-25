import {
  BLESSING,
  ITEM_MAX_SEC,
  LIGHT_HAND_LEVELS,
  OLD_SHOP_COSTS,
  SHOOTING_STARS,
  SHOP_ITEMS,
  SKILLS,
} from './balance.js'
import { autoBuyUnlocked, carryCapacity, createInitialState, maxOfflineSparkles, stageForTotal } from './game.js'

export const SAVE_KEY = 'stargrow.save'
const SAVE_VERSION = 2

function toInteger(value, max = Number.MAX_SAFE_INTEGER) {
  return Number.isSafeInteger(value) && value > 0 ? Math.min(value, max) : 0
}

// v0.6までのショップで、なくなった商品と、スキルの上限を超えるレベルに使ったかけらの合計
function oldShopRefund(shop) {
  const refunds = Object.entries(OLD_SHOP_COSTS).map(([id, costs]) => {
    const kept = SKILLS.find((skill) => skill.id === id)?.costs.length ?? 0
    return costs.slice(kept, toInteger(shop?.[id], costs.length)).reduce((sum, cost) => sum + cost, 0)
  })
  return refunds.reduce((sum, refund) => sum + refund, 0)
}

// 保存済みの値をそのまま信用せず、欠けた値や壊れた値を安全な範囲に直す。
function restoreState(data) {
  const saved = toInteger(data.sparkles)
  const totalSparkles = Math.max(saved, toInteger(data.totalSparkles))
  // v0.6までのデータ（skills がない）は、ショップのレベルをスキルに移し、使えなくなるぶんを返す。
  // 版によって値段が違ったので、返しすぎて手持ちが累計を超えることがないようにする
  const refund = data.skills === undefined ? oldShopRefund(data.shop) : 0
  const sparkles = Math.min(totalSparkles, saved + refund)
  const levels = data.skills ?? data.shop
  const autoCollectOwned = data.autoCollectOwned === true
  const starHelperOwned = data.starHelperOwned === true
  // v0.3までのタップ数は、拾った個数として引き継ぐ
  const totalPieces = toInteger(data.totalPieces ?? data.totalTaps)
  const [carriedPieces, carriedSparkles] = [toInteger(data.carriedPieces), toInteger(data.carriedSparkles)]
  const state = {
    sparkles,
    totalSparkles,
    // 保存されている段階は使わない。必要量を変えても、累計に合った段階になる
    stage: stageForTotal(totalSparkles),
    lightHandLevel: toInteger(data.lightHandLevel, LIGHT_HAND_LEVELS.length - 1),
    totalPieces,
    // v0.4までは、累計の個数が100の倍数になるたびに加護があった
    blessingPieces: toInteger(data.blessingPieces ?? totalPieces % BLESSING.everyPieces, BLESSING.everyPieces - 1),
    // どちらかが欠けていたら、何も持っていないことにする
    carriedPieces: carriedSparkles > 0 ? carriedPieces : 0,
    carriedSparkles: carriedPieces > 0 ? carriedSparkles : 0,
    skills: Object.fromEntries(SKILLS.map(({ id, costs }) => [id, toInteger(levels?.[id], costs.length)])),
    items: Object.fromEntries(SHOP_ITEMS.map(({ id, max }) => [id, toInteger(data.items?.[id], max ?? ITEM_MAX_SEC)])),
    shootingStars: Object.fromEntries(
      SHOOTING_STARS.map(({ id }) => [id, toInteger(data.shootingStars?.[id])]),
    ),
    autoCollectOwned,
    autoCollectOn: autoCollectOwned && data.autoCollectOn !== false,
    starHelperOwned,
    starHelperOn: starHelperOwned && data.starHelperOn !== false,
    autoBuyOn: data.autoBuyOn === true,
    autoBuyTargets: Object.fromEntries(
      Object.keys(createInitialState().autoBuyTargets).map((id) => [id, data.autoBuyTargets?.[id] === true]),
    ),
    offlineSparkles: toInteger(data.offlineSparkles),
    savedAt: toInteger(data.savedAt),
  }
  return {
    ...state,
    carriedPieces: Math.min(state.carriedPieces, carryCapacity(state)),
    offlineSparkles: Math.min(state.offlineSparkles, maxOfflineSparkles(state)),
    autoBuyOn: state.autoBuyOn && autoBuyUnlocked(state),
  }
}

export function loadGame(getStorage = () => window.localStorage) {
  try {
    const data = JSON.parse(getStorage().getItem(SAVE_KEY))
    return data === null ? createInitialState() : restoreState(data)
  } catch {
    // 壊れたデータ、またはlocalStorageが使えない環境
    return createInitialState()
  }
}

// 保存できたら true。プライベートモードや容量不足などで失敗したら false。
export function saveGame(state, getStorage = () => window.localStorage) {
  try {
    getStorage().setItem(SAVE_KEY, JSON.stringify({ version: SAVE_VERSION, ...state }))
    return true
  } catch {
    return false
  }
}

// 進み具合はそのままに、保存時刻だけを now にする。ゲームを離れるときに使う。
// 保存済みの内容を読み直すので、別のタブで進んだ内容を上書きしない
export function stampSave(now, getStorage = () => window.localStorage) {
  try {
    const storage = getStorage()
    const data = JSON.parse(storage.getItem(SAVE_KEY))
    if (data !== null) storage.setItem(SAVE_KEY, JSON.stringify({ ...data, savedAt: now }))
  } catch {
    // 保存できない環境では、おやすみ進行の時間を記録しないだけにする
  }
}
