import { expect, test } from '@playwright/test'
import {
  ONE_PIECE,
  expectNoOverflow,
  field,
  panel,
  placePieces,
  readNumber,
  readSave,
  sparkles,
  startFrom,
  startWalking,
  walkFor,
  watchErrors,
} from './helpers.js'

const shopButton = (page) => page.getByRole('button', { name: 'ショップ' })
const shop = (page) => page.getByRole('dialog', { name: 'ショップ' })
const buy = (page, name) => shop(page).getByRole('listitem', { name }).getByRole('button')
// ブラウザが閉じたことをアプリに伝えるのは、押した直後ではなく次の処理のとき。その前にキーを押すと
// まだショップを開いている扱いで無視されるので、画面から消えるまで待つ
async function close(page) {
  await page.getByRole('button', { name: 'とじる' }).click()
  await expect(shop(page)).toHaveCount(0)
}

// 時計を止めて始め、歩く時間をテストだけで決める
async function startPaused(page, save) {
  await page.clock.install()
  await startFrom(page, save)
  await page.clock.pauseAt(Date.now() + 60_000)
}

test.describe('移動', () => {
  watchErrors(test)

  test('4方向に歩いて、そこにあるかけらを拾える', async ({ page, hasTouch }) => {
    const places = { right: [5, 0], left: [-5, 0], up: [0, -5], down: [0, 5] }
    for (const [direction, place] of Object.entries(places)) {
      await test.step(direction, async () => {
        const single = await page.context().newPage()
        await placePieces(single, [place])
        await startPaused(single, { sparkles: 0 })
        await walkFor(single, direction, 1100, hasTouch)
        await expect(sparkles(single)).toHaveText('1')
        await single.close()
      })
    }
  })

  test('PCでは、クリックした場所まで歩いて止まる', async ({ page, hasTouch }) => {
    test.skip(hasTouch, 'マウス操作の確認')
    await placePieces(page, [[4, 0]])
    await page.goto('/')
    await expect(page.locator('.field canvas')).toBeVisible()
    const box = await field(page).boundingBox()
    await page.mouse.click(box.x + box.width * 0.9, box.y + box.height * 0.72)
    await expect(sparkles(page)).toHaveText('1')
  })

  test('PCでは、フィールドを選ぶと矢印キーでも歩ける', async ({ page, hasTouch }) => {
    test.skip(hasTouch, 'キーボード操作の確認')
    await placePieces(page, ONE_PIECE)
    await page.goto('/')
    await field(page).focus()
    await page.keyboard.down('ArrowRight')
    await expect(sparkles(page)).toHaveText('1')
    await page.keyboard.up('ArrowRight')
  })

  test('スマホでは、ドラッグ中だけスティックが出て、ページはスクロールしない', async ({ page, hasTouch }) => {
    test.skip(!hasTouch, 'タッチ操作の確認')
    await page.goto('/')
    const stop = await startWalking(page, 'up', hasTouch)
    await expect(page.getByTestId('stick')).toBeVisible()
    await stop()
    await expect(page.getByTestId('stick')).toHaveCount(0)
    expect(await page.evaluate(() => window.scrollY)).toBe(0)
  })

  test('ショップを開くと、歩いている途中でもその場で止まる', async ({ page, hasTouch }) => {
    test.skip(hasTouch, 'キーを押したまま開けるPCでの確認')
    await placePieces(page, [[8, 0]])
    await startPaused(page, { sparkles: 0 })
    await page.keyboard.down('d')
    await page.clock.runFor(500)
    await shopButton(page).click()
    await page.clock.runFor(3000)
    await expect(sparkles(page)).toHaveText('0')
    await page.keyboard.up('d')
    await close(page)
    await walkFor(page, 'right', 1500, hasTouch)
    await expect(sparkles(page)).toHaveText('1')
  })
})

test.describe('ショップ', () => {
  watchErrors(test)

  test('値段が段階的に上がり、足りないと買えず、最大レベルで止まり、再読み込みでも残る', async ({ page }) => {
    await startFrom(page, { sparkles: 8250, totalSparkles: 8250, stage: 5 })
    await shopButton(page).click()
    await expect(page.getByTestId('shop-sparkles')).toHaveText('8,250')
    let left = 8250
    for (const [i, cost] of [100, 300, 800, 2000, 5000].entries()) {
      await expect(buy(page, 'すばやい足')).toHaveText(`${cost.toLocaleString('ja-JP')} かけらで買う`)
      await buy(page, 'すばやい足').click()
      left -= cost
      await expect(page.getByTestId('shop-level-speed')).toHaveText(`Lv ${i + 1} / 5`)
      await expect(page.getByTestId('shop-sparkles')).toHaveText(left.toLocaleString('ja-JP'))
    }
    await expect(buy(page, 'すばやい足')).toHaveText('最大レベル')
    await expect(buy(page, 'すばやい足')).toBeDisabled()
    // 残り50では、いちばん安い商品にも足りない
    await expect(buy(page, 'ひろい手')).toBeDisabled()
    await expect(buy(page, 'かがやく袋')).toBeDisabled()
    await close(page)
    await expect(sparkles(page)).toHaveText('50')
    await expect(page.getByTestId('stage-level')).toHaveText('段階 5 / 5')

    await page.reload()
    await shopButton(page).click()
    await expect(page.getByTestId('shop-level-speed')).toHaveText('Lv 5 / 5')
    await page.keyboard.press('Escape')
    await expect(shop(page)).toHaveCount(0)
  })

  for (const { name, places, before, after } of [
    // 速さ5で2秒歩くと、拾える範囲1.2を足して、およそ11.2先まで届く。+50%なら16.2先まで
    { name: 'すばやい足', places: [[5, 0], [9, 0], [13, 0], [15, 0]], before: 2, after: 4 },
    // 通り道から2離れたかけらは、範囲1.2では拾えず、2.4なら拾える
    { name: 'ひろい手', places: [[5, 0], [5, 2], [7, -2]], before: 1, after: 3 },
    { name: 'かがやく袋', places: [[5, 0]], before: 1, after: 6 },
  ]) {
    test(`${name}を買うと、同じ道を同じ時間歩いても多く集まる`, async ({ page, hasTouch }) => {
      await placePieces(page, places)
      await startPaused(page, { sparkles: 20_000, totalSparkles: 20_000, stage: 5 })
      await walkFor(page, 'right', 2000, hasTouch)
      await expect(sparkles(page)).toHaveText((20_000 + before).toLocaleString('ja-JP'))

      await shopButton(page).click()
      for (let i = 0; i < 5; i += 1) await buy(page, name).click()
      await expect(buy(page, name)).toBeDisabled()
      await close(page)
      const left = await readNumber(sparkles(page))
      await page.reload()
      await walkFor(page, 'right', 2000, hasTouch)
      await expect(sparkles(page)).toHaveText((left + after).toLocaleString('ja-JP'))
    })
  }

  test('買ったあとは自動購入の対象にも選べる', async ({ page }) => {
    await startPaused(page, { sparkles: 500, totalSparkles: 500, stage: 3 })
    await expect(page.getByRole('switch', { name: '自動購入' })).toHaveCount(0)
    await shopButton(page).click()
    await buy(page, 'すばやい足').click()
    await close(page)
    await page.getByRole('switch', { name: '自動購入' }).click()
    await page.getByRole('checkbox', { name: 'すばやい足' }).check()
    await page.clock.runFor(3000)
    await expect(sparkles(page)).toHaveText('100')
    expect((await readSave(page)).shop).toEqual({ speed: 2, range: 0, bag: 0 })
  })

  test('ショップが画面に収まり、横にはみ出さない', async ({ page }, testInfo) => {
    await startFrom(page, { sparkles: 9999991, totalSparkles: 9999991, stage: 5, shop: { speed: 4, bag: 5 } })
    await shopButton(page).click()
    await expectNoOverflow(page, '.shop, .shop *')
    await expect(page.getByRole('button', { name: 'とじる' })).toBeInViewport({ ratio: 1 })
    await page.screenshot({ path: testInfo.outputPath('shop.png') })
  })
})

test.describe('セーブデータの引き継ぎ', () => {
  watchErrors(test)

  test('v0.3のセーブデータを開くと、きらめきが1:1でほしのかけらになり、続きから遊べる', async ({ page, hasTouch }) => {
    await placePieces(page, ONE_PIECE)
    await startFrom(page, {
      version: 1,
      sparkles: 1234,
      totalSparkles: 2345,
      stage: 4,
      lightHandLevel: 2,
      totalTaps: 150,
      shootingStars: { small: 3, large: 1, gold: 0 },
      autoCollectOwned: true,
      autoCollectOn: false,
      starHelperOwned: false,
      starHelperOn: false,
      autoBuyOn: false,
      autoBuyTargets: { lightHand: true, autoCollect: false, starHelper: false },
      offlineSparkles: 0,
      savedAt: Date.now(),
    })
    await expect(sparkles(page)).toHaveText('1,234')
    await expect(page.getByTestId('stage-level')).toHaveText('段階 4 / 5')
    await expect(page.getByTestId('stage-remaining')).toContainText('あと 655 かけら')
    await expect(page.getByTestId('light-hand-level')).toHaveText('Lv 2')
    await expect(page.getByTestId('total-pieces')).toHaveText('累計 150 個')
    await expect(page.getByTestId('auto-collect-status')).toHaveText('お休み中')
    await expect(page.getByRole('checkbox', { name: 'ひかりの手' })).toBeChecked()

    const stop = await startWalking(page, 'right', hasTouch)
    await expect(sparkles(page)).toHaveText('1,238')
    await stop()
    expect(await readSave(page)).toMatchObject({
      sparkles: 1238,
      totalSparkles: 2349,
      totalPieces: 151,
      shootingStars: { small: 3, large: 1, gold: 0 },
      shop: { speed: 0, range: 0, bag: 0 },
    })
  })

  test('v0.1のセーブデータでも開ける', async ({ page }) => {
    await startFrom(page, { version: 1, sparkles: 12, totalSparkles: 262, stage: 3, lightHandLevel: 2 })
    await expect(sparkles(page)).toHaveText('12')
    await expect(page.getByTestId('stage-level')).toHaveText('段階 3 / 5')
    await expect(page.getByTestId('light-hand-level')).toHaveText('Lv 2')
  })
})

test('3Dを表示できない環境では知らせて、ほかの機能は使える', async ({ page }) => {
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function getContext(type, ...rest) {
      return type.startsWith('webgl') ? null : original.call(this, type, ...rest)
    }
  })
  await startFrom(page, { sparkles: 500, totalSparkles: 500, stage: 3 })
  await expect(page.getByRole('alert')).toContainText('3Dの画面を表示できませんでした')
  await panel(page, 'ちいさな流れ星').getByRole('button').click()
  await expect.poll(() => readNumber(sparkles(page))).toBeGreaterThan(0)
  expect(errors).toEqual([])
})
