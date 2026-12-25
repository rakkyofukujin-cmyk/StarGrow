import { useEffect, useState } from 'react'
import Celebration from './components/Celebration.jsx'
import LightHand from './components/LightHand.jsx'
import NightSky from './components/NightSky.jsx'
import StageStatus from './components/StageStatus.jsx'
import StarField from './components/StarField.jsx'
import { buyLightHand, tapStar } from './game/game.js'
import { useGame } from './useGame.js'

const CELEBRATION_MS = 2600

export default function App() {
  const { game, saveFailed, update } = useGame()
  const [celebratedStage, setCelebratedStage] = useState(null)

  useEffect(() => {
    if (celebratedStage === null) return undefined
    const timer = setTimeout(() => setCelebratedStage(null), CELEBRATION_MS)
    return () => clearTimeout(timer)
  }, [celebratedStage])

  // 獲得量を返す（数字のポップに使う）
  function handleTap() {
    const { before, after } = update(tapStar)
    if (after.stage > before.stage) setCelebratedStage(after.stage)
    return after.sparkles - before.sparkles
  }

  return (
    <div className="app">
      <NightSky />
      <header className="header">
        <h1>ほしのたね</h1>
        <p className="sparkles">
          <span className="sparkles-label">きらめき</span>
          <strong data-testid="sparkles">{game.sparkles.toLocaleString('ja-JP')}</strong>
        </p>
      </header>
      <main className="main">
        <StarField stage={game.stage} onTap={handleTap} />
        <div className="panels">
          <StageStatus game={game} />
          <LightHand game={game} onBuy={() => update(buyLightHand)} />
        </div>
        {saveFailed && (
          <p className="save-warning" role="alert">
            このブラウザでは保存できませんでした。ページを閉じると進み具合が消えます。
          </p>
        )}
      </main>
      <div aria-live="polite">
        {celebratedStage !== null && <Celebration key={celebratedStage} stage={celebratedStage} />}
      </div>
    </div>
  )
}
