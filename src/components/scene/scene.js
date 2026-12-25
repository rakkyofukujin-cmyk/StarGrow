import {
  AdditiveBlending,
  Color,
  Group,
  Mesh,
  PerspectiveCamera,
  Scene,
  Sprite,
  SpriteMaterial,
  Vector3,
  WebGLRenderer,
} from 'three'
import { createDelivery } from './delivery.js'
import { createShared, flatMaterial, flatRing, gemStarGeometry, glowTexture, painted } from './kit.js'
import { createMeadow } from './meadow.js'
import { createPieces, PIECE_HEIGHT } from './pieces.js'
import { createResolution } from './resolution.js'
import { createShop } from './shop.js'
import { createSky } from './sky.js'
import { createSkyStar } from './skyStar.js'

// 主人公の目の高さ
const EYE_HEIGHT = 1.5
// 何もしていないときは、足元のかけらも見えるように少しだけ下を向く
const PITCH_OFFSET = -0.12
// 夜のもやで見えなくなり始める距離と、見えなくなる距離。星のランタンを使うと、もやが晴れる
const FOG = { dark: [5, 26], bright: [40, 90] }
// 空からの光の強さ
const SKY_LIGHT = { dark: 1, bright: 2.05 }
const SKY_LIGHT_COLOR = new Color(0.3, 0.32, 0.54)
// 画面の細かさの上限。景色が細かくなったぶんスマホで重くならないよう、控えめにする
const MAX_PIXEL_RATIO = 1.5
// 演出の長さ（秒）
const DELIVERY_SEC = 1.6
const GROWTH_SEC = 2.6

// 始まりの時刻から、演出がどこまで進んだか（0〜1）。始まっていないか、終わっていれば null
function progress(start, now, length) {
  return start !== null && now - start < length ? Math.max(0, now - start) / length : null
}

// GPUが使えず、計算だけで描いている環境か（とても重い）。確かめるための画面はすぐに手放す
function isSoftwareRendered() {
  const context = document.createElement('canvas').getContext('webgl2')
  if (!context) return false
  const info = context.getExtension('WEBGL_debug_renderer_info')
  const name = context.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : context.RENDERER)
  context.getExtension('WEBGL_lose_context')?.loseContext()
  return /swiftshader|llvmpipe|softpipe|basic render/i.test(name)
}

// holder の中に3Dの画面を作る。WebGLが使えない環境では例外を投げる
export function createScene(holder) {
  // 斜めの線をなめらかにする処理は、GPUがないと描く時間が2倍になるので、そのときだけやめる
  const renderer = new WebGLRenderer({ antialias: !isSoftwareRendered(), powerPreference: 'low-power' })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO))
  holder.append(renderer.domElement)

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
  const shared = createShared()
  const nextPixelRatio = createResolution(renderer.getPixelRatio())
  const scene = new Scene()
  const camera = new PerspectiveCamera(60, 1, 0.1, 200)
  // 先に左右、次に上下の向きを変える（頭の動きと同じ順）
  camera.rotation.order = 'YXZ'

  const glowMap = glowTexture()
  const sky = createSky(shared)
  const skyStar = createSkyStar(shared)
  const shop = createShop(shared, glowMap)
  const pieces = createPieces(shared)
  const delivery = createDelivery(shared)
  // 足元の、かけらを拾える範囲
  const rangeRing = flatRing(shared, 0.96, 1, '#ffe08a', 0.55)

  const helper = new Group()
  const helperGlow = new Sprite(
    new SpriteMaterial({ map: glowMap, color: '#8fb0ff', blending: AdditiveBlending, depthWrite: false, fog: false }),
  )
  helperGlow.scale.setScalar(2)
  helper.add(new Mesh(painted(gemStarGeometry(0.32, 0.14), '#dfeaff'), flatMaterial(shared, { lit: true, glow: 0.4, fogged: false })), helperGlow)

  scene.add(
    sky,
    skyStar.group,
    createMeadow(shared),
    shop.group,
    ...pieces.meshes,
    delivery.points,
    helper,
    rangeRing,
  )

  let deliveryRequested = false
  let deliveredAt = null
  let grownAt = null
  let shownStage = null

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

  return {
    // 納品の光を、次に描くときから始める
    deliver() {
      deliveryRequested = true
    },

    render(world, { stage, range, helping, glowing, bright, now }) {
      const still = reducedMotion.matches
      const time = still ? 0 : now
      const pixelRatio = nextPixelRatio(now)
      if (pixelRatio !== renderer.getPixelRatio()) renderer.setPixelRatio(pixelRatio)
      shared.uPixelRatio.value = pixelRatio
      const { player } = world
      const { x, z, yaw, pitch, moving } = player
      shared.uFog.value.set(...(bright ? FOG.bright : FOG.dark))
      shared.uSkyLight.value.copy(SKY_LIGHT_COLOR).multiplyScalar(bright ? SKY_LIGHT.bright : SKY_LIGHT.dark)
      shared.uTime.value = time

      if (deliveryRequested) deliveredAt = now
      deliveryRequested = false
      if (shownStage !== null && stage > shownStage) grownAt = now
      shownStage = stage
      const delivered = still ? null : progress(deliveredAt, now, DELIVERY_SEC)
      const grown = still ? null : progress(grownAt, now, GROWTH_SEC)

      rangeRing.position.set(x, rangeRing.position.y, z)
      rangeRing.scale.setScalar(range)
      pieces.update(world.pieces, { time, yaw, glowing })
      shop.update(time, delivered)
      delivery.update(player, delivered)

      helper.visible = helping
      helper.position.set(world.helper.x, 1 + Math.sin(time * 3) * 0.12, world.helper.z)
      helper.children[0].rotation.y = -yaw + Math.sin(time * 2) * 0.6

      camera.position.set(x, EYE_HEIGHT + (moving ? Math.sin(time * 11) * 0.025 : 0), z)
      camera.rotation.set(pitch + PITCH_OFFSET, -yaw, 0)
      sky.position.set(x, 0, z)
      skyStar.update(player, stage, time, grown)

      renderer.render(scene, camera)
    },

    // かけらのあった場所を、画面上の位置（holderの左上からのpx）に直す。
    // 足元やうしろなど画面の外にあるときは、いちばん近い画面の端（うしろは下の端）にする
    project(place) {
      const point = camera.worldToLocal(new Vector3(place.x, PIECE_HEIGHT, place.z))
      const behind = point.z > -0.1
      point.applyMatrix4(camera.projectionMatrix)
      // 数字が画面の端で欠けないよう、少し内側にする
      const inside = (value) => Math.min(0.65, Math.max(-0.65, value))
      const [x, y] = [inside(behind ? -point.x : point.x), behind ? -0.65 : inside(point.y)]
      return { x: ((x + 1) / 2) * holder.clientWidth, y: ((1 - y) / 2) * holder.clientHeight }
    },

    dispose() {
      observer.disconnect()
      scene.traverse((object) => {
        if (object.isInstancedMesh) object.dispose()
        object.geometry?.dispose()
        object.material?.map?.dispose()
        object.material?.uniforms?.uGrass?.value.dispose()
        object.material?.dispose()
      })
      renderer.dispose()
      renderer.domElement.remove()
    },
  }
}
