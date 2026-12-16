import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { assignGradients, placeholderGradient } from '../lib/placeholder'
import { HouseholdButton } from '../components/HouseholdButton'
import { ArrowRightIcon, CloseIcon, DiceIcon, HeartIcon, PlusIcon, SearchIcon } from '../components/icons'
import { Orbs } from '../components/Orbs'
import { formatMinutes, totalMinutes, useRecipes, type Recipe } from '../lib/recipes'

const FAVORITES = 'favoriten'
const QUICK = 'schnell30'
const POSITION_KEY = 'rezeptbuch.position'
const FILTER_KEY = 'rezeptbuch.filter'

export function Rezeptbuch() {
  const { recipes, categories, imageUrl, loaded } = useRecipes()
  const [filter, setFilter] = useState<string | null>(() => sessionStorage.getItem(FILTER_KEY))
  const [searchOpen, setSearchOpen] = useState(false)
  const [query, setQuery] = useState('')
  const searchInput = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (filter) sessionStorage.setItem(FILTER_KEY, filter)
    else sessionStorage.removeItem(FILTER_KEY)
  }, [filter])

  const usedCategories = categories.filter((c) => recipes.some((r) => r.category_ids.includes(c.id)))
  const hasQuick = recipes.some((r) => (totalMinutes(r) ?? Infinity) <= 30)

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    return recipes.filter((r) => {
      if (filter === FAVORITES && !r.is_favorite) return false
      if (filter === QUICK && (totalMinutes(r) ?? Infinity) > 30) return false
      if (filter && filter !== FAVORITES && filter !== QUICK && !r.category_ids.includes(filter)) return false
      if (q && !r.title.toLowerCase().includes(q) && !r.ingredients.some((i) => i.name.toLowerCase().includes(q))) return false
      return true
    })
  }, [recipes, filter, query])

  function openSearch() {
    setSearchOpen(true)
    requestAnimationFrame(() => searchInput.current?.focus())
  }

  function closeSearch() {
    setSearchOpen(false)
    setQuery('')
  }

  const chip = (id: string | null, label: string) => (
    <button key={id ?? 'alle'} className={`chip ${filter === id ? 'chip--dark' : 'glass'}`} aria-pressed={filter === id} onClick={() => setFilter(id)}>
      {label}
    </button>
  )

  return (
    <>
      <Orbs variant="rezeptbuch" />
      <main className="page page--book">
        <header className="page-header">
          {searchOpen ? (
            <div className="search-bar">
              <label className="visually-hidden" htmlFor="search">Rezepte durchsuchen</label>
              <input id="search" ref={searchInput} className="field glass" type="search" placeholder="Titel oder Zutat …"
                value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && closeSearch()} />
              <button className="icon-btn glass" aria-label="Suche schließen" onClick={closeSearch}><CloseIcon /></button>
            </div>
          ) : (
            <>
              <h1 className="page-title">Rezeptbuch</h1>
              <div className="header-actions">
                {recipes.length > 0 && (
                  <button className="icon-btn glass" aria-label="Rezepte durchsuchen" onClick={openSearch}><SearchIcon /></button>
                )}
                <HouseholdButton />
              </div>
            </>
          )}
        </header>

        {recipes.length > 0 && (
          <div className="chips chips--scroll" role="group" aria-label="Filter">
            {chip(null, 'Alle')}
            {recipes.some((r) => r.is_favorite) && chip(FAVORITES, 'Favoriten')}
            {hasQuick && chip(QUICK, 'Bis 30 Min')}
            {usedCategories.map((c) => chip(c.id, c.name))}
          </div>
        )}

        {loaded && recipes.length === 0 && (
          <section className="empty glass">
            <h2>Noch keine Rezepte</h2>
            <p>Leg dein erstes Rezept von Hand an oder lies eins im Reiter „Einlesen“ aus Text oder Screenshot ein.</p>
            <Link to="/rezept/neu" className="btn-primary btn-inline">Rezept anlegen</Link>
          </section>
        )}

        {recipes.length > 0 && shown.length === 0 && (
          <section className="empty glass">
            <h2>Nichts gefunden</h2>
            <p>{query ? `Kein Rezept passt zu „${query}“.` : 'Für diesen Filter gibt es noch kein Rezept.'}</p>
            {query.trim() && (
              <Link to={`/rezept/neu?name=${encodeURIComponent(query.trim())}`} className="btn-primary empty-create">
                <PlusIcon width={18} height={18} /> „{query.trim()}“ anlegen
              </Link>
            )}
            <button className="btn-ghost" onClick={() => { setFilter(null); closeSearch() }}>Alle zeigen</button>
          </section>
        )}

        {shown.length > 0 && <Book recipes={shown} imageUrl={imageUrl} categories={categories} resetKey={`${filter}|${query}`} />}
      </main>
    </>
  )
}

type BookProps = {
  recipes: Recipe[]
  categories: { id: string; name: string }[]
  imageUrl: (path: string | null) => string | null
  resetKey: string
}

/** Das Blätter-Buch: eine Karte pro Rezept, wischen mit nativem Scroll-Snap (flüssig auf dem iPhone). */
function Book({ recipes, categories, imageUrl, resetKey }: BookProps) {
  const track = useRef<HTMLDivElement>(null)
  const [index, setIndex] = useState(0)
  const frame = useRef(0)

  const cards = () => Array.from(track.current?.querySelectorAll<HTMLElement>('.book-card') ?? [])

  const navigate = useNavigate()
  // Farben über das ganze Rezeptbuch verteilt, damit sie sich beim Filtern nicht ändern.
  const allRecipes = useRecipes().recipes
  const gradients = useMemo(() => assignGradients(allRecipes.map((x) => x.id)), [allRecipes])
  const scrollToIndex = useCallback((i: number, smooth: boolean) => {
    const el = track.current
    const card = cards()[i]
    if (!el || !card) return
    const target = card.offsetLeft - (el.clientWidth - card.clientWidth) / 2
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (!smooth || reduced) {
      el.scrollLeft = target
      return
    }
    // Selbst animieren: Mit eingeschaltetem Scroll-Snap ignorieren manche Browser
    // sanftes Scrollen per Programm. Deshalb Snap kurz aus und danach wieder an.
    const start = el.scrollLeft
    const t0 = performance.now()
    const duration = 420
    el.style.scrollSnapType = 'none'
    const step = (now: number) => {
      const t = Math.min(1, (now - t0) / duration)
      el.scrollLeft = start + (target - start) * (1 - Math.pow(1 - t, 3))
      if (t < 1) requestAnimationFrame(step)
      else el.style.scrollSnapType = ''
    }
    requestAnimationFrame(step)
  }, [])

  // Karten neben der Mitte etwas kleiner und blasser, wie im Design. Direkt am DOM, ohne Neu-Rendern.
  const paint = useCallback(() => {
    const el = track.current
    if (!el) return
    const center = el.scrollLeft + el.clientWidth / 2
    let best = 0
    let bestDist = Infinity
    cards().forEach((card, i) => {
      const mid = card.offsetLeft + card.clientWidth / 2
      const d = Math.abs(center - mid)
      const t = Math.min(1, d / card.clientWidth)
      card.style.setProperty('--s', String(1 - t * 0.06))
      card.style.setProperty('--o', String(1 - t * 0.2))
      if (d < bestDist) { bestDist = d; best = i }
    })
    setIndex(best)
    const id = recipes[best]?.id
    if (id) sessionStorage.setItem(POSITION_KEY, id)
  }, [recipes])

  const onScroll = () => {
    cancelAnimationFrame(frame.current)
    frame.current = requestAnimationFrame(paint)
  }

  // Beim Zurückkommen dort weiterblättern, wo man war; bei neuem Filter vorne anfangen.
  const lastReset = useRef(resetKey)
  useLayoutEffect(() => {
    const filterChanged = lastReset.current !== resetKey
    lastReset.current = resetKey
    const saved = filterChanged ? null : sessionStorage.getItem(POSITION_KEY)
    const i = Math.max(0, recipes.findIndex((r) => r.id === saved))
    scrollToIndex(i, false)
    paint()
  }, [resetKey, recipes, scrollToIndex, paint])

  useEffect(() => {
    window.addEventListener('resize', paint)
    return () => window.removeEventListener('resize', paint)
  }, [paint])

  function random() {
    if (recipes.length < 2) return
    let i = index
    while (i === index) i = Math.floor(Math.random() * recipes.length)
    scrollToIndex(i, true)
  }

  return (
    <>
      <div className="book" ref={track} onScroll={onScroll} role="region" aria-label="Rezeptbuch, wischen zum Blättern" tabIndex={0}>
        {recipes.map((r, i) => {
          const img = imageUrl(r.image_path)
          const total = totalMinutes(r)
          const cats = r.category_ids.map((id) => categories.find((c) => c.id === id)?.name).filter(Boolean).slice(0, 2)
          return (
            <article key={r.id} className="book-card" aria-label={`${r.title}, Seite ${i + 1} von ${recipes.length}`}
              // Tipp irgendwo auf die Karte: mittlere Karte öffnen, Nachbarkarte heranholen.
              onClick={(e) => {
                if ((e.target as HTMLElement).closest('a, button')) return
                if (i === index) navigate(`/rezept/${r.id}`)
                else scrollToIndex(i, true)
              }}>
              {img ? <img src={img} alt="" className="book-photo" loading={Math.abs(i - index) < 3 ? 'eager' : 'lazy'} />
                : <span className="book-photo book-photo--empty" aria-hidden="true" style={{ background: placeholderGradient(r.id, gradients) }}>{r.title.slice(0, 1)}</span>}
              {cats.length > 0 && <span className="book-badge glass-strong book-badge--left">{cats.join(' · ')}</span>}
              <span className="book-badge glass-strong book-badge--right">{i + 1} / {recipes.length}</span>
              <div className="book-panel glass-strong">
                <h2 className="book-title">
                  {r.title}
                  {r.is_favorite && <HeartIcon filled className="book-heart" role="img" aria-label="Favorit" aria-hidden={false} />}
                </h2>
                <div className="book-meta">
                  {total && <span>{formatMinutes(total)}</span>}
                  {r.oven_temp ? <span>{r.oven_temp} °C</span> : null}
                  {r.ingredients.length === 0 && r.steps.length === 0
                    ? <span className="book-meta-note">{r.source_url ? 'Nur Link' : 'Noch ohne Zutaten'}</span>
                    : <span>{r.servings} {r.servings === 1 ? 'Portion' : 'Portionen'}</span>}
                </div>
                <Link to={`/rezept/${r.id}`} className="book-open" tabIndex={i === index ? 0 : -1}>
                  Rezept öffnen <ArrowRightIcon />
                </Link>
              </div>
            </article>
          )
        })}
      </div>

      <div className="book-footer">
        <button className="btn-pill glass" onClick={random} disabled={recipes.length < 2} aria-label="Zufallsrezept">
          <DiceIcon /> Zufall
        </button>
        {recipes.length <= 12 ? (
          <div className="dots">
            {recipes.map((r, i) => (
              <button key={r.id} aria-label={`Seite ${i + 1}: ${r.title}`} aria-current={i === index} onClick={() => scrollToIndex(i, true)}>
                <span className={i === index ? 'dot dot--on' : 'dot'} />
              </button>
            ))}
          </div>
        ) : (
          <span className="hint" aria-live="polite">Seite {index + 1} von {recipes.length}</span>
        )}
        <Link to="/rezept/neu" className="btn-pill glass" aria-label="Neues Rezept"><PlusIcon /> Neu</Link>
      </div>
    </>
  )
}
