import { describe, expect, it } from 'vitest'
import { createInitialState } from './game.js'
import { SAVE_KEY, loadGame, saveGame, stampSave } from './storage.js'

function storageWith(raw = null) {
  const items = new Map(raw === null ? [] : [[SAVE_KEY, raw]])
  const storage = {
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => items.set(key, value),
  }
  return () => storage
}

const unavailable = () => {
  throw new Error('SecurityError')
}

describe('セーブ／ロード', () => {
  it('保存した状態をそのまま復元する', () => {
    const storage = storageWith()
    const state = {
      sparkles: 12,
      totalSparkles: 612,
      stage: 4,
      lightHandLevel: 2,
      totalPieces: 123,
      blessingPieces: 35,
      carriedPieces: 12,
      carriedSparkles: 48,
      skills: { speed: 5, carry: 1, range: 0, bag: 2, starCall: 1, compass: 3, offlineBoost: 2, fieldPieces: 4 },
      items: { magnet: 45, glow: 0, dash: 300, whistle: 1, lantern: 3, warp: 5, basket: 1 },
      shootingStars: { small: 4, large: 2, gold: 1 },
      autoCollectOwned: true,
      autoCollectOn: false,
      starHelperOwned: true,
      starHelperOn: false,
      autoBuyOn: true,
      autoBuyTargets: { ...createInitialState().autoBuyTargets, lightHand: true, starHelper: true, range: true, compass: true },
      offlineSparkles: 34,
      savedAt: 1_800_000_000_000,
    }
    expect(saveGame(state, storage)).toBe(true)
    expect(loadGame(storage)).toEqual(state)
  })

  it('セーブデータがなければ初期状態', () => {
    expect(loadGame(storageWith())).toEqual(createInitialState())
  })

  it.each(['{壊れたJSON', '"文字列"', '[]', '42', '{}'])('不正なデータ %s なら初期状態', (raw) => {
    expect(loadGame(storageWith(raw))).toEqual(createInitialState())
  })

  it('不正な値だけを安全な値に直す', () => {
    const raw = JSON.stringify({ sparkles: -5, totalSparkles: 250, stage: 99, lightHandLevel: '2' })
    expect(loadGame(storageWith(raw))).toEqual({
      sparkles: 0,
      totalSparkles: 250,
      stage: 3,
      lightHandLevel: 0,
      totalPieces: 0,
      blessingPieces: 0,
      carriedPieces: 0,
      carriedSparkles: 0,
      skills: createInitialState().skills,
      items: createInitialState().items,
      shootingStars: { small: 0, large: 0, gold: 0 },
      autoCollectOwned: false,
      autoCollectOn: false,
      starHelperOwned: false,
      starHelperOn: false,
      autoBuyOn: false,
      autoBuyTargets: createInitialState().autoBuyTargets,
      offlineSparkles: 0,
      savedAt: 0,
    })
  })

  it('v0.1のセーブデータを引き継ぎ、新しい項目は初期値になる', () => {
    const v01 = { sparkles: 12, totalSparkles: 262, stage: 3, lightHandLevel: 2 }
    const raw = JSON.stringify({ version: 1, ...v01 })
    expect(loadGame(storageWith(raw))).toEqual({ ...createInitialState(), ...v01, stage: 3 })
  })

  it('図鑑や自動収集の値が壊れていても安全な値に直す', () => {
    const raw = JSON.stringify({
      totalTaps: -3,
      shootingStars: { small: 'x', large: 2, unknown: 5 },
      autoCollectOwned: 'yes',
      autoCollectOn: true,
    })
    expect(loadGame(storageWith(raw))).toEqual({
      ...createInitialState(),
      shootingStars: { small: 0, large: 2, gold: 0 },
    })
  })

  it('v0.3の値が壊れていても安全な値に直す', () => {
    const raw = JSON.stringify({
      starHelperOwned: 1,
      starHelperOn: true,
      autoBuyOn: true,
      autoBuyTargets: { lightHand: 'yes', starHelper: true, unknown: true },
      offlineSparkles: 1e9,
      savedAt: '昨日',
    })
    expect(loadGame(storageWith(raw))).toEqual({
      ...createInitialState(),
      autoBuyTargets: { ...createInitialState().autoBuyTargets, starHelper: true },
      offlineSparkles: 720,
    })
  })

  it('v0.3のきらめきを1:1で引き継ぎ、タップ数は拾った個数になり、スキルは未購入から始まる', () => {
    const v03 = {
      sparkles: 1234,
      totalSparkles: 5678,
      stage: 5,
      lightHandLevel: 3,
      shootingStars: { small: 4, large: 2, gold: 1 },
      autoCollectOwned: true,
      autoCollectOn: false,
      starHelperOwned: true,
      starHelperOn: true,
      autoBuyOn: true,
      offlineSparkles: 34,
      savedAt: 1_800_000_000_000,
    }
    const autoBuyTargets = { lightHand: true, autoCollect: false, starHelper: true }
    const raw = JSON.stringify({ version: 1, ...v03, totalTaps: 777, autoBuyTargets })
    expect(loadGame(storageWith(raw))).toEqual({
      ...v03,
      // 段階は、保存されていた値ではなく累計5678で決まる
      stage: 5,
      totalPieces: 777,
      blessingPieces: 77,
      carriedPieces: 0,
      carriedSparkles: 0,
      skills: createInitialState().skills,
      items: createInitialState().items,
      autoBuyTargets: { ...createInitialState().autoBuyTargets, ...autoBuyTargets },
    })
  })

  it('v0.4のセーブデータを引き継ぎ、累計はそのまま、段階だけが新しいしきい値に合わせて戻る', () => {
    const v04 = {
      sparkles: 4321,
      totalSparkles: 45_678,
      stage: 5,
      lightHandLevel: 3,
      totalPieces: 1299,
      shootingStars: { small: 4, large: 2, gold: 1 },
      autoCollectOwned: true,
      autoCollectOn: true,
      starHelperOwned: true,
      starHelperOn: false,
      autoBuyOn: true,
      offlineSparkles: 720,
      savedAt: 1_800_000_000_000,
    }
    const shop = { speed: 5, range: 3, bag: 2 }
    const autoBuyTargets = { lightHand: true, autoCollect: false, starHelper: true, speed: true, range: false, bag: true }
    const state = loadGame(storageWith(JSON.stringify({ version: 1, ...v04, shop, autoBuyTargets })))
    expect(state).toEqual({
      ...v04,
      stage: 7,
      blessingPieces: 99,
      carriedPieces: 0,
      carriedSparkles: 0,
      skills: { ...createInitialState().skills, ...shop },
      items: createInitialState().items,
      autoBuyTargets: { ...createInitialState().autoBuyTargets, ...autoBuyTargets },
    })
    // 育ちきっていた星（累計3000以上）も、累計に合った途中の段階から続く
    expect(loadGame(storageWith('{"stage":5,"totalSparkles":3000}'))).toMatchObject({ stage: 5, totalSparkles: 3000 })
  })

  it('v0.5のセーブデータを引き継ぎ、買ったレベルはスキルになり、なくなった商品のぶんは返ってくる', () => {
    const v05 = {
      sparkles: 123_456,
      totalSparkles: 300_000_000,
      stage: 10,
      lightHandLevel: 10,
      totalPieces: 54_321,
      blessingPieces: 39,
      shootingStars: { small: 40, large: 20, gold: 10 },
      autoCollectOwned: true,
      autoCollectOn: true,
      starHelperOwned: true,
      starHelperOn: true,
      autoBuyOn: true,
      offlineSparkles: 1000,
      savedAt: 1_800_000_000_000,
    }
    const shop = { speed: 5, range: 5, bag: 5, starCall: 5, compass: 5, autoBoost: 5, helperBoost: 5, offlineBoost: 5 }
    const autoBuyTargets = { lightHand: true, bag: true, compass: true }
    const state = loadGame(storageWith(JSON.stringify({ version: 1, ...v05, shop, autoBuyTargets })))
    expect(state).toEqual({
      ...v05,
      stage: 17,
      // 流れ星のしずく 2,842,000 と、つばさのお守り 3,864,000
      sparkles: 123_456 + 2_842_000 + 3_864_000,
      carriedPieces: 0,
      carriedSparkles: 0,
      skills: { speed: 5, carry: 0, fieldPieces: 0, range: 5, bag: 5, starCall: 5, compass: 5, offlineBoost: 5 },
      items: createInitialState().items,
      autoBuyTargets: { ...createInitialState().autoBuyTargets, ...autoBuyTargets },
    })
    // 保存し直したあとに開いても、もう一度は返さない
    const storage = storageWith()
    saveGame(state, storage)
    expect(loadGame(storage)).toEqual(state)
  })

  it('v0.6のLv 6〜10はLv 5になって、差額が返る。返すかけらで累計は増えない', () => {
    const load = (data) => loadGame(storageWith(JSON.stringify({ version: 1, ...data })))
    const v06 = { sparkles: 7, totalSparkles: 1_000_000_000, shop: { speed: 7, crown: 1, autoBoost: 0 } }
    expect(load(v06)).toMatchObject({
      sparkles: 7 + 1_500_000 + 5_000_000 + 1_200,
      totalSparkles: 1_000_000_000,
      stage: 20,
      skills: { speed: 5, carry: 0 },
    })
    expect(load({ ...v06, totalSparkles: 1000 })).toMatchObject({ sparkles: 1000, totalSparkles: 1000 })
    expect(load({ sparkles: 7, totalSparkles: 100, shop: { crown: -1, pull: 'x' } }).sparkles).toBe(7)
  })

  it('加護までの進み具合と、おやすみ中の量は、買ったレベルに合った上限に収める', () => {
    const load = (data) => loadGame(storageWith(JSON.stringify(data)))
    expect(load({ blessingPieces: 5000 }).blessingPieces).toBe(99)
    // 1秒に0.2、最大12時間ぶん
    expect(load({ offlineSparkles: 1e9, skills: { offlineBoost: 5 } }).offlineSparkles).toBe(8640)
  })

  it('スキル、アイテム、袋の値が壊れていても安全な値に直す', () => {
    const load = (data) => loadGame(storageWith(JSON.stringify(data)))
    expect(
      load({
        totalPieces: 'x',
        skills: { speed: 99, range: -1, bag: '3', unknown: 2 },
        items: { magnet: 9999, warp: 77, basket: true, unknown: 1 },
      }),
    ).toEqual({
      ...createInitialState(),
      skills: { ...createInitialState().skills, speed: 5 },
      items: { ...createInitialState().items, magnet: 300, warp: 5 },
    })
    expect(load({ skills: {}, carriedPieces: 500, carriedSparkles: 500 })).toMatchObject({ carriedPieces: 30, carriedSparkles: 500 })
    expect(load({ skills: {}, carriedPieces: 5 })).toMatchObject({ carriedPieces: 0, carriedSparkles: 0 })
  })

  it('離れるときは保存時刻だけを書き換える', () => {
    const state = { ...createInitialState(), sparkles: 7, totalSparkles: 7, savedAt: 1000 }
    const storage = storageWith()
    saveGame(state, storage)
    stampSave(5000, storage)
    expect(loadGame(storage)).toEqual({ ...state, savedAt: 5000 })
  })

  it('セーブデータがない、壊れている、使えない環境では、時刻の記録で何も壊さない', () => {
    const [empty, broken] = [storageWith(), storageWith('{broken')]
    stampSave(5000, empty)
    stampSave(5000, broken)
    expect(empty().getItem(SAVE_KEY)).toBeNull()
    expect(broken().getItem(SAVE_KEY)).toBe('{broken')
    expect(() => stampSave(5000, unavailable)).not.toThrow()
  })

  it('範囲外のひかりの手レベルは最大レベルに収める', () => {
    expect(loadGame(storageWith('{"lightHandLevel":99}')).lightHandLevel).toBe(10)
  })

  it('段階が欠けていても累計から復元する', () => {
    expect(loadGame(storageWith('{"totalSparkles":5000}')).stage).toBe(5)
  })

  it('localStorageが使えなくても例外を出さない', () => {
    expect(loadGame(unavailable)).toEqual(createInitialState())
    expect(saveGame(createInitialState(), unavailable)).toBe(false)
  })
})
