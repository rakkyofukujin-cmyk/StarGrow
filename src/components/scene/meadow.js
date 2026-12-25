// 歩く草原と、そのまわりの丘・木。地面は平らで、丘と木は歩ける範囲の外にだけある。
import {
  BufferAttribute,
  BufferGeometry,
  CircleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  LinearMipmapNearestFilter,
  Mesh,
  NoColorSpace,
  OctahedronGeometry,
  RepeatWrapping,
  TorusGeometry,
} from 'three'
import { FIELD, SHOP } from '../../game/balance.js'
import { canvasTexture, createGlints, flatMaterial, merged, painted, placeInstance, scatter } from './kit.js'

const EDGE = FIELD.radius + 1.5
const HILL_END = 48
const TUFTS = 460
// 花は、色ごとに CLUSTERS か所、1か所に CLUSTER_SIZE 本ずつ咲く
const CLUSTERS = 5
const CLUSTER_SIZE = 6
const TREES = 64
const FIREFLIES = 46
const FLOWER_COLORS = ['#bfe3ff', '#ffd3ee', '#d9c7ff', '#fff2c2']

const smoothstep = (from, to, value) => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)))
  return t * t * (3 - 2 * t)
}

// 地面の高さ。歩ける範囲は平らで、その外は丘になる
function groundHeight(x, z) {
  const radius = Math.hypot(x, z)
  if (radius <= EDGE) return 0
  const angle = Math.atan2(x, -z)
  const waves = 2.6 + 1.1 * Math.sin(angle * 3 + 1) + 0.8 * Math.sin(angle * 5 + 2.4) + 0.5 * Math.sin(angle * 9 + radius * 0.3)
  // 育てている星が見える奥の方角は、低めにする
  const open = 1 - 0.45 * Math.max(0, Math.cos(angle)) ** 2
  return smoothstep(EDGE, 34, radius) * waves * open
}

// 短い草が生えているような模様。地面の色に掛け合わせる
function grassTexture() {
  const texture = canvasTexture(256, 256, (context) => {
    context.fillStyle = '#b4b4b4'
    context.fillRect(0, 0, 256, 256)
    context.lineCap = 'round'
    for (let i = 0; i < 1500; i += 1) {
      const [x, y] = [scatter(i * 3.1 + 1) * 256, scatter(i * 5.3 + 2) * 256]
      const shade = Math.round(130 + scatter(i * 7.7 + 3) * 105)
      context.strokeStyle = `rgb(${shade} ${shade} ${shade})`
      context.lineWidth = 1 + scatter(i * 2.3) * 1.5
      const [dx, dy] = [(scatter(i * 9.7) - 0.5) * 8, -4 - scatter(i * 4.9) * 9]
      // 端をまたぐ草は反対側にも描き、くり返しても継ぎ目が見えないようにする
      for (const [left, top] of [[0, 0], [256, 0], [-256, 0], [0, 256]]) {
        context.beginPath()
        context.moveTo(x + left, y + top)
        context.lineTo(x + left + dx, y + top + dy)
        context.stroke()
      }
    }
  })
  // 色ではなく、かけ算する濃淡として使う。遠くは軽いほうの補間にする
  texture.colorSpace = NoColorSpace
  texture.minFilter = LinearMipmapNearestFilter
  texture.wrapS = RepeatWrapping
  texture.wrapT = RepeatWrapping
  return texture
}

function groundColor(x, z) {
  const radius = Math.hypot(x, z)
  const patch =
    0.5 + 0.25 * Math.sin(x * 0.55 + Math.sin(z * 0.4) * 1.6) + 0.25 * Math.sin(z * 0.62 + Math.sin(x * 0.35 + 2) * 1.8)
  const color = new Color('#2f8078').lerp(new Color('#58b57e'), patch)
  return color.lerp(new Color('#2c6a80'), smoothstep(EDGE - 1, EDGE + 8, radius) * 0.7)
}

function createGround(shared) {
  const segments = 96
  const radii = [0]
  while (radii.at(-1) < EDGE) radii.push(Math.min(EDGE, radii.at(-1) + 1.25))
  radii.push(19, 21, 23.5, 26.5, 30, 34, 40, HILL_END)
  const positions = []
  const colors = []
  const index = []
  radii.forEach((radius, ring) => {
    for (let i = 0; i <= segments; i += 1) {
      const angle = (i / segments) * Math.PI * 2
      const [x, z] = [Math.cos(angle) * radius, Math.sin(angle) * radius]
      positions.push(x, groundHeight(x, z), z)
      colors.push(...groundColor(x, z).toArray())
      if (ring === 0 || i === segments) continue
      const [a, b] = [(ring - 1) * (segments + 1) + i, ring * (segments + 1) + i]
      index.push(a, a + 1, b, b, a + 1, b + 1)
    }
  })
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
  geometry.setAttribute('color', new BufferAttribute(new Float32Array(colors), 3))
  geometry.setIndex(index)
  geometry.computeVertexNormals()
  const ground = new Mesh(geometry, flatMaterial(shared, { lit: true, grass: grassTexture() }))
  // 草や木に隠れるところを塗らずにすむよう、あとに描く
  ground.renderOrder = 5
  return ground
}

// 歩ける範囲に散らす場所。ショップの建物とは重ならないようにする
function meadowPlace(seed) {
  for (let attempt = 0; ; attempt += 1) {
    const angle = scatter(seed * 3.7 + attempt * 17.3 + 5) * Math.PI * 2
    const radius = Math.sqrt(scatter(seed * 9.1 + attempt * 11.9 + 7)) * (EDGE - 0.4)
    const [x, z] = [Math.cos(angle) * radius, Math.sin(angle) * radius]
    if (Math.hypot(x - SHOP.x, z - SHOP.z) > 1.8) return { x, z }
  }
}

// 草と花が風にゆれる大きさ
const SWAY = 0.18

function createTufts(shared) {
  const positions = []
  const colors = []
  const [root, tip] = [new Color('#2f8078'), new Color('#9be8a4')]
  for (let i = 0; i < 5; i += 1) {
    const angle = (i / 5) * Math.PI * 2
    const [x, z] = [Math.cos(angle) * 0.05, Math.sin(angle) * 0.05]
    const [wx, wz] = [Math.sin(angle) * 0.028, -Math.cos(angle) * 0.028]
    positions.push(x - wx, 0, z - wz, x + wx, 0, z + wz, x * 3.6, 0.24 + scatter(i) * 0.14, z * 3.6)
    colors.push(...root.toArray(), ...root.toArray(), ...tip.toArray())
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
  geometry.setAttribute('color', new BufferAttribute(new Float32Array(colors), 3))
  // 薄い葉なので、陰はつけず、色だけで描く
  const tufts = new InstancedMesh(
    geometry,
    flatMaterial(shared, { sway: SWAY }),
    TUFTS,
  )
  for (let i = 0; i < TUFTS; i += 1) {
    placeInstance(tufts, i, { ...meadowPlace(i), turn: i * 1.7, scale: 0.7 + scatter(i * 2.7) * 0.8 })
  }
  tufts.frustumCulled = false
  return tufts
}

function flowerGeometry(color) {
  const petals = Array.from({ length: 5 }, (_, i) =>
    painted(
      new CircleGeometry(0.055, 6)
        .scale(1, 0.7, 1)
        .rotateX(-Math.PI / 2 + 0.35)
        .translate(0.065, 0.3, 0)
        .rotateY((i / 5) * Math.PI * 2),
      color,
    ),
  )
  return merged([
    ...petals,
    painted(new CircleGeometry(0.035, 6).rotateX(-Math.PI / 2).translate(0, 0.315, 0), '#ffd45e'),
    painted(new CylinderGeometry(0.009, 0.012, 0.3, 3, 1, true).translate(0, 0.15, 0), '#2f7a58'),
  ])
}

// ほのかに光る花。同じ色どうし、いくつかずつ集まって咲く
function createFlowers(shared) {
  const dots = []
  const flowers = FLOWER_COLORS.map((color, kind) => {
    const mesh = new InstancedMesh(flowerGeometry(color), flatMaterial(shared, { sway: SWAY }), CLUSTERS * CLUSTER_SIZE)
    for (let i = 0; i < mesh.count; i += 1) {
      const id = kind * mesh.count + i
      const center = meadowPlace(kind * CLUSTERS + Math.floor(i / CLUSTER_SIZE) + 700)
      const [angle, spread] = [scatter(id * 8.3) * Math.PI * 2, 0.25 + scatter(id * 6.1) * 0.9]
      const place = { x: center.x + Math.cos(angle) * spread, z: center.z + Math.sin(angle) * spread }
      const scale = 0.8 + scatter(id * 4.4) * 0.6
      placeInstance(mesh, i, { ...place, turn: id, scale })
      dots.push({ ...place, y: 0.3 * scale, size: 15, color, phase: id, speed: 0.9, depth: 0.5 })
    }
    mesh.frustumCulled = false
    return mesh
  })
  return [...flowers, createGlints(shared, dots, { near: 6, strength: 0.32 })]
}

function createFireflies(shared) {
  const dots = Array.from({ length: FIREFLIES }, (_, i) => ({
    ...meadowPlace(i + 900),
    y: 0.4 + scatter(i * 3.9) * 1.7,
    size: 7,
    color: i % 3 === 0 ? '#fff0a0' : '#c8ff9a',
    phase: i * 2.1,
    speed: 1.1 + scatter(i) * 1.4,
    depth: 1,
  }))
  return createGlints(shared, dots, { near: 6, drift: 0.7, strength: 0.8 })
}

// とがった木と、まるい木。まわりの丘に立つ
function createTrees(shared) {
  const [dark, light] = [new Color('#245f66'), new Color('#5fb98a')]
  const leaves = (y) => dark.clone().lerp(light, Math.min(1, Math.max(0, (y - 0.7) / 2.6)))
  const trunk = () => painted(new CylinderGeometry(0.11, 0.16, 0.9, 5).translate(0, 0.45, 0), '#6b4a55')
  const pointed = merged([
    trunk(),
    ...[[0.95, 1.3, 1.3], [0.75, 1.15, 2.05], [0.5, 1, 2.8]].map(([radius, height, y]) =>
      painted(new ConeGeometry(radius, height, 7).translate(0, y, 0), (x, at) => leaves(at), { facet: true }),
    ),
  ])
  const puff = [[0.9, 0, 1.75, 0], [0.6, 0.55, 1.35, 0.2], [0.55, -0.5, 1.45, -0.15]]
  const round = merged([
    trunk(),
    ...puff.map(([radius, x, y, z]) =>
      painted(new IcosahedronGeometry(radius, 1).translate(x, y, z), (_, at) => leaves(at + 0.4), { facet: true }),
    ),
  ])
  const half = TREES / 2
  return [pointed, round].map((geometry, kind) => {
    const trees = new InstancedMesh(geometry, flatMaterial(shared, { lit: true }), half)
    for (let i = 0; i < half; i += 1) {
      const seed = i * 2 + kind
      const angle = ((seed + scatter(seed * 1.9) * 0.9) / TREES) * Math.PI * 2 * 3
      const radius = EDGE + 1.8 + scatter(seed * 6.7 + 1) ** 1.3 * 15
      const [x, z] = [Math.sin(angle) * radius, -Math.cos(angle) * radius]
      // 育てている星を隠さないよう、奥の方角の木は小さくする
      const low = 1 - 0.5 * Math.max(0, Math.cos(angle)) ** 6
      placeInstance(trees, i, {
        x,
        y: groundHeight(x, z) - 0.08,
        z,
        turn: seed,
        scale: (0.8 + scatter(seed * 3.3) * 0.7) * low,
        stretch: 0.9 + scatter(seed * 5.9) * 0.35,
      })
    }
    trees.frustumCulled = false
    return trees
  })
}

// ふちに並ぶ水晶と光の線。歩ける範囲の目印になる
function createBorder(shared) {
  const count = 18
  const [low, high] = [new Color('#6a4fd8'), new Color('#e6dcff')]
  const crystal = merged([
    painted(new OctahedronGeometry(0.3).scale(1, 2.1, 1).translate(0, 0.5, 0), (x, y) => low.clone().lerp(high, y), {
      facet: true,
    }),
    painted(
      new OctahedronGeometry(0.17).scale(1, 2, 1).rotateZ(-0.35).translate(0.3, 0.2, 0.08),
      (x, y) => low.clone().lerp(high, y * 1.4),
      { facet: true },
    ),
  ])
  const crystals = new InstancedMesh(
    crystal,
    flatMaterial(shared, { lit: true, glow: 0.35 }),
    count,
  )
  const dots = []
  for (let i = 0; i < count; i += 1) {
    const angle = (i / count) * Math.PI * 2
    const place = { x: Math.cos(angle) * (EDGE - 0.6), z: Math.sin(angle) * (EDGE - 0.6) }
    placeInstance(crystals, i, { ...place, turn: i * 2.3, stretch: 1 + scatter(i * 5) * 0.7 })
    dots.push({ ...place, y: 0.7, size: 60, color: '#a58cff', phase: i, speed: 1, depth: 0.4 })
  }
  crystals.frustumCulled = false
  const rim = new Mesh(
    painted(new TorusGeometry(EDGE, 0.05, 4, 96), '#a9b4ff', { keepIndex: true }),
    flatMaterial(shared),
  )
  rim.rotation.x = -Math.PI / 2
  return [crystals, rim, createGlints(shared, dots, { near: 6, strength: 0.3 })]
}

export function createMeadow(shared) {
  const meadow = new Group()
  meadow.add(
    createGround(shared),
    createTufts(shared),
    ...createFlowers(shared),
    ...createTrees(shared),
    ...createBorder(shared),
    createFireflies(shared),
  )
  return meadow
}
