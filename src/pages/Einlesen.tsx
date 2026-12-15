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
        <section className="empty glass">
          <h2>Kommt in Stufe 4 und 5</h2>
          <p>Rezepte von Hand anlegen kommt in Stufe 1.</p>
        </section>
      </main>
    </>
  )
}
