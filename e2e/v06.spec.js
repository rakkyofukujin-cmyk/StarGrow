import { expect, test } from '@playwright/test'
import { FIELD } from '../src/game/balance.js'
import {
  ONE_PIECE,
  RICH,
  buyButton,
  buySkillOnce,
  closeDialog,
  collectAndDeliver,
  expectNoOverflow,
  openSkills,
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
} from './helpers.js'

const totalPieces = (page) => page.getByTestId('total-pieces')

watchErrors(test)

for (const bought of [false, true]) {
  test(`星の目を${bought ? '買うと、かけらが2個増えて拾える' : '買わなければ、かけらは増えない'}`, async ({ page, hasTouch }) => {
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
    if (bought) await buySkillOnce(page, '星の目', 'fieldPieces', 'フィールドのかけら 47個 → 次は 49個')
    await walkFor(page, 'right', 3500, hasTouch)
    await expect(totalPieces(page)).toHaveText(`累計 ${bought ? 2 : 0} 個`)
  })
}

test('v0.5で最大だったアイテムは スキルのLv 5になり、なくなったアイテムのぶんは返ってくる', async ({ page, hasTouch }) => {
  await placePieces(page, ONE_PIECE)
  const five = { speed: 5, range: 5, bag: 5, starCall: 5, compass: 5, offlineBoost: 5 }
  await startFrom(page, {
    version: 1,
    sparkles: 7_000_000,
    totalSparkles: 300_000_000,
    stage: 10,
    lightHandLevel: 10,
    totalPieces: 500,
    blessingPieces: 5,
    shop: { ...five, autoBoost: 5, helperBoost: 5 },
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
  // 流れ星のしずく 2,842,000 と、つばさのお守り 3,864,000 が返る
  await expect(sparkles(page)).toHaveText('13,706,000')
  await expect(page.getByTestId('stage-level')).toHaveText('段階 17 / 20')
  await expect(page.getByTestId('blessing-remaining')).toContainText('あと 35 個')
  await expect(page.getByRole('checkbox', { name: 'かがやく袋' })).toBeChecked()
  await expect(page.getByRole('checkbox', { name: '大きな袋' })).not.toBeChecked()
  await openSkills(page)
  for (const id of Object.keys(five)) await expect(page.getByTestId(`skill-level-${id}`)).toHaveText('Lv 5 / 5')
  await expect(page.getByTestId('skill-level-carry')).toHaveText('Lv 0 / 5')
  await expect(page.getByTestId('skill-effect-bag')).toHaveText('かけら1個あたり 6倍')
  await buyButton(page, '大きな袋').click()
  await closeDialog(page)
  // 1個6,144（ひかりの手 1,024 × かがやく袋 6倍）。大きな袋に200使っている
  await collectAndDeliver(page, hasTouch)
  await expect(sparkles(page)).toHaveText('13,711,944')
  // 開き直しても、もう一度は返ってこない
  await page.reload()
  await expect(sparkles(page)).toHaveText('13,711,944')
  const save = await readSave(page)
  expect(save.skills).toMatchObject({ ...five, carry: 1 })
  expect(save.totalSparkles).toBe(300_006_144)
})

test('すべて最大まで買っても遊べて、スキルも横にはみ出さない', async ({ page, hasTouch }, testInfo) => {
  await placePieces(page, Array.from({ length: 10 }, (_, i) => [4 + i, 0]))
  await startFrom(page, {
    sparkles: 9_999_999_999,
    totalSparkles: 99_999_999_999,
    lightHandLevel: 10,
    autoCollectOwned: true,
    starHelperOwned: true,
    skills: { speed: 5, carry: 5, fieldPieces: 5, range: 5, bag: 5, starCall: 5, compass: 5, offlineBoost: 4 },
  })
  const stop = await startWalking(page, 'right', hasTouch)
  await expect.poll(() => readNumber(totalPieces(page))).toBeGreaterThan(5)
  await stop()
  await expectNoOverflow(page, '.header > *, .field, .panel, .panel *')
  await page.screenshot({ path: testInfo.outputPath('max.png') })
  await openSkills(page)
  await expect(skills(page).getByRole('button', { name: 'おやすみの星を1,200,000かけらで強化する' })).toBeEnabled()
  await expect(skills(page).getByRole('button', { name: /最大レベル/ })).toHaveCount(7)
  await buyButton(page, 'おやすみの星').scrollIntoViewIfNeeded()
  await expectNoOverflow(page, '.shop, .shop *')
  await expect(page.getByRole('button', { name: 'とじる' })).toBeInViewport({ ratio: 1 })
  await page.screenshot({ path: testInfo.outputPath('skills.png') })
})
