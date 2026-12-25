import {
  AdditiveBlending,
  AmbientLight,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CapsuleGeometry,
  CircleGeometry,
  Color,
  ConeGeometry,
  DirectionalLight,
  ExtrudeGeometry,
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  OctahedronGeometry,
  PerspectiveCamera,
  Points,
  PointsMaterial,
  Raycaster,
  RingGeometry,
  Scene,
  Shape,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  TorusGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three'
import { FIELD } from '../game/balance.js'
import { clampToField } from '../game/world.js'
import { DUST_MAX, STAGE_LOOKS } from './stageLooks.js'

// 主人公から見たカメラと注視点の位置。向きは固定なので、画面の上がいつもフィールドの奥になる
const CAMERA_OFFSET = new Vector3(0, 5.6, 8.5)
const LOOK_OFFSET = new Vector3(0, 1.4, -4)
// 育てている星は、月のようにいつも空の同じ方角に見える
const SKY_STAR_OFFSET = new Vector3(0, 6.2, -34)

const PIECE_HEIGHT = 0.7

const CONSTELLATION = [
  [-9, 2.2],
  [-5.5, 4.6],
  [5.6, 4.4],
  [9.4, 1.4],
  [7, -2.2],
  [-7.4, -1.8],
]

// 毎回同じ配置になるよう、固定の式で散らす（0以上1未満）
function scatter(seed) {
  const value = Math.sin(seed) * 43758.5453
  return value - Math.floor(value)
}

function starGeometry(radius) {
  const shape = new Shape()
  for (let i = 0; i < 10; i += 1) {
    const length = i % 2 === 0 ? radius : radius * 0.52
    const angle = (Math.PI / 5) * i + Math.PI / 2
    shape[i === 0 ? 'moveTo' : 'lineTo'](Math.cos(angle) * length, Math.sin(angle) * length)
  }
  shape.closePath()
  const bevel = radius * 0.12
  const depth = radius * 0.3
  return new ExtrudeGeometry(shape, {
    depth,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
  }).translate(0, 0, -depth / 2)
}

function glowTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 64
  canvas.height = 64
  const context = canvas.getContext('2d')
  const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32)
  gradient.addColorStop(0, 'rgba(255,255,255,0.9)')
  gradient.addColorStop(0.35, 'rgba(255,255,255,0.3)')
  gradient.addColorStop(1, 'rgba(255,255,255,0)')
  context.fillStyle = gradient
  context.fillRect(0, 0, 64, 64)
  return new CanvasTexture(canvas)
}

function createSkyDots() {
  const count = 420
  const positions = new Float32Array(count * 3)
  for (let i = 0; i < count; i += 1) {
    const angle = scatter(i * 12.9898 + 1) * Math.PI * 2
    const height = scatter(i * 78.233 + 2) * 0.75 - 0.2
    const flat = Math.sqrt(1 - height * height)
    positions.set([Math.cos(angle) * flat * 70, height * 70, Math.sin(angle) * flat * 70], i * 3)
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(positions, 3))
  return new Points(geometry, new PointsMaterial({ color: '#dfe5ff', size: 2.2, sizeAttenuation: false }))
}

// 夜空に浮かぶ、まるい草原
function createGround() {
  const ground = new Group()
  const floor = new Mesh(
    new CircleGeometry(FIELD.radius + 1.5, 64),
    new MeshLambertMaterial({ color: '#37449a' }),
  )
  floor.rotation.x = -Math.PI / 2
  const rim = new Mesh(
    new TorusGeometry(FIELD.radius + 1.5, 0.12, 6, 96),
    new MeshBasicMaterial({ color: '#8fa0ff' }),
  )
  rim.rotation.x = -Math.PI / 2
  ground.add(floor, rim)

  // 歩いた距離がわかるように、地面に小さな模様を散らす
  const patch = new CircleGeometry(1, 20)
  const patchMaterial = new MeshLambertMaterial({ color: '#414fac' })
  const tuft = new ConeGeometry(0.09, 0.42, 4)
  const tuftMaterial = new MeshLambertMaterial({ color: '#6fa3c9' })
  for (let i = 0; i < 60; i += 1) {
    const angle = scatter(i * 3.7 + 5) * Math.PI * 2
    const radius = Math.sqrt(scatter(i * 9.1 + 7)) * FIELD.radius
    const [x, z] = [Math.cos(angle) * radius, Math.sin(angle) * radius]
    if (i < 22) {
      const mesh = new Mesh(patch, patchMaterial)
      mesh.rotation.x = -Math.PI / 2
      mesh.position.set(x, 0.01 + i * 0.0005, z)
      mesh.scale.setScalar(0.6 + scatter(i) * 1.6)
      ground.add(mesh)
    } else {
      const mesh = new Mesh(tuft, tuftMaterial)
      mesh.position.set(x, 0.2, z)
      ground.add(mesh)
    }
  }

  // ふちに並ぶ水晶。歩ける範囲の目印になる
  const crystal = new OctahedronGeometry(0.5)
  const crystalMaterial = new MeshLambertMaterial({ color: '#b7a4ff', emissive: '#4b3aa8' })
  for (let i = 0; i < 18; i += 1) {
    const angle = (i / 18) * Math.PI * 2
    const mesh = new Mesh(crystal, crystalMaterial)
    mesh.position.set(Math.cos(angle) * (FIELD.radius + 0.9), 0.5, Math.sin(angle) * (FIELD.radius + 0.9))
    mesh.scale.set(0.6, 1 + scatter(i * 5) * 0.8, 0.6)
    ground.add(mesh)
  }
  return ground
}

// マントを着た小さな主人公。+z が正面
function createPlayer() {
  const player = new Group()
  const cloth = new MeshLambertMaterial({ color: '#ff9fb8' })
  const skin = new MeshLambertMaterial({ color: '#ffe3cf' })
  const dark = new MeshBasicMaterial({ color: '#2a2350' })
  const add = (geometry, material, x, y, z) => {
    const mesh = new Mesh(geometry, material)
    mesh.position.set(x, y, z)
    player.add(mesh)
    return mesh
  }
  add(new ConeGeometry(0.46, 0.95, 16), cloth, 0, 0.62, 0)
  add(new SphereGeometry(0.34, 20, 16), skin, 0, 1.2, 0)
  const hat = add(new ConeGeometry(0.37, 0.6, 16), cloth, 0, 1.6, -0.04)
  hat.rotation.x = -0.18
  add(new SphereGeometry(0.1, 10, 8), new MeshBasicMaterial({ color: '#ffe08a' }), 0, 1.91, -0.1)
  const eye = new SphereGeometry(0.045, 8, 6)
  add(eye, dark, -0.12, 1.2, 0.31)
  add(eye, dark, 0.12, 1.2, 0.31)
  const foot = new CapsuleGeometry(0.09, 0.12, 4, 8)
  const feet = [add(foot, dark, -0.16, 0.12, 0), add(foot, dark, 0.16, 0.12, 0)]
  return { group: player, feet }
}

// 銀河のように、星のまわりを平たく取り巻く光の粒
function createDust() {
  const positions = new Float32Array(DUST_MAX * 3)
  for (let i = 0; i < DUST_MAX; i += 1) {
    const angle = scatter(i * 4.13 + 3) * Math.PI * 2
    const radius = 5 + scatter(i * 7.77 + 1) * 4
    const height = (scatter(i * 2.9 + 8) - 0.5) * 0.5
    positions.set([Math.cos(angle) * radius, height, Math.sin(angle) * radius], i * 3)
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(positions, 3))
  const dust = new Points(geometry, new PointsMaterial({ color: '#d5dcff', size: 2, sizeAttenuation: false }))
  dust.rotation.set(0.35, 0, -0.2)
  return dust
}

function flatRing(inner, outer, color, opacity) {
  const ring = new Mesh(
    new RingGeometry(inner, outer, 48),
    new MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }),
  )
  ring.rotation.x = -Math.PI / 2
  ring.position.y = 0.04
  return ring
}

// 夜空に浮かぶ、育てている星。段階が上がるたびに姿が変わる
function createSkyStar(glowMap) {
  const group = new Group()
  const material = new MeshBasicMaterial()
  const body = new Mesh(starGeometry(1), material)
  const glow = new Sprite(
    new SpriteMaterial({ map: glowMap, color: '#ffd97a', blending: AdditiveBlending, depthWrite: false }),
  )
  glow.position.z = -1
  const rings = new Group()
  const ringMaterial = new MeshBasicMaterial({ color: '#ffe9a8', transparent: true, opacity: 0.7 })
  rings.add(
    new Mesh(new TorusGeometry(3.7, 0.05, 6, 64), ringMaterial),
    new Mesh(new TorusGeometry(4.3, 0.03, 6, 64), ringMaterial),
  )
  const constellation = new Group()
  const small = starGeometry(0.4)
  const smallMaterial = new MeshBasicMaterial({ color: '#e4e8ff' })
  for (const [x, y] of CONSTELLATION) {
    const mesh = new Mesh(small, smallMaterial)
    mesh.position.set(x, y, 0)
    constellation.add(mesh)
  }
  const lines = new BufferGeometry().setFromPoints(
    CONSTELLATION.flatMap(([x, y]) => [new Vector3(0, 0, -0.5), new Vector3(x, y, -0.5)]),
  )
  constellation.add(
    new LineSegments(lines, new LineBasicMaterial({ color: '#aab4ff', transparent: true, opacity: 0.6 })),
  )
  const dust = createDust()
  group.add(glow, body, rings, constellation, dust)

  return {
    group,
    update(stage, sway) {
      const look = STAGE_LOOKS[stage - 1]
      const { size, glow: glowSize, color } = look
      material.color.set(color)
      body.scale.setScalar(size)
      body.rotation.y = sway * 0.35
      glow.scale.setScalar(glowSize * (1 + sway * 0.05))
      rings.children.forEach((ring, i) => {
        ring.visible = i < (look.rings ?? 0)
      })
      rings.rotation.set(sway * 0.15, 0.25 + sway * 0.1, 0)
      constellation.visible = look.constellation === true
      dust.geometry.setDrawRange(0, look.dust ?? 0)
    },
  }
}

// holder の中に3Dの画面を作る。WebGLが使えない環境では例外を投げる
export function createScene(holder) {
  const renderer = new WebGLRenderer({ antialias: true, powerPreference: 'low-power' })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  holder.append(renderer.domElement)

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
  const scene = new Scene()
  scene.background = new Color('#11153f')
  const camera = new PerspectiveCamera(55, 1, 0.1, 120)
  const cameraTarget = new Vector3()
  scene.add(new AmbientLight('#a9b4ff', 1.7))
  const moonlight = new DirectionalLight('#fff1cf', 2)
  moonlight.position.set(-4, 9, 6)
  scene.add(moonlight, createGround())

  const skyDots = createSkyDots()
  const glowMap = glowTexture()
  const skyStar = createSkyStar(glowMap)
  const { group: player, feet } = createPlayer()
  const rangeRing = flatRing(0.96, 1, '#ffe08a', 0.55)
  const marker = flatRing(0.28, 0.4, '#ffffff', 0.85)
  scene.add(skyDots, skyStar.group, player, rangeRing, marker)

  const pieceGeometry = starGeometry(0.34)
  const pieceMaterial = new MeshLambertMaterial({ color: '#ffdc73', emissive: '#a8781c' })
  const pieceGlow = new SpriteMaterial({
    map: glowMap,
    color: '#ffcf66',
    blending: AdditiveBlending,
    depthWrite: false,
  })
  const createPiece = () => {
    const piece = new Group()
    const glow = new Sprite(pieceGlow)
    glow.scale.setScalar(1.5)
    piece.add(new Mesh(pieceGeometry, pieceMaterial), glow)
    scene.add(piece)
    return piece
  }
  const pieces = Array.from({ length: FIELD.pieceCount }, createPiece)

  const helper = new Group()
  const helperGlow = new Sprite(
    new SpriteMaterial({ map: glowMap, color: '#8fb0ff', blending: AdditiveBlending, depthWrite: false }),
  )
  helperGlow.scale.setScalar(2)
  helper.add(new Mesh(starGeometry(0.3), new MeshBasicMaterial({ color: '#cfe0ff' })), helperGlow)
  scene.add(helper)

  function resize() {
    const { clientWidth: width, clientHeight: height } = holder
    if (width === 0 || height === 0) return
    renderer.setSize(width, height)
    camera.aspect = width / height
    camera.updateProjectionMatrix()
  }
  resize()
  const observer = new ResizeObserver(resize)
  observer.observe(holder)

  const raycaster = new Raycaster()

  return {
    render(world, { stage, range, helping, now, elapsed }) {
      const time = reducedMotion.matches ? 0 : now
      const { x, z, heading, moving } = world.player

      player.position.set(x, moving ? Math.abs(Math.sin(time * 11)) * 0.08 : 0, z)
      // 近いほうの向きへ、なめらかに振り向く
      const turn = Math.atan2(Math.sin(heading - player.rotation.y), Math.cos(heading - player.rotation.y))
      player.rotation.y += turn * Math.min(1, elapsed * 14)
      feet.forEach((foot, i) => {
        foot.position.z = moving ? Math.sin(time * 11 + i * Math.PI) * 0.16 : 0
      })
      rangeRing.position.set(x, rangeRing.position.y, z)
      rangeRing.scale.setScalar(range)

      marker.visible = world.target !== null
      if (world.target) marker.position.set(world.target.x, marker.position.y, world.target.z)

      // ショップでかけらの数が増えたら、描くものも増やす
      while (pieces.length < world.pieces.length) pieces.push(createPiece())
      world.pieces.forEach((piece, i) => {
        const mesh = pieces[i]
        mesh.visible = piece.hiddenSec === 0
        mesh.position.set(piece.x, PIECE_HEIGHT + Math.sin(time * 2 + i) * 0.12, piece.z)
        mesh.children[0].rotation.y = Math.sin(time * 1.2 + i) * 0.8
      })

      helper.visible = helping
      helper.position.set(world.helper.x, 1 + Math.sin(time * 3) * 0.12, world.helper.z)

      camera.position.set(x, 0, z).add(CAMERA_OFFSET)
      cameraTarget.set(x, 0, z).add(LOOK_OFFSET)
      camera.lookAt(cameraTarget)
      skyDots.position.set(x, 0, z)
      skyStar.group.position.set(x, 0, z).add(SKY_STAR_OFFSET)
      skyStar.update(stage, Math.sin(time * 0.8))

      renderer.render(scene, camera)
    },

    // 画面上の点が指す地面の場所。空を指したときは、その方向のいちばん奥
    pickGround(clientX, clientY) {
      const rect = holder.getBoundingClientRect()
      raycaster.setFromCamera(
        new Vector2(((clientX - rect.left) / rect.width) * 2 - 1, 1 - ((clientY - rect.top) / rect.height) * 2),
        camera,
      )
      const { origin, direction } = raycaster.ray
      const distance = direction.y < 0 ? Math.min(100, -origin.y / direction.y) : 100
      return clampToField({ x: origin.x + direction.x * distance, z: origin.z + direction.z * distance })
    },

    // かけらのあった場所を、画面上の位置（holderの左上からのpx）に直す
    project(place) {
      const point = new Vector3(place.x, PIECE_HEIGHT, place.z).project(camera)
      return { x: ((point.x + 1) / 2) * holder.clientWidth, y: ((1 - point.y) / 2) * holder.clientHeight }
    },

    dispose() {
      observer.disconnect()
      scene.traverse((object) => {
        object.geometry?.dispose()
        object.material?.dispose()
      })
      glowMap.dispose()
      renderer.dispose()
      renderer.domElement.remove()
    },
  }
}
