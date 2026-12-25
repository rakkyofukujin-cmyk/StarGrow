import { BLESSING } from '../game/balance.js'
import { gainPerTap, tapsUntilBlessing } from '../game/game.js'

export default function BlessingStatus({ game }) {
  const remaining = tapsUntilBlessing(game)
  const percent = Math.floor(((BLESSING.everyTaps - remaining) / BLESSING.everyTaps) * 100)
  return (
    <section className="panel" aria-label="星座の加護">
      <div className="panel-title">
        <h2>星座の加護</h2>
        <span data-testid="total-taps">累計 {game.totalTaps.toLocaleString('ja-JP')} タップ</span>
      </div>
      <div
        className="progress"
        role="progressbar"
        aria-label="次の加護までの進み具合"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
      >
        <div style={{ width: `${percent}%` }} />
      </div>
      <p data-testid="blessing-remaining">
        あと {remaining} タップで +{(gainPerTap(game) * BLESSING.bonusTaps).toLocaleString('ja-JP')} きらめき
      </p>
    </section>
  )
}
