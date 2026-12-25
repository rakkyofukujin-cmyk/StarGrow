import { useEffect, useRef } from 'react'
import { SHOP_ITEMS } from '../game/balance.js'
import { canBuyShopItem, nextShopCost } from '../game/game.js'

const EFFECTS = {
  speed: { label: '歩く速さ', format: (bonus) => `+${Math.round(bonus * 100)}%` },
  range: { label: '拾える範囲', format: (bonus) => `+${Math.round(bonus * 100)}%` },
  bag: { label: 'かけら1個あたり', format: (bonus) => `+${bonus}` },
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
        {SHOP_ITEMS.map(({ id, name, perLevel, costs }) => {
          const level = game.shop[id]
          const cost = nextShopCost(game, id)
          const { label, format } = EFFECTS[id]
          return (
            <li key={id} aria-label={name}>
              <div className="panel-title">
                <h3>{name}</h3>
                <span data-testid={`shop-level-${id}`}>
                  Lv {level} / {costs.length}
                </span>
              </div>
              <p data-testid={`shop-effect-${id}`}>
                {label} {format(perLevel * level)}
                {cost !== null && ` → 次は ${format(perLevel * (level + 1))}`}
              </p>
              <button
                type="button"
                className="buy-button"
                aria-label={cost === null ? `${name}は最大レベル` : `${name}を${cost.toLocaleString('ja-JP')}かけらで買う`}
                disabled={!canBuyShopItem(game, id)}
                onClick={() => onBuy(id)}
              >
                {cost === null ? '最大レベル' : `${cost.toLocaleString('ja-JP')} かけらで買う`}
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
