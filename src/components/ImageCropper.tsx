import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

/** Seitenverhältnis des Ausschnitts: Hochformat wie die Karten im Rezeptbuch. */
export const CROP_ASPECT = 2 / 3
const MAX_ZOOM = 4

type View = { zoom: number; x: number; y: number } // x/y: Verschiebung des Bildmittelpunkts in Rahmen-Pixeln

/**
 * Bild zuschneiden: verschieben mit einem Finger, zoomen mit zwei Fingern oder dem Regler.
 * Gibt ein JPEG im Format 2:3 zurück.
 */
export function ImageCropper({ file, onCancel, onDone }: { file: Blob; onCancel: () => void; onDone: (cropped: File) => void }) {
  const [url] = useState(() => URL.createObjectURL(file))
  const [natural, setNatural] = useState<{ w: number; h: number } | null>(null)
  const [frame, setFrame] = useState({ w: 280, h: 420 })
  const [view, setView] = useState<View>({ zoom: 1, x: 0, y: 0 })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const area = useRef<HTMLDivElement>(null)
  const img = useRef<HTMLImageElement>(null)
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const pinch = useRef<{ dist: number; zoom: number } | null>(null)

  useEffect(() => () => URL.revokeObjectURL(url), [url])

  // Rahmen so groß wie möglich im verfügbaren Platz
  useEffect(() => {
    const fit = () => {
      const el = area.current
      if (!el) return
      const maxW = el.clientWidth - 32
      const maxH = el.clientHeight - 32
      const w = Math.min(maxW, maxH * CROP_ASPECT)
      setFrame({ w, h: w / CROP_ASPECT })
    }
    fit()
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [])

  useEffect(() => {
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = '' }
  }, [])

  // Grundgröße: Bild deckt den Rahmen gerade ganz ab
  const base = natural ? Math.max(frame.w / natural.w, frame.h / natural.h) : 1
  const shownW = natural ? natural.w * base * view.zoom : 0
  const shownH = natural ? natural.h * base * view.zoom : 0

  function clamp(v: View): View {
    if (!natural) return v
    const zoom = Math.min(MAX_ZOOM, Math.max(1, v.zoom))
    const w = natural.w * base * zoom
    const h = natural.h * base * zoom
    const mx = (w - frame.w) / 2
    const my = (h - frame.h) / 2
    return { zoom, x: Math.min(mx, Math.max(-mx, v.x)), y: Math.min(my, Math.max(-my, v.y)) }
  }

  function down(e: React.PointerEvent) {
    e.currentTarget.setPointerCapture(e.pointerId)
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()]
      pinch.current = { dist: Math.hypot(a.x - b.x, a.y - b.y), zoom: view.zoom }
    }
  }
  function move(e: React.PointerEvent) {
    const prev = pointers.current.get(e.pointerId)
    if (!prev) return
    const next = { x: e.clientX, y: e.clientY }
    pointers.current.set(e.pointerId, next)
    if (pointers.current.size >= 2 && pinch.current) {
      const [a, b] = [...pointers.current.values()]
      const dist = Math.hypot(a.x - b.x, a.y - b.y)
      const p = pinch.current
      setView((v) => clamp({ ...v, zoom: (p.zoom * dist) / p.dist }))
    } else if (pointers.current.size === 1) {
      setView((v) => clamp({ ...v, x: v.x + next.x - prev.x, y: v.y + next.y - prev.y }))
    }
  }
  function up(e: React.PointerEvent) {
    pointers.current.delete(e.pointerId)
    if (pointers.current.size < 2) pinch.current = null
  }

  async function done() {
    if (!natural || !img.current) return
    setBusy(true)
    try {
      // Sichtbaren Ausschnitt in Bild-Pixel umrechnen
      const scale = base * view.zoom
      const sw = frame.w / scale
      const sh = frame.h / scale
      const sx = natural.w / 2 - (frame.w / 2 + view.x) / scale
      const sy = natural.h / 2 - (frame.h / 2 + view.y) / scale
      const outW = Math.round(Math.min(1200, sw))
      const outH = Math.round(outW / CROP_ASPECT)
      const canvas = document.createElement('canvas')
      canvas.width = outW
      canvas.height = outH
      const ctx = canvas.getContext('2d')
      if (!ctx) throw new Error('canvas')
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(img.current, sx, sy, sw, sh, 0, 0, outW, outH)
      const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', 0.88))
      if (!blob) throw new Error('blob')
      onDone(new File([blob], 'foto.jpg', { type: 'image/jpeg' }))
    } catch {
      setError('Zuschneiden ging nicht. Versuch ein anderes Foto.')
      setBusy(false)
    }
  }

  return createPortal(
    <div className="cropper" role="dialog" aria-modal="true" aria-label="Foto zuschneiden">
      <div className="cropper-head">
        <button type="button" className="cropper-btn" onClick={onCancel}>Abbrechen</button>
        <span>Zuschneiden</span>
        <button type="button" className="cropper-btn cropper-btn--done" onClick={done} disabled={!natural || busy}>Fertig</button>
      </div>
      <div className="cropper-area" ref={area}>
        <div className="cropper-frame" style={{ width: frame.w, height: frame.h }}
          onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
          <img ref={img} src={url} alt="" draggable={false}
            onLoad={(e) => setNatural({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
            onError={() => setError('Dieses Foto kann der Browser nicht öffnen.')}
            style={natural ? {
              width: shownW, height: shownH,
              transform: `translate(${(frame.w - shownW) / 2 + view.x}px, ${(frame.h - shownH) / 2 + view.y}px)`,
            } : { opacity: 0 }} />
        </div>
      </div>
      <div className="cropper-foot">
        {error ? <p className="error" role="alert">{error}</p> : <p>Verschieben und mit zwei Fingern zoomen</p>}
        <label className="visually-hidden" htmlFor="crop-zoom">Zoom</label>
        <input id="crop-zoom" type="range" min={1} max={MAX_ZOOM} step={0.01} value={view.zoom}
          onChange={(e) => setView((v) => clamp({ ...v, zoom: Number(e.target.value) }))} />
      </div>
    </div>,
    document.body,
  )
}
