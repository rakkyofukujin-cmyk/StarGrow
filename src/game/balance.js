// ゲームバランスの数値はすべてこのファイルで調整する（v0.7時点では仮の値）。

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

// 流れ星の種類。weight は出やすさの比率。
// ボーナスは「かけら1個あたりの量 × bonusPieces」。minBonus より少なければ minBonus になる。
// id はセーブデータに記録されるので変えないこと。
export const SHOOTING_STARS = [
  { id: 'small', name: '小さな流れ星', weight: 60, bonusPieces: 10, minBonus: 20 },
  { id: 'large', name: '大きな流れ星', weight: 30, bonusPieces: 20, minBonus: 40 },
  { id: 'gold', name: '金の流れ星', weight: 10, bonusPieces: 50, minBonus: 100 },
]

// ちいさな流れ星（自動収集）。perSecond は1秒に集まる量。袋には入らず、そのまま使えるかけらになる。
export const AUTO_COLLECT = { cost: 500, perSecond: 1 }

// 星座の加護。歩いて everyPieces 個拾うたびに「かけら1個あたりの量 × bonusPieces」がもらえる。
export const BLESSING = { everyPieces: 100, bonusPieces: 10 }

// 星の手伝い。小さな星が近くのかけらへ飛んでいって、ひとつずつ拾う。
// 拾ったぶんは手伝いの星が自分で納品するので、袋には入らず、そのまま使えるかけらになる。
// 1個の量は「かけら1個あたりの量 × gainRatio」（端数切り捨て、最低 minGain）。
// 歩いて集めるほうが速いよう、動きはゆっくり（speed）、拾うたびに restSec 休む。
export const STAR_HELPER = { cost: 2000, speed: 2.5, reach: 0.4, restSec: 0.8, gainRatio: 0.5, minGain: 1 }

// 3Dフィールド。長さの単位は、主人公の目の高さが1.5になる大きさ。
//   radius 歩ける範囲の半径 / pieceCount かけらの数 / respawnSec 拾われたかけらが別の場所に現れるまでの秒数
//   minSpawnDistance 主人公のすぐそばには現れないための距離 / pullSpeed 引き寄せられるかけらが1秒に進む距離
//   playerSpeed 1秒に進む距離 / pickupRange かけらを拾える距離（この2つと pieceCount はスキルで増える）
export const FIELD = {
  radius: 16,
  pieceCount: 45,
  respawnSec: 1,
  minSpawnDistance: 4,
  playerSpeed: 5,
  pickupRange: 1.2,
  pullSpeed: 6,
}

// 視点の操作。mouseLook と touchLook は、1px動かしたときに向きが変わる角度（ラジアン）。
// keyTurn は、矢印キーで1秒に向きが変わる角度。maxPitch は、見上げる・見下ろす角度の上限
export const CONTROLS = { mouseLook: 0.0035, touchLook: 0.007, keyTurn: 2, maxPitch: 1.2 }

// 持てるかけらの数（スキルの「大きな袋」で増える）。いっぱいになると、納品するまで拾えない
export const CARRY = { capacity: 30 }

// フィールドの中のショップ。(x, z) が場所、bodyRadius は建物にぶつかる距離。
// reach まで近づくと、持っているかけらが納品され、買い物ができる。その中にはかけらは現れない
export const SHOP = { x: 3, z: -8.5, bodyRadius: 1.4, reach: 3.2 }

// スキル（基礎能力）。costs[n] はレベル n+1 にする費用、effects[n] はレベル n+1 での効果（合計）。
// 2つの要素の数は同じで、それが最大レベルになる。effects の意味はスキルごとに違う：
//   speed / range  歩く速さ／拾える範囲が、もとの値の何倍ぶん増えるか
//   carry          持てるかけらの数が何個増えるか
//   fieldPieces    フィールドのかけらが何個増えるか
//   bag            かけら1個あたりの量が、ひかりの手の量の何倍ぶん増えるか
//   starCall       流れ星のボーナスが、もとの量の何倍ぶん増えるか。
//                  流れるまでの待ち時間も、もとの rates[n] 倍ぶん短くなる（要素の数は同じ）
//   compass        星座の加護までの個数が何個減るか
//   offlineBoost   おやすみ進行が1秒に貯める量に、かけら1個あたりの量の何倍を足すか。
//                  貯まる上限も hours[n] 時間延びる（要素の数は同じ）
// id はセーブデータに記録されるので変えないこと。
export const SKILLS = [
  { id: 'speed', name: 'すばやい足', effects: [0.1, 0.2, 0.3, 0.4, 0.5], costs: [100, 4_000, 25_000, 120_000, 500_000] },
  { id: 'carry', name: '大きな袋', effects: [15, 30, 45, 60, 75], costs: [200, 8_000, 50_000, 200_000, 800_000] },
  { id: 'fieldPieces', name: '星の目', effects: [2, 4, 6, 8, 10], costs: [400, 10_000, 60_000, 200_000, 800_000] },
  { id: 'range', name: 'ひろい手', effects: [0.2, 0.4, 0.6, 0.8, 1], costs: [150, 6_000, 40_000, 150_000, 600_000] },
  { id: 'bag', name: 'かがやく袋', effects: [1, 2, 3, 4, 5], costs: [300, 12_000, 100_000, 400_000, 2_000_000] },
  {
    id: 'starCall',
    name: 'ながれ星の呼び声',
    effects: [1, 2, 3, 4, 5],
    rates: [0.03, 0.06, 0.09, 0.12, 0.15],
    costs: [600, 15_000, 80_000, 300_000, 1_000_000],
  },
  { id: 'compass', name: '星座の羅針盤', effects: [12, 24, 36, 48, 60], costs: [1_000, 25_000, 120_000, 400_000, 1_200_000] },
  {
    id: 'offlineBoost',
    name: 'おやすみの星',
    effects: [0.02, 0.04, 0.06, 0.08, 0.1],
    hours: [2, 4, 6, 8, 10],
    costs: [1_500, 30_000, 120_000, 400_000, 1_200_000],
  },
]

// ショップのアイテム。値段は「かけら1個あたりの量 × costPieces」で、minCost より安くはならない。
// 育つほど1個の量が増えるので、値段も同じ割合で上がり、いつでも「かけら何個ぶん」の買い物になる。
//   durationSec  効果が続く秒数。続けて買うと、合計 ITEM_MAX_SEC まで延びる
//   max          まとめて持てる数（時間で切れないアイテム）
// 流れ星の笛だけは、流れ星のボーナスの倍率も値段に掛ける。笛を吹き続けるだけで増えないよう、
// もらえるボーナスの平均より少し高い値段に保つこと。
// id はセーブデータに記録されるので変えないこと。
//   magnet   pull: 拾える範囲の外側どれだけの距離まで、かけらを引き寄せるか
//   dash     speed: 歩く速さが何倍になるか
//   basket   capacity: 持てる数がいくつ増えるか。ふだんの上限を超えて持ち帰り、納品すると使い終わる
export const SHOP_ITEMS = [
  { id: 'magnet', name: '星の磁石', costPieces: 40, minCost: 40, durationSec: 60, pull: 3 },
  { id: 'glow', name: 'ひかりのコンパス', costPieces: 20, minCost: 20, durationSec: 60 },
  { id: 'dash', name: 'ダッシュの羽', costPieces: 30, minCost: 30, durationSec: 30, speed: 2 },
  { id: 'whistle', name: '流れ星の笛', costPieces: 20, minCost: 40, max: 1 },
  { id: 'lantern', name: '星のランタン', costPieces: 15, minCost: 15, durationSec: 90 },
  { id: 'warp', name: 'ワープの星', costPieces: 15, minCost: 15, max: 5 },
  { id: 'basket', name: '大きなカゴ', costPieces: 25, minCost: 25, max: 1, capacity: 60 },
]
export const ITEM_MAX_SEC = 300

// v0.6までのショップの商品の費用。v0.7でなくなった商品と、スキルの上限（Lv 5）を超えるレベルに
// 使われたかけらを、古いセーブデータを開いたときに返すためだけに使う。変えないこと。
export const OLD_SHOP_COSTS = {
  speed: [100, 4_000, 25_000, 120_000, 500_000, 1_500_000, 5_000_000, 12_000_000, 40_000_000, 100_000_000],
  range: [150, 6_000, 40_000, 150_000, 600_000, 2_000_000, 6_000_000, 20_000_000, 50_000_000, 120_000_000],
  bag: [300, 12_000, 100_000, 400_000, 2_000_000, 6_000_000, 20_000_000, 60_000_000, 150_000_000, 400_000_000],
  starCall: [600, 15_000, 80_000, 300_000, 1_000_000, 3_000_000, 8_000_000, 20_000_000, 50_000_000, 120_000_000],
  compass: [1_000, 25_000, 120_000, 400_000, 1_200_000, 4_000_000, 10_000_000, 25_000_000, 50_000_000, 120_000_000],
  autoBoost: [2_000, 40_000, 200_000, 600_000, 2_000_000, 5_000_000, 12_000_000, 30_000_000, 80_000_000, 150_000_000],
  helperBoost: [4_000, 60_000, 300_000, 1_000_000, 2_500_000, 6_000_000, 15_000_000, 30_000_000, 80_000_000, 150_000_000],
  offlineBoost: [1_500, 30_000, 120_000, 400_000, 1_200_000, 3_000_000, 8_000_000, 20_000_000, 40_000_000, 100_000_000],
  fieldPieces: [400, 10_000, 60_000, 200_000, 800_000, 2_000_000, 5_000_000, 15_000_000, 30_000_000, 80_000_000],
  pull: [800, 15_000, 80_000, 300_000, 1_000_000, 2_500_000, 6_000_000, 15_000_000, 30_000_000, 80_000_000],
  crown: [1_200, 25_000, 120_000, 500_000, 1_500_000, 4_000_000, 10_000_000, 25_000_000, 50_000_000, 120_000_000],
  starRate: [2_500, 50_000, 200_000, 600_000, 2_000_000, 5_000_000, 12_000_000, 25_000_000, 60_000_000, 120_000_000],
  starLuck: [3_000, 50_000, 200_000, 600_000, 1_500_000, 4_000_000, 10_000_000, 20_000_000, 40_000_000, 100_000_000],
  helperGain: [6_000, 100_000, 400_000, 1_200_000, 3_000_000, 8_000_000, 20_000_000, 40_000_000, 80_000_000, 200_000_000],
  offlineHours: [2_000, 40_000, 150_000, 500_000, 1_500_000, 4_000_000, 8_000_000, 20_000_000, 40_000_000, 100_000_000],
}

// 自動購入。intervalMs ごとに、選んだ強化をひとつまで買う。
export const AUTO_BUY = { intervalMs: 1000 }

// おやすみ進行。離れていた時間1秒につき perSecond、最大 maxMs ぶんまで貯まる（どちらもスキルで伸びる）。
// minMs より短い離席（再読み込みなど）は数えない。
export const OFFLINE = { perSecond: 0.1, minMs: 30_000, maxMs: 2 * 60 * 60 * 1000 }
