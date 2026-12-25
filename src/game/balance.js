// ゲームバランスの数値はすべてこのファイルで調整する（v0.6時点では仮の値）。

// 成長段階。requiredTotal は、その段階になるのに必要な「ほしのかけら」の累計。
// 次の段階までにかかる時間が、少しずつ延びていくように決めている。
export const STAGES = [
  { name: '星のたね', requiredTotal: 0 },
  { name: '星の芽', requiredTotal: 50 },
  { name: '星のつぼみ', requiredTotal: 200 },
  { name: 'ちび星', requiredTotal: 600 },
  { name: 'ほのかな星', requiredTotal: 2_000 },
  { name: 'またたく星', requiredTotal: 6_000 },
  { name: '若い星', requiredTotal: 20_000 },
  { name: '澄んだ星', requiredTotal: 60_000 },
  { name: 'きらめく星', requiredTotal: 200_000 },
  { name: '朝焼けの星', requiredTotal: 600_000 },
  { name: '大きな星', requiredTotal: 1_500_000 },
  { name: '青い星', requiredTotal: 4_000_000 },
  { name: '光の輪の星', requiredTotal: 10_000_000 },
  { name: '二重の輪の星', requiredTotal: 25_000_000 },
  { name: '虹色の星', requiredTotal: 50_000_000 },
  { name: 'オーロラの星', requiredTotal: 100_000_000 },
  { name: '星座の星', requiredTotal: 200_000_000 },
  { name: '銀河の星', requiredTotal: 350_000_000 },
  { name: '天の川の星', requiredTotal: 600_000_000 },
  { name: '輝く星', requiredTotal: 1_000_000_000 },
]

// ひかりの手。添字がレベル（0は未購入）。
// cost はそのレベルにする費用、gainPerPiece は拾ったかけら1個あたりの量（かがやく袋で何倍かになる）。
export const LIGHT_HAND_LEVELS = [
  { cost: 0, gainPerPiece: 1 },
  { cost: 50, gainPerPiece: 2 },
  { cost: 200, gainPerPiece: 4 },
  { cost: 1_500, gainPerPiece: 8 },
  { cost: 15_000, gainPerPiece: 16 },
  { cost: 150_000, gainPerPiece: 32 },
  { cost: 1_000_000, gainPerPiece: 64 },
  { cost: 6_000_000, gainPerPiece: 128 },
  { cost: 30_000_000, gainPerPiece: 256 },
  { cost: 100_000_000, gainPerPiece: 512 },
  { cost: 300_000_000, gainPerPiece: 1024 },
]

// 流れ星イベント。待ち時間は minDelayMs〜maxDelayMs のランダム、visibleMs のあいだ画面を流れる。
export const SHOOTING_STAR_TIMING = { minDelayMs: 20_000, maxDelayMs: 60_000, visibleMs: 3_000 }

// 流れ星の種類。weight は出やすさの比率。lucky の種類は、ショップの「金色のベル」で出やすくなる。
// ボーナスは「かけら1個あたりの量 × bonusPieces」。minBonus より少なければ minBonus になる。
// id はセーブデータに記録されるので変えないこと。
export const SHOOTING_STARS = [
  { id: 'small', name: '小さな流れ星', weight: 60, bonusPieces: 10, minBonus: 20 },
  { id: 'large', name: '大きな流れ星', weight: 30, lucky: true, bonusPieces: 20, minBonus: 40 },
  { id: 'gold', name: '金の流れ星', weight: 10, lucky: true, bonusPieces: 50, minBonus: 100 },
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
//   minSpawnDistance 主人公のすぐそばには現れないための距離 / pullSpeed 引き寄せられるかけらが1秒に進む距離
//   playerSpeed 1秒に進む距離 / pickupRange かけらを拾える距離（この2つと pieceCount はショップで増える）
export const FIELD = {
  radius: 16,
  pieceCount: 45,
  respawnSec: 1,
  minSpawnDistance: 4,
  playerSpeed: 5,
  pickupRange: 1.2,
  pullSpeed: 6,
}

// ショップの商品。costs[n] はレベル n+1 にする費用、effects[n] はレベル n+1 での効果（合計）。
// 2つの要素の数は同じで、それが最大レベルになる。effects の意味は商品ごとに違う：
//   speed / range  歩く速さ／拾える範囲が、もとの値の何倍ぶん増えるか
//   bag            かけら1個あたりの量が、ひかりの手の量の何倍ぶん増えるか
//   starCall       流れ星のボーナスが、もとの量の何倍ぶん増えるか
//   compass        星座の加護までの個数が何個減るか
//   autoBoost      ちいさな流れ星が1秒に集める量に、かけら1個あたりの量の何倍を足すか（端数切り上げ）
//   helperBoost    星の手伝いの動きが、もとの速さの何倍ぶん速くなるか（休む時間も同じ割合で縮む）
//   offlineBoost   おやすみ進行が1秒に貯める量に、かけら1個あたりの量の何倍を足すか。
//                  貯まる上限も hours[n] 時間延びる（要素の数は同じ）
//   fieldPieces    フィールドのかけらが何個増えるか
//   pull           歩いている間、拾える範囲の外側どれだけの距離まで、かけらを引き寄せるか
//   crown          星座の加護のボーナスに、かけら何個ぶんを足すか
//   starRate       流れ星が流れるまでの待ち時間が、もとの何倍ぶん短くなるか
//   starLuck       大きな流れ星と金の流れ星の weight に、それぞれいくつ足すか
//   helperGain     星の手伝いが拾う量の割合（STAR_HELPER.gainRatio）に、いくつ足すか
//   offlineHours   おやすみ進行の上限が何時間延びるか
// requires があるものは、その仕組みを解放するまで買えない。
// 自動の合計が、歩いて集めるより速くならないよう、autoBoost、helperBoost、helperGain は控えめに保つ。
// 買ってあったレベルの効果が下がらないよう、数値を見直すときも effects は小さくしないこと。
// id はセーブデータに記録されるので変えないこと。
export const SHOP_ITEMS = [
  {
    id: 'speed',
    name: 'すばやい足',
    effects: [0.1, 0.2, 0.3, 0.4, 0.5, 0.55, 0.6, 0.65, 0.7, 0.75],
    costs: [100, 4_000, 25_000, 120_000, 500_000, 1_500_000, 5_000_000, 12_000_000, 40_000_000, 100_000_000],
  },
  {
    id: 'range',
    name: 'ひろい手',
    effects: [0.2, 0.4, 0.6, 0.8, 1, 1.1, 1.2, 1.3, 1.4, 1.5],
    costs: [150, 6_000, 40_000, 150_000, 600_000, 2_000_000, 6_000_000, 20_000_000, 50_000_000, 120_000_000],
  },
  {
    id: 'bag',
    name: 'かがやく袋',
    effects: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
    costs: [300, 12_000, 100_000, 400_000, 2_000_000, 6_000_000, 20_000_000, 60_000_000, 150_000_000, 400_000_000],
  },
  {
    id: 'starCall',
    name: 'ながれ星の呼び声',
    effects: [1, 2, 3, 4, 5, 5.5, 6, 6.5, 7, 7.5],
    costs: [600, 15_000, 80_000, 300_000, 1_000_000, 3_000_000, 8_000_000, 20_000_000, 50_000_000, 120_000_000],
  },
  {
    id: 'compass',
    name: '星座の羅針盤',
    effects: [12, 24, 36, 48, 60, 62, 64, 66, 68, 70],
    costs: [1_000, 25_000, 120_000, 400_000, 1_200_000, 4_000_000, 10_000_000, 25_000_000, 50_000_000, 120_000_000],
  },
  {
    id: 'autoBoost',
    name: '流れ星のしずく',
    effects: [0.1, 0.2, 0.3, 0.4, 0.5, 0.55, 0.6, 0.65, 0.7, 0.75],
    costs: [2_000, 40_000, 200_000, 600_000, 2_000_000, 5_000_000, 12_000_000, 30_000_000, 80_000_000, 150_000_000],
    requires: 'autoCollect',
  },
  {
    id: 'helperBoost',
    name: 'つばさのお守り',
    effects: [0.2, 0.4, 0.6, 0.8, 1, 1.1, 1.2, 1.3, 1.4, 1.5],
    costs: [4_000, 60_000, 300_000, 1_000_000, 2_500_000, 6_000_000, 15_000_000, 30_000_000, 80_000_000, 150_000_000],
    requires: 'starHelper',
  },
  {
    id: 'offlineBoost',
    name: 'おやすみの星',
    effects: [0.02, 0.04, 0.06, 0.08, 0.1, 0.11, 0.12, 0.13, 0.14, 0.15],
    hours: [2, 4, 6, 8, 10, 10, 10, 10, 10, 10],
    costs: [1_500, 30_000, 120_000, 400_000, 1_200_000, 3_000_000, 8_000_000, 20_000_000, 40_000_000, 100_000_000],
  },
  {
    id: 'fieldPieces',
    name: '星くずの種',
    effects: [2, 4, 6, 8, 10, 12, 14, 16, 18, 20],
    costs: [400, 10_000, 60_000, 200_000, 800_000, 2_000_000, 5_000_000, 15_000_000, 30_000_000, 80_000_000],
  },
  {
    id: 'pull',
    name: 'ひきよせの石',
    effects: [0.2, 0.4, 0.6, 0.8, 1, 1.2, 1.4, 1.6, 1.8, 2],
    costs: [800, 15_000, 80_000, 300_000, 1_000_000, 2_500_000, 6_000_000, 15_000_000, 30_000_000, 80_000_000],
  },
  {
    id: 'crown',
    name: '加護の冠',
    effects: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
    costs: [1_200, 25_000, 120_000, 500_000, 1_500_000, 4_000_000, 10_000_000, 25_000_000, 50_000_000, 120_000_000],
  },
  {
    id: 'starRate',
    name: '流れ星の笛',
    effects: [0.03, 0.06, 0.09, 0.12, 0.15, 0.18, 0.21, 0.24, 0.27, 0.3],
    costs: [2_500, 50_000, 200_000, 600_000, 2_000_000, 5_000_000, 12_000_000, 25_000_000, 60_000_000, 120_000_000],
  },
  {
    id: 'starLuck',
    name: '金色のベル',
    effects: [2, 4, 6, 8, 10, 12, 14, 16, 18, 20],
    costs: [3_000, 50_000, 200_000, 600_000, 1_500_000, 4_000_000, 10_000_000, 20_000_000, 40_000_000, 100_000_000],
  },
  {
    id: 'helperGain',
    name: '手伝いの手袋',
    effects: [0.02, 0.04, 0.06, 0.08, 0.1, 0.12, 0.14, 0.16, 0.18, 0.2],
    costs: [6_000, 100_000, 400_000, 1_200_000, 3_000_000, 8_000_000, 20_000_000, 40_000_000, 80_000_000, 200_000_000],
    requires: 'starHelper',
  },
  {
    id: 'offlineHours',
    name: '夢の砂時計',
    effects: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
    costs: [2_000, 40_000, 150_000, 500_000, 1_500_000, 4_000_000, 8_000_000, 20_000_000, 40_000_000, 100_000_000],
  },
]

// 自動購入。intervalMs ごとに、選んだ強化をひとつまで買う。
export const AUTO_BUY = { intervalMs: 1000 }

// おやすみ進行。離れていた時間1秒につき perSecond、最大 maxMs ぶんまで貯まる（どちらもショップで伸びる）。
// minMs より短い離席（再読み込みなど）は数えない。
export const OFFLINE = { perSecond: 0.1, minMs: 30_000, maxMs: 2 * 60 * 60 * 1000 }
