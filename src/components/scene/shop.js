// 納品と買い物をするショップ。きのこの家に、しましまの屋根の売り場がついている。
// 遠くからでもわかるように、看板と大きな星と光の柱を立て、納品できる範囲を輪で示す。
import {
  AdditiveBlending,
  BoxGeometry,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  TorusGeometry,
} from 'three'
import { SHOP } from '../../game/balance.js'
import { canvasTexture, createGlints, flatRing, gemStarGeometry, merged, painted, scatter } from './kit.js'
import { PIECE_LOOKS } from '../pieceLooks.js'

const CREAM = '#fff0d8'
const PINK = '#ff7fa6'
const WOOD = '#b9794a'
const BEAM_HEIGHT = 24
const BEAM_BOTTOM = 2
const STAR_HEIGHT = 4.2

function signTexture() {
  return canvasTexture(256, 80, (context) => {
    context.fillStyle = '#ff8fb3'
    context.beginPath()
    context.roundRect(2, 2, 252, 76, 24)
    context.fill()
    context.fillStyle = '#fff8e2'
    context.beginPath()
    context.roundRect(8, 8, 240, 64, 18)
    context.fill()
    context.fillStyle = '#5a2a58'
    context.font = "700 42px 'Hiragino Maru Gothic ProN', 'Hiragino Sans', 'Yu Gothic UI', 'Noto Sans JP', sans-serif"
    context.textAlign = 'center'
    context.textBaseline = 'middle'
    context.fillText('ショップ', 128, 43)
  })
}

const box = (width, height, depth, x, y, z, color) =>
  painted(new BoxGeometry(width, height, depth).translate(x, y, z), color)

// 建物。1回で描けるよう、色を塗ってまとめる
function houseGeometry() {
  const parts = [
    painted(new CylinderGeometry(1.38, 1.45, 0.1, 24).translate(0, 0.05, 0), '#c9b8e8'),
    // きのこの家
    painted(new CylinderGeometry(0.82, 0.95, 1.7, 18).translate(0, 0.9, -0.3), CREAM),
    painted(
      new SphereGeometry(1.4, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.85, 1).translate(0, 1.65, -0.3),
      (x, y) => new Color('#f2558a').lerp(new Color('#ffa3bd'), (y - 1.65) / 1.2),
    ),
    painted(new CylinderGeometry(1.4, 0.85, 0.14, 28).translate(0, 1.59, -0.3), '#ffd9c9'),
    // 売り場の台と柱
    box(1.7, 0.62, 0.42, 0, 0.41, 0.85, WOOD),
    box(1.86, 0.08, 0.56, 0, 0.76, 0.85, '#ffdca0'),
    box(0.07, 1.6, 0.07, -0.85, 0.8, 1.06, CREAM),
    box(0.07, 1.6, 0.07, 0.85, 0.8, 1.06, CREAM),
  ]
  // 台の飾り板
  for (let i = 0; i < 5; i += 1) parts.push(box(0.26, 0.4, 0.03, -0.64 + i * 0.32, 0.4, 1.07, i % 2 ? '#d8955e' : '#e8ab72'))
  // きのこの屋根の水玉
  for (const [turn, tilt, size] of [[0.15, 0.55, 0.25], [1.1, 0.95, 0.2], [-0.95, 0.9, 0.23], [2.2, 0.6, 0.24], [3.3, 1, 0.22], [-2.1, 0.65, 0.2]]) {
    parts.push(
      painted(
        new SphereGeometry(size, 10, 6)
          .scale(1, 0.25, 1)
          .translate(0, 1.4, 0)
          .rotateX(tilt)
          .rotateY(turn)
          .scale(1, 0.85, 1)
          .translate(0, 1.65, -0.3),
        '#fffaf0',
      ),
    )
  }
  // しましまの日よけと、そのふち
  for (let i = 0; i < 7; i += 1) {
    const x = -0.87 + i * 0.29
    const color = i % 2 ? '#fffaf0' : PINK
    parts.push(
      painted(new BoxGeometry(0.29, 0.05, 0.72).rotateX(0.42).translate(x, 1.66, 0.88), color),
      painted(new CylinderGeometry(0.145, 0.145, 0.04, 12).rotateX(Math.PI / 2).translate(x, 1.5, 1.21), color),
    )
  }
  // 台に並べた品物
  for (let i = 0; i < 4; i += 1) {
    parts.push(painted(gemStarGeometry(0.13, 0.05).translate(-0.6 + i * 0.4, 0.93, 0.9), PIECE_LOOKS[i + 1].color))
  }
  // はじめの場所から続く飛び石
  const length = Math.hypot(SHOP.x, SHOP.z)
  for (let away = 2; away < length - 1; away += 0.95) {
    const side = Math.round(away * 2) % 2 ? 0.16 : -0.16
    const size = 0.26 + scatter(away) * 0.1
    parts.push(painted(new CylinderGeometry(size, size * 1.1, 0.05, 9).translate(side, 0.02, away), '#b6b4e2'))
  }
  return merged(parts)
}

// 窓やランタンなど、自分で光るもの
function lampGeometry() {
  const window = (x, turn) =>
    painted(new CircleGeometry(0.17, 16).translate(0, 1.12, 0.9).rotateY(turn).translate(x, 0, -0.3), '#ffe28a')
  return merged([
    window(0, 0.62),
    window(0, -0.62),
    window(0, Math.PI),
    window(0, Math.PI / 2 + 0.2),
    window(0, -Math.PI / 2 - 0.2),
    painted(new SphereGeometry(0.1, 10, 8).translate(-0.85, 1.32, 1.18), '#ffd36b'),
    painted(new SphereGeometry(0.1, 10, 8).translate(0.85, 1.32, 1.18), '#ffd36b'),
  ])
}

// 屋根の上から立ち上がり、上へいくほど薄れる光の柱。足す光なので、黒に近づけると見えなくなる
function beamGeometry(radius) {
  const color = new Color('#ffdc7a')
  return painted(new CylinderGeometry(radius * 0.7, radius, BEAM_HEIGHT, 14, 8, true).translate(0, BEAM_HEIGHT / 2 + BEAM_BOTTOM, 0), (x, y) => {
    const rise = (y - BEAM_BOTTOM) / BEAM_HEIGHT
    return color.clone().multiplyScalar(Math.min(1, rise / 0.16) * Math.max(0, 1 - rise) ** 1.3)
  })
}

export function createShop(shared, glowMap) {
  const shop = new Group()
  const house = new Mesh(houseGeometry(), new MeshLambertMaterial({ vertexColors: true, emissive: '#ffd9c0', emissiveIntensity: 0.16 }))
  const lamps = new Mesh(lampGeometry(), new MeshBasicMaterial({ vertexColors: true, side: DoubleSide }))

  const star = new Mesh(
    gemStarGeometry(0.55, 0.2),
    new MeshLambertMaterial({ color: '#ffd95e', emissive: '#d08a18', fog: false }),
  )
  star.position.set(0, STAR_HEIGHT, -0.3)
  const light = new Sprite(
    new SpriteMaterial({ map: glowMap, color: '#ffcf66', blending: AdditiveBlending, depthWrite: false, fog: false }),
  )
  light.position.copy(star.position)
  light.scale.setScalar(4)
  const sign = new Sprite(new SpriteMaterial({ map: signTexture(), fog: false }))
  // 光の柱に透けて読めなくならないよう、柱よりあとに描く
  sign.renderOrder = 2
  sign.position.set(0, 3.25, 0.3)
  sign.scale.set(2.6, 0.81, 1)

  const beamMaterial = new MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    blending: AdditiveBlending,
    depthWrite: false,
    side: DoubleSide,
    fog: false,
  })
  const beam = new Mesh(merged([beamGeometry(0.25), beamGeometry(0.75)]), beamMaterial)
  beam.position.z = -0.3
  const area = flatRing(SHOP.reach - 0.12, SHOP.reach, '#ffe08a', 0.7)

  // 日よけのふちと、納品できる範囲のまわりの小さな明かり
  const bulbs = Array.from({ length: 7 }, (_, i) => ({ x: -0.87 + i * 0.29, y: 1.38, z: 1.24, size: 9 }))
  const lanterns = [-0.85, 0.85].map((x) => ({ x, y: 1.32, z: 1.18, size: 40 }))
  const border = Array.from({ length: 16 }, (_, i) => {
    const angle = (i / 16) * Math.PI * 2
    return { x: Math.cos(angle) * SHOP.reach, y: 0.12, z: Math.sin(angle) * SHOP.reach, size: 16 }
  })
  const lights = createGlints(
    shared,
    [...bulbs, ...lanterns, ...border].map((dot, i) => ({ ...dot, color: '#ffd873', phase: i * 1.3, speed: 2, depth: 0.5 })),
    { near: 6, strength: 0.7 },
  )

  // 納品したときに広がる光の輪
  const ripple = new Mesh(
    new TorusGeometry(1, 0.05, 4, 48),
    new MeshBasicMaterial({ color: '#ffe9a8', transparent: true, blending: AdditiveBlending, depthWrite: false }),
  )
  ripple.rotation.x = -Math.PI / 2
  ripple.position.y = 0.1

  shop.add(house, lamps, star, light, sign, beam, area, lights, ripple)
  shop.position.set(SHOP.x, 0, SHOP.z)
  // フィールドの中央を向く
  shop.rotation.y = Math.atan2(-SHOP.x, -SHOP.z)

  return {
    group: shop,
    // delivery は、納品してからの演出の進み具合（0〜1。していなければ null）
    update(time, delivery) {
      const flash = delivery === null ? 0 : Math.sin(Math.PI * delivery)
      star.rotation.y = time * 0.9
      star.position.y = STAR_HEIGHT + Math.sin(time * 1.5) * 0.08
      star.scale.setScalar(1 + flash * 0.35)
      light.position.y = star.position.y
      light.scale.setScalar(4 + Math.sin(time * 1.5) * 0.3 + flash * 4)
      beamMaterial.opacity = 0.2 + flash * 0.45
      ripple.visible = delivery !== null
      if (ripple.visible) {
        ripple.scale.set(1 + delivery * 3.2, 1 + delivery * 3.2, 1)
        ripple.material.opacity = 1 - delivery
      }
    },
  }
}
