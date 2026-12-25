import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import './index.css'
import { registerServiceWorker } from './registerServiceWorker.js'

// 開いたときは、いつも星が見える先頭から始める。ブラウザに前の位置を復元させると、
// 前回と画面の中身が変わっていたときに、ずれた位置から始まることがある
window.history.scrollRestoration = 'manual'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

registerServiceWorker()
