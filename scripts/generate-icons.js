// public/favicon.svg からホーム画面用のPNGアイコンを作る（npm run icons）
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'

const publicFile = (path) => fileURLToPath(new URL(`../public/${path}`, import.meta.url))
const rounded = readFileSync(publicFile('favicon.svg'), 'utf8')
// OS側で角を丸めるアイコンは、背景を端まで塗る
const fullBleed = rounded.replace(' rx="7"', '')

const icons = [
  ['icons/icon-192.png', 192, rounded],
  ['icons/icon-512.png', 512, rounded],
  ['icons/maskable-192.png', 192, fullBleed],
  ['icons/maskable-512.png', 512, fullBleed],
  ['icons/apple-touch-icon.png', 180, fullBleed],
]

const browser = await chromium.launch()
const page = await browser.newPage()
for (const [path, size, svg] of icons) {
  await page.setViewportSize({ width: size, height: size })
  await page.setContent(`<style>body{margin:0}svg{display:block;width:100vw;height:100vh}</style>${svg}`)
  await page.screenshot({ path: publicFile(path), omitBackground: true })
}
await browser.close()
