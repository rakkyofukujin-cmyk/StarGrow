import { useRef, useState } from 'react'
import { loadGame, saveGame } from './game/storage.js'

export function useGame() {
  const [game, setGame] = useState(loadGame)
  const [saveFailed, setSaveFailed] = useState(false)
  // 連打で再描画が間に合わなくても、常に最新の状態から計算する
  const latest = useRef(game)

  // 状態を進めてすぐ保存し、変更前と変更後を返す
  function update(change) {
    const before = latest.current
    const after = change(before)
    if (after !== before) {
      latest.current = after
      setGame(after)
      setSaveFailed(!saveGame(after))
    }
    return { before, after }
  }

  return { game, saveFailed, update }
}
