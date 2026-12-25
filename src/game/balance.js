// ゲームバランスの数値はすべてこのファイルで調整する（v0.4時点では仮の値）。

// 成長段階。requiredTotal は、その段階になるのに必要な「ほしのかけら」の累計。
export const STAGES = [
  { name: '星のたね', requiredTotal: 0 },
  { name: 'ちび星', requiredTotal: 50 },
  { name: '若い星', requiredTotal: 200 },
  { name: '大きな星', requiredTotal: 800 },
  { name: '輝く星', requiredTotal: 3000 },
]

// ひかりの手。添字がレベル（0は未購入）。
// cost はそのレベルにする費用、gainPerPiece は拾ったかけら1個あたりの量。
export const LIGHT_HAND_LEVELS = [
  { cost: 0, gainPerPiece: 1 },
  { cost: 50, gainPerPiece: 2 },
  { cost: 200, gainPerPiece: 4 },
  { cost: 800, gainPerPiece: 8 },
]

// 流れ星イベント。待ち時間は minDelayMs〜maxDelayMs のランダム、visibleMs のあいだ画面を流れる。
export const SHOOTING_STAR_TIMING = { minDelayMs: 20_000, maxDelayMs: 60_000, visibleMs: 3_000 }

// 流れ星の種類。weight は出やすさの比率。
// ボーナスは「かけら1個あたりの量 × bonusPieces」。minBonus より少なければ minBonus になる。
// id はセーブデータに記録されるので変えないこと。
export const SHOOTING_STARS = [
  { id: 'small', name: '小さな流れ星', weight: 60, bonusPieces: 10, minBonus: 20 },
  { id: 'large', name: '大きな流れ星', weight: 30, bonusPieces: 20, minBonus: 40 },
  { id: 'gold', name: '金の流れ星', weight: 10, bonusPieces: 50, minBonus: 100 },
]

// ちいさな流れ星（自動収集）。量は固定で、ひかりの手では増えない。
// 歩いて集めるほうが速いよう、perSecond は控えめに保つ。
export const AUTO_COLLECT = { cost: 500, perSecond: 1 }

// 星座の加護。歩いて拾った個数が everyPieces の倍数になるたびに「かけら1個あたりの量 × bonusPieces」がもらえる。
export const BLESSING = { everyPieces: 100, bonusPieces: 10 }

// 星の手伝い。小さな星が近くのかけらへ飛んでいって、ひとつずつ拾う。
// 1個の量は「かけら1個あたりの量 × gainRatio」（端数切り捨て、最低 minGain）。
// 歩いて集めるほうが速いよう、動きはゆっくり（speed）、拾うたびに restSec 休む。
export const STAR_HELPER = { cost: 2000, speed: 2.5, reach: 0.4, restSec: 0.8, gainRatio: 0.5, minGain: 1 }

// 3Dフィールド。長さの単位は、主人公の背の高さがおよそ1.5になる大きさ。
//   radius 歩ける範囲の半径 / pieceCount かけらの数 / respawnSec 拾われたかけらが別の場所に現れるまでの秒数
//   minSpawnDistance 主人公のすぐそばには現れないための距離
//   playerSpeed 1秒に進む距離 / pickupRange かけらを拾える距離（どちらもショップで伸びる）
export const FIELD = {
  radius: 16,
  pieceCount: 45,
  respawnSec: 1,
  minSpawnDistance: 4,
  playerSpeed: 5,
  pickupRange: 1.2,
}

// ショップの商品。costs[n] はレベル n+1 にする費用で、要素の数が最大レベル。
// perLevel は1レベルごとの伸び（speed と range は割合、bag はかけら1個あたりの量）。
// id はセーブデータに記録されるので変えないこと。
export const SHOP_ITEMS = [
  { id: 'speed', name: 'すばやい足', perLevel: 0.1, costs: [100, 300, 800, 2000, 5000] },
  { id: 'range', name: 'ひろい手', perLevel: 0.2, costs: [150, 400, 1000, 2500, 6000] },
  { id: 'bag', name: 'かがやく袋', perLevel: 1, costs: [200, 500, 1200, 3000, 7000] },
]

// 自動購入。intervalMs ごとに、選んだ強化をひとつまで買う。
export const AUTO_BUY = { intervalMs: 1000 }

// おやすみ進行。離れていた時間1秒につき perSecond、最大 maxMs ぶんまで貯まる。
// minMs より短い離席（再読み込みなど）は数えない。
export const OFFLINE = { perSecond: 0.1, minMs: 30_000, maxMs: 2 * 60 * 60 * 1000 }
