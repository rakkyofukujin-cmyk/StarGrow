import { describe, expect, it } from 'vitest'
import { FIELD, LIGHT_HAND_LEVELS, STAR_HELPER } from './balance.js'
import {
  autoCollect,
  collectPieces,
  createInitialState,
  fieldPieceCount,
  helperCollect,
  helperPace,
  pickupRange,
  playerSpeed,
  shopBonus,
} from './game.js'
import { clampToField, createWorld, stepWorld } from './world.js'

const STOP = { x: 0, z: 0 }
const RIGHT = { x: 1, z: 0 }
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
  it('1秒に speed だけ進み、向きが変わり、止まれる', () => {
    const world = worldWith([])
    run(world, 1, { direction: RIGHT })
    expect(world.player.x).toBeCloseTo(5)
    expect(world.player.z).toBe(0)
    expect(world.player.heading).toBeCloseTo(Math.PI / 2)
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

  it('クリックした場所まで歩いて止まる。途中で向きを入れると、そちらが優先される', () => {
    const world = worldWith([])
    world.target = { x: -3, z: 4 }
    run(world, 2, {})
    expect(world.player).toMatchObject({ x: -3, z: 4, moving: false })
    expect(world.target).toBeNull()

    world.target = { x: -10, z: 4 }
    run(world, 0.5, { direction: RIGHT })
    expect(world.target).toBeNull()
    expect(world.player.x).toBeGreaterThan(-3)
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

describe('ショップで増えるしくみ', () => {
  it('引き寄せの距離があると、歩いている間だけ、範囲の外のかけらも拾える', () => {
    const aside = [[5, 2]]
    expect(run(worldWith(aside), 1.5, { direction: RIGHT }).collected).toBe(0)
    expect(run(worldWith(aside), 1.5, { direction: RIGHT, pull: 2 }).collected).toBe(1)
    const still = worldWith([[2, 0]])
    expect(run(still, 5, { pull: 2 }).collected).toBe(0)
    expect(still.pieces[0]).toMatchObject({ x: 2, z: 0 })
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
  // 近いかけらへ順に歩いていく遊び方を1分続け、1秒あたりに集まる量を測る
  function manualPerSecond(state) {
    const world = createWorld(seeded(5))
    const random = seeded(6)
    let now = state
    for (let i = 0; i < 3600; i += 1) {
      const { player, pieces } = world
      const [nearest] = pieces
        .filter(({ hiddenSec }) => hiddenSec === 0)
        .sort((a, b) => Math.hypot(a.x - player.x, a.z - player.z) - Math.hypot(b.x - player.x, b.z - player.z))
      world.target = nearest ? { x: nearest.x, z: nearest.z } : null
      const values = options({ speed: playerSpeed(state), range: pickupRange(state), pull: shopBonus(state, 'pull'), pieceCount: fieldPieceCount(state) })
      now = collectPieces(now, stepWorld(world, values, DT, random).collected.length)
    }
    return (now.sparkles - state.sparkles) / 60
  }

  function automaticPerSecond(state) {
    const { helped } = run(createWorld(seeded(5)), 60, { helping: true, helperPace: helperPace(state) })
    expect(helped).toBeGreaterThan(10)
    return (helped * helperCollect(state).sparkles) / 60 + autoCollect(state).sparkles
  }

  it.each(LIGHT_HAND_LEVELS.map((_, level) => level))(
    'ひかりの手Lv%iで、自動を全部合わせたより、歩いて集めるほうが速い',
    (lightHandLevel) => {
      const base = createInitialState()
      const state = { ...base, lightHandLevel, starHelperOn: true, autoCollectOn: true }
      expect(manualPerSecond(state)).toBeGreaterThan(automaticPerSecond(state))
      // 自動の商品だけを最大まで買い、歩くための商品をひとつも買っていないとき。
      // かけら1個あたりの量が1のままだと、自動の量の下限（1）が効いて逆転しうるので除く
      if (lightHandLevel === 0) return
      const boosted = { ...state, shop: { ...base.shop, autoBoost: 10, helperBoost: 10, helperGain: 10 } }
      expect(manualPerSecond(boosted)).toBeGreaterThan(automaticPerSecond(boosted))
    },
  )

  it('つばさのお守りを買うと、星の手伝いが1分に拾う個数が増える', () => {
    const helped = (helperBoost) => {
      const state = { ...createInitialState(), shop: { ...createInitialState().shop, helperBoost } }
      return run(createWorld(seeded(5)), 60, { helping: true, helperPace: helperPace(state) }).helped
    }
    expect(helped(1)).toBeGreaterThan(helped(0))
    expect(helped(5)).toBeGreaterThan(helped(0) * 1.6)
    expect(helped(10)).toBeGreaterThan(helped(5))
  })

  it.each([
    ['speed', 1.2],
    ['range', 1.2],
    ['bag', 1.2],
    ['pull', 1.1],
    ['fieldPieces', 1.1],
  ])('ショップの %s を最大まで買うと、1分に集まる量が%f倍より多くなる', (id, times) => {
    const base = createInitialState()
    const bought = { ...base, shop: { ...base.shop, [id]: 10 } }
    expect(manualPerSecond(bought)).toBeGreaterThan(manualPerSecond(base) * times)
  })
})
