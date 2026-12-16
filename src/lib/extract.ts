import { FunctionsHttpError } from '@supabase/supabase-js'
import { supabase } from './supabase'
import { resizeImage, type OvenMode, type OvenRack } from './recipes'

/** Was die Edge Function zurückgibt (schon geprüft und begrenzt). */
export type RecipeDraft = {
  title: string
  servings: number | null
  prep_min: number | null
  cook_min: number | null
  rest_min: number | null
  oven_temp: number | null
  oven_mode: OvenMode | null
  oven_rack: OvenRack | null
  oven_min: number | null
  ingredients: { name: string; amount: number | null; unit: string | null; note: string | null }[]
  steps: string[]
  source_url?: string | null
}

const DRAFT_KEY = 'rezeptbuch.draft'

export function saveDraft(draft: RecipeDraft) {
  sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft))
}
export function readDraft(): RecipeDraft | null {
  try {
    const raw = sessionStorage.getItem(DRAFT_KEY)
    return raw ? (JSON.parse(raw) as RecipeDraft) : null
  } catch {
    return null
  }
}
export function clearDraft() {
  sessionStorage.removeItem(DRAFT_KEY)
}

function toBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '')
    reader.onerror = () => reject(new Error('Bild konnte nicht gelesen werden'))
    reader.readAsDataURL(blob)
  })
}

/**
 * Schickt Text und/oder Screenshots an die Edge Function. Links werden nie mitgeschickt
 * oder abgerufen, sie bleiben in der App und werden nur als Quelle gespeichert.
 * Screenshots werden vorher verkleinert (lange Handy-Screenshots bleiben lesbar).
 * Ergebnis null = darin steht kein Rezept.
 */
export async function extractRecipe(text: string, screenshots: File[]): Promise<RecipeDraft | null> {
  if (!supabase) throw new Error('Nicht angemeldet')
  if (!navigator.onLine) throw new Error('Zum Einlesen brauchst du Internet.')
  const images = await Promise.all(screenshots.map(async (f) => ({
    media_type: 'image/jpeg' as const,
    data: await toBase64(await resizeImage(f, 2000)),
  })))

  const { data, error } = await supabase.functions.invoke('extract-recipe', { body: { text, images } })
  if (error) {
    if (error instanceof FunctionsHttpError) {
      const body = await error.context.json().catch(() => null)
      throw new Error(body?.error ?? 'Einlesen hat nicht geklappt.')
    }
    throw new Error(/fetch|network|Failed to send/i.test(error.message)
      ? 'Keine Verbindung zum Einlesen. Ist die Funktion in Supabase angelegt?'
      : error.message)
  }
  return (data?.recipe as RecipeDraft | null) ?? null
}
