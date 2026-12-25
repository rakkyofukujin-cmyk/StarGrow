import { expect, test } from '@playwright/test'

const SAVE_KEY = 'stargrow.save'
const START = new Date('2026-12-25T00:00:00Z')
const HOUR = 3_600_000

const star = (page) => page.getByRole('button', { name: '星をタップ' })
const sparkles = (page) => page.getByTestId('sparkles')
const panel = (page, name) => page.getByRole('region', { name, exact: true })
const helperSwitch = (page) => page.getByRole('switch', { name: '自動タップ' })
const autoBuySwitch = (page) => page.getByRole('switch', { name: '自動購入' })
const target = (page, name) => page.getByRole('checkbox', { name })
const claimButton = (page) => page.getByRole('button', { name: '受け取る' })
const readSave = (page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), SAVE_KEY)

// 時計を止めて始め、時間の進みをテストだけで決める
async function startFrom(page, save) {
  await page.clock.install({ time: START })
  await page.goto('/')
  await page.clock.pauseAt(new Date(START.getTime() + 60_000))
  await page.evaluate(([key, value]) => localStorage.setItem(key, value), [SAVE_KEY, JSON.stringify(save)])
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

let errors
test.beforeEach(({ page }) => {
  errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()))
})
test.afterEach(() => {
  expect(errors).toEqual([])
})

test('星の手伝いを解放すると自動で貯まって星が光り、オフで止まり、再読み込みで復元される', async ({ page }) => {
  await startFrom(page, { sparkles: 1999, totalSparkles: 1999, stage: 4, lightHandLevel: 3 })
  const buy = panel(page, '星の手伝い').getByRole('button')
  await expect(buy).toBeDisabled()
  await expect(page.getByTestId('star-helper-status')).toHaveText('未解放')
  await expect(helperSwitch(page)).toHaveCount(0)
  await star(page).click()
  await buy.click()
  await expect(sparkles(page)).toHaveText('7')
  await expect(buy).toHaveText('解放ずみ')
  await expect(page.getByTestId('star-helper-status')).toHaveText('手伝っています')

  await page.clock.runFor(2000)
  await expect(sparkles(page)).toHaveText('11')
  await expect(page.getByTestId('help-pop')).toHaveText('+4')
  await expect(page.locator('.helper-burst .flash')).toBeAttached()
  await page.clock.runFor(8000)
  await expect(sparkles(page)).toHaveText('27')
  await expect(page.getByTestId('total-taps')).toHaveText('累計 1 タップ')

  await helperSwitch(page).click()
  await expect(page.getByTestId('star-helper-status')).toHaveText('お休み中')
  await page.clock.runFor(10_000)
  await expect(sparkles(page)).toHaveText('27')
  await page.reload()
  await expect(helperSwitch(page)).toHaveAttribute('aria-checked', 'false')
  await page.clock.runFor(10_000)
  await expect(sparkles(page)).toHaveText('27')

  await helperSwitch(page).click()
  await page.reload()
  await expect(helperSwitch(page)).toHaveAttribute('aria-checked', 'true')
  await page.clock.runFor(2000)
  await expect(sparkles(page)).toHaveText('31')
})

test('自動購入は強化を1回買うと使えるようになり、選んだ強化だけが買われる', async ({ page }) => {
  await startFrom(page, { sparkles: 9050, totalSparkles: 9050, stage: 5, lightHandLevel: 0 })
  await expect(page.getByTestId('auto-buy-status')).toHaveText('強化をどれかひとつ買うと使えます')
  await expect(autoBuySwitch(page)).toHaveCount(0)
  await panel(page, 'ひかりの手').getByRole('button').click()
  await expect(sparkles(page)).toHaveText('9,000')

  // オンにしても、何も選んでいなければ買わない
  await autoBuySwitch(page).click()
  await expect(page.getByTestId('auto-buy-status')).toHaveText('買う強化を選んでください')
  await page.clock.runFor(5000)
  await expect(sparkles(page)).toHaveText('9,000')

  // 1秒にひとつずつ、選んだひかりの手だけを買う
  await target(page, 'ひかりの手').check()
  await page.clock.runFor(1000)
  await expect(page.getByTestId('light-hand-level')).toHaveText('Lv 2')
  await page.clock.runFor(10_000)
  await expect(page.getByTestId('light-hand-level')).toHaveText('Lv 3')
  await expect(sparkles(page)).toHaveText('8,000')
  await expect(page.getByTestId('auto-buy-status')).toHaveText('選んだ強化はすべて買いました')
  await expect(page.getByTestId('auto-collect-status')).toHaveText('未解放')
  await expect(page.getByTestId('star-helper-status')).toHaveText('未解放')

  // オフの間は、選んでいても買わない。選択は再読み込みしても残る
  await autoBuySwitch(page).click()
  await target(page, '星の手伝い').check()
  await page.clock.runFor(5000)
  await expect(sparkles(page)).toHaveText('8,000')
  await page.reload()
  await expect(autoBuySwitch(page)).toHaveAttribute('aria-checked', 'false')
  await expect(target(page, '星の手伝い')).toBeChecked()
  await expect(target(page, 'ちいさな流れ星')).not.toBeChecked()

  await autoBuySwitch(page).click()
  await page.reload()
  await expect(autoBuySwitch(page)).toHaveAttribute('aria-checked', 'true')
  await page.clock.runFor(1000)
  await expect(page.getByTestId('star-helper-status')).toHaveText('手伝っています')
  await expect(sparkles(page)).toHaveText('6,000')
  await expect(page.getByTestId('auto-collect-status')).toHaveText('未解放')
})

test('閉じていた時間ぶんのきらめきを受け取れて、星が育ち、二重には受け取れない', async ({ page }) => {
  await startFrom(page, { sparkles: 10, totalSparkles: 10, stage: 1, lightHandLevel: 0 })
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await closeAndReopen(page, HOUR / 2)
  await expect(page.getByTestId('offline-message')).toHaveText('おやすみ中に1,800きらめきが貯まりました')
  await expect(sparkles(page)).toHaveText('10')

  // 受け取る前に再読み込みしても、なくならず、増えもしない
  await page.reload()
  await expect(page.getByTestId('offline-message')).toContainText('1,800きらめき')
  await claimButton(page).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(sparkles(page)).toHaveText('1,810')
  await expect(page.getByTestId('celebration')).toContainText('大きな星')

  await page.reload()
  await expect(sparkles(page)).toHaveText('1,810')
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('おやすみ進行は8時間ぶんまでで、星は弱らない。Escキーで閉じても受け取れる', async ({ page }) => {
  await startFrom(page, { sparkles: 0, totalSparkles: 3000, stage: 5, lightHandLevel: 3 })
  await closeAndReopen(page, 72 * HOUR)
  await expect(page.getByTestId('offline-message')).toContainText('28,800きらめき')
  await expect(page.getByTestId('stage-level')).toHaveText('段階 5 / 5')
  await page.keyboard.press('Escape')
  await expect(sparkles(page)).toHaveText('28,800')
  expect(await readSave(page)).toMatchObject({ offlineSparkles: 0, sparkles: 28_800 })
})

test('少しの間だけ閉じても表示は出ず、保存時刻のない古いセーブデータもそのまま遊べる', async ({ page }) => {
  await startFrom(page, { version: 1, sparkles: 100, totalSparkles: 100, stage: 2, lightHandLevel: 0 })
  await closeAndReopen(page, 10_000)
  await expect(sparkles(page)).toHaveText('100')
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('開いたまま眺めていた時間は、おやすみ進行に数えない', async ({ page }) => {
  await startFrom(page, { sparkles: 100, totalSparkles: 100, stage: 2, lightHandLevel: 0 })
  await star(page).click()
  await page.clock.runFor(HOUR)
  await page.reload()
  await expect(sparkles(page)).toHaveText('101')
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('別のアプリに切り替えて戻ったときも受け取れる', async ({ page }) => {
  await startFrom(page, { sparkles: 100, totalSparkles: 100, stage: 2, lightHandLevel: 0 })
  await setHidden(page, true)
  await page.clock.setSystemTime(START.getTime() + 60_000 + HOUR)
  await setHidden(page, false)
  await expect(page.getByTestId('offline-message')).toContainText('3,600きらめき')
  await claimButton(page).click()
  await expect(sparkles(page)).toHaveText('3,700')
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
  await expect(page.getByTestId('offline-message')).toContainText('120きらめき')
})

test('裏のタブとして開かれても、おやすみ進行を二重に数えない', async ({ page }) => {
  await startFrom(page, { sparkles: 0, totalSparkles: 100, stage: 2, lightHandLevel: 0 })
  await page.addInitScript(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true })
  })
  await closeAndReopen(page, HOUR)
  await expect(page.getByTestId('offline-message')).toContainText('3,600きらめき')
  await setHidden(page, false)
  await expect(page.getByTestId('offline-message')).toContainText('3,600きらめき')
})

test('v0.3の画面が横にはみ出さない', async ({ page }, testInfo) => {
  await startFrom(page, {
    sparkles: 9999991,
    totalSparkles: 9999991,
    stage: 5,
    lightHandLevel: 2,
    totalTaps: 1234,
    starHelperOwned: true,
    starHelperOn: true,
    autoBuyTargets: { lightHand: true, starHelper: true },
  })
  const expectNoOverflow = async (selector) => {
    const { left, right, documentWidth } = await page.evaluate((selectors) => {
      const boxes = [...document.querySelectorAll(selectors)].map((el) => el.getBoundingClientRect())
      return {
        left: Math.min(...boxes.map((box) => box.left)),
        right: Math.max(...boxes.map((box) => box.right)),
        documentWidth: document.documentElement.scrollWidth,
      }
    }, selector)
    const { width } = page.viewportSize()
    expect(left).toBeGreaterThanOrEqual(0)
    expect(right).toBeLessThanOrEqual(width)
    expect(documentWidth).toBeLessThanOrEqual(width)
  }
  await page.clock.runFor(2000)
  await expect(page.getByTestId('help-pop')).toBeAttached()
  await expectNoOverflow('.header > *, .star-field, .panel, .panel *')
  await page.screenshot({ path: testInfo.outputPath('panels.png'), fullPage: true })

  await closeAndReopen(page, 72 * HOUR)
  await expect(claimButton(page)).toBeInViewport({ ratio: 1 })
  await expectNoOverflow('.offline, .offline *')
  await page.screenshot({ path: testInfo.outputPath('offline.png') })
})
