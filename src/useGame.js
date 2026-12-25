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

  // 別のタブのほうが新しく保存していれば、その内容。そうでなければ、このタブの内容
  function newestGame() {
    const stored = loadGame()
    return stored.savedAt > latest.current.savedAt ? stored : latest.current
  }

  // 状態を進めてすぐ保存し、変更前と変更後を返す
  function update(change) {
    const now = Date.now()
    // 裏のタブでは自動化のタイマーが間引かれるので、空いた時間をおやすみ進行として貯める
    const advance = (state) => change(document.hidden ? accrueOffline(state, now) : state)
    let before = latest.current
    let after = advance(before)
    if (after !== before) {
      // 別のタブで進んだことの知らせ（storage）は、画面が忙しいと遅れて届く。
      // その前に古い内容で上書きしないよう、保存する直前にも確かめる
      const newest = newestGame()
      if (newest !== before) {
        before = newest
        after = advance(before)
      }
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
    const newest = newestGame()
    if (newest !== latest.current) {
      latest.current = newest
      setGame(newest)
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
