import { starPoints } from './starPoints.js'

// core は中心の色、color は光の色、end は尾の先の色
const LOOKS = {
  small: { radius: 10, core: '#ffffff', color: '#bcd0ff', end: '#8f9dff' },
  large: { radius: 16, core: '#f2f9ff', color: '#7fb4ff', end: '#b48cff' },
  gold: { radius: 15, core: '#fffbe0', color: '#ffc93a', end: '#ff8f5e' },
}
// 尾のまわりに散る光の粒（x, y, 大きさ）
const SPARKS = [
  [58, 36, 2.4],
  [70, 42, 1.8],
  [76, 24, 2],
  [50, 54, 1.6],
  [86, 32, 1.4],
]

// 左下へ流れる姿。尾は右上に伸びる。
export default function ShootingStarIcon({ id }) {
  const { radius, core, color, end } = LOOKS[id]
  const tail = (width) => {
    const half = radius * width
    return `M${36 - half * 0.7},${60 - half * 0.7} Q${62 - half * 0.4},${38 - half * 0.4} 95,14 Q${62 + half * 0.6},${46 + half * 0.6} ${36 + half * 0.7},${60 + half * 0.7} Z`
  }
  return (
    <svg className="shooting-star-icon" viewBox="0 0 96 96" aria-hidden="true">
      <defs>
        <linearGradient id={`tail-${id}`} x1="0" y1="1" x2="1" y2="0">
          <stop offset="10%" stopColor={color} stopOpacity="0.9" />
          <stop offset="55%" stopColor={end} stopOpacity="0.45" />
          <stop offset="100%" stopColor={end} stopOpacity="0" />
        </linearGradient>
        <radialGradient id={`light-${id}`}>
          <stop offset="0%" stopColor={core} stopOpacity="0.95" />
          <stop offset="35%" stopColor={color} stopOpacity="0.5" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`body-${id}`}>
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="55%" stopColor={core} />
          <stop offset="100%" stopColor={color} />
        </radialGradient>
      </defs>
      <circle cx="36" cy="60" r={radius * 2.1} fill={`url(#light-${id})`} />
      <path d={tail(1)} fill={`url(#tail-${id})`} />
      <path d={tail(0.4)} fill={core} opacity="0.55" />
      {SPARKS.map(([x, y, size]) => (
        <polygon key={x} points={starPoints(size * 1.8, size * 0.6, x, y)} fill={core} />
      ))}
      <polygon
        points={starPoints(radius, radius * 0.52, 36, 60)}
        fill={`url(#body-${id})`}
        stroke={color}
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </svg>
  )
}
