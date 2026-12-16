/** Farbverläufe aus den Farben des Designs für Rezepte ohne Foto. */
const GRADIENTS = [
  ['#FFB08A', '#FFD3B8', '#F7A3C8'], // Pfirsich
  ['#BBAEFF', '#D7CCFF', '#F7A3C8'], // Lavendel
  ['#7FD3FF', '#A9E2FF', '#BBAEFF'], // Himmelblau
  ['#FF8FB1', '#F7A3C8', '#FFC2D6'], // Rosa
  ['#8B7CFF', '#BBAEFF', '#D9CFFF'], // Violett
  ['#FF7A45', '#FF9E7A', '#FFC2A3'], // Koralle
].map(([a, b, c]) => `linear-gradient(160deg, ${a} 0%, ${b} 55%, ${c} 100%)`)

function hash(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

/**
 * Ordnet jedem Rezept einen Verlauf zu. Grundlage ist die ID (bleibt gleich),
 * aber zwei Rezepte, die im Rezeptbuch nebeneinander liegen, bekommen nie denselben.
 */
export function assignGradients(ids: string[]): Map<string, string> {
  const out = new Map<string, string>()
  let prev = -1
  for (const id of ids) {
    let i = hash(id) % GRADIENTS.length
    if (i === prev) i = (i + 1) % GRADIENTS.length
    out.set(id, GRADIENTS[i])
    prev = i
  }
  return out
}

export function placeholderGradient(id: string, assigned?: Map<string, string>): string {
  return assigned?.get(id) ?? GRADIENTS[hash(id) % GRADIENTS.length]
}
