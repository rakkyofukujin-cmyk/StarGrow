import { expect, test } from '@playwright/test'
import {
  ONE_PIECE,
  buyButton,
  catchStar,
  closeDialog,
  collectOne,
  openShop,
  panel,
  passSeconds,
  placePieces,
  readSave,
  shop,
  sparkles,
  startFrom,
  waitForShootingStar,
  walkFor,
  watchErrors,
} from './helpers.js'

const RICH = { sparkles: 100_000, totalSparkles: 100_000 }

async function startPaused(page, save) {
  await page.clock.install()
  await startFrom(page, save)
  await page.clock.pauseAt(Date.now() + 60_000)
}

async function buyOnce(page, name, id, effect) {
  await openShop(page)
  await buyButton(page, name).click()
  await expect(page.getByTestId(`shop-level-${id}`)).toHaveText('Lv 1 / 5')
  await expect(page.getByTestId(`shop-effect-${id}`)).toHaveText(effect)
  await closeDialog(page)
}

watchErrors(test)

test('ショップに8種類のアイテムが並び、最後のアイテムまでスクロールして買える', async ({ page }) => {
  await startFrom(page, RICH)
  await openShop(page)
  await expect(shop(page).getByRole('listitem')).toHaveCount(8)
  await expect(page.getByRole('button', { name: 'とじる' })).toBeInViewport({ ratio: 1 })
  await buyButton(page, 'おやすみの星').click()
  await expect(page.getByTestId('shop-sparkles')).toHaveText('98,500')
  await expect(page.getByRole('button', { name: 'とじる' })).toBeInViewport({ ratio: 1 })
})

test('ながれ星の呼び声を買うと、流れ星のボーナスが2倍になる', async ({ page, hasTouch }) => {
  await page.clock.install()
  await page.addInitScript(() => (Math.random = () => 0))
  await startFrom(page, RICH)
  await buyOnce(page, 'ながれ星の呼び声', 'starCall', '流れ星のボーナス 2倍 → 次は 3倍')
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
  await buyOnce(page, '星座の羅針盤', 'compass', '星座の加護まで 88個 → 次は 76個')
  await expect(page.getByTestId('blessing-remaining')).toContainText('あと 1 個')
  await collectOne(page, hasTouch)
  await expect(page.getByTestId('blessing')).toHaveText('星座の加護+10')
  await expect(sparkles(page)).toHaveText('99,011')
  await expect(page.getByTestId('blessing-remaining')).toContainText('あと 88 個')
})

test('流れ星のしずくは、ちいさな流れ星を解放すると買えて、自動で集まる量が増える', async ({ page }) => {
  await startPaused(page, { ...RICH, lightHandLevel: 4 })
  await openShop(page)
  await expect(buyButton(page, '流れ星のしずく')).toHaveText('ちいさな流れ星を解放すると買えます')
  await expect(buyButton(page, '流れ星のしずく')).toBeDisabled()
  await expect(buyButton(page, 'つばさのお守り')).toHaveText('星の手伝いを解放すると買えます')
  await closeDialog(page)

  await panel(page, 'ちいさな流れ星').getByRole('button').click()
  await expect(sparkles(page)).toHaveText('99,500')
  await passSeconds(page, 5)
  await expect(sparkles(page)).toHaveText('99,505')
  await buyOnce(page, '流れ星のしずく', 'autoBoost', 'ちいさな流れ星 1秒に 3個 → 次は 5個')
  await expect(panel(page, 'ちいさな流れ星')).toContainText('1秒に ほしのかけら 3個')
  await expect(sparkles(page)).toHaveText('97,505')
  await passSeconds(page, 5)
  await expect(sparkles(page)).toHaveText('97,520')
})

test('つばさのお守りを買うと、星の手伝いが同じ時間で多く拾う', async ({ page }) => {
  // 手伝いの星は [-1.5, 1] から飛び始める。もとの速さでは2.5秒で1個だけ拾う
  await placePieces(page, [[-5, 1], [-8, 1]])
  const save = { ...RICH, starHelperOwned: true, starHelperOn: true }
  await startPaused(page, save)
  await page.clock.runFor(2500)
  await expect(sparkles(page)).toHaveText('100,001')

  await openShop(page)
  for (let level = 0; level < 2; level += 1) await buyButton(page, 'つばさのお守り').click()
  await expect(page.getByTestId('shop-effect-helperBoost')).toHaveText('星の手伝いの速さ +40% → 次は +60%')
  await closeDialog(page)
  const before = (await readSave(page)).sparkles
  await page.reload()
  await page.clock.runFor(2500)
  await expect.poll(async () => (await readSave(page)).sparkles).toBe(before + 2)
})

test('おやすみの星を買うと、閉じている間に貯まる量と上限が増える', async ({ page }) => {
  const reopenAfter = async (ms) => {
    const now = await page.evaluate(() => Date.now())
    await page.goto('about:blank')
    await page.clock.setSystemTime(now + ms)
    await page.goto('/')
  }
  await startPaused(page, { ...RICH, lightHandLevel: 4 })
  await buyOnce(page, 'おやすみの星', 'offlineBoost', 'おやすみ中 1時間に 1,512個（最大4時間） → 次は 2,664個（最大6時間）')
  await reopenAfter(100 * 3_600_000)
  await expect(page.getByTestId('offline-message')).toContainText('6,048個')
  await expect(page.getByRole('dialog')).toContainText('最大 4 時間ぶん')
  await page.getByRole('button', { name: '受け取る' }).click()
  await expect(sparkles(page)).toHaveText('104,548')
})

test('新しいアイテムも自動購入の対象に選べ、解放前のアイテムは待つ', async ({ page }) => {
  await startPaused(page, { sparkles: 3500, totalSparkles: 3500, lightHandLevel: 1 })
  await page.getByRole('switch', { name: '自動購入' }).click()
  await page.getByRole('checkbox', { name: '流れ星のしずく' }).check()
  await expect(page.getByTestId('auto-buy-status')).toHaveText('選んだ強化は、もとの仕組みを解放すると買えます')
  await page.getByRole('checkbox', { name: '星座の羅針盤' }).check()
  await passSeconds(page, 3)
  await expect(sparkles(page)).toHaveText('2,500')
  expect((await readSave(page)).shop).toMatchObject({ compass: 1, autoBoost: 0 })
  await panel(page, 'ちいさな流れ星').getByRole('button').click()
  await passSeconds(page, 1)
  expect((await readSave(page)).shop).toMatchObject({ compass: 1, autoBoost: 1 })
})

test('v0.4のセーブデータは、かけらも強化もそのままで、段階だけが新しいしきい値に合う', async ({ page, hasTouch }) => {
  await placePieces(page, ONE_PIECE)
  await page.clock.install()
  await startFrom(page, {
    version: 1,
    sparkles: 1200,
    totalSparkles: 4990,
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
  await expect(page.getByTestId('stage-level')).toHaveText('段階 3 / 11')
  await expect(page.getByTestId('stage-remaining')).toContainText('あと 10 かけら')
  await expect(page.getByTestId('light-hand-level')).toHaveText('Lv 3')
  await expect(page.getByTestId('blessing-remaining')).toContainText('あと 50 個')
  await expect(page.getByRole('checkbox', { name: 'すばやい足' })).toBeChecked()
  await openShop(page)
  await expect(page.getByTestId('shop-level-range')).toHaveText('Lv 2 / 5')
  await expect(page.getByTestId('shop-level-bag')).toHaveText('Lv 1 / 5')
  await expect(page.getByTestId('shop-level-compass')).toHaveText('Lv 0 / 5')
  await closeDialog(page)
  // 1個16（ひかりの手 8 × かがやく袋 2倍）で、次の段階に届く
  await walkFor(page, 'right', 1000, hasTouch)
  await expect(sparkles(page)).toHaveText('1,216')
  await expect(page.getByTestId('stage-level')).toHaveText('段階 4 / 11')
  expect(await readSave(page)).toMatchObject({ totalSparkles: 5006, totalPieces: 1251, stage: 4 })
})
