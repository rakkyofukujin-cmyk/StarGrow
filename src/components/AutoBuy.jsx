import { SHOP_ITEMS } from '../game/balance.js'
import { autoBuyUnlocked, nextUpgradeCost, upgradeLocked } from '../game/game.js'

const TARGETS = [
  { id: 'lightHand', name: 'ひかりの手' },
  { id: 'autoCollect', name: 'ちいさな流れ星' },
  { id: 'starHelper', name: '星の手伝い' },
  ...SHOP_ITEMS,
]

function statusText(game) {
  if (!autoBuyUnlocked(game)) return '強化をどれかひとつ買うと使えます'
  if (!game.autoBuyOn) return 'お休み中'
  const selected = TARGETS.filter(({ id }) => game.autoBuyTargets[id])
  if (selected.length === 0) return '買う強化を選んでください'
  const left = selected.filter(({ id }) => nextUpgradeCost(game, id) !== null)
  if (left.length === 0) return '選んだ強化はすべて買いました'
  if (left.every(({ id }) => upgradeLocked(game, id))) return '選んだ強化は、もとの仕組みを解放すると買えます'
  return 'ほしのかけらが貯まると、選んだ強化を買います'
}

function costText(game, id) {
  const cost = nextUpgradeCost(game, id)
  if (cost === null) return '購入ずみ'
  return upgradeLocked(game, id) ? '解放待ち' : `次は ${cost.toLocaleString('ja-JP')}`
}

export default function AutoBuy({ game, onToggle, onToggleTarget }) {
  const unlocked = autoBuyUnlocked(game)
  const on = game.autoBuyOn
  return (
    <section className="panel" aria-label="自動購入">
      <div className="panel-title">
        <h2>自動購入</h2>
        {unlocked && (
          <button type="button" className="switch" role="switch" aria-label="自動購入" aria-checked={on} onClick={onToggle}>
            {on ? 'オン' : 'オフ'}
          </button>
        )}
      </div>
      <p data-testid="auto-buy-status">{statusText(game)}</p>
      {unlocked && (
        <fieldset className="targets">
          <legend>自動で買う強化</legend>
          {TARGETS.map(({ id, name }) => (
            <label key={id}>
              <input type="checkbox" checked={game.autoBuyTargets[id]} onChange={() => onToggleTarget(id)} />
              {name}
              <span>{costText(game, id)}</span>
            </label>
          ))}
        </fieldset>
      )}
    </section>
  )
}
