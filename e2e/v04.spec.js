import { expect, test } from '@playwright/test'
import {
  ONE_PIECE,
  buyButton,
  carry,
  closeDialog,
  collectAndDeliver,
  expectNoOverflow,
  field,
  openSkills,
  panel,
  placePieces,
  readNumber,
  readSave,
  skills,
  sparkles,
  startFrom,
  startPaused,
  startWalking,
  walkFor,
  watchErrors,
  writeSave,
} from './helpers.js'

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
        await expect(carry(single)).toHaveText('1 / 30')
        await single.close()
      })
    }
  })

  test('PCでは、フィールドを選ぶと矢印キーの左右で向きを変え、上で前へ歩ける', async ({ page, hasTouch }) => {
    test.skip(hasTouch, 'キーボード操作の確認')
    await placePieces(page, ONE_PIECE)
    await page.clock.install()
    await page.goto('/')
    await field(page).focus()
    await page.clock.pauseAt(Date.now() + 60_000)
    // 1秒に2ラジアン回るので、右を向くまで0.785秒
    await page.keyboard.down('ArrowRight')
    await page.clock.runFor(785)
    await page.keyboard.up('ArrowRight')
    await page.keyboard.down('ArrowUp')
    await page.clock.runFor(900)
    await page.keyboard.up('ArrowUp')
    await expect(carry(page)).toHaveText('1 / 30')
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

  test('スキルを開くと、歩いている途中でもその場で止まる', async ({ page, hasTouch }) => {
    test.skip(hasTouch, 'キーを押したまま開けるPCでの確認')
    await placePieces(page, [[8, 0]])
    await startPaused(page, { sparkles: 0 })
    await page.keyboard.down('d')
    await page.clock.runFor(500)
    await openSkills(page)
    await page.clock.runFor(3000)
    await expect(carry(page)).toHaveText('0 / 30')
    await page.keyboard.up('d')
    await closeDialog(page)
    await walkFor(page, 'right', 1500, hasTouch)
    await expect(carry(page)).toHaveText('1 / 30')
  })
})

test.describe('スキル', () => {
  watchErrors(test)

  test('値段が段階的に上がり、足りないと買えず、最大レベルで止まり、再読み込みでも残る', async ({ page }) => {
    await startFrom(page, { sparkles: 649_150, totalSparkles: 649_150, stage: 10 })
    await openSkills(page)
    await expect(page.getByTestId('skills-sparkles')).toHaveText('649,150')
    let left = 649_150
    for (const [i, cost] of [
      100, 4_000, 25_000, 120_000, 500_000,
    ].entries()) {
      await expect(buyButton(page, 'すばやい足')).toHaveText(`${cost.toLocaleString('ja-JP')} かけらで強化する`)
      await buyButton(page, 'すばやい足').click()
      left -= cost
      await expect(page.getByTestId('skill-level-speed')).toHaveText(`Lv ${i + 1} / 5`)
      await expect(page.getByTestId('skills-sparkles')).toHaveText(left.toLocaleString('ja-JP'))
    }
    await expect(buyButton(page, 'すばやい足')).toHaveText('最大レベル')
    await expect(buyButton(page, 'すばやい足')).toBeDisabled()
    // 残り50では、いちばん安いスキルにも足りない
    await expect(buyButton(page, 'ひろい手')).toBeDisabled()
    await expect(buyButton(page, 'かがやく袋')).toBeDisabled()
    await closeDialog(page)
    await expect(sparkles(page)).toHaveText('50')
    await expect(page.getByTestId('stage-level')).toHaveText('段階 10 / 20')

    await page.reload()
    await openSkills(page)
    await expect(page.getByTestId('skill-level-speed')).toHaveText('Lv 5 / 5')
    await page.keyboard.press('Escape')
    await expect(skills(page)).toHaveCount(0)
  })

  for (const { name, places, before, after } of [
    // 速さ5で2秒歩くと、拾える範囲1.2を足して、およそ11.2先まで届く。+50%なら16.2先まで
    { name: 'すばやい足', places: [[5, 0], [9, 0], [13, 0], [15, 0]], before: 2, after: 4 },
    // 通り道から2離れたかけらは、範囲1.2では拾えず、3なら拾える
    { name: 'ひろい手', places: [[5, 0], [5, 2], [7, -2]], before: 1, after: 3 },
    { name: 'かがやく袋', places: [[5, 0]], before: 1, after: 6 },
  ]) {
    test(`${name}を買うと、同じ道を同じ時間歩いても多く集まる`, async ({ page, hasTouch }) => {
      await placePieces(page, places)
      await startPaused(page, { sparkles: 1_000_000_000, totalSparkles: 1_000_000_000, stage: 20 })
      await walkFor(page, 'right', 2000, hasTouch)
      await expect(page.getByTestId('carry-value')).toHaveText(`納品すると +${before}`)

      await openSkills(page)
      for (let i = 0; i < 5; i += 1) await buyButton(page, name).click()
      await expect(buyButton(page, name)).toBeDisabled()
      await closeDialog(page)
      // 袋を空にして、同じ場所から始める
      await writeSave(page, { ...(await readSave(page)), carriedPieces: 0, carriedSparkles: 0 })
      await page.reload()
      await walkFor(page, 'right', 2000, hasTouch)
      await expect(page.getByTestId('carry-value')).toHaveText(`納品すると +${after}`)
    })
  }

  test('買ったあとは自動購入の対象にも選べる', async ({ page }) => {
    await startPaused(page, { sparkles: 4200, totalSparkles: 4200, stage: 5 })
    await expect(page.getByRole('switch', { name: '自動購入' })).toHaveCount(0)
    await openSkills(page)
    await buyButton(page, 'すばやい足').click()
    await closeDialog(page)
    await page.getByRole('switch', { name: '自動購入' }).click()
    await page.getByRole('checkbox', { name: 'すばやい足' }).check()
    await page.clock.runFor(3000)
    await expect(sparkles(page)).toHaveText('100')
    expect((await readSave(page)).skills).toMatchObject({ speed: 2, range: 0, bag: 0 })
  })

  test('スキルが画面に収まり、横にはみ出さない', async ({ page }, testInfo) => {
    await startFrom(page, { sparkles: 1_234_567_890, totalSparkles: 1_234_567_890, stage: 20, lightHandLevel: 10, skills: { speed: 4, bag: 5, offlineBoost: 4 } })
    await openSkills(page)
    await expectNoOverflow(page, '.shop, .shop *')
    await expect(page.getByRole('button', { name: 'とじる' })).toBeInViewport({ ratio: 1 })
    await page.screenshot({ path: testInfo.outputPath('skills.png') })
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
    await expect(page.getByTestId('stage-level')).toHaveText('段階 5 / 20')
    await expect(page.getByTestId('stage-remaining')).toContainText('あと 3,655 かけら')
    await expect(page.getByTestId('light-hand-level')).toHaveText('Lv 2')
    await expect(page.getByTestId('total-pieces')).toHaveText('累計 150 個')
    await expect(page.getByTestId('auto-collect-status')).toHaveText('お休み中')
    await expect(page.getByRole('checkbox', { name: 'ひかりの手' })).toBeChecked()

    await collectAndDeliver(page, hasTouch)
    await expect(sparkles(page)).toHaveText('1,238')
    expect(await readSave(page)).toMatchObject({
      sparkles: 1238,
      totalSparkles: 2349,
      totalPieces: 151,
      shootingStars: { small: 3, large: 1, gold: 0 },
      version: 2,
      skills: { speed: 0, carry: 0, range: 0, bag: 0 },
    })
  })

  test('v0.1のセーブデータでも開ける', async ({ page }) => {
    await startFrom(page, { version: 1, sparkles: 12, totalSparkles: 262, stage: 3, lightHandLevel: 2 })
    await expect(sparkles(page)).toHaveText('12')
    await expect(page.getByTestId('stage-level')).toHaveText('段階 3 / 20')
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
