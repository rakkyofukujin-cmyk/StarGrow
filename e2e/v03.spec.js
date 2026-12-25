import { expect, test } from '@playwright/test'
import {
  ONE_PIECE,
  expectNoOverflow,
  panel,
  passSeconds,
  placePieces,
  readSave,
  sparkles,
  walkFor,
  watchErrors,
  writeSave,
} from './helpers.js'

const START = new Date('2026-12-25T00:00:00Z')
const HOUR = 3_600_000

const helperSwitch = (page) => page.getByRole('switch', { name: '自動で拾う' })
const autoBuySwitch = (page) => page.getByRole('switch', { name: '自動購入' })
const target = (page, name) => page.getByRole('checkbox', { name })
const claimButton = (page) => page.getByRole('button', { name: '受け取る' })

// 時計を止めて始め、時間の進みをテストだけで決める
async function startFrom(page, save) {
  await page.clock.install({ time: START })
  await page.goto('/')
  await page.clock.pauseAt(new Date(START.getTime() + 60_000))
  await writeSave(page, save)
  await page.reload()
}

// ゲームを閉じ、ms たってから開き直す
async function closeAndReopen(page, ms) {
  const now = await page.evaluate(() => Date.now())
  await page.goto('about:blank')
  await page.clock.setSystemTime(now + ms)
  await page.goto('/')
}

// 別のタブやアプリに切り替えた／戻ってきた状態を作る
const setHidden = (page, hidden) =>
  page.evaluate((value) => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => value })
    document.dispatchEvent(new Event('visibilitychange'))
  }, hidden)

watchErrors(test)

test('星の手伝いを解放すると自動でかけらを拾いに行き、オフで止まり、再読み込みで復元される', async ({ page, hasTouch }) => {
  // 手伝いの星は [-1.5, 1] から飛び始める
  await placePieces(page, [[4, 0], [-5, 1], [-7, 1]])
  await startFrom(page, { sparkles: 1999, totalSparkles: 1999, stage: 4, lightHandLevel: 3 })
  const buy = panel(page, '星の手伝い').getByRole('button')
  await expect(buy).toBeDisabled()
  await expect(page.getByTestId('star-helper-status')).toHaveText('未解放')
  await expect(helperSwitch(page)).toHaveCount(0)
  await walkFor(page, 'right', 1000, hasTouch)
  await expect(sparkles(page)).toHaveText('2,007')
  await buy.click()
  await expect(sparkles(page)).toHaveText('7')
  await expect(buy).toHaveText('解放ずみ')
  await expect(page.getByTestId('star-helper-status')).toHaveText('手伝っています')

  // 主人公は動かさない。3.5離れたかけらを拾うまで1.3秒ほど
  await page.clock.runFor(1000)
  await expect(sparkles(page)).toHaveText('7')
  await page.clock.runFor(600)
  await expect(sparkles(page)).toHaveText('11')
  await expect(page.getByTestId('help-pop')).toHaveText('+4')
  await page.clock.runFor(2000)
  await expect(sparkles(page)).toHaveText('15')
  await expect(page.getByTestId('total-pieces')).toHaveText('累計 1 個')

  await helperSwitch(page).click()
  await expect(page.getByTestId('star-helper-status')).toHaveText('お休み中')
  await page.clock.runFor(5000)
  await expect(sparkles(page)).toHaveText('15')
  await page.reload()
  await expect(helperSwitch(page)).toHaveAttribute('aria-checked', 'false')
  await page.clock.runFor(5000)
  await expect(sparkles(page)).toHaveText('15')

  await helperSwitch(page).click()
  await page.reload()
  await expect(helperSwitch(page)).toHaveAttribute('aria-checked', 'true')
  await page.clock.runFor(2000)
  await expect(sparkles(page)).toHaveText('19')
})

test('自動購入は強化を1回買うと使えるようになり、選んだ強化だけが買われる', async ({ page }) => {
  await startFrom(page, { sparkles: 9050, totalSparkles: 9050, stage: 4, lightHandLevel: 0 })
  await expect(page.getByTestId('auto-buy-status')).toHaveText('強化をどれかひとつ買うと使えます')
  await expect(autoBuySwitch(page)).toHaveCount(0)
  await panel(page, 'ひかりの手').getByRole('button').click()
  await expect(sparkles(page)).toHaveText('9,000')

  // オンにしても、何も選んでいなければ買わない
  await autoBuySwitch(page).click()
  await expect(page.getByTestId('auto-buy-status')).toHaveText('買う強化を選んでください')
  await passSeconds(page, 5)
  await expect(sparkles(page)).toHaveText('9,000')

  // 1秒にひとつずつ、選んだひかりの手だけを買う
  await target(page, 'ひかりの手').check()
  await passSeconds(page, 1)
  await expect(page.getByTestId('light-hand-level')).toHaveText('Lv 2')
  await passSeconds(page, 10)
  // Lv 4 には足りないので、Lv 3 で止まる
  await expect(page.getByTestId('light-hand-level')).toHaveText('Lv 3')
  await expect(sparkles(page)).toHaveText('7,300')
  await expect(page.getByTestId('auto-buy-status')).toHaveText('ほしのかけらが貯まると、選んだ強化を買います')
  await expect(page.getByTestId('auto-collect-status')).toHaveText('未解放')
  await expect(page.getByTestId('star-helper-status')).toHaveText('未解放')

  // オフの間は、選んでいても買わない。選択は再読み込みしても残る
  await autoBuySwitch(page).click()
  await target(page, '星の手伝い').check()
  await passSeconds(page, 5)
  await expect(sparkles(page)).toHaveText('7,300')
  await page.reload()
  await expect(autoBuySwitch(page)).toHaveAttribute('aria-checked', 'false')
  await expect(target(page, '星の手伝い')).toBeChecked()
  await expect(target(page, 'ちいさな流れ星')).not.toBeChecked()

  await autoBuySwitch(page).click()
  await page.reload()
  await expect(autoBuySwitch(page)).toHaveAttribute('aria-checked', 'true')
  await passSeconds(page, 1)
  await expect(page.getByTestId('star-helper-status')).toHaveText('手伝っています')
  await expect(sparkles(page)).toHaveText('5,300')
  await expect(page.getByTestId('auto-collect-status')).toHaveText('未解放')
})

test('自動購入は、選んだ強化を最大まで買い終わると知らせる', async ({ page }) => {
  await startFrom(page, {
    sparkles: 300_000_007,
    totalSparkles: 500_000_000,
    lightHandLevel: 9,
    autoBuyOn: true,
    autoBuyTargets: { lightHand: true },
  })
  await passSeconds(page, 3)
  await expect(page.getByTestId('light-hand-level')).toHaveText('Lv 10')
  await expect(sparkles(page)).toHaveText('7')
  await expect(page.getByTestId('auto-buy-status')).toHaveText('選んだ強化はすべて買いました')
})

test('閉じていた時間ぶんのほしのかけらを受け取れて、星が育ち、二重には受け取れない', async ({ page }) => {
  await startFrom(page, { sparkles: 10, totalSparkles: 10, stage: 1, lightHandLevel: 0 })
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await closeAndReopen(page, HOUR / 2)
  await expect(page.getByTestId('offline-message')).toHaveText('おやすみ中に ほしのかけらが180個貯まりました')
  await expect(sparkles(page)).toHaveText('10')

  // 受け取る前に再読み込みしても、なくならず、増えもしない
  await page.reload()
  await expect(page.getByTestId('offline-message')).toContainText('180個')
  await claimButton(page).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(sparkles(page)).toHaveText('190')
  await expect(page.getByTestId('celebration')).toContainText('星の芽')

  await page.reload()
  await expect(sparkles(page)).toHaveText('190')
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('おやすみ進行は2時間ぶんまでで、星は弱らない。Escキーで閉じても受け取れる', async ({ page }) => {
  await startFrom(page, { sparkles: 0, totalSparkles: 1_000_000_000, stage: 20, lightHandLevel: 3 })
  await closeAndReopen(page, 72 * HOUR)
  await expect(page.getByTestId('offline-message')).toContainText('720個')
  await expect(page.getByTestId('stage-level')).toHaveText('段階 20 / 20')
  await page.keyboard.press('Escape')
  await expect(sparkles(page)).toHaveText('720')
  expect(await readSave(page)).toMatchObject({ offlineSparkles: 0, sparkles: 720 })
})

test('少しの間だけ閉じても表示は出ず、保存時刻のない古いセーブデータもそのまま遊べる', async ({ page }) => {
  await startFrom(page, { version: 1, sparkles: 100, totalSparkles: 100, stage: 2, lightHandLevel: 0 })
  await closeAndReopen(page, 10_000)
  await expect(sparkles(page)).toHaveText('100')
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('開いたまま眺めていた時間は、おやすみ進行に数えない', async ({ page, hasTouch }) => {
  await placePieces(page, ONE_PIECE)
  await startFrom(page, { sparkles: 100, totalSparkles: 100, stage: 2, lightHandLevel: 0 })
  await walkFor(page, 'right', 1000, hasTouch)
  await expect(sparkles(page)).toHaveText('101')
  await page.clock.fastForward(HOUR)
  await page.reload()
  await expect(sparkles(page)).toHaveText('101')
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('別のアプリに切り替えて戻ったときも受け取れる', async ({ page }) => {
  await startFrom(page, { sparkles: 100, totalSparkles: 100, stage: 2, lightHandLevel: 0 })
  await setHidden(page, true)
  await page.clock.setSystemTime(START.getTime() + 60_000 + HOUR)
  await setHidden(page, false)
  await expect(page.getByTestId('offline-message')).toContainText('360個')
  await claimButton(page).click()
  await expect(sparkles(page)).toHaveText('460')
})

test('裏のタブで自動収集が間引かれても、空いた時間ぶんが貯まる', async ({ page }) => {
  await startFrom(page, { sparkles: 0, totalSparkles: 100, stage: 2, autoCollectOwned: true, autoCollectOn: true })
  await setHidden(page, true)
  // 1分に1回しかタイマーが動かない状態を2回ぶん再現する
  for (let i = 1; i <= 2; i += 1) {
    await page.clock.fastForward(60_000)
    await expect.poll(async () => (await readSave(page)).sparkles).toBe(i)
  }
  await setHidden(page, false)
  await expect(page.getByTestId('offline-message')).toContainText('12個')
})

test('裏のタブとして開かれても、おやすみ進行を二重に数えない', async ({ page }) => {
  await startFrom(page, { sparkles: 0, totalSparkles: 100, stage: 2, lightHandLevel: 0 })
  await page.addInitScript(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true })
  })
  await closeAndReopen(page, HOUR)
  await expect(page.getByTestId('offline-message')).toContainText('360個')
  await setHidden(page, false)
  await expect(page.getByTestId('offline-message')).toContainText('360個')
})

test('v0.3の画面が横にはみ出さない', async ({ page }, testInfo) => {
  await placePieces(page, [[-5, 1]])
  await startFrom(page, {
    sparkles: 1_234_567_890,
    totalSparkles: 1_234_567_890,
    stage: 20,
    lightHandLevel: 9,
    shop: { bag: 5, autoBoost: 5, helperBoost: 5, offlineBoost: 5 },
    totalPieces: 1234,
    starHelperOwned: true,
    starHelperOn: true,
    autoBuyTargets: { lightHand: true, starHelper: true },
  })
  // つばさのお守りで2倍の速さなので、0.7秒ほどで拾う。拾った表示は0.9秒で消える
  await page.clock.runFor(1000)
  await expect(page.getByTestId('help-pop')).toBeAttached()
  await expectNoOverflow(page, '.header > *, .field, .panel, .panel *')
  await page.screenshot({ path: testInfo.outputPath('panels.png'), fullPage: true })

  await closeAndReopen(page, 72 * HOUR)
  await expect(claimButton(page)).toBeInViewport({ ratio: 1 })
  await expectNoOverflow(page, '.offline, .offline *')
  await page.screenshot({ path: testInfo.outputPath('offline.png') })
})
