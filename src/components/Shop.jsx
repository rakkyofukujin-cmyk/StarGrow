import { useEffect, useRef } from 'react'
import { SHOP_ITEMS } from '../game/balance.js'
import { canBuyItem, itemCost, itemFull } from '../game/game.js'

const DESCRIPTIONS = {
  magnet: ({ durationSec }) => `${durationSec}秒間、近くのかけらを引き寄せる`,
  glow: ({ durationSec }) => `${durationSec}秒間、かけらの場所が光の柱で見える`,
  dash: ({ durationSec, speed }) => `${durationSec}秒間、歩く速さが${speed}倍になる`,
  whistle: () => 'ショップをとじると、すぐに流れ星が流れる',
  lantern: ({ durationSec }) => `${durationSec}秒間、フィールドが明るくなり、遠くのかけらも見える`,
  warp: () => '好きなときに使うと、ショップの前までひとっとび',
  basket: ({ capacity }) => `1回だけ、持てる数が${capacity}個増える（ふだんより多く納品すると使い終わる）`,
}

function stateText({ id, durationSec, max }, owned) {
  if (durationSec) return owned > 0 ? `あと ${owned}秒` : ''
  if (id === 'warp') return `${owned} / ${max}個`
  return owned > 0 ? '用意ずみ' : ''
}

export default function Shop({ game, onBuy, onClose }) {
  const dialog = useRef(null)
  useEffect(() => dialog.current.showModal(), [])

  return (
    <dialog ref={dialog} className="book shop" aria-labelledby="shop-title" onClose={onClose}>
      <header>
        <h2 id="shop-title">ショップ</h2>
        <span>
          使えるかけら <strong data-testid="shop-sparkles">{game.sparkles.toLocaleString('ja-JP')}</strong>
        </span>
      </header>
      <ul>
        {SHOP_ITEMS.map((item) => {
          const { id, name } = item
          const cost = itemCost(game, id).toLocaleString('ja-JP')
          const full = itemFull(game, id)
          return (
            <li key={id} aria-label={name}>
              <div className="panel-title">
                <h3>{name}</h3>
                <span data-testid={`item-state-${id}`}>{stateText(item, game.items[id])}</span>
              </div>
              <p>{DESCRIPTIONS[id](item)}</p>
              <button
                type="button"
                className="buy-button"
                aria-label={full ? `${name}はこれ以上買えません` : `${name}を${cost}かけらで買う`}
                disabled={!canBuyItem(game, id)}
                onClick={() => onBuy(id)}
              >
                {full ? 'これ以上は買えません' : `${cost} かけらで買う`}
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
