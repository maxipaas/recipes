import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react'

type Drag = { from: number; over: number; dy: number; step: number }

/**
 * Zeilen per Griff verschieben (Finger oder Maus). Während des Ziehens folgt die Zeile dem Finger,
 * die anderen rutschen weich zur Seite; erst beim Loslassen wird die Reihenfolge übernommen.
 * `count` = wie viele Zeilen verschoben werden dürfen (die leere Zeile am Ende nicht).
 */
export function useDragSort(count: number, onMove: (from: number, to: number) => void) {
  const [drag, setDrag] = useState<Drag | null>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const st = useRef<{ startY: number; startScroll: number; centers: number[]; lastY: number; raf: number; drag: Drag } | null>(null)

  const update = useCallback(() => {
    const s = st.current
    if (!s) return
    const dy = s.lastY + window.scrollY - (s.startY + s.startScroll)
    const center = s.centers[s.drag.from] + dy
    let over = 0
    s.centers.forEach((c, i) => { if (i !== s.drag.from && c < center) over++ })
    s.drag = { ...s.drag, dy, over: Math.min(over, count - 1) }
    setDrag(s.drag)
  }, [count])

  const onHandleDown = useCallback((index: number) => (e: ReactPointerEvent) => {
    if (e.button !== 0 || !listRef.current) return
    e.preventDefault()
    try { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId) } catch { /* ohne Capture geht es auch */ }
    const rows = [...listRef.current.children].slice(0, count) as HTMLElement[]
    const rects = rows.map((r) => r.getBoundingClientRect())
    const gap = rects.length > 1 ? rects[1].top - rects[0].bottom : 6
    const d: Drag = { from: index, over: index, dy: 0, step: rects[index].height + gap }
    st.current = { startY: e.clientY, startScroll: window.scrollY, centers: rects.map((r) => r.top + r.height / 2), lastY: e.clientY, raf: 0, drag: d }
    setDrag(d)
    // Am Bildschirmrand weiterscrollen, solange der Finger dort steht
    const tick = () => {
      const s = st.current
      if (!s) return
      const edge = 90
      const v = s.lastY < edge ? -(edge - s.lastY) / 6 : s.lastY > window.innerHeight - edge ? (s.lastY - (window.innerHeight - edge)) / 6 : 0
      if (v) { window.scrollBy(0, v); update() }
      s.raf = requestAnimationFrame(tick)
    }
    st.current.raf = requestAnimationFrame(tick)
  }, [count, update])

  const onHandleMove = useCallback((e: ReactPointerEvent) => {
    if (!st.current) return
    st.current.lastY = e.clientY
    update()
  }, [update])

  const end = useCallback(() => {
    const s = st.current
    if (!s) return
    cancelAnimationFrame(s.raf)
    st.current = null
    setDrag(null)
    if (s.drag.over !== s.drag.from) onMove(s.drag.from, s.drag.over)
  }, [onMove])

  useEffect(() => () => { if (st.current) cancelAnimationFrame(st.current.raf) }, [])

  /** Verschiebung für Zeile i während des Ziehens. */
  const styleFor = (i: number): CSSProperties | undefined => {
    if (!drag) return undefined
    if (i === drag.from) return { transform: `translateY(${drag.dy}px)`, zIndex: 2, position: 'relative' }
    let shift = 0
    if (drag.from < drag.over && i > drag.from && i <= drag.over) shift = -drag.step
    if (drag.from > drag.over && i < drag.from && i >= drag.over) shift = drag.step
    return { transform: shift ? `translateY(${shift}px)` : undefined, transition: 'transform .18s ease' }
  }

  const handleProps = (i: number) => ({
    onPointerDown: onHandleDown(i), onPointerMove: onHandleMove, onPointerUp: end, onPointerCancel: end,
  })

  return { listRef, dragging: drag?.from ?? null, styleFor, handleProps }
}

/** Element von `from` nach `to` verschieben. */
export function moveItem<T>(list: T[], from: number, to: number): T[] {
  const next = [...list]
  const [x] = next.splice(from, 1)
  next.splice(to, 0, x)
  return next
}
