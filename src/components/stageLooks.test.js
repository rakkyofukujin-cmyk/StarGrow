import { expect, it } from 'vitest'
import { STAGES } from '../game/balance.js'
import { DUST_MAX, STAGE_LOOKS } from './stageLooks.js'

it('すべての段階に見た目があり、段階が上がるほど大きく明るくなる', () => {
  expect(STAGE_LOOKS).toHaveLength(STAGES.length)
  for (let i = 1; i < STAGE_LOOKS.length; i += 1) {
    expect(STAGE_LOOKS[i].size).toBeGreaterThan(STAGE_LOOKS[i - 1].size)
    expect(STAGE_LOOKS[i].glow).toBeGreaterThan(STAGE_LOOKS[i - 1].glow)
    expect(STAGE_LOOKS[i].rings ?? 0).toBeGreaterThanOrEqual(STAGE_LOOKS[i - 1].rings ?? 0)
  }
  expect(STAGE_LOOKS.at(-1).dust).toBe(DUST_MAX)
})
