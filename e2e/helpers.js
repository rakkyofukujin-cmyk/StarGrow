import { expect } from '@playwright/test'
import { CONTROLS, FIELD } from '../src/game/balance.js'

export const SAVE_KEY = 'stargrow.save'

export const field = (page) => page.getByRole('application', { name: /星空のフィールド/ })
// sparkles は納品ずみの使えるかけら、carry は袋の中身（「持っている数 / 持てる数」）
export const sparkles = (page) => page.getByTestId('sparkles')
export const carry = (page) => page.getByTestId('carry')
export const panel = (page, name) => page.getByRole('region', { name, exact: true })
export const shootingStar = (page) => page.getByTestId('shooting-star')
export const shop = (page) => page.getByRole('dialog', { name: 'ショップ' })
export const shopButton = (page) => page.getByRole('button', { name: 'ショップで買い物' })
export const skills = (page) => page.getByRole('dialog', { name: 'スキル' })
export const openSkills = (page) => page.getByRole('button', { name: 'スキル', exact: true }).click()
// 閉じたことがアプリに伝わる（ダイアログが画面から消える）まで待つ。それより前に押したキーは、
// まだ操作を止めている間なので受け付けられない。本物のキーボードと違い、押し続けても繰り返し入力されない
export async function closeDialog(page) {
  await page.getByRole('button', { name: 'とじる' }).click()
  await expect(page.locator('dialog')).toHaveCount(0)
}
export const buyButton = (page, name) => page.getByRole('dialog').getByRole('listitem', { name }).getByRole('button')
export const lightHandButton = (page) => panel(page, 'ひかりの手').getByRole('button')
export const readSave = (page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), SAVE_KEY)
export const readNumber = async (locator) => Number((await locator.textContent()).replace(/[^0-9]/g, ''))

export async function writeSave(page, save) {
  await page.evaluate(([key, value]) => localStorage.setItem(key, value), [SAVE_KEY, JSON.stringify(save)])
}

export async function startFrom(page, save) {
  await page.goto('/')
  await writeSave(page, save)
  await page.reload()
}

// ページを開いたときのかけらの場所を places（[x, z] の配列。主人公は [0, 0] から始まる）に決める。
// アプリには手を加えず、場所を決める乱数だけを差し替える。残りのかけらと、拾ったあとに現れるかけらは、
// 主人公から遠い左奥（およそ [-11, 0]）に集まる
export async function placePieces(page, places) {
  const values = places.flatMap(([x, z]) => {
    const angle = Math.atan2(z, x)
    return [((angle + 2 * Math.PI) % (2 * Math.PI)) / (2 * Math.PI), (Math.hypot(x, z) / FIELD.radius) ** 2]
  })
  await page.addInitScript((queue) => {
    const rest = [...queue]
    const original = Math.random
    // 画面を作る準備でReactも乱数を使うので、フィールドができてから差し替える
    Math.random = () => (document.querySelector('.field') ? (rest.shift() ?? 0.5) : original())
  }, values)
}

// 歩き始め、止まるための関数を返す。スマホ幅では実際のタッチのドラッグ、PC幅ではWASDを使う
const DIRECTIONS = { right: ['d', 1, 0], left: ['a', -1, 0], up: ['w', 0, -1], down: ['s', 0, 1] }
export async function startWalking(page, direction, hasTouch) {
  const [key, dx, dy] = DIRECTIONS[direction]
  // 開いた直後の、まだ操作を受け付けていない間に押してしまわないようにする
  await expect(page.locator('.field canvas')).toBeVisible()
  if (!hasTouch) {
    await page.keyboard.down(key)
    return () => page.keyboard.up(key)
  }
  const box = await field(page).boundingBox()
  // 左半分のドラッグで歩く
  const [x, y] = [box.x + box.width * 0.25, box.y + box.height * 0.6]
  const devtools = await page.context().newCDPSession(page)
  const touch = (type, touchPoints) => devtools.send('Input.dispatchTouchEvent', { type, touchPoints })
  await touch('touchStart', [{ x, y }])
  await touch('touchMove', [{ x: x + dx * 30, y: y + dy * 30 }])
  await touch('touchMove', [{ x: x + dx * 60, y: y + dy * 60 }])
  return () => touch('touchEnd', [])
}

// 右の4の距離にひとつだけ置いたかけら（ONE_PIECE）を拾って止まる
export const ONE_PIECE = [[4, 0]]
export async function collectOne(page, hasTouch) {
  const before = await readNumber(page.getByTestId('total-pieces'))
  const stop = await startWalking(page, 'right', hasTouch)
  await expect.poll(() => readNumber(page.getByTestId('total-pieces')), { intervals: [50] }).toBe(before + 1)
  await stop()
}

// ONE_PIECE を拾った場所から、奥のショップまで歩いて納品する
export async function deliver(page, hasTouch) {
  const stop = await startWalking(page, 'up', hasTouch)
  await expect(carry(page)).toHaveText(/^0 \//)
  await stop()
}

export async function collectAndDeliver(page, hasTouch) {
  await collectOne(page, hasTouch)
  await deliver(page, hasTouch)
}

// 時計を止めているときに、ONE_PIECE を拾って納品する
export async function collectAndDeliverPaused(page, hasTouch) {
  await walkFor(page, 'right', 700, hasTouch)
  await walkFor(page, 'up', 1200, hasTouch)
}

// 右へ radians だけ見回す（マイナスなら左）。PC幅ではマウス、スマホ幅では画面の右半分のタッチのドラッグを使う
export async function lookAround(page, radians, hasTouch) {
  await expect(page.locator('.field canvas')).toBeVisible()
  const box = await field(page).boundingBox()
  const y = box.y + box.height * 0.6
  const perDrag = 100
  let rest = radians / (hasTouch ? CONTROLS.touchLook : CONTROLS.mouseLook)
  const devtools = hasTouch && (await page.context().newCDPSession(page))
  const touch = (type, touchPoints) => devtools.send('Input.dispatchTouchEvent', { type, touchPoints })
  while (Math.abs(rest) > 0.5) {
    const dx = Math.sign(rest) * Math.min(perDrag, Math.abs(rest))
    const from = box.x + box.width * 0.75 - dx / 2
    if (hasTouch) {
      await touch('touchStart', [{ x: from, y }])
      await touch('touchMove', [{ x: from + dx, y }])
      await touch('touchEnd', [])
    } else {
      await page.mouse.move(from, y)
      await page.mouse.down()
      await page.mouse.move(from + dx, y, { steps: 4 })
      await page.mouse.up()
    }
    rest -= dx
  }
}

// ワープの星を使って、ショップの前へ行く
export async function warp(page) {
  await page.getByRole('button', { name: /ワープの星を使う/ }).click()
}

// 時計を止めている（page.clock.pauseAt のあとの）ときに、ms のあいだ歩く
export async function walkFor(page, direction, ms, hasTouch) {
  const stop = await startWalking(page, direction, hasTouch)
  await page.clock.runFor(ms)
  await stop()
}

// 1秒ごとの自動処理を seconds 回ぶん進める。1/60秒ごとの3D描画は、確認に関係ないので省く
export async function passSeconds(page, seconds) {
  for (let i = 0; i < seconds; i += 1) await page.clock.fastForward(1000)
}

// 流れ星が出るまで時計を進める。先に時計を止めておき、遅い環境でも、出たあとに時計が勝手に進んで
// 飛び去らないようにする。流れる動き（CSS）は止まらない
export async function waitForShootingStar(page, delay) {
  // 3Dの描画を1コマずつ進めると時間がかかるので、待つだけの間は早送りする
  const skip = Math.max(delay - 2000, 1000)
  await page.clock.pauseAt(await page.evaluate((ms) => Date.now() + ms, skip))
  // 画面側がタイマーを登録する前に時計が進んでしまっても取り逃さないよう、あとは1秒ずつ確かめる
  await expect(async () => {
    await page.clock.fastForward(1000)
    await expect(shootingStar(page)).toBeAttached({ timeout: 100 })
  }).toPass({ intervals: [0], timeout: 20_000 })
}

// 流れている星の、今いる場所を実際のマウスや指で押す
export async function catchStar(page, hasTouch) {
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

export async function expectNoOverflow(page, selector) {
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

// ブラウザのエラーが出ていないことを、各テストの最後に確かめる
export function watchErrors(test) {
  let errors
  test.beforeEach(({ page }) => {
    errors = []
    page.on('pageerror', (error) => errors.push(error.message))
    page.on('console', (message) => message.type() === 'error' && errors.push(message.text()))
  })
  test.afterEach(() => {
    expect(errors).toEqual([])
  })
}

// どのスキルも、少なくともLv 1は買える手持ち
export const RICH = { sparkles: 100_000, totalSparkles: 100_000 }

// 時計を止めて始め、時間の進みをテストだけで決める
export async function startPaused(page, save) {
  await page.clock.install()
  await startFrom(page, save)
  await page.clock.pauseAt(Date.now() + 60_000)
}

// スキルをひとつ買って、効果の表示を確かめて閉じる
export async function buySkillOnce(page, name, id, effect) {
  await openSkills(page)
  await buyButton(page, name).click()
  await expect(page.getByTestId(`skill-level-${id}`)).toHaveText('Lv 1 / 5')
  await expect(page.getByTestId(`skill-effect-${id}`)).toHaveText(effect)
  await closeDialog(page)
}
