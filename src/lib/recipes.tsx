import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { supabase } from './supabase'
import { errorText, useAuth } from './auth'

export type OvenMode = 'ober_unterhitze' | 'umluft' | 'grill'
export type OvenRack = 'unten' | 'mitte' | 'oben'

export type Ingredient = {
  name: string
  amount: number | null
  unit: string | null
  note: string | null
}

export type Recipe = {
  id: string
  title: string
  servings: number
  image_path: string | null
  source_url: string | null
  prep_min: number | null
  cook_min: number | null
  rest_min: number | null
  oven_temp: number | null
  oven_mode: OvenMode | null
  oven_rack: OvenRack | null
  oven_min: number | null
  steps: string[]
  is_favorite: boolean
  created_at: string
  ingredients: Ingredient[]
  category_ids: string[]
}

export type Category = { id: string; name: string; position: number }

/** Was das Formular speichert. Ohne id = neues Rezept. */
export type RecipeInput = Omit<Recipe, 'id' | 'is_favorite' | 'created_at'> & { id?: string }

export const OVEN_MODES: Record<OvenMode, string> = {
  ober_unterhitze: 'Ober-/Unterhitze',
  umluft: 'Umluft',
  grill: 'Grill',
}
export const OVEN_RACKS: Record<OvenRack, string> = { unten: 'unten', mitte: 'Mitte', oben: 'oben' }

/** Koch- bzw. Backzeit: ohne eigene Kochzeit zählt die Backzeit im Ofen. */
export const cookMinutes = (r: Pick<Recipe, 'cook_min' | 'oven_min'>) => r.cook_min || r.oven_min || null

export const totalMinutes = (r: Pick<Recipe, 'prep_min' | 'cook_min' | 'rest_min' | 'oven_min'>) =>
  (r.prep_min ?? 0) + (cookMinutes(r) ?? 0) + (r.rest_min ?? 0) || null

export function formatMinutes(min: number | null): string {
  if (!min) return ''
  if (min < 60) return `${min} Min`
  const h = Math.floor(min / 60)
  const m = min % 60
  return m ? `${h} Std ${m} Min` : `${h} Std`
}

// ── Offline-Zwischenspeicher ────────────────────────────────────────────────

type SignedUrl = { url: string; exp: number }
type Cache = { recipes: Recipe[]; categories: Category[]; images: Record<string, SignedUrl> }

const cacheKey = (householdId: string) => `rezeptbuch.recipes.${householdId}`

function readCache(householdId: string): Cache | null {
  try {
    const raw = localStorage.getItem(cacheKey(householdId))
    return raw ? (JSON.parse(raw) as Cache) : null
  } catch {
    return null
  }
}

function writeCache(householdId: string, cache: Cache) {
  try {
    localStorage.setItem(cacheKey(householdId), JSON.stringify(cache))
  } catch {
    // Speicher voll: dann eben ohne Offline-Kopie.
  }
}

// ── Laden aus Supabase ──────────────────────────────────────────────────────

type RecipeRow = Omit<Recipe, 'ingredients' | 'category_ids'> & {
  recipe_ingredient: (Ingredient & { position: number })[]
  recipe_category: { category_id: string }[]
}

const IMAGE_BUCKET = 'recipe-images'
const URL_LIFETIME_S = 60 * 60 * 24 * 7
const URL_RENEW_MS = 1000 * 60 * 60 * 24

async function fetchAll(previousImages: Record<string, SignedUrl>): Promise<Cache> {
  if (!supabase) throw new Error('Supabase fehlt')
  const [r, c] = await Promise.all([
    supabase
      .from('recipe')
      .select('*, recipe_ingredient(position, name, amount, unit, note), recipe_category(category_id)')
      .order('created_at', { ascending: false }),
    supabase.from('category').select('id, name, position').order('position').order('name'),
  ])
  if (r.error) throw r.error
  if (c.error) throw c.error

  const recipes: Recipe[] = (r.data as RecipeRow[]).map(({ recipe_ingredient, recipe_category, ...rest }) => ({
    ...rest,
    steps: rest.steps ?? [],
    ingredients: [...recipe_ingredient]
      .sort((a, b) => a.position - b.position)
      .map(({ name, amount, unit, note }) => ({ name, amount: amount == null ? null : Number(amount), unit, note })),
    category_ids: recipe_category.map((x) => x.category_id),
  }))

  // Signierte Bild-Adressen gelten 7 Tage; nur abgelaufene neu holen.
  const images: Record<string, SignedUrl> = {}
  const missing: string[] = []
  for (const path of recipes.map((x) => x.image_path).filter((p): p is string => !!p)) {
    const prev = previousImages[path]
    if (prev && prev.exp - Date.now() > URL_RENEW_MS) images[path] = prev
    else missing.push(path)
  }
  if (missing.length) {
    const { data } = await supabase.storage.from(IMAGE_BUCKET).createSignedUrls(missing, URL_LIFETIME_S)
    for (const item of data ?? []) {
      if (item.signedUrl && item.path) images[item.path] = { url: item.signedUrl, exp: Date.now() + URL_LIFETIME_S * 1000 }
    }
  }

  return { recipes, categories: c.data as Category[], images }
}

// ── Fotos ───────────────────────────────────────────────────────────────────

/** Verkleinert ein Foto auf höchstens 1600 px und speichert es als JPEG. */
/** Verkleinert ein Bild (auch HEIC vom iPhone) auf höchstens `max` Pixel und speichert es als JPEG. */
export async function resizeImage(file: Blob, max = 1600): Promise<Blob> {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Bild konnte nicht verarbeitet werden'))), 'image/jpeg', 0.82),
  )
}

// ── Kontext ─────────────────────────────────────────────────────────────────

type RecipesState = {
  loaded: boolean
  recipes: Recipe[]
  categories: Category[]
  imageUrl: (path: string | null) => string | null
  refresh: () => Promise<void>
  saveRecipe: (input: RecipeInput, photo?: File | null) => Promise<string>
  deleteRecipe: (recipe: Recipe) => Promise<void>
  toggleFavorite: (recipe: Recipe) => Promise<void>
  addCategory: (name: string) => Promise<Category>
  renameCategory: (id: string, name: string) => Promise<void>
  deleteCategory: (id: string) => Promise<void>
}

const RecipesContext = createContext<RecipesState | null>(null)

export function RecipesProvider({ children }: { children: ReactNode }) {
  const { household, offline } = useAuth()
  const householdId = household?.id ?? null
  const [cache, setCache] = useState<Cache>(() => (householdId && readCache(householdId)) || { recipes: [], categories: [], images: {} })
  const [loaded, setLoaded] = useState(() => !!(householdId && readCache(householdId)))

  const update = useCallback(
    (next: Cache) => {
      setCache(next)
      if (householdId) writeCache(householdId, next)
    },
    [householdId],
  )

  const refresh = useCallback(async () => {
    if (!householdId) return
    try {
      const prev = readCache(householdId)
      update(await fetchAll(prev?.images ?? {}))
    } catch {
      // Offline: beim gemerkten Stand bleiben.
    } finally {
      setLoaded(true)
    }
  }, [householdId, update])

  useEffect(() => {
    const cached = householdId ? readCache(householdId) : null
    setCache(cached ?? { recipes: [], categories: [], images: {} })
    setLoaded(!!cached)
    refresh()
    // Änderungen der anderen Person holen, wenn die App wieder in den Vordergrund kommt.
    const onVisible = () => document.visibilityState === 'visible' && refresh()
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('online', refresh)
    return () => {
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('online', refresh)
    }
  }, [householdId, refresh])

  const ensureOnline = useCallback(() => {
    if (!supabase || !householdId) throw new Error('Nicht angemeldet')
    if (offline || !navigator.onLine) throw new Error('Ohne Internet kann nichts gespeichert werden.')
    return supabase
  }, [householdId, offline])

  const saveRecipe = useCallback(
    async (input: RecipeInput, photo?: File | null) => {
      const sb = ensureOnline()
      const oldPath = input.id ? cache.recipes.find((r) => r.id === input.id)?.image_path ?? null : null
      let imagePath = input.image_path

      if (photo) {
        const blob = await resizeImage(photo)
        imagePath = `${householdId}/${crypto.randomUUID()}.jpg`
        const up = await sb.storage.from(IMAGE_BUCKET).upload(imagePath, blob, { contentType: 'image/jpeg' })
        if (up.error) throw new Error(`Foto-Upload: ${errorText(up.error)}`)
      }

      const { data, error } = await sb.rpc('save_recipe', { p: { ...input, image_path: imagePath } })
      if (error) {
        if (photo && imagePath) await sb.storage.from(IMAGE_BUCKET).remove([imagePath])
        throw new Error(errorText(error))
      }
      // Altes Foto erst löschen, wenn das Rezept sicher gespeichert ist.
      if (oldPath && oldPath !== imagePath) await sb.storage.from(IMAGE_BUCKET).remove([oldPath])
      await refresh()
      return data as string
    },
    [cache.recipes, ensureOnline, householdId, refresh],
  )

  const deleteRecipe = useCallback(
    async (recipe: Recipe) => {
      const sb = ensureOnline()
      const { error } = await sb.from('recipe').delete().eq('id', recipe.id)
      if (error) throw new Error(errorText(error))
      if (recipe.image_path) await sb.storage.from(IMAGE_BUCKET).remove([recipe.image_path])
      await refresh()
    },
    [ensureOnline, refresh],
  )

  const toggleFavorite = useCallback(
    async (recipe: Recipe) => {
      const sb = ensureOnline()
      const next = !recipe.is_favorite
      const patch = (fav: boolean) =>
        update({ ...cache, recipes: cache.recipes.map((r) => (r.id === recipe.id ? { ...r, is_favorite: fav } : r)) })
      patch(next) // sofort anzeigen
      const { error } = await sb.from('recipe').update({ is_favorite: next }).eq('id', recipe.id)
      if (error) {
        patch(!next)
        throw new Error(errorText(error))
      }
    },
    [cache, ensureOnline, update],
  )

  const addCategory = useCallback(
    async (name: string) => {
      const sb = ensureOnline()
      const { data, error } = await sb
        .from('category')
        .insert({ name: name.trim() })
        .select('id, name, position')
        .single()
      if (error) throw new Error(/duplicate|unique/i.test(error.message) ? 'Diese Kategorie gibt es schon.' : errorText(error))
      update({ ...cache, categories: [...cache.categories, data as Category] })
      return data as Category
    },
    [cache, ensureOnline, update],
  )

  const renameCategory = useCallback(
    async (id: string, name: string) => {
      const sb = ensureOnline()
      const { error } = await sb.from('category').update({ name: name.trim() }).eq('id', id)
      if (error) throw new Error(/duplicate|unique/i.test(error.message) ? 'Diese Kategorie gibt es schon.' : errorText(error))
      update({ ...cache, categories: cache.categories.map((c) => (c.id === id ? { ...c, name: name.trim() } : c)) })
    },
    [cache, ensureOnline, update],
  )

  /** Löscht die Kategorie. Die Rezepte bleiben, sie verlieren nur diese Kategorie. */
  const deleteCategory = useCallback(
    async (id: string) => {
      const sb = ensureOnline()
      const { error } = await sb.from('category').delete().eq('id', id)
      if (error) throw new Error(errorText(error))
      update({
        ...cache,
        categories: cache.categories.filter((c) => c.id !== id),
        recipes: cache.recipes.map((r) => ({ ...r, category_ids: r.category_ids.filter((c) => c !== id) })),
      })
    },
    [cache, ensureOnline, update],
  )

  const imageUrl = useCallback((path: string | null) => (path ? cache.images[path]?.url ?? null : null), [cache.images])

  const value = useMemo<RecipesState>(
    () => ({
      loaded,
      recipes: cache.recipes,
      categories: cache.categories,
      imageUrl,
      refresh,
      saveRecipe,
      deleteRecipe,
      toggleFavorite,
      addCategory,
      renameCategory,
      deleteCategory,
    }),
    [loaded, cache, imageUrl, refresh, saveRecipe, deleteRecipe, toggleFavorite, addCategory, renameCategory, deleteCategory],
  )

  return <RecipesContext.Provider value={value}>{children}</RecipesContext.Provider>
}

export function useRecipes() {
  const ctx = useContext(RecipesContext)
  if (!ctx) throw new Error('useRecipes außerhalb von RecipesProvider')
  return ctx
}
