import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import serviceWorker from './pwa/vite-plugin-service-worker.js'

export default defineConfig({
  // 相対パスにして、GitHub Pagesの /StarGrow/ でもローカルの / でも同じビルドが動くようにする
  base: './',
  plugins: [react(), serviceWorker()],
  // 3D描画（three.js）は、あとから読み込む別ファイルに分けたうえで約600KBある
  build: { chunkSizeWarningLimit: 700 },
  test: {
    include: ['src/**/*.test.js'],
  },
})
