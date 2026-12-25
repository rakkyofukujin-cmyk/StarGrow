import { useEffect, useRef } from 'react'
import { SHOP_ITEMS } from '../game/balance.js'
import {
  autoCollectPerSecond,
  blessingBonusPieces,
  blessingInterval,
  canBuyShopItem,
  fieldPieceCount,
  helperGainRatio,
  luckyStarRatio,
  nextShopCost,
  offlineMaxMs,
  offlinePerSecond,
  shopBonus,
  shopItemLocked,
} from '../game/game.js'

const HOUR_MS = 3_600_000

// 効果の表示。商品のレベルを入れた状態から、いまの効果を文字にする
const percent = (state, id) => `+${Math.round(shopBonus(state, id) * 100)}%`
const times = (state, id) => `${1 + shopBonus(state, id)}倍`
const offline = (state) => {
  const perHour = Math.round(offlinePerSecond(state) * 3600)
  return `${perHour.toLocaleString('ja-JP')}個（最大${offlineMaxMs(state) / HOUR_MS}時間）`
}

const EFFECTS = {
  speed: { label: '歩く速さ', format: percent },
  range: { label: '拾える範囲', format: percent },
  bag: { label: 'かけら1個あたり', format: times },
  starCall: { label: '流れ星のボーナス', format: times },
  compass: { label: '星座の加護まで', format: (state) => `${blessingInterval(state)}個` },
  autoBoost: {
    label: 'ちいさな流れ星 1秒に',
    format: (state) => `${autoCollectPerSecond(state).toLocaleString('ja-JP')}個`,
  },
  helperBoost: { label: '星の手伝いの速さ', format: percent },
  offlineBoost: { label: 'おやすみ中 1時間に', format: offline },
  fieldPieces: { label: 'フィールドのかけら', format: (state) => `${fieldPieceCount(state)}個` },
  pull: { label: '歩くとかけらを引き寄せる距離', format: (state) => `+${shopBonus(state, 'pull')}` },
  crown: { label: '星座の加護のボーナス', format: (state) => `かけら${blessingBonusPieces(state)}個ぶん` },
  starRate: { label: '流れ星が流れるまでの時間', format: (state) => `-${Math.round(shopBonus(state, 'starRate') * 100)}%` },
  starLuck: { label: '大きな・金の流れ星の割合', format: (state) => `${Math.round(luckyStarRatio(state) * 100)}%` },
  helperGain: { label: '星の手伝いが拾う量', format: (state) => `${Math.round(helperGainRatio(state) * 100)}%` },
  offlineHours: { label: 'おやすみ進行の上限', format: (state) => `${offlineMaxMs(state) / HOUR_MS}時間` },
}

const REQUIRED_NAMES = { autoCollect: 'ちいさな流れ星', starHelper: '星の手伝い' }

function buttonText(cost, locked, requires) {
  if (cost === null) return '最大レベル'
  if (locked) return `${REQUIRED_NAMES[requires]}を解放すると買えます`
  return `${cost.toLocaleString('ja-JP')} かけらで買う`
}

function buttonLabel(name, cost, locked, requires) {
  if (cost === null) return `${name}は最大レベル`
  if (locked) return `${name}は、${buttonText(cost, locked, requires)}`
  return `${name}を${cost.toLocaleString('ja-JP')}かけらで買う`
}

export default function Shop({ game, onBuy, onClose }) {
  const dialog = useRef(null)
  useEffect(() => dialog.current.showModal(), [])

  return (
    <dialog ref={dialog} className="book shop" aria-labelledby="shop-title" onClose={onClose}>
      <header>
        <h2 id="shop-title">ショップ</h2>
        <span>
          手持ち <strong data-testid="shop-sparkles">{game.sparkles.toLocaleString('ja-JP')}</strong> かけら
        </span>
      </header>
      <ul>
        {SHOP_ITEMS.map(({ id, name, costs, requires }) => {
          const level = game.shop[id]
          const cost = nextShopCost(game, id)
          const locked = shopItemLocked(game, id)
          const { label, format } = EFFECTS[id]
          const next = { ...game, shop: { ...game.shop, [id]: level + 1 } }
          return (
            <li key={id} aria-label={name}>
              <div className="panel-title">
                <h3>{name}</h3>
                <span data-testid={`shop-level-${id}`}>
                  Lv {level} / {costs.length}
                </span>
              </div>
              <p data-testid={`shop-effect-${id}`}>
                {label} {format(game, id)}
                {cost !== null && ` → 次は ${format(next, id)}`}
              </p>
              <button
                type="button"
                className="buy-button"
                aria-label={buttonLabel(name, cost, locked, requires)}
                disabled={!canBuyShopItem(game, id)}
                onClick={() => onBuy(id)}
              >
                {buttonText(cost, locked, requires)}
              </button>
            </li>
          )
        })}
      </ul>
      <button type="button" className="close-button" onClick={() => dialog.current.close()}>
        とじる
      </button>
    </dialog>
  )
}
