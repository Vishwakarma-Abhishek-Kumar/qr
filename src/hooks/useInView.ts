import { useEffect, useRef, useState } from 'react'

/** Becomes true once the element is near the viewport, and stays true. */
export function useNearView<T extends Element>(rootMargin = '300px') {
  const ref = useRef<T>(null)
  const [seen, setSeen] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el || seen) return
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setSeen(true), { rootMargin })
    io.observe(el)
    return () => io.disconnect()
  }, [rootMargin, seen])
  return [ref, seen] as const
}
