import { useEffect, useRef, useState } from 'react'
import { CONTROLS } from '../game/balance.js'

// スティックを最大まで倒したことになる距離と、指のふるえを無視する距離（px）
const STICK_RADIUS = 48
const STICK_DEAD_ZONE = 6
// マウスを押してから離すまでに動いた距離がこれより短ければ、クリックとみなす（px）
const CLICK_SLOP = 4

// event.code を使うので、かな入力中や配列の違うキーボードでも同じ場所のキーで動く
const KEYS = {
  KeyW: { z: -1 },
  KeyA: { x: -1 },
  KeyS: { z: 1 },
  KeyD: { x: 1 },
  ArrowUp: { z: -1 },
  ArrowDown: { z: 1 },
  ArrowLeft: { turn: -1 },
  ArrowRight: { turn: 1 },
}

const isLocked = (element) => document.pointerLockElement === element

// 一人称視点の操作。
//   タッチ：左半分のドラッグで歩き（指を置いた場所がスティックの中心）、右半分のドラッグで見回す。同時に使える
//   マウス：クリックするとカーソルが消え、動かすだけで見回せる（Escで戻る）。押したまま動かしても見回せる
//   キーボード：WASDで歩く。フィールドを選ぶと、矢印キーの上下で歩き、左右で向きを変える
//   onLook(yaw, pitch) マウスや指で見回したとき（ラジアン。右と上がプラス）
export function useControls({ disabled, onLook }) {
  const keys = useRef(new Set())
  const move = useRef(null)
  const look = useRef(null)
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
      // 図鑑やショップを開いたら、その場で止まり、カーソルを使えるようにする
      held.clear()
      move.current = null
      look.current = null
      setStick(null)
      if (document.pointerLockElement) document.exitPointerLock()
    }
  }, [disabled])

  function handlePointerDown(event) {
    if (disabled || event.button !== 0 || isLocked(event.currentTarget)) return
    const mouse = event.pointerType === 'mouse'
    const rect = event.currentTarget.getBoundingClientRect()
    const [left, top] = [event.clientX - rect.left, event.clientY - rect.top]
    const start = { id: event.pointerId, mouse, startX: event.clientX, startY: event.clientY }
    if (!mouse && left < rect.width / 2) {
      if (move.current) return
      move.current = { ...start, x: 0, z: 0 }
      setStick({ left, top, x: 0, y: 0 })
    } else {
      if (look.current) return
      look.current = { ...start, lastX: event.clientX, lastY: event.clientY, moved: false }
    }
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  function handlePointerMove(event) {
    if (disabled) return
    if (isLocked(event.currentTarget)) {
      onLook(event.movementX * CONTROLS.mouseLook, -event.movementY * CONTROLS.mouseLook)
    } else if (look.current?.id === event.pointerId) {
      const current = look.current
      const perPixel = current.mouse ? CONTROLS.mouseLook : CONTROLS.touchLook
      onLook((event.clientX - current.lastX) * perPixel, (current.lastY - event.clientY) * perPixel)
      current.lastX = event.clientX
      current.lastY = event.clientY
      current.moved ||= Math.hypot(event.clientX - current.startX, event.clientY - current.startY) > CLICK_SLOP
    } else if (move.current?.id === event.pointerId) {
      const current = move.current
      const [dx, dy] = [event.clientX - current.startX, event.clientY - current.startY]
      const length = Math.hypot(dx, dy)
      const scale = length < STICK_DEAD_ZONE ? 0 : 1 / Math.max(STICK_RADIUS, length)
      current.x = dx * scale
      current.z = dy * scale
      setStick((shown) => shown && { ...shown, x: current.x * STICK_RADIUS, y: current.z * STICK_RADIUS })
    }
  }

  function handlePointerEnd(event) {
    if (look.current?.id === event.pointerId) {
      const { mouse, moved } = look.current
      look.current = null
      // カーソルを消せないブラウザでも、押したまま動かせば見回せるので、失敗しても何もしない
      if (event.type === 'pointerup' && mouse && !moved) event.currentTarget.requestPointerLock?.()?.catch?.(() => {})
    } else if (move.current?.id === event.pointerId) {
      move.current = null
      setStick(null)
    }
  }

  // いま歩こうとしている向き（右が +x、うしろが +z。長さ1で全速力）と、矢印キーで向きを変える方向
  function readKeys() {
    const result = { x: move.current?.x ?? 0, z: move.current?.z ?? 0, turn: 0 }
    for (const code of keys.current) {
      const { x = 0, z = 0, turn = 0 } = KEYS[code]
      result.x += x
      result.z += z
      result.turn += turn
    }
    return result
  }

  return {
    stick,
    readKeys,
    handlers: {
      onPointerDown: handlePointerDown,
      onPointerMove: handlePointerMove,
      onPointerUp: handlePointerEnd,
      onPointerCancel: handlePointerEnd,
      onLostPointerCapture: handlePointerEnd,
    },
  }
}
