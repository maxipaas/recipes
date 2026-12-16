import { useEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { CloseIcon } from './icons'

/** Blatt von unten (wie auf dem iPhone). Escape oder Tippen daneben schließt es. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const panel = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null
    if (!panel.current?.querySelector('[autofocus]')) panel.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
      before?.focus?.()
    }
  }, [onClose])

  // Direkt an <body>: sonst liegt die Reiter-Leiste darüber (eigene Ebene der Seite).
  return createPortal(
    <div className="sheet-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sheet glass-strong" role="dialog" aria-modal="true" aria-labelledby="sheet-title" ref={panel} tabIndex={-1}>
        <div className="sheet-head">
          <h2 id="sheet-title">{title}</h2>
          <button className="icon-btn" aria-label="Schließen" onClick={onClose}><CloseIcon /></button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  )
}
