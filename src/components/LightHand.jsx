import { canBuyLightHand, gainPerTap, nextLightHand } from '../game/game.js'

export default function LightHand({ game, onBuy }) {
  const next = nextLightHand(game)
  return (
    <section className="panel" aria-label="ひかりの手">
      <div className="panel-title">
        <h2>ひかりの手</h2>
        <span data-testid="light-hand-level">Lv {game.lightHandLevel}</span>
      </div>
      <p data-testid="light-hand-gain">
        1タップ ＝ {gainPerTap(game)} きらめき
        {next && ` → 次は ${next.gainPerTap}`}
      </p>
      <button type="button" className="buy-button" disabled={!canBuyLightHand(game)} onClick={onBuy}>
        {next ? `${next.cost.toLocaleString('ja-JP')} きらめきで Lv ${game.lightHandLevel + 1} にする` : '最大レベル'}
      </button>
    </section>
  )
}
