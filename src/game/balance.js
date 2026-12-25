// ゲームバランスの数値はすべてこのファイルで調整する（v0.3時点では仮の値）。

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

// 星の手伝い（自動タップ）。intervalMs ごとに「1タップの獲得量 × gainRatio」（端数切り捨て、最低 minGain）が集まる。
// 手でタップするほうが必ず速いよう、間隔は長め、獲得量は少なめに保つ。
export const STAR_HELPER = { cost: 2000, intervalMs: 2000, gainRatio: 0.5, minGain: 1 }

// 自動購入。intervalMs ごとに、選んだ強化をひとつまで買う。
export const AUTO_BUY = { intervalMs: 1000 }

// おやすみ進行。離れていた時間1秒につき perSecond、最大 maxMs ぶんまで貯まる。
// minMs より短い離席（再読み込みなど）は数えない。
export const OFFLINE = { perSecond: 0.1, minMs: 30_000, maxMs: 2 * 60 * 60 * 1000 }
