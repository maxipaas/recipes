import { useState, type FormEvent } from 'react'
import { useRecipes, type Category } from '../lib/recipes'
import { Sheet } from './Sheet'
import { ArrowRightIcon } from './icons'

/** Kategorien des Haushalts: antippen zum Umbenennen oder Löschen. */
export function CategoryManager() {
  const { categories, recipes, addCategory } = useRecipes()
  const [editing, setEditing] = useState<Category | null>(null)
  const [newName, setNewName] = useState('')
  const [error, setError] = useState('')
  const count = (id: string) => recipes.filter((r) => r.category_ids.includes(id)).length

  async function add(e: FormEvent) {
    e.preventDefault()
    if (!newName.trim()) return
    setError('')
    try {
      await addCategory(newName)
      setNewName('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ging nicht.')
    }
  }

  return (
    <>
      <ul className="card glass list cat-list">
        {categories.map((c) => {
          const n = count(c.id)
          return (
            <li key={c.id}>
              <button type="button" className="cat-row" onClick={() => setEditing(c)}>
                <span className="cat-name">{c.name}</span>
                <span className="hint">{n} {n === 1 ? 'Rezept' : 'Rezepte'}</span>
                <ArrowRightIcon width={16} height={16} />
              </button>
            </li>
          )
        })}
      </ul>
      <form className="inline-add" onSubmit={add}>
        <label className="visually-hidden" htmlFor="cat-new">Neue Kategorie</label>
        <input id="cat-new" className="field glass" placeholder="Neue Kategorie …" maxLength={30} value={newName} onChange={(e) => setNewName(e.target.value)} />
        <button className="btn-pill glass-strong" disabled={!newName.trim()}>Anlegen</button>
      </form>
      {error && <p className="error" role="alert">{error}</p>}
      {editing && <CategorySheet category={editing} used={count(editing.id)} onClose={() => setEditing(null)} />}
    </>
  )
}

function CategorySheet({ category, used, onClose }: { category: Category; used: number; onClose: () => void }) {
  const { renameCategory, deleteCategory } = useRecipes()
  const [name, setName] = useState(category.name)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function save(e: FormEvent) {
    e.preventDefault()
    if (!name.trim() || name.trim() === category.name) return onClose()
    setBusy(true)
    try {
      await renameCategory(category.id, name)
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ging nicht.')
      setBusy(false)
    }
  }

  async function remove() {
    const msg = used
      ? `„${category.name}“ löschen? ${used === 1 ? 'Ein Rezept verliert' : `${used} Rezepte verlieren`} diese Kategorie, die Rezepte selbst bleiben.`
      : `„${category.name}“ löschen?`
    if (!window.confirm(msg)) return
    setBusy(true)
    try {
      await deleteCategory(category.id)
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ging nicht.')
      setBusy(false)
    }
  }

  return (
    <Sheet title="Kategorie" onClose={onClose}>
      <form className="stack" onSubmit={save}>
        <label className="field-label" htmlFor="cat-name">Name</label>
        <input id="cat-name" className="field glass" maxLength={30} value={name} onChange={(e) => setName(e.target.value)} autoFocus />
        <p className="hint">{used ? `In ${used} ${used === 1 ? 'Rezept' : 'Rezepten'} verwendet.` : 'Noch in keinem Rezept verwendet.'}</p>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn-primary" disabled={busy || !name.trim()}>Speichern</button>
        <button type="button" className="btn-danger" onClick={remove} disabled={busy}>Kategorie löschen</button>
      </form>
    </Sheet>
  )
}
