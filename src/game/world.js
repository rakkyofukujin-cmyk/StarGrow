// 3Dフィールドの中の動き（主人公、かけら、星の手伝い）の計算。描画やReactには依存しない。
// 座標は、はじめの向きの主人公から見て右が +x、手前が +z。地面は平らなので高さは持たない。
import { CONTROLS, FIELD, SHOP, STAR_HELPER } from './balance.js'

const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)

// 歩ける範囲（円）の中に収める
export function clampToField({ x, z }) {
  const length = Math.hypot(x, z)
  const scale = length > FIELD.radius ? FIELD.radius / length : 1
  return { x: x * scale, z: z * scale }
}

// 主人公が、納品や買い物ができるほどショップの近くにいるか
export function isAtShop({ player }) {
  return distance(player, SHOP) <= SHOP.reach
}

// ショップまでの距離と、いま見ている向きから右回りに何ラジアンの方向にあるか
export function shopBearing({ player }) {
  return {
    distance: distance(player, SHOP),
    angle: Math.atan2(SHOP.x - player.x, player.z - SHOP.z) - player.yaw,
  }
}

// 見る向きを変える。yaw は右、pitch は上がプラス
export function turnPlayer({ player }, yaw, pitch) {
  player.yaw += yaw
  player.pitch = Math.min(CONTROLS.maxPitch, Math.max(-CONTROLS.maxPitch, player.pitch + pitch))
}

// フィールドの中央側からショップに向かって立つ
export function warpToShop({ player }) {
  const scale = 1 - (SHOP.bodyRadius + 1) / Math.hypot(SHOP.x, SHOP.z)
  Object.assign(player, { x: SHOP.x * scale, z: SHOP.z * scale, yaw: Math.atan2(SHOP.x, -SHOP.z), pitch: 0 })
}

// ショップの建物には入れない。ぶつかったら、まわりに沿って押し出す
function keepOutOfShop(point) {
  const away = distance(point, SHOP)
  if (away >= SHOP.bodyRadius) return point
  if (away === 0) return { x: SHOP.x, z: SHOP.z + SHOP.bodyRadius }
  const scale = SHOP.bodyRadius / away
  return { x: SHOP.x + (point.x - SHOP.x) * scale, z: SHOP.z + (point.z - SHOP.z) * scale }
}

// かけらが現れる場所。主人公のすぐそばと、ショップの前は避ける
function spawnPoint(player, random) {
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const angle = random() * Math.PI * 2
    // 平方根をとると、円の中にまんべんなく散らばる
    const radius = Math.sqrt(random()) * FIELD.radius
    const point = { x: Math.cos(angle) * radius, z: Math.sin(angle) * radius }
    if (distance(point, player) >= FIELD.minSpawnDistance && distance(point, SHOP) > SHOP.reach) return point
  }
  // 何度選んでもそばになるときは、フィールドの反対側に出す
  const away = Math.atan2(-player.z, -player.x)
  return { x: Math.cos(away) * FIELD.radius * 0.9, z: Math.sin(away) * FIELD.radius * 0.9 }
}

// 状態の意味：
//   player   主人公の位置と見ている向き（ラジアン。yaw は右、pitch は上がプラスで、0なら奥をまっすぐ見る）
//   helper   星の手伝いの位置と、次に動き出すまでの秒数
//   pieces   かけら。hiddenSec が0より大きい間は、拾われて消えている
export function createWorld(random = Math.random) {
  const player = { x: 0, z: 0, yaw: 0, pitch: 0, moving: false }
  return {
    player,
    helper: { x: -1.5, z: 1, restSec: 0 },
    pieces: Array.from({ length: FIELD.pieceCount }, (_, id) => ({
      id,
      ...spawnPoint(player, random),
      hiddenSec: 0,
    })),
  }
}

function moveToward(from, to, step) {
  const rest = distance(from, to)
  if (rest <= step) return { x: to.x, z: to.z }
  return { x: from.x + ((to.x - from.x) / rest) * step, z: from.z + ((to.z - from.z) / rest) * step }
}

function movePlayer({ player }, direction, step) {
  // 斜めでも速くならないようにし、スティックを浅く倒したときはゆっくり歩く
  const scale = step / Math.max(1, Math.hypot(direction.x, direction.z))
  const [sin, cos] = [Math.sin(player.yaw), Math.cos(player.yaw)]
  const next = keepOutOfShop(
    clampToField({
      x: player.x + (direction.x * cos - direction.z * sin) * scale,
      z: player.z + (direction.x * sin + direction.z * cos) * scale,
    }),
  )
  player.moving = distance(next, player) > 1e-6
  player.x = next.x
  player.z = next.z
}

// 拾える範囲の少し外側にあるかけらを、主人公へ引き寄せる
function pullPieces({ pieces, player }, reach, step) {
  for (const piece of pieces) {
    if (piece.hiddenSec === 0 && distance(piece, player) <= reach) Object.assign(piece, moveToward(piece, player, step))
  }
}

function nearestPiece(world, from) {
  let nearest = null
  for (const piece of world.pieces) {
    if (piece.hiddenSec === 0 && (!nearest || distance(piece, from) < distance(nearest, from))) nearest = piece
  }
  return nearest
}

function take(piece) {
  piece.hiddenSec = FIELD.respawnSec
  return { x: piece.x, z: piece.z }
}

// world を dt 秒だけ進め（書き換え）、拾ったかけらの場所を返す。
//   direction  歩く向き（見ている向きを基準に、右が +x、うしろが +z。長さ1で全速力）
//   room       あと何個持てるか。いっぱいなら、近づいても拾わず、かけらはその場に残る
//   pull       拾える範囲の外側どれだけの距離まで、かけらを引き寄せるか
//   pieceCount フィールドに出すかけらの数。足りなければ、その場で新しく出す
//   collected  主人公が拾ったかけら / helped 星の手伝いが拾ったかけら
export function stepWorld(
  world,
  { direction, speed, range, room = Infinity, pull = 0, pieceCount = 0, helping },
  dt,
  random = Math.random,
) {
  while (world.pieces.length < pieceCount) {
    world.pieces.push({ id: world.pieces.length, ...spawnPoint(world.player, random), hiddenSec: 0 })
  }
  for (const piece of world.pieces) {
    if (piece.hiddenSec === 0) continue
    piece.hiddenSec = Math.max(0, piece.hiddenSec - dt)
    if (piece.hiddenSec === 0) Object.assign(piece, spawnPoint(world.player, random))
  }

  movePlayer(world, direction, speed * dt)
  if (pull > 0 && room > 0) pullPieces(world, range + pull, FIELD.pullSpeed * dt)
  const collected = world.pieces
    .filter((piece) => piece.hiddenSec === 0 && distance(piece, world.player) <= range)
    .slice(0, room)
    .map(take)

  const helped = []
  if (helping) {
    const { helper } = world
    helper.restSec = Math.max(0, helper.restSec - dt)
    const piece = helper.restSec === 0 ? nearestPiece(world, helper) : null
    if (piece) {
      Object.assign(helper, moveToward(helper, piece, STAR_HELPER.speed * dt))
      if (distance(helper, piece) <= STAR_HELPER.reach) {
        helped.push(take(piece))
        helper.restSec = STAR_HELPER.restSec
      }
    }
  }
  return { collected, helped }
}
