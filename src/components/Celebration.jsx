import { STAGES } from '../game/balance.js'

const FIREWORKS = [
  { x: 22, y: 26, delay: 0, color: '#ffe08a', size: 100 },
  { x: 78, y: 22, delay: 0.25, color: '#a9c1ff', size: 110 },
  { x: 50, y: 14, delay: 0.5, color: '#ffb3d1', size: 120 },
  { x: 32, y: 50, delay: 0.8, color: '#a8f5cf', size: 80 },
  { x: 70, y: 48, delay: 1, color: '#dcc6ff', size: 90 },
]
const RAYS = 12

export default function Celebration({ stage }) {
  return (
    <div className="celebration" data-testid="celebration">
      <div className="celebration-light" aria-hidden="true" />
      {FIREWORKS.map(({ x, y, delay, color, size }) => (
        <div
          key={x}
          className="firework"
          aria-hidden="true"
          style={{ left: `${x}%`, top: `${y}%`, '--color': color, '--size': `${size}px`, '--delay': `${delay}s` }}
        >
          <b />
          {Array.from({ length: RAYS }, (_, i) => (
            // 長い光と短い光を交互に
            <i key={i} style={{ '--angle': `${(360 / RAYS) * i}deg`, '--reach': i % 2 ? 0.65 : 1 }} />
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
