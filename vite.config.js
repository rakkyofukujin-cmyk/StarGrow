import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import serviceWorker from './pwa/vite-plugin-service-worker.js'

export default defineConfig({
  // 相対パスにして、GitHub Pagesの /StarGrow/ でもローカルの / でも同じビルドが動くようにする
  base: './',
  plugins: [react(), serviceWorker()],
  test: {
    include: ['src/**/*.test.js'],
  },
})
