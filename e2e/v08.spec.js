import { expect, test } from '@playwright/test'
import { FIELD } from '../src/game/balance.js'
import { PIECE_LOOKS } from '../src/components/pieceLooks.js'
import { carry, placePieces, startFrom, startPaused, walkFor, warp, watchErrors } from './helpers.js'

watchErrors(test)

// 1コマごとの、3Dを描く命令の回数を数える
async function countDraws(page) {
  await page.addInitScript(() => {
    let draws = 0
    for (const name of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) {
      const original = WebGL2RenderingContext.prototype[name]
      WebGL2RenderingContext.prototype[name] = function draw(...args) {
        draws += 1
        return original.apply(this, args)
      }
    }
    // 1コマを描き始めるたびに、画面を1回消す
    const clear = WebGL2RenderingContext.prototype.clear
    WebGL2RenderingContext.prototype.clear = function clearFrame(...args) {
      if (draws > 0) window.drawsPerFrame = draws
      draws = 0
      return clear.apply(this, args)
    }
  })
  return async () => {
    await expect.poll(() => page.evaluate(() => window.drawsPerFrame ?? 0)).toBeGreaterThan(0)
    return page.evaluate(() => window.drawsPerFrame)
  }
}

test.describe('重くならないこと', () => {
  test('かけらや飾りが増えても、1コマに描く回数は少ないまま', async ({ page }) => {
    const readDraws = await countDraws(page)
    await startFrom(page, { version: 2, sparkles: 0, totalSparkles: 0, skills: {} })
    const first = await readDraws()
    // v0.7は、かけら45個だけで90回だった
    expect(first).toBeLessThanOrEqual(FIELD.pieceCount)
    // 最後の段階で、かけらの数も最大、アイテムも全部効いているとき
    await startFrom(page, {
      version: 2, sparkles: 0, totalSparkles: 1_000_000_000, starHelperOwned: true, starHelperOn: true,
      skills: { fieldPieces: 5 }, items: { glow: 60, lantern: 60 },
    })
    expect(await readDraws()).toBeLessThanOrEqual(FIELD.pieceCount)
  })

  test('画面の細かい端末でも、描く細かさは1.5倍までにする', async ({ browser, viewport }) => {
    const context = await browser.newContext({ viewport, deviceScaleFactor: 3 })
    const page = await context.newPage()
    await page.goto('/')
    const canvas = page.locator('.field canvas')
    await expect(canvas).toBeVisible()
    const ratio = () => canvas.evaluate((element) => element.width / element.clientWidth)
    await expect.poll(ratio).toBeLessThanOrEqual(1.5)
    expect(await ratio()).toBeGreaterThan(0.99)
    await context.close()
  })
})

test('拾ったかけらと同じ色のきらめきが出る', async ({ page, hasTouch }) => {
  // 番号が1つめのかけらは手前、2つめは遠くに置く
  await placePieces(page, [[4, 0], [-12, 0]])
  await startPaused(page, { sparkles: 0 })
  await walkFor(page, 'right', 650, hasTouch)
  await expect(carry(page)).toHaveText('1 / 30')
  const burst = page.locator('.burst')
  await expect(burst).toHaveCount(1)
  expect(await burst.evaluate((element) => element.style.getPropertyValue('--color'))).toBe(PIECE_LOOKS[0].color)
  await page.clock.runFor(1000)
  await expect(burst).toHaveCount(0)
})

test('納品すると、ショップに光が流れて、しばらくすると消える', async ({ page }) => {
  const readDraws = await countDraws(page)
  await startPaused(page, { version: 2, sparkles: 0, totalSparkles: 0, carriedPieces: 5, carriedSparkles: 5, skills: {}, items: { warp: 1 } })
  await warp(page)
  await page.clock.runFor(500)
  await expect(carry(page)).toHaveText('0 / 30')
  const during = await readDraws()
  await page.clock.runFor(2000)
  expect(await readDraws()).toBeLessThan(during)
})
