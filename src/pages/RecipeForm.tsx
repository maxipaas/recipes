import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import { BackIcon, CloseIcon, GripIcon, ImageIcon, PlusIcon } from '../components/icons'
import { moveItem, useDragSort } from '../lib/useDragSort'
import { Orbs } from '../components/Orbs'
import { OVEN_MODES, OVEN_RACKS, useRecipes, type OvenMode, type OvenRack, type Recipe } from '../lib/recipes'
import { UNITS, normalizeUnit, parseAmount } from '../lib/units'
import { extractSourceUrl, normalizeSourceUrl } from '../lib/url'
import { clearDraft, readDraft } from '../lib/extract'
import { parseIngredientList } from '../lib/ingredient-list'
import { Sheet } from '../components/Sheet'
import { ImageCropper } from '../components/ImageCropper'
import { supabase } from '../lib/supabase'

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

  // Aus der leeren Suche im Rezeptbuch kommt der Suchbegriff als Name mit.
  const [title, setTitle] = useState(() => (id ? '' : new URLSearchParams(window.location.search).get('name')?.trim().slice(0, 120) ?? ''))
  const [servings, setServings] = useState('2')
  const [prep, setPrep] = useState('')
  const [cook, setCook] = useState('')
  const [rest, setRest] = useState('')
  const [ovenTemp, setOvenTemp] = useState('')
  const [ovenMode, setOvenMode] = useState<OvenMode | ''>('')
  const [ovenRack, setOvenRack] = useState<OvenRack | ''>('')
  const [ovenMin, setOvenMin] = useState('')
  const [rows, setRows] = useState<Row[]>(() => [emptyRow(), emptyRow(), emptyRow()])
  const [pasteOpen, setPasteOpen] = useState(false)
  const [steps, setSteps] = useState<string[]>([''])
  const [source, setSource] = useState('')
  const [categoryIds, setCategoryIds] = useState<string[]>([])
  const [photo, setPhoto] = useState<File | null>(null)
  const [removePhoto, setRemovePhoto] = useState(false)
  // Original merken, damit man den Ausschnitt später noch einmal ändern kann.
  const [photoOriginal, setPhotoOriginal] = useState<Blob | null>(null)
  const [cropSource, setCropSource] = useState<Blob | null>(null)
  const [cropError, setCropError] = useState('')
  const [newCategory, setNewCategory] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const filled = useRef(false)
  const [params] = useSearchParams()
  // Eingelesenes Rezept (?entwurf=1): neu, oder in ein bestehendes Rezept (z. B. eins mit nur Link) übernommen.
  const [draft] = useState(() => (params.get('entwurf') ? readDraft() : null))
  // Neues Rezept von Hand: erst nur Name, Link und Kategorien, der Rest ist aufklappbar.
  const quickMode = !id && !draft

  /** Übernimmt Mengen, Zeiten, Zutaten und Schritte aus dem Entwurf. */
  function applyDraft(d: NonNullable<typeof draft>) {
    if (d.servings) setServings(String(d.servings))
    setPrep(numberText(d.prep_min))
    setCook(numberText(d.cook_min))
    setRest(numberText(d.rest_min))
    setOvenTemp(numberText(d.oven_temp))
    setOvenMode(d.oven_mode ?? '')
    setOvenRack(d.oven_rack ?? '')
    setOvenMin(numberText(d.oven_min))
    setRows([
      ...d.ingredients.map((i) => ({
        key: nextKey++,
        amount: numberText(i.amount),
        unit: normalizeUnit(i.unit) ?? '',
        name: i.name,
        note: i.note ?? '',
      })),
      emptyRow(),
    ])
    setSteps(d.steps.length ? [...d.steps, ''] : [''])
  }

  // Neues eingelesenes Rezept.
  useEffect(() => {
    if (id || !draft || filled.current) return
    filled.current = true
    setTitle(draft.title)
    applyDraft(draft)
    setSource(draft.source_url ?? '')
  }, [draft, id])

  // Beim Bearbeiten einmal mit dem gespeicherten Rezept füllen, bei ?entwurf=1 Eingelesenes darüberlegen.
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
    setSource(existing.source_url ?? draft?.source_url ?? '')
    setCategoryIds(existing.category_ids)
    // Name, Foto, Kategorien und Link bleiben, Inhalt kommt aus dem Eingelesenen.
    if (draft) applyDraft(draft)
  }, [existing, draft])

  const preview = useMemo(() => (photo ? URL.createObjectURL(photo) : null), [photo])
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview) }, [preview])
  const shownImage = preview ?? (removePhoto ? null : imageUrl(existing?.image_path ?? null))

  /** Ausschnitt ändern: vom Original, sonst vom gespeicherten Foto. */
  async function recrop() {
    setCropError('')
    if (photoOriginal) return setCropSource(photoOriginal)
    const path = existing?.image_path
    if (!path || !supabase) return
    try {
      // Direkt aus dem Speicher laden: die Kopie für offline lässt sich nicht noch einmal auslesen.
      const { data: blob, error } = await supabase.storage.from('recipe-images').download(path)
      if (error || !blob) throw error ?? new Error('leer')
      setPhotoOriginal(blob)
      setCropSource(blob)
    } catch {
      setCropError('Das Foto konnte nicht geladen werden. Bist du online?')
    }
  }

  if (id && !existing) {
    return (
      <main className="page page--centered">
        <p className="hint">{loaded ? 'Dieses Rezept gibt es nicht mehr.' : 'Lade …'}</p>
        <button className="btn-ghost" onClick={() => navigate('/')}>Zum Rezeptbuch</button>
      </main>
    )
  }

  const sortable = useDragSort(rows.length - 1, (from, to) => setRows((rs) => moveItem(rs, from, to)))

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
      // Nach dem Einlesen (kam von der Einlesen-Seite) direkt zum Rezept, nicht zurück.
      if (existing && !draft && (window.history.state?.idx ?? 0) > 0) navigate(-1)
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
          <h1 className="page-title page-title--small">{draft ? 'Eingelesenes Rezept' : existing ? 'Rezept bearbeiten' : 'Neues Rezept'}</h1>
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
                <button type="button" className="btn-pill glass-strong" onClick={recrop}>Zuschneiden</button>
              )}
              {shownImage && (
                <button type="button" className="btn-pill glass-strong" onClick={() => { setPhoto(null); setPhotoOriginal(null); setRemovePhoto(true) }}>
                  Entfernen
                </button>
              )}
            </div>
            <input ref={fileInput} type="file" accept="image/*" hidden
              onChange={(e) => { const f = e.target.files?.[0]; if (f) { setPhotoOriginal(f); setCropSource(f) } e.target.value = '' }} />
          </div>
          {cropError && <p className="error" role="alert">{cropError}</p>}
          {cropSource && (
            <ImageCropper file={cropSource} onCancel={() => setCropSource(null)}
              onDone={(f) => { setPhoto(f); setRemovePhoto(false); setCropSource(null) }} />
          )}

          <label className="field-label" htmlFor="title">Name</label>
          <input id="title" className="field glass" required maxLength={120} placeholder="z. B. Feta-Nudeln aus dem Ofen"
            value={title} onChange={(e) => setTitle(e.target.value)} />

          <label className="field-label" htmlFor="source">Link</label>
          <input id="source" className="field glass" type="url" inputMode="url" autoCapitalize="off" autoCorrect="off" spellCheck={false}
            placeholder="TikTok, Instagram, Webseite …" value={source}
            onChange={(e) => {
              // Eingefügter Text mit Link drumherum oder Tracking-Anhang: auf den reinen Link kürzen.
              const v = e.target.value
              const u = extractSourceUrl(v)
              setSource(u && (/\s/.test(v.trim()) || /[?&](igsh|is_from_webapp|_r|_t)=/.test(v)) ? u : v)
            }} />
          {quickMode && <p className="hint">Name und Link reichen zum Speichern. Foto, Zutaten und Schritte kannst du jederzeit ergänzen.</p>}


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

          <MoreFields collapsed={quickMode}>
          <label className="field-label" htmlFor="servings">Portionen</label>
          <input id="servings" className="field glass field--short" inputMode="numeric" value={servings} onChange={(e) => setServings(e.target.value)} />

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
            <div className="ingredient-rows" ref={sortable.listRef}>
              {rows.map((r, i) => (
                <div key={r.key} style={sortable.styleFor(i)}
                  className={sortable.dragging === i ? 'ingredient-row ingredient-row--drag' : 'ingredient-row'}>
                  {i < rows.length - 1
                    ? <button type="button" className="drag-handle" aria-label={`${r.name || 'Zutat'} verschieben`} {...sortable.handleProps(i)}><GripIcon /></button>
                    : <span />}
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
            <button type="button" className="btn-pill glass paste-list-btn" onClick={() => setPasteOpen(true)}>
              <PlusIcon width={16} height={16} /> Liste einfügen
            </button>
          </fieldset>
          {pasteOpen && (
            <PasteIngredients
              onClose={() => setPasteOpen(false)}
              onAdd={(items) => {
                // Gefüllte Zeilen behalten, leere am Ende durch die neuen ersetzen.
                setRows((rs) => [
                  ...rs.filter((r) => r.name.trim() || r.amount.trim()),
                  ...items.map((i) => ({ key: nextKey++, amount: numberText(i.amount), unit: i.unit ?? '', name: i.name, note: i.note })),
                  emptyRow(),
                ])
                setPasteOpen(false)
              }}
            />
          )}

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

          </MoreFields>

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

/** Beim schnellen Anlegen eingeklappt, beim Bearbeiten und bei eingelesenen Rezepten offen. */
function MoreFields({ collapsed, children }: { collapsed: boolean; children: ReactNode }) {
  if (!collapsed) return <>{children}</>
  return (
    <details className="more-fields">
      <summary className="more-summary glass">
        <span>Zutaten, Schritte und mehr</span>
        <span className="hint">freiwillig</span>
      </summary>
      <div className="stack">{children}</div>
    </details>
  )
}

/** Zutatenliste als Text einfügen: eine Zeile pro Zutat, die App zerlegt sie selbst. */
function PasteIngredients({ onClose, onAdd }: { onClose: () => void; onAdd: (items: ReturnType<typeof parseIngredientList>) => void }) {
  const [text, setText] = useState('')
  const items = useMemo(() => parseIngredientList(text), [text])

  async function paste() {
    try {
      const t = await navigator.clipboard.readText()
      if (t) setText((old) => (old.trim() ? `${old.trim()}\n${t}` : t))
    } catch {
      // Kein Zugriff auf die Zwischenablage: dann lange ins Feld tippen → Einsetzen.
    }
  }

  return (
    <Sheet title="Zutaten als Liste" onClose={onClose}>
      <div className="stack">
        <p className="hint" style={{ margin: 0 }}>Eine Zutat pro Zeile, z. B. „500 g Gnocchi“ oder „2 Zwiebeln, fein gehackt“.</p>
        <textarea className="field field--area paste-area" aria-label="Zutatenliste" rows={8} autoFocus
          placeholder={'500 g Gnocchi\n200 g Feta\n2 Zwiebeln, fein gehackt\nSalz und Pfeffer'}
          value={text} onChange={(e) => setText(e.target.value)} />
        <button type="button" className="btn-ghost" onClick={paste}>Aus Zwischenablage einfügen</button>
        {items.length > 0 && (
          <ul className="paste-preview" aria-label="Erkannte Zutaten">
            {items.slice(0, 30).map((i, n) => (
              <li key={n}>
                <span className="paste-qty">{[numberText(i.amount), i.unit].filter(Boolean).join(' ')}</span>
                <span>{i.name}{i.note && <span className="hint">, {i.note}</span>}</span>
              </li>
            ))}
          </ul>
        )}
        <button type="button" className="btn-primary" disabled={items.length === 0} onClick={() => onAdd(items)}>
          {items.length === 0 ? 'Zutaten übernehmen' : items.length === 1 ? '1 Zutat übernehmen' : `${items.length} Zutaten übernehmen`}
        </button>
      </div>
    </Sheet>
  )
}
