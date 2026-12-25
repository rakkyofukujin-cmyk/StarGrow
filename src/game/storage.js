import { LIGHT_HAND_LEVELS, SHOOTING_STARS, SHOP_ITEMS, STAGES } from './balance.js'
import { MAX_OFFLINE_SPARKLES, autoBuyUnlocked, createInitialState, stageForTotal } from './game.js'

export const SAVE_KEY = 'stargrow.save'
const SAVE_VERSION = 1

function toInteger(value, max = Number.MAX_SAFE_INTEGER) {
  return Number.isSafeInteger(value) && value > 0 ? Math.min(value, max) : 0
}

// 保存済みの値をそのまま信用せず、欠けた値や壊れた値を安全な範囲に直す。
function restoreState(data) {
  const sparkles = toInteger(data.sparkles)
  const totalSparkles = Math.max(sparkles, toInteger(data.totalSparkles))
  const autoCollectOwned = data.autoCollectOwned === true
  const starHelperOwned = data.starHelperOwned === true
  const state = {
    sparkles,
    totalSparkles,
    stage: Math.max(toInteger(data.stage, STAGES.length), stageForTotal(totalSparkles)),
    lightHandLevel: toInteger(data.lightHandLevel, LIGHT_HAND_LEVELS.length - 1),
    // v0.3までのタップ数は、拾った個数として引き継ぐ
    totalPieces: toInteger(data.totalPieces ?? data.totalTaps),
    shop: Object.fromEntries(
      SHOP_ITEMS.map(({ id, costs }) => [id, toInteger(data.shop?.[id], costs.length)]),
    ),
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
    offlineSparkles: toInteger(data.offlineSparkles, MAX_OFFLINE_SPARKLES),
    savedAt: toInteger(data.savedAt),
  }
  return { ...state, autoBuyOn: state.autoBuyOn && autoBuyUnlocked(state) }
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
