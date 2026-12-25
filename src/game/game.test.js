import { describe, expect, it } from 'vitest'
import { ITEM_MAX_SEC, LIGHT_HAND_LEVELS, SHOOTING_STARS, SHOP_ITEMS, SKILLS, STAGES } from './balance.js'
import {
  accrueOffline,
  autoBuy,
  autoBuyUnlocked,
  autoCollect,
  blessingInterval,
  buyAutoCollect,
  buyLightHand,
  buyItem,
  buySkill,
  buyStarHelper,
  canBuyAutoCollect,
  canBuyLightHand,
  canBuyStarHelper,
  catchShootingStar,
  carryCapacity,
  carryRoom,
  claimOffline,
  consumeItem,
  createInitialState,
  collectPieces,
  deliverPieces,
  fieldPieceCount,
  gainPerPiece,
  helperCollect,
  itemCost,
  magnetPull,
  nextLightHand,
  nextSkillCost,
  nextStageProgress,
  nextUpgradeCost,
  offlineMaxMs,
  pickShootingStar,
  pickupRange,
  piecesUntilBlessing,
  playerSpeed,
  shootingStarDelay,
  stageForTotal,
  tickItems,
  toggleAutoBuy,
  toggleAutoBuyTarget,
  toggleAutoCollect,
  toggleStarHelper,
} from './game.js'

const stateWith = (values) => ({ ...createInitialState(), ...values })
const withSkills = (skills, values) => stateWith({ ...values, skills: { ...createInitialState().skills, ...skills } })
const withItems = (items, values) => stateWith({ ...values, items: { ...createInitialState().items, ...items } })
// 拾って、そのままショップに納品する
const collectAndDeliver = (state, count) => deliverPieces(collectPieces(state, count))
const MAX_HAND = LIGHT_HAND_LEVELS.length - 1

describe('バランス設定', () => {
  it('成長段階は20段階で、必要量は0から始まって増えていき、最後は累計10億', () => {
    expect(STAGES).toHaveLength(20)
    expect(STAGES[0].requiredTotal).toBe(0)
    expect(STAGES.at(-1)).toEqual({ name: '輝く星', requiredTotal: 1_000_000_000 })
    for (let i = 1; i < STAGES.length; i += 1) {
      expect(STAGES[i].requiredTotal).toBeGreaterThan(STAGES[i - 1].requiredTotal)
    }
  })

  it('ひかりの手は費用も効果もレベルとともに増える', () => {
    for (let i = 1; i < LIGHT_HAND_LEVELS.length; i += 1) {
      expect(LIGHT_HAND_LEVELS[i].cost).toBeGreaterThan(LIGHT_HAND_LEVELS[i - 1].cost)
      expect(LIGHT_HAND_LEVELS[i].gainPerPiece).toBeGreaterThan(LIGHT_HAND_LEVELS[i - 1].gainPerPiece)
    }
  })
})

describe('かけらを拾う', () => {
  it('最初は1個で1。袋に入るだけで、納品するまでは使えず、星も育たない', () => {
    const next = collectPieces(stateWith({ sparkles: 49, totalSparkles: 49 }), 1)
    expect(next).toEqual(
      stateWith({
        sparkles: 49,
        totalSparkles: 49,
        stage: 1,
        totalPieces: 1,
        blessingPieces: 1,
        carriedPieces: 1,
        carriedSparkles: 1,
      }),
    )
    expect(deliverPieces(next)).toEqual(
      stateWith({ sparkles: 50, totalSparkles: 50, stage: 2, totalPieces: 1, blessingPieces: 1 }),
    )
  })

  it.each([
    [0, 1],
    [1, 2],
    [2, 4],
    [3, 8],
    [10, 1024],
  ])('ひかりの手Lv%iなら1個で%i', (lightHandLevel, gain) => {
    const next = collectAndDeliver(stateWith({ lightHandLevel }), 1)
    expect(next.sparkles).toBe(gain)
    expect(next.totalSparkles).toBe(gain)
  })

  it('元の状態を書き換えない', () => {
    const state = createInitialState()
    collectPieces(state, 1)
    expect(state).toEqual(createInitialState())
  })
})

describe('持てる数と納品', () => {
  it('持てる数でいっぱいになると、それ以上拾えない', () => {
    const full = collectPieces(stateWith({ carriedPieces: 28, carriedSparkles: 28 }), 5)
    expect(full).toMatchObject({ carriedPieces: 30, carriedSparkles: 30, totalPieces: 2, blessingPieces: 2 })
    expect(carryRoom(full)).toBe(0)
    expect(collectPieces(full, 1)).toBe(full)
  })

  it('納品すると袋が空になり、また拾える。何も持っていなければ何も変わらない', () => {
    const delivered = deliverPieces(stateWith({ carriedPieces: 30, carriedSparkles: 240, sparkles: 5, totalSparkles: 100 }))
    expect(delivered).toMatchObject({ carriedPieces: 0, carriedSparkles: 0, sparkles: 245, totalSparkles: 340, stage: 3 })
    expect(carryRoom(delivered)).toBe(30)
    expect(deliverPieces(delivered)).toBe(delivered)
  })

  it('持っているかけらの量は、拾ったときのひかりの手で決まる', () => {
    const picked = collectPieces(stateWith({ sparkles: 50 }), 10)
    expect(deliverPieces(buyLightHand(picked)).sparkles).toBe(10)
  })

  it('自動で集めたかけら、流れ星、おやすみ進行は、袋がいっぱいでもそのまま使えるかけらになる', () => {
    const full = stateWith({
      carriedPieces: 30, carriedSparkles: 30, autoCollectOwned: true, autoCollectOn: true,
      starHelperOwned: true, starHelperOn: true, offlineSparkles: 7,
    })
    for (const [next, gain] of [
      [autoCollect(full), 1], [helperCollect(full), 1], [claimOffline(full), 7], [catchShootingStar(full, SHOOTING_STARS[0]), 20],
    ]) {
      expect(next).toMatchObject({ sparkles: gain, carriedPieces: 30, carriedSparkles: 30 })
    }
  })
})

describe('成長', () => {
  it.each([
    [0, 1],
    [49, 1],
    [50, 2],
    [199, 2],
    [200, 3],
    [599, 3],
    [600, 4],
    [1_999, 4],
    [2_000, 5],
    [5_999, 5],
    [6_000, 6],
    [19_999, 6],
    [20_000, 7],
    [59_999, 7],
    [60_000, 8],
    [199_999, 8],
    [200_000, 9],
    [599_999, 9],
    [600_000, 10],
    [1_499_999, 10],
    [1_500_000, 11],
    [3_999_999, 11],
    [4_000_000, 12],
    [9_999_999, 12],
    [10_000_000, 13],
    [24_999_999, 13],
    [25_000_000, 14],
    [49_999_999, 14],
    [50_000_000, 15],
    [99_999_999, 15],
    [100_000_000, 16],
    [199_999_999, 16],
    [200_000_000, 17],
    [349_999_999, 17],
    [350_000_000, 18],
    [599_999_999, 18],
    [600_000_000, 19],
    [999_999_999, 19],
    [1_000_000_000, 20],
    [9_000_000_000, 20],
  ])('累計%iなら段階%i', (total, stage) => {
    expect(stageForTotal(total)).toBe(stage)
  })

  it('拾って納品し、必要量に届くと段階が上がる', () => {
    expect(collectAndDeliver(stateWith({ sparkles: 49, totalSparkles: 49 }), 1).stage).toBe(2)
  })

  it('手持ちではなく累計で育つ', () => {
    expect(collectAndDeliver(stateWith({ sparkles: 0, totalSparkles: 199, stage: 2 }), 1).stage).toBe(3)
  })

  it('10億に届くと最終段階になる', () => {
    expect(collectAndDeliver(stateWith({ totalSparkles: 999_999_999, stage: 19 }), 1).stage).toBe(20)
  })

  it('次段階までの残りと割合を返す', () => {
    expect(nextStageProgress(createInitialState())).toEqual({ remaining: 50, ratio: 0 })
    expect(nextStageProgress(stateWith({ totalSparkles: 125, stage: 2 }))).toEqual({
      remaining: 75,
      ratio: 0.5,
    })
  })

  it('最終段階では次がない', () => {
    expect(nextStageProgress(stateWith({ totalSparkles: 1_000_000_000, stage: 20 }))).toBeNull()
  })
})

describe('ひかりの手の購入', () => {
  it('費用ぶんの手持ちが減り、累計と段階は減らない', () => {
    const next = buyLightHand(stateWith({ sparkles: 60, totalSparkles: 60, stage: 2 }))
    expect(next).toEqual(stateWith({ sparkles: 10, totalSparkles: 60, stage: 2, lightHandLevel: 1 }))
    expect(gainPerPiece(next)).toBe(2)
  })

  it('ちょうどの額で買える', () => {
    expect(canBuyLightHand(stateWith({ sparkles: 50 }))).toBe(true)
  })

  it('足りないと何も変わらない', () => {
    const state = stateWith({ sparkles: 49, totalSparkles: 500 })
    expect(canBuyLightHand(state)).toBe(false)
    expect(buyLightHand(state)).toBe(state)
  })

  it('最大レベルではそれ以上買えない', () => {
    const state = stateWith({ sparkles: 1e9, lightHandLevel: MAX_HAND })
    expect(nextLightHand(state)).toBeNull()
    expect(buyLightHand(state)).toBe(state)
  })
})

describe('流れ星', () => {
  const [small, large, gold] = SHOOTING_STARS

  it('20〜60秒の間隔で流れる', () => {
    const base = createInitialState()
    expect(shootingStarDelay(base, 0)).toBe(20_000)
    expect(shootingStarDelay(base, 0.5)).toBe(40_000)
    expect(shootingStarDelay(base, 0.9999)).toBeLessThan(60_000)
  })

  it.each([
    [0, 'small'],
    [0.59, 'small'],
    [0.61, 'large'],
    [0.89, 'large'],
    [0.91, 'gold'],
    [0.999999, 'gold'],
  ])('乱数%fなら種類は%s', (random, id) => {
    expect(pickShootingStar(random).id).toBe(id)
  })

  it.each([
    [small, 0, 20],
    [small, 1, 20],
    [small, 3, 80],
    [large, 0, 40],
    [large, 3, 160],
    [gold, 0, 100],
    [gold, 3, 400],
  ])('%o をひかりの手Lv%iでつかまえると%iかけら', (type, lightHandLevel, bonus) => {
    const next = catchShootingStar(stateWith({ lightHandLevel }), type)
    expect(next.sparkles).toBe(bonus)
    expect(next.totalSparkles).toBe(bonus)
  })

  it('つかまえた種類の回数だけが増え、拾った個数には数えない', () => {
    const state = stateWith({ shootingStars: { small: 2, large: 1, gold: 0 } })
    const next = catchShootingStar(state, large)
    expect(next.shootingStars).toEqual({ small: 2, large: 2, gold: 0 })
    expect(next.totalPieces).toBe(0)
    expect(state.shootingStars.large).toBe(1)
  })

  it('ボーナスでも星が育つ', () => {
    expect(catchShootingStar(stateWith({ sparkles: 40, totalSparkles: 40 }), small).stage).toBe(2)
  })
})

describe('ちいさな流れ星（自動収集）', () => {
  it('費用を払って解放すると、オンで始まる', () => {
    const next = buyAutoCollect(stateWith({ sparkles: 510, totalSparkles: 510, stage: 3 }))
    expect(next).toEqual(
      stateWith({ sparkles: 10, totalSparkles: 510, stage: 3, autoCollectOwned: true, autoCollectOn: true }),
    )
  })

  it('足りないときや解放ずみのときは買えない', () => {
    for (const state of [
      stateWith({ sparkles: 499 }),
      stateWith({ sparkles: 9999, autoCollectOwned: true }),
    ]) {
      expect(canBuyAutoCollect(state)).toBe(false)
      expect(buyAutoCollect(state)).toBe(state)
    }
  })

  it('もとは1秒に1かけら集まり、ひかりの手だけでは増えず、拾った個数にも数えない', () => {
    const next = autoCollect(stateWith({ lightHandLevel: 3, autoCollectOwned: true, autoCollectOn: true }))
    expect(next).toMatchObject({ sparkles: 1, totalSparkles: 1, totalPieces: 0 })
  })

  it('自動収集でも星が育つ', () => {
    const state = stateWith({ totalSparkles: 5999, stage: 5, autoCollectOwned: true, autoCollectOn: true })
    expect(autoCollect(state).stage).toBe(6)
  })

  it('オフの間は集まらず、オンに戻せる', () => {
    const off = toggleAutoCollect(stateWith({ autoCollectOwned: true, autoCollectOn: true }))
    expect(autoCollect(off)).toBe(off)
    expect(toggleAutoCollect(off).autoCollectOn).toBe(true)
  })

  it('解放前は切り替えられず、集まらない', () => {
    const state = createInitialState()
    expect(toggleAutoCollect(state)).toBe(state)
    expect(autoCollect(state)).toBe(state)
  })
})

describe('星座の加護', () => {
  it('加護のボーナスも袋に入るが、個数には数えない', () => {
    expect(collectPieces(stateWith({ blessingPieces: 99 }), 1)).toMatchObject({ carriedPieces: 1, carriedSparkles: 11, sparkles: 0 })
  })

  it.each([
    [98, 0, 1],
    [99, 0, 11],
    [0, 0, 1],
    [99, 3, 88],
  ])('前の加護から%i個・ひかりの手Lv%iから1個拾うと%i', (blessingPieces, lightHandLevel, gain) => {
    const totalPieces = 1000 + blessingPieces
    const next = collectAndDeliver(stateWith({ totalPieces, blessingPieces, lightHandLevel }), 1)
    expect(next.sparkles).toBe(gain)
    expect(next.totalSparkles).toBe(gain)
    expect(next.totalPieces).toBe(totalPieces + 1)
    expect(next.blessingPieces).toBe((blessingPieces + 1) % 100)
  })

  it('次の加護までの個数を返す', () => {
    expect(piecesUntilBlessing(createInitialState())).toBe(100)
    expect(piecesUntilBlessing(stateWith({ blessingPieces: 99 }))).toBe(1)
  })

  it('羅針盤を途中で買っても進み具合は減らず、もう足りていれば次の1個でもらえる', () => {
    const before = stateWith({ sparkles: 1000, blessingPieces: 95 })
    const bought = buySkill(before, 'compass')
    expect(blessingInterval(bought)).toBe(88)
    expect(piecesUntilBlessing(bought)).toBe(1)
    const next = collectAndDeliver(bought, 1)
    expect(next.sparkles).toBe(11)
    // 余った8個ぶんは次に回る
    expect(piecesUntilBlessing(next)).toBe(80)
  })
})

describe('一度に何個も拾ったとき', () => {
  it('1個ずつ拾ったときと同じ結果になる', () => {
    const start = withSkills({ bag: 1, compass: 1, carry: 5 }, { totalPieces: 95, blessingPieces: 83, lightHandLevel: 2 })
    let oneByOne = start
    for (let i = 0; i < 105; i += 1) oneByOne = collectPieces(oneByOne, 1)
    expect(collectPieces(start, 105)).toEqual(oneByOne)
    // 1個8。88個ごとなので、5、93個目の2回ぶんの加護が付く
    expect(oneByOne.carriedSparkles).toBe(8 * (105 + 2 * 10))
  })
})

describe('スキル', () => {
  const maxSkills = Object.fromEntries(SKILLS.map(({ id }) => [id, 5]))

  it('8種類あり、どれも最大レベル5で、値段も効果も段階的に上がる', () => {
    expect(SKILLS.map(({ name }) => name)).toEqual([
      'すばやい足', '大きな袋', '星の目', 'ひろい手', 'かがやく袋', 'ながれ星の呼び声', '星座の羅針盤', 'おやすみの星',
    ])
    for (const { costs, effects } of SKILLS) {
      expect(costs).toHaveLength(5)
      expect(effects).toHaveLength(5)
      for (let i = 1; i < costs.length; i += 1) {
        expect(costs[i]).toBeGreaterThan(costs[i - 1])
        expect(effects[i]).toBeGreaterThan(effects[i - 1])
      }
    }
  })

  it.each(SKILLS)('$name はちょうどの額で買え、使えるかけらだけが減る', ({ id, costs }) => {
    const short = stateWith({ sparkles: costs[0] - 1, totalSparkles: 9000, stage: 6 })
    expect(buySkill(short, id)).toBe(short)
    const next = buySkill({ ...short, sparkles: costs[0] }, id)
    expect(next).toEqual({ ...short, sparkles: 0, skills: { ...short.skills, [id]: 1 } })
    expect(nextSkillCost(next, id)).toBe(costs[1])
  })

  it.each(SKILLS)('$name は最大レベルではそれ以上買えない', ({ id }) => {
    const max = stateWith({ sparkles: 1e9, skills: maxSkills })
    expect(nextSkillCost(max, id)).toBeNull()
    expect(buySkill(max, id)).toBe(max)
  })

  it('v0.6のショップにあったスキルは、Lv 5までの値段と効果を引き継ぐ', () => {
    const v06 = {
      speed: [0.1, [100, 4_000, 25_000, 120_000, 500_000]],
      range: [0.2, [150, 6_000, 40_000, 150_000, 600_000]],
      bag: [1, [300, 12_000, 100_000, 400_000, 2_000_000]],
      starCall: [1, [600, 15_000, 80_000, 300_000, 1_000_000]],
      compass: [12, [1_000, 25_000, 120_000, 400_000, 1_200_000]],
      offlineBoost: [0.02, [1_500, 30_000, 120_000, 400_000, 1_200_000]],
      fieldPieces: [2, [400, 10_000, 60_000, 200_000, 800_000]],
    }
    for (const [id, [perLevel, costs]] of Object.entries(v06)) {
      const skill = SKILLS.find((item) => item.id === id)
      expect(skill.costs).toEqual(costs)
      for (let level = 1; level <= 5; level += 1) expect(skill.effects[level - 1]).toBeCloseTo(perLevel * level)
    }
    expect([1, 2, 3, 4, 5].map((offlineBoost) => offlineMaxMs(withSkills({ offlineBoost })) / 3_600_000)).toEqual([4, 6, 8, 10, 12])
  })

  it('速さは1レベルで10%、範囲は20%増え、かけら1個あたりは2倍、3倍…と増える', () => {
    const base = createInitialState()
    expect(playerSpeed(withSkills({ speed: 1 })) / playerSpeed(base)).toBeCloseTo(1.1)
    expect(playerSpeed(withSkills({ speed: 5 })) / playerSpeed(base)).toBeCloseTo(1.5)
    expect(pickupRange(withSkills({ range: 1 })) / pickupRange(base)).toBeCloseTo(1.2)
    expect(pickupRange(withSkills({ range: 5 })) / pickupRange(base)).toBeCloseTo(2)
    expect(collectAndDeliver(withSkills({ bag: 1 }), 1).sparkles).toBe(2)
    expect(collectAndDeliver(withSkills({ bag: 5 }, { lightHandLevel: 3 }), 1).sparkles).toBe(48)
  })

  it('大きな袋は持てる数を15個ずつ、星の目はフィールドのかけらを2個ずつ増やす', () => {
    expect([0, 1, 5].map((carry) => carryCapacity(withSkills({ carry })))).toEqual([30, 45, 105])
    expect([0, 1, 5].map((fieldPieces) => fieldPieceCount(withSkills({ fieldPieces })))).toEqual([45, 47, 55])
    expect(collectPieces(withSkills({ carry: 1 }), 99).carriedPieces).toBe(45)
  })

  it('ながれ星の呼び声で、流れ星のボーナスが2倍、3倍…と増え、流れるまでの時間も短くなる', () => {
    const [small, , gold] = SHOOTING_STARS
    expect(catchShootingStar(withSkills({ starCall: 1 }), small).sparkles).toBe(40)
    expect(catchShootingStar(withSkills({ starCall: 5 }, { lightHandLevel: 3 }), gold).sparkles).toBe(400 * 6)
    expect([0, 1, 5].map((starCall) => Math.round(shootingStarDelay(withSkills({ starCall }), 0)))).toEqual([20_000, 19_400, 17_000])
  })

  it('星座の羅針盤で、加護までの個数が12個ずつ減る', () => {
    expect([0, 1, 2, 3, 4, 5].map((compass) => blessingInterval(withSkills({ compass })))).toEqual([100, 88, 76, 64, 52, 40])
    expect(collectAndDeliver(withSkills({ compass: 5 }, { blessingPieces: 39 }), 1).sparkles).toBe(11)
  })

  it('どの強化の組み合わせでも、かけらの量とアイテムの値段は整数のまま', () => {
    for (let level = 0; level <= 5; level += 1) {
      for (let lightHandLevel = 0; lightHandLevel <= MAX_HAND; lightHandLevel += 1) {
        const state = withSkills(Object.fromEntries(SKILLS.map(({ id }) => [id, level])), {
          lightHandLevel, autoCollectOn: true, starHelperOn: true, savedAt: 1,
        })
        const gains = [
          collectAndDeliver(state, 500), autoCollect(state), helperCollect(state),
          ...SHOOTING_STARS.map((type) => catchShootingStar(state, type)),
        ]
        for (const { sparkles } of gains) expect(Number.isSafeInteger(sparkles)).toBe(true)
        for (const { id } of SHOP_ITEMS) expect(Number.isSafeInteger(itemCost(state, id))).toBe(true)
        expect(Number.isSafeInteger(accrueOffline(state, 12_345_678).offlineSparkles)).toBe(true)
      }
    }
  })

  it('自動購入の対象にも選べる', () => {
    const autoBuyTargets = { ...createInitialState().autoBuyTargets, speed: true, bag: true }
    let state = stateWith({ sparkles: 420, lightHandLevel: 1, autoBuyOn: true, autoBuyTargets })
    state = autoBuy(autoBuy(state))
    expect(state).toMatchObject({ sparkles: 20, skills: { speed: 1, range: 0, bag: 1 } })
    expect(autoBuy(state)).toBe(state)
  })
})

describe('ショップのアイテム', () => {
  it('7種類ある（星集めロボットはまだない）', () => {
    expect(SHOP_ITEMS.map(({ name }) => name)).toEqual([
      '星の磁石', 'ひかりのコンパス', 'ダッシュの羽', '流れ星の笛', '星のランタン', 'ワープの星', '大きなカゴ',
    ])
  })

  it.each(SHOP_ITEMS)('$name はちょうどの額で買え、足りないと買えない', ({ id, minCost, durationSec }) => {
    const short = stateWith({ sparkles: minCost - 1, totalSparkles: 100 })
    expect(buyItem(short, id)).toBe(short)
    const next = buyItem({ ...short, sparkles: minCost }, id)
    expect(next).toEqual({ ...short, sparkles: 0, items: { ...short.items, [id]: durationSec ?? 1 } })
  })

  it('値段は、かけら1個あたりの量に合わせて上がる', () => {
    expect(itemCost(stateWith({ lightHandLevel: 3 }), 'magnet')).toBe(320)
    expect(itemCost(withSkills({ bag: 5 }, { lightHandLevel: 10 }), 'warp')).toBe(15 * 6144)
  })

  it.each([0, 1, 2, 3, 10])('ひかりの手Lv%iで、流れ星の笛を吹き続けるだけでは増えない', (lightHandLevel) => {
    for (const starCall of [0, 1, 5]) {
      const state = withSkills({ starCall }, { lightHandLevel })
      const total = SHOOTING_STARS.reduce((sum, { weight }) => sum + weight, 0)
      const average = SHOOTING_STARS.reduce((sum, type) => sum + catchShootingStar(state, type).sparkles * type.weight, 0) / total
      expect(itemCost(state, 'whistle')).toBeGreaterThan(average)
    }
  })

  it('時間で切れるアイテムは、買い足すと上限まで延び、1秒ずつ減って切れる', () => {
    let state = stateWith({ sparkles: 1e6 })
    for (let i = 0; i < 9; i += 1) state = buyItem(state, 'magnet')
    expect(state.items.magnet).toBe(ITEM_MAX_SEC)
    const almost = withItems({ magnet: 2, dash: 1, warp: 3 })
    expect(tickItems(almost).items).toMatchObject({ magnet: 1, dash: 0, warp: 3 })
    const over = tickItems(tickItems(almost))
    expect(over.items).toMatchObject({ magnet: 0, dash: 0, warp: 3 })
    expect(tickItems(over)).toBe(over)
  })

  it('星の磁石とダッシュの羽は、効いている間だけ引き寄せ、速くなる', () => {
    expect([0, 1].map((magnet) => magnetPull(withItems({ magnet })))).toEqual([0, 3])
    expect(playerSpeed(withItems({ dash: 1 }))).toBe(playerSpeed(createInitialState()) * 2)
  })

  it('ワープの星は5個まで持てて、使うと減り、なければ使えない', () => {
    let state = stateWith({ sparkles: 1e6 })
    for (let i = 0; i < 9; i += 1) state = buyItem(state, 'warp')
    expect(state.items.warp).toBe(5)
    expect(consumeItem(state, 'warp').items.warp).toBe(4)
    const none = createInitialState()
    expect(consumeItem(none, 'warp')).toBe(none)
  })

  it('大きなカゴは、ふだんの上限を超えて納品すると使い終わり、少しだけの納品ではなくならない', () => {
    const basket = withItems({ basket: 1 })
    expect(carryCapacity(basket)).toBe(90)
    expect(collectAndDeliver(basket, 30).items.basket).toBe(1)
    const used = collectAndDeliver(basket, 100)
    expect(used).toMatchObject({ sparkles: 90, items: { basket: 0 } })
    expect(carryCapacity(used)).toBe(30)
  })
})

describe('星の手伝い', () => {
  it('費用を払って解放すると、オンで始まる', () => {
    expect(buyStarHelper(stateWith({ sparkles: 2010, totalSparkles: 2010, stage: 4 }))).toEqual(
      stateWith({ sparkles: 10, totalSparkles: 2010, stage: 4, starHelperOwned: true, starHelperOn: true }),
    )
  })

  it('足りないときや解放ずみのときは買えない', () => {
    for (const state of [stateWith({ sparkles: 1999 }), stateWith({ sparkles: 9999, starHelperOwned: true })]) {
      expect(canBuyStarHelper(state)).toBe(false)
      expect(buyStarHelper(state)).toBe(state)
    }
  })

  it.each([
    [0, 1],
    [1, 1],
    [2, 2],
    [3, 4],
  ])('ひかりの手Lv%iなら1回で%iかけら集まり、加護の個数には数えない', (lightHandLevel, gain) => {
    const state = stateWith({ lightHandLevel, totalPieces: 99, starHelperOwned: true, starHelperOn: true })
    expect(helperCollect(state)).toMatchObject({ sparkles: gain, totalSparkles: gain, totalPieces: 99 })
  })

  it('オフの間は集まらず、オンに戻せる。解放前は切り替えられない', () => {
    const off = toggleStarHelper(stateWith({ starHelperOwned: true, starHelperOn: true }))
    expect(helperCollect(off)).toBe(off)
    expect(toggleStarHelper(off).starHelperOn).toBe(true)
    const locked = createInitialState()
    expect(toggleStarHelper(locked)).toBe(locked)
    expect(helperCollect(locked)).toBe(locked)
  })
})

describe('自動購入', () => {
  const targets = (...ids) =>
    Object.fromEntries(Object.keys(createInitialState().autoBuyTargets).map((id) => [id, ids.includes(id)]))

  it('強化をどれか1回買うまでは使えない', () => {
    const locked = stateWith({ sparkles: 9999 })
    expect(autoBuyUnlocked(locked)).toBe(false)
    expect(toggleAutoBuy(locked)).toBe(locked)
    expect(toggleAutoBuyTarget(locked, 'lightHand')).toBe(locked)
    for (const owned of [{ lightHandLevel: 1 }, { autoCollectOwned: true }, { starHelperOwned: true }, { skills: { ...createInitialState().skills, bag: 1 } }]) {
      expect(toggleAutoBuy(stateWith(owned)).autoBuyOn).toBe(true)
    }
  })

  it('対象は個別に選べて、もう一度で外れる', () => {
    const chosen = toggleAutoBuyTarget(stateWith({ lightHandLevel: 1 }), 'starHelper')
    expect(chosen.autoBuyTargets).toEqual(targets('starHelper'))
    expect(toggleAutoBuyTarget(chosen, 'starHelper').autoBuyTargets).toEqual(targets())
  })

  it('オフのとき、何も選んでいないとき、足りないときは買わない', () => {
    for (const state of [
      stateWith({ sparkles: 9999, lightHandLevel: 1, autoBuyTargets: targets('lightHand') }),
      stateWith({ sparkles: 9999, lightHandLevel: 1, autoBuyOn: true }),
      stateWith({ sparkles: 199, lightHandLevel: 1, autoBuyOn: true, autoBuyTargets: targets('lightHand') }),
    ]) {
      expect(autoBuy(state)).toBe(state)
    }
  })

  it('選んだ強化だけを、安いほうから1回にひとつずつ買い、足りなくなると止まる', () => {
    const autoBuyTargets = targets('lightHand', 'starHelper')
    let state = stateWith({ sparkles: 7000, lightHandLevel: 1, autoBuyOn: true, autoBuyTargets })
    state = autoBuy(state)
    expect(state).toMatchObject({ sparkles: 6800, lightHandLevel: 2, starHelperOwned: false })
    state = autoBuy(state)
    expect(state).toMatchObject({ sparkles: 5300, lightHandLevel: 3, starHelperOwned: false })
    state = autoBuy(state)
    expect(state).toMatchObject({ sparkles: 3300, starHelperOwned: true, starHelperOn: true })
    expect(autoBuy(state)).toBe(state)
    expect(state.autoCollectOwned).toBe(false)
  })

  it('次の費用を返し、買い終わった強化はnullで、それ以上買わない', () => {
    const state = stateWith({ lightHandLevel: MAX_HAND, sparkles: 1e9, autoBuyOn: true, autoBuyTargets: targets('lightHand'), starHelperOwned: true })
    expect(nextUpgradeCost(state, 'lightHand')).toBeNull()
    expect(nextUpgradeCost(state, 'autoCollect')).toBe(500)
    expect(nextUpgradeCost(state, 'starHelper')).toBeNull()
    expect(autoBuy(state)).toBe(state)
  })
})

describe('おやすみ進行', () => {
  const HOUR = 3_600_000
  const savedAt = 1_800_000_000_000

  it.each([
    [29_999, 0],
    [30_000, 3],
    [HOUR, 360],
    [2 * HOUR, 720],
    [100 * HOUR, 720],
    [-HOUR, 0],
  ])('%iミリ秒離れていると%iかけら貯まる', (elapsed, sparkles) => {
    const state = stateWith({ savedAt, sparkles: 5, totalSparkles: 5 })
    const now = savedAt + elapsed
    const next = accrueOffline(state, now)
    expect(next).toEqual(sparkles > 0 ? { ...state, offlineSparkles: sparkles, savedAt: now } : state)
    // 同じ時間を二重には数えない
    expect(accrueOffline(next, now)).toEqual(next)
  })

  it('保存時刻の記録がなければ何もしない', () => {
    const state = createInitialState()
    expect(accrueOffline(state, savedAt)).toBe(state)
  })

  it('受け取り前にまた離れると、上限まで足される', () => {
    const state = stateWith({ savedAt, offlineSparkles: 100 })
    expect(accrueOffline(state, savedAt + HOUR).offlineSparkles).toBe(460)
    expect(accrueOffline(state, savedAt + 2 * HOUR).offlineSparkles).toBe(720)
  })

  it.each([
    [1, 0, HOUR, 360 + 72],
    [1, 4, HOUR, 360 + 1152],
    [1, 4, 100 * HOUR, 4 * 1512],
    [5, 4, HOUR, 360 + 5760],
    [5, 4, 100 * HOUR, 12 * 6120],
  ])('おやすみの星Lv%i・ひかりの手Lv%iで%iミリ秒離れると%iかけら', (offlineBoost, lightHandLevel, elapsed, sparkles) => {
    const state = withSkills({ offlineBoost }, { savedAt, lightHandLevel })
    expect(accrueOffline(state, savedAt + elapsed).offlineSparkles).toBe(sparkles)
  })

  it('受け取ると手持ちと累計に入って星が育ち、二重には受け取れない', () => {
    const next = claimOffline(stateWith({ sparkles: 10, totalSparkles: 450, stage: 2, offlineSparkles: 60 }))
    expect(next).toMatchObject({ sparkles: 70, totalSparkles: 510, stage: 3, offlineSparkles: 0 })
    expect(claimOffline(next)).toBe(next)
  })
})
