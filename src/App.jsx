import { useEffect, useEffectEvent, useState } from 'react'
import AutoBuy from './components/AutoBuy.jsx'
import AutoCollect from './components/AutoCollect.jsx'
import Blessing from './components/Blessing.jsx'
import BlessingStatus from './components/BlessingStatus.jsx'
import Book from './components/Book.jsx'
import Celebration from './components/Celebration.jsx'
import Field from './components/Field.jsx'
import LightHand from './components/LightHand.jsx'
import NightSky from './components/NightSky.jsx'
import OfflineReward from './components/OfflineReward.jsx'
import Shop from './components/Shop.jsx'
import ShootingStars from './components/ShootingStars.jsx'
import StageStatus from './components/StageStatus.jsx'
import StarHelper from './components/StarHelper.jsx'
import { AUTO_BUY } from './game/balance.js'
import {
  autoBuy,
  autoCollect,
  buyAutoCollect,
  buyLightHand,
  buyShopItem,
  buyStarHelper,
  catchShootingStar,
  claimOffline,
  collectPieces,
  fieldPieceCount,
  gainPerPiece,
  helperCollect,
  helperPace,
  offlineMaxMs,
  pickupRange,
  playerSpeed,
  shopBonus,
  toggleAutoBuy,
  toggleAutoBuyTarget,
  toggleAutoCollect,
  toggleStarHelper,
} from './game/game.js'
import { useGame } from './useGame.js'
import { useTemporary } from './useTemporary.js'

const CELEBRATION_MS = 2600
const BLESSING_MS = 2000
const CATCH_MS = 1600

export default function App() {
  const { game, saveFailed, update } = useGame()
  const [celebratedStage, celebrate] = useTemporary(CELEBRATION_MS)
  const [blessing, showBlessing] = useTemporary(BLESSING_MS)
  const [caught, showCaught] = useTemporary(CATCH_MS)
  const [bookOpen, setBookOpen] = useState(false)
  const [shopOpen, setShopOpen] = useState(false)

  // ほしのかけらを集める操作。段階が上がったらお祝いし、集めた量と変更前後の状態を返す
  function collect(change) {
    const { before, after } = update(change)
    if (after.stage > before.stage) celebrate(after.stage)
    return { before, after, gain: after.sparkles - before.sparkles }
  }

  // かけら1個あたりの量を返す（数字のポップに使う）。加護のぶんは別に表示する
  function handleCollect(count) {
    const { before, after, gain } = collect((state) => collectPieces(state, count))
    const perPiece = gainPerPiece(before)
    if (gain > perPiece * count) showBlessing({ id: after.totalPieces, bonus: gain - perPiece * count })
    return perPiece
  }

  function handleCatch(type, position) {
    const { after, gain } = collect((state) => catchShootingStar(state, type))
    showCaught({ id: after.totalSparkles, name: type.name, gain, ...position })
  }

  const handleAutoCollect = useEffectEvent(() => collect(autoCollect))
  useEffect(() => {
    if (!game.autoCollectOn) return undefined
    const timer = setInterval(() => handleAutoCollect(), 1000)
    return () => clearInterval(timer)
  }, [game.autoCollectOn])

  const handleAutoBuy = useEffectEvent(() => update(autoBuy))
  useEffect(() => {
    if (!game.autoBuyOn) return undefined
    const timer = setInterval(() => handleAutoBuy(), AUTO_BUY.intervalMs)
    return () => clearInterval(timer)
  }, [game.autoBuyOn])

  const hasOfflineReward = game.offlineSparkles > 0
  const dialogOpen = bookOpen || shopOpen || hasOfflineReward

  return (
    <div className="app">
      <NightSky />
      <header className="header">
        <h1>ほしのたね</h1>
        <p className="sparkles">
          <span className="sparkles-label">ほしのかけら</span>
          <strong data-testid="sparkles">{game.sparkles.toLocaleString('ja-JP')}</strong>
        </p>
      </header>
      <main className="main">
        <div className="field-area">
          <Field
            stage={game.stage}
            speed={playerSpeed(game)}
            range={pickupRange(game)}
            pull={shopBonus(game, 'pull')}
            pieceCount={fieldPieceCount(game)}
            helping={game.starHelperOn}
            helperPace={helperPace(game)}
            inputDisabled={dialogOpen}
            onCollect={handleCollect}
            onHelperCollect={() => collect(helperCollect).gain}
          />
          <nav className="field-menu" aria-label="メニュー">
            <button type="button" className="menu-button" onClick={() => setBookOpen(true)}>
              図鑑
            </button>
            <button type="button" className="menu-button" onClick={() => setShopOpen(true)}>
              ショップ
            </button>
          </nav>
        </div>
        <div className="panels">
          <StageStatus game={game} />
          <LightHand game={game} onBuy={() => update(buyLightHand)} />
          <AutoCollect
            game={game}
            onBuy={() => update(buyAutoCollect)}
            onToggle={() => update(toggleAutoCollect)}
          />
          <StarHelper
            game={game}
            onBuy={() => update(buyStarHelper)}
            onToggle={() => update(toggleStarHelper)}
          />
          <AutoBuy
            game={game}
            onToggle={() => update(toggleAutoBuy)}
            onToggleTarget={(id) => update((state) => toggleAutoBuyTarget(state, id))}
          />
          <BlessingStatus game={game} />
        </div>
        {saveFailed && (
          <p className="save-warning" role="alert">
            このブラウザでは保存できませんでした。ページを閉じると進み具合が消えます。
          </p>
        )}
      </main>
      {/* 図鑑やショップ、おやすみ進行の表示を見ている間は、気づかずに見逃さないよう流れ星を止める */}
      {!dialogOpen && <ShootingStars game={game} onCatch={handleCatch} />}
      {bookOpen && <Book shootingStars={game.shootingStars} onClose={() => setBookOpen(false)} />}
      {shopOpen && (
        <Shop
          game={game}
          onBuy={(id) => update((state) => buyShopItem(state, id))}
          onClose={() => setShopOpen(false)}
        />
      )}
      {hasOfflineReward && (
        <OfflineReward
          sparkles={game.offlineSparkles}
          maxMs={offlineMaxMs(game)}
          onClaim={() => collect(claimOffline)}
        />
      )}
      <div aria-live="polite">
        {celebratedStage !== null && <Celebration key={celebratedStage} stage={celebratedStage} />}
        {blessing && <Blessing key={blessing.id} bonus={blessing.bonus} />}
        {caught && (
          <p
            key={caught.id}
            className="catch-pop"
            data-testid="catch-pop"
            style={{ left: `clamp(72px, ${caught.x}px, 100% - 72px)`, top: `max(40px, ${caught.y}px)` }}
          >
            {caught.name}
            <strong>+{caught.gain.toLocaleString('ja-JP')}</strong>
          </p>
        )}
      </div>
    </div>
  )
}
