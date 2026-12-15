import type { CSSProperties } from 'react'

type Orb = CSSProperties & { size: number; color: string; opacity: number }

// Lage der Lichtflecken je Reiter, wie im Design
const layouts: Record<string, Orb[]> = {
  rezeptbuch: [
    { size: 300, left: -120, top: -90, color: 'var(--accent)', opacity: 0.32 },
    { size: 280, right: -140, top: 300, color: 'var(--orb-pink)', opacity: 0.55 },
    { size: 280, left: -80, bottom: -120, color: 'var(--orb-lilac)', opacity: 0.55 },
  ],
  einkaufsliste: [
    { size: 300, right: -130, top: -100, color: 'var(--accent)', opacity: 0.32 },
    { size: 280, left: -150, top: 360, color: 'var(--orb-lilac)', opacity: 0.55 },
    { size: 240, right: -100, bottom: -60, color: 'var(--orb-pink)', opacity: 0.55 },
  ],
  einlesen: [
    { size: 300, left: -120, top: -110, color: 'var(--orb-pink)', opacity: 0.55 },
    { size: 320, right: -150, top: 380, color: 'var(--accent)', opacity: 0.32 },
    { size: 240, left: -100, bottom: -40, color: 'var(--orb-lilac)', opacity: 0.55 },
  ],
}

export function Orbs({ variant }: { variant: keyof typeof layouts }) {
  return (
    <div className="orbs" aria-hidden="true">
      {layouts[variant].map(({ size, color, ...pos }, i) => (
        <div key={i} className="orb" style={{ ...pos, width: size, height: size, background: color }} />
      ))}
    </div>
  )
}
