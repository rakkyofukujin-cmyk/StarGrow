// 納品したときに、主人公からショップへ流れこみ、屋根の上へ舞い上がる光の粒
import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, Points, ShaderMaterial, Vector3 } from 'three'
import { SHOP } from '../../game/balance.js'
import { PIECE_LOOKS } from '../pieceLooks.js'
import { scatter } from './kit.js'

const FLOWING = 36
const RISING = 60

const VERTEX = /* glsl */ `
  attribute vec3 aColor;
  attribute vec3 aSpread;
  attribute vec3 aTiming; // 動き出す時、動く長さ、舞い上がる粒なら1
  uniform vec3 uFrom;
  uniform vec3 uTo;
  uniform float uProgress;
  uniform float uPixelRatio;
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    float t = clamp((uProgress - aTiming.x) / aTiming.y, 0.0, 1.0);
    float arc = sin(t * 3.1416);
    vec3 flow = mix(uFrom, uTo, t * t * (3.0 - 2.0 * t)) + aSpread * arc;
    vec3 rise = uTo + vec3(aSpread.x, 0.0, aSpread.z) * (1.0 - (1.0 - t) * (1.0 - t))
      + vec3(0.0, aSpread.y * (1.9 * t - 1.1 * t * t), 0.0);
    vec4 view = viewMatrix * vec4(mix(flow, rise, aTiming.z), 1.0);
    vColor = aColor;
    vAlpha = min(1.0, arc * 1.6);
    gl_PointSize = min(130.0 / max(0.1, -view.z), 34.0) * uPixelRatio * (1.0 - 0.4 * t);
    gl_Position = projectionMatrix * view;
  }
`

const FRAGMENT = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    vec2 place = abs(gl_PointCoord - 0.5) * 2.0;
    float edge = max(0.0, 1.0 - length(place));
    float cross = max(0.0, 1.0 - place.x * 7.0 - place.y) + max(0.0, 1.0 - place.y * 7.0 - place.x);
    gl_FragColor = vec4(mix(vColor, vec3(1.0), min(1.0, cross)), min(1.0, edge * edge + cross) * vAlpha);
    #include <colorspace_fragment>
  }
`

export function createDelivery(shared) {
  const color = new Color()
  const dots = Array.from({ length: FLOWING + RISING }, (_, i) => {
    const random = (n) => scatter(i * 7.13 + n * 31.7)
    const angle = random(1) * Math.PI * 2
    return i < FLOWING
      ? {
          spread: [Math.cos(angle) * 0.6, 0.5 + random(2) * 0.9, Math.sin(angle) * 0.6],
          timing: [random(3) * 0.25, 0.4, 0],
        }
      : {
          spread: [Math.cos(angle) * (0.5 + random(2) * 1.8), 2 + random(4) * 3, Math.sin(angle) * (0.5 + random(2) * 1.8)],
          timing: [0.28 + random(3) * 0.2, 0.5, 1],
        }
  })
  const geometry = new BufferGeometry()
  const attribute = (name, read) =>
    geometry.setAttribute(name, new BufferAttribute(new Float32Array(dots.flatMap(read)), 3))
  attribute('position', () => [0, 0, 0])
  attribute('aSpread', ({ spread }) => spread)
  attribute('aTiming', ({ timing }) => timing)
  attribute('aColor', (_, i) => color.set(PIECE_LOOKS[i % PIECE_LOOKS.length].color).toArray())
  const uniforms = {
    uFrom: { value: new Vector3() },
    uTo: { value: new Vector3(SHOP.x, 1.3, SHOP.z) },
    uProgress: { value: 0 },
    uPixelRatio: shared.uPixelRatio,
  }
  const points = new Points(
    geometry,
    new ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      uniforms,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    }),
  )
  points.frustumCulled = false
  points.renderOrder = 3

  return {
    points,
    update({ x, z }, progress) {
      points.visible = progress !== null
      if (progress === null) return
      uniforms.uFrom.value.set(x, 0.7, z)
      uniforms.uProgress.value = progress
    },
  }
}
