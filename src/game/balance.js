// ゲームバランスの数値はすべてこのファイルで調整する（v0.1時点では仮の値）。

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
