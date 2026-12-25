import { defineConfig } from '@playwright/test'

const PORT = 4173

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  // GPUのない環境では3Dの描画に時間がかかる
  timeout: 60_000,
  use: { baseURL: `http://localhost:${PORT}` },
  // スマートフォン幅とPC幅の両方で全テストを実行する
  projects: [
    {
      name: 'mobile-375',
      use: { browserName: 'chromium', viewport: { width: 375, height: 667 }, hasTouch: true, isMobile: true },
    },
    {
      name: 'desktop-1000',
      use: { browserName: 'chromium', viewport: { width: 1000, height: 800 } },
    },
  ],
  webServer: {
    command: `npm run build && npm run preview -- --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
  },
})
