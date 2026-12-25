// ほしのかけら。何個あっても、星・光・地面の明かりの3回で描く。
import {
  AdditiveBlending,
  Color,
  CylinderGeometry,
  InstancedBufferAttribute,
  InstancedMesh,
  MeshBasicMaterial,
  Object3D,
  PlaneGeometry,
  ShaderMaterial,
} from 'three'
import { FIELD, SKILLS } from '../../game/balance.js'
import { pieceLook } from '../pieceLooks.js'
import { FOG_FADE, gemStarGeometry, painted } from './kit.js'

export const PIECE_HEIGHT = 0.7
const MAX_PIECES = FIELD.pieceCount + Math.max(...SKILLS.find(({ id }) => id === 'fieldPieces').effects)

const STAR_VERTEX = /* glsl */ `
  attribute vec3 aColor;
  varying vec3 vColor;
  varying vec3 vNormal;
  varying float vAway;
  void main() {
    vec4 view = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
    vColor = aColor;
    vNormal = normalMatrix * mat3(instanceMatrix) * normal;
    vAway = -view.z;
    gl_Position = projectionMatrix * view;
  }
`

const STAR_FRAGMENT = /* glsl */ `
  uniform vec3 uFogColor;
  varying vec3 vColor;
  varying vec3 vNormal;
  varying float vAway;
  ${FOG_FADE}
  void main() {
    vec3 normal = normalize(vNormal);
    float light = max(0.0, dot(normal, vec3(-0.35, 0.72, 0.6)));
    float shine = pow(max(0.0, dot(normal, vec3(0.2, 0.42, 0.885))), 24.0);
    vec3 color = vColor * (0.62 + 0.7 * light) + vec3(0.03 + shine * 0.6);
    gl_FragColor = vec4(mix(uFogColor, color, fogFade(vAway, 0.35)), 1.0);
    #include <colorspace_fragment>
  }
`

// いつもこちらを向く光。遠くのかけらも見つけられるよう、離れても小さくなりすぎず、もやの中でも少し残る
const GLOW_VERTEX = /* glsl */ `
  attribute vec3 aColor;
  attribute vec4 aLight;
  attribute vec2 aMove;
  uniform float uTime;
  varying vec2 vPlace;
  varying vec3 vColor;
  varying float vSoft;
  varying float vFlare;
  ${FOG_FADE}
  void main() {
    vec4 view = modelViewMatrix * vec4(instanceMatrix[3].xyz, 1.0);
    float shown = length(instanceMatrix[0].xyz);
    float away = -view.z;
    float wave = pow(0.5 + 0.5 * sin(uTime * aLight.x + aMove.x), aLight.z);
    float light = fogFade(away, 0.4);
    float angle = uTime * aMove.y;
    vPlace = mat2(cos(angle), sin(angle), -sin(angle), cos(angle)) * position.xy * 2.0;
    vColor = aColor;
    vSoft = light * (1.0 - aLight.y + aLight.y * wave);
    vFlare = light * aLight.w * (0.3 + 0.7 * wave);
    view.xy += position.xy * 2.1 * shown * clamp(away / 10.0, 1.0, 2.4);
    gl_Position = projectionMatrix * view;
    // 光の下のほうが地面に切り取られないよう、少しだけ手前にあることにする
    vec4 front = projectionMatrix * (view + vec4(0.0, 0.0, min(1.5, away * 0.5), 0.0));
    gl_Position.z = front.z / front.w * gl_Position.w;
  }
`

const GLOW_FRAGMENT = /* glsl */ `
  varying vec2 vPlace;
  varying vec3 vColor;
  varying float vSoft;
  varying float vFlare;
  void main() {
    float edge = max(0.0, 1.0 - length(vPlace));
    vec2 far = abs(vPlace);
    float cross = max(0.0, 1.0 - far.x * 14.0 - far.y * 0.6) + max(0.0, 1.0 - far.y * 14.0 - far.x * 0.6);
    // 星の色が白く飛ばないよう、中心は控えめにして、まわりを光らせる
    float around = smoothstep(0.05, 0.4, length(vPlace));
    float light = edge * edge * (0.25 + 0.75 * around) * vSoft + cross * edge * vFlare * (0.35 + 0.65 * around);
    gl_FragColor = vec4(mix(vColor, vec3(1.0), min(1.0, cross * edge * vFlare) * 0.4), min(1.0, light));
    #include <colorspace_fragment>
  }
`

const POOL_VERTEX = /* glsl */ `
  attribute vec3 aColor;
  varying vec2 vPlace;
  varying vec3 vColor;
  varying float vLight;
  ${FOG_FADE}
  void main() {
    float shown = length(instanceMatrix[0].xyz);
    vec4 view = viewMatrix * vec4(
      instanceMatrix[3].x + position.x * 2.4 * shown, 0.03, instanceMatrix[3].z + position.y * 2.4 * shown, 1.0);
    vPlace = position.xy * 2.0;
    vColor = aColor;
    vLight = 0.34 * fogFade(-view.z, 0.0);
    gl_Position = projectionMatrix * view;
  }
`

const POOL_FRAGMENT = /* glsl */ `
  varying vec2 vPlace;
  varying vec3 vColor;
  varying float vLight;
  void main() {
    float edge = max(0.0, 1.0 - length(vPlace));
    gl_FragColor = vec4(vColor, edge * edge * vLight);
    #include <colorspace_fragment>
  }
`

export function createPieces(shared) {
  const looks = Array.from({ length: MAX_PIECES }, (_, id) => pieceLook(id))
  const color = new Color()
  const perPiece = (size, read) =>
    new InstancedBufferAttribute(new Float32Array(looks.flatMap((look, id) => read(look, id))), size)
  const colors = perPiece(3, (look) => color.set(look.color).toArray())
  const { uTime, uFog, uFogColor } = shared
  const additive = { transparent: true, depthWrite: false, blending: AdditiveBlending }

  const starGeometry = gemStarGeometry(0.36, 0.15).setAttribute('aColor', colors)
  const stars = new InstancedMesh(
    starGeometry,
    new ShaderMaterial({ vertexShader: STAR_VERTEX, fragmentShader: STAR_FRAGMENT, uniforms: { uFog, uFogColor } }),
    MAX_PIECES,
  )
  const glowGeometry = new PlaneGeometry(1, 1)
    .setAttribute('aColor', colors)
    .setAttribute('aLight', perPiece(4, ({ speed, depth, sharp, flare }) => [speed, depth, sharp, flare]))
    .setAttribute('aMove', perPiece(2, ({ spin }, id) => [id * 1.9, spin]))
  const glows = new InstancedMesh(
    glowGeometry,
    new ShaderMaterial({
      vertexShader: GLOW_VERTEX,
      fragmentShader: GLOW_FRAGMENT,
      uniforms: { uTime, uFog },
      ...additive,
    }),
    MAX_PIECES,
  )
  const pools = new InstancedMesh(
    new PlaneGeometry(1, 1).rotateX(Math.PI).setAttribute('aColor', colors),
    new ShaderMaterial({ vertexShader: POOL_VERTEX, fragmentShader: POOL_FRAGMENT, uniforms: { uFog }, ...additive }),
    MAX_PIECES,
  )
  // ひかりのコンパスを使っている間だけ見える、かけらの場所の光の柱。ショップや木のうしろにあっても、透けて見える
  const beam = new Color('#9fe8ff')
  const pillars = new InstancedMesh(
    painted(new CylinderGeometry(0.03, 0.06, 7, 6, 4, true).translate(0, 3.5, 0), (x, y) =>
      beam.clone().multiplyScalar(1 - y / 9),
    ),
    new MeshBasicMaterial({ vertexColors: true, opacity: 0.75, fog: false, depthTest: false, ...additive }),
    MAX_PIECES,
  )
  pillars.renderOrder = 1
  const meshes = [stars, glows, pools, pillars]
  for (const mesh of meshes) {
    // 場所はどれも同じなので、計算と転送は1回ですませる
    mesh.instanceMatrix = stars.instanceMatrix
    mesh.frustumCulled = false
  }

  const place = new Object3D()
  return {
    meshes,
    update(pieces, { time, yaw, glowing }) {
      const count = Math.min(pieces.length, MAX_PIECES)
      for (let i = 0; i < count; i += 1) {
        const piece = pieces[i]
        place.position.set(piece.x, PIECE_HEIGHT + Math.sin(time * 2 + i) * 0.12, piece.z)
        place.rotation.y = Math.sin(time * 1.2 + i) * 0.8 - yaw
        place.scale.setScalar(piece.hiddenSec === 0 ? 1 : 0)
        place.updateMatrix()
        stars.setMatrixAt(i, place.matrix)
      }
      stars.instanceMatrix.needsUpdate = true
      for (const mesh of meshes) mesh.count = count
      pillars.visible = glowing
    },
  }
}
