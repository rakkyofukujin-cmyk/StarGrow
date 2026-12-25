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
      totalSparkles: 262,
      stage: 3,
      lightHandLevel: 2,
      totalTaps: 123,
      shootingStars: { small: 4, large: 2, gold: 1 },
      autoCollectOwned: true,
      autoCollectOn: false,
      starHelperOwned: true,
      starHelperOn: false,
      autoBuyOn: true,
      autoBuyTargets: { lightHand: true, autoCollect: false, starHelper: true },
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
      stage: 5,
      lightHandLevel: 0,
      totalTaps: 0,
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

  it('v0.1のセーブデータを引き継ぎ、新しい項目は初期値になる', () => {
    const v01 = { sparkles: 12, totalSparkles: 262, stage: 3, lightHandLevel: 2 }
    const raw = JSON.stringify({ version: 1, ...v01 })
    expect(loadGame(storageWith(raw))).toEqual({ ...createInitialState(), ...v01 })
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
      autoBuyTargets: { lightHand: false, autoCollect: false, starHelper: true },
      offlineSparkles: 28_800,
    })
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
    expect(loadGame(storageWith('{"lightHandLevel":10}')).lightHandLevel).toBe(3)
  })

  it('段階が欠けていても累計から復元する', () => {
    expect(loadGame(storageWith('{"totalSparkles":800}')).stage).toBe(4)
  })

  it('localStorageが使えなくても例外を出さない', () => {
    expect(loadGame(unavailable)).toEqual(createInitialState())
    expect(saveGame(createInitialState(), unavailable)).toBe(false)
  })
})
