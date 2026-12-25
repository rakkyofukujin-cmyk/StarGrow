import { useEffect, useRef, useState } from 'react'

// スティックを最大まで倒したことになる距離と、指のふるえを無視する距離（px）
const STICK_RADIUS = 48
const STICK_DEAD_ZONE = 6

// event.code を使うので、かな入力中や配列の違うキーボードでも同じ場所のキーで動く
const KEYS = {
  KeyW: [0, -1],
  KeyA: [-1, 0],
  KeyS: [0, 1],
  KeyD: [1, 0],
  ArrowUp: [0, -1],
  ArrowLeft: [-1, 0],
  ArrowDown: [0, 1],
  ArrowRight: [1, 0],
}

// 主人公を動かす操作。タッチはドラッグ（指を置いた場所がスティックの中心）、マウスはクリックした場所へ、
// キーボードはWASDと矢印キー。
//   onPoint(clientX, clientY) マウスで行き先が選ばれたとき
//   onRelease()  操作できなくなって、行き先も取り消すとき
export function useMovement({ disabled, onPoint, onRelease }) {
  const keys = useRef(new Set())
  const drag = useRef(null)
  const [stick, setStick] = useState(null)

  useEffect(() => {
    const held = keys.current
    if (disabled) return undefined
    function handleKeyDown(event) {
      if (!(event.code in KEYS) || event.ctrlKey || event.metaKey || event.altKey) return
      if (event.code.startsWith('Arrow')) {
        // 矢印キーは、フィールドを選んでいるときだけ使う。それ以外ではページのスクロールに任せる
        if (!event.target.closest?.('.field')) return
        event.preventDefault()
      }
      held.add(event.code)
    }
    const handleKeyUp = (event) => held.delete(event.code)
    // 別の窓に移ると、キーを離したことが伝わらない。歩き続けないようにする
    const handleBlur = () => held.clear()
    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('keyup', handleKeyUp)
    window.addEventListener('blur', handleBlur)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('keyup', handleKeyUp)
      window.removeEventListener('blur', handleBlur)
      // 図鑑やショップを開いたら、その場で止まる
      held.clear()
      drag.current = null
      setStick(null)
      onRelease()
    }
  }, [disabled, onRelease])

  function handlePointerDown(event) {
    if (disabled || drag.current || event.button !== 0) return
    event.currentTarget.setPointerCapture(event.pointerId)
    const mouse = event.pointerType === 'mouse'
    drag.current = { id: event.pointerId, mouse, startX: event.clientX, startY: event.clientY, x: 0, z: 0 }
    if (mouse) {
      onPoint(event.clientX, event.clientY)
      return
    }
    const rect = event.currentTarget.getBoundingClientRect()
    setStick({ left: event.clientX - rect.left, top: event.clientY - rect.top, x: 0, y: 0 })
  }

  function handlePointerMove(event) {
    const current = drag.current
    if (current?.id !== event.pointerId) return
    if (current.mouse) {
      onPoint(event.clientX, event.clientY)
      return
    }
    const [dx, dy] = [event.clientX - current.startX, event.clientY - current.startY]
    const length = Math.hypot(dx, dy)
    const scale = length < STICK_DEAD_ZONE ? 0 : 1 / Math.max(STICK_RADIUS, length)
    current.x = dx * scale
    current.z = dy * scale
    setStick((shown) => shown && { ...shown, x: current.x * STICK_RADIUS, y: current.z * STICK_RADIUS })
  }

  function handlePointerEnd(event) {
    if (drag.current?.id !== event.pointerId) return
    drag.current = null
    setStick(null)
  }

  // いま歩こうとしている向き。長さ1で全速力
  function readDirection() {
    const direction = { x: drag.current?.x ?? 0, z: drag.current?.z ?? 0 }
    for (const code of keys.current) {
      direction.x += KEYS[code][0]
      direction.z += KEYS[code][1]
    }
    return direction
  }

  return {
    stick,
    readDirection,
    handlers: {
      onPointerDown: handlePointerDown,
      onPointerMove: handlePointerMove,
      onPointerUp: handlePointerEnd,
      onPointerCancel: handlePointerEnd,
      onLostPointerCapture: handlePointerEnd,
    },
  }
}
