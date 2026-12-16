import { useMemo, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { BackIcon, CloseIcon, PlusIcon } from '../components/icons'
import { Orbs } from '../components/Orbs'
import { Sheet } from '../components/Sheet'
import { SwipeRow } from '../components/SwipeRow'
import { useToast } from '../components/Toast'
import { useAuth } from '../lib/auth'
import { AISLES, defaultUnit, groupItems, sumContributions, toBase } from '../lib/shopping-logic'
import { useShopping, type ListRecipe, type ShoppingItem, type ShoppingList } from '../lib/shopping'
import { formatQuantity, parseAmount } from '../lib/units'

export function Einkaufsliste() {
  const { members, user } = useAuth()
  const shop = useShopping()
  const { id: listId } = useParams()
  const navigate = useNavigate()
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [editItem, setEditItem] = useState<ShoppingItem | null>(null)
  const [listSheet, setListSheet] = useState<ShoppingList | null>(null)
  const input = useRef<HTMLInputElement>(null)
  const toast = useToast()
  // Erledigtes ist standardmäßig zugeklappt, damit die Liste kurz bleibt.
  const [doneOpen, setDoneOpen] = useState(false)

  // Der Reiter öffnet immer die Lebensmittelliste, andere Listen über die Übersicht.
  const list = listId ? shop.lists.find((l) => l.id === listId) ?? null : shop.lebensmittel
  const title = !list ? 'Einkaufsliste' : list.kind === 'lebensmittel' ? 'Einkaufsliste' : list.name

  const items = useMemo(() => shop.items.filter((i) => i.list_id === list?.id), [shop.items, list?.id])
  const recipesOnList = shop.listRecipes.filter((r) => r.list_id === list?.id)
  const { groups, done } = useMemo(() => groupItems(items), [items])

  const nameOf = (uid: string | null) => (uid && uid === user?.id ? 'dir' : members.find((m) => m.user_id === uid)?.display_name ?? 'jemandem')

  async function attempt(fn: () => Promise<unknown>) {
    setError('')
    setBusy(true)
    try {
      await fn()
      return true
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Etwas ist schiefgelaufen.')
      return false
    } finally {
      setBusy(false)
    }
  }

  async function add(e: FormEvent) {
    e.preventDefault()
    if (!list || !text.trim()) return
    if (await attempt(() => shop.addManual(list.id, text))) {
      setText('')
      input.current?.focus()
    }
  }

  function subtitle(item: ShoppingItem) {
    if (item.checked) return `abgehakt von ${nameOf(item.checked_by)}`
    const titles = [...new Set(item.contributions.filter((c) => c.list_recipe_id)
      .map((c) => shop.listRecipes.find((r) => r.id === c.list_recipe_id)?.recipe_title).filter(Boolean))]
    const manual = item.contributions.find((c) => !c.list_recipe_id)
    const fromRecipes = titles.length === 0 ? '' : titles.length <= 2 ? `aus ${titles.join(' und ')}` : `aus ${titles.length} Rezepten`
    if (fromRecipes && manual) return `${fromRecipes} + von Hand`
    if (fromRecipes) return fromRecipes
    return manual ? `von ${nameOf(manual.created_by)} hinzugefügt` : ''
  }

  const row = (item: ShoppingItem) => {
    const sum = sumContributions(item.contributions)
    // Ohne Menge nur die drei Punkte zeigen, kein einsames „ml“.
    const qty = sum == null ? '' : formatQuantity(sum, item.unit ?? 'Stück')
    const sub = subtitle(item)
    return (
      <SwipeRow key={item.id} className={item.checked ? 'item item--done' : 'item'} deleteLabel="Löschen" onDelete={() => removeItem(item)}>
        <label className="item-main">
          <input type="checkbox" checked={item.checked} onChange={() => check(item)} />
          <span className="item-text">
            <span className="item-name">{item.name}</span>
            {sub && <span className="item-sub">{sub}</span>}
          </span>
        </label>
        <button className="item-qty" onClick={() => setEditItem(item)} aria-label={`${item.name} bearbeiten${qty ? `, ${qty}` : ''}`}>
          {qty || <span className="item-more" aria-hidden="true">···</span>}
        </button>
      </SwipeRow>
    )
  }

  /** Abhaken mit „Rückgängig“: Abgehaktes rutscht nach unten, ein Fehltipp ist so schnell behoben. */
  function check(item: ShoppingItem) {
    const wasChecked = item.checked
    shop.toggle(item.id)
    if (!wasChecked) toast.show({ text: `${item.name} abgehakt`, action: { label: 'Rückgängig', run: () => shop.toggle(item.id, false) } })
  }

  async function removeItem(item: ShoppingItem) {
    const fromRecipe = item.contributions.some((c) => c.list_recipe_id)
    if (fromRecipe && !confirm(`„${item.name}“ kommt aus einem Rezept. Trotzdem löschen?`)) return
    if (await attempt(() => shop.deleteItem(item.id))) toast.show({ text: `${item.name} gelöscht` })
  }

  return (
    <>
      <Orbs variant="einkaufsliste" />
      <main className="page page--list">
        <header className="page-header">
          <div className="title-row">
            <Link to="/einkaufsliste/listen" className="icon-btn glass" aria-label="Alle Listen"><BackIcon /></Link>
            <h1 className="page-title">{title}</h1>
          </div>
          {list?.kind !== 'custom' && <Link to="/haushalt" className="btn-pill glass">
            <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="9" cy="8" r="4" /><path d="M2 21v-1a6 6 0 0 1 12 0v1" /><path d="M19 8v6M16 11h6" /></svg>
            Teilen
          </Link>}
        </header>
        {list?.kind !== 'custom' && <div className="members-row">
          <div className="avatars">
            {members.map((m) => (
              <span key={m.user_id} className="avatar" title={m.display_name}>{m.display_name.slice(0, 1).toUpperCase()}</span>
            ))}
          </div>
          <span>{members.length > 1 ? 'Gemeinsame Liste · live synchronisiert' : 'Lade jemanden über „Teilen“ ein'}</span>
        </div>}

        {shop.loaded && listId && !list && (
          <section className="empty glass">
            <h2>Diese Liste gibt es nicht mehr</h2>
            <Link to="/einkaufsliste/listen" className="btn-ghost">Zu allen Listen</Link>
          </section>
        )}

        {list && (
          <form className="add-item" onSubmit={add}>
            <label htmlFor="neu" className="visually-hidden">Artikel hinzufügen</label>
            <input id="neu" ref={input} className="glass" type="text" placeholder="Artikel hinzufügen …" autoComplete="off" enterKeyHint="done"
              value={text} onChange={(e) => setText(e.target.value)} />
            <button type="submit" aria-label="Artikel hinzufügen" disabled={busy || !text.trim()}><PlusIcon width={20} height={20} /></button>
          </form>
        )}
        {list && <p className="hint add-hint">z. B. „500 g Mehl“, „Milch 1 l“ oder „Spülmittel“</p>}

        {error && <p className="error" role="alert">{error}</p>}
        {shop.unsynced > 0 && (
          <p className="hint sync-hint" role="status">
            {shop.unsynced === 1 ? '1 Häkchen wird' : `${shop.unsynced} Häkchen werden`} übertragen, sobald du wieder online bist.
          </p>
        )}

        {list?.kind === 'lebensmittel' && recipesOnList.length > 0 && (
          <RecipesOnList recipes={recipesOnList} busy={busy} onRemove={(r) => attempt(() => shop.removeRecipe(r.id))} />
        )}

        {shop.loaded && list && items.length === 0 && (
          <section className="empty glass">
            <h2>Die Liste ist leer</h2>
            <p>{list.kind === 'lebensmittel'
              ? 'Tippe auf einer Rezeptseite auf „Auf die Einkaufsliste“ oder schreib oben einen Artikel hinein.'
              : 'Schreib oben einen Artikel hinein. Diese Liste ist unabhängig von den Rezepten.'}</p>
          </section>
        )}

        {groups.map((g) => (
          <section key={g.aisle} aria-labelledby={`gang-${g.aisle}`}>
            <h2 id={`gang-${g.aisle}`} className="section-label">{g.label}</h2>
            <ul className="items glass">{g.items.map(row)}</ul>
          </section>
        ))}

        {done.length > 0 && (
          <section aria-labelledby="erledigt">
            <div className="list-section-head">
              <h2 id="erledigt" className="section-label">
                <button type="button" className="done-toggle" aria-expanded={doneOpen} aria-controls="erledigt-liste" onClick={() => setDoneOpen((o) => !o)}>
                  Erledigt <span className="done-count">{done.length}</span>
                </button>
              </h2>
              <button className="link" disabled={busy} onClick={() => list && attempt(() => shop.clearChecked(list.id))}>Erledigte löschen</button>
            </div>
            {doneOpen && <ul id="erledigt-liste" className="items glass">{done.map(row)}</ul>}
          </section>
        )}

        {list?.kind === 'custom' && (
          <button className="btn-ghost list-settings" onClick={() => setListSheet(list)}>Liste umbenennen oder löschen</button>
        )}
      </main>
      {toast.element}

      {editItem && (
        <ItemSheet
          item={shop.items.find((i) => i.id === editItem.id) ?? editItem}
          onClose={() => setEditItem(null)}
        />
      )}
      {listSheet && (
        <ListSheet
          list={listSheet}
          onClose={() => setListSheet(null)}
          onCreated={() => {}}
          onDeleted={() => navigate('/einkaufsliste/listen', { replace: true })}
        />
      )}
    </>
  )
}

function RecipesOnList({ recipes, busy, onRemove }: { recipes: ListRecipe[]; busy: boolean; onRemove: (r: ListRecipe) => void }) {
  return (
    <details className="on-list glass">
      <summary>
        Rezepte auf der Liste <span className="on-list-count">{recipes.length}</span>
      </summary>
      <ul>
        {recipes.map((r) => (
          <li key={r.id}>
            {r.recipe_id ? <Link to={`/rezept/${r.recipe_id}`}>{r.recipe_title}</Link> : <span>{r.recipe_title}</span>}
            <span className="on-list-servings">{r.servings} {r.servings === 1 ? 'Portion' : 'Portionen'}</span>
            <button className="icon-btn" disabled={busy} aria-label={`${r.recipe_title} von der Liste nehmen`}
              onClick={() => confirm(`„${r.recipe_title}“ von der Liste nehmen? Seine Zutaten verschwinden auch, wenn sie schon abgehakt sind.`) && onRemove(r)}>
              <CloseIcon />
            </button>
          </li>
        ))}
      </ul>
    </details>
  )
}

/** Wie die Menge im Blatt erscheint: 1500 ml als 1,5 l; "Milch" ohne Angabe gleich in l. */
function initialDisplay(name: string, unit: string, sum: number | null): { unit: string; amount: number | null } {
  if (sum == null) {
    if (unit === 'Stück') {
      const d = defaultUnit(name)
      if (d) return { unit: d === 'ml' ? 'l' : 'g', amount: null }
    }
    return { unit: unit === 'ml' && defaultUnit(name) === 'ml' ? 'l' : unit, amount: null }
  }
  if (unit === 'g' && sum >= 1000) return { unit: 'kg', amount: sum / 1000 }
  if (unit === 'ml' && sum >= 1000) return { unit: 'l', amount: sum / 1000 }
  return { unit, amount: sum }
}

function ItemSheet({ item, onClose }: { item: ShoppingItem; onClose: () => void }) {
  const shop = useShopping()
  const sum = sumContributions(item.contributions)
  const fromRecipe = item.contributions.some((c) => c.list_recipe_id)
  const baseUnit = item.unit ?? 'Stück'
  // Zutaten aus Rezepten: nur zwischen g/kg bzw. ml/l wechseln, sonst stimmen die Summen nicht mehr.
  const units = fromRecipe
    ? (baseUnit === 'g' ? ['g', 'kg'] : baseUnit === 'ml' ? ['ml', 'l'] : [baseUnit])
    : [...new Set(['Stück', 'g', 'kg', 'ml', 'l', baseUnit])]
  const start = initialDisplay(item.name, baseUnit, sum)
  const [unit, setUnit] = useState(start.unit)
  const [amount, setAmount] = useState(start.amount == null ? '' : String(start.amount).replace('.', ','))
  const [aisle, setAisle] = useState(item.aisle)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  function pickUnit(next: string) {
    // Zahl mit umrechnen, wenn nur zwischen g/kg oder ml/l gewechselt wird.
    const n = parseAmount(amount)
    if (n != null && !isNaN(n)) {
      const factor = (unit === 'g' && next === 'kg') || (unit === 'ml' && next === 'l') ? 1 / 1000
        : (unit === 'kg' && next === 'g') || (unit === 'l' && next === 'ml') ? 1000 : 1
      if (factor !== 1) setAmount(String(Math.round(n * factor * 1000) / 1000).replace('.', ','))
    }
    setUnit(next)
  }

  async function save(e: FormEvent) {
    e.preventDefault()
    const parsed = parseAmount(amount)
    if (parsed !== null && (isNaN(parsed) || parsed <= 0)) return setError('Die Menge kann ich nicht lesen. Beispiele: 2, 1,5 oder 1/2')
    setBusy(true)
    setError('')
    try {
      const base = toBase(parsed, unit)
      // Ohne Menge rechnet toBase nicht um: kg und l trotzdem als g bzw. ml speichern.
      const nextUnit = ({ kg: 'g', l: 'ml' } as Record<string, string>)[base.unit ?? ''] ?? base.unit ?? 'Stück'
      if (nextUnit !== baseUnit) await shop.setUnit(item.id, nextUnit)
      if (nextUnit !== baseUnit || base.amount !== sum) await shop.setAmount(item.id, base.amount)
      if (aisle !== item.aisle) await shop.setAisle(item.id, aisle)
      onClose()
    } catch (err) {
      const msg = err instanceof Error ? err.message : ''
      setError(/duplicate|shopping_item_merge/i.test(msg)
        ? `„${item.name}“ steht in dieser Einheit schon auf der Liste.`
        : msg || 'Etwas ist schiefgelaufen.')
      setBusy(false)
    }
  }

  async function remove() {
    if (fromRecipe && !confirm(`„${item.name}“ kommt aus einem Rezept. Trotzdem löschen?`)) return
    setBusy(true)
    try {
      await shop.deleteItem(item.id)
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Etwas ist schiefgelaufen.')
      setBusy(false)
    }
  }

  return (
    <Sheet title={item.name} onClose={onClose}>
      <form className="stack" onSubmit={save}>
        <label className="field-label" htmlFor="menge">Menge</label>
        <div className="qty-row">
          <input id="menge" className="field" inputMode="decimal" placeholder="ohne Menge" value={amount} onChange={(e) => setAmount(e.target.value)} />
          {units.length > 1 && (
            <div className="unit-pick" role="radiogroup" aria-label="Einheit">
              {units.map((u) => (
                <button key={u} type="button" role="radio" aria-checked={unit === u} className={unit === u ? 'unit-opt unit-opt--on' : 'unit-opt'} onClick={() => pickUnit(u)}>{u}</button>
              ))}
            </div>
          )}
          {units.length === 1 && <span className="unit-fixed">{unit}</span>}
        </div>
        <label className="field-label" htmlFor="gang">Gang im Supermarkt</label>
        <select id="gang" className="field" value={aisle} onChange={(e) => setAisle(e.target.value)}>
          {AISLES.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
        <p className="hint">Den Gang merkt sich die App für „{item.name}“.</p>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn-primary" disabled={busy}>Speichern</button>
        <button type="button" className="btn-danger" disabled={busy} onClick={remove}>Eintrag löschen</button>
      </form>
    </Sheet>
  )
}

export function ListSheet({ list, onClose, onCreated, onDeleted }: {
  list: ShoppingList | null
  onClose: () => void
  onCreated: (id: string) => void
  onDeleted: () => void
}) {
  const shop = useShopping()
  const [name, setName] = useState(list?.name ?? '')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function save(e: FormEvent) {
    e.preventDefault()
    if (!name.trim()) return setError('Gib der Liste einen Namen.')
    setBusy(true)
    try {
      if (list) await shop.renameList(list.id, name)
      else onCreated(await shop.createList(name))
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Etwas ist schiefgelaufen.')
      setBusy(false)
    }
  }

  async function remove() {
    if (!list || !confirm(`Liste „${list.name}“ mit allen Einträgen löschen?`)) return
    setBusy(true)
    try {
      await shop.deleteList(list.id)
      onDeleted()
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Etwas ist schiefgelaufen.')
      setBusy(false)
    }
  }

  return (
    <Sheet title={list ? 'Liste bearbeiten' : 'Neue Liste'} onClose={onClose}>
      <form className="stack" onSubmit={save}>
        <label className="field-label" htmlFor="listenname">Name</label>
        <input id="listenname" className="field" maxLength={40} placeholder="z. B. Drogerie" value={name} onChange={(e) => setName(e.target.value)} autoFocus />
        {!list && <p className="hint">Eigene Listen sind für euch beide sichtbar und unabhängig von den Rezepten.</p>}
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn-primary" disabled={busy}>{list ? 'Speichern' : 'Liste anlegen'}</button>
        {list && <button type="button" className="btn-danger" disabled={busy} onClick={remove}>Liste löschen</button>}
      </form>
    </Sheet>
  )
}
