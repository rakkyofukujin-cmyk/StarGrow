import { activeEffects, carryCapacity, carryRoom } from '../game/game.js'

// 袋の中身、ショップの方向、効いているアイテム。矢印と距離は、毎コマ変わるので Field が直接書き換える
export default function CarryStatus({ game, arrowRef, distanceRef }) {
  const full = carryRoom(game) === 0
  return (
    <div className={full ? 'carry full' : 'carry'}>
      <p>
        袋{' '}
        <strong data-testid="carry">
          {game.carriedPieces} / {carryCapacity(game)}
        </strong>
      </p>
      {game.carriedPieces > 0 && (
        <p data-testid="carry-value">納品すると +{game.carriedSparkles.toLocaleString('ja-JP')}</p>
      )}
      <p className="carry-note" role="status" data-testid="carry-note">
        {full && 'いっぱい！ ショップで納品しよう'}
      </p>
      <p className="shop-direction" aria-hidden="true">
        <i ref={arrowRef}>↑</i> ショップ <span ref={distanceRef} />
      </p>
      {activeEffects(game).map(({ id, name }) => (
        <p key={id} className="effect-time" data-testid={`effect-${id}`}>
          {name} {game.items[id]}秒
        </p>
      ))}
      {game.items.basket > 0 && <p className="effect-time">大きなカゴ</p>}
    </div>
  )
}
