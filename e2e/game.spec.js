import { expect, test } from '@playwright/test'

const SAVE_KEY = 'stargrow.save'

const star = (page) => page.getByRole('button', { name: '星をタップ' })
const buyButton = (page) => page.getByRole('region', { name: 'ひかりの手' }).getByRole('button')

async function tapStar(page, times, hasTouch) {
  for (let i = 0; i < times; i += 1) {
    if (hasTouch) await star(page).tap()
    else await star(page).click()
  }
}

// 時間のかかる高段階は、途中まで進んだセーブデータから始める
async function startFrom(page, save) {
  await page.goto('/')
  await page.evaluate(([key, value]) => localStorage.setItem(key, value), [SAVE_KEY, JSON.stringify(save)])
  await page.reload()
}

let errors
test.beforeEach(({ page }) => {
  errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
})
test.afterEach(() => {
  expect(errors).toEqual([])
})

test('初期状態から始まり、タップで貯まって演出が出る', async ({ page, hasTouch }) => {
  await page.goto('/')
  await expect(page.getByTestId('sparkles')).toHaveText('0')
  await expect(page.getByTestId('stage-name')).toHaveText('星のたね')
  await expect(page.getByTestId('stage-remaining')).toContainText('あと 50 きらめき')
  await expect(buyButton(page)).toBeDisabled()

  await tapStar(page, 1, hasTouch)
  await expect(page.getByTestId('gain-pop')).toHaveText('+1')
  await expect(page.locator('.particle').first()).toBeAttached()
  await expect(page.getByTestId('sparkles')).toHaveText('1')
  await expect(page.getByTestId('stage-remaining')).toContainText('あと 49 きらめき')
  await expect(page.getByTestId('gain-pop')).toHaveCount(0)
})

test('最初から遊んで、段階が上がり、ひかりの手を買い、再読み込みで復元される', async ({ page, hasTouch }) => {
  await page.goto('/')
  await tapStar(page, 49, hasTouch)
  await expect(page.getByTestId('stage-level')).toHaveText('段階 1 / 5')
  await expect(page.getByTestId('celebration')).toHaveCount(0)

  await tapStar(page, 1, hasTouch)
  await expect(page.getByTestId('celebration')).toContainText('ちび星')
  await expect(page.getByTestId('stage-level')).toHaveText('段階 2 / 5')
  await expect(page.locator('.star')).toHaveAttribute('data-stage', '2')
  await expect(page.getByTestId('celebration')).toHaveCount(0)

  await buyButton(page).click()
  await expect(page.getByTestId('light-hand-level')).toHaveText('Lv 1')
  await expect(page.getByTestId('sparkles')).toHaveText('0')
  await expect(page.getByTestId('stage-level')).toHaveText('段階 2 / 5')

  await tapStar(page, 3, hasTouch)
  await expect(page.getByTestId('gain-pop').last()).toHaveText('+2')
  await expect(page.getByTestId('sparkles')).toHaveText('6')

  await page.reload()
  await expect(page.getByTestId('sparkles')).toHaveText('6')
  await expect(page.getByTestId('stage-level')).toHaveText('段階 2 / 5')
  await expect(page.getByTestId('stage-remaining')).toContainText('あと 144 きらめき')
  await expect(page.getByTestId('light-hand-level')).toHaveText('Lv 1')
  await expect(page.getByTestId('celebration')).toHaveCount(0)
  await tapStar(page, 1, hasTouch)
  await expect(page.getByTestId('sparkles')).toHaveText('8')
})

for (const [total, stage, name] of [
  [199, 3, '若い星'],
  [799, 4, '大きな星'],
  [2999, 5, '輝く星'],
]) {
  test(`累計${total + 1}で段階${stage}「${name}」に育つ`, async ({ page, hasTouch }) => {
    await startFrom(page, { sparkles: 0, totalSparkles: total, stage: stage - 1, lightHandLevel: 0 })
    await expect(page.getByTestId('stage-level')).toHaveText(`段階 ${stage - 1} / 5`)
    await tapStar(page, 1, hasTouch)
    await expect(page.getByTestId('celebration')).toContainText(name)
    await expect(page.getByTestId('stage-level')).toHaveText(`段階 ${stage} / 5`)
    await expect(page.locator('.star')).toHaveAttribute('data-stage', String(stage))
  })
}

test('ひかりの手を最大まで買える', async ({ page, hasTouch }) => {
  await startFrom(page, { sparkles: 1000, totalSparkles: 1050, stage: 4, lightHandLevel: 1 })
  await buyButton(page).click()
  await expect(page.getByTestId('sparkles')).toHaveText('800')
  await buyButton(page).click()
  await expect(page.getByTestId('sparkles')).toHaveText('0')
  await expect(page.getByTestId('light-hand-level')).toHaveText('Lv 3')
  await expect(buyButton(page)).toBeDisabled()
  await expect(buyButton(page)).toHaveText('最大レベル')
  await tapStar(page, 1, hasTouch)
  await expect(page.getByTestId('sparkles')).toHaveText('8')
})

test('壊れたセーブデータでも初期状態で遊べる', async ({ page, hasTouch }) => {
  await page.goto('/')
  await page.evaluate((key) => localStorage.setItem(key, '{broken'), SAVE_KEY)
  await page.reload()
  await expect(page.getByTestId('sparkles')).toHaveText('0')
  await tapStar(page, 1, hasTouch)
  await expect(page.getByTestId('sparkles')).toHaveText('1')
})

test('保存できない環境では知らせて、遊びは続けられる', async ({ page, hasTouch }) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw new Error('QuotaExceededError')
    }
  })
  await page.goto('/')
  await tapStar(page, 1, hasTouch)
  await expect(page.getByRole('alert')).toContainText('保存できませんでした')
  await expect(page.getByTestId('sparkles')).toHaveText('1')
})

test('キーボードでも星を育てられる', async ({ page }) => {
  await page.goto('/')
  await star(page).focus()
  await page.keyboard.press('Enter')
  await page.keyboard.press('Space')
  await expect(page.getByTestId('sparkles')).toHaveText('2')
})

test('放置しても自動では増えない', async ({ page, hasTouch }) => {
  await page.clock.install()
  await startFrom(page, { sparkles: 500, totalSparkles: 500, stage: 3, lightHandLevel: 3 })
  await tapStar(page, 1, hasTouch)
  await page.clock.runFor('01:00:00')
  await expect(page.getByTestId('sparkles')).toHaveText('508')
})

test('横にはみ出さず、星と購入ボタンが画面内に収まる', async ({ page, hasTouch }, testInfo) => {
  for (const save of [
    { sparkles: 0, totalSparkles: 0, stage: 1, lightHandLevel: 0 },
    { sparkles: 9999991, totalSparkles: 9999991, stage: 5, lightHandLevel: 2 },
  ]) {
    await startFrom(page, save)
    await tapStar(page, 1, hasTouch)
    const viewport = page.viewportSize()
    const contentWidth = await page.evaluate(() => {
      const items = [...document.querySelectorAll('.header > *, .star-field, .panel, .panel *')]
      return {
        left: Math.min(...items.map((el) => el.getBoundingClientRect().left)),
        right: Math.max(...items.map((el) => el.getBoundingClientRect().right)),
        document: document.documentElement.scrollWidth,
      }
    })
    expect(contentWidth.left).toBeGreaterThanOrEqual(0)
    expect(contentWidth.right).toBeLessThanOrEqual(viewport.width)
    expect(contentWidth.document).toBeLessThanOrEqual(viewport.width)
    await expect(star(page)).toBeInViewport({ ratio: 1 })
    await expect(buyButton(page)).toBeInViewport({ ratio: 1 })
    await page.screenshot({ path: testInfo.outputPath(`stage-${save.stage}.png`) })
  }
})
