import { useRef, useState, type ReactNode } from 'react'

const OPEN = 96 // so weit bleibt die Zeile offen stehen
const MAX = 150

/**
 * Listenzeile, die man nach links wischt, um „Löschen“ freizulegen (wie in iOS).
 * Senkrechtes Wischen bleibt normales Scrollen. Nach einem Wischen löst die Zeile keinen Tipp aus.
 */
export function SwipeRow({ className, onDelete, deleteLabel, children }: {
  className: string
  onDelete: () => void
  deleteLabel: string
  children: ReactNode
}) {
  const [dx, setDx] = useState(0)
  const [dragging, setDragging] = useState(false)
  const gesture = useRef<{ x: number; y: number; base: number; horizontal: boolean | null } | null>(null)
  const suppressClick = useRef(false)
  const open = dx <= -OPEN / 2

  function down(e: React.PointerEvent) {
    gesture.current = { x: e.clientX, y: e.clientY, base: dx, horizontal: null }
    suppressClick.current = false
  }
  function move(e: React.PointerEvent) {
    const g = gesture.current
    if (!g) return
    const mx = e.clientX - g.x
    const my = e.clientY - g.y
    if (g.horizontal === null) {
      if (Math.abs(mx) < 8 && Math.abs(my) < 8) return
      g.horizontal = Math.abs(mx) > Math.abs(my) * 1.2
      if (!g.horizontal) { gesture.current = null; return }
      e.currentTarget.setPointerCapture(e.pointerId)
      setDragging(true)
    }
    suppressClick.current = true
    setDx(Math.min(0, Math.max(-MAX, g.base + mx)))
  }
  function up() {
    const g = gesture.current
    gesture.current = null
    setDragging(false)
    if (!g) return
    if (g.horizontal) {
      setDx(dx < -OPEN / 2 ? -OPEN : 0)
    } else if (g.base !== 0) {
      // Offene Zeile angetippt: nur schließen, nichts abhaken.
      suppressClick.current = true
      setDx(0)
    }
  }

  return (
    <li className={`${className} swipe`}>
      {dx < 0 && (
        <button type="button" className="swipe-delete" style={{ width: -dx }} tabIndex={open ? 0 : -1}
          onClick={() => { setDx(0); onDelete() }}>
          {deleteLabel}
        </button>
      )}
      <div className={`swipe-content${dragging ? '' : ' swipe-content--settle'}`} style={{ transform: dx ? `translateX(${dx}px)` : undefined }}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { gesture.current = null; setDragging(false); setDx(open ? -OPEN : 0) }}
        onClickCapture={(e) => { if (suppressClick.current) { e.preventDefault(); e.stopPropagation(); suppressClick.current = false } }}>
        {children}
      </div>
    </li>
  )
}
