// 夜空：空の色、またたく星、天の川、月、オーロラ、遠くの山なみ。
// どれだけ歩いても近づかないよう、全体が主人公についてくる。
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  Group,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  Vector3,
} from 'three'
import { canvasTexture, createGlints, flatMaterial, FOG_COLOR, merged, painted, scatter, screenColor } from './kit.js'

const DOME_RADIUS = 150
const STAR_COUNT = 950
const STAR_COLORS = ['#ffffff', '#dfe8ff', '#bcd2ff', '#fff0cf', '#ffd9c4', '#ffd6ee']
// 天の川が通る大きな円の、軸の向き
const MILKY_WAY_AXIS = new Vector3(0.62, 0.5, 0.6).normalize()
const MOON = new Vector3(-0.56, 0.4, -0.86).normalize().multiplyScalar(130)

const HORIZON = new Color('#5b4fa6')
const ROSE = new Color('#8a5aa8')
const MIDDLE = new Color('#25296f')
const ZENITH = new Color('#0a0d30')
const MILKY = new Color('#6f74c8')

function skyColor(x, y, z) {
  const direction = new Vector3(x, y, z).normalize()
  const height = Math.max(0, direction.y)
  const color = HORIZON.clone().lerp(ROSE, Math.max(0, -direction.z) * 0.6)
  color.lerp(MIDDLE, Math.min(1, height / 0.32)).lerp(ZENITH, Math.min(1, Math.max(0, (height - 0.2) / 0.7)))
  const away = Math.abs(direction.dot(MILKY_WAY_AXIS))
  return color.lerp(MILKY, Math.max(0, 1 - away / 0.24) ** 1.5 * 0.42)
}

function createDome(shared) {
  const dome = new Mesh(
    painted(new SphereGeometry(DOME_RADIUS, 64, 28, 0, Math.PI * 2, 0, Math.PI * 0.55), skyColor, { keepIndex: true }),
    flatMaterial(shared, { fogged: false, depthWrite: false }),
  )
  // 地面や山に隠れるところを塗らずにすむよう、不透明なもののいちばんあとに描く
  dome.renderOrder = 10
  return dome
}

function createStars(shared) {
  const across = new Vector3(0, 1, 0).cross(MILKY_WAY_AXIS).normalize()
  const along = MILKY_WAY_AXIS.clone().cross(across)
  const dots = Array.from({ length: STAR_COUNT }, (_, i) => {
    const random = (n) => scatter(i * 12.9898 + n * 78.233 + 1)
    const angle = random(1) * Math.PI * 2
    const direction = new Vector3()
    const milky = i % 5 < 2
    if (milky) {
      // 天の川のそばに、小さな星を集める
      direction
        .addScaledVector(across, Math.cos(angle))
        .addScaledVector(along, Math.sin(angle))
        .addScaledVector(MILKY_WAY_AXIS, (random(2) + random(3) - 1) * 0.26)
        .normalize()
      direction.y = Math.abs(direction.y)
    } else {
      const height = 0.05 + random(2) * 0.93
      const flat = Math.sqrt(1 - height * height)
      direction.set(Math.cos(angle) * flat, height, Math.sin(angle) * flat)
    }
    const bright = !milky && random(4) > 0.9
    const { x, y, z } = direction.multiplyScalar(DOME_RADIUS * 0.95)
    return {
      x,
      y,
      z,
      size: bright ? 7 + random(5) * 5 : 2 + random(5) * (milky ? 1.4 : 2.4),
      color: STAR_COLORS[Math.floor(random(6) * STAR_COLORS.length)],
      phase: random(7) * Math.PI * 2,
      speed: 0.6 + random(8) * 2.2,
      depth: bright ? 0.45 : 0.15 + random(9) * 0.55,
    }
  })
  return createGlints(shared, dots)
}

function moonTexture() {
  return canvasTexture(256, 256, (context) => {
    // 光の輪の外側の、何も見えないところまで描かないよう、中央を大きくして使う
    context.setTransform(1.4, 0, 0, 1.4, 128 * (1 - 1.4), 128 * (1 - 1.4))
    const halo = context.createRadialGradient(128, 128, 40, 128, 128, 91)
    halo.addColorStop(0, 'rgba(255,240,200,0.55)')
    halo.addColorStop(0.3, 'rgba(255,228,190,0.18)')
    halo.addColorStop(1, 'rgba(255,220,200,0)')
    context.fillStyle = halo
    context.fillRect(0, 0, 256, 256)
    const disc = context.createRadialGradient(114, 112, 8, 128, 128, 46)
    disc.addColorStop(0, '#fffdf0')
    disc.addColorStop(0.7, '#fff0c2')
    disc.addColorStop(1, '#f2d493')
    context.fillStyle = disc
    context.beginPath()
    context.arc(128, 128, 45, 0, Math.PI * 2)
    context.fill()
    context.fillStyle = 'rgba(214,176,112,0.32)'
    for (const [x, y, radius] of [[112, 116, 9], [140, 108, 6], [146, 138, 11], [120, 146, 7], [134, 126, 4], [102, 136, 4]]) {
      context.beginPath()
      context.arc(x, y, radius, 0, Math.PI * 2)
      context.fill()
    }
  })
}

function createMoon() {
  const moon = new Sprite(new SpriteMaterial({ map: moonTexture(), fog: false, depthWrite: false }))
  moon.position.copy(MOON)
  moon.scale.setScalar(40 / 1.4)
  moon.renderOrder = 1
  return moon
}

const AURORA_VERTEX = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec3 place = position;
    float wave = sin(uv.x * 9.0 + uTime * 0.25) + 0.5 * sin(uv.x * 21.0 - uTime * 0.4);
    place.xz *= 1.0 + wave * 0.035;
    place.y += wave * 2.5;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(place, 1.0);
  }
`

const AURORA_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform vec3 uLow;
  uniform vec3 uHigh;
  varying vec2 vUv;
  void main() {
    float streak = 0.65 + 0.2 * sin(vUv.x * 70.0 + uTime * 0.5) + 0.15 * sin(vUv.x * 133.0 - uTime * 0.8);
    float rise = smoothstep(0.0, 0.14, vUv.y) * pow(1.0 - vUv.y, 1.6);
    float ends = smoothstep(0.0, 0.3, vUv.x) * smoothstep(1.0, 0.7, vUv.x);
    gl_FragColor = vec4(mix(uLow, uHigh, smoothstep(0.1, 0.75, vUv.y)), rise * streak * ends * 0.5);
  }
`

// 空にかかる光のカーテン。from から to までの方角（ラジアン。0が奥、プラスが右）に広がる
function createAurora(shared, { from, to, low, high, bottom, top }) {
  const geometry = new PlaneGeometry(1, 1, 48, 1)
  const { position } = geometry.attributes
  for (let i = 0; i < position.count; i += 1) {
    const angle = from + (position.getX(i) + 0.5) * (to - from)
    position.setXYZ(i, Math.sin(angle) * 125, position.getY(i) < 0 ? bottom : top, -Math.cos(angle) * 125)
  }
  const aurora = new Mesh(
    geometry,
    new ShaderMaterial({
      vertexShader: AURORA_VERTEX,
      fragmentShader: AURORA_FRAGMENT,
      uniforms: { uTime: shared.uTime, uLow: { value: screenColor(low) }, uHigh: { value: screenColor(high) } },
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      side: DoubleSide,
    }),
  )
  aurora.frustumCulled = false
  return aurora
}

// ぐるりと囲む山なみ。ふもとほど、もやの色に溶ける
function ridge({ radius, base, sway, seed, color }) {
  const steps = 180
  const height = (i) => {
    const angle = (i / steps) * Math.PI * 2
    const jag = Math.abs(((angle * 7 + seed) % 1) - 0.5) + Math.abs(((angle * 17 + seed * 3) % 1) - 0.5) * 0.45
    // 育てている星に重ならないよう、奥の方角は低くする
    const low = 1 - 0.35 * Math.max(0, Math.cos(angle)) ** 4
    return (base + sway * (0.5 * Math.sin(angle * 3 + seed) + 0.3 * Math.sin(angle * 5 + seed * 2) + jag)) * low
  }
  const point = (i, y) => {
    const angle = (i / steps) * Math.PI * 2
    return [Math.sin(angle) * radius, y, -Math.cos(angle) * radius]
  }
  const positions = []
  for (let i = 0; i < steps; i += 1) {
    // 1周してつながるよう、最後は最初の高さに戻す
    const next = (i + 1) % steps
    const [a, b, c, d] = [point(i, -6), point(i + 1, -6), point(i, height(i)), point(i + 1, height(next))]
    positions.push(...a, ...b, ...c, ...b, ...d, ...c)
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
  const [foot, peak] = [new Color(FOG_COLOR), new Color(color)]
  return painted(geometry, (x, y) => foot.clone().lerp(peak, Math.min(1, Math.max(0, y / base))))
}

function createMountains(shared) {
  const geometry = merged([
    ridge({ radius: 132, base: 11, sway: 6, seed: 1.3, color: '#4b4a96' }),
    ridge({ radius: 118, base: 6, sway: 4, seed: 4.1, color: '#2f3278' }),
  ])
  const mountains = new Mesh(geometry, flatMaterial(shared, { fogged: false }))
  mountains.renderOrder = 9
  return mountains
}

export function createSky(shared) {
  const sky = new Group()
  sky.add(
    createDome(shared),
    createMountains(shared),
    createStars(shared),
    createAurora(shared, { from: -2.3, to: -0.35, low: '#4dffb8', high: '#7a5cff', bottom: 30, top: 88 }),
    createAurora(shared, { from: 0.55, to: 2.6, low: '#54e0ff', high: '#d05cff', bottom: 34, top: 82 }),
    createMoon(),
  )
  return sky
}
