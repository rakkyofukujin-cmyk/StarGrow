// 3Dの部品づくりで共通に使うもの。描く回数を減らすため、動かないものはひとつにまとめ、
// 同じ形がたくさんあるものは InstancedMesh や Points にする。
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  ExtrudeGeometry,
  Object3D,
  Points,
  RingGeometry,
  Mesh,
  MeshBasicMaterial,
  ShaderMaterial,
  Shape,
  SRGBColorSpace,
  Vector2,
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// 夜のもやの色。地平線の空の色に近づけて、遠くの景色が空に溶けこむようにする
export const FOG_COLOR = '#232a68'

// 毎回同じ配置になるよう、固定の式で散らす（0以上1未満）
export function scatter(seed) {
  const value = Math.sin(seed) * 43758.5453
  return value - Math.floor(value)
}

// 自作のシェーダー全部で分け合う値。毎コマ scene.js が書き換える
//   uFog もやで見えなくなり始める距離と、見えなくなる距離
export function createShared() {
  return {
    uTime: { value: 0 },
    uPixelRatio: { value: 1 },
    uFog: { value: new Vector2() },
    uFogColor: { value: new Color(FOG_COLOR) },
  }
}

export function starShape(radius, inner = 0.52) {
  const shape = new Shape()
  for (let i = 0; i < 10; i += 1) {
    const length = i % 2 === 0 ? radius : radius * inner
    const angle = (Math.PI / 5) * i + Math.PI / 2
    shape[i === 0 ? 'moveTo' : 'lineTo'](Math.cos(angle) * length, Math.sin(angle) * length)
  }
  shape.closePath()
  return shape
}

export function starGeometry(radius) {
  const bevel = radius * 0.12
  const depth = radius * 0.3
  return new ExtrudeGeometry(starShape(radius), {
    depth,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
  }).translate(0, 0, -depth / 2)
}

// 宝石のように、中心が盛り上がって面ごとに光る星
export function gemStarGeometry(radius, thickness) {
  const points = Array.from({ length: 10 }, (_, i) => {
    const length = i % 2 === 0 ? radius : radius * 0.5
    const angle = (Math.PI / 5) * i + Math.PI / 2
    return [Math.cos(angle) * length, Math.sin(angle) * length, 0]
  })
  const positions = points.flatMap((point, i) => {
    const next = points[(i + 1) % points.length]
    return [0, 0, thickness, ...point, ...next, 0, 0, -thickness, ...next, ...point]
  })
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
  // 頂点を分け合わないので、面ごとに平らな向きになる
  geometry.computeVertexNormals()
  return geometry
}

export function canvasTexture(width, height, draw) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  draw(canvas.getContext('2d'))
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  return texture
}

export function glowTexture() {
  return canvasTexture(64, 64, (context) => {
    const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32)
    gradient.addColorStop(0, 'rgba(255,255,255,0.9)')
    gradient.addColorStop(0.35, 'rgba(255,255,255,0.3)')
    gradient.addColorStop(1, 'rgba(255,255,255,0)')
    context.fillStyle = gradient
    context.fillRect(0, 0, 64, 64)
  })
}

// 頂点に色を塗る。paint(x, y, z) は色を返す（いつも同じ色なら、色そのものでもよい）。
// facet なら、面ごとに平らな陰をつける。keepIndex なら頂点を分け合ったままにする（まとめない形だけ）
export function painted(source, paint, { facet = false, keepIndex = false } = {}) {
  const geometry = source.index && !keepIndex ? source.toNonIndexed() : source
  geometry.deleteAttribute('uv')
  if (facet) geometry.computeVertexNormals()
  const { position } = geometry.attributes
  const colors = new Float32Array(position.count * 3)
  const color = new Color()
  for (let i = 0; i < position.count; i += 1) {
    color.set(typeof paint === 'function' ? paint(position.getX(i), position.getY(i), position.getZ(i)) : paint)
    color.toArray(colors, i * 3)
  }
  geometry.setAttribute('color', new BufferAttribute(colors, 3))
  return geometry
}

// 色を塗った形をひとつにまとめ、1回で描けるようにする
export function merged(geometries) {
  const result = mergeGeometries(geometries)
  geometries.forEach((geometry) => geometry.dispose())
  return result
}

// 位置と向きから行列を作って、InstancedMesh に並べる
const dummy = new Object3D()
export function placeInstance(mesh, index, { x, y = 0, z, turn = 0, scale = 1, stretch = 1 }) {
  dummy.position.set(x, y, z)
  dummy.rotation.set(0, turn, 0)
  dummy.scale.set(scale, scale * stretch, scale)
  dummy.updateMatrix()
  mesh.setMatrixAt(index, dummy.matrix)
}

export function flatRing(inner, outer, color, opacity) {
  const ring = new Mesh(
    new RingGeometry(inner, outer, 48),
    new MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }),
  )
  ring.rotation.x = -Math.PI / 2
  ring.position.y = 0.04
  return ring
}

// もやの中では、足した光も薄れるようにする。keep は、いちばん遠くでも残る明るさ
export const FOG_FADE = /* glsl */ `
  uniform vec2 uFog;
  float fogFade(float away, float keep) { return mix(1.0, keep, smoothstep(uFog.x, uFog.y, away)); }
`

const GLINT_VERTEX = /* glsl */ `
  attribute vec3 aColor;
  attribute float aSize;
  attribute vec3 aBlink;
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uNear;
  uniform float uDrift;
  uniform float uStrength;
  varying vec3 vColor;
  varying float vAlpha;
  ${FOG_FADE}
  void main() {
    vec3 place = position + uDrift * vec3(
      sin(uTime * 0.5 + aBlink.x), 0.4 * sin(uTime * 0.7 + aBlink.x * 1.7), cos(uTime * 0.4 + aBlink.x * 1.3));
    vec4 view = modelViewMatrix * vec4(place, 1.0);
    gl_Position = projectionMatrix * view;
    vColor = aColor;
    vAlpha = uStrength * (1.0 - aBlink.z * (0.5 + 0.5 * sin(uTime * aBlink.y + aBlink.x)));
    gl_PointSize = aSize * uPixelRatio;
    // uNear が0なら、空の星のようにいつも同じ大きさ。そうでなければ、その距離での大きさ
    if (uNear > 0.0) {
      gl_PointSize = min(gl_PointSize * uNear / max(0.1, -view.z), 48.0 * uPixelRatio);
      vAlpha *= fogFade(-view.z, 0.0);
    }
  }
`

const GLINT_FRAGMENT = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    float light = max(0.0, 1.0 - 2.0 * length(gl_PointCoord - 0.5));
    gl_FragColor = vec4(mix(vColor, vec3(1.0), light * light * 0.6), vAlpha * light * (0.6 + light));
    #include <colorspace_fragment>
  }
`

// またたく光の粒の集まり（1回で描ける）。dots は { x, y, z, size, color, phase, speed, depth } の配列。
//   near 0なら大きさは距離で変わらない / drift ただよう幅
export function createGlints(shared, dots, { near = 0, drift = 0, strength = 1 } = {}) {
  const color = new Color()
  const geometry = new BufferGeometry()
  const attribute = (name, size, read) =>
    geometry.setAttribute(name, new BufferAttribute(new Float32Array(dots.flatMap(read)), size))
  attribute('position', 3, ({ x, y, z }) => [x, y, z])
  attribute('aColor', 3, (dot) => color.set(dot.color).toArray())
  attribute('aSize', 1, ({ size }) => size)
  attribute('aBlink', 3, ({ phase = 0, speed = 0, depth = 0 }) => [phase, speed, depth])
  const points = new Points(
    geometry,
    new ShaderMaterial({
      vertexShader: GLINT_VERTEX,
      fragmentShader: GLINT_FRAGMENT,
      uniforms: {
        uTime: shared.uTime,
        uPixelRatio: shared.uPixelRatio,
        uFog: shared.uFog,
        uNear: { value: near },
        uDrift: { value: drift },
        uStrength: { value: strength },
      },
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    }),
  )
  points.frustumCulled = false
  return points
}
