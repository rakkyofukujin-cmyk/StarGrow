import { describe, expect, it } from 'vitest'
import { createInitialState } from './game.js'
import { SAVE_KEY, loadGame, saveGame } from './storage.js'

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
    const state = { sparkles: 12, totalSparkles: 262, stage: 3, lightHandLevel: 2 }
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
    })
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
