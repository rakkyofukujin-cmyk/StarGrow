import { STAR_HELPER } from '../game/balance.js'
import { canBuyStarHelper, helperGain } from '../game/game.js'

export default function StarHelper({ game, onBuy, onToggle }) {
  const { starHelperOwned: owned, starHelperOn: on } = game
  let status = '未解放'
  if (owned) status = on ? '手伝っています' : 'お休み中'
  return (
    <section className="panel" aria-label="星の手伝い">
      <div className="panel-title">
        <h2>星の手伝い</h2>
        {owned && (
          <button type="button" className="switch" role="switch" aria-label="自動で拾う" aria-checked={on} onClick={onToggle}>
            {on ? 'オン' : 'オフ'}
          </button>
        )}
      </div>
      <p>
        小さな星がかけらを拾いに行く。1個 ＝ {helperGain(game).toLocaleString('ja-JP')}（
        <span data-testid="star-helper-status">{status}</span>）
      </p>
      <button type="button" className="buy-button" disabled={!canBuyStarHelper(game)} onClick={onBuy}>
        {owned ? '解放ずみ' : `${STAR_HELPER.cost.toLocaleString('ja-JP')} かけらで解放する`}
      </button>
    </section>
  )
}
