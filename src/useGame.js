import { useEffect, useRef, useState } from 'react'
import { SAVE_KEY, loadGame, saveGame } from './game/storage.js'

export function useGame() {
  const [game, setGame] = useState(loadGame)
  const [saveFailed, setSaveFailed] = useState(false)
  // 連打で再描画が間に合わなくても、常に最新の状態から計算する
  const latest = useRef(game)

  // 別のタブで進んだ内容を取り込む。自動収集が古い内容で上書きしてしまうのを防ぐ
  useEffect(() => {
    function handleStorage(event) {
      if (event.key !== SAVE_KEY) return
      latest.current = loadGame()
      setGame(latest.current)
    }
    window.addEventListener('storage', handleStorage)
    return () => window.removeEventListener('storage', handleStorage)
  }, [])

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
