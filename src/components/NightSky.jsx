// 背景の小さな星。毎回同じ配置になるよう、固定の式で散らす。
function scatter(seed) {
  const value = Math.sin(seed) * 43758.5453
  return (value - Math.floor(value)) * 100
}

const DOTS = Array.from({ length: 60 }, (_, i) => ({
  x: scatter(i * 12.9898 + 1),
  y: scatter(i * 78.233 + 2),
  size: 1 + (i % 3),
  delay: (i % 7) * -0.9,
}))

export default function NightSky() {
  return (
    <div className="night-sky" aria-hidden="true">
      {DOTS.map((dot, i) => (
        <i
          key={i}
          style={{
            left: `${dot.x}%`,
            top: `${dot.y}%`,
            width: dot.size,
            height: dot.size,
            animationDelay: `${dot.delay}s`,
          }}
        />
      ))}
    </div>
  )
}
