import { describe, expect, it } from 'vitest'
import { LIGHT_HAND_LEVELS, SHOOTING_STARS, SHOP_ITEMS, STAGES } from './balance.js'
import {
  accrueOffline,
  autoBuy,
  autoBuyUnlocked,
  autoCollect,
  autoCollectPerSecond,
  blessingInterval,
  buyAutoCollect,
  buyLightHand,
  buyShopItem,
  buyStarHelper,
  canBuyAutoCollect,
  canBuyLightHand,
  canBuyStarHelper,
  catchShootingStar,
  claimOffline,
  createInitialState,
  collectPieces,
  fieldPieceCount,
  gainPerPiece,
  helperCollect,
  helperPace,
  luckyStarRatio,
  maxOfflineSparkles,
  nextLightHand,
  nextShopCost,
  nextStageProgress,
  nextUpgradeCost,
  offlineMaxMs,
  pickShootingStar,
  pickupRange,
  piecesUntilBlessing,
  playerSpeed,
  shootingStarDelay,
  stageForTotal,
  toggleAutoBuy,
  toggleAutoBuyTarget,
  toggleAutoCollect,
  toggleStarHelper,
} from './game.js'

const stateWith = (values) => ({ ...createInitialState(), ...values })
const withShop = (shop, values) => stateWith({ ...values, shop: { ...createInitialState().shop, ...shop } })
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
  it('最初は1個で1', () => {
    expect(collectPieces(createInitialState(), 1)).toEqual({
      sparkles: 1,
      totalSparkles: 1,
      stage: 1,
      lightHandLevel: 0,
      totalPieces: 1,
      blessingPieces: 1,
      shop: {
        speed: 0, range: 0, bag: 0, starCall: 0, compass: 0, autoBoost: 0, helperBoost: 0, offlineBoost: 0,
        fieldPieces: 0, pull: 0, crown: 0, starRate: 0, starLuck: 0, helperGain: 0, offlineHours: 0,
      },
      shootingStars: { small: 0, large: 0, gold: 0 },
      autoCollectOwned: false,
      autoCollectOn: false,
      starHelperOwned: false,
      starHelperOn: false,
      autoBuyOn: false,
      autoBuyTargets: {
        lightHand: false,
        autoCollect: false,
        starHelper: false,
        speed: false,
        range: false,
        bag: false,
        starCall: false,
        compass: false,
        autoBoost: false,
        helperBoost: false,
        offlineBoost: false,
        fieldPieces: false,
        pull: false,
        crown: false,
        starRate: false,
        starLuck: false,
        helperGain: false,
        offlineHours: false,
      },
      offlineSparkles: 0,
      savedAt: 0,
    })
  })

  it.each([
    [0, 1],
    [1, 2],
    [2, 4],
    [3, 8],
    [10, 1024],
  ])('ひかりの手Lv%iなら1個で%i', (lightHandLevel, gain) => {
    const next = collectPieces(stateWith({ lightHandLevel }), 1)
    expect(next.sparkles).toBe(gain)
    expect(next.totalSparkles).toBe(gain)
  })

  it('元の状態を書き換えない', () => {
    const state = createInitialState()
    collectPieces(state, 1)
    expect(state).toEqual(createInitialState())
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

  it('拾って必要量に届くと段階が上がる', () => {
    expect(collectPieces(stateWith({ sparkles: 49, totalSparkles: 49 }), 1).stage).toBe(2)
  })

  it('手持ちではなく累計で育つ', () => {
    expect(collectPieces(stateWith({ sparkles: 0, totalSparkles: 199, stage: 2 }), 1).stage).toBe(3)
  })

  it('10億に届くと最終段階になる', () => {
    expect(collectPieces(stateWith({ totalSparkles: 999_999_999, stage: 19 }), 1).stage).toBe(20)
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
    expect(pickShootingStar(createInitialState(), random).id).toBe(id)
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
  it.each([
    [98, 0, 1],
    [99, 0, 11],
    [0, 0, 1],
    [99, 3, 88],
  ])('前の加護から%i個・ひかりの手Lv%iから1個拾うと%i', (blessingPieces, lightHandLevel, gain) => {
    const totalPieces = 1000 + blessingPieces
    const next = collectPieces(stateWith({ totalPieces, blessingPieces, lightHandLevel }), 1)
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
    const bought = buyShopItem(before, 'compass')
    expect(blessingInterval(bought)).toBe(88)
    expect(piecesUntilBlessing(bought)).toBe(1)
    const next = collectPieces(bought, 1)
    expect(next.sparkles).toBe(11)
    // 余った8個ぶんは次に回る
    expect(piecesUntilBlessing(next)).toBe(80)
  })
})

describe('一度に何個も拾ったとき', () => {
  it('1個ずつ拾ったときと同じ結果になる', () => {
    const start = withShop({ bag: 1, compass: 1 }, { totalPieces: 95, blessingPieces: 83, lightHandLevel: 2 })
    let oneByOne = start
    for (let i = 0; i < 210; i += 1) oneByOne = collectPieces(oneByOne, 1)
    expect(collectPieces(start, 210)).toEqual(oneByOne)
    // 1個8。88個ごとなので、5、93、181個目の3回ぶんの加護が付く
    expect(oneByOne.sparkles).toBe(8 * (210 + 3 * 10))
  })
})

describe('ショップ', () => {
  const maxShop = Object.fromEntries(SHOP_ITEMS.map(({ id }) => [id, 10]))
  // どの商品も買えるように、もとになる仕組みを解放しておく
  const unlocked = { autoCollectOwned: true, starHelperOwned: true }

  it('15種類あり、どれも最大レベル10で、値段も効果も段階的に上がる', () => {
    expect(SHOP_ITEMS.map(({ id }) => id)).toEqual([
      'speed', 'range', 'bag', 'starCall', 'compass', 'autoBoost', 'helperBoost', 'offlineBoost',
      'fieldPieces', 'pull', 'crown', 'starRate', 'starLuck', 'helperGain', 'offlineHours',
    ])
    for (const { costs, effects } of SHOP_ITEMS) {
      expect(costs).toHaveLength(10)
      expect(effects).toHaveLength(10)
      for (let i = 1; i < costs.length; i += 1) {
        expect(costs[i]).toBeGreaterThan(costs[i - 1])
        expect(effects[i]).toBeGreaterThan(effects[i - 1])
      }
    }
  })

  it.each(SHOP_ITEMS)('$name はちょうどの額で買え、手持ちだけが減る', ({ id, costs }) => {
    const short = stateWith({ ...unlocked, sparkles: costs[0] - 1, totalSparkles: 9000, stage: 6 })
    expect(buyShopItem(short, id)).toBe(short)
    const next = buyShopItem({ ...short, sparkles: costs[0] }, id)
    expect(next).toEqual({ ...short, sparkles: 0, shop: { ...short.shop, [id]: 1 } })
    expect(nextShopCost(next, id)).toBe(costs[1])
  })

  it.each(SHOP_ITEMS)('$name は最大レベルではそれ以上買えない', ({ id }) => {
    const max = stateWith({ ...unlocked, sparkles: 1e9, shop: maxShop })
    expect(nextShopCost(max, id)).toBeNull()
    expect(buyShopItem(max, id)).toBe(max)
  })

  it('速さは1レベルで10%、範囲は20%増え、かけら1個あたりは2倍、3倍…と増える', () => {
    const base = createInitialState()
    const shopState = (id, level) => stateWith({ shop: { ...base.shop, [id]: level } })
    expect(playerSpeed(shopState('speed', 1)) / playerSpeed(base)).toBeCloseTo(1.1)
    expect(playerSpeed(shopState('speed', 5)) / playerSpeed(base)).toBeCloseTo(1.5)
    expect(pickupRange(shopState('range', 1)) / pickupRange(base)).toBeCloseTo(1.2)
    expect(pickupRange(shopState('range', 5)) / pickupRange(base)).toBeCloseTo(2)
    expect(collectPieces(shopState('bag', 1), 1).sparkles).toBe(2)
    expect(collectPieces({ ...shopState('bag', 5), lightHandLevel: 3 }, 1).sparkles).toBe(48)
    // Lv 6 からは、速さは5%ずつ、範囲は10%ずつ
    expect(playerSpeed(shopState('speed', 10)) / playerSpeed(base)).toBeCloseTo(1.75)
    expect(pickupRange(shopState('range', 10)) / pickupRange(base)).toBeCloseTo(2.5)
    expect(collectPieces({ ...shopState('bag', 10), lightHandLevel: 3 }, 1).sparkles).toBe(88)
  })

  it('ながれ星の呼び声を買うと、流れ星のボーナスが2倍、3倍…と増える', () => {
    const [small, , gold] = SHOOTING_STARS
    expect(catchShootingStar(withShop({ starCall: 1 }), small).sparkles).toBe(40)
    expect(catchShootingStar(withShop({ starCall: 5 }, { lightHandLevel: 3 }), gold).sparkles).toBe(400 * 6)
  })

  it('星座の羅針盤を買うと、加護までの個数が12個ずつ減る', () => {
    expect([0, 1, 2, 3, 4, 5].map((compass) => blessingInterval(withShop({ compass })))).toEqual([100, 88, 76, 64, 52, 40])
    expect(collectPieces(withShop({ compass: 5 }, { blessingPieces: 39 }), 1).sparkles).toBe(11)
  })

  it('v0.5で買ったレベル（1〜5）の効果は、v0.6でも下がらない', () => {
    const v05 = {
      speed: 0.1, range: 0.2, bag: 1, starCall: 1, compass: 12, autoBoost: 0.1, helperBoost: 0.2, offlineBoost: 0.02,
    }
    for (const [id, perLevel] of Object.entries(v05)) {
      const { effects } = SHOP_ITEMS.find((item) => item.id === id)
      for (let level = 1; level <= 5; level += 1) expect(effects[level - 1]).toBeCloseTo(perLevel * level)
    }
    expect([1, 2, 3, 4, 5].map((offlineBoost) => offlineMaxMs(withShop({ offlineBoost })) / 3_600_000)).toEqual([4, 6, 8, 10, 12])
  })

  it('星くずの種を買うと、フィールドのかけらが2個ずつ増える', () => {
    expect([0, 1, 10].map((fieldPieces) => fieldPieceCount(withShop({ fieldPieces })))).toEqual([45, 47, 65])
  })

  it('加護の冠を買うと、星座の加護のボーナスがかけら1個ぶんずつ増える', () => {
    const last = (crown) => collectPieces(withShop({ crown }, { blessingPieces: 99, lightHandLevel: 3 }), 1).sparkles
    expect([0, 1, 10].map(last)).toEqual([8 * 11, 8 * 12, 8 * 21])
  })

  it('流れ星の笛を買うと、流れ星が流れるまでの時間が3%ずつ短くなる', () => {
    expect([0, 1, 10].map((starRate) => Math.round(shootingStarDelay(withShop({ starRate }), 0)))).toEqual([20_000, 19_400, 14_000])
  })

  it('金色のベルを買うと、大きな流れ星と金の流れ星が出やすくなる', () => {
    expect(luckyStarRatio(createInitialState())).toBeCloseTo(0.4)
    expect(luckyStarRatio(withShop({ starLuck: 1 }))).toBeCloseTo(44 / 104)
    const max = withShop({ starLuck: 10 })
    expect(luckyStarRatio(max)).toBeCloseTo(80 / 140)
    expect([0, 0.42, 0.44, 0.78, 0.79, 0.999999].map((random) => pickShootingStar(max, random).id)).toEqual([
      'small', 'small', 'large', 'large', 'gold', 'gold',
    ])
  })

  it('手伝いの手袋を買うと、星の手伝いが拾う量が増えるが、自分で拾うより少ない', () => {
    const gain = (level) => helperCollect(withShop({ helperGain: level }, { lightHandLevel: 10, starHelperOn: true })).sparkles
    expect([0, 1, 5, 10].map(gain)).toEqual([512, 532, 614, 716])
    expect(gain(10)).toBeLessThan(1024)
  })

  it('夢の砂時計を買うと、おやすみ進行の上限が1時間ずつ延びる', () => {
    expect([0, 1, 10].map((offlineHours) => maxOfflineSparkles(withShop({ offlineHours })))).toEqual([720, 1080, 4320])
    expect(offlineMaxMs(withShop({ offlineBoost: 10, offlineHours: 10 }))).toBe(22 * 3_600_000)
  })

  it('どの強化の組み合わせでも、かけらの量は整数のまま', () => {
    for (let level = 0; level <= 10; level += 1) {
      for (let lightHandLevel = 0; lightHandLevel <= MAX_HAND; lightHandLevel += 1) {
        const state = withShop(Object.fromEntries(SHOP_ITEMS.map(({ id }) => [id, level])), {
          lightHandLevel, autoCollectOn: true, starHelperOn: true, savedAt: 1,
        })
        const gains = [
          collectPieces(state, 500), autoCollect(state), helperCollect(state),
          ...SHOOTING_STARS.map((type) => catchShootingStar(state, type)),
        ]
        for (const { sparkles } of gains) expect(Number.isSafeInteger(sparkles)).toBe(true)
        expect(Number.isSafeInteger(accrueOffline(state, 12_345_678).offlineSparkles)).toBe(true)
      }
    }
  })

  it('流れ星のしずくを買うたびに、自動で集まる量が増える', () => {
    const perSecond = (autoBoost, lightHandLevel) => autoCollectPerSecond(withShop({ autoBoost }, { lightHandLevel }))
    expect([0, 1, 2, 3, 4, 5].map((level) => perSecond(level, 4))).toEqual([1, 3, 5, 6, 8, 9])
    // かけら1個の量が1でも、買えば増える
    expect(perSecond(1, 0)).toBe(2)
    const on = withShop({ autoBoost: 5 }, { lightHandLevel: 4, autoCollectOwned: true, autoCollectOn: true })
    expect(autoCollect(on)).toMatchObject({ sparkles: 9, totalSparkles: 9 })
  })

  it('つばさのお守りを買うと、星の手伝いが1レベルで20%速くなる', () => {
    expect(helperPace(createInitialState())).toBe(1)
    expect(helperPace(withShop({ helperBoost: 5 }))).toBeCloseTo(2)
  })

  it.each([
    ['autoBoost', 'autoCollectOwned'],
    ['helperBoost', 'starHelperOwned'],
    ['helperGain', 'starHelperOwned'],
  ])('%s は、もとの仕組みを解放するまで買えず、自動購入でも飛ばされる', (id, owned) => {
    const autoBuyTargets = { ...createInitialState().autoBuyTargets, [id]: true, bag: true }
    const locked = stateWith({ sparkles: 2e9, lightHandLevel: 1, autoBuyOn: true, autoBuyTargets })
    expect(buyShopItem(locked, id)).toBe(locked)
    let state = locked
    for (let i = 0; i < 15; i += 1) state = autoBuy(state)
    expect(state.shop).toMatchObject({ bag: 10, [id]: 0 })
    expect(buyShopItem({ ...locked, [owned]: true }, id).shop[id]).toBe(1)
  })

  it('自動購入の対象にも選べる', () => {
    const autoBuyTargets = { ...createInitialState().autoBuyTargets, speed: true, bag: true }
    let state = stateWith({ sparkles: 420, lightHandLevel: 1, autoBuyOn: true, autoBuyTargets })
    state = autoBuy(autoBuy(state))
    expect(state).toMatchObject({ sparkles: 20, shop: { speed: 1, range: 0, bag: 1 } })
    expect(autoBuy(state)).toBe(state)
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
    for (const owned of [{ lightHandLevel: 1 }, { autoCollectOwned: true }, { starHelperOwned: true }, { shop: { ...createInitialState().shop, bag: 1 } }]) {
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
    const state = withShop({ offlineBoost }, { savedAt, lightHandLevel })
    expect(accrueOffline(state, savedAt + elapsed).offlineSparkles).toBe(sparkles)
  })

  it('受け取ると手持ちと累計に入って星が育ち、二重には受け取れない', () => {
    const next = claimOffline(stateWith({ sparkles: 10, totalSparkles: 450, stage: 2, offlineSparkles: 60 }))
    expect(next).toMatchObject({ sparkles: 70, totalSparkles: 510, stage: 3, offlineSparkles: 0 })
    expect(claimOffline(next)).toBe(next)
  })
})
