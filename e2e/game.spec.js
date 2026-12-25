import { expect, test } from '@playwright/test'
import {
  ONE_PIECE,
  SAVE_KEY,
  collectOne,
  expectNoOverflow,
  field,
  lightHandButton as buyButton,
  placePieces,
  readNumber,
  sparkles,
  startFrom,
  startWalking,
  watchErrors,
} from './helpers.js'

watchErrors(test)

test('初期状態から始まり、歩いて拾うと貯まって演出が出る', async ({ page, hasTouch }) => {
  await placePieces(page, ONE_PIECE)
  await page.goto('/')
  await expect(sparkles(page)).toHaveText('0')
  await expect(page.getByTestId('stage-name')).toHaveText('星のたね')
  await expect(page.getByTestId('stage-remaining')).toContainText('あと 50 かけら')
  await expect(buyButton(page)).toBeDisabled()
  await expect(page.locator('.field canvas')).toBeVisible()
  await expect(page.locator('.field-hint')).toContainText(hasTouch ? 'ドラッグ' : 'WASD')

  await collectOne(page, hasTouch)
  await expect(page.getByTestId('gain-pop')).toHaveText('+1')
  await expect(page.locator('.particle').first()).toBeAttached()
  await expect(sparkles(page)).toHaveText('1')
  await expect(page.getByTestId('stage-remaining')).toContainText('あと 49 かけら')
  await expect(page.locator('.field-hint')).toHaveCount(0)
  await expect(page.getByTestId('gain-pop')).toHaveCount(0)
})

test('最初から遊んで、段階が上がり、ひかりの手を買い、再読み込みで復元される', async ({ page, hasTouch }) => {
  // 右へ一列に並んだかけらを拾い、残りがある左へ折り返す
  await placePieces(page, Array.from({ length: 30 }, (_, i) => [4 + i * 0.35, 0]))
  await page.goto('/')
  let stop = await startWalking(page, 'right', hasTouch)
  await expect.poll(() => readNumber(sparkles(page))).toBeGreaterThanOrEqual(30)
  await stop()
  expect(await readNumber(sparkles(page))).toBeLessThan(50)
  await expect(page.getByTestId('stage-level')).toHaveText('段階 1 / 20')
  await expect(page.getByTestId('celebration')).toHaveCount(0)

  stop = await startWalking(page, 'left', hasTouch)
  await expect(page.getByTestId('celebration')).toContainText('星の芽', { timeout: 15_000 })
  await stop()
  await expect(page.getByTestId('stage-level')).toHaveText('段階 2 / 20')
  await expect(field(page)).toHaveAttribute('data-stage', '2')
  await expect(page.getByTestId('celebration')).toHaveCount(0)

  const before = await readNumber(sparkles(page))
  await buyButton(page).click()
  await expect(page.getByTestId('light-hand-level')).toHaveText('Lv 1')
  await expect(sparkles(page)).toHaveText(String(before - 50))
  await expect(page.getByTestId('stage-level')).toHaveText('段階 2 / 20')

  await page.reload()
  await expect(sparkles(page)).toHaveText(String(before - 50))
  await expect(page.getByTestId('stage-level')).toHaveText('段階 2 / 20')
  await expect(page.getByTestId('stage-remaining')).toContainText(`あと ${200 - before} かけら`)
  await expect(page.getByTestId('light-hand-level')).toHaveText('Lv 1')
  await expect(page.getByTestId('celebration')).toHaveCount(0)
  stop = await startWalking(page, 'right', hasTouch)
  await expect(page.getByTestId('gain-pop').first()).toHaveText('+2')
  await stop()
})

for (const [total, stage, name] of [
  [199, 3, '星のつぼみ'],
  [599, 4, 'ちび星'],
  [1_999, 5, 'ほのかな星'],
  [5_999, 6, 'またたく星'],
  [19_999, 7, '若い星'],
  [59_999, 8, '澄んだ星'],
  [199_999, 9, 'きらめく星'],
  [599_999, 10, '朝焼けの星'],
  [1_499_999, 11, '大きな星'],
  [3_999_999, 12, '青い星'],
  [9_999_999, 13, '光の輪の星'],
  [24_999_999, 14, '二重の輪の星'],
  [49_999_999, 15, '虹色の星'],
  [99_999_999, 16, 'オーロラの星'],
  [199_999_999, 17, '星座の星'],
  [349_999_999, 18, '銀河の星'],
  [599_999_999, 19, '天の川の星'],
  [999_999_999, 20, '輝く星'],
]) {
  test(`累計${total + 1}で段階${stage}「${name}」に育つ`, async ({ page, hasTouch }, testInfo) => {
    await placePieces(page, ONE_PIECE)
    await startFrom(page, { sparkles: 0, totalSparkles: total, stage: stage - 1, lightHandLevel: 0 })
    await expect(page.getByTestId('stage-level')).toHaveText(`段階 ${stage - 1} / 20`)
    await collectOne(page, hasTouch)
    await expect(page.getByTestId('celebration')).toContainText(name)
    await expect(page.getByTestId('stage-level')).toHaveText(`段階 ${stage} / 20`)
    await expect(field(page)).toHaveAttribute('data-stage', String(stage))
    await expect(page.getByTestId('celebration')).toHaveCount(0)
    await page.screenshot({ path: testInfo.outputPath(`stage-${stage}.png`) })
  })
}

test('ひかりの手を最大まで買える', async ({ page, hasTouch }) => {
  await placePieces(page, ONE_PIECE)
  await startFrom(page, { sparkles: 400_000_000, totalSparkles: 400_000_000, lightHandLevel: 8 })
  await buyButton(page).click()
  await expect(sparkles(page)).toHaveText('300,000,000')
  await buyButton(page).click()
  await expect(sparkles(page)).toHaveText('0')
  await expect(page.getByTestId('light-hand-level')).toHaveText('Lv 10')
  await expect(buyButton(page)).toBeDisabled()
  await expect(buyButton(page)).toHaveText('最大レベル')
  await collectOne(page, hasTouch)
  await expect(sparkles(page)).toHaveText('1,024')
  await expect(page.getByTestId('gain-pop')).toHaveText('+1,024')
})

test('壊れたセーブデータでも初期状態で遊べる', async ({ page, hasTouch }) => {
  await placePieces(page, ONE_PIECE)
  await page.goto('/')
  await page.evaluate((key) => localStorage.setItem(key, '{broken'), SAVE_KEY)
  await page.reload()
  await expect(sparkles(page)).toHaveText('0')
  await collectOne(page, hasTouch)
  await expect(sparkles(page)).toHaveText('1')
})

test('保存できない環境では知らせて、遊びは続けられる', async ({ page, hasTouch }) => {
  await placePieces(page, ONE_PIECE)
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw new Error('QuotaExceededError')
    }
  })
  await page.goto('/')
  await collectOne(page, hasTouch)
  await expect(page.getByRole('alert')).toContainText('保存できませんでした')
  await expect(sparkles(page)).toHaveText('1')
})

test('放置しても、フィールドをタップしただけでも増えない', async ({ page, hasTouch }) => {
  await placePieces(page, ONE_PIECE)
  await page.clock.install()
  await startFrom(page, { sparkles: 500, totalSparkles: 500, stage: 3, lightHandLevel: 3 })
  await collectOne(page, hasTouch)
  await expect(sparkles(page)).toHaveText('508')
  if (hasTouch) await field(page).tap()
  else await field(page).click()
  await page.clock.runFor(15_000)
  await expect(sparkles(page)).toHaveText('508')
})

test('横にはみ出さず、フィールドと購入ボタンが画面内に収まる', async ({ page, hasTouch }, testInfo) => {
  await placePieces(page, ONE_PIECE)
  for (const save of [
    { sparkles: 0, totalSparkles: 0, stage: 1, lightHandLevel: 0 },
    { sparkles: 1_234_567_890, totalSparkles: 1_234_567_890, stage: 20, lightHandLevel: 9, shop: { bag: 10 } },
  ]) {
    await startFrom(page, save)
    await collectOne(page, hasTouch)
    await expectNoOverflow(page, '.header > *, .field, .field-menu > *, .panel, .panel *')
    await expect(field(page)).toBeInViewport({ ratio: 1 })
    await expect(buyButton(page)).toBeInViewport({ ratio: 1 })
    await page.screenshot({ path: testInfo.outputPath(`stage-${save.stage}.png`) })
  }
})
