import { expect, test } from '@playwright/test'
import { CONTROLS } from '../src/game/balance.js'
import {
  ONE_PIECE,
  buyButton,
  buySkillOnce,
  carry,
  catchStar,
  closeDialog,
  collectAndDeliverPaused,
  collectOne,
  deliver,
  expectNoOverflow,
  field,
  lookAround,
  passSeconds,
  placePieces,
  readNumber,
  readSave,
  shootingStar,
  shop,
  shopButton,
  sparkles,
  startFrom,
  startPaused,
  startWalking,
  waitForShootingStar,
  walkFor,
  warp,
  watchErrors,
} from './helpers.js'

const RICH = { version: 2, sparkles: 1000, totalSparkles: 1000, skills: {} }
const carryNote = (page) => page.getByTestId('carry-note')

// ショップの前に立つ
async function goToShop(page) {
  await warp(page)
  await page.clock.runFor(50)
  await expect(shopButton(page)).toBeVisible()
}

async function buyItem(page, name) {
  await shopButton(page).click()
  await buyButton(page, name).click()
  await closeDialog(page)
}

watchErrors(test)

test.describe('一人称視点', () => {
  for (const [name, radians, place] of [
    ['右', Math.PI / 2, [5, 0]],
    ['左', -Math.PI / 2, [-5, 0]],
    ['うしろ', Math.PI, [0, 5]],
  ]) {
    test(`${name}を向いて前へ歩くと、そちらのかけらを拾える`, async ({ page, hasTouch }) => {
      await placePieces(page, [place])
      await startPaused(page, { sparkles: 0 })
      // 流れ星の上から見回し始めると、星をつかまえる操作になる。流れ去るのを待つ
      await passSeconds(page, 4)
      await expect(shootingStar(page)).toHaveCount(0)
      await lookAround(page, radians, hasTouch)
      await walkFor(page, 'up', 1100, hasTouch)
      await expect(carry(page)).toHaveText('1 / 30')
    })
  }

  test('向きを変えずに前へ歩いても、横のかけらは拾えない', async ({ page, hasTouch }) => {
    await placePieces(page, [[5, 0]])
    await startPaused(page, { sparkles: 0 })
    await walkFor(page, 'up', 1100, hasTouch)
    await expect(carry(page)).toHaveText('0 / 30')
  })

  test('PCでは、クリックするとカーソルが消え、動かすだけで見回せて、スキルを開くと戻る', async ({ page, hasTouch }) => {
    test.skip(hasTouch, 'マウス操作の確認')
    const locked = () => page.evaluate(() => document.pointerLockElement?.className ?? null)
    await placePieces(page, [[5, 0]])
    await startPaused(page, { sparkles: 0 })
    await expect(page.locator('.field canvas')).toBeVisible()
    const box = await field(page).boundingBox()
    const [x, y] = [box.x + 200, box.y + 200]
    await page.evaluate(() => {
      const block = (event) => document.pointerLockElement && event.isTrusted && event.stopImmediatePropagation()
      window.addEventListener('pointermove', block, true)
    })
    await page.mouse.click(x, y)
    await expect.poll(locked).toBe('field')
    // カーソルを消している間、画面のないテスト用ブラウザは、原点へ戻る偽の移動を混ぜることがある。
    // そこで、ここだけはブラウザからの移動を止め、移動量を決めたイベントを送る（実際の入力での見回しは、ドラッグのテストで確かめる）
    await field(page).evaluate((element, movementX) => {
      element.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerType: 'mouse', movementX }))
    }, Math.PI / 2 / CONTROLS.mouseLook)
    await walkFor(page, 'up', 1100, hasTouch)
    await expect(carry(page)).toHaveText('1 / 30')
    await page.keyboard.press('q')
    await expect(page.getByRole('dialog', { name: 'スキル' })).toBeVisible()
    await expect.poll(locked).toBeNull()
  })

  test('PCでは、カーソルが消えている間も、クリックで流れ星をつかまえられる', async ({ page, hasTouch }) => {
    test.skip(hasTouch, 'マウス操作の確認')
    await page.clock.install()
    await page.addInitScript(() => (Math.random = () => 0))
    await page.goto('/')
    await expect(page.locator('.field canvas')).toBeVisible()
    const box = await field(page).boundingBox()
    await page.mouse.click(box.x + 200, box.y + 200)
    await expect.poll(() => page.evaluate(() => document.pointerLockElement !== null)).toBe(true)
    await waitForShootingStar(page, 20_000)
    await page.mouse.down()
    await page.mouse.up()
    await expect(sparkles(page)).toHaveText('20')
    await expect(shootingStar(page)).toHaveCount(0)
  })

  test('スマホでは、左で歩きながら右で見回せる', async ({ page, hasTouch }) => {
    test.skip(!hasTouch, 'タッチ操作の確認')
    await placePieces(page, [[5, 0]])
    await startPaused(page, { sparkles: 0 })
    await expect(page.locator('.field canvas')).toBeVisible()
    const box = await field(page).boundingBox()
    const devtools = await page.context().newCDPSession(page)
    const touch = (type, touchPoints) => devtools.send('Input.dispatchTouchEvent', { type, touchPoints })
    const stickStart = { x: box.x + 70, y: box.y + 250, id: 1 }
    const stickUp = { ...stickStart, y: stickStart.y - 60 }
    const lookStart = { x: box.x + 190, y: box.y + 200, id: 2 }
    await touch('touchStart', [stickStart])
    await touch('touchStart', [stickStart, lookStart])
    // 右へ90度（1pxで0.007ラジアン）向けてから、前へ歩く
    const lookEnd = { ...lookStart, x: lookStart.x + 112 }
    await touch('touchMove', [stickStart, { ...lookStart, x: lookStart.x + 60 }])
    await touch('touchMove', [stickStart, lookEnd])
    const lookFar = { ...lookEnd, x: lookStart.x + 224 }
    await touch('touchMove', [stickUp, lookFar])
    await expect(page.getByTestId('stick')).toBeVisible()
    await page.clock.runFor(1100)
    await touch('touchEnd', [])
    await expect(page.getByTestId('stick')).toHaveCount(0)
    await expect(carry(page)).toHaveText('1 / 30')
  })
})

test.describe('納品', () => {
  test('持てる数がいっぱいになると拾えず、納品するとまた拾える', async ({ page, hasTouch }) => {
    await placePieces(page, [[4, 0], [4.1, 0]])
    await startFrom(page, { ...RICH, sparkles: 0, carriedPieces: 29, carriedSparkles: 29 })
    await expect(carry(page)).toHaveText('29 / 30')
    await expect(carryNote(page)).toBeEmpty()
    // 2個並んでいても、1個しか拾えない
    await collectOne(page, hasTouch)
    await expect(carry(page)).toHaveText('30 / 30')
    await expect(carryNote(page)).toHaveText('いっぱい！ ショップで納品しよう')
    let stop = await startWalking(page, 'right', hasTouch)
    await page.waitForTimeout(700)
    await stop()
    await expect(page.getByTestId('total-pieces')).toHaveText('累計 1 個')

    // 開き直しても、袋の中身は残る
    await page.reload()
    await expect(carry(page)).toHaveText('30 / 30')
    await expect(sparkles(page)).toHaveText('0')
    stop = await startWalking(page, 'right', hasTouch)
    await page.waitForTimeout(700)
    await stop()
    await expect(page.getByTestId('total-pieces')).toHaveText('累計 1 個')
    await deliver(page, hasTouch)
    await expect(page.getByTestId('delivery')).toHaveText('30個を納品+30')
    await expect(sparkles(page)).toHaveText('30')

    await page.reload()
    stop = await startWalking(page, 'right', hasTouch)
    await expect(carry(page)).toHaveText('2 / 30')
    await stop()
  })

  test('大きな袋を買うと、持てる数が増える', async ({ page, hasTouch }) => {
    await placePieces(page, ONE_PIECE)
    await startPaused(page, { ...RICH, carriedPieces: 30, carriedSparkles: 30 })
    await walkFor(page, 'right', 700, hasTouch)
    await expect(carry(page)).toHaveText('30 / 30')
    await buySkillOnce(page, '大きな袋', 'carry', '持てる数 45個 → 次は 60個')
    await walkFor(page, 'right', 100, hasTouch)
    await expect(carry(page)).toHaveText('31 / 45')
  })

  test('袋がいっぱいでも、自動で集めたかけらはそのまま使える', async ({ page }) => {
    await startPaused(page, { ...RICH, sparkles: 0, carriedPieces: 30, carriedSparkles: 30, autoCollectOwned: true })
    const before = await readNumber(sparkles(page))
    await passSeconds(page, 5)
    await expect(sparkles(page)).toHaveText(String(before + 5))
    await expect(carry(page)).toHaveText('30 / 30')
  })
})

test.describe('ショップのアイテム', () => {
  test('ショップは近くにいるときだけ開け、7種類が並び、横にはみ出さない', async ({ page }, testInfo) => {
    // ワープ先で偶然かけらを拾い、手持ちが変わらないようにする
    await placePieces(page, ONE_PIECE)
    await startPaused(page, { ...RICH, items: { warp: 1 } })
    await expect(shopButton(page)).toHaveCount(0)
    await page.keyboard.press('e')
    await expect(shop(page)).toHaveCount(0)
    await goToShop(page)
    await expect(page.getByRole('button', { name: /ワープの星を使う/ })).toHaveCount(0)
    await page.keyboard.press('e')
    await expect(shop(page).getByRole('listitem')).toHaveCount(7)
    await expectNoOverflow(page, '.shop, .shop *')
    await expect(page.getByRole('button', { name: 'とじる' })).toBeInViewport({ ratio: 1 })
    await page.screenshot({ path: testInfo.outputPath('shop.png') })
    await buyButton(page, '大きなカゴ').click()
    await expect(page.getByTestId('shop-sparkles')).toHaveText('975')
    await expect(buyButton(page, '大きなカゴ')).toBeDisabled()
  })

  test('星の磁石を買うと、離れたかけらが寄ってきて、時間がたつと切れる', async ({ page }) => {
    // ワープ先からおよそ3.5離れた場所。ふだんの範囲1.2では届かない
    const place = [[-1.2, -7]]
    await placePieces(page, place)
    await startPaused(page, { ...RICH, items: { warp: 1 } })
    await goToShop(page)
    await page.clock.runFor(1500)
    await expect(page.getByTestId('total-pieces')).toHaveText('累計 0 個')
    await buyItem(page, '星の磁石')
    await expect(page.getByTestId('effect-magnet')).toContainText('星の磁石')
    await page.clock.runFor(1500)
    await expect(page.getByTestId('total-pieces')).toHaveText('累計 1 個')
    await passSeconds(page, 60)
    await expect(page.getByTestId('effect-magnet')).toHaveCount(0)
  })

  test('ダッシュの羽を買うと、同じ時間で遠くまで歩ける', async ({ page, hasTouch }) => {
    await placePieces(page, [[8, 0]])
    await startPaused(page, RICH)
    await walkFor(page, 'right', 900, hasTouch)
    await expect(carry(page)).toHaveText('0 / 30')
    await startFromSaveWith(page, { dash: 30 })
    await walkFor(page, 'right', 900, hasTouch)
    await expect(carry(page)).toHaveText('1 / 30')
  })

  test('流れ星の笛を買ってショップをとじると、すぐに流れ星が流れる', async ({ page, hasTouch }) => {
    // ワープ先で偶然かけらを拾い、手持ちが変わらないようにする
    await placePieces(page, ONE_PIECE)
    await startPaused(page, { ...RICH, items: { warp: 1 } })
    await goToShop(page)
    // 時計を進めて止める間に自然に流れた星があれば、流れ去るのを待つ
    await passSeconds(page, 4)
    await expect(shootingStar(page)).toHaveCount(0)
    await buyItem(page, '流れ星の笛')
    await page.clock.runFor(50)
    await expect(shootingStar(page)).toBeAttached()
    await expect(sparkles(page)).toHaveText('960')
    expect((await readSave(page)).items.whistle).toBe(0)
    await catchStar(page, hasTouch)
    await expect(page.getByTestId('catch-pop')).toBeAttached()
  })

  for (const [name, id] of [['ひかりのコンパス', 'glow'], ['星のランタン', 'lantern']]) {
    test(`${name}を買うと、フィールドの見え方が変わる`, async ({ page }, testInfo) => {
      // 動きを止めて、画面の違いがアイテムの効果だけになるようにする
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await placePieces(page, [[7.5, -12.5], [8, -12]])
      await startPaused(page, { ...RICH, items: { warp: 1 } })
      await goToShop(page)
      const canvas = page.locator('.field canvas')
      // 画面の文字は隠し、3Dの明るさの合計だけを比べる
      const brightness = async (file) => {
        const image = await canvas.screenshot({
          path: testInfo.outputPath(file),
          style: '.field > :not(.field-canvas), .field-menu, .field-actions, .shooting-stars { visibility: hidden }',
        })
        return page.evaluate(async (base64) => {
          const picture = new Image()
          picture.src = `data:image/png;base64,${base64}`
          await picture.decode()
          const copy = document.createElement('canvas')
          ;[copy.width, copy.height] = [picture.width, picture.height]
          const context = copy.getContext('2d')
          context.drawImage(picture, 0, 0)
          const { data } = context.getImageData(0, 0, copy.width, copy.height)
          return data.reduce((sum, value, i) => (i % 4 === 3 ? sum : sum + value), 0) / (copy.width * copy.height)
        }, image.toString('base64'))
      }
      await page.clock.runFor(1700)
      const before = await brightness('before.png')
      expect(await brightness('same.png')).toBeCloseTo(before, 3)
      await buyItem(page, name)
      await page.clock.runFor(100)
      await expect(page.getByTestId(`effect-${id}`)).toBeVisible()
      expect(await brightness('after.png')).toBeGreaterThan(before + 0.2)
    })
  }

  test('ワープの星は、買っておくと、離れた場所からひとっとびで納品できる', async ({ page, hasTouch }) => {
    await placePieces(page, ONE_PIECE)
    await startPaused(page, { ...RICH, items: { warp: 1 } })
    await goToShop(page)
    for (let i = 0; i < 2; i += 1) await buyItem(page, 'ワープの星')
    await expect(sparkles(page)).toHaveText('970')
    await page.reload()
    await walkFor(page, 'right', 700, hasTouch)
    await expect(carry(page)).toHaveText('1 / 30')
    await expect(page.getByRole('button', { name: 'ワープの星を使う（2）' })).toBeVisible()
    await page.keyboard.press('r')
    await page.clock.runFor(50)
    await expect(sparkles(page)).toHaveText('971')
    expect((await readSave(page)).items.warp).toBe(1)
  })

  test('大きなカゴがあると多く持てて、多く納品すると使い終わる', async ({ page, hasTouch }) => {
    await placePieces(page, ONE_PIECE)
    await startPaused(page, { ...RICH, sparkles: 0, carriedPieces: 30, carriedSparkles: 30, items: { basket: 1 } })
    await expect(carry(page)).toHaveText('30 / 90')
    // 流れ星の上からドラッグを始めると、星をつかまえる操作になる。流れ去るのを待つ
    await passSeconds(page, 4)
    await expect(shootingStar(page)).toHaveCount(0)
    await collectAndDeliverPaused(page, hasTouch)
    await expect(sparkles(page)).toHaveText('31')
    await expect(carry(page)).toHaveText('0 / 30')
  })
})

test('v0.6のセーブデータを開くと、Lv 10のアイテムはスキルLv 5になり、差額が返る', async ({ page }) => {
  await startFrom(page, {
    version: 1, sparkles: 100, totalSparkles: 900_000_000, stage: 19, lightHandLevel: 9, totalPieces: 500,
    shop: { speed: 6, fieldPieces: 3, crown: 1 }, autoBuyTargets: { speed: true, crown: true },
  })
  // すばやい足のLv 6（1,500,000）と、加護の冠のLv 1（1,200）
  await expect(sparkles(page)).toHaveText('1,501,300')
  await expect(page.getByTestId('stage-level')).toHaveText('段階 19 / 20')
  await expect(page.getByRole('checkbox', { name: 'すばやい足' })).toBeChecked()
  await page.getByRole('button', { name: 'スキル', exact: true }).click()
  await expect(page.getByTestId('skill-level-speed')).toHaveText('Lv 5 / 5')
  await expect(page.getByTestId('skill-level-fieldPieces')).toHaveText('Lv 3 / 5')
})

// いまのセーブデータの袋を空にし、アイテムを持たせて開き直す
async function startFromSaveWith(page, items) {
  await page.evaluate((value) => {
    const save = JSON.parse(localStorage.getItem('stargrow.save'))
    localStorage.setItem('stargrow.save', JSON.stringify({ ...save, items: value }))
  }, items)
  await page.reload()
}
