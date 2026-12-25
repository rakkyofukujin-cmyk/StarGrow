// ゲームバランスの数値はすべてこのファイルで調整する（v0.2時点では仮の値）。

// 成長段階。requiredTotal は、その段階になるのに必要な「きらめき」の累計。
export const STAGES = [
  { name: '星のたね', requiredTotal: 0 },
  { name: 'ちび星', requiredTotal: 50 },
  { name: '若い星', requiredTotal: 200 },
  { name: '大きな星', requiredTotal: 800 },
  { name: '輝く星', requiredTotal: 3000 },
]

// ひかりの手。添字がレベル（0は未購入）。
// cost はそのレベルにする費用、gainPerTap は1タップの獲得量。
export const LIGHT_HAND_LEVELS = [
  { cost: 0, gainPerTap: 1 },
  { cost: 50, gainPerTap: 2 },
  { cost: 200, gainPerTap: 4 },
  { cost: 800, gainPerTap: 8 },
]

// 流れ星イベント。待ち時間は minDelayMs〜maxDelayMs のランダム、visibleMs のあいだ画面を流れる。
export const SHOOTING_STAR_TIMING = { minDelayMs: 20_000, maxDelayMs: 60_000, visibleMs: 3_000 }

// 流れ星の種類。weight は出やすさの比率。
// ボーナスは「1タップの獲得量 × bonusTaps」。minBonus より少なければ minBonus になる。
// id はセーブデータに記録されるので変えないこと。
export const SHOOTING_STARS = [
  { id: 'small', name: '小さな流れ星', weight: 60, bonusTaps: 10, minBonus: 20 },
  { id: 'large', name: '大きな流れ星', weight: 30, bonusTaps: 20, minBonus: 40 },
  { id: 'gold', name: '金の流れ星', weight: 10, bonusTaps: 50, minBonus: 100 },
]

// ちいさな流れ星（自動収集）。量は固定で、ひかりの手では増えない。
// 手でタップするほうが必ず速いよう、perSecond は控えめに保つ。
export const AUTO_COLLECT = { cost: 500, perSecond: 1 }

// 星座の加護。累計タップ数が everyTaps の倍数になるたびに「1タップの獲得量 × bonusTaps」がもらえる。
export const BLESSING = { everyTaps: 100, bonusTaps: 10 }
