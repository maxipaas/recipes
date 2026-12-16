import { flushSync } from 'react-dom'

/**
 * Übergang zwischen Rezeptbuch und Rezept: Das angetippte Bild wächst zum großen Rezeptbild
 * und schrumpft beim Zurückgehen wieder an seinen Platz (View Transitions, Safari ab iOS 18).
 * Ohne Unterstützung oder mit "Bewegung reduzieren" geht es einfach ohne Animation weiter.
 */
export const HERO = 'recipe-hero'

function canAnimate() {
  return typeof document.startViewTransition === 'function' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/** Vorwärts ins Rezept: `photo` ist das angetippte Bild. */
export function openWithTransition(photo: Element | null, go: () => void) {
  if (!canAnimate() || !(photo instanceof HTMLElement)) return go()
  // Nur ein Element darf den Namen tragen: den bisherigen (zuletzt angesehenes Rezept) entfernen.
  document.querySelectorAll<HTMLElement>('[data-hero]').forEach((el) => { el.style.viewTransitionName = '' })
  photo.style.viewTransitionName = HERO
  document.startViewTransition(() => flushSync(go))
}

/** Zurück zur Übersicht: wartet, bis die Rezeptseite weg ist, damit das Ziel-Bild schon dasteht. */
export function backWithTransition(go: () => void) {
  if (!canAnimate()) return go()
  document.startViewTransition(() => new Promise<void>((resolve) => {
    go()
    const t0 = performance.now()
    // Kein requestAnimationFrame: Während des Übergangs pausiert der Browser das Zeichnen,
    // dann käme der Rückruf nie und der Übergang hinge.
    const check = () => {
      if (!document.querySelector('.detail-hero') || performance.now() - t0 > 600) resolve()
      else setTimeout(check, 16)
    }
    setTimeout(check, 0)
  }))
}
