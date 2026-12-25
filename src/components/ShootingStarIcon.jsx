import { starPoints } from './starPoints.js'

const LOOKS = {
  small: { radius: 11, color: '#d5e2ff' },
  large: { radius: 18, color: '#9fc0ff' },
  gold: { radius: 16, color: '#ffd24a' },
}

// 左下へ流れる姿。尾は右上に伸びる。
export default function ShootingStarIcon({ id }) {
  const { radius, color } = LOOKS[id]
  const half = radius * 0.45
  return (
    <svg className="shooting-star-icon" viewBox="0 0 96 96" aria-hidden="true">
      <defs>
        <linearGradient id={`tail-${id}`} x1="0" y1="1" x2="1" y2="0">
          <stop offset="20%" stopColor={color} stopOpacity="0.85" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon
        points={`${36 - half},${60 - half} 94,20 ${36 + half},${60 + half}`}
        fill={`url(#tail-${id})`}
      />
      <polygon
        points={starPoints(radius, radius * 0.52, 36, 60)}
        fill={color}
        stroke={color}
        strokeWidth="3"
        strokeLinejoin="round"
      />
    </svg>
  )
}
