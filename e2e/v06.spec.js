import { expect, test } from '@playwright/test'
import { FIELD } from '../src/game/balance.js'
import {
  ONE_PIECE,
  RICH,
  buyButton,
  buyOnce,
  catchStar,
  closeDialog,
  collectOne,
  expectNoOverflow,
  openShop,
  passSeconds,
  placePieces,
  readNumber,
  readSave,
  shootingStar,
  shop,
  sparkles,
  startFrom,
  startPaused,
  startWalking,
  waitForShootingStar,
  walkFor,
  watchErrors,
} from './helpers.js'

const VERY_RICH = { sparkles: 1_000_000_000, totalSparkles: 1_000_000_000 }
const totalPieces = (page) => page.getByTestId('total-pieces')

async function buyToMax(page, name, id) {
  await openShop(page)
  for (let level = 1; level <= 10; level += 1) {
    await buyButton(page, name).click()
    await expect(page.getByTestId(`shop-level-${id}`)).toHaveText(`Lv ${level} / 10`)
  }
  await expect(buyButton(page, name)).toHaveText('最大レベル')
  await expect(buyButton(page, name)).toBeDisabled()
  await closeDialog(page)
}

watchErrors(test)

for (const bought of [false, true]) {
  test(`星くずの種を${bought ? '買うと、かけらが2個増えて拾える' : '買わなければ、かけらは増えない'}`, async ({ page, hasTouch }) => {
    // はじめの45個はすべて左奥に、あとから現れるかけらは右の端（およそ [16, 0]）に出す
    await page.addInitScript((first) => {
      const original = Math.random
      let used = 0
      Math.random = () => {
        if (!document.querySelector('.field')) return original()
        used += 1
        return used <= first ? 0.5 : 0.999
      }
    }, FIELD.pieceCount * 2)
    await startPaused(page, RICH)
    if (bought) await buyOnce(page, '星くずの種', 'fieldPieces', 'フィールドのかけら 47個 → 次は 49個')
    await walkFor(page, 'right', 3500, hasTouch)
    await expect(totalPieces(page)).toHaveText(`累計 ${bought ? 2 : 0} 個`)
  })
}

test('ひきよせの石を最大まで買うと、通り道から離れたかけらも引き寄せて拾える', async ({ page, hasTouch }) => {
  await placePieces(page, [[5, 2]])
  await startPaused(page, VERY_RICH)
  await walkFor(page, 'right', 2000, hasTouch)
  await expect(totalPieces(page)).toHaveText('累計 0 個')
  await buyToMax(page, 'ひきよせの石', 'pull')
  await page.reload()
  await walkFor(page, 'right', 2000, hasTouch)
  await expect(totalPieces(page)).toHaveText('累計 1 個')
})

test('加護の冠を買うと、星座の加護のボーナスが増える', async ({ page, hasTouch }) => {
  await placePieces(page, ONE_PIECE)
  await startFrom(page, { ...RICH, totalPieces: 99 })
  await expect(page.getByTestId('blessing-remaining')).toHaveText('あと 1 個拾うと +10 かけら')
  await buyOnce(page, '加護の冠', 'crown', '星座の加護のボーナス かけら11個ぶん → 次は かけら12個ぶん')
  await expect(page.getByTestId('blessing-remaining')).toHaveText('あと 1 個拾うと +11 かけら')
  await collectOne(page, hasTouch)
  await expect(page.getByTestId('blessing')).toHaveText('星座の加護+11')
  await expect(sparkles(page)).toHaveText('98,812')
})

test('流れ星の笛を最大まで買うと、20秒かかっていた流れ星が14秒で流れる', async ({ page }) => {
  await page.addInitScript(() => (Math.random = () => 0))
  await startPaused(page, VERY_RICH)
  await buyToMax(page, '流れ星の笛', 'starRate')
  await passSeconds(page, 13)
  await expect(shootingStar(page)).toHaveCount(0)
  await passSeconds(page, 1)
  await expect(shootingStar(page)).toBeAttached()
})

test('金色のベルを最大まで買うと、小さな流れ星だった乱数で大きな流れ星が流れる', async ({ page, hasTouch }) => {
  await page.clock.install()
  await page.addInitScript(() => (Math.random = () => 0.5))
  await startFrom(page, VERY_RICH)
  await waitForShootingStar(page, 40_000)
  await expect(shootingStar(page)).toHaveAccessibleName('小さな流れ星をつかまえる')
  await buyToMax(page, '金色のベル', 'starLuck')
  await waitForShootingStar(page, 40_000)
  await expect(shootingStar(page)).toHaveAccessibleName('大きな流れ星をつかまえる')
  await catchStar(page, hasTouch)
  await expect(page.getByTestId('catch-pop')).toHaveText('大きな流れ星+40')
})

test('手伝いの手袋は、星の手伝いを解放すると買えて、1個で拾う量が増える', async ({ page }) => {
  await placePieces(page, [[-5, 1]])
  await startPaused(page, { ...RICH, lightHandLevel: 10 })
  await openShop(page)
  await expect(buyButton(page, '手伝いの手袋')).toHaveText('星の手伝いを解放すると買えます')
  await expect(buyButton(page, '手伝いの手袋')).toBeDisabled()
  await closeDialog(page)
  const helper = page.getByRole('region', { name: '星の手伝い' })
  await helper.getByRole('button').click()
  await expect(helper).toContainText('1個 ＝ 512')
  await buyOnce(page, '手伝いの手袋', 'helperGain', '星の手伝いが拾う量 52% → 次は 54%')
  await expect(helper).toContainText('1個 ＝ 532')
  await page.clock.runFor(2000)
  await expect(sparkles(page)).toHaveText('92,532')
})

test('夢の砂時計を買うと、おやすみ進行の上限が延びる', async ({ page }) => {
  await startPaused(page, RICH)
  await buyOnce(page, '夢の砂時計', 'offlineHours', 'おやすみ進行の上限 3時間 → 次は 4時間')
  const now = await page.evaluate(() => Date.now())
  await page.goto('about:blank')
  await page.clock.setSystemTime(now + 100 * 3_600_000)
  await page.goto('/')
  await expect(page.getByTestId('offline-message')).toContainText('1,080個')
  await expect(page.getByRole('dialog')).toContainText('最大 3 時間ぶん')
})

test('新しいアイテムも、選べば自動購入で買われる', async ({ page }) => {
  await startPaused(page, { sparkles: 1700, totalSparkles: 1700, lightHandLevel: 1 })
  await page.getByRole('switch', { name: '自動購入' }).click()
  for (const name of ['星くずの種', '加護の冠']) await page.getByRole('checkbox', { name }).check()
  await passSeconds(page, 4)
  await expect(sparkles(page)).toHaveText('100')
  expect((await readSave(page)).shop).toMatchObject({ fieldPieces: 1, crown: 1, pull: 0 })
})

test('v0.5で最大だったアイテムは Lv 5 のまま引き継がれ、続きのレベルを買える', async ({ page, hasTouch }) => {
  await placePieces(page, ONE_PIECE)
  const five = { speed: 5, range: 5, bag: 5, starCall: 5, compass: 5, autoBoost: 5, helperBoost: 5, offlineBoost: 5 }
  await startFrom(page, {
    version: 1,
    sparkles: 7_000_000,
    totalSparkles: 300_000_000,
    stage: 10,
    lightHandLevel: 10,
    totalPieces: 500,
    blessingPieces: 5,
    shop: five,
    shootingStars: { small: 3, large: 1, gold: 0 },
    autoCollectOwned: true,
    autoCollectOn: false,
    starHelperOwned: true,
    starHelperOn: false,
    autoBuyOn: false,
    autoBuyTargets: { lightHand: true, bag: true },
    offlineSparkles: 0,
    savedAt: Date.now(),
  })
  await expect(sparkles(page)).toHaveText('7,000,000')
  await expect(page.getByTestId('stage-level')).toHaveText('段階 17 / 20')
  await expect(page.getByTestId('blessing-remaining')).toContainText('あと 35 個')
  await expect(page.getByRole('checkbox', { name: 'かがやく袋' })).toBeChecked()
  await expect(page.getByRole('checkbox', { name: '星くずの種' })).not.toBeChecked()
  await openShop(page)
  for (const id of Object.keys(five)) await expect(page.getByTestId(`shop-level-${id}`)).toHaveText('Lv 5 / 10')
  await expect(page.getByTestId('shop-level-crown')).toHaveText('Lv 0 / 10')
  await expect(page.getByTestId('shop-effect-bag')).toHaveText('かけら1個あたり 6倍 → 次は 7倍')
  await buyButton(page, 'かがやく袋').click()
  await expect(page.getByTestId('shop-level-bag')).toHaveText('Lv 6 / 10')
  await closeDialog(page)
  await collectOne(page, hasTouch)
  await expect(sparkles(page)).toHaveText('1,007,168')
  await page.reload()
  await expect(sparkles(page)).toHaveText('1,007,168')
  expect((await readSave(page)).shop).toMatchObject({ ...five, bag: 6, fieldPieces: 0 })
})

test('すべて最大まで買っても遊べて、ショップも横にはみ出さない', async ({ page, hasTouch }, testInfo) => {
  await startFrom(page, {
    sparkles: 9_999_999_999,
    totalSparkles: 99_999_999_999,
    lightHandLevel: 10,
    autoCollectOwned: true,
    starHelperOwned: true,
    shop: { speed: 10, range: 10, bag: 10, starCall: 10, compass: 10, autoBoost: 10, helperBoost: 10, offlineBoost: 10, fieldPieces: 10, pull: 10, crown: 10, starRate: 10, starLuck: 10, helperGain: 10, offlineHours: 9 },
  })
  const stop = await startWalking(page, 'right', hasTouch)
  await expect.poll(() => readNumber(totalPieces(page))).toBeGreaterThan(5)
  await stop()
  await expectNoOverflow(page, '.header > *, .field, .panel, .panel *')
  await page.screenshot({ path: testInfo.outputPath('max.png') })
  await openShop(page)
  await expect(shop(page).getByRole('button', { name: '夢の砂時計を100,000,000かけらで買う' })).toBeEnabled()
  await expect(shop(page).getByRole('button', { name: /最大レベル/ })).toHaveCount(14)
  await buyButton(page, '夢の砂時計').scrollIntoViewIfNeeded()
  await expectNoOverflow(page, '.shop, .shop *')
  await expect(page.getByRole('button', { name: 'とじる' })).toBeInViewport({ ratio: 1 })
  await page.screenshot({ path: testInfo.outputPath('shop.png') })
})
