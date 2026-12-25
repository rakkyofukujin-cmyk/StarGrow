import { BLESSING } from '../game/balance.js'
import { blessingInterval, gainPerPiece, piecesUntilBlessing } from '../game/game.js'

export default function BlessingStatus({ game }) {
  const remaining = piecesUntilBlessing(game)
  const every = blessingInterval(game)
  const percent = Math.floor(((every - remaining) / every) * 100)
  return (
    <section className="panel" aria-label="星座の加護">
      <div className="panel-title">
        <h2>星座の加護</h2>
        <span data-testid="total-pieces">累計 {game.totalPieces.toLocaleString('ja-JP')} 個</span>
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
        あと {remaining} 個拾うと +{(gainPerPiece(game) * BLESSING.bonusPieces).toLocaleString('ja-JP')} かけら
      </p>
    </section>
  )
}
