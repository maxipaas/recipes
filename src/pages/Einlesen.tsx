import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { CloseIcon, ImageIcon, LinkIcon, PlusIcon } from '../components/icons'
import { Orbs } from '../components/Orbs'
import { extractRecipe, saveDraft, type RecipeDraft } from '../lib/extract'
import { OVEN_MODES, formatMinutes, totalMinutes, useRecipes } from '../lib/recipes'
import { formatQuantity } from '../lib/units'
import { extractSourceUrl, sourcePlatform } from '../lib/url'

const TEXT_KEY = 'rezeptbuch.einlesen.text'
const LINK_KEY = 'rezeptbuch.einlesen.link'
const RESULT_KEY = 'rezeptbuch.einlesen.result'
const MAX_SHOTS = 6

type Result = { draft: RecipeDraft | null; from: string }

function readResult(): Result | null {
  try {
    const raw = sessionStorage.getItem(RESULT_KEY)
    return raw ? (JSON.parse(raw) as Result) : null
  } catch {
    return null
  }
}

/** Was nach dem Link noch im eingefügten Text steht (z. B. eine mitkopierte Beschreibung). */
function textBesidesLink(t: string, url: string | null): string {
  if (!url) return t.trim()
  return t.replace(/https?:\/\/\S+|\S*\.(com|de|net|it)\/\S*/gi, '').trim()
}

/**
 * Einlesen: Die App ruft TikTok, Instagram & Co. nie selbst auf.
 * Ihr gebt den Inhalt (Screenshots oder Text), der Link wird nur als Quelle gespeichert.
 */
export function Einlesen() {
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const { recipes } = useRecipes()
  // Von einem Rezept mit nur Link aus geöffnet: Eingelesenes kommt in dieses Rezept.
  const target = recipes.find((r) => r.id === params.get('rezept')) ?? null
  // Eingaben überleben einen Wechsel in eine andere App (iOS lädt die PWA dann manchmal neu).
  const [link, setLink] = useState(() => sessionStorage.getItem(LINK_KEY) ?? '')
  const [text, setText] = useState(() => sessionStorage.getItem(TEXT_KEY) ?? '')
  const [shots, setShots] = useState<File[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<Result | null>(readResult)
  const fileInput = useRef<HTMLInputElement>(null)
  const resultRef = useRef<HTMLElement>(null)

  useEffect(() => {
    if (text) sessionStorage.setItem(TEXT_KEY, text)
    else sessionStorage.removeItem(TEXT_KEY)
  }, [text])
  useEffect(() => {
    if (target?.source_url && !link) setLink(target.source_url)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target?.id])
  useEffect(() => {
    if (link) sessionStorage.setItem(LINK_KEY, link)
    else sessionStorage.removeItem(LINK_KEY)
  }, [link])

  const source = link.trim() ? extractSourceUrl(link) : null
  const linkInvalid = link.trim().length > 0 && !source

  const previews = useMemo(() => shots.map((f) => URL.createObjectURL(f)), [shots])
  useEffect(() => () => previews.forEach((u) => URL.revokeObjectURL(u)), [previews])

  const canPaste = typeof navigator !== 'undefined' && 'clipboard' in navigator && 'readText' in navigator.clipboard

  /** Link kommt ins Link-Feld, mitkopierter Text ins Textfeld. */
  async function paste(target: 'link' | 'text') {
    setError('')
    let t = ''
    try {
      t = await navigator.clipboard.readText()
    } catch {
      return setError('Einfügen ging nicht. Tipp lange ins Feld und wähl „Einsetzen“.')
    }
    if (!t.trim()) return setError('In der Zwischenablage ist nichts.')
    const url = extractSourceUrl(t)
    const rest = textBesidesLink(t, url)
    if (target === 'link') {
      if (!url) return setError('In der Zwischenablage ist kein Link. In TikTok oder Instagram: Teilen → Link kopieren.')
      setLink(url)
      if (rest.length > 40 && !text.trim()) setText(rest)
    } else {
      setText(t)
      if (url && !link.trim()) setLink(url)
    }
  }

  function addShots(files: FileList | null) {
    if (!files) return
    const images = [...files].filter((f) => f.type.startsWith('image/') || /\.(heic|heif)$/i.test(f.name))
    if (shots.length + images.length > MAX_SHOTS) setError(`Höchstens ${MAX_SHOTS} Screenshots auf einmal.`)
    setShots((s) => [...s, ...images].slice(0, MAX_SHOTS))
  }

  async function read() {
    setError('')
    if (linkInvalid) return setError('Der Link sieht nicht richtig aus. Kopier ihn in der App über Teilen → Link kopieren.')
    setBusy(true)
    setResult(null)
    try {
      const draft = await extractRecipe(text, shots)
      const parts = [
        shots.length ? (shots.length === 1 ? 'Screenshot' : `${shots.length} Screenshots`) : '',
        text.trim() ? 'Text' : '',
      ].filter(Boolean)
      const next = { draft, from: `aus ${parts.join(' und ')}` }
      setResult(next)
      sessionStorage.setItem(RESULT_KEY, JSON.stringify(next))
      requestAnimationFrame(() => resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Einlesen hat nicht geklappt.')
    } finally {
      setBusy(false)
    }
  }

  function discard() {
    setResult(null)
    sessionStorage.removeItem(RESULT_KEY)
  }

  function takeOver() {
    if (!result?.draft) return
    saveDraft({ ...result.draft, source_url: source })
    // Eingaben aufräumen: Das Rezept liegt jetzt als Entwurf im Formular.
    for (const key of [RESULT_KEY, TEXT_KEY, LINK_KEY]) sessionStorage.removeItem(key)
    setText('')
    setLink('')
    setShots([])
    setResult(null)
    navigate(target ? `/rezept/${target.id}/bearbeiten?entwurf=1` : '/rezept/neu?entwurf=1')
  }

  const hasContent = text.trim().length > 0 || shots.length > 0
  const draft = result?.draft

  return (
    <>
      <Orbs variant="einlesen" />
      <main className="page page--read">
        <header className="page-header">
          <h1 className="page-title">Einlesen</h1>
        </header>
        <p className="page-lead">Screenshots oder Text rein, Zutaten und Schritte kommen automatisch. Du prüfst alles, bevor es ins Rezeptbuch kommt.</p>
        {target && (
          <p className="draft-banner glass" role="note">
            Ergänzt „{target.title}“. <button type="button" className="link" onClick={() => setParams({}, { replace: true })}>Stattdessen neues Rezept</button>
          </p>
        )}

        <div className="read-label-row">
          <label htmlFor="quelle" className="section-label">Link zum Video</label>
          {canPaste && <button type="button" className="link" onClick={() => paste('link')}>Einfügen</button>}
        </div>
        <div className={`link-field glass${linkInvalid ? ' link-field--invalid' : ''}`}>
          <LinkIcon width={18} height={18} />
          <input id="quelle" type="url" inputMode="url" autoCapitalize="off" autoCorrect="off" spellCheck={false}
            placeholder="TikTok, Instagram, Webseite …" value={link} aria-invalid={linkInvalid || undefined}
            aria-describedby="quelle-hinweis"
            onChange={(e) => {
              // Eingefügter Text mit Link drumherum: gleich auf den reinen Link kürzen.
              const v = e.target.value
              const u = extractSourceUrl(v)
              setLink(u && /\s/.test(v.trim()) ? u : v)
            }} />
          {link && <button type="button" className="link-clear" aria-label="Link leeren" onClick={() => setLink('')}><CloseIcon /></button>}
        </div>
        <p id="quelle-hinweis" className="hint read-note">
          {source
            ? `Wird als Quelle gespeichert (${sourcePlatform(source)}). Jetzt noch Screenshots oder Text dazu.`
            : 'Freiwillig. Wird nur als Quelle gespeichert, die App öffnet den Link nicht.'}
        </p>

        <div className="read-label-row read-label-row--spaced">
          <span className="section-label" id="shots-label">Screenshots</span>
        </div>
        <input ref={fileInput} type="file" accept="image/*" multiple className="visually-hidden" tabIndex={-1}
          aria-labelledby="shots-label" onChange={(e) => { addShots(e.target.files); e.target.value = '' }} />
        <button type="button" className="shot-picker" onClick={() => fileInput.current?.click()} disabled={shots.length >= MAX_SHOTS}>
          <ImageIcon /> {shots.length ? 'Weiteren Screenshot hinzufügen' : 'Screenshots auswählen'}
        </button>
        {shots.length > 0 && (
          <ul className="shots" aria-label="Ausgewählte Screenshots">
            {shots.map((f, i) => (
              <li key={`${f.name}-${i}`}>
                <img src={previews[i]} alt={`Screenshot ${i + 1}`} />
                <button type="button" aria-label={`Screenshot ${i + 1} entfernen`} onClick={() => setShots((s) => s.filter((_, j) => j !== i))}><CloseIcon /></button>
              </li>
            ))}
          </ul>
        )}
        <p className="hint read-note">Beschreibung aufklappen („mehr“) und screenshotten. Steht das Rezept nur im Video: Standbilder, auf denen die Zutaten zu sehen sind. Bis zu {MAX_SHOTS} Stück.</p>

        <div className="or-divider" aria-hidden="true"><span />oder<span /></div>

        <div className="read-label-row">
          <label htmlFor="rezepttext" className="section-label">Text</label>
          {canPaste && <button type="button" className="link" onClick={() => paste('text')}>Einfügen</button>}
        </div>
        <textarea id="rezepttext" className="field field--area glass read-text" rows={4} maxLength={20000}
          placeholder="z. B. ein Rezept von einer Webseite oder aus einer Nachricht"
          value={text} onChange={(e) => setText(e.target.value)} />

        <button className="btn-primary read-btn" disabled={busy || !hasContent} onClick={read}>
          {busy ? 'Lese Rezept …' : 'Lesen'}
        </button>
        {busy && <p className="hint read-hint" role="status">Das dauert meist 10 bis 30 Sekunden.</p>}
        {!busy && !hasContent && source && <p className="hint read-hint">Füg noch Screenshots oder Text hinzu, der Link allein reicht nicht.</p>}
        {error && <p className="error read-hint" role="alert">{error}</p>}

        {result && (
          <section ref={resultRef} className="read-result glass" aria-label="Erkanntes Rezept" aria-live="polite">
            {draft ? (
              <>
                <div className="read-meta">
                  <span className="read-badge">✓ Erkannt</span>
                  <span>{result.from}{source ? ` · ${sourcePlatform(source)}` : ''}{draft.servings ? ` · ${draft.servings} ${draft.servings === 1 ? 'Portion' : 'Portionen'}` : ''}</span>
                </div>
                <h2 className="read-title">{draft.title || 'Ohne Titel'}</h2>
                {(totalMinutes(draft) || draft.oven_temp) && (
                  <p className="read-facts">
                    {[totalMinutes(draft) ? formatMinutes(totalMinutes(draft)) : '',
                      draft.oven_temp ? `${draft.oven_temp} °C${draft.oven_mode ? ` ${OVEN_MODES[draft.oven_mode]}` : ''}` : '']
                      .filter(Boolean).join(' · ')}
                  </p>
                )}
                {draft.ingredients.length > 0 && (
                  <>
                    <h3 className="section-label">Zutaten</h3>
                    <ul className="read-ingredients">
                      {draft.ingredients.slice(0, 10).map((i, idx) => (
                        <li key={idx}><span>{i.name}</span><b>{formatQuantity(i.amount, i.unit)}</b></li>
                      ))}
                    </ul>
                    {draft.ingredients.length > 10 && <p className="hint">und {draft.ingredients.length - 10} weitere</p>}
                  </>
                )}
                <p className="hint">
                  {draft.steps.length} {draft.steps.length === 1 ? 'Schritt' : 'Schritte'} erkannt.
                  {source ? ' Der Link kommt als Quelle mit.' : ''} Foto und Kategorien ergänzt du im nächsten Schritt.
                </p>
                <button className="btn-primary" onClick={takeOver}>{target ? `In „${target.title}“ übernehmen` : 'Prüfen und übernehmen'}</button>
                <button className="btn-ghost" onClick={discard}>Verwerfen</button>
              </>
            ) : (
              <>
                <h2 className="read-title">Kein Rezept gefunden</h2>
                <p className="hint">
                  Darin stehen keine Zutaten oder Schritte. Steht das Rezept nur im Video, mach Screenshots von den Stellen, an denen die Zutaten eingeblendet sind, und tipp nochmal auf Lesen.
                </p>
                <button className="btn-ghost" onClick={discard}>Okay</button>
              </>
            )}
          </section>
        )}

        <Link to="/rezept/neu" className="manual-card glass">
          <span className="icon-btn icon-btn--accent" aria-hidden="true"><PlusIcon /></span>
          <span>
            <span className="recipe-card-title">Rezept von Hand anlegen</span>
            <span className="hint">Zutaten, Schritte, Backofen und Foto selbst eintragen</span>
          </span>
        </Link>
      </main>
    </>
  )
}
