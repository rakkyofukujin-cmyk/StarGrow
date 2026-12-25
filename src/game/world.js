// 3Dフィールドの中の動き（主人公、かけら、星の手伝い）の計算。描画やReactには依存しない。
// 座標は、主人公から見て右が +x、手前（カメラ側）が +z。地面は平らなので高さは持たない。
import { FIELD, STAR_HELPER } from './balance.js'

const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)

// 歩ける範囲（円）の中に収める
export function clampToField({ x, z }) {
  const length = Math.hypot(x, z)
  const scale = length > FIELD.radius ? FIELD.radius / length : 1
  return { x: x * scale, z: z * scale }
}

// かけらが現れる場所。主人公のすぐそばは避ける
function spawnPoint(player, random) {
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const angle = random() * Math.PI * 2
    // 平方根をとると、円の中にまんべんなく散らばる
    const radius = Math.sqrt(random()) * FIELD.radius
    const point = { x: Math.cos(angle) * radius, z: Math.sin(angle) * radius }
    if (distance(point, player) >= FIELD.minSpawnDistance) return point
  }
  // 何度選んでもそばになるときは、フィールドの反対側に出す
  const away = Math.atan2(-player.z, -player.x)
  return { x: Math.cos(away) * FIELD.radius * 0.9, z: Math.sin(away) * FIELD.radius * 0.9 }
}

// 状態の意味：
//   player   主人公の位置と向き（heading はラジアン。0で手前を向く）
//   target   クリックで決めた行き先（なければ null）
//   helper   星の手伝いの位置と、次に動き出すまでの秒数
//   pieces   かけら。hiddenSec が0より大きい間は、拾われて消えている
export function createWorld(random = Math.random) {
  const player = { x: 0, z: 0, heading: Math.PI, moving: false }
  return {
    player,
    target: null,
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

function movePlayer(world, direction, step) {
  const { player } = world
  const strength = Math.hypot(direction.x, direction.z)
  let next = player
  if (strength > 0) {
    // 斜めでも速くならないようにし、スティックを浅く倒したときはゆっくり歩く。クリックの行き先は取り消す
    const scale = step / Math.max(1, strength)
    world.target = null
    next = clampToField({ x: player.x + direction.x * scale, z: player.z + direction.z * scale })
  } else if (world.target) {
    next = moveToward(player, world.target, step)
    if (distance(next, world.target) === 0) world.target = null
  }
  player.moving = distance(next, player) > 1e-6
  if (player.moving) player.heading = Math.atan2(next.x - player.x, next.z - player.z)
  player.x = next.x
  player.z = next.z
}

// 歩いている間、拾える範囲の少し外側にあるかけらを主人公へ引き寄せる。
// 立ち止まったままでは集まらないよう、止まっている間は引き寄せない
function pullPieces({ pieces, player }, reach, step) {
  if (!player.moving) return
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
//   direction  歩く向き（長さ1で全速力。{ x: 0, z: 0 } なら行き先へ向かうか、止まる）
//   pull       歩いている間、拾える範囲の外側どれだけの距離まで、かけらを引き寄せるか
//   pieceCount フィールドに出すかけらの数。足りなければ、その場で新しく出す
//   helperPace 星の手伝いの動きの速さ（1がもとの速さ）
//   collected  主人公が拾ったかけら / helped 星の手伝いが拾ったかけら
export function stepWorld(
  world,
  { direction, speed, range, pull = 0, pieceCount = 0, helping, helperPace = 1 },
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
  if (pull > 0) pullPieces(world, range + pull, FIELD.pullSpeed * dt)
  const collected = world.pieces
    .filter((piece) => piece.hiddenSec === 0 && distance(piece, world.player) <= range)
    .map(take)

  const helped = []
  if (helping) {
    const { helper } = world
    helper.restSec = Math.max(0, helper.restSec - dt)
    const piece = helper.restSec === 0 ? nearestPiece(world, helper) : null
    if (piece) {
      Object.assign(helper, moveToward(helper, piece, STAR_HELPER.speed * helperPace * dt))
      if (distance(helper, piece) <= STAR_HELPER.reach) {
        helped.push(take(piece))
        helper.restSec = STAR_HELPER.restSec / helperPace
      }
    }
  }
  return { collected, helped }
}
