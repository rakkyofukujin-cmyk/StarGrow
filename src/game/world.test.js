import { describe, expect, it } from 'vitest'
import { CONTROLS, FIELD, LIGHT_HAND_LEVELS, SHOP, STAR_HELPER } from './balance.js'
import {
  autoCollect,
  carryRoom,
  collectPieces,
  createInitialState,
  deliverPieces,
  fieldPieceCount,
  helperCollect,
  pickupRange,
  playerSpeed,
} from './game.js'
import { clampToField, createWorld, isAtShop, shopBearing, stepWorld, turnPlayer, warpToShop } from './world.js'

const STOP = { x: 0, z: 0 }
const RIGHT = { x: 1, z: 0 }
const FORWARD = { x: 0, z: -1 }
const DT = 1 / 60

// 毎回同じ並びになる乱数
function seeded(seed) {
  let value = seed
  return () => {
    value = (value * 16807) % 2147483647
    return value / 2147483647
  }
}

const options = (values) => ({
  direction: STOP,
  speed: FIELD.playerSpeed,
  range: FIELD.pickupRange,
  helping: false,
  ...values,
})

// かけらの場所を決めたフィールド
function worldWith(places) {
  const world = createWorld(seeded(1))
  world.pieces = places.map(([x, z], id) => ({ id, x, z, hiddenSec: 0 }))
  return world
}

function run(world, seconds, values, random = seeded(2)) {
  const total = { collected: 0, helped: 0 }
  for (let i = 0; i < Math.round(seconds / DT); i += 1) {
    const { collected, helped } = stepWorld(world, options(values), DT, random)
    total.collected += collected.length
    total.helped += helped.length
  }
  return total
}

const lengthOf = ({ x, z }) => Math.hypot(x, z)

describe('かけらの出現', () => {
  it('歩ける範囲の中の、主人公から離れた場所にばらばらに現れる', () => {
    const { pieces, player } = createWorld(seeded(3))
    expect(pieces).toHaveLength(FIELD.pieceCount)
    for (const piece of pieces) {
      expect(lengthOf(piece)).toBeLessThanOrEqual(FIELD.radius)
      expect(Math.hypot(piece.x - player.x, piece.z - player.z)).toBeGreaterThanOrEqual(FIELD.minSpawnDistance)
    }
    expect(new Set(pieces.map(({ x }) => x)).size).toBe(FIELD.pieceCount)
  })

  it('乱数が偏っても止まらず、そばには現れない', () => {
    for (const piece of createWorld(() => 0).pieces) {
      expect(lengthOf(piece)).toBeGreaterThanOrEqual(FIELD.minSpawnDistance)
      expect(lengthOf(piece)).toBeLessThanOrEqual(FIELD.radius)
    }
  })
})

describe('移動', () => {
  it('1秒に speed だけ進み、止まれる', () => {
    const world = worldWith([])
    run(world, 1, { direction: RIGHT })
    expect(world.player.x).toBeCloseTo(5)
    expect(world.player.z).toBe(0)
    expect(world.player.moving).toBe(true)
    run(world, 1, {})
    expect(world.player.x).toBeCloseTo(5)
    expect(world.player.moving).toBe(false)
  })

  it('斜めでも速くならず、スティックを浅く倒すとゆっくり歩く', () => {
    const diagonal = worldWith([])
    run(diagonal, 1, { direction: { x: 1, z: 1 } })
    expect(lengthOf(diagonal.player)).toBeCloseTo(5)
    const slow = worldWith([])
    run(slow, 1, { direction: { x: 0.5, z: 0 } })
    expect(slow.player.x).toBeCloseTo(2.5)
  })

  it('フィールドの外には出られない', () => {
    const world = worldWith([])
    run(world, 10, { direction: RIGHT })
    expect(world.player.x).toBeCloseTo(FIELD.radius)
    expect(lengthOf(clampToField({ x: 300, z: -400 }))).toBeCloseTo(FIELD.radius)
    expect(clampToField({ x: 3, z: -4 })).toEqual({ x: 3, z: -4 })
  })

  it('見ている向きを基準に歩く', () => {
    // 右を向くと、前へ歩けば右（+x）へ、右へ歩けば手前（+z）へ進む
    const forward = worldWith([])
    turnPlayer(forward, Math.PI / 2, 0)
    run(forward, 1, { direction: FORWARD })
    expect(forward.player.x).toBeCloseTo(5)
    expect(forward.player.z).toBeCloseTo(0)
    const sideways = worldWith([])
    turnPlayer(sideways, Math.PI / 2, 0)
    run(sideways, 1, { direction: RIGHT })
    expect(sideways.player.x).toBeCloseTo(0)
    expect(sideways.player.z).toBeCloseTo(5)
  })

  it('上下は真上や真下の手前までしか向けず、歩く速さには影響しない', () => {
    const world = worldWith([])
    turnPlayer(world, 0, 9)
    expect(world.player.pitch).toBe(CONTROLS.maxPitch)
    run(world, 1, { direction: FORWARD })
    expect(world.player.z).toBeCloseTo(-5)
    turnPlayer(world, 0, -99)
    expect(world.player.pitch).toBe(-CONTROLS.maxPitch)
  })
})

describe('かけらを拾う', () => {
  it('近づくと拾え、離れていると拾えない', () => {
    const world = worldWith([[5, 0], [5, 3]])
    expect(run(world, 1, {}).collected).toBe(0)
    expect(run(world, 1, { direction: RIGHT }).collected).toBe(1)
  })

  it('拾ったかけらは消えて、少したつと別の場所に現れる', () => {
    const world = worldWith([[1, 0]])
    expect(stepWorld(world, options(), DT).collected).toEqual([{ x: 1, z: 0 }])
    expect(run(world, FIELD.respawnSec - 0.1, {}).collected).toBe(0)
    expect(world.pieces[0].hiddenSec).toBeGreaterThan(0)
    run(world, 0.2, {})
    const [piece] = world.pieces
    expect(piece.hiddenSec).toBe(0)
    expect(Math.hypot(piece.x - world.player.x, piece.z - world.player.z)).toBeGreaterThanOrEqual(FIELD.minSpawnDistance)
  })

  it('範囲が広いほど遠くのかけらを拾え、速いほど同じ時間で多く拾える', () => {
    const aside = [[5, 2]]
    expect(run(worldWith(aside), 1, { direction: RIGHT }).collected).toBe(0)
    expect(run(worldWith(aside), 1, { direction: RIGHT, range: 2.4 }).collected).toBe(1)
    const line = Array.from({ length: 8 }, (_, i) => [4 + i, 0])
    const slow = run(worldWith(line), 1, { direction: RIGHT }).collected
    const fast = run(worldWith(line), 1, { direction: RIGHT, speed: 7.5 }).collected
    expect(slow).toBe(3)
    expect(fast).toBe(5)
  })
})

describe('ショップの場所', () => {
  it('はじめは離れていて、近づくと納品できる範囲に入る。方向と距離もわかる', () => {
    const world = worldWith([])
    expect(isAtShop(world)).toBe(false)
    const { distance, angle } = shopBearing(world)
    expect(distance).toBeCloseTo(Math.hypot(SHOP.x, SHOP.z))
    turnPlayer(world, angle, 0)
    expect(shopBearing(world).angle).toBeCloseTo(0)
    run(world, 1.3, { direction: FORWARD })
    expect(isAtShop(world)).toBe(true)
    // 建物の中には入れない
    run(world, 5, { direction: FORWARD })
    expect(shopBearing(world).distance).toBeGreaterThanOrEqual(SHOP.bodyRadius - 1e-6)
  })

  it('ワープすると、ショップの前で、ショップを向いて立つ', () => {
    const world = worldWith([])
    Object.assign(world.player, { x: -12, z: 5, yaw: 2, pitch: 1 })
    warpToShop(world)
    expect(isAtShop(world)).toBe(true)
    expect(shopBearing(world).distance).toBeGreaterThan(SHOP.bodyRadius)
    expect(shopBearing(world).angle).toBeCloseTo(0)
  })

  it('納品できる範囲の中には、かけらが現れない', () => {
    for (let seed = 1; seed <= 20; seed += 1) {
      for (const { x, z } of createWorld(seeded(seed)).pieces) {
        expect(Math.hypot(x - SHOP.x, z - SHOP.z)).toBeGreaterThan(SHOP.reach)
      }
    }
  })
})

describe('持てる数', () => {
  it('いっぱいのときは近づいても拾わず、かけらはその場に残る', () => {
    const world = worldWith([[2, 0], [2.2, 0], [2.4, 0]])
    expect(run(world, 0.5, { direction: RIGHT, room: 0, pull: 3 }).collected).toBe(0)
    expect(world.pieces.map(({ x }) => x)).toEqual([2, 2.2, 2.4])
    expect(stepWorld(world, options({ room: 2 }), DT).collected).toHaveLength(2)
    expect(world.pieces.filter(({ hiddenSec }) => hiddenSec === 0)).toHaveLength(1)
  })
})

describe('スキルとアイテムで増えるしくみ', () => {
  it('引き寄せの距離があると、範囲の外のかけらも拾える', () => {
    const aside = [[5, 2]]
    expect(run(worldWith(aside), 1.5, { direction: RIGHT }).collected).toBe(0)
    expect(run(worldWith(aside), 1.5, { direction: RIGHT, pull: 2 }).collected).toBe(1)
    expect(run(worldWith([[3, 0]]), 1, { pull: 2 }).collected).toBe(1)
    expect(run(worldWith([[5, 0]]), 1, { pull: 2 }).collected).toBe(0)
  })

  it('かけらの数が増えると、いまあるかけらはそのままで、足りないぶんだけ新しく現れる', () => {
    const world = createWorld(seeded(3))
    const before = structuredClone(world.pieces)
    stepWorld(world, options({ pieceCount: FIELD.pieceCount + 6 }), DT, seeded(4))
    expect(world.pieces).toHaveLength(FIELD.pieceCount + 6)
    expect(world.pieces.slice(0, FIELD.pieceCount)).toEqual(before)
    for (const piece of world.pieces) expect(lengthOf(piece)).toBeGreaterThanOrEqual(FIELD.minSpawnDistance)
    stepWorld(world, options({ pieceCount: FIELD.pieceCount + 6 }), DT, seeded(4))
    expect(world.pieces).toHaveLength(FIELD.pieceCount + 6)
  })
})

describe('星の手伝い', () => {
  it('いちばん近いかけらから拾いに行き、拾うたびに少し休む', () => {
    const world = worldWith([[-6.5, 1], [6, 1]])
    // 距離5を、手の届く0.4手前まで速さ2.5で進む
    expect(run(world, (5 - STAR_HELPER.reach) / STAR_HELPER.speed + 0.05, { helping: true }).helped).toBe(1)
    const { x } = world.helper
    expect(x).toBeLessThan(-6)
    run(world, STAR_HELPER.restSec / 2, { helping: true })
    expect(world.helper.x).toBe(x)
  })

  it('手伝いがオフなら動かない', () => {
    const world = worldWith([[-3, 1]])
    expect(run(world, 5, {}).helped).toBe(0)
    expect(world.helper.x).toBe(-1.5)
  })
})

describe('遊びごたえ', () => {
  // 近いかけらへ順に歩き、いっぱいになったらショップへ納品しに行く遊び方を続け、1秒あたりの量を測る。
  // 1分では納品が数回しかなく、最後に持っているぶんで大きくぶれるので、10分続ける
  const SECONDS = 600
  function manualPerSecond(state) {
    const world = createWorld(seeded(5))
    const random = seeded(6)
    let now = state
    for (let i = 0; i < SECONDS * 60; i += 1) {
      const { player, pieces } = world
      const distance = ({ x, z }) => Math.hypot(x - player.x, z - player.z)
      const [nearest] = pieces.filter(({ hiddenSec }) => hiddenSec === 0).sort((a, b) => distance(a) - distance(b))
      const goal = carryRoom(now) === 0 ? SHOP : nearest
      const rest = goal ? distance(goal) : 0
      const direction = rest > 0 ? { x: (goal.x - player.x) / rest, z: (goal.z - player.z) / rest } : STOP
      const values = { direction, speed: playerSpeed(state), range: pickupRange(state), pieceCount: fieldPieceCount(state), room: carryRoom(now) }
      now = collectPieces(now, stepWorld(world, options(values), DT, random).collected.length)
      if (isAtShop(world)) now = deliverPieces(now)
    }
    return (now.sparkles - state.sparkles) / SECONDS
  }

  function automaticPerSecond(state) {
    const { helped } = run(createWorld(seeded(5)), 60, { helping: true })
    expect(helped).toBeGreaterThan(10)
    return (helped * helperCollect(state).sparkles) / 60 + autoCollect(state).sparkles
  }

  it.each(LIGHT_HAND_LEVELS.map((_, level) => level))(
    'ひかりの手Lv%iで、自動を全部合わせたより、歩いて集めて納品するほうが速い',
    (lightHandLevel) => {
      const base = createInitialState()
      const state = { ...base, lightHandLevel, starHelperOn: true, autoCollectOn: true }
      expect(manualPerSecond(state)).toBeGreaterThan(automaticPerSecond(state))
    },
  )

  it.each([
    ['speed', 1.2],
    ['range', 1.2],
    ['bag', 1.2],
    ['carry', 1.05],
    ['fieldPieces', 1.02],
  ])('スキルの %s を最大まで買うと、集まる量が%f倍より多くなる', (id, times) => {
    const base = createInitialState()
    const bought = { ...base, skills: { ...base.skills, [id]: 5 } }
    expect(manualPerSecond(bought)).toBeGreaterThan(manualPerSecond(base) * times)
  })
})
