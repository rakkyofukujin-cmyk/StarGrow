import { STAGES } from '../game/balance.js'
import { nextStageProgress } from '../game/game.js'

export default function StageStatus({ game }) {
  const progress = nextStageProgress(game)
  const percent = progress ? Math.floor(progress.ratio * 100) : 100
  return (
    <section className="panel" aria-label="星の成長">
      <div className="panel-title">
        <h2 data-testid="stage-name">{STAGES[game.stage - 1].name}</h2>
        <span data-testid="stage-level">
          段階 {game.stage} / {STAGES.length}
        </span>
      </div>
      <div
        className="progress"
        role="progressbar"
        aria-label="次の段階までの進み具合"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
      >
        <div style={{ width: `${percent}%` }} />
      </div>
      <p data-testid="stage-remaining">
        {progress
          ? `次の段階まで あと ${progress.remaining.toLocaleString('ja-JP')} きらめき`
          : 'いちばん輝く星に育ちました'}
      </p>
    </section>
  )
}
