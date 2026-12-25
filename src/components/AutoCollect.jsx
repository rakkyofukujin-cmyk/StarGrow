import { AUTO_COLLECT } from '../game/balance.js'
import { autoCollectPerSecond, canBuyAutoCollect } from '../game/game.js'

export default function AutoCollect({ game, onBuy, onToggle }) {
  const { autoCollectOwned: owned, autoCollectOn: on } = game
  let status = '未解放'
  if (owned) status = on ? '集めています' : 'お休み中'
  return (
    <section className="panel" aria-label="ちいさな流れ星">
      <div className="panel-title">
        <h2>ちいさな流れ星</h2>
        {owned && (
          <button type="button" className="switch" role="switch" aria-label="自動収集" aria-checked={on} onClick={onToggle}>
            {on ? 'オン' : 'オフ'}
          </button>
        )}
      </div>
      <p>
        放っておいても 1秒に ほしのかけら {autoCollectPerSecond(game).toLocaleString('ja-JP')}個（
        <span data-testid="auto-collect-status">{status}</span>）
      </p>
      <button type="button" className="buy-button" disabled={!canBuyAutoCollect(game)} onClick={onBuy}>
        {owned ? '解放ずみ' : `${AUTO_COLLECT.cost.toLocaleString('ja-JP')} かけらで解放する`}
      </button>
    </section>
  )
}
