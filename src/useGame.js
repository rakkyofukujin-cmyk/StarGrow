import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { accrueOffline } from './game/game.js'
import { SAVE_KEY, loadGame, saveGame, stampSave } from './game/storage.js'

export function useGame() {
  const [game, setGame] = useState(loadGame)
  const [saveFailed, setSaveFailed] = useState(false)
  // 続けて集めて再描画が間に合わなくても、常に最新の状態から計算する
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
    const now = Date.now()
    const before = latest.current
    // 裏のタブでは自動化のタイマーが間引かれるので、空いた時間をおやすみ進行として貯める
    let after = change(document.hidden ? accrueOffline(before, now) : before)
    if (after !== before) {
      after = { ...after, savedAt: now }
      latest.current = after
      setGame(after)
      setSaveFailed(!saveGame(after))
    }
    return { before, after }
  }

  // 開いたとき、戻ってきたときに、離れていた時間ぶんを貯める
  const handleReturn = useEffectEvent(() => {
    // 裏で止まっている間に、別のタブで進んでいればそちらから続ける
    const stored = loadGame()
    if (stored.savedAt > latest.current.savedAt) {
      latest.current = stored
      setGame(stored)
    }
    update((state) => accrueOffline(state, Date.now()))
  })

  // 離れた時刻を記録する。閉じるときも、表示中のタブならここを通る
  const handleLeave = useEffectEvent(() => {
    const now = Date.now()
    stampSave(now)
    latest.current = { ...latest.current, savedAt: now }
  })

  useEffect(() => {
    const handleVisibility = () => (document.hidden ? handleLeave() : handleReturn())
    handleReturn()
    document.addEventListener('visibilitychange', handleVisibility)
    return () => document.removeEventListener('visibilitychange', handleVisibility)
  }, [])

  // 再描画を待たずに、いまの状態を読む
  const read = () => latest.current

  return { game, saveFailed, read, update }
}
