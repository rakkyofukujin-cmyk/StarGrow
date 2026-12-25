import { describe, expect, it } from 'vitest'
import { LIGHT_HAND_LEVELS, SHOOTING_STARS, SHOP_ITEMS, STAGES } from './balance.js'
import {
  accrueOffline,
  autoBuy,
  autoBuyUnlocked,
  autoCollect,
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
  gainPerPiece,
  helperCollect,
  nextLightHand,
  nextShopCost,
  nextStageProgress,
  nextUpgradeCost,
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

describe('バランス設定', () => {
  it('成長段階は5段階で、必要量は0から始まり増えていく', () => {
    expect(STAGES).toHaveLength(5)
    expect(STAGES[0].requiredTotal).toBe(0)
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
      shop: { speed: 0, range: 0, bag: 0 },
      shootingStars: { small: 0, large: 0, gold: 0 },
      autoCollectOwned: false,
      autoCollectOn: false,
      starHelperOwned: false,
      starHelperOn: false,
      autoBuyOn: false,
      autoBuyTargets: { lightHand: false, autoCollect: false, starHelper: false, speed: false, range: false, bag: false },
      offlineSparkles: 0,
      savedAt: 0,
    })
  })

  it.each([
    [0, 1],
    [1, 2],
    [2, 4],
    [3, 8],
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
    [799, 3],
    [800, 4],
    [2999, 4],
    [3000, 5],
    [999999, 5],
  ])('累計%iなら段階%i', (total, stage) => {
    expect(stageForTotal(total)).toBe(stage)
  })

  it('拾って必要量に届くと段階が上がる', () => {
    expect(collectPieces(stateWith({ sparkles: 49, totalSparkles: 49 }), 1).stage).toBe(2)
  })

  it('手持ちではなく累計で育つ', () => {
    expect(collectPieces(stateWith({ sparkles: 0, totalSparkles: 199, stage: 2 }), 1).stage).toBe(3)
  })

  it('必要量の調整後も、育った星は小さくならない', () => {
    expect(collectPieces(stateWith({ totalSparkles: 10, stage: 3 }), 1).stage).toBe(3)
  })

  it('次段階までの残りと割合を返す', () => {
    expect(nextStageProgress(createInitialState())).toEqual({ remaining: 50, ratio: 0 })
    expect(nextStageProgress(stateWith({ totalSparkles: 125, stage: 2 }))).toEqual({
      remaining: 75,
      ratio: 0.5,
    })
  })

  it('最終段階では次がない', () => {
    expect(nextStageProgress(stateWith({ totalSparkles: 3000, stage: 5 }))).toBeNull()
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
    const state = stateWith({ sparkles: 99999, lightHandLevel: 3 })
    expect(nextLightHand(state)).toBeNull()
    expect(buyLightHand(state)).toBe(state)
  })
})

describe('流れ星', () => {
  const [small, large, gold] = SHOOTING_STARS

  it('20〜60秒の間隔で流れる', () => {
    expect(shootingStarDelay(0)).toBe(20_000)
    expect(shootingStarDelay(0.5)).toBe(40_000)
    expect(shootingStarDelay(0.9999)).toBeLessThan(60_000)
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

  it('1秒に1かけら集まり、ひかりの手では増えず、拾った個数にも数えない', () => {
    const next = autoCollect(stateWith({ lightHandLevel: 3, autoCollectOwned: true, autoCollectOn: true }))
    expect(next).toMatchObject({ sparkles: 1, totalSparkles: 1, totalPieces: 0 })
  })

  it('自動収集でも星が育つ', () => {
    const state = stateWith({ totalSparkles: 799, stage: 3, autoCollectOwned: true, autoCollectOn: true })
    expect(autoCollect(state).stage).toBe(4)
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
    [100, 0, 1],
    [199, 0, 11],
    [99, 3, 88],
  ])('累計%i個・ひかりの手Lv%iから1個拾うと%i', (totalPieces, lightHandLevel, gain) => {
    const next = collectPieces(stateWith({ totalPieces, lightHandLevel }), 1)
    expect(next.sparkles).toBe(gain)
    expect(next.totalSparkles).toBe(gain)
    expect(next.totalPieces).toBe(totalPieces + 1)
  })

  it('次の加護までの個数を返す', () => {
    expect(piecesUntilBlessing(createInitialState())).toBe(100)
    expect(piecesUntilBlessing(stateWith({ totalPieces: 199 }))).toBe(1)
    expect(piecesUntilBlessing(stateWith({ totalPieces: 200 }))).toBe(100)
  })
})

describe('一度に何個も拾ったとき', () => {
  it('1個ずつ拾ったときと同じ結果になる', () => {
    const start = stateWith({ totalPieces: 95, lightHandLevel: 2, shop: { speed: 0, range: 0, bag: 1 } })
    let oneByOne = start
    for (let i = 0; i < 210; i += 1) oneByOne = collectPieces(oneByOne, 1)
    expect(collectPieces(start, 210)).toEqual(oneByOne)
    // 1個5。100、200、300個目の3回ぶんの加護が付く
    expect(oneByOne.sparkles).toBe(5 * (210 + 3 * 10))
  })
})

describe('ショップ', () => {
  it('どの商品も最大レベル5で、値段が段階的に上がる', () => {
    expect(SHOP_ITEMS.map(({ id, costs }) => [id, costs])).toEqual([
      ['speed', [100, 300, 800, 2000, 5000]],
      ['range', [150, 400, 1000, 2500, 6000]],
      ['bag', [200, 500, 1200, 3000, 7000]],
    ])
  })

  it.each(SHOP_ITEMS)('$name はちょうどの額で買え、手持ちだけが減る', ({ id, costs }) => {
    const short = stateWith({ sparkles: costs[0] - 1, totalSparkles: 900, stage: 4 })
    expect(buyShopItem(short, id)).toBe(short)
    const next = buyShopItem({ ...short, sparkles: costs[0] }, id)
    expect(next).toEqual({ ...short, sparkles: 0, shop: { ...short.shop, [id]: 1 } })
    expect(nextShopCost(next, id)).toBe(costs[1])
  })

  it.each(SHOP_ITEMS)('$name は最大レベルではそれ以上買えない', ({ id }) => {
    const max = stateWith({ sparkles: 1e6, shop: { speed: 5, range: 5, bag: 5 } })
    expect(nextShopCost(max, id)).toBeNull()
    expect(buyShopItem(max, id)).toBe(max)
  })

  it('速さは1レベルで10%、範囲は20%、かけら1個あたりは1ずつ増える', () => {
    const base = createInitialState()
    const shopState = (id, level) => stateWith({ shop: { ...base.shop, [id]: level } })
    expect(playerSpeed(shopState('speed', 1)) / playerSpeed(base)).toBeCloseTo(1.1)
    expect(playerSpeed(shopState('speed', 5)) / playerSpeed(base)).toBeCloseTo(1.5)
    expect(pickupRange(shopState('range', 1)) / pickupRange(base)).toBeCloseTo(1.2)
    expect(pickupRange(shopState('range', 5)) / pickupRange(base)).toBeCloseTo(2)
    expect(collectPieces(shopState('bag', 1), 1).sparkles).toBe(2)
    expect(collectPieces({ ...shopState('bag', 5), lightHandLevel: 3 }, 1).sparkles).toBe(13)
  })

  it('自動購入の対象にも選べる', () => {
    const autoBuyTargets = { ...createInitialState().autoBuyTargets, speed: true, bag: true }
    let state = stateWith({ sparkles: 320, lightHandLevel: 1, autoBuyOn: true, autoBuyTargets })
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
    for (const owned of [{ lightHandLevel: 1 }, { autoCollectOwned: true }, { starHelperOwned: true }, { shop: { speed: 0, range: 0, bag: 1 } }]) {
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

  it('選んだ強化だけを、安いほうから1回にひとつずつ買い、買い終わると止まる', () => {
    const autoBuyTargets = targets('lightHand', 'starHelper')
    let state = stateWith({ sparkles: 9000, lightHandLevel: 1, autoBuyOn: true, autoBuyTargets })
    state = autoBuy(state)
    expect(state).toMatchObject({ sparkles: 8800, lightHandLevel: 2, starHelperOwned: false })
    state = autoBuy(state)
    expect(state).toMatchObject({ sparkles: 8000, lightHandLevel: 3, starHelperOwned: false })
    state = autoBuy(state)
    expect(state).toMatchObject({ sparkles: 6000, starHelperOwned: true, starHelperOn: true })
    expect(autoBuy(state)).toBe(state)
    expect(state.autoCollectOwned).toBe(false)
  })

  it('次の費用を返し、買い終わった強化はnull', () => {
    const state = stateWith({ lightHandLevel: 3, starHelperOwned: true })
    expect(nextUpgradeCost(state, 'lightHand')).toBeNull()
    expect(nextUpgradeCost(state, 'autoCollect')).toBe(500)
    expect(nextUpgradeCost(state, 'starHelper')).toBeNull()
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

  it('受け取ると手持ちと累計に入って星が育ち、二重には受け取れない', () => {
    const next = claimOffline(stateWith({ sparkles: 10, totalSparkles: 150, stage: 2, offlineSparkles: 60 }))
    expect(next).toMatchObject({ sparkles: 70, totalSparkles: 210, stage: 3, offlineSparkles: 0 })
    expect(claimOffline(next)).toBe(next)
  })
})
