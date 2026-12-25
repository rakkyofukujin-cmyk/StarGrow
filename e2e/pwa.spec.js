import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { extname, join } from 'node:path'
import { expect, test } from '@playwright/test'
import { ONE_PIECE, SAVE_KEY, collectAndDeliver, placePieces, sparkles } from './helpers.js'

const DIST = join(import.meta.dirname, '../dist')
const BASE = '/StarGrow/'
const TYPES = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webmanifest': 'application/manifest+json',
}

// GitHub Pagesと同じ /StarGrow/ の下でビルド結果を配る。止めれば本当のオフラインになる
let site
test.beforeEach(async () => {
  const overrides = new Map()
  const server = createServer(async (request, response) => {
    const { pathname } = new URL(request.url, 'http://localhost')
    const file = pathname.slice(BASE.length) || 'index.html'
    try {
      if (!pathname.startsWith(BASE)) throw new Error('公開範囲の外')
      const body = overrides.get(file) ?? (await readFile(join(DIST, file)))
      response.writeHead(200, { 'Content-Type': TYPES[extname(file)], 'Cache-Control': 'max-age=600' }).end(body)
    } catch {
      response.writeHead(404).end()
    }
  })
  await new Promise((resolve) => server.listen(0, 'localhost', resolve))
  site = {
    url: `http://localhost:${server.address().port}${BASE}`,
    overrides,
    stop: () =>
      new Promise((resolve) => {
        server.close(resolve)
        server.closeAllConnections()
      }),
  }
})
test.afterEach(() => site.stop())

async function openAndWaitForServiceWorker(page) {
  await page.goto(site.url)
  return page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready
    return { scope: registration.scope, script: registration.active.scriptURL }
  })
}

test('マニフェストとアイコンが /StarGrow/ の下で正しく読み込まれる', async ({ page }) => {
  await page.goto(site.url)
  const { manifestUrl, manifest, icons } = await page.evaluate(async () => {
    const manifestUrl = document.querySelector('link[rel=manifest]').href
    const manifest = await (await fetch(manifestUrl)).json()
    const sources = [
      ...manifest.icons,
      { src: document.querySelector('link[rel=apple-touch-icon]').href, sizes: '180x180', purpose: 'apple' },
    ]
    const icons = await Promise.all(
      sources.map(async ({ src, sizes, purpose }) => {
        const image = new Image()
        image.src = new URL(src, manifestUrl)
        await image.decode()
        return { purpose, sizes, actual: `${image.naturalWidth}x${image.naturalHeight}` }
      }),
    )
    return { manifestUrl, manifest, icons }
  })
  expect(manifest).toMatchObject({ name: 'ほしのたね', short_name: 'ほしのたね', display: 'standalone' })
  expect(new URL(manifest.start_url, manifestUrl).href).toBe(site.url)
  expect(new URL(manifest.scope, manifestUrl).href).toBe(site.url)
  for (const icon of icons) expect(icon.actual).toBe(icon.sizes)
  expect(icons.map(({ purpose, sizes }) => `${purpose} ${sizes}`)).toEqual([
    'any 192x192',
    'any 512x512',
    'maskable 192x192',
    'maskable 512x512',
    'apple 180x180',
  ])
})

test('iOSのホーム画面用の設定がある', async ({ page }) => {
  await page.goto(site.url)
  const meta = (name) => page.locator(`meta[name="${name}"]`)
  await expect(meta('apple-mobile-web-app-capable')).toHaveAttribute('content', 'yes')
  await expect(meta('apple-mobile-web-app-title')).toHaveAttribute('content', 'ほしのたね')
  await expect(meta('theme-color')).toHaveAttribute('content', '#0b1030')
})

test('Chromeがインストールできるアプリと判定する', async ({ page }) => {
  await openAndWaitForServiceWorker(page)
  const devtools = await page.context().newCDPSession(page)
  const { url, errors } = await devtools.send('Page.getAppManifest')
  expect(url).toBe(`${site.url}manifest.webmanifest`)
  expect(errors).toEqual([])
  const { installabilityErrors } = await devtools.send('Page.getInstallabilityErrors')
  // テスト用ブラウザは常にシークレットモードなので、その指摘だけはアプリの問題ではない
  expect(installabilityErrors.filter(({ errorId }) => errorId !== 'in-incognito')).toEqual([])
})

test('初回読み込みのあとは、オフラインでも起動して遊べて、進み具合も残る', async ({ page, context, hasTouch }) => {
  await placePieces(page, ONE_PIECE)
  expect(await openAndWaitForServiceWorker(page)).toEqual({ scope: site.url, script: `${site.url}sw.js` })
  await collectAndDeliver(page, hasTouch)
  await expect(sparkles(page)).toHaveText('1')

  await site.stop()
  await expect(page.evaluate(() => fetch('not-cached'))).rejects.toThrow()

  await page.reload()
  await expect(sparkles(page)).toHaveText('1')
  await collectAndDeliver(page, hasTouch)
  await expect(sparkles(page)).toHaveText('2')

  // アプリを閉じて開き直す
  await page.close()
  const reopened = await context.newPage()
  await placePieces(reopened, ONE_PIECE)
  const errors = []
  reopened.on('pageerror', (error) => errors.push(error.message))
  reopened.on('console', (message) => message.type() === 'error' && errors.push(message.text()))
  for (const path of ['', 'index.html', '?utm_source=homescreen']) {
    await reopened.goto(site.url + path)
    await expect(sparkles(reopened)).toHaveText('2')
  }
  // CSSも読み込まれている
  await expect(reopened.locator('.app')).toHaveCSS('display', 'flex')
  // あとから読み込む3D描画も、オフラインで使える
  await expect(reopened.locator('.field canvas')).toBeVisible()
  await collectAndDeliver(reopened, hasTouch)
  await expect(sparkles(reopened)).toHaveText('3')
  expect(errors.filter((text) => !text.includes('sw.js'))).toEqual([])
})

test('新しい版が出ると開き直したときに切り替わり、セーブデータは残る', async ({ page, context, hasTouch }) => {
  await placePieces(page, ONE_PIECE)
  await openAndWaitForServiceWorker(page)
  // Service Workerが画面を受け持つのは、2回目に開いたときから
  await page.reload()
  expect(await page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true)
  await collectAndDeliver(page, hasTouch)
  const save = await page.evaluate((key) => localStorage.getItem(key), SAVE_KEY)
  await page.evaluate(() => caches.open('another-project'))
  const [oldCache] = await page.evaluate(async () => (await caches.keys()).filter((name) => name.startsWith('stargrow-')))

  const html = await readFile(join(DIST, 'index.html'), 'utf8')
  const worker = await readFile(join(DIST, 'sw.js'), 'utf8')
  site.overrides.set('index.html', html.replace('<title>ほしのたね', '<title>ほしのたね 新版'))
  site.overrides.set('sw.js', worker.replace(oldCache.replace('stargrow-', ''), 'next'))

  // 遊んでいる間は今の版のまま、裏で準備する
  await page.evaluate(async () => (await navigator.serviceWorker.getRegistration()).update())
  await expect
    .poll(() => page.evaluate(async () => Boolean((await navigator.serviceWorker.getRegistration()).waiting)))
    .toBe(true)
  expect(await page.evaluate((name) => caches.has(name), oldCache)).toBe(true)

  await page.close()
  await expect(async () => {
    const reopened = await context.newPage()
    await reopened.goto(site.url)
    const title = await reopened.title()
    if (title !== 'ほしのたね 新版') await reopened.close()
    expect(title).toBe('ほしのたね 新版')
  }).toPass()

  const reopened = context.pages().at(-1)
  await expect(sparkles(reopened)).toHaveText('1')
  // 保存時刻（savedAt）だけは、閉じたときに新しくなる。進み具合は一切変わらない
  const [saved, restored] = [save, await reopened.evaluate((key) => localStorage.getItem(key), SAVE_KEY)].map(JSON.parse)
  expect(restored).toEqual({ ...saved, savedAt: restored.savedAt })
  expect(restored.savedAt).toBeGreaterThanOrEqual(saved.savedAt)
  await expect
    .poll(() => reopened.evaluate(async () => (await caches.keys()).sort()))
    .toEqual(['another-project', 'stargrow-next'])
})
