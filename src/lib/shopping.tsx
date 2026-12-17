import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { supabase } from './supabase'
import { useAuth } from './auth'
import { aisleFor, defaultUnit, listName, parseItemInput, skipOnList, toBase } from './shopping-logic'
import { scaleAmount } from './units'
import type { Recipe } from './recipes'

export type ShoppingList = { id: string; name: string; kind: 'lebensmittel' | 'custom'; position: number }
export type ListRecipe = { id: string; list_id: string; recipe_id: string | null; recipe_title: string; servings: number; added_by: string | null }
export type ItemContribution = { amount: number | null; list_recipe_id: string | null; created_by: string | null }
export type ShoppingItem = {
  id: string
  list_id: string
  name: string
  unit: string | null
  aisle: string
  checked: boolean
  checked_by: string | null
  checked_at: string | null
  created_at: string
  contributions: ItemContribution[]
}

type Data = { lists: ShoppingList[]; listRecipes: ListRecipe[]; items: ShoppingItem[]; aisles: Record<string, string> }
type Pending = Record<string, { checked: boolean; at: string }>

const EMPTY: Data = { lists: [], listRecipes: [], items: [], aisles: {} }
const dataKey = (hh: string) => `rezeptbuch.shopping.${hh}`
const pendingKey = (hh: string) => `rezeptbuch.shopping.pending.${hh}`

function read<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}
function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Speicher voll: dann ohne Offline-Kopie.
  }
}

async function fetchAll(): Promise<Data> {
  if (!supabase) return EMPTY
  const [lists, listRecipes, items, aisles] = await Promise.all([
    supabase.from('shopping_list').select('id, name, kind, position').order('position').order('created_at'),
    supabase.from('list_recipe').select('id, list_id, recipe_id, recipe_title, servings, added_by').order('added_at'),
    supabase.from('shopping_item').select('id, list_id, name, unit, aisle, checked, checked_by, checked_at, created_at, item_contribution(amount, list_recipe_id, created_by)'),
    supabase.from('aisle_choice').select('name_key, aisle'),
  ])
  const err = lists.error ?? listRecipes.error ?? items.error ?? aisles.error
  if (err) throw err
  return {
    lists: lists.data as ShoppingList[],
    listRecipes: listRecipes.data as ListRecipe[],
    items: (items.data ?? []).map(({ item_contribution, ...i }) => ({ ...i, contributions: item_contribution ?? [] })) as ShoppingItem[],
    aisles: Object.fromEntries((aisles.data ?? []).map((a) => [a.name_key, a.aisle])),
  }
}

/** Abhaken, das offline passiert ist, über den Stand vom Server legen. */
function applyPending(data: Data, pending: Pending, userId: string | null): Data {
  if (!Object.keys(pending).length) return data
  return {
    ...data,
    items: data.items.map((i) => (pending[i.id]
      ? { ...i, checked: pending[i.id].checked, checked_at: pending[i.id].checked ? pending[i.id].at : null, checked_by: pending[i.id].checked ? userId : null }
      : i)),
  }
}

type ShoppingState = Data & {
  loaded: boolean
  /** Wie viele Häkchen noch nicht beim Server sind (offline gesetzt). */
  unsynced: number
  lebensmittel: ShoppingList | null
  refresh: () => Promise<void>
  addRecipe: (recipe: Recipe, servings: number) => Promise<number>
  removeRecipe: (listRecipeId: string) => Promise<void>
  addManual: (listId: string, text: string) => Promise<void>
  /** Ohne `checked` wird umgeschaltet, mit `checked` fest gesetzt (für „Rückgängig“). */
  toggle: (itemId: string, checked?: boolean) => void
  setAmount: (itemId: string, amount: number | null) => Promise<void>
  setAisle: (itemId: string, aisle: string) => Promise<void>
  setUnit: (itemId: string, unit: string) => Promise<void>
  deleteItem: (itemId: string) => Promise<void>
  clearChecked: (listId: string) => Promise<void>
  createList: (name: string) => Promise<string>
  renameList: (listId: string, name: string) => Promise<void>
  deleteList: (listId: string) => Promise<void>
}

const ShoppingContext = createContext<ShoppingState | null>(null)

export function ShoppingProvider({ children }: { children: ReactNode }) {
  const { household, user, offline } = useAuth()
  const hh = household?.id ?? null
  const userId = user?.id ?? null
  const [server, setServer] = useState<Data>(() => (hh && read<Data>(dataKey(hh))) || EMPTY)
  const [pending, setPending] = useState<Pending>(() => (hh && read<Pending>(pendingKey(hh))) || {})
  const [loaded, setLoaded] = useState(() => !!(hh && read(dataKey(hh))))
  const pendingRef = useRef(pending)
  pendingRef.current = pending

  const savePending = useCallback((next: Pending) => {
    pendingRef.current = next
    setPending(next)
    if (hh) write(pendingKey(hh), next)
  }, [hh])

  /** Offline gesetzte Häkchen nachreichen. Bleibt etwas hängen, versucht es der nächste Abgleich erneut. */
  const flush = useCallback(async () => {
    const sb = supabase
    const entries = Object.entries(pendingRef.current)
    if (!sb || !entries.length || !navigator.onLine) return
    const rest = { ...pendingRef.current }
    for (const [id, p] of entries) {
      const { error } = await sb.from('shopping_item')
        .update({ checked: p.checked, checked_at: p.checked ? p.at : null, checked_by: p.checked ? userId : null })
        .eq('id', id)
      if (!error) {
        delete rest[id]
        // Sofort in den Server-Stand übernehmen, damit das Häkchen beim Neuladen nicht kurz zurückspringt.
        setServer((prev) => applyPending(prev, { [id]: p }, userId))
      } else if (/fetch|network/i.test(error.message)) break
      else delete rest[id] // Eintrag gibt es nicht mehr: verwerfen.
    }
    savePending(rest)
  }, [savePending, userId])

  const refresh = useCallback(async () => {
    if (!hh) return
    try {
      await flush()
      const data = await fetchAll()
      setServer(data)
      write(dataKey(hh), data)
    } catch {
      // Offline: beim gemerkten Stand bleiben.
    } finally {
      setLoaded(true)
    }
  }, [hh, flush])

  // Live-Abgleich: Jede Änderung (auch vom anderen Handy) lädt die Liste kurz danach neu.
  useEffect(() => {
    const cached = hh ? read<Data>(dataKey(hh)) : null
    setServer(cached ?? EMPTY)
    setPending((hh && read<Pending>(pendingKey(hh))) || {})
    setLoaded(!!cached)
    if (!hh || !supabase) return
    refresh()

    let timer: ReturnType<typeof setTimeout> | undefined
    const soon = () => {
      clearTimeout(timer)
      timer = setTimeout(refresh, 250)
    }
    const channel = supabase.channel(`shopping-${hh}`)
    for (const table of ['shopping_list', 'list_recipe', 'shopping_item', 'item_contribution']) {
      channel.on('postgres_changes', { event: '*', schema: 'public', table }, soon)
    }
    // Nach einem Verbindungsabbruch verpasste Änderungen nachholen.
    channel.subscribe((status) => status === 'SUBSCRIBED' && soon())

    const onVisible = () => document.visibilityState === 'visible' && soon()
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('online', soon)
    return () => {
      clearTimeout(timer)
      supabase?.removeChannel(channel)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('online', soon)
    }
  }, [hh, refresh])

  const data = useMemo(() => applyPending(server, pending, userId), [server, pending, userId])
  const lebensmittel = data.lists.find((l) => l.kind === 'lebensmittel') ?? null

  const ensureOnline = useCallback(() => {
    if (!supabase || !hh) throw new Error('Nicht angemeldet')
    if (offline || !navigator.onLine) throw new Error('Ohne Internet geht das gerade nicht. Abhaken klappt aber auch offline.')
    return supabase
  }, [hh, offline])

  /** Schreiben, dann sofort neu laden (Realtime kommt zusätzlich). */
  const run = useCallback(async (fn: (sb: NonNullable<typeof supabase>) => PromiseLike<{ error: { message: string } | null }>) => {
    const sb = ensureOnline()
    const { error } = await fn(sb)
    if (error) throw new Error(error.message)
    await refresh()
  }, [ensureOnline, refresh])

  /**
   * Steht schon "Zwiebel" (alter Eintrag) oder "große Zwiebeln" auf der Liste, dessen Namen übernehmen,
   * damit die Datenbank die Mengen in dieselbe Zeile addiert.
   */
  const sameAsExisting = useCallback((listId: string | undefined, name: string, unit: string | null) => {
    const key = listName(name).toLowerCase()
    const hit = data.items.find((it) => it.list_id === listId && (it.unit ?? 'Stück') === (unit ?? 'Stück')
      && listName(it.name).toLowerCase() === key)
    return hit?.name ?? name
  }, [data.items])

  const addRecipe = useCallback(async (recipe: Recipe, servings: number) => {
    const items = recipe.ingredients
      .filter((i) => i.name.trim() && !skipOnList(i.name))
      .map((i) => {
        const base = toBase(scaleAmount(i.amount, recipe.servings, servings), i.unit)
        const name = sameAsExisting(lebensmittel?.id, listName(i.name), base.unit)
        return { name, amount: base.amount, unit: base.unit, aisle: aisleFor(name, data.aisles) }
      })
    await run((sb) => sb.rpc('add_recipe_to_list', { p_recipe_id: recipe.id, p_servings: servings, p_items: items }))
    return items.length
  }, [run, data.aisles, sameAsExisting, lebensmittel?.id])

  const removeRecipe = useCallback((id: string) => run((sb) => sb.rpc('remove_recipe_from_list', { p_list_recipe_id: id })), [run])

  const addManual = useCallback(async (listId: string, text: string) => {
    const parsed = parseItemInput(text)
    if (!parsed) return
    const canonical = listName(parsed.name)
    // "Milch" ohne Angabe: gleich in Litern führen, "Mehl" in Gramm. Mit Zahl ("2 Milch") wird gezählt.
    const base = toBase(parsed.amount, parsed.unit ?? (parsed.amount == null ? defaultUnit(canonical) : null))
    const name = sameAsExisting(listId, canonical, base.unit)
    await run((sb) => sb.rpc('add_manual_item', {
      p_list_id: listId, p_name: name, p_amount: base.amount, p_unit: base.unit, p_aisle: aisleFor(name, data.aisles),
    }))
  }, [run, data.aisles, sameAsExisting])

  // Abhaken geht immer sofort, auch ohne Netz (im Laden!). Der Server bekommt es, sobald er erreichbar ist.
  const toggle = useCallback((itemId: string, checked?: boolean) => {
    const item = data.items.find((i) => i.id === itemId)
    if (!item) return
    const current = pendingRef.current[itemId]?.checked ?? item.checked
    savePending({ ...pendingRef.current, [itemId]: { checked: checked ?? !current, at: new Date().toISOString() } })
    void flush().then(() => {
      if (!Object.keys(pendingRef.current).length) void refresh()
    })
  }, [data.items, savePending, flush, refresh])

  const setAmount = useCallback((itemId: string, amount: number | null) =>
    run((sb) => sb.rpc('set_item_amount', { p_item_id: itemId, p_amount: amount })), [run])

  const setUnit = useCallback((itemId: string, unit: string) =>
    run((sb) => sb.from('shopping_item').update({ unit }).eq('id', itemId)), [run])

  const setAisle = useCallback(async (itemId: string, aisle: string) => {
    const item = data.items.find((i) => i.id === itemId)
    if (!item) return
    await run(async (sb) => {
      const r = await sb.from('shopping_item').update({ aisle }).eq('id', itemId)
      if (r.error) return r
      // Merken, damit die Zutat künftig gleich im richtigen Gang landet.
      return sb.from('aisle_choice').upsert({ name_key: item.name.trim().toLowerCase(), aisle, household_id: hh })
    })
  }, [run, data.items, hh])

  const deleteItem = useCallback((itemId: string) => run((sb) => sb.from('shopping_item').delete().eq('id', itemId)), [run])
  const clearChecked = useCallback((listId: string) => run((sb) => sb.rpc('clear_checked', { p_list_id: listId })), [run])

  const createList = useCallback(async (name: string) => {
    const sb = ensureOnline()
    const { data: row, error } = await sb.from('shopping_list').insert({ name: name.trim(), position: 100 + data.lists.length }).select('id').single()
    if (error) throw new Error(error.message)
    await refresh()
    return row.id as string
  }, [ensureOnline, refresh, data.lists.length])

  const renameList = useCallback((listId: string, name: string) =>
    run((sb) => sb.from('shopping_list').update({ name: name.trim() }).eq('id', listId)), [run])
  const deleteList = useCallback((listId: string) => run((sb) => sb.from('shopping_list').delete().eq('id', listId)), [run])

  const value = useMemo<ShoppingState>(() => ({
    ...data, loaded, unsynced: Object.keys(pending).length, lebensmittel, refresh,
    addRecipe, removeRecipe, addManual, toggle, setAmount, setAisle, setUnit, deleteItem, clearChecked, createList, renameList, deleteList,
  }), [data, loaded, pending, lebensmittel, refresh, addRecipe, removeRecipe, addManual, toggle, setAmount, setAisle, setUnit, deleteItem, clearChecked, createList, renameList, deleteList])

  return <ShoppingContext.Provider value={value}>{children}</ShoppingContext.Provider>
}

export function useShopping() {
  const ctx = useContext(ShoppingContext)
  if (!ctx) throw new Error('useShopping außerhalb von ShoppingProvider')
  return ctx
}
