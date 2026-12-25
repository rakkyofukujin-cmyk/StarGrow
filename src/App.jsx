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
import Skills from './components/Skills.jsx'
import ShootingStars from './components/ShootingStars.jsx'
import StageStatus from './components/StageStatus.jsx'
import StarHelper from './components/StarHelper.jsx'
import { AUTO_BUY } from './game/balance.js'
import {
  autoBuy,
  autoCollect,
  buyAutoCollect,
  buyLightHand,
  buyItem,
  buySkill,
  buyStarHelper,
  catchShootingStar,
  claimOffline,
  collectPieces,
  consumeItem,
  deliverPieces,
  fieldPieceCount,
  gainPerPiece,
  helperCollect,
  magnetPull,
  offlineMaxMs,
  pickupRange,
  playerSpeed,
  tickItems,
  activeEffects,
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
const DELIVERY_MS = 1600

export default function App() {
  const { game, saveFailed, read, update } = useGame()
  const [celebratedStage, celebrate] = useTemporary(CELEBRATION_MS)
  const [blessing, showBlessing] = useTemporary(BLESSING_MS)
  const [caught, showCaught] = useTemporary(CATCH_MS)
  const [delivered, showDelivered] = useTemporary(DELIVERY_MS)
  const [bookOpen, setBookOpen] = useState(false)
  const [shopOpen, setShopOpen] = useState(false)
  const [skillsOpen, setSkillsOpen] = useState(false)
  const [atShop, setAtShop] = useState(false)
  const [warpId, setWarpId] = useState(0)

  // 使えるほしのかけらが増える操作。段階が上がったらお祝いし、集めた量と変更前後の状態を返す
  function collect(change) {
    const { before, after } = update(change)
    if (after.stage > before.stage) celebrate(after.stage)
    return { before, after, gain: after.sparkles - before.sparkles }
  }

  // かけら1個あたりの量を返す（数字のポップに使う）。加護のぶんは別に表示する
  function handleCollect(count) {
    const { before, after } = update((state) => collectPieces(state, count))
    const perPiece = gainPerPiece(before)
    const bonus = after.carriedSparkles - before.carriedSparkles - perPiece * (after.carriedPieces - before.carriedPieces)
    if (bonus > 0) showBlessing({ id: after.totalPieces, bonus })
    return perPiece
  }

  function handleDeliver() {
    const { before, after, gain } = collect(deliverPieces)
    if (gain > 0) showDelivered({ id: after.totalSparkles, count: before.carriedPieces, gain })
  }

  function handleWarp() {
    const { before, after } = update((state) => consumeItem(state, 'warp'))
    if (after !== before) setWarpId((id) => id + 1)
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
  const dialogOpen = bookOpen || shopOpen || skillsOpen || hasOfflineReward

  // 効いているアイテムの残り時間。図鑑やショップなどを開いて止まっている間は減らない
  const ticking = activeEffects(game).length > 0 && !dialogOpen
  const handleTick = useEffectEvent(() => update(tickItems))
  useEffect(() => {
    if (!ticking) return undefined
    const timer = setInterval(() => handleTick(), 1000)
    return () => clearInterval(timer)
  }, [ticking])

  // カーソルを消して遊んでいる間も使えるように、キーボードでも操作できるようにする
  const handleShortcut = useEffectEvent((event) => {
    if (dialogOpen || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return
    if (event.code === 'KeyE' && atShop) setShopOpen(true)
    if (event.code === 'KeyQ') setSkillsOpen(true)
    if (event.code === 'KeyR') handleWarp()
  })
  useEffect(() => {
    const listener = (event) => handleShortcut(event)
    window.addEventListener('keydown', listener)
    return () => window.removeEventListener('keydown', listener)
  }, [])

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
            game={game}
            readGame={read}
            speed={playerSpeed(game)}
            range={pickupRange(game)}
            pull={magnetPull(game)}
            pieceCount={fieldPieceCount(game)}
            warpId={warpId}
            inputDisabled={dialogOpen}
            onCollect={handleCollect}
            onHelperCollect={() => collect(helperCollect).gain}
            onAtShop={setAtShop}
            onDeliver={handleDeliver}
          />
          <nav className="field-menu" aria-label="メニュー">
            <button type="button" className="menu-button" onClick={() => setBookOpen(true)}>
              図鑑
            </button>
            <button type="button" className="menu-button" onClick={() => setSkillsOpen(true)}>
              スキル
            </button>
          </nav>
          <div className="field-actions">
            {game.items.warp > 0 && !atShop && (
              <button type="button" className="menu-button" onClick={handleWarp}>
                ワープの星を使う（{game.items.warp}）<kbd aria-hidden="true">R</kbd>
              </button>
            )}
            {atShop && (
              <button type="button" className="menu-button shop-button" onClick={() => setShopOpen(true)}>
                ショップで買い物<kbd aria-hidden="true">E</kbd>
              </button>
            )}
          </div>
          <div aria-live="polite">
            {delivered && (
              <p key={delivered.id} className="delivery" data-testid="delivery">
                {delivered.count}個を納品<strong>+{delivered.gain.toLocaleString('ja-JP')}</strong>
              </p>
            )}
          </div>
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
      {/* 図鑑やショップ、スキル、おやすみ進行の表示を見ている間は、気づかずに見逃さないよう流れ星を止める */}
      {!dialogOpen && <ShootingStars game={game} onCatch={handleCatch} onWhistled={() => update((state) => consumeItem(state, 'whistle'))} />}
      {bookOpen && <Book shootingStars={game.shootingStars} onClose={() => setBookOpen(false)} />}
      {skillsOpen && (
        <Skills
          game={game}
          onBuy={(id) => update((state) => buySkill(state, id))}
          onClose={() => setSkillsOpen(false)}
        />
      )}
      {shopOpen && (
        <Shop
          game={game}
          onBuy={(id) => update((state) => buyItem(state, id))}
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
