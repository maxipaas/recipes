import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import { BackIcon, CloseIcon, ImageIcon, PlusIcon } from '../components/icons'
import { Orbs } from '../components/Orbs'
import { OVEN_MODES, OVEN_RACKS, useRecipes, type OvenMode, type OvenRack, type Recipe } from '../lib/recipes'
import { UNITS, normalizeUnit, parseAmount } from '../lib/units'
import { normalizeSourceUrl } from '../lib/url'
import { clearDraft, readDraft } from '../lib/extract'

type Row = { key: number; amount: string; unit: string; name: string; note: string }

let nextKey = 1
const emptyRow = (): Row => ({ key: nextKey++, amount: '', unit: '', name: '', note: '' })

const numberText = (n: number | null) => (n == null ? '' : String(n).replace('.', ','))
const toInt = (s: string) => {
  const t = s.trim()
  if (!t) return null
  const n = Number(t)
  return Number.isInteger(n) && n >= 0 ? n : NaN
}

/** Rezept von Hand anlegen (/rezept/neu) oder bearbeiten (/rezept/:id/bearbeiten). */
export function RecipeForm() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { recipes, categories, imageUrl, saveRecipe, deleteRecipe, addCategory, loaded } = useRecipes()
  const existing: Recipe | undefined = useMemo(() => recipes.find((r) => r.id === id), [recipes, id])

  const [title, setTitle] = useState('')
  const [servings, setServings] = useState('2')
  const [prep, setPrep] = useState('')
  const [cook, setCook] = useState('')
  const [rest, setRest] = useState('')
  const [ovenTemp, setOvenTemp] = useState('')
  const [ovenMode, setOvenMode] = useState<OvenMode | ''>('')
  const [ovenRack, setOvenRack] = useState<OvenRack | ''>('')
  const [ovenMin, setOvenMin] = useState('')
  const [rows, setRows] = useState<Row[]>(() => [emptyRow(), emptyRow(), emptyRow()])
  const [steps, setSteps] = useState<string[]>([''])
  const [source, setSource] = useState('')
  const [categoryIds, setCategoryIds] = useState<string[]>([])
  const [photo, setPhoto] = useState<File | null>(null)
  const [removePhoto, setRemovePhoto] = useState(false)
  const [newCategory, setNewCategory] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const filled = useRef(false)
  const [params] = useSearchParams()
  // Eingelesenes Rezept: nur bei einem neuen Rezept mit ?entwurf=1.
  const [draft] = useState(() => (!id && params.get('entwurf') ? readDraft() : null))

  useEffect(() => {
    if (!draft || filled.current) return
    filled.current = true
    setTitle(draft.title)
    if (draft.servings) setServings(String(draft.servings))
    setPrep(numberText(draft.prep_min))
    setCook(numberText(draft.cook_min))
    setRest(numberText(draft.rest_min))
    setOvenTemp(numberText(draft.oven_temp))
    setOvenMode(draft.oven_mode ?? '')
    setOvenRack(draft.oven_rack ?? '')
    setOvenMin(numberText(draft.oven_min))
    setRows([
      ...draft.ingredients.map((i) => ({
        key: nextKey++,
        amount: numberText(i.amount),
        unit: normalizeUnit(i.unit) ?? '',
        name: i.name,
        note: i.note ?? '',
      })),
      emptyRow(),
    ])
    setSteps(draft.steps.length ? [...draft.steps, ''] : [''])
    setSource(draft.source_url ?? '')
  }, [draft])

  // Beim Bearbeiten einmal mit dem gespeicherten Rezept füllen.
  useEffect(() => {
    if (!existing || filled.current) return
    filled.current = true
    setTitle(existing.title)
    setServings(String(existing.servings))
    setPrep(numberText(existing.prep_min))
    setCook(numberText(existing.cook_min))
    setRest(numberText(existing.rest_min))
    setOvenTemp(numberText(existing.oven_temp))
    setOvenMode(existing.oven_mode ?? '')
    setOvenRack(existing.oven_rack ?? '')
    setOvenMin(numberText(existing.oven_min))
    setRows([
      ...existing.ingredients.map((i) => ({ key: nextKey++, amount: numberText(i.amount), unit: i.unit ?? '', name: i.name, note: i.note ?? '' })),
      emptyRow(),
    ])
    setSteps(existing.steps.length ? [...existing.steps, ''] : [''])
    setSource(existing.source_url ?? '')
    setCategoryIds(existing.category_ids)
  }, [existing])

  const preview = useMemo(() => (photo ? URL.createObjectURL(photo) : null), [photo])
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview) }, [preview])
  const shownImage = preview ?? (removePhoto ? null : imageUrl(existing?.image_path ?? null))

  if (id && !existing) {
    return (
      <main className="page page--centered">
        <p className="hint">{loaded ? 'Dieses Rezept gibt es nicht mehr.' : 'Lade …'}</p>
        <button className="btn-ghost" onClick={() => navigate('/')}>Zum Rezeptbuch</button>
      </main>
    )
  }

  function updateRow(key: number, patch: Partial<Row>) {
    setRows((rs) => {
      const next = rs.map((r) => (r.key === key ? { ...r, ...patch } : r))
      // Immer eine leere Zeile am Ende, damit man einfach weitertippen kann.
      const last = next[next.length - 1]
      return last.name || last.amount || last.unit ? [...next, emptyRow()] : next
    })
  }

  function updateStep(i: number, text: string) {
    setSteps((s) => {
      const next = s.map((x, j) => (j === i ? text : x))
      return next[next.length - 1].trim() ? [...next, ''] : next
    })
  }

  async function createCategory() {
    if (!newCategory.trim()) return
    try {
      const c = await addCategory(newCategory)
      setCategoryIds((ids) => [...ids, c.id])
      setNewCategory('')
    } catch (e) {
      setError((e as Error).message)
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError(null)

    const servingsNum = toInt(servings)
    if (!servingsNum || Number.isNaN(servingsNum) || servingsNum > 99) return setError('Portionen: bitte eine Zahl von 1 bis 99.')
    const times = { prep_min: toInt(prep), cook_min: toInt(cook), rest_min: toInt(rest), oven_temp: toInt(ovenTemp), oven_min: toInt(ovenMin) }
    if (Object.values(times).some((v) => Number.isNaN(v))) return setError('Zeiten und Temperatur bitte als ganze Zahlen.')
    if (times.oven_temp != null && (times.oven_temp < 30 || times.oven_temp > 300)) return setError('Backofen-Temperatur bitte zwischen 30 und 300 °C.')

    const ingredients = []
    for (const r of rows) {
      if (!r.name.trim() && !r.amount.trim() && !r.unit.trim()) continue
      if (!r.name.trim()) return setError('Jede Zutat braucht einen Namen.')
      const amount = parseAmount(r.amount)
      if (amount != null && (Number.isNaN(amount) || amount <= 0)) return setError(`Menge bei „${r.name}“ nicht lesbar. Beispiele: 200, 1,5, 1/2`)
      ingredients.push({ name: r.name.trim(), amount, unit: normalizeUnit(r.unit), note: r.note.trim() || null })
    }

    const sourceUrl = normalizeSourceUrl(source)
    if (sourceUrl === undefined) return setError('Die Quelle muss ein normaler Link sein (https://…).')

    setBusy(true)
    try {
      const savedId = await saveRecipe(
        {
          id: existing?.id,
          title: title.trim(),
          servings: servingsNum,
          image_path: removePhoto ? null : existing?.image_path ?? null,
          source_url: sourceUrl,
          ...times,
          oven_mode: ovenMode || null,
          oven_rack: ovenRack || null,
          steps: steps.map((s) => s.trim()).filter(Boolean),
          ingredients,
          category_ids: categoryIds,
        },
        photo,
      )
      if (draft) clearDraft()
      // Beim Bearbeiten zurück zur Rezeptseite, damit sie nicht doppelt im Verlauf liegt.
      if (existing && (window.history.state?.idx ?? 0) > 0) navigate(-1)
      else navigate(`/rezept/${savedId}`, { replace: true })
    } catch (err) {
      setError((err as Error).message)
      setBusy(false)
    }
  }

  async function remove() {
    if (!existing || !window.confirm(`„${existing.title}“ wirklich löschen? Das lässt sich nicht rückgängig machen.`)) return
    setBusy(true)
    try {
      await deleteRecipe(existing)
      navigate('/', { replace: true })
    } catch (err) {
      setError((err as Error).message)
      setBusy(false)
    }
  }

  return (
    <>
      <Orbs variant="einlesen" />
      <main className="page page--form">
        <header className="page-header">
          <button type="button" className="icon-btn glass-strong" aria-label="Zurück" onClick={() => navigate(-1)}>
            <BackIcon />
          </button>
          <h1 className="page-title page-title--small">{existing ? 'Rezept bearbeiten' : draft ? 'Eingelesenes Rezept' : 'Neues Rezept'}</h1>
          <span style={{ width: 44 }} />
        </header>
        {draft && (
          <p className="draft-banner glass" role="note">
            Das hat Claude erkannt. Prüf Mengen und Schritte, ergänze Foto und Kategorien und tipp dann auf Speichern.
          </p>
        )}

        <form className="stack" onSubmit={submit} noValidate>
          <div className="photo-picker glass">
            {shownImage ? <img src={shownImage} alt="" /> : <ImageIcon />}
            <div className="photo-actions">
              <button type="button" className="btn-pill glass-strong" onClick={() => fileInput.current?.click()}>
                {shownImage ? 'Foto ändern' : 'Foto hinzufügen'}
              </button>
              {shownImage && (
                <button type="button" className="btn-pill glass-strong" onClick={() => { setPhoto(null); setRemovePhoto(true) }}>
                  Entfernen
                </button>
              )}
            </div>
            <input ref={fileInput} type="file" accept="image/*" hidden
              onChange={(e) => { const f = e.target.files?.[0]; if (f) { setPhoto(f); setRemovePhoto(false) } e.target.value = '' }} />
          </div>

          <label className="field-label" htmlFor="title">Titel</label>
          <input id="title" className="field glass" required maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} />

          <label className="field-label" htmlFor="servings">Portionen</label>
          <input id="servings" className="field glass field--short" inputMode="numeric" value={servings} onChange={(e) => setServings(e.target.value)} />

          <fieldset className="fieldset">
            <legend className="field-label">Kategorien</legend>
            <div className="chips">
              {categories.map((c) => {
                const on = categoryIds.includes(c.id)
                return (
                  <button key={c.id} type="button" className={`chip ${on ? 'chip--on' : 'glass'}`} aria-pressed={on}
                    onClick={() => setCategoryIds((ids) => (on ? ids.filter((x) => x !== c.id) : [...ids, c.id]))}>
                    {c.name}
                  </button>
                )
              })}
            </div>
            <div className="inline-add">
              <label className="visually-hidden" htmlFor="newcat">Neue Kategorie</label>
              <input id="newcat" className="field glass" placeholder="Neue Kategorie …" maxLength={30} value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); createCategory() } }} />
              <button type="button" className="icon-btn icon-btn--accent" aria-label="Kategorie anlegen" onClick={createCategory}><PlusIcon /></button>
            </div>
          </fieldset>

          <fieldset className="fieldset">
            <legend className="field-label">Zeiten (Minuten)</legend>
            <div className="grid-3">
              <NumberField id="prep" label="Vorbereiten" value={prep} onChange={setPrep} />
              <NumberField id="cook" label="Kochen/Backen" value={cook} onChange={setCook} />
              <NumberField id="rest" label="Ruhen" value={rest} onChange={setRest} />
            </div>
          </fieldset>

          <fieldset className="fieldset">
            <legend className="field-label">Backofen</legend>
            <div className="grid-2">
              <NumberField id="otemp" label="Temperatur °C" value={ovenTemp} onChange={setOvenTemp} />
              <NumberField id="omin" label="Dauer (Min)" value={ovenMin} onChange={setOvenMin} />
              <label className="mini-field">
                <span>Modus</span>
                <select className="field glass" aria-label="Backofen-Modus" value={ovenMode} onChange={(e) => setOvenMode(e.target.value as OvenMode | '')}>
                  <option value="">–</option>
                  {Object.entries(OVEN_MODES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </label>
              <label className="mini-field">
                <span>Schiene</span>
                <select className="field glass" aria-label="Schiene" value={ovenRack} onChange={(e) => setOvenRack(e.target.value as OvenRack | '')}>
                  <option value="">–</option>
                  {Object.entries(OVEN_RACKS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </label>
            </div>
            <p className="hint">Leer lassen, wenn das Rezept nichts dazu sagt.</p>
          </fieldset>

          <fieldset className="fieldset">
            <legend className="field-label">Zutaten für {servings || '?'} Portionen</legend>
            <datalist id="units">{UNITS.map((u) => <option key={u} value={u} />)}</datalist>
            <div className="ingredient-rows">
              {rows.map((r, i) => (
                <div key={r.key} className="ingredient-row">
                  <input className="field glass" aria-label={`Menge ${i + 1}`} placeholder="200" inputMode="decimal"
                    value={r.amount} onChange={(e) => updateRow(r.key, { amount: e.target.value })} />
                  <input className="field glass" aria-label={`Einheit ${i + 1}`} placeholder="g" list="units" autoCapitalize="off"
                    value={r.unit} onChange={(e) => updateRow(r.key, { unit: e.target.value })} />
                  <input className="field glass" aria-label={`Zutat ${i + 1}`} placeholder="Zutat"
                    value={r.name} onChange={(e) => updateRow(r.key, { name: e.target.value })} />
                  {r.note && (
                    <span className="row-note">
                      {r.note}
                      <button type="button" aria-label={`Hinweis „${r.note}“ entfernen`} onClick={() => updateRow(r.key, { note: '' })}><CloseIcon /></button>
                    </span>
                  )}
                  {i < rows.length - 1 && (
                    <button type="button" className="icon-btn" aria-label={`Zutat ${r.name || i + 1} entfernen`}
                      onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))}><CloseIcon /></button>
                  )}
                </div>
              ))}
            </div>
          </fieldset>

          <fieldset className="fieldset">
            <legend className="field-label">Schritte</legend>
            <ol className="step-inputs">
              {steps.map((s, i) => (
                <li key={i}>
                  <span className="step-num" aria-hidden="true">{i + 1}</span>
                  <textarea className="field glass field--area" aria-label={`Schritt ${i + 1}`} rows={2}
                    placeholder={i === 0 ? 'Was ist zu tun?' : 'Nächster Schritt …'} value={s}
                    onChange={(e) => updateStep(i, e.target.value)} />
                </li>
              ))}
            </ol>
          </fieldset>

          <label className="field-label" htmlFor="source">Quelle (Link)</label>
          <input id="source" className="field glass" type="url" inputMode="url" autoCapitalize="off" autoCorrect="off"
            placeholder="https://www.tiktok.com/…" value={source} onChange={(e) => setSource(e.target.value)} />

          {error && <p className="error" role="alert">{error}</p>}
          <button className="btn-primary" disabled={busy || !title.trim()}>{busy ? 'Speichere …' : 'Speichern'}</button>
          {existing && <button type="button" className="btn-danger" onClick={remove} disabled={busy}>Rezept löschen</button>}
        </form>
      </main>
    </>
  )
}

function NumberField({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="mini-field" htmlFor={id}>
      <span>{label}</span>
      <input id={id} className="field glass" aria-label={label} inputMode="numeric" value={value} onChange={(e) => onChange(e.target.value)} />
    </label>
  )
}
