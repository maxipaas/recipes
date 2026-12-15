import { useState } from 'react'
import { Link } from 'react-router'
import { HouseholdButton } from '../components/HouseholdButton'
import { HeartIcon, PlusIcon } from '../components/icons'
import { Orbs } from '../components/Orbs'
import { formatMinutes, totalMinutes, useRecipes } from '../lib/recipes'

const FAVORITES = 'favoriten'

/** Stufe 1: einfache Liste. Das Blättern wie im Design kommt in Stufe 2. */
export function Rezeptbuch() {
  const { recipes, categories, imageUrl, loaded } = useRecipes()
  const [filter, setFilter] = useState<string | null>(null)

  const usedCategories = categories.filter((c) => recipes.some((r) => r.category_ids.includes(c.id)))
  const shown = recipes.filter((r) =>
    !filter ? true : filter === FAVORITES ? r.is_favorite : r.category_ids.includes(filter),
  )

  return (
    <>
      <Orbs variant="rezeptbuch" />
      <main className="page">
        <header className="page-header">
          <h1 className="page-title">Rezeptbuch</h1>
          <HouseholdButton />
        </header>

        {recipes.length > 0 && (
          <div className="chips chips--scroll" role="group" aria-label="Filter">
            <button className={`chip ${!filter ? 'chip--dark' : 'glass'}`} aria-pressed={!filter} onClick={() => setFilter(null)}>Alle</button>
            {recipes.some((r) => r.is_favorite) && (
              <button className={`chip ${filter === FAVORITES ? 'chip--dark' : 'glass'}`} aria-pressed={filter === FAVORITES} onClick={() => setFilter(FAVORITES)}>
                Favoriten
              </button>
            )}
            {usedCategories.map((c) => (
              <button key={c.id} className={`chip ${filter === c.id ? 'chip--dark' : 'glass'}`} aria-pressed={filter === c.id} onClick={() => setFilter(c.id)}>
                {c.name}
              </button>
            ))}
          </div>
        )}

        {loaded && recipes.length === 0 && (
          <section className="empty glass">
            <h2>Noch keine Rezepte</h2>
            <p>Leg dein erstes Rezept an. Einlesen aus TikTok und Screenshots kommt in den nächsten Stufen.</p>
            <Link to="/rezept/neu" className="btn-primary btn-inline">Rezept anlegen</Link>
          </section>
        )}

        <ul className="recipe-list">
          {shown.map((r) => {
            const img = imageUrl(r.image_path)
            const total = totalMinutes(r)
            return (
              <li key={r.id}>
                <Link to={`/rezept/${r.id}`} className="recipe-card glass">
                  <span className="recipe-thumb" aria-hidden="true">
                    {img ? <img src={img} alt="" loading="lazy" /> : r.title.slice(0, 1)}
                  </span>
                  <span className="recipe-card-text">
                    <span className="recipe-card-title">{r.title}</span>
                    <span className="hint">
                      {[total && formatMinutes(total), r.oven_temp && `${r.oven_temp} °C`, `${r.servings} Portionen`].filter(Boolean).join(' · ')}
                    </span>
                  </span>
                  {r.is_favorite && <HeartIcon filled className="card-heart" aria-label="Favorit" aria-hidden={false} role="img" />}
                </Link>
              </li>
            )
          })}
        </ul>

        {recipes.length > 0 && (
          <Link to="/rezept/neu" className="fab" aria-label="Neues Rezept"><PlusIcon /></Link>
        )}
      </main>
    </>
  )
}
