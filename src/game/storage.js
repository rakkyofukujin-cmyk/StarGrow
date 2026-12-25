import { LIGHT_HAND_LEVELS, SHOOTING_STARS, STAGES } from './balance.js'
import { createInitialState, stageForTotal } from './game.js'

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
  return {
    sparkles,
    totalSparkles,
    stage: Math.max(toInteger(data.stage, STAGES.length), stageForTotal(totalSparkles)),
    lightHandLevel: toInteger(data.lightHandLevel, LIGHT_HAND_LEVELS.length - 1),
    totalTaps: toInteger(data.totalTaps),
    shootingStars: Object.fromEntries(
      SHOOTING_STARS.map(({ id }) => [id, toInteger(data.shootingStars?.[id])]),
    ),
    autoCollectOwned,
    autoCollectOn: autoCollectOwned && data.autoCollectOn !== false,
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
