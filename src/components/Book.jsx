import { useEffect, useRef } from 'react'
import { SHOOTING_STARS } from '../game/balance.js'
import ShootingStarIcon from './ShootingStarIcon.jsx'

export default function Book({ shootingStars, onClose }) {
  const dialog = useRef(null)
  useEffect(() => dialog.current.showModal(), [])

  const found = SHOOTING_STARS.filter(({ id }) => shootingStars[id] > 0).length
  return (
    <dialog ref={dialog} className="book" aria-labelledby="book-title" onClose={onClose}>
      <header>
        <h2 id="book-title">流れ星の図鑑</h2>
        <span data-testid="book-found">
          {found} / {SHOOTING_STARS.length} 種類
        </span>
      </header>
      <ul>
        {SHOOTING_STARS.map(({ id, name }) => {
          const count = shootingStars[id]
          return (
            <li key={id} className={count > 0 ? 'found' : 'unknown'} data-testid={`book-${id}`}>
              <div className="book-picture">
                {count > 0 ? <ShootingStarIcon id={id} /> : <span aria-hidden="true">？</span>}
              </div>
              <strong>{count > 0 ? name : '？？？'}</strong>
              <span>{count > 0 ? `${count.toLocaleString('ja-JP')} 回` : 'まだ出会っていません'}</span>
            </li>
          )
        })}
      </ul>
      <button type="button" className="buy-button" onClick={() => dialog.current.close()}>
        とじる
      </button>
    </dialog>
  )
}
