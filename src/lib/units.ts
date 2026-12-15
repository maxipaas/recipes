/**
 * Mengen und Einheiten: eingeben, umrechnen (Portionen), schön anzeigen.
 * Später (Stufe 3) auch Grundlage fürs Zusammenrechnen auf der Einkaufsliste.
 */

export const UNITS = [
  'g', 'kg', 'ml', 'l', 'EL', 'TL', 'Prise', 'Stück', 'Zehe', 'Bund',
  'Dose', 'Packung', 'Becher', 'Scheibe', 'Tasse', 'Handvoll',
] as const

const ALIASES: Record<string, string> = {
  g: 'g', gr: 'g', 'gr.': 'g', gramm: 'g',
  kg: 'kg', kilo: 'kg', kilogramm: 'kg',
  ml: 'ml', milliliter: 'ml',
  l: 'l', liter: 'l',
  el: 'EL', 'el.': 'EL', esslöffel: 'EL',
  tl: 'TL', 'tl.': 'TL', teelöffel: 'TL',
  prise: 'Prise', prisen: 'Prise',
  stück: 'Stück', stk: 'Stück', 'stk.': 'Stück', st: 'Stück', 'st.': 'Stück',
  zehe: 'Zehe', zehen: 'Zehe',
  bund: 'Bund',
  dose: 'Dose', dosen: 'Dose',
  packung: 'Packung', packungen: 'Packung', pck: 'Packung', 'pck.': 'Packung', päckchen: 'Packung',
  becher: 'Becher',
  scheibe: 'Scheibe', scheiben: 'Scheibe',
  tasse: 'Tasse', tassen: 'Tasse',
  handvoll: 'Handvoll',
}

const PLURAL: Record<string, string> = {
  Prise: 'Prisen', Zehe: 'Zehen', Dose: 'Dosen', Packung: 'Packungen',
  Scheibe: 'Scheiben', Tasse: 'Tassen',
}

/** Bekannte Schreibweisen vereinheitlichen ("Esslöffel" → "EL"), Unbekanntes bleibt wie eingegeben. */
export function normalizeUnit(unit: string | null | undefined): string | null {
  const u = (unit ?? '').trim()
  if (!u) return null
  return ALIASES[u.toLowerCase()] ?? u
}

const VULGAR: Record<string, number> = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': 0.125 }

/**
 * Liest eine eingetippte Menge: "1,5", "1.5", "1/2", "1 1/2", "½", "1½".
 * null = leer, NaN = nicht lesbar.
 */
export function parseAmount(input: string | null | undefined): number | null {
  let s = (input ?? '').trim()
  if (!s) return null
  let total = 0
  const vulgar = s.slice(-1)
  if (vulgar in VULGAR) {
    total += VULGAR[vulgar]
    s = s.slice(0, -1).trim()
    if (!s) return total
  }
  const mixed = s.match(/^(\d+)\s+(\d+)\s*\/\s*(\d+)$/)
  if (mixed) return frac(+mixed[2], +mixed[3], +mixed[1]) + total
  const simple = s.match(/^(\d+)\s*\/\s*(\d+)$/)
  if (simple) return frac(+simple[1], +simple[2], 0) + total
  if (/^\d+([.,]\d+)?$/.test(s)) return parseFloat(s.replace(',', '.')) + total
  return NaN
}

function frac(n: number, d: number, whole: number) {
  return d === 0 ? NaN : whole + n / d
}

/** Menge auf eine andere Portionszahl umrechnen. */
export function scaleAmount(amount: number | null, fromServings: number, toServings: number): number | null {
  if (amount == null || !fromServings) return amount
  return (amount * toServings) / fromServings
}

const METRIC = new Set(['g', 'kg', 'ml', 'l'])

/** "1500 g" → "1,5 kg", "0,5 TL" → "½ TL", "2 Zehe" → "2 Zehen". */
export function formatQuantity(amount: number | null, unit: string | null): string {
  const u = normalizeUnit(unit)
  if (amount == null || !isFinite(amount) || amount <= 0) return u ?? ''

  let a = amount
  let unitOut = u
  if (u === 'g' && a >= 1000) { a /= 1000; unitOut = 'kg' }
  else if (u === 'ml' && a >= 1000) { a /= 1000; unitOut = 'l' }
  else if (u === 'kg' && a < 1) { a *= 1000; unitOut = 'g' }
  else if (u === 'l' && a < 1) { a *= 1000; unitOut = 'ml' }

  const num = unitOut && METRIC.has(unitOut) ? formatMetric(a, unitOut) : formatCountable(a)
  if (!unitOut) return num
  const plural = a > 1 && PLURAL[unitOut] ? PLURAL[unitOut] : unitOut
  return `${num} ${plural}`
}

function decimal(n: number, digits: number) {
  return n.toLocaleString('de-DE', { maximumFractionDigits: digits })
}

function formatMetric(a: number, unit: string): string {
  if (unit === 'kg' || unit === 'l') return decimal(Math.round(a * 100) / 100, 2)
  if (a < 10) return decimal(Math.round(a * 10) / 10, 1)
  if (a < 100) return decimal(Math.round(a), 0)
  return decimal(Math.round(a / 5) * 5, 0)
}

const FRACTIONS: [number, string][] = [
  [0, ''], [0.25, '¼'], [1 / 3, '⅓'], [0.5, '½'], [2 / 3, '⅔'], [0.75, '¾'], [1, ''],
]

/** Stück, Löffel usw.: auf Viertel/Drittel runden, ab 10 auf ganze Zahlen. */
function formatCountable(a: number): string {
  if (a >= 10) return decimal(Math.round(a), 0)
  let whole = Math.floor(a)
  const rest = a - whole
  let best = FRACTIONS[0]
  for (const f of FRACTIONS) if (Math.abs(rest - f[0]) < Math.abs(rest - best[0])) best = f
  if (best[0] === 1) whole += 1
  if (whole === 0 && !best[1]) return '¼' // nie "0" anzeigen
  return `${whole || ''}${best[1]}`
}
