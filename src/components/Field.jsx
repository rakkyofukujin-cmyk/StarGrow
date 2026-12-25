import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react'
import { createWorld, stepWorld } from '../game/world.js'
import { useMovement } from './useMovement.js'

const BURST_MS = 900
const MAX_BURSTS = 16
const PARTICLES = 8

// 画面が止まっていたあとに、一気に進みすぎないための上限（秒）
const MAX_FRAME_SEC = 0.25
// 速く歩いてもかけらを飛び越えないよう、細かく刻んで計算する（秒）
const MAX_STEP_SEC = 0.05

function createParticles() {
  return Array.from({ length: PARTICLES }, (_, i) => {
    const angle = ((i + Math.random()) / PARTICLES) * Math.PI * 2
    const distance = 30 + Math.random() * 30
    return { x: Math.cos(angle) * distance, y: Math.sin(angle) * distance }
  })
}

// 主人公が歩いて、ほしのかけらを集める3Dのフィールド。
// 動きの計算は game/world.js、描画は scene.js（three.jsが大きいので、あとから読み込む）
export default function Field({
  stage,
  speed,
  range,
  pull,
  pieceCount,
  helping,
  helperPace,
  inputDisabled,
  onCollect,
  onHelperCollect,
}) {
  const world = useRef(null)
  const canvasHolder = useRef(null)
  const scene = useRef(null)
  const [sceneFailed, setSceneFailed] = useState(false)
  const [hasMoved, setHasMoved] = useState(false)
  const [bursts, setBursts] = useState([])
  const nextId = useRef(0)

  const handleRelease = useCallback(() => {
    if (world.current) world.current.target = null
  }, [])
  const { stick, readDirection, handlers } = useMovement({
    disabled: inputDisabled,
    onPoint: (clientX, clientY) => {
      if (scene.current && world.current) world.current.target = scene.current.pickGround(clientX, clientY)
    },
    onRelease: handleRelease,
  })

  function addBurst(place, gain, helper) {
    const position = scene.current?.project(place) ?? { x: '50%', y: '50%' }
    const burst = { ...position, gain, helper, id: nextId.current, particles: createParticles() }
    nextId.current += 1
    setBursts((current) => [...current.slice(1 - MAX_BURSTS), burst])
    setTimeout(() => {
      setBursts((current) => current.filter(({ id }) => id !== burst.id))
    }, BURST_MS)
  }

  const handleFrame = useEffectEvent((elapsed, now) => {
    const options = { direction: readDirection(), speed, range, pull, pieceCount, helping, helperPace }
    for (let rest = elapsed; rest > 0; rest -= MAX_STEP_SEC) {
      const step = stepWorld(world.current, options, Math.min(rest, MAX_STEP_SEC))
      if (step.collected.length > 0) {
        const gain = onCollect(step.collected.length)
        step.collected.forEach((place) => addBurst(place, gain, false))
      }
      step.helped.forEach((place) => addBurst(place, onHelperCollect(), true))
    }
    if (world.current.player.moving && !hasMoved) setHasMoved(true)
    scene.current?.render(world.current, { stage, range, helping, now, elapsed })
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
    let cancelled = false
    import('./scene.js')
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
      aria-label="星空のフィールド。WASDか矢印キーで歩いて、ほしのかけらを集めます"
      tabIndex={0}
      data-stage={stage}
      {...handlers}
    >
      <div ref={canvasHolder} className="field-canvas" />
      {sceneFailed && (
        <p className="field-message" role="alert">
          3Dの画面を表示できませんでした。ページを開き直すか、別のブラウザでお試しください。
        </p>
      )}
      {!hasMoved && !sceneFailed && (
        <p className="field-hint">
          <span className="for-touch">ドラッグで歩いて、かけらを集めよう</span>
          <span className="for-mouse">WASDかクリックで歩いて、かけらを集めよう</span>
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
            style={{ left: burst.x, top: burst.y }}
          >
            {burst.particles.map((particle, i) => (
              <i key={i} className="particle" style={{ '--dx': `${particle.x}px`, '--dy': `${particle.y}px` }} />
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
