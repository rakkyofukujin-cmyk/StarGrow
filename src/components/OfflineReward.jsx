import { useEffect, useRef } from 'react'
import { OFFLINE } from '../game/balance.js'

// 損をしないよう、ボタンでもEscキーでも、閉じれば必ず受け取れる
export default function OfflineReward({ sparkles, onClaim }) {
  const dialog = useRef(null)
  useEffect(() => dialog.current.showModal(), [])

  return (
    <dialog ref={dialog} className="book offline" aria-labelledby="offline-title" onClose={onClaim}>
      <h2 id="offline-title">おかえりなさい</h2>
      <p data-testid="offline-message">
        おやすみ中に ほしのかけらが
        <strong>{sparkles.toLocaleString('ja-JP')}個</strong>
        貯まりました
      </p>
      <p className="note">最大 {OFFLINE.maxMs / 3_600_000} 時間ぶんまで貯まります</p>
      <button type="button" className="buy-button" onClick={() => dialog.current.close()}>
        受け取る
      </button>
    </dialog>
  )
}
