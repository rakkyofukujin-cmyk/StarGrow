import { expect, test } from '@playwright/test'
import {
  ONE_PIECE,
  RICH,
  buySkillOnce,
  catchStar,
  closeDialog,
  collectAndDeliver,
  collectAndDeliverPaused,
  openSkills,
  passSeconds,
  placePieces,
  readSave,
  sparkles,
  startFrom,
  startPaused,
  waitForShootingStar,
  watchErrors,
} from './helpers.js'

watchErrors(test)

test('ながれ星の呼び声を買うと、流れ星のボーナスが2倍になる', async ({ page, hasTouch }) => {
  await page.clock.install()
  await page.addInitScript(() => (Math.random = () => 0))
  await startFrom(page, RICH)
  await buySkillOnce(page, 'ながれ星の呼び声', 'starCall', '流れ星のボーナス 2倍（待ち時間 -3%） → 次は 3倍（待ち時間 -6%）')
  await expect(sparkles(page)).toHaveText('99,400')
  await waitForShootingStar(page, 20_000)
  await catchStar(page, hasTouch)
  await expect(page.getByTestId('catch-pop')).toHaveText('小さな流れ星+40')
  await expect(sparkles(page)).toHaveText('99,440')
})

test('星座の羅針盤を買うと、少ない個数で星座の加護がもらえる', async ({ page, hasTouch }) => {
  await placePieces(page, ONE_PIECE)
  await startFrom(page, { ...RICH, totalPieces: 87 })
  await expect(page.getByTestId('blessing-remaining')).toContainText('あと 13 個')
  await buySkillOnce(page, '星座の羅針盤', 'compass', '星座の加護まで 88個 → 次は 76個')
  await expect(page.getByTestId('blessing-remaining')).toContainText('あと 1 個')
  await collectAndDeliver(page, hasTouch)
  await expect(page.getByTestId('blessing')).toHaveText('星座の加護+10')
  await expect(sparkles(page)).toHaveText('99,011')
  await expect(page.getByTestId('blessing-remaining')).toContainText('あと 88 個')
})

test('おやすみの星を買うと、閉じている間に貯まる量と上限が増える', async ({ page }) => {
  const reopenAfter = async (ms) => {
    const now = await page.evaluate(() => Date.now())
    await page.goto('about:blank')
    await page.clock.setSystemTime(now + ms)
    await page.goto('/')
  }
  await startPaused(page, { ...RICH, lightHandLevel: 4 })
  await buySkillOnce(page, 'おやすみの星', 'offlineBoost', 'おやすみ中 1時間に 1,512個（最大4時間） → 次は 2,664個（最大6時間）')
  await reopenAfter(100 * 3_600_000)
  await expect(page.getByTestId('offline-message')).toContainText('6,048個')
  await expect(page.getByRole('dialog')).toContainText('最大 4 時間ぶん')
  await page.getByRole('button', { name: '受け取る' }).click()
  await expect(sparkles(page)).toHaveText('104,548')
})

test('スキルも、選べば自動購入で安いほうから買われる', async ({ page }) => {
  await startPaused(page, { sparkles: 1300, totalSparkles: 1300, lightHandLevel: 1 })
  await page.getByRole('switch', { name: '自動購入' }).click()
  for (const name of ['大きな袋', '星座の羅針盤']) await page.getByRole('checkbox', { name }).check()
  await passSeconds(page, 1)
  await expect(sparkles(page)).toHaveText('1,100')
  await passSeconds(page, 3)
  await expect(sparkles(page)).toHaveText('100')
  await expect(page.getByTestId('carry')).toHaveText('0 / 45')
  expect((await readSave(page)).skills).toMatchObject({ carry: 1, compass: 1, speed: 0 })
})

test('v0.4のセーブデータは、かけらも強化もそのままで、段階だけが新しいしきい値に合う', async ({ page, hasTouch }) => {
  await placePieces(page, ONE_PIECE)
  await page.clock.install()
  await startFrom(page, {
    version: 1,
    sparkles: 1200,
    totalSparkles: 5990,
    stage: 5,
    lightHandLevel: 3,
    totalPieces: 1250,
    shop: { speed: 0, range: 2, bag: 1 },
    shootingStars: { small: 3, large: 1, gold: 0 },
    autoCollectOwned: true,
    autoCollectOn: false,
    starHelperOwned: false,
    starHelperOn: false,
    autoBuyOn: false,
    autoBuyTargets: { lightHand: false, autoCollect: false, starHelper: false, speed: true, range: false, bag: false },
    offlineSparkles: 0,
    savedAt: 0,
  })
  await page.clock.pauseAt(Date.now() + 60_000)
  await expect(sparkles(page)).toHaveText('1,200')
  await expect(page.getByTestId('stage-level')).toHaveText('段階 5 / 20')
  await expect(page.getByTestId('stage-remaining')).toContainText('あと 10 かけら')
  await expect(page.getByTestId('light-hand-level')).toHaveText('Lv 3')
  await expect(page.getByTestId('blessing-remaining')).toContainText('あと 50 個')
  await expect(page.getByRole('checkbox', { name: 'すばやい足' })).toBeChecked()
  await openSkills(page)
  await expect(page.getByTestId('skill-level-range')).toHaveText('Lv 2 / 5')
  await expect(page.getByTestId('skill-level-bag')).toHaveText('Lv 1 / 5')
  await expect(page.getByTestId('skill-level-compass')).toHaveText('Lv 0 / 5')
  await closeDialog(page)
  // 1個16（ひかりの手 8 × かがやく袋 2倍）で、次の段階に届く
  await collectAndDeliverPaused(page, hasTouch)
  await expect(sparkles(page)).toHaveText('1,216')
  await expect(page.getByTestId('stage-level')).toHaveText('段階 6 / 20')
  expect(await readSave(page)).toMatchObject({ totalSparkles: 6006, totalPieces: 1251, stage: 6 })
})
