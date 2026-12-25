import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { STAR_HELPER } from '../game/balance.js'
import Star from './Star.jsx'

const BURST_MS = 900
const MAX_BURSTS = 16
const PARTICLES = 8

function createParticles() {
  return Array.from({ length: PARTICLES }, (_, i) => {
    const angle = ((i + Math.random()) / PARTICLES) * Math.PI * 2
    const distance = 50 + Math.random() * 50
    return { x: Math.cos(angle) * distance, y: Math.sin(angle) * distance }
  })
}

export default function StarField({ stage, onTap, helping, onHelp }) {
  const [bursts, setBursts] = useState([])
  const nextId = useRef(0)

  function addBurst(values) {
    const burst = { ...values, id: nextId.current, particles: createParticles() }
    nextId.current += 1
    setBursts((current) => [...current.slice(1 - MAX_BURSTS), burst])
    setTimeout(() => {
      setBursts((current) => current.filter(({ id }) => id !== burst.id))
    }, BURST_MS)
  }

  function handleClick(event) {
    const gain = onTap()
    const rect = event.currentTarget.getBoundingClientRect()
    // キーボード操作（detailが0）では座標がないので中央に出す
    const fromPointer = event.detail > 0
    addBurst({
      gain,
      x: fromPointer ? event.clientX - rect.left : rect.width / 2,
      y: fromPointer ? event.clientY - rect.top : rect.height / 2,
    })
  }

  // 星の手伝い。手のタップと見分けられるよう、星の上のほうに青い光で出す
  const handleHelp = useEffectEvent(() => addBurst({ gain: onHelp(), helper: true, x: '50%', y: '30%' }))
  useEffect(() => {
    if (!helping) return undefined
    const timer = setInterval(() => handleHelp(), STAR_HELPER.intervalMs)
    return () => clearInterval(timer)
  }, [helping])

  return (
    <div className="star-field">
      <button type="button" className="star-button" aria-label="星をタップ" onClick={handleClick}>
        <Star stage={stage} />
      </button>
      <div className="effects" aria-hidden="true">
        {bursts.map((burst) => (
          <div key={burst.id} className={burst.helper ? 'helper-burst' : undefined}>
            <i className="flash" />
            <div className="burst" style={{ left: burst.x, top: burst.y }}>
              {burst.particles.map((particle, i) => (
                <i
                  key={i}
                  className="particle"
                  style={{ '--dx': `${particle.x}px`, '--dy': `${particle.y}px` }}
                />
              ))}
              <span className="gain-pop" data-testid={burst.helper ? 'help-pop' : 'gain-pop'}>
                +{burst.gain}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
