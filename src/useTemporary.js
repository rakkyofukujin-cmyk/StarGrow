import { useEffect, useState } from 'react'

// show(値) で表示し、ms たつと null に戻る演出用の状態
export function useTemporary(ms) {
  const [value, show] = useState(null)
  useEffect(() => {
    if (value === null) return undefined
    const timer = setTimeout(() => show(null), ms)
    return () => clearTimeout(timer)
  }, [value, ms])
  return [value, show]
}
