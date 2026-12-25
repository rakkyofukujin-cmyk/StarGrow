// 夜空に浮かぶ、育てている星。段階が上がるたびに、大きさ・色・光り方が変わる
import {
  AdditiveBlending,
  BufferGeometry,
  Color,
  Group,
  LineSegments,
  Mesh,
  PlaneGeometry,
  RingGeometry,
  ShaderMaterial,
  TorusGeometry,
  Vector3,
} from 'three'
import { DUST_MAX, STAGE_LOOKS } from '../stageLooks.js'
import { createGlints, flatMaterial, merged, painted, scatter, screenColor, starGeometry } from './kit.js'

// 月のようにいつも空の同じ方角（はじめに向いている奥）に見える。
// まわりの丘や木より遠くなるよう、遠ざけたぶんだけ大きくして、見かけの大きさを保つ
const DISTANCE = 2.6
const OFFSET = new Vector3(0, 9, -34).multiplyScalar(DISTANCE)

const CONSTELLATION = [
  [-9, 2.2],
  [-5.5, 4.6],
  [5.6, 4.4],
  [9.4, 1.4],
  [7, -2.2],
  [-7.4, -1.8],
]

const RAINBOW = /* glsl */ `
  vec3 rainbow(float turn) { return 0.55 + 0.45 * cos(6.2832 * (turn + vec3(0.0, 0.33, 0.67))); }
`

const BODY_VERTEX = /* glsl */ `
  varying vec3 vPlace;
  varying vec3 vNormal;
  void main() {
    vPlace = position;
    vNormal = normalMatrix * normal;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const BODY_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform vec3 uColor;
  uniform vec3 uAccent;
  uniform float uRainbow;
  uniform float uFlash;
  varying vec3 vPlace;
  varying vec3 vNormal;
  ${RAINBOW}
  void main() {
    float away = length(vPlace.xy);
    vec3 accent = mix(uAccent, rainbow(away * 0.5 + atan(vPlace.y, vPlace.x) / 6.2832 - uTime * 0.08), uRainbow);
    vec3 color = mix(uColor, accent, smoothstep(0.2, 1.15, away) * 0.8);
    float light = dot(normalize(vNormal), vec3(-0.4, 0.7, 0.59));
    color *= 0.86 + 0.22 * light;
    gl_FragColor = vec4(mix(color, vec3(1.0), uFlash * 0.6), 1.0);
  }
`

const HALO_VERTEX = /* glsl */ `
  varying vec2 vPlace;
  void main() {
    vPlace = position.xy * 2.0;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const HALO_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform vec3 uColor;
  uniform vec3 uAccent;
  uniform float uRainbow;
  uniform float uRays;
  uniform float uPulse;
  uniform float uFlash;
  varying vec2 vPlace;
  ${RAINBOW}
  void main() {
    float away = length(vPlace);
    float edge = max(0.0, 1.0 - away);
    float angle = atan(vPlace.y, vPlace.x);
    float wide = pow(0.5 + 0.5 * cos(angle * uRays + uTime * 0.2), 12.0);
    float thin = pow(0.5 + 0.5 * cos(angle * uRays * 2.0 - uTime * 0.3), 24.0);
    float rays = min(1.0, uRays) * (wide * 0.5 + thin * 0.22) * edge * edge * (1.0 + uFlash);
    float halo = edge * edge * (0.42 + 0.3 * uPulse) + exp(-away * away * 30.0) * 0.45;
    vec3 accent = mix(uAccent, rainbow(away * 1.4 + angle / 6.2832 - uTime * 0.08), uRainbow);
    vec3 color = mix(uColor, accent, smoothstep(0.0, 0.4, away));
    gl_FragColor = vec4(color, min(1.0, (halo + rays) * (1.0 + uFlash * 0.8)));
  }
`

// 銀河のように、星のまわりを平たく取り巻く光の粒
function createDust(shared) {
  const colors = ['#d5dcff', '#ffe3b0', '#ffc9ec', '#b8ecff']
  const dust = createGlints(
    shared,
    Array.from({ length: DUST_MAX }, (_, i) => {
      const angle = scatter(i * 4.13 + 3) * Math.PI * 2
      const radius = 5 + scatter(i * 7.77 + 1) * 4
      return {
        x: Math.cos(angle) * radius,
        y: (scatter(i * 2.9 + 8) - 0.5) * 0.5,
        z: Math.sin(angle) * radius,
        size: 2.4 + scatter(i * 3.1) * 2.6,
        color: colors[i % colors.length],
        phase: i,
        speed: 1 + scatter(i * 1.3) * 2,
        depth: 0.6,
      }
    }),
  )
  dust.rotation.set(0.35, 0, -0.2)
  return dust
}

export function createSkyStar(shared) {
  const group = new Group()
  group.scale.setScalar(DISTANCE)
  const white = new Color('#ffffff')
  const uniforms = {
    uTime: shared.uTime,
    uColor: { value: new Color() },
    uAccent: { value: new Color() },
    uRainbow: { value: 0 },
    uRays: { value: 0 },
    uPulse: { value: 0 },
    uFlash: { value: 0 },
  }
  const body = new Mesh(
    starGeometry(1),
    new ShaderMaterial({ vertexShader: BODY_VERTEX, fragmentShader: BODY_FRAGMENT, uniforms }),
  )
  const additive = { transparent: true, depthWrite: false, blending: AdditiveBlending }
  const halo = new Mesh(
    new PlaneGeometry(1, 1),
    new ShaderMaterial({ vertexShader: HALO_VERTEX, fragmentShader: HALO_FRAGMENT, uniforms, ...additive }),
  )
  halo.position.z = -1
  const ringMaterial = flatMaterial(shared, { opacity: 0.8, transparent: true, fogged: false })
  const rings = new Group()
  rings.add(
    new Mesh(painted(new TorusGeometry(3.7, 0.06, 4, 72), '#ffffff', { keepIndex: true }), ringMaterial),
    new Mesh(painted(new TorusGeometry(4.3, 0.035, 4, 72), '#ffffff', { keepIndex: true }), ringMaterial),
  )
  const constellation = new Group()
  const lines = new BufferGeometry().setFromPoints(
    CONSTELLATION.flatMap(([x, y], i) => {
      const [nextX, nextY] = CONSTELLATION[(i + 1) % CONSTELLATION.length]
      return [new Vector3(0, 0, -0.5), new Vector3(x, y, -0.5), new Vector3(x, y, -0.5), new Vector3(nextX, nextY, -0.5)]
    }),
  )
  constellation.add(
    new Mesh(
      merged(CONSTELLATION.map(([x, y]) => painted(starGeometry(0.4).translate(x, y, 0), '#f0f2ff'))),
      flatMaterial(shared, { fogged: false }),
    ),
    createGlints(
      shared,
      CONSTELLATION.map(([x, y], i) => ({ x, y, z: 0.2, size: 26, color: '#aab8ff', phase: i * 1.7, speed: 1.6, depth: 0.5 })),
      { strength: 0.7 },
    ),
    new LineSegments(painted(lines, '#aab4ff'), flatMaterial(shared, { opacity: 0.45, transparent: true, fogged: false })),
  )
  const dust = createDust(shared)
  // 段階が上がったときに広がる光の輪
  const wave = new Mesh(
    painted(new RingGeometry(0.93, 1, 72), '#ffffff', { keepIndex: true }),
    flatMaterial(shared, { fogged: false, additive: true }),
  )
  group.add(halo, body, rings, constellation, dust, wave)

  return {
    group,
    // growth は、段階が上がってからの演出の進み具合（0〜1。上がっていなければ null）
    update({ x, z }, stage, time, growth) {
      const look = STAGE_LOOKS[stage - 1]
      const sway = Math.sin(time * 0.8)
      const flash = growth === null ? 0 : (1 - growth) ** 2
      const pulse = 0.5 + 0.5 * Math.sin(time * look.pulse)
      group.position.set(x, 0, z).add(OFFSET)
      screenColor(look.color, uniforms.uColor.value)
      screenColor(look.accent, uniforms.uAccent.value)
      uniforms.uRainbow.value = look.rainbow ?? 0
      uniforms.uRays.value = look.rays
      uniforms.uPulse.value = pulse
      uniforms.uFlash.value = flash
      body.scale.setScalar(look.size * (1 + pulse * 0.03 + flash * 0.35))
      body.rotation.y = sway * 0.35
      halo.scale.setScalar(look.glow * (1.25 + sway * 0.04 + flash * 0.5))
      ringMaterial.uniforms.uTint.value.set(look.accent).lerp(white, 0.45)
      rings.children.forEach((ring, i) => {
        ring.visible = i < (look.rings ?? 0)
      })
      rings.rotation.set(sway * 0.15, 0.25 + sway * 0.1, 0)
      constellation.visible = look.constellation === true
      dust.visible = look.dust > 0
      dust.geometry.setDrawRange(0, look.dust ?? 0)
      wave.visible = growth !== null
      if (wave.visible) {
        wave.scale.setScalar(look.size + growth * 14)
        wave.material.uniforms.uTint.value.set(look.accent)
        wave.material.uniforms.uOpacity.value = 1 - growth
      }
    },
  }
}
