import { useEffect, useRef } from 'react'
import { SHOP_ITEMS } from '../game/balance.js'
import {
  autoCollectPerSecond,
  blessingInterval,
  canBuyShopItem,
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
