import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { CONTROLS } from '../game/balance.js'
import { carryRoom } from '../game/game.js'
import { createWorld, isAtShop, shopBearing, stepWorld, turnPlayer, warpToShop } from '../game/world.js'
import CarryStatus from './CarryStatus.jsx'
import { pieceLook } from './pieceLooks.js'
import { useControls } from './useControls.js'

const BURST_MS = 900
const MAX_BURSTS = 16
const PARTICLES = 9

// 画面が止まっていたあとに、一気に進みすぎないための上限（秒）
const MAX_FRAME_SEC = 0.25
// 速く歩いてもかけらを飛び越えないよう、細かく刻んで計算する（秒）
const MAX_STEP_SEC = 0.05

function createParticles() {
  return Array.from({ length: PARTICLES }, (_, i) => {
    const angle = ((i + Math.random()) / PARTICLES) * Math.PI * 2
    const distance = 30 + Math.random() * 34
    return { x: Math.cos(angle) * distance, y: Math.sin(angle) * distance, size: 10 + Math.random() * 10 }
  })
}

// 主人公の目で見ながら歩いて、ほしのかけらを集める3Dのフィールド。
//   readGame         再描画を待たずに、いまのゲームの状態を読む
//   warpId           変わるたびに、ショップの前へ移動する
//   onCollect(個数)  かけらを拾ったとき。1個あたりの量を返す
//   onAtShop(近いか) ショップに近づいたとき、離れたとき / onDeliver() ショップの近くにいる間、毎コマ
// 動きの計算は game/world.js、描画は scene/scene.js（three.jsが大きいので、あとから読み込む）
export default function Field({
  game,
  readGame,
  speed,
  range,
  pull,
  pieceCount,
  warpId,
  inputDisabled,
  onCollect,
  onHelperCollect,
  onAtShop,
  onDeliver,
}) {
  const world = useRef(null)
  const canvasHolder = useRef(null)
  const scene = useRef(null)
  const [sceneFailed, setSceneFailed] = useState(false)
  const [hasMoved, setHasMoved] = useState(false)
  const [bursts, setBursts] = useState([])
  const nextId = useRef(0)
  const arrow = useRef(null)
  const distance = useRef(null)
  const wasAtShop = useRef(false)
  const { stage, starHelperOn: helping } = game

  const { stick, readKeys, handlers } = useControls({
    disabled: inputDisabled,
    onLook: (yaw, pitch) => world.current && turnPlayer(world.current, yaw, pitch),
  })

  function addBurst(place, gain, helper) {
    const position = scene.current?.project(place) ?? { x: '50%', y: '50%' }
    // 拾われたかけらは、別の場所に現れるまで同じ場所に残っているので、色がわかる
    const piece = world.current.pieces.find(({ x, z, hiddenSec }) => hiddenSec > 0 && x === place.x && z === place.z)
    const color = pieceLook(piece?.id ?? 0).color
    const burst = { ...position, gain, helper, color, id: nextId.current, particles: createParticles() }
    nextId.current += 1
    setBursts((current) => [...current.slice(1 - MAX_BURSTS), burst])
    setTimeout(() => {
      setBursts((current) => current.filter(({ id }) => id !== burst.id))
    }, BURST_MS)
  }

  const handleFrame = useEffectEvent((elapsed, now) => {
    const { turn, ...direction } = readKeys()
    turnPlayer(world.current, turn * CONTROLS.keyTurn * elapsed, 0)
    const options = { direction, speed, range, pull, pieceCount, helping }
    for (let rest = elapsed; rest > 0; rest -= MAX_STEP_SEC) {
      const step = stepWorld(world.current, { ...options, room: carryRoom(readGame()) }, Math.min(rest, MAX_STEP_SEC))
      if (step.collected.length > 0) {
        const gain = onCollect(step.collected.length)
        step.collected.forEach((place) => addBurst(place, gain, false))
      }
      step.helped.forEach((place) => addBurst(place, onHelperCollect(), true))
    }
    const atShop = isAtShop(world.current)
    if (atShop !== wasAtShop.current) onAtShop(atShop)
    wasAtShop.current = atShop
    if (atShop) {
      const carried = readGame().carriedPieces
      onDeliver()
      if (readGame().carriedPieces < carried) scene.current?.deliver()
    }
    const bearing = shopBearing(world.current)
    arrow.current.style.transform = `rotate(${bearing.angle.toFixed(2)}rad)`
    distance.current.textContent = atShop ? '' : `${Math.round(bearing.distance)}m`
    if (world.current.player.moving && !hasMoved) setHasMoved(true)
    scene.current?.render(world.current, {
      stage,
      range,
      helping,
      glowing: game.items.glow > 0,
      bright: game.items.lantern > 0,
      now,
    })
  })

  useEffect(() => {
    world.current ??= createWorld()
    let frame
    let previous = null
    function loop(now) {
      const elapsed = previous === null ? 0 : Math.max(0, (now - previous) / 1000)
      previous = now
      handleFrame(Math.min(elapsed, MAX_FRAME_SEC), now / 1000)
      frame = requestAnimationFrame(loop)
    }
    frame = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(frame)
  }, [])

  useEffect(() => {
    if (warpId > 0) warpToShop(world.current)
  }, [warpId])

  useEffect(() => {
    let cancelled = false
    import('./scene/scene.js')
      .then(({ createScene }) => {
        if (!cancelled) scene.current = createScene(canvasHolder.current)
      })
      // 3D表示（WebGL）が使えない環境や、読み込みの失敗
      .catch(() => !cancelled && setSceneFailed(true))
    return () => {
      cancelled = true
      scene.current?.dispose()
      scene.current = null
    }
  }, [])

  return (
    <div
      className="field"
      role="application"
      aria-label="星空のフィールド。WASDか矢印キーの上下で歩き、マウスか矢印キーの左右で向きを変えて、ほしのかけらを集めます"
      tabIndex={0}
      data-stage={stage}
      {...handlers}
    >
      <div ref={canvasHolder} className="field-canvas" />
      <CarryStatus game={game} arrowRef={arrow} distanceRef={distance} />
      {sceneFailed && (
        <p className="field-message" role="alert">
          3Dの画面を表示できませんでした。ページを開き直すか、別のブラウザでお試しください。
        </p>
      )}
      {!hasMoved && !sceneFailed && (
        <p className="field-hint">
          <span className="for-touch">左側をドラッグで歩く・右側をドラッグで見回す</span>
          <span className="for-mouse">WASDで歩く・クリックしてマウスで見回す（Escで戻る）</span>
        </p>
      )}
      {stick && (
        <div className="stick" data-testid="stick" aria-hidden="true" style={{ left: stick.left, top: stick.top }}>
          <i style={{ transform: `translate(${stick.x}px, ${stick.y}px)` }} />
        </div>
      )}
      <div className="effects" aria-hidden="true">
        {bursts.map((burst) => (
          <div
            key={burst.id}
            className={burst.helper ? 'burst helper-burst' : 'burst'}
            style={{ left: burst.x, top: burst.y, '--color': burst.color }}
          >
            <i className="burst-light" />
            {burst.particles.map((particle, i) => (
              <i
                key={i}
                className="particle"
                style={{ '--dx': `${particle.x}px`, '--dy': `${particle.y}px`, '--size': `${particle.size}px` }}
              />
            ))}
            <span className="gain-pop" data-testid={burst.helper ? 'help-pop' : 'gain-pop'}>
              +{burst.gain.toLocaleString('ja-JP')}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}
