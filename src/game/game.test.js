import { describe, expect, it } from 'vitest'
import { AUTO_COLLECT, LIGHT_HAND_LEVELS, SHOOTING_STARS, STAGES, STAR_HELPER } from './balance.js'
import {
  accrueOffline,
  autoBuy,
  autoBuyUnlocked,
  autoCollect,
  buyAutoCollect,
  buyLightHand,
  buyStarHelper,
  canBuyAutoCollect,
  canBuyLightHand,
  canBuyStarHelper,
  catchShootingStar,
  claimOffline,
  createInitialState,
  gainPerTap,
  helpTap,
  nextLightHand,
  nextStageProgress,
  nextUpgradeCost,
  pickShootingStar,
  shootingStarDelay,
  stageForTotal,
  tapStar,
  tapsUntilBlessing,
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
      expect(LIGHT_HAND_LEVELS[i].gainPerTap).toBeGreaterThan(LIGHT_HAND_LEVELS[i - 1].gainPerTap)
    }
  })
})

describe('タップ', () => {
  it('最初は1タップで1きらめき', () => {
    expect(tapStar(createInitialState())).toEqual({
      sparkles: 1,
      totalSparkles: 1,
      stage: 1,
      lightHandLevel: 0,
      totalTaps: 1,
      shootingStars: { small: 0, large: 0, gold: 0 },
      autoCollectOwned: false,
      autoCollectOn: false,
      starHelperOwned: false,
      starHelperOn: false,
      autoBuyOn: false,
      autoBuyTargets: { lightHand: false, autoCollect: false, starHelper: false },
      offlineSparkles: 0,
      savedAt: 0,
    })
  })

  it.each([
    [0, 1],
    [1, 2],
    [2, 4],
    [3, 8],
  ])('ひかりの手Lv%iなら1タップで%iきらめき', (lightHandLevel, gain) => {
    const next = tapStar(stateWith({ lightHandLevel }))
    expect(next.sparkles).toBe(gain)
    expect(next.totalSparkles).toBe(gain)
  })

  it('元の状態を書き換えない', () => {
    const state = createInitialState()
    tapStar(state)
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

  it('タップで必要量に届くと段階が上がる', () => {
    expect(tapStar(stateWith({ sparkles: 49, totalSparkles: 49 })).stage).toBe(2)
  })

  it('手持ちではなく累計で育つ', () => {
    expect(tapStar(stateWith({ sparkles: 0, totalSparkles: 199, stage: 2 })).stage).toBe(3)
  })

  it('必要量の調整後も、育った星は小さくならない', () => {
    expect(tapStar(stateWith({ totalSparkles: 10, stage: 3 })).stage).toBe(3)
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
    expect(gainPerTap(next)).toBe(2)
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
  ])('%o をひかりの手Lv%iでつかまえると%iきらめき', (type, lightHandLevel, bonus) => {
    const next = catchShootingStar(stateWith({ lightHandLevel }), type)
    expect(next.sparkles).toBe(bonus)
    expect(next.totalSparkles).toBe(bonus)
  })

  it('つかまえた種類の回数だけが増え、タップ数には数えない', () => {
    const state = stateWith({ shootingStars: { small: 2, large: 1, gold: 0 } })
    const next = catchShootingStar(state, large)
    expect(next.shootingStars).toEqual({ small: 2, large: 2, gold: 0 })
    expect(next.totalTaps).toBe(0)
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

  it('1秒に1きらめき集まり、ひかりの手では増えず、タップ数にも数えない', () => {
    const next = autoCollect(stateWith({ lightHandLevel: 3, autoCollectOwned: true, autoCollectOn: true }))
    expect(next).toMatchObject({ sparkles: 1, totalSparkles: 1, totalTaps: 0 })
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

  it('強化なしで1秒に2回タップするだけでも、手動のほうが速い', () => {
    expect(AUTO_COLLECT.perSecond).toBeLessThan(LIGHT_HAND_LEVELS[0].gainPerTap * 2)
  })
})

describe('星座の加護', () => {
  it.each([
    [98, 0, 1],
    [99, 0, 11],
    [100, 0, 1],
    [199, 0, 11],
    [99, 3, 88],
  ])('累計%iタップ・ひかりの手Lv%iからの1タップで%iきらめき', (totalTaps, lightHandLevel, gain) => {
    const next = tapStar(stateWith({ totalTaps, lightHandLevel }))
    expect(next.sparkles).toBe(gain)
    expect(next.totalSparkles).toBe(gain)
    expect(next.totalTaps).toBe(totalTaps + 1)
  })

  it('次の加護までのタップ数を返す', () => {
    expect(tapsUntilBlessing(createInitialState())).toBe(100)
    expect(tapsUntilBlessing(stateWith({ totalTaps: 199 }))).toBe(1)
    expect(tapsUntilBlessing(stateWith({ totalTaps: 200 }))).toBe(100)
  })
})

describe('星の手伝い（自動タップ）', () => {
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
  ])('ひかりの手Lv%iなら1回で%iきらめき集まり、加護のタップ数には数えない', (lightHandLevel, gain) => {
    const state = stateWith({ lightHandLevel, totalTaps: 99, starHelperOwned: true, starHelperOn: true })
    expect(helpTap(state)).toMatchObject({ sparkles: gain, totalSparkles: gain, totalTaps: 99 })
  })

  it('オフの間は集まらず、オンに戻せる。解放前は切り替えられない', () => {
    const off = toggleStarHelper(stateWith({ starHelperOwned: true, starHelperOn: true }))
    expect(helpTap(off)).toBe(off)
    expect(toggleStarHelper(off).starHelperOn).toBe(true)
    const locked = createInitialState()
    expect(toggleStarHelper(locked)).toBe(locked)
    expect(helpTap(locked)).toBe(locked)
  })

  it('ちいさな流れ星と合わせても、1秒に2回タップする手動のほうが速い', () => {
    LIGHT_HAND_LEVELS.forEach(({ gainPerTap: manual }, lightHandLevel) => {
      const helped = helpTap(stateWith({ lightHandLevel, starHelperOwned: true, starHelperOn: true })).sparkles
      const perSecond = helped / (STAR_HELPER.intervalMs / 1000) + AUTO_COLLECT.perSecond
      expect(perSecond).toBeLessThan(manual * 2)
    })
  })
})

describe('自動購入', () => {
  const targets = (...ids) =>
    Object.fromEntries(['lightHand', 'autoCollect', 'starHelper'].map((id) => [id, ids.includes(id)]))

  it('強化をどれか1回買うまでは使えない', () => {
    const locked = stateWith({ sparkles: 9999 })
    expect(autoBuyUnlocked(locked)).toBe(false)
    expect(toggleAutoBuy(locked)).toBe(locked)
    expect(toggleAutoBuyTarget(locked, 'lightHand')).toBe(locked)
    for (const owned of [{ lightHandLevel: 1 }, { autoCollectOwned: true }, { starHelperOwned: true }]) {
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
    [30_000, 30],
    [HOUR, 3600],
    [8 * HOUR, 28_800],
    [100 * HOUR, 28_800],
    [-HOUR, 0],
  ])('%iミリ秒離れていると%iきらめき貯まる', (elapsed, sparkles) => {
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
    expect(accrueOffline(state, savedAt + HOUR).offlineSparkles).toBe(3700)
    expect(accrueOffline(state, savedAt + 8 * HOUR).offlineSparkles).toBe(28_800)
  })

  it('受け取ると手持ちと累計に入って星が育ち、二重には受け取れない', () => {
    const next = claimOffline(stateWith({ sparkles: 10, totalSparkles: 150, stage: 2, offlineSparkles: 60 }))
    expect(next).toMatchObject({ sparkles: 70, totalSparkles: 210, stage: 3, offlineSparkles: 0 })
    expect(claimOffline(next)).toBe(next)
  })
})
