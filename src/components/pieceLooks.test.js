import { expect, it } from 'vitest'
import { FIELD } from '../game/balance.js'
import { PIECE_LOOKS, pieceLook } from './pieceLooks.js'

it('かけらは色の種類ごとに光り方が違い、どの番号のかけらにも見た目がある', () => {
  expect(new Set(PIECE_LOOKS.map(({ color }) => color)).size).toBe(PIECE_LOOKS.length)
  expect(new Set(PIECE_LOOKS.map((look) => JSON.stringify({ ...look, color: null }))).size).toBe(PIECE_LOOKS.length)
  const used = new Set(Array.from({ length: FIELD.pieceCount }, (_, id) => pieceLook(id)))
  expect(used.size).toBe(PIECE_LOOKS.length)
  expect(pieceLook(PIECE_LOOKS.length)).toBe(PIECE_LOOKS[0])
})
