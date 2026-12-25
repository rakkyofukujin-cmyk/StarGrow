const STARS = [
  [6, 30],
  [20, 10],
  [36, 22],
  [54, 8],
  [66, 28],
]

export default function Blessing({ bonus }) {
  return (
    <div className="blessing" data-testid="blessing">
      <svg viewBox="0 0 72 40" aria-hidden="true">
        <polyline points={STARS.join(' ')} />
        {STARS.map(([x, y]) => (
          <circle key={x} cx={x} cy={y} r="4" />
        ))}
      </svg>
      <p>
        星座の加護
        <strong>+{bonus.toLocaleString('ja-JP')}</strong>
      </p>
    </div>
  )
}
