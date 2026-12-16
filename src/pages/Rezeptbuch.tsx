import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useNavigationType } from 'react-router'
import { assignGradients, placeholderGradient } from '../lib/placeholder'
import { HouseholdButton } from '../components/HouseholdButton'
import { CloseIcon, DiceIcon, HeartIcon, PlusIcon, SearchIcon } from '../components/icons'
import { Orbs } from '../components/Orbs'
import { useRecipes, type Recipe } from '../lib/recipes'
import { HERO, openWithTransition } from '../lib/transition'

const FAVORITES = 'favoriten'
const POSITION_KEY = 'rezeptbuch.position'
const FILTER_KEY = 'rezeptbuch.filter'
const VIEW_KEY = 'rezeptbuch.view'
type View = 'book' | 'gallery'

export function Rezeptbuch() {
  const { recipes, categories, imageUrl, loaded } = useRecipes()
  // "schnell30" war der frühere Filter "Bis 30 Min"; den gibt es nicht mehr.
  const [filter, setFilter] = useState<string | null>(() => {
    const f = sessionStorage.getItem(FILTER_KEY)
    return f === 'schnell30' ? null : f
  })
  const location = useLocation()
  const navType = useNavigationType()
  // Nur beim Tipp auf den Reiter, nicht beim Zurückkommen aus einem Rezept (dort bleibt der Eintrag im Verlauf gleich).
  const fromTab = navType !== 'POP' && (location.state as { bookView?: boolean } | null)?.bookView === true
  const [view, setView] = useState<View>(() => (!fromTab && sessionStorage.getItem(VIEW_KEY) === 'gallery' ? 'gallery' : 'book'))
  // Tipp auf den Reiter, während man schon im Rezeptbuch ist: jede Navigation hat einen neuen key.
  useEffect(() => {
    if (fromTab) setView('book')
  }, [location.key, fromTab])
  const [searchOpen, setSearchOpen] = useState(false)
  const [query, setQuery] = useState('')
  const searchInput = useRef<HTMLInputElement>(null)

  useEffect(() => {
    sessionStorage.setItem(VIEW_KEY, view)
  }, [view])

  useEffect(() => {
    if (filter) sessionStorage.setItem(FILTER_KEY, filter)
    else sessionStorage.removeItem(FILTER_KEY)
  }, [filter])

  const usedCategories = categories.filter((c) => recipes.some((r) => r.category_ids.includes(c.id)))

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    return recipes.filter((r) => {
      if (filter === FAVORITES && !r.is_favorite) return false
      if (filter && filter !== FAVORITES && !r.category_ids.includes(filter)) return false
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

        {shown.length > 0 && (view === 'book'
          ? <Book recipes={shown} imageUrl={imageUrl} resetKey={`${filter}|${query}`} onToggleView={() => setView('gallery')} />
          : <Gallery recipes={shown} imageUrl={imageUrl} onToggleView={() => setView('book')} />)}
      </main>
    </>
  )
}

type BookProps = {
  recipes: Recipe[]
  imageUrl: (path: string | null) => string | null
  resetKey: string
  onToggleView: () => void
}

/** Das Blätter-Buch: eine Karte pro Rezept, wischen mit nativem Scroll-Snap (flüssig auf dem iPhone). */
function Book({ recipes, imageUrl, resetKey, onToggleView }: BookProps) {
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
          return (
            <article key={r.id} className="book-card" aria-label={`${r.title}, Seite ${i + 1} von ${recipes.length}`}
              // Tipp irgendwo auf die Karte: mittlere Karte öffnen, Nachbarkarte heranholen.
              onClick={(e) => {
                if ((e.target as HTMLElement).closest('a, button')) return
                if (i === index) openWithTransition(e.currentTarget.querySelector('[data-hero]'), () => navigate(`/rezept/${r.id}`))
                else scrollToIndex(i, true)
              }}>
              {img ? <img src={img} alt="" className="book-photo" data-hero loading={Math.abs(i - index) < 3 ? 'eager' : 'lazy'}
                  style={{ viewTransitionName: i === index ? HERO : undefined }} />
                : <span className="book-photo book-photo--empty" data-hero aria-hidden="true"
                  style={{ background: placeholderGradient(r.id, gradients), viewTransitionName: i === index ? HERO : undefined }}>{r.title.slice(0, 1)}</span>}
              {/* Nur der Titel über dem Bild. Antippen der Karte öffnet das Rezept. */}
              <div className="book-caption">
                <h2 className="book-title">
                  {r.title}
                  {r.is_favorite && <HeartIcon filled className="book-heart" role="img" aria-label="Favorit" aria-hidden={false} />}
                </h2>
                {r.ingredients.length === 0 && r.steps.length === 0 && (
                  <span className="book-note">{r.source_url ? 'Nur Link' : 'Noch ohne Zutaten'}</span>
                )}
                <Link to={`/rezept/${r.id}`} className="visually-hidden" tabIndex={i === index ? 0 : -1}>Rezept öffnen</Link>
              </div>
            </article>
          )
        })}
      </div>

      <BookFooter view="book" count={recipes.length} index={index} onToggle={onToggleView} onRandom={random} />
    </>
  )
}

type FooterProps = { view: View; count: number; index: number; onToggle: () => void; onRandom: () => void }

/** Unter dem Buch: Zufall, die Seiten-Punkte (Tipp: Galerie an/aus) und Neu. */
function BookFooter({ view, count, index, onToggle, onRandom }: FooterProps) {
  return (
    <div className="book-footer">
      <button className="btn-pill glass" onClick={onRandom} disabled={count < 2} aria-label="Zufallsrezept">
        <DiceIcon /> Zufall
      </button>
      <button className={`dots ${view === 'gallery' ? 'dots--gallery' : ''}`} onClick={onToggle}
        aria-label={view === 'book' ? 'Alle Rezepte als Galerie zeigen' : 'Zurück zum Blättern'} aria-pressed={view === 'gallery'}>
        {count <= 12
          ? Array.from({ length: count }, (_, i) => <span key={i} className={i === index ? 'dot dot--on' : 'dot'} />)
          : <span className="dots-text">{index + 1} / {count}</span>}
      </button>
      <Link to="/rezept/neu" className="btn-pill glass" aria-label="Neues Rezept"><PlusIcon /> Neu</Link>
    </div>
  )
}

type GalleryProps = { recipes: Recipe[]; imageUrl: (path: string | null) => string | null; onToggleView: () => void }

/** Alle Rezepte auf einen Blick: drei nebeneinander, Tipp öffnet das Rezept. */
function Gallery({ recipes, imageUrl, onToggleView }: GalleryProps) {
  const navigate = useNavigate()
  const allRecipes = useRecipes().recipes
  const gradients = useMemo(() => assignGradients(allRecipes.map((x) => x.id)), [allRecipes])
  const current = Math.max(0, recipes.findIndex((r) => r.id === sessionStorage.getItem(POSITION_KEY)))
  const grid = useRef<HTMLDivElement>(null)

  // Das zuletzt angesehene Rezept ins Bild holen.
  useLayoutEffect(() => {
    const el = grid.current?.children[current] as HTMLElement | undefined
    if (el && grid.current) grid.current.scrollTop = Math.max(0, el.offsetTop - grid.current.clientHeight / 3)
  }, [current])

  function open(r: Recipe, tile: HTMLElement) {
    sessionStorage.setItem(POSITION_KEY, r.id)
    openWithTransition(tile.querySelector('[data-hero]'), () => navigate(`/rezept/${r.id}`))
  }

  function random() {
    if (recipes.length < 2) return
    let i = current
    while (i === current) i = Math.floor(Math.random() * recipes.length)
    sessionStorage.setItem(POSITION_KEY, recipes[i].id)
    onToggleView()
  }

  return (
    <>
      <div className="gallery" ref={grid} role="list" aria-label="Alle Rezepte">
        {recipes.map((r, i) => {
          const img = imageUrl(r.image_path)
          return (
            <button key={r.id} role="listitem" className={`gallery-tile ${i === current ? 'gallery-tile--current' : ''}`} onClick={(e) => open(r, e.currentTarget)}>
              {img ? <img src={img} alt="" className="book-photo" data-hero loading={i < 12 ? 'eager' : 'lazy'}
                  style={{ viewTransitionName: i === current ? HERO : undefined }} />
                : <span className="book-photo book-photo--empty gallery-initial" data-hero aria-hidden="true"
                  style={{ background: placeholderGradient(r.id, gradients), viewTransitionName: i === current ? HERO : undefined }}>{r.title.slice(0, 1)}</span>}
              <span className="gallery-caption">
                <span className="gallery-title">
                  {r.is_favorite && <HeartIcon filled className="gallery-heart" aria-hidden="true" />}
                  {r.title}
                </span>
              </span>
            </button>
          )
        })}
      </div>
      <BookFooter view="gallery" count={recipes.length} index={current} onToggle={onToggleView} onRandom={random} />
    </>
  )
}
