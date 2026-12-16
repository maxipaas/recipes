/**
 * Zutatenliste als Text → einzelne Zutaten mit Menge, Einheit, Name und Hinweis.
 * Läuft ganz auf dem Gerät, ohne Claude. Eine Zeile pro Zutat, z. B. aus Notizen,
 * einer Webseite oder einer Nachricht kopiert.
 */
import { parseItemInput } from './shopping-logic'
import { normalizeUnit } from './units'

export type ParsedIngredient = { name: string; amount: number | null; unit: string | null; note: string }

const BULLET = /^[\s\-–—•*·▪►▶✓✔☐□○●◦→>]+/u
const NUMBERED = /^\d{1,2}[.)]\s+/
const EMOJI = /[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu
const RANGE = /^(\d+(?:[.,]\d+)?)\s*[-–]\s*(\d+(?:[.,]\d+)?)(?=\s|[A-Za-zÄÖÜäöüß])/

export function parseIngredientLine(line: string): ParsedIngredient | null {
  let s = line.replace(EMOJI, ' ').replace(BULLET, '').replace(NUMBERED, '').replace(/\s+/g, ' ').trim()
  if (!s || s.length > 120) return null
  // Überschriften wie "Zutaten:" oder "Für den Teig:" überspringen.
  if (/:$/.test(s)) return null

  const notes: string[] = []
  // Klammern sind Hinweise: "1 Dose (400 g) Tomaten" → Tomaten, Hinweis "400 g".
  s = s.replace(/\s*\(([^)]*)\)\s*/g, (_, inner: string) => {
    if (inner.trim()) notes.push(inner.trim())
    return ' '
  }).trim()
  // Nach dem ersten Komma folgt ein Hinweis: "2 Zwiebeln, fein gehackt".
  const comma = s.indexOf(',')
  // Komma in einer Zahl ("1,5 kg") nicht als Trenner werten.
  if (comma > 0 && !/\d,\d/.test(s.slice(Math.max(0, comma - 1), comma + 2))) {
    notes.unshift(s.slice(comma + 1).trim())
    s = s.slice(0, comma).trim()
  }
  // Spannen "1-2 Zwiebeln": größere Menge nehmen, Spanne als Hinweis.
  const range = s.match(RANGE)
  if (range) {
    notes.push(`${range[1]}–${range[2]}`)
    s = range[2] + s.slice(range[0].length)
  }

  const parsed = parseItemInput(s)
  if (!parsed || !parsed.name.trim()) return null
  return {
    name: parsed.name.trim(),
    amount: parsed.amount,
    unit: normalizeUnit(parsed.unit) ?? null,
    note: notes.filter(Boolean).join(', '),
  }
}

export function parseIngredientList(text: string): ParsedIngredient[] {
  return text.split(/\r?\n|;/).map(parseIngredientLine).filter((x): x is ParsedIngredient => x !== null)
}
