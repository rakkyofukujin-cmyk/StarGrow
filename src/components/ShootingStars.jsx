import { useEffect, useEffectEvent, useState } from 'react'
import { SHOOTING_STAR_TIMING } from '../game/balance.js'
import { pickShootingStar, shootingStarDelay } from '../game/game.js'
import ShootingStarIcon from './ShootingStarIcon.jsx'

function launch(game) {
  return {
    type: pickShootingStar(game, Math.random()),
    fromLeft: Math.random() < 0.5,
    top: 8 + Math.random() * 22,
  }
}

// たまに流れ星をひとつ流す。つかまえるか流れ去ると、次の待ち時間が始まる
export default function ShootingStars({ game, onCatch }) {
  const [flying, setFlying] = useState(null)
  // 待っている間に強化を買っても、待ち時間を最初からやり直さない
  const nextDelay = useEffectEvent(() => shootingStarDelay(game, Math.random()))
  const handleLaunch = useEffectEvent(() => setFlying(launch(game)))

  useEffect(() => {
    const timer = flying
      ? setTimeout(() => setFlying(null), SHOOTING_STAR_TIMING.visibleMs)
      : setTimeout(() => handleLaunch(), nextDelay())
    return () => clearTimeout(timer)
  }, [flying])

  function handleClick(event) {
    const rect = event.currentTarget.getBoundingClientRect()
    onCatch(flying.type, { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 })
    setFlying(null)
  }

  return (
    <div className="shooting-stars">
      <div className="shooting-star-track">
        {flying && (
          <button
            type="button"
            className={`shooting-star ${flying.fromLeft ? 'from-left' : ''}`}
            aria-label={`${flying.type.name}をつかまえる`}
            data-testid="shooting-star"
            style={{ top: `${flying.top}%`, animationDuration: `${SHOOTING_STAR_TIMING.visibleMs}ms` }}
            // 押している間に流れて指やカーソルから外れても、つかまえられるようにする
            onPointerDown={(event) => event.currentTarget.setPointerCapture(event.pointerId)}
            onClick={handleClick}
          >
            <ShootingStarIcon id={flying.type.id} />
          </button>
        )}
      </div>
    </div>
  )
}
