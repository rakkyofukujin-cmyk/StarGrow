const CENTER = 120

function starPoints(outer, inner, cx = CENTER, cy = CENTER) {
  return Array.from({ length: 10 }, (_, i) => {
    const radius = i % 2 === 0 ? outer : inner
    const angle = (Math.PI / 5) * i - Math.PI / 2
    return `${(cx + radius * Math.cos(angle)).toFixed(1)},${(cy + radius * Math.sin(angle)).toFixed(1)}`
  }).join(' ')
}

// 段階ごとの姿。段階1は星形になる前の光の粒。
const LOOKS = {
  1: { glow: 34 },
  2: { glow: 52, outer: 26, color: '#ffdf9a' },
  3: { glow: 78, outer: 44, color: '#ffe07a' },
  4: { glow: 98, outer: 58, color: '#ffe680' },
  5: { glow: 118, outer: 66, color: '#fff3b8' },
}

const CONSTELLATION = [
  [30, 62],
  [78, 22],
  [172, 26],
  [214, 84],
  [196, 188],
  [58, 204],
]

export default function Star({ stage }) {
  const { glow, outer, color } = LOOKS[stage]
  return (
    <svg className="star" viewBox="0 0 240 240" data-stage={stage} aria-hidden="true">
      <defs>
        <radialGradient id="star-glow">
          <stop offset="0%" stopColor="#fff4c2" stopOpacity="0.85" />
          <stop offset="45%" stopColor="#ffd97a" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#ffd97a" stopOpacity="0" />
        </radialGradient>
      </defs>
      {stage === 5 && (
        <g className="constellation">
          {CONSTELLATION.map(([x, y]) => (
            <line key={x} x1={CENTER} y1={CENTER} x2={x} y2={y} />
          ))}
          {CONSTELLATION.map(([x, y]) => (
            <polygon key={x} points={starPoints(8, 3.5, x, y)} />
          ))}
        </g>
      )}
      <circle className="star-glow" cx={CENTER} cy={CENTER} r={glow} fill="url(#star-glow)" />
      {stage >= 4 && (
        <g className="star-rings">
          <circle cx={CENTER} cy={CENTER} r="78" />
          <circle cx={CENTER} cy={CENTER} r="90" strokeDasharray="4 10" />
        </g>
      )}
      {outer ? (
        <polygon
          points={starPoints(outer, outer * 0.52)}
          fill={color}
          stroke={color}
          strokeWidth={outer * 0.2}
          strokeLinejoin="round"
        />
      ) : (
        <circle cx={CENTER} cy={CENTER} r="8" fill="#fff6d6" />
      )}
    </svg>
  )
}
