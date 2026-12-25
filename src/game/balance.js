// ゲームバランスの数値はすべてこのファイルで調整する（v0.5時点では仮の値）。

// 成長段階。requiredTotal は、その段階になるのに必要な「ほしのかけら」の累計。
// 次の段階までにかかる時間が、だいたい2倍ずつ延びるように決めている。
export const STAGES = [
  { name: '星のたね', requiredTotal: 0 },
  { name: '星の芽', requiredTotal: 50 },
  { name: 'ちび星', requiredTotal: 500 },
  { name: 'またたく星', requiredTotal: 5_000 },
  { name: '若い星', requiredTotal: 30_000 },
  { name: 'きらめく星', requiredTotal: 200_000 },
  { name: '大きな星', requiredTotal: 1_500_000 },
  { name: '光の輪の星', requiredTotal: 10_000_000 },
  { name: '虹色の星', requiredTotal: 50_000_000 },
  { name: '星座の星', requiredTotal: 250_000_000 },
  { name: '輝く星', requiredTotal: 1_000_000_000 },
]

// ひかりの手。添字がレベル（0は未購入）。
// cost はそのレベルにする費用、gainPerPiece は拾ったかけら1個あたりの量（かがやく袋で何倍かになる）。
export const LIGHT_HAND_LEVELS = [
  { cost: 0, gainPerPiece: 1 },
  { cost: 50, gainPerPiece: 2 },
  { cost: 200, gainPerPiece: 4 },
  { cost: 800, gainPerPiece: 8 },
  { cost: 5_000, gainPerPiece: 16 },
  { cost: 30_000, gainPerPiece: 32 },
  { cost: 150_000, gainPerPiece: 64 },
  { cost: 800_000, gainPerPiece: 128 },
  { cost: 4_000_000, gainPerPiece: 256 },
  { cost: 20_000_000, gainPerPiece: 512 },
  { cost: 80_000_000, gainPerPiece: 1024 },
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

// ちいさな流れ星（自動収集）。perSecond は、ショップの「流れ星のしずく」がないときの量。
export const AUTO_COLLECT = { cost: 500, perSecond: 1 }

// 星座の加護。歩いて everyPieces 個拾うたびに「かけら1個あたりの量 × bonusPieces」がもらえる。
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
// perLevel は1レベルごとの伸び。意味は商品ごとに違う：
//   speed / range  歩く速さ／拾える範囲が、もとの値の perLevel 倍ぶん増える
//   bag            かけら1個あたりの量が、ひかりの手の量の perLevel 倍ぶん増える
//   starCall       流れ星のボーナスが、もとの量の perLevel 倍ぶん増える
//   compass        星座の加護までの個数が perLevel 個減る
//   autoBoost      ちいさな流れ星が1秒に集める量が「かけら1個あたりの量 × perLevel」増える（端数切り上げ）
//   helperBoost    星の手伝いの動きが、もとの速さの perLevel 倍ぶん速くなる（休む時間も同じ割合で縮む）
//   offlineBoost   おやすみ進行が1秒に貯める量が「かけら1個あたりの量 × perLevel」増え、上限が maxMsPerLevel 延びる
// requires があるものは、その仕組みを解放するまで買えない。
// 自動の合計が、歩いて集めるより速くならないよう、autoBoost と helperBoost は控えめに保つ。
// id はセーブデータに記録されるので変えないこと。
export const SHOP_ITEMS = [
  { id: 'speed', name: 'すばやい足', perLevel: 0.1, costs: [100, 2_000, 40_000, 800_000, 16_000_000] },
  { id: 'range', name: 'ひろい手', perLevel: 0.2, costs: [150, 3_000, 60_000, 1_200_000, 24_000_000] },
  { id: 'bag', name: 'かがやく袋', perLevel: 1, costs: [300, 8_000, 200_000, 4_000_000, 60_000_000] },
  { id: 'starCall', name: 'ながれ星の呼び声', perLevel: 1, costs: [600, 10_000, 200_000, 3_000_000, 30_000_000] },
  { id: 'compass', name: '星座の羅針盤', perLevel: 12, costs: [1_000, 15_000, 250_000, 3_000_000, 30_000_000] },
  {
    id: 'autoBoost',
    name: '流れ星のしずく',
    perLevel: 0.1,
    costs: [2_000, 25_000, 400_000, 5_000_000, 50_000_000],
    requires: 'autoCollect',
  },
  {
    id: 'helperBoost',
    name: 'つばさのお守り',
    perLevel: 0.2,
    costs: [4_000, 50_000, 700_000, 8_000_000, 70_000_000],
    requires: 'starHelper',
  },
  {
    id: 'offlineBoost',
    name: 'おやすみの星',
    perLevel: 0.02,
    maxMsPerLevel: 2 * 60 * 60 * 1000,
    costs: [1_500, 20_000, 300_000, 4_000_000, 40_000_000],
  },
]

// 自動購入。intervalMs ごとに、選んだ強化をひとつまで買う。
export const AUTO_BUY = { intervalMs: 1000 }

// おやすみ進行。離れていた時間1秒につき perSecond、最大 maxMs ぶんまで貯まる（どちらもショップで伸びる）。
// minMs より短い離席（再読み込みなど）は数えない。
export const OFFLINE = { perSecond: 0.1, minMs: 30_000, maxMs: 2 * 60 * 60 * 1000 }
