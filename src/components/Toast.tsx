import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

export type ToastData = { text: string; action?: { label: string; run: () => void } }

/** Kurzer Hinweis über der Reiter-Leiste, optional mit „Rückgängig“. Verschwindet nach 5 Sekunden. */
export function useToast() {
  const [toast, setToast] = useState<(ToastData & { key: number }) | null>(null)
  const timer = useRef<number>(undefined)
  const show = useCallback((t: ToastData) => {
    window.clearTimeout(timer.current)
    setToast({ ...t, key: Date.now() })
    timer.current = window.setTimeout(() => setToast(null), 5000)
  }, [])
  useEffect(() => () => window.clearTimeout(timer.current), [])

  const element = toast && createPortal(
    <div className="toast" key={toast.key} role="status">
      <span>{toast.text}</span>
      {toast.action && (
        <button type="button" onClick={() => { toast.action!.run(); setToast(null) }}>{toast.action.label}</button>
      )}
    </div>,
    document.body,
  )
  return { show, element }
}
