import { canBuyLightHand, gainPerPiece, nextLightHand } from '../game/game.js'

export default function LightHand({ game, onBuy }) {
  const next = nextLightHand(game)
  // かがやく袋のぶんもかけた、次のレベルでの量
  const nextGain = next && gainPerPiece({ ...game, lightHandLevel: game.lightHandLevel + 1 })
  return (
    <section className="panel" aria-label="ひかりの手">
      <div className="panel-title">
        <h2>ひかりの手</h2>
        <span data-testid="light-hand-level">Lv {game.lightHandLevel}</span>
      </div>
      <p data-testid="light-hand-gain">
        かけら1個 ＝ {gainPerPiece(game).toLocaleString('ja-JP')}
        {next && ` → 次は ${nextGain.toLocaleString('ja-JP')}`}
      </p>
      <button type="button" className="buy-button" disabled={!canBuyLightHand(game)} onClick={onBuy}>
        {next ? `${next.cost.toLocaleString('ja-JP')} かけらで Lv ${game.lightHandLevel + 1} にする` : '最大レベル'}
      </button>
    </section>
  )
}
