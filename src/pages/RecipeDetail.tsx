import { useEffect, useState, type ReactNode } from 'react'
import { Link, useNavigate, useNavigationType, useParams } from 'react-router'
import { BackIcon, ClockIcon, EditIcon, HeartIcon, LinkIcon, ListIcon, MinusIcon, OvenIcon, PauseIcon, PlusIcon, ThermoIcon } from '../components/icons'
import { Orbs } from '../components/Orbs'
import { OVEN_MODES, OVEN_RACKS, cookMinutes, formatMinutes, totalMinutes, useRecipes } from '../lib/recipes'
import { useShopping } from '../lib/shopping'
import { formatQuantity, scaleAmount } from '../lib/units'
import { sourcePlatform } from '../lib/url'
import { assignGradients, placeholderGradient } from '../lib/placeholder'
import { useKeepScreenOn } from '../lib/wakeLock'

export function RecipeDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  // Nur beim Öffnen sanft einblenden, nicht beim Zurückkommen (z. B. aus "Bearbeiten").
  const enter = useNavigationType() !== 'POP'
  const { recipes, categories, imageUrl, toggleFavorite, loaded } = useRecipes()
  const recipe = recipes.find((r) => r.id === id)
  const [servings, setServings] = useState(recipe?.servings ?? 2)
  const [error, setError] = useState<string | null>(null)
  const shop = useShopping()
  const [adding, setAdding] = useState(false)
  const [added, setAdded] = useState<string | null>(null)
  const [listError, setListError] = useState<string | null>(null)
  // Beim Kochen soll das iPhone nicht ausgehen.
  useKeepScreenOn(Boolean(recipe))

  useEffect(() => {
    if (recipe) setServings(recipe.servings)
  }, [recipe?.id, recipe?.servings])

  useEffect(() => {
    if (!added) return
    const t = setTimeout(() => setAdded(null), 6000)
    return () => clearTimeout(t)
  }, [added])

  if (!recipe) {
    return (
      <main className="page page--centered">
        <p className="hint">{loaded ? 'Dieses Rezept gibt es nicht mehr.' : 'Lade …'}</p>
        <button className="btn-ghost" onClick={() => navigate('/')}>Zum Rezeptbuch</button>
      </main>
    )
  }

  const img = imageUrl(recipe.image_path)
  const categoryNames = recipe.category_ids
    .map((cid) => categories.find((c) => c.id === cid)?.name)
    .filter(Boolean)
    .join(' · ')
  const total = totalMinutes(recipe)
  const hasOven = Boolean(recipe.oven_temp || recipe.oven_mode || recipe.oven_min || recipe.oven_rack)

  const tiles: { icon: ReactNode; label: string; value: string }[] = []
  if (recipe.prep_min) tiles.push({ icon: <ClockIcon />, label: 'Vorbereiten', value: formatMinutes(recipe.prep_min) })
  const cook = cookMinutes(recipe)
  if (cook) tiles.push({ icon: <ClockIcon />, label: recipe.cook_min ? 'Kochen/Backen' : 'Backen', value: formatMinutes(cook) })
  if (recipe.rest_min) tiles.push({ icon: <PauseIcon />, label: 'Ruhen', value: formatMinutes(recipe.rest_min) })

  async function favorite() {
    setError(null)
    try {
      await toggleFavorite(recipe!)
    } catch (e) {
      setError((e as Error).message)
    }
  }

  const linkOnly = recipe.ingredients.length === 0 && recipe.steps.length === 0

  return (
    <>
      <Orbs variant="rezeptbuch" />
      <div className={enter ? 'detail detail--enter' : 'detail'}>
        <div className="detail-hero">
          {img ? <img src={img} alt="" />
            : <span className="hero-placeholder" aria-hidden="true" style={{ background: placeholderGradient(recipe.id, assignGradients(recipes.map((x) => x.id))) }}>{recipe.title.slice(0, 1)}</span>}
          <button className="icon-btn glass-strong detail-back" aria-label="Zurück" onClick={() => ((window.history.state?.idx ?? 0) > 0 ? navigate(-1) : navigate('/'))}>
            <BackIcon />
          </button>
          <div className="detail-actions">
            <button className={`icon-btn glass-strong ${recipe.is_favorite ? 'is-fav' : ''}`} aria-pressed={recipe.is_favorite}
              aria-label={recipe.is_favorite ? 'Aus Favoriten entfernen' : 'Zu Favoriten'} onClick={favorite}>
              <HeartIcon filled={recipe.is_favorite} />
            </button>
            <Link to={`/rezept/${recipe.id}/bearbeiten`} className="icon-btn glass-strong" aria-label="Rezept bearbeiten">
              <EditIcon />
            </Link>
          </div>
        </div>

        <main className="detail-sheet">
          {categoryNames && <div className="eyebrow">{categoryNames}</div>}
          <h1 className="detail-title">{recipe.title}</h1>
          {error && <p className="error" role="alert">{error}</p>}

          {(tiles.length > 0 || !!total) && (
            <>
              {tiles.length > 0 && (
                <div className="tiles">
                  {tiles.map((t) => (
                    <div key={t.label} className="tile glass">
                      {t.icon}
                      <span className="tile-label">{t.label}</span>
                      <span className="tile-value">{t.value}</span>
                    </div>
                  ))}
                </div>
              )}
              {!!total && tiles.length > 1 && <p className="hint total">Gesamt {formatMinutes(total)}</p>}
            </>
          )}

          {hasOven && (
            <section className="oven glass" aria-label="Backofen">
              <OvenIcon />
              <div>
                <div className="oven-main">
                  {[recipe.oven_temp && `${recipe.oven_temp} °C`, recipe.oven_mode && OVEN_MODES[recipe.oven_mode]].filter(Boolean).join(' · ') || 'Backofen'}
                </div>
                <div className="hint">
                  {[recipe.oven_min && formatMinutes(recipe.oven_min), recipe.oven_rack && `Schiene ${OVEN_RACKS[recipe.oven_rack]}`].filter(Boolean).join(' · ')}
                </div>
              </div>
              {!!recipe.oven_temp && <ThermoIcon className="oven-thermo" />}
            </section>
          )}

          {linkOnly && (
            <section className="link-only glass" aria-label="Nur Link gespeichert">
              {recipe.source_url && (
                <a className="btn-primary link-only-open" href={recipe.source_url} target="_blank" rel="noopener noreferrer">
                  <LinkIcon width={20} height={20} /> Bei {sourcePlatform(recipe.source_url)} ansehen
                </a>
              )}
              <p className="hint">Hier ist noch kein Rezepttext gespeichert. Ergänz Zutaten und Schritte von Hand, oder lies sie mit Screenshots ein.</p>
              <div className="link-only-actions">
                <Link to={`/rezept/${recipe.id}/bearbeiten`} className="btn-ghost">Ergänzen</Link>
                <Link to={`/einlesen?rezept=${recipe.id}`} className="btn-ghost">Einlesen</Link>
              </div>
            </section>
          )}

          {!linkOnly && <>
          <div className="section-head">
            <h2>Zutaten</h2>
            <div className="stepper glass" role="group" aria-label="Portionen">
              <button aria-label="Weniger Portionen" disabled={servings <= 1} onClick={() => setServings((s) => Math.max(1, s - 1))}><MinusIcon /></button>
              <span aria-live="polite">{servings} {servings === 1 ? 'Portion' : 'Portionen'}</span>
              <button aria-label="Mehr Portionen" disabled={servings >= 99} onClick={() => setServings((s) => Math.min(99, s + 1))}><PlusIcon /></button>
            </div>
          </div>
          {recipe.ingredients.length ? (
            <ul className="ingredients">
              {recipe.ingredients.map((i, idx) => (
                <li key={idx}>
                  <span>{i.name}{i.note && <span className="ing-note">, {i.note}</span>}</span>
                  <span className="qty">{formatQuantity(scaleAmount(i.amount, recipe.servings, servings), i.unit)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="hint">Noch keine Zutaten eingetragen.</p>
          )}

          {recipe.ingredients.length > 0 && (() => {
            const onList = shop.listRecipes.find((r) => r.recipe_id === recipe.id)
            const addToList = async () => {
              setAdding(true)
              setListError(null)
              setAdded(null)
              try {
                const n = await shop.addRecipe(recipe, servings)
                setAdded(`${n} ${n === 1 ? 'Zutat' : 'Zutaten'} für ${servings} ${servings === 1 ? 'Portion' : 'Portionen'} stehen auf der Einkaufsliste.`)
              } catch (e) {
                setListError(e instanceof Error ? e.message : 'Etwas ist schiefgelaufen.')
              } finally {
                setAdding(false)
              }
            }
            return (
              <div className="to-list">
                <button className="btn-primary" disabled={adding} onClick={addToList}>
                  <ListIcon width={20} height={20} /> {adding ? 'Kommt auf die Liste …' : 'Auf die Einkaufsliste'}
                </button>
                {listError && <p className="error" role="alert">{listError}</p>}
                <p className="hint" role="status">
                  {added ? <>{added} <Link to="/einkaufsliste" className="link">Zur Liste</Link></>
                    : onList ? `Steht schon mit ${onList.servings} ${onList.servings === 1 ? 'Portion' : 'Portionen'} auf der Liste. Nochmal tippen zählt ${servings} dazu.`
                    : null}
                </p>
              </div>
            )
          })()}

          {recipe.steps.length > 0 && (
            <>
              <div className="section-head"><h2>Zubereitung</h2></div>
              <ol className="steps">
                {recipe.steps.map((s, idx) => (
                  <li key={idx}><span className="step-num" aria-hidden="true">{idx + 1}</span><p>{s}</p></li>
                ))}
              </ol>
            </>
          )}

          </>}

          {recipe.source_url && !linkOnly && (
            <a className="source glass" href={recipe.source_url} target="_blank" rel="noopener noreferrer">
              <LinkIcon />
              <span>Quelle: {sourcePlatform(recipe.source_url)}</span>
            </a>
          )}
        </main>
      </div>
    </>
  )
}
