// 開発サーバーでは古いファイルが残って紛らわしいので、ビルドした版だけで登録する
export function registerServiceWorker() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(new URL('sw.js', document.baseURI)).catch((error) => {
      // 登録できなくても、オンラインでは今までどおり遊べる
      console.warn('オフライン用の準備ができませんでした', error)
    })
  })
}
