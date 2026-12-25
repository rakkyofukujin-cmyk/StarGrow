import { expect, test } from '@playwright/test'

const SAVE_KEY = 'stargrow.save'

const star = (page) => page.getByRole('button', { name: '星をタップ' })
const sparkles = (page) => page.getByTestId('sparkles')
const shootingStar = (page) => page.getByTestId('shooting-star')
const autoPanel = (page) => page.getByRole('region', { name: 'ちいさな流れ星' })
const autoSwitch = (page) => page.getByRole('switch', { name: '自動収集' })

async function startFrom(page, save) {
  await page.goto('/')
  await page.evaluate(([key, value]) => localStorage.setItem(key, value), [SAVE_KEY, JSON.stringify(save)])
  await page.reload()
}

// 乱数を固定する。0なら20秒後に「小さな流れ星」、0.7なら48秒後に「大きな」、0.95なら58秒後に「金の」が流れる
const fixRandom = (page, value) => page.evaluate((random) => (Math.random = () => random), value)

// 流れ星が出るまで時計を進める。画面側がタイマーを登録する前に時計が進んでしまっても
// 取り逃さないよう、予定の直前まで進めたあとは1秒ずつ確かめる
async function waitForShootingStar(page, delay) {
  await page.clock.runFor(delay - 1000)
  await expect(async () => {
    await page.clock.runFor(1000)
    await expect(shootingStar(page)).toBeAttached({ timeout: 100 })
  }).toPass({ intervals: [0], timeout: 20_000 })
}

// 流れている星の、今いる場所を実際のマウスや指で押す
async function catchStar(page, hasTouch) {
  await expect
    .poll(async () => {
      const box = await shootingStar(page).boundingBox()
      return box.x >= 0 && box.x + box.width <= page.viewportSize().width
    })
    .toBe(true)
  const box = await shootingStar(page).boundingBox()
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2]
  if (hasTouch) await page.touchscreen.tap(x, y)
  else await page.mouse.click(x, y)
}

let errors
test.beforeEach(({ page }) => {
  errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()))
})
test.afterEach(() => {
  expect(errors).toEqual([])
})

for (const [random, id, name, bonus] of [
  [0, 'small', '小さな流れ星', 20],
  [0.7, 'large', '大きな流れ星', 40],
  [0.95, 'gold', '金の流れ星', 100],
]) {
  test(`${name}をつかまえるとボーナスが入り、図鑑に記録され、再読み込みでも残る`, async ({ page, hasTouch }) => {
    await page.clock.install()
    await page.addInitScript((value) => (Math.random = () => value), random)
    await page.goto('/')
    await page.getByRole('button', { name: '図鑑' }).click()
    await expect(page.getByTestId('book-found')).toHaveText('0 / 3 種類')
    await expect(page.getByTestId(`book-${id}`)).toHaveClass('unknown')
    await expect(page.getByTestId(`book-${id}`)).toContainText('？')
    await expect(page.getByTestId(`book-${id}`)).not.toContainText(name)
    await page.getByRole('button', { name: 'とじる' }).click()

    await waitForShootingStar(page, 20_000 + random * 40_000)
    await expect(shootingStar(page)).toHaveAccessibleName(`${name}をつかまえる`)
    await catchStar(page, hasTouch)
    await expect(page.getByTestId('catch-pop')).toHaveText(`${name}+${bonus}`)
    await expect(shootingStar(page)).toHaveCount(0)
    await expect(sparkles(page)).toHaveText(String(bonus))

    for (let i = 0; i < 2; i += 1) {
      await page.getByRole('button', { name: '図鑑' }).click()
      await expect(page.getByTestId('book-found')).toHaveText('1 / 3 種類')
      await expect(page.getByTestId(`book-${id}`)).toHaveClass('found')
      await expect(page.getByTestId(`book-${id}`)).toContainText(`${name}1 回`)
      await expect(page.locator('.book li.unknown')).toHaveCount(2)
      await page.reload()
      await expect(sparkles(page)).toHaveText(String(bonus))
    }
  })
}

test('流れ星を見逃しても損はなく、また流れてくる', async ({ page }) => {
  await page.clock.install()
  await startFrom(page, { sparkles: 30, totalSparkles: 30, stage: 1, lightHandLevel: 0 })
  await fixRandom(page, 0)
  // 最初の待ち時間は固定前の乱数で決まるので、最長まで1秒ずつ待つ
  await waitForShootingStar(page, 1000)
  await page.clock.runFor(3000)
  await expect(shootingStar(page)).toHaveCount(0)
  await expect(sparkles(page)).toHaveText('30')
  await waitForShootingStar(page, 20_000)
})

test('押している間に流れ星が動いても、つかまえられる', async ({ page, hasTouch }) => {
  test.skip(hasTouch, 'マウス操作の確認')
  await page.clock.install()
  await page.addInitScript(() => (Math.random = () => 0))
  await page.goto('/')
  await waitForShootingStar(page, 20_000)
  await expect.poll(async () => (await shootingStar(page).boundingBox()).x).toBeGreaterThan(100)
  const box = await shootingStar(page).boundingBox()
  await page.mouse.move(box.x + 20, box.y + 48)
  await page.mouse.down()
  // 流れ星がカーソルから離れるまで押し続ける
  await expect.poll(async () => (await shootingStar(page).boundingBox()).x).toBeGreaterThan(box.x + 60)
  await page.mouse.up()
  await expect(sparkles(page)).toHaveText('20')
})

test('画面の端に見えている流れ星も、つかまえられる', async ({ page, hasTouch }) => {
  await page.clock.install()
  await page.addInitScript(() => (Math.random = () => 0))
  await page.goto('/')
  await waitForShootingStar(page, 20_000)
  // 左端から全体が見えたところで動きを止める
  await shootingStar(page).evaluate((element) => {
    const [flight] = element.getAnimations()
    flight.pause()
    flight.currentTime = 0
    for (let ms = 0; element.getBoundingClientRect().x < 2; ms += 5) flight.currentTime = ms
  })
  const box = await shootingStar(page).boundingBox()
  expect(box.x).toBeLessThan(10)
  if (hasTouch) await page.touchscreen.tap(box.x + 30, box.y + 48)
  else await page.mouse.click(box.x + 30, box.y + 48)
  await expect(sparkles(page)).toHaveText('20')
})

test('流れ星はキーボードでもつかまえられる', async ({ page }) => {
  await page.clock.install()
  await page.addInitScript(() => (Math.random = () => 0))
  await page.goto('/')
  await waitForShootingStar(page, 20_000)
  await shootingStar(page).focus()
  await page.keyboard.press('Enter')
  await expect(sparkles(page)).toHaveText('20')
})

test('図鑑はEscキーでも閉じられる', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: '図鑑' }).click()
  await expect(page.getByRole('dialog', { name: '流れ星の図鑑' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await star(page).click()
  await expect(sparkles(page)).toHaveText('1')
})

test('ちいさな流れ星を解放すると自動で集まり、オフで止まり、再読み込みでも状態が残る', async ({ page }) => {
  await page.clock.install()
  await startFrom(page, { sparkles: 499, totalSparkles: 499, stage: 3, lightHandLevel: 0 })
  const buy = autoPanel(page).getByRole('button')
  await expect(buy).toBeDisabled()
  await expect(page.getByTestId('auto-collect-status')).toHaveText('未解放')
  await expect(autoSwitch(page)).toHaveCount(0)
  await star(page).click()
  // 時計を止めて、時間の進みをテストだけで決める
  await page.clock.pauseAt(Date.now() + 60_000)
  await buy.click()
  await expect(sparkles(page)).toHaveText('0')
  await expect(buy).toHaveText('解放ずみ')
  await expect(page.getByTestId('auto-collect-status')).toHaveText('集めています')

  await page.clock.runFor(10_000)
  await expect(sparkles(page)).toHaveText('10')

  await autoSwitch(page).click()
  await expect(autoSwitch(page)).toHaveAttribute('aria-checked', 'false')
  await expect(page.getByTestId('auto-collect-status')).toHaveText('お休み中')
  await page.clock.runFor(10_000)
  await expect(sparkles(page)).toHaveText('10')

  await page.reload()
  await expect(autoSwitch(page)).toHaveAttribute('aria-checked', 'false')
  await page.clock.runFor(10_000)
  await expect(sparkles(page)).toHaveText('10')

  await autoSwitch(page).click()
  await page.clock.runFor(5000)
  await expect(sparkles(page)).toHaveText('15')
  await page.reload()
  await expect(autoSwitch(page)).toHaveAttribute('aria-checked', 'true')
  await expect(sparkles(page)).toHaveText('15')
  await page.clock.runFor(5000)
  await expect(sparkles(page)).toHaveText('20')
})

test('自動収集で段階が上がってもお祝いが出る', async ({ page }) => {
  await startFrom(page, { totalSparkles: 799, stage: 3, autoCollectOwned: true, autoCollectOn: true })
  await expect(page.getByTestId('celebration')).toContainText('大きな星')
})

test('自動収集が動く古いタブが、別のタブで進んだ内容を上書きしない', async ({ page, context }) => {
  await startFrom(page, { sparkles: 100, totalSparkles: 1000, stage: 4, autoCollectOwned: true, autoCollectOn: true })
  const other = await context.newPage()
  await other.goto('/')
  await other.getByRole('region', { name: 'ひかりの手' }).getByRole('button').click()
  await expect(page.getByTestId('light-hand-level')).toHaveText('Lv 1')
  const before = Number(await sparkles(page).textContent())
  await expect.poll(async () => Number(await sparkles(page).textContent())).toBeGreaterThan(before)
  await expect(other.getByTestId('light-hand-level')).toHaveText('Lv 1')
})

test('100タップで星座の加護のボーナスと演出が出て、累計タップ数が復元される', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByTestId('blessing-remaining')).toHaveText('あと 100 タップで +10 きらめき')
  for (let i = 0; i < 99; i += 1) await star(page).click()
  await expect(sparkles(page)).toHaveText('99')
  await expect(page.getByTestId('blessing')).toHaveCount(0)
  await page.reload()
  await expect(page.getByTestId('blessing-remaining')).toContainText('あと 1 タップ')

  await star(page).click()
  await expect(page.getByTestId('blessing')).toHaveText('星座の加護+10')
  await expect(page.getByTestId('gain-pop')).toHaveText('+1')
  await expect(sparkles(page)).toHaveText('110')
  await expect(page.getByTestId('total-taps')).toHaveText('累計 100 タップ')
  await expect(page.getByTestId('blessing')).toHaveCount(0)

  await page.reload()
  await expect(sparkles(page)).toHaveText('110')
  await expect(page.getByTestId('total-taps')).toHaveText('累計 100 タップ')
  await star(page).click()
  await expect(sparkles(page)).toHaveText('111')
})

test('演出が重なっても、大きな回数でも、横にはみ出さない', async ({ page, hasTouch }, testInfo) => {
  await page.clock.install()
  await page.addInitScript(() => (Math.random = () => 0.95))
  await startFrom(page, {
    sparkles: 2999,
    totalSparkles: 2999,
    stage: 4,
    lightHandLevel: 3,
    totalTaps: 9999999,
    shootingStars: { small: 1234567, large: 12, gold: 0 },
    autoCollectOwned: true,
    autoCollectOn: false,
  })
  const expectNoOverflow = async (selector) => {
    const { left, right, documentWidth } = await page.evaluate((target) => {
      const boxes = [...document.querySelectorAll(target)].map((el) => el.getBoundingClientRect())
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

  await waitForShootingStar(page, 58_000)
  await star(page).dispatchEvent('click')
  await expect(page.getByTestId('celebration')).toBeAttached()
  await expect(page.getByTestId('blessing')).toBeAttached()
  await page.waitForTimeout(700)
  await page.screenshot({ path: testInfo.outputPath('effects.png') })
  await catchStar(page, hasTouch)
  await expect(page.getByTestId('catch-pop')).toBeVisible()
  await expectNoOverflow('.header > *, .panel, .panel *, .celebration p, .blessing, .catch-pop')
  await page.waitForTimeout(400)
  await page.screenshot({ path: testInfo.outputPath('catch.png'), fullPage: true })

  await page.getByRole('button', { name: '図鑑' }).click()
  await expectNoOverflow('.book, .book *')
  await expect(page.getByRole('button', { name: 'とじる' })).toBeInViewport({ ratio: 1 })
  await page.screenshot({ path: testInfo.outputPath('book.png') })
})
