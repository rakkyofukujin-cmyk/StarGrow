import { STAGES } from '../game/balance.js'

const FIREWORKS = [
  { x: 22, y: 24, delay: 0 },
  { x: 78, y: 20, delay: 0.25 },
  { x: 50, y: 12, delay: 0.5 },
]
const RAYS = 12

export default function Celebration({ stage }) {
  return (
    <div className="celebration" data-testid="celebration">
      {FIREWORKS.map((firework) => (
        <div
          key={firework.x}
          className="firework"
          aria-hidden="true"
          style={{ left: `${firework.x}%`, top: `${firework.y}%` }}
        >
          {Array.from({ length: RAYS }, (_, i) => (
            <i
              key={i}
              style={{ '--angle': `${(360 / RAYS) * i}deg`, animationDelay: `${firework.delay}s` }}
            />
          ))}
        </div>
      ))}
      <p>
        星が育ちました！
        <strong>{STAGES[stage - 1].name}</strong>
      </p>
    </div>
  )
}
