import { useEffect, useRef } from 'react'
import { SKILLS } from '../game/balance.js'
import {
  blessingInterval,
  canBuySkill,
  carryCapacity,
  fieldPieceCount,
  nextSkillCost,
  offlineMaxMs,
  offlinePerSecond,
  skillBonus,
} from '../game/game.js'

const HOUR_MS = 3_600_000

// 効果の表示。スキルのレベルを入れた状態から、いまの効果を文字にする
const percent = (state, id) => `+${Math.round(skillBonus(state, id) * 100)}%`
const times = (state, id) => `${1 + skillBonus(state, id)}倍`
const starCall = (state) =>
  `${times(state, 'starCall')}（待ち時間 -${Math.round(skillBonus(state, 'starCall', 'rates') * 100)}%）`
const offline = (state) => {
  const perHour = Math.round(offlinePerSecond(state) * 3600)
  return `${perHour.toLocaleString('ja-JP')}個（最大${offlineMaxMs(state) / HOUR_MS}時間）`
}

const EFFECTS = {
  speed: { label: '歩く速さ', format: percent },
  carry: { label: '持てる数', format: (state) => `${carryCapacity(state)}個` },
  fieldPieces: { label: 'フィールドのかけら', format: (state) => `${fieldPieceCount(state)}個` },
  range: { label: '拾える範囲', format: percent },
  bag: { label: 'かけら1個あたり', format: times },
  starCall: { label: '流れ星のボーナス', format: starCall },
  compass: { label: '星座の加護まで', format: (state) => `${blessingInterval(state)}個` },
  offlineBoost: { label: 'おやすみ中 1時間に', format: offline },
}

export default function Skills({ game, onBuy, onClose }) {
  const dialog = useRef(null)
  useEffect(() => dialog.current.showModal(), [])

  return (
    <dialog ref={dialog} className="book shop" aria-labelledby="skills-title" onClose={onClose}>
      <header>
        <h2 id="skills-title">スキル</h2>
        <span>
          使えるかけら <strong data-testid="skills-sparkles">{game.sparkles.toLocaleString('ja-JP')}</strong>
        </span>
      </header>
      <ul>
        {SKILLS.map(({ id, name, costs }) => {
          const level = game.skills[id]
          const cost = nextSkillCost(game, id)
          const { label, format } = EFFECTS[id]
          const next = { ...game, skills: { ...game.skills, [id]: level + 1 } }
          return (
            <li key={id} aria-label={name}>
              <div className="panel-title">
                <h3>{name}</h3>
                <span data-testid={`skill-level-${id}`}>
                  Lv {level} / {costs.length}
                </span>
              </div>
              <p data-testid={`skill-effect-${id}`}>
                {label} {format(game, id)}
                {cost !== null && ` → 次は ${format(next, id)}`}
              </p>
              <button
                type="button"
                className="buy-button"
                aria-label={cost === null ? `${name}は最大レベル` : `${name}を${cost.toLocaleString('ja-JP')}かけらで強化する`}
                disabled={!canBuySkill(game, id)}
                onClick={() => onBuy(id)}
              >
                {cost === null ? '最大レベル' : `${cost.toLocaleString('ja-JP')} かけらで強化する`}
              </button>
            </li>
          )
        })}
      </ul>
      <button type="button" className="close-button" onClick={() => dialog.current.close()}>
        とじる
      </button>
    </dialog>
  )
}
