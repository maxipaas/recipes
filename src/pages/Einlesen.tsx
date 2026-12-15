import { Link } from 'react-router'
import { PlusIcon } from '../components/icons'
import { Orbs } from '../components/Orbs'

export function Einlesen() {
  return (
    <>
      <Orbs variant="einlesen" />
      <main className="page">
        <header className="page-header">
          <h1 className="page-title">Einlesen</h1>
        </header>
        <p className="page-lead">TikTok-Link, Screenshot oder Text einfügen. Du prüfst das Ergebnis, bevor es ins Rezeptbuch kommt.</p>
        <Link to="/rezept/neu" className="manual-card glass">
          <span className="icon-btn icon-btn--accent" aria-hidden="true"><PlusIcon /></span>
          <span>
            <span className="recipe-card-title">Rezept von Hand anlegen</span>
            <span className="hint">Zutaten, Schritte, Backofen und Foto selbst eintragen</span>
          </span>
        </Link>
        <section className="empty glass">
          <h2>TikTok-Link und Screenshot</h2>
          <p>Kommt in Stufe 4 und 5.</p>
        </section>
      </main>
    </>
  )
}
