// 描画が間に合わない端末では、3Dの画面の細かさ（1pxを何倍に細かく描くか）を自動で下げて、なめらかさを保つ。
const FRAMES = 45
const SLOW_SEC = 1 / 40
const STEP = 0.75
// 画面を切り替えていた間など、止まっていたコマは数えない
const PAUSE_SEC = 0.25

// 画面の細かさの上限。景色が細かくなったぶんスマホで重くならないよう、控えめにする
const MAX_RATIO = 1.5
// GPUがなく、計算だけで描く環境での細かさ
const SOFTWARE_RATIO = 0.7

// 描き方の初期設定。GPUのない環境では、描く時間が何倍にもなるので、細かさを下げ、
// 斜めの線をなめらかにする処理（antialias）もやめる
export function renderSettings(devicePixelRatio, rendererName) {
  const software = /swiftshader|llvmpipe|softpipe|basic render/i.test(rendererName)
  return {
    antialias: !software,
    pixelRatio: software ? SOFTWARE_RATIO : Math.min(devicePixelRatio, MAX_RATIO),
  }
}

const median = (values) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)]

// 毎コマ、時刻（秒）を渡すと、いま使う細かさを返す。1より粗くはしない
export function createResolution(ratio) {
  let current = ratio
  let last = null
  let intervals = []
  // 直前に下げたときの、下げる前の細かさと、そのときの1コマの長さ
  let lowered = null
  let settled = ratio <= 1

  return (now) => {
    const interval = last === null ? 0 : now - last
    last = now
    if (settled || interval <= 0 || interval > PAUSE_SEC) return current
    intervals.push(interval)
    if (intervals.length < FRAMES) return current

    const length = median(intervals)
    intervals = []
    if (lowered && length > lowered.length * 0.92) {
      // 下げても速くならないなら、遅い原因は細かさではない（省電力で30コマに抑えられているなど）
      current = lowered.ratio
      settled = true
    } else if (length > SLOW_SEC && current > 1) {
      lowered = { ratio: current, length }
      current = Math.max(1, current * STEP)
    } else {
      lowered = null
    }
    return current
  }
}
